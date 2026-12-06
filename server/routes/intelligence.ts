import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { execute, queryAll, queryOne, runTransaction, upsertUserSkill } from '../db.ts';
import {
  getCandidateProfileByUserId,
  getDashboardStatsForUser,
  getOpportunityById,
  listApplicationsByUser,
  listInterviewsByUser,
  listNotificationsByUser,
  listOpportunities,
  listSavedIdsByUser,
} from '../dataAccess.ts';
import {
  computeRecommendationsForProfile,
  refreshUserRecommendationsInDb,
} from '../recommendationEngine.ts';
import {
  analyzeResumeAts,
  buildCareerRoadmapStages,
  buildRoleMockQuestions,
  computeCompensationInsights,
  computeSkillGapReport,
  evaluateJobAlertMatches,
  evaluateMockAnswerRubric,
  listAvailableRoadmapTracks,
} from '../intelligence.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';
import type {
  ApplicationReminder,
  CareerProgressSummary,
  CareerRoadmap,
  DashboardActivityItem,
  DeadlineReminderItem,
  JobAlertRule,
  MockInterviewAnswerEval,
  MockInterviewDifficulty,
  MockInterviewQuestion,
  MockInterviewSession,
  MockInterviewType,
  NotificationPreferences,
  ResumeIntelligenceReport,
  RoadmapStage,
} from '../../src/types/index.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonObject<T>(rawText: string | undefined): T | null {
  if (!rawText) return null;
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    const start = rawText.indexOf('{');
    const end = rawText.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(rawText.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatRelative(iso: string): string {
  if (!iso) return 'Recently';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

function hydrateMockSession(row: {
  id: string;
  user_id: string;
  role_title: string;
  interview_type: string;
  difficulty: string;
  opportunity_id: string | null;
  company_name: string | null;
  generated_by: string;
  questions_json: string;
  answers_json: string;
  overall_score: number | null;
  feedback_summary: string;
  status: string;
  created_at: string;
  completed_at: string | null;
}): MockInterviewSession {
  return {
    id: row.id,
    userId: row.user_id,
    roleTitle: row.role_title,
    interviewType: (row.interview_type as MockInterviewType) || 'Technical',
    difficulty: (row.difficulty as MockInterviewDifficulty) || 'Entry / Intern',
    opportunityId: row.opportunity_id,
    companyName: row.company_name,
    generatedBy: row.generated_by === 'gemini-ai' ? 'gemini-ai' : 'question-bank',
    questions: safeJson<MockInterviewQuestion[]>(row.questions_json, []),
    answers: safeJson<MockInterviewAnswerEval[]>(row.answers_json, []),
    overallScore: row.overall_score,
    feedbackSummary: row.feedback_summary || '',
    status: row.status === 'completed' ? 'completed' : 'in_progress',
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

function hydrateRoadmap(
  row: {
    id: string;
    user_id: string;
    target_role: string;
    generated_by: string;
    readiness_score: number;
    matching_role_count: number;
    stages_json: string;
    created_at: string;
    updated_at: string;
  },
  profileSkills: string[]
): CareerRoadmap {
  const progressRows = queryAll<{ skill_name: string; completed: number }>(
    'SELECT skill_name, completed FROM roadmap_skill_progress WHERE roadmap_id = ?',
    [row.id]
  );
  const progressMap = new Map(progressRows.map((p) => [p.skill_name.toLowerCase(), Boolean(p.completed)]));
  const profileSet = new Set(profileSkills.map((s) => s.toLowerCase()));

  const rawStages = safeJson<RoadmapStage[]>(row.stages_json, []);
  let totalSkills = 0;
  let completedSkills = 0;

  const stages: RoadmapStage[] = rawStages.map((st) => ({
    ...st,
    skills: (st.skills || []).map((sk) => {
      totalSkills += 1;
      const inProfile = profileSet.has(sk.name.toLowerCase());
      const override = progressMap.get(sk.name.toLowerCase());
      const completed = override !== undefined ? override : Boolean(sk.completed || inProfile);
      if (completed) completedSkills += 1;
      return { ...sk, completed, inProfile };
    }),
  }));

  const readinessScore = totalSkills > 0 ? Math.round((completedSkills / totalSkills) * 100) : 0;

  return {
    id: row.id,
    userId: row.user_id,
    targetRole: row.target_role,
    generatedBy: row.generated_by === 'gemini-ai' ? 'gemini-ai' : 'portal-engine',
    readinessScore,
    matchingRoleCount: row.matching_role_count,
    totalSkills,
    completedSkills,
    stages,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getOrCreateNotificationPrefs(userId: string): NotificationPreferences {
  const row = queryOne<{
    job_alerts_enabled: number;
    deadline_reminders_enabled: number;
    status_updates_enabled: number;
    interview_reminders_enabled: number;
    digest_frequency: string;
    min_match_score: number;
    updated_at: string;
  }>('SELECT * FROM notification_preferences WHERE user_id = ?', [userId]);

  if (!row) {
    const now = new Date().toISOString();
    execute(
      `INSERT OR IGNORE INTO notification_preferences (
        user_id, job_alerts_enabled, deadline_reminders_enabled, status_updates_enabled,
        interview_reminders_enabled, digest_frequency, min_match_score, updated_at
      ) VALUES (?, 1, 1, 1, 1, 'daily', 65, ?)`,
      [userId, now]
    );
    return {
      jobAlertsEnabled: true,
      deadlineRemindersEnabled: true,
      statusUpdatesEnabled: true,
      interviewRemindersEnabled: true,
      digestFrequency: 'daily',
      minMatchScore: 65,
      updatedAt: now,
    };
  }

  return {
    jobAlertsEnabled: Boolean(row.job_alerts_enabled),
    deadlineRemindersEnabled: Boolean(row.deadline_reminders_enabled),
    statusUpdatesEnabled: Boolean(row.status_updates_enabled),
    interviewRemindersEnabled: Boolean(row.interview_reminders_enabled),
    digestFrequency:
      row.digest_frequency === 'instant' || row.digest_frequency === 'weekly'
        ? row.digest_frequency
        : 'daily',
    minMatchScore: row.min_match_score ?? 65,
    updatedAt: row.updated_at,
  };
}

export function createIntelligenceRouter(): Router {
  const router = Router();

  // --- 8. Salary & Stipend Insights (Real SQLite aggregations) ---
  router.get('/insights/compensation', (_req: Request, res: Response) => {
    const opps = listOpportunities({ includeInactive: false });
    res.json(computeCompensationInsights(opps));
  });

  // --- 3. Available Roadmap Tracks ---
  router.get('/roadmaps/tracks', (_req: Request, res: Response) => {
    res.json({ tracks: listAvailableRoadmapTracks() });
  });

  // --- 1. AI Resume Intelligence ---
  router.get('/resume/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<{
      id: string;
      filename: string;
      target_role: string;
      opportunity_id: string | null;
      ats_score: number;
      report_json: string;
      created_at: string;
    }>(
      'SELECT * FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 15',
      [req.authUser!.id]
    );

    const history: ResumeIntelligenceReport[] = rows.map((r) => ({
      ...safeJson<ResumeIntelligenceReport>(r.report_json, {
        filename: r.filename,
        targetRole: r.target_role,
        atsScore: r.ats_score,
        breakdown: { structureScore: 0, keywordMatchScore: 0, quantifiedImpactScore: 0, readabilityScore: 0 },
        wordCount: 0,
        actionVerbsFound: [],
        quantifiedMetricsCount: 0,
        detectedSkills: [],
        matchedKeywords: [],
        missingKeywords: [],
        sections: [],
        suggestions: [],
        engine: 'deterministic-ats',
      }),
      id: r.id,
      createdAt: r.created_at,
    }));

    res.json({ history });
  });

  router.post('/resume/intelligence', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const b = req.body || {};
    const profile = getCandidateProfileByUserId(userId);
    const resumeText = String(b.resumeText || profile?.resumeText || '').trim();
    const filename = String(b.filename || profile?.resumeFilename || 'Candidate_Resume.txt').trim();
    const targetRole = String(b.targetRole || profile?.preferredRoles?.[0] || 'Full Stack Engineer').trim();
    const opportunityId = b.opportunityId ? String(b.opportunityId).trim() : '';
    const customJobDescription = String(b.customJobDescription || '').trim();
    const saveToProfile = Boolean(b.saveToProfile);
    const enhanceWithGemini = Boolean(b.enhanceWithGemini);

    if (resumeText.length < 30) {
      res.status(400).json({ error: 'Please paste or upload at least 30 characters of resume text to analyze.' });
      return;
    }

    const allOpps = listOpportunities();
    const opp = opportunityId ? getOpportunityById(opportunityId) : null;

    const report = analyzeResumeAts({
      resumeText: resumeText.slice(0, 20000),
      filename,
      targetRole,
      opportunity: opp,
      customJobDescription: customJobDescription.slice(0, 10000),
      profile,
      allOpportunities: allOpps,
    });

    if (enhanceWithGemini) {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'AI_NOT_CONFIGURED',
          error: 'GEMINI_API_KEY is not configured on the server. Run Standard ATS Analysis or configure GEMINI_API_KEY in .env / Secrets for Gemini-enhanced critique.',
        });
        return;
      }
      try {
        const prompt = `Review this candidate resume for "${report.targetRole}".
Deterministic ATS Score: ${report.atsScore}/100.
Detected Skills: ${report.detectedSkills.join(', ')}.
Missing Keywords: ${report.missingKeywords.join(', ')}.
Resume:
${resumeText.slice(0, 5000)}

Return ONLY valid JSON:
{
  "summary": "2 concise sentences on resume positioning and ATS readiness",
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "improvements": ["specific rewrite or bullet improvement 1", "improvement 2", "improvement 3"]
}`;
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const parsed = parseJsonObject<{
          summary?: string;
          strengths?: string[];
          improvements?: string[];
        }>(response.text);
        if (parsed) {
          report.engine = 'gemini-enhanced';
          report.geminiSummary = parsed.summary;
          report.geminiStrengths = Array.isArray(parsed.strengths) ? parsed.strengths : [];
          report.geminiImprovements = Array.isArray(parsed.improvements) ? parsed.improvements : [];
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gemini request failed.';
        res.status(502).json({ error: `Gemini AI service error: ${msg}` });
        return;
      }
    }

    const id = `ra-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    report.id = id;
    report.createdAt = now;

    execute(
      `INSERT INTO resume_analyses (id, user_id, filename, target_role, opportunity_id, ats_score, report_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, filename, report.targetRole, opp?.id || null, report.atsScore, JSON.stringify(report), now]
    );

    let updatedProfile = profile;
    let recommendations = undefined;
    if (saveToProfile) {
      execute(
        `UPDATE user_profiles SET resume_filename = ?, resume_text = ?, resume_uploaded_at = ?, updated_at = ? WHERE user_id = ?`,
        [filename, resumeText.slice(0, 20000), now, now, userId]
      );
      if (b.syncDetectedSkills) {
        for (const sk of report.detectedSkills.slice(0, 18)) {
          upsertUserSkill(userId, sk);
        }
      }
      updatedProfile = getCandidateProfileByUserId(userId);
      if (updatedProfile) {
        recommendations = refreshUserRecommendationsInDb(userId, updatedProfile, allOpps);
      }
    }

    res.status(201).json({
      report,
      profile: updatedProfile,
      recommendations,
      stats: getDashboardStatsForUser(userId),
    });
  });

  // --- 2. AI Mock Interview ---
  router.get('/mock-interviews', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<Parameters<typeof hydrateMockSession>[0]>(
      'SELECT * FROM mock_interview_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 25',
      [req.authUser!.id]
    );
    res.json({ sessions: rows.map(hydrateMockSession) });
  });

  router.post('/mock-interviews', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const b = req.body || {};
    const interviewType: MockInterviewType =
      b.interviewType === 'HR' || b.interviewType === 'Mixed' ? b.interviewType : 'Technical';
    const difficulty: MockInterviewDifficulty =
      b.difficulty === 'Mid-Level' || b.difficulty === 'Senior' ? b.difficulty : 'Entry / Intern';
    const useGemini = Boolean(b.useGemini);

    const opp = b.opportunityId ? getOpportunityById(String(b.opportunityId)) : null;
    const profile = getCandidateProfileByUserId(userId);
    const roleTitle = String(b.roleTitle || opp?.title || profile?.preferredRoles?.[0] || 'Full Stack Engineer').trim();
    const companyName = opp?.company || (b.companyName ? String(b.companyName).trim() : null);
    const skills = opp?.requiredSkills?.length
      ? opp.requiredSkills
      : profile?.skills?.length
      ? profile.skills
      : ['React', 'TypeScript', 'SQL', 'REST APIs'];

    let questions: MockInterviewQuestion[] = [];
    let generatedBy: 'question-bank' | 'gemini-ai' = 'question-bank';

    if (useGemini) {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'AI_NOT_CONFIGURED',
          error: 'GEMINI_API_KEY is not configured on the server. Use Structured Question Bank mode or configure GEMINI_API_KEY in .env / Secrets.',
        });
        return;
      }
      try {
        const prompt = `Generate 5 realistic ${interviewType} interview questions for a ${difficulty} "${roleTitle}"${
          companyName ? ` at ${companyName}` : ''
        }. Focus skills: ${skills.slice(0, 6).join(', ')}.
Return ONLY valid JSON:
{
  "questions": [
    {
      "id": "q1",
      "category": "Technical | System Design | Behavioral / HR | Problem Solving",
      "prompt": "Clear interview question",
      "expectedKeywords": ["kw1", "kw2", "kw3", "kw4", "kw5"],
      "hint": "Concise tip for answering well"
    }
  ]
}`;
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const parsed = parseJsonObject<{ questions?: MockInterviewQuestion[] }>(response.text);
        if (!parsed?.questions || parsed.questions.length === 0) {
          res.status(502).json({ error: 'Received an unexpected question format from Gemini AI. Please retry.' });
          return;
        }
        questions = parsed.questions.slice(0, 5).map((q, idx) => ({
          id: q.id || `gq-${idx + 1}`,
          category: q.category || (interviewType === 'HR' ? 'Behavioral / HR' : 'Technical'),
          prompt: String(q.prompt || '').trim(),
          expectedKeywords: Array.isArray(q.expectedKeywords) ? q.expectedKeywords.map(String) : [],
          hint: String(q.hint || 'Structure your answer with context, technical steps, and measurable outcome.'),
        }));
        generatedBy = 'gemini-ai';
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gemini request failed.';
        res.status(502).json({ error: `Gemini AI service error: ${msg}` });
        return;
      }
    } else {
      questions = buildRoleMockQuestions({
        roleTitle,
        interviewType,
        difficulty,
        skills,
        companyName: companyName || undefined,
      });
    }

    const id = `mi-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    execute(
      `INSERT INTO mock_interview_sessions (
        id, user_id, role_title, interview_type, difficulty, opportunity_id, company_name,
        generated_by, questions_json, answers_json, overall_score, feedback_summary, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', NULL, '', 'in_progress', ?)`,
      [
        id,
        userId,
        roleTitle,
        interviewType,
        difficulty,
        opp?.id || null,
        companyName,
        generatedBy,
        JSON.stringify(questions),
        now,
      ]
    );

    const created = queryOne<Parameters<typeof hydrateMockSession>[0]>(
      'SELECT * FROM mock_interview_sessions WHERE id = ?',
      [id]
    )!;
    res.status(201).json({ session: hydrateMockSession(created) });
  });

  router.post('/mock-interviews/:id/answer', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const sessionRow = queryOne<Parameters<typeof hydrateMockSession>[0]>(
      'SELECT * FROM mock_interview_sessions WHERE id = ? AND user_id = ?',
      [req.params.id, userId]
    );
    if (!sessionRow) {
      res.status(404).json({ error: 'Mock interview session not found.' });
      return;
    }

    const session = hydrateMockSession(sessionRow);
    const questionId = String(req.body?.questionId || '').trim();
    const answer = String(req.body?.answer || '').trim();
    const useGemini = Boolean(req.body?.useGemini);

    if (answer.length < 10) {
      res.status(400).json({ error: 'Please write a fuller response (at least 10 characters) before submitting.' });
      return;
    }

    const question = session.questions.find((q) => q.id === questionId);
    if (!question) {
      res.status(404).json({ error: 'Question not found in this session.' });
      return;
    }

    let evaluation = evaluateMockAnswerRubric(question, answer);

    if (useGemini) {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'AI_NOT_CONFIGURED',
          error: 'GEMINI_API_KEY is not configured on the server. Turn off Gemini evaluator to score with the local rubric engine.',
        });
        return;
      }
      try {
        const prompt = `Evaluate this candidate's interview answer for a ${session.difficulty} ${session.roleTitle} role.
Question (${question.category}): ${question.prompt}
Expected Concepts: ${question.expectedKeywords.join(', ')}
Candidate Answer: ${answer.slice(0, 3000)}

Return ONLY valid JSON:
{
  "score": 82,
  "rubric": { "relevance": 85, "keywordCoverage": 80, "structure": 80, "clarity": 85 },
  "matchedConcepts": ["concept1"],
  "missingConcepts": ["concept2"],
  "strengths": ["specific strength 1", "strength 2"],
  "improvements": ["specific actionable improvement 1", "improvement 2"],
  "feedback": "Concise 2-sentence hiring manager critique"
}`;
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const parsed = parseJsonObject<Partial<MockInterviewAnswerEval>>(response.text);
        if (parsed && typeof parsed.score === 'number') {
          evaluation = {
            ...evaluation,
            score: Math.max(0, Math.min(100, Math.round(parsed.score))),
            rubric: parsed.rubric || evaluation.rubric,
            matchedConcepts: Array.isArray(parsed.matchedConcepts) ? parsed.matchedConcepts : evaluation.matchedConcepts,
            missingConcepts: Array.isArray(parsed.missingConcepts) ? parsed.missingConcepts : evaluation.missingConcepts,
            strengths: Array.isArray(parsed.strengths) ? parsed.strengths : evaluation.strengths,
            improvements: Array.isArray(parsed.improvements) ? parsed.improvements : evaluation.improvements,
            feedback: parsed.feedback || evaluation.feedback,
            evaluatedBy: 'gemini-ai',
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gemini request failed.';
        res.status(502).json({ error: `Gemini AI service error: ${msg}` });
        return;
      }
    }

    const updatedAnswers = [
      ...session.answers.filter((a) => a.questionId !== questionId),
      evaluation,
    ];
    const allAnswered = updatedAnswers.length >= session.questions.length;
    const avgScore = Math.round(
      updatedAnswers.reduce((acc, a) => acc + a.score, 0) / updatedAnswers.length
    );
    const now = new Date().toISOString();
    const feedbackSummary = allAnswered
      ? avgScore >= 80
        ? `Strong overall performance (${avgScore}/100) across ${updatedAnswers.length} questions. Ready for live ${session.roleTitle} interviews.`
        : avgScore >= 60
        ? `Solid performance (${avgScore}/100). Focus on adding quantified outcomes and covering missed technical trade-offs.`
        : `Developing readiness (${avgScore}/100). Practice STAR storytelling and deeper technical walkthroughs for ${session.roleTitle}.`
      : session.feedbackSummary;

    execute(
      `UPDATE mock_interview_sessions
       SET answers_json = ?, overall_score = ?, feedback_summary = ?, status = ?, completed_at = ?
       WHERE id = ? AND user_id = ?`,
      [
        JSON.stringify(updatedAnswers),
        avgScore,
        feedbackSummary,
        allAnswered ? 'completed' : 'in_progress',
        allAnswered ? now : null,
        session.id,
        userId,
      ]
    );

    const refreshed = queryOne<Parameters<typeof hydrateMockSession>[0]>(
      'SELECT * FROM mock_interview_sessions WHERE id = ?',
      [session.id]
    )!;
    res.json({ session: hydrateMockSession(refreshed), evaluation });
  });

  router.delete('/mock-interviews/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    execute('DELETE FROM mock_interview_sessions WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.authUser!.id,
    ]);
    res.json({ ok: true });
  });

  // --- 3. AI Career Roadmap ---
  router.get('/roadmaps', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const profile = getCandidateProfileByUserId(userId);
    const rows = queryAll<Parameters<typeof hydrateRoadmap>[0]>(
      'SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY updated_at DESC',
      [userId]
    );
    res.json({
      roadmaps: rows.map((r) => hydrateRoadmap(r, profile?.skills || [])),
      tracks: listAvailableRoadmapTracks(),
    });
  });

  router.post('/roadmaps', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const targetRole = String(req.body?.targetRole || '').trim();
    const useGemini = Boolean(req.body?.useGemini);
    if (targetRole.length < 2) {
      res.status(400).json({ error: 'Please select or enter a target career role.' });
      return;
    }

    const profile = getCandidateProfileByUserId(userId);
    const opps = listOpportunities();
    let generatedBy: 'portal-engine' | 'gemini-ai' = 'portal-engine';

    const built = buildCareerRoadmapStages(targetRole, profile?.skills || [], {}, opps);
    let stages = built.stages;

    if (useGemini) {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          code: 'AI_NOT_CONFIGURED',
          error: 'GEMINI_API_KEY is not configured on the server. Generate a Portal Data Roadmap or configure GEMINI_API_KEY in .env / Secrets.',
        });
        return;
      }
      try {
        const prompt = `Create a structured 3-stage (Beginner, Intermediate, Advanced) learning roadmap for becoming a "${targetRole}".
Candidate's existing skills: ${(profile?.skills || []).join(', ') || 'None listed'}.
Return ONLY valid JSON:
{
  "stages": [
    {
      "level": "Beginner",
      "title": "Stage Title",
      "durationWeeks": 4,
      "goal": "Short goal sentence",
      "milestoneProject": "Concrete portfolio project idea",
      "skills": [
        { "name": "Skill Name", "stage": "Beginner", "description": "What to master", "estimatedHours": 18, "resourceHint": "Practice guide", "completed": false }
      ]
    }
  ]
}
Include 3-4 skills per stage.`;
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const parsed = parseJsonObject<{ stages?: RoadmapStage[] }>(response.text);
        if (parsed?.stages && parsed.stages.length >= 2) {
          const userSet = new Set((profile?.skills || []).map((s) => s.toLowerCase()));
          stages = parsed.stages.slice(0, 3).map((st, idx) => {
            const level: 'Beginner' | 'Intermediate' | 'Advanced' =
              idx === 0 ? 'Beginner' : idx === 1 ? 'Intermediate' : 'Advanced';
            return {
              level,
              title: String(st.title || level),
              durationWeeks: Number(st.durationWeeks || 4),
              goal: String(st.goal || ''),
              milestoneProject: String(st.milestoneProject || ''),
              skills: (st.skills || []).map((sk) => ({
                name: String(sk.name || '').trim(),
                stage: level,
                description: String(sk.description || ''),
                estimatedHours: Number(sk.estimatedHours || 16),
                resourceHint: String(sk.resourceHint || 'Build a focused hands-on exercise'),
                completed: userSet.has(String(sk.name || '').toLowerCase()),
              })),
            };
          });
          generatedBy = 'gemini-ai';
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gemini request failed.';
        res.status(502).json({ error: `Gemini AI service error: ${msg}` });
        return;
      }
    }

    const id = `rm-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    runTransaction(() => {
      execute(
        `INSERT INTO career_roadmaps (id, user_id, target_role, generated_by, readiness_score, matching_role_count, stages_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, userId, targetRole, generatedBy, built.readinessScore, built.matchingRoleCount, JSON.stringify(stages), now, now]
      );
      for (const st of stages) {
        for (const sk of st.skills) {
          execute(
            `INSERT OR REPLACE INTO roadmap_skill_progress (roadmap_id, user_id, skill_name, stage, completed, completed_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [id, userId, sk.name, st.level, sk.completed ? 1 : 0, sk.completed ? now : null]
          );
        }
      }
    });

    const row = queryOne<Parameters<typeof hydrateRoadmap>[0]>(
      'SELECT * FROM career_roadmaps WHERE id = ?',
      [id]
    )!;
    res.status(201).json({ roadmap: hydrateRoadmap(row, profile?.skills || []) });
  });

  router.patch('/roadmaps/:id/skills', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const roadmapId = req.params.id;
    const skillName = String(req.body?.skillName || '').trim();
    const completed = Boolean(req.body?.completed);
    const syncToProfile = Boolean(req.body?.syncToProfile);

    const row = queryOne<Parameters<typeof hydrateRoadmap>[0]>(
      'SELECT * FROM career_roadmaps WHERE id = ? AND user_id = ?',
      [roadmapId, userId]
    );
    if (!row) {
      res.status(404).json({ error: 'Career roadmap not found.' });
      return;
    }
    if (!skillName) {
      res.status(400).json({ error: 'skillName is required.' });
      return;
    }

    const now = new Date().toISOString();
    execute(
      `INSERT INTO roadmap_skill_progress (roadmap_id, user_id, skill_name, stage, completed, completed_at)
       VALUES (?, ?, ?, 'Intermediate', ?, ?)
       ON CONFLICT(roadmap_id, skill_name) DO UPDATE SET completed = excluded.completed, completed_at = excluded.completed_at`,
      [roadmapId, userId, skillName, completed ? 1 : 0, completed ? now : null]
    );

    let updatedProfile = getCandidateProfileByUserId(userId);
    let recommendations = undefined;
    if (completed && syncToProfile) {
      upsertUserSkill(userId, skillName, 'Intermediate');
      updatedProfile = getCandidateProfileByUserId(userId);
      if (updatedProfile) {
        recommendations = refreshUserRecommendationsInDb(userId, updatedProfile, listOpportunities());
      }
    }

    const hydrated = hydrateRoadmap(row, updatedProfile?.skills || []);
    execute('UPDATE career_roadmaps SET readiness_score = ?, updated_at = ? WHERE id = ?', [
      hydrated.readinessScore,
      now,
      roadmapId,
    ]);

    res.json({
      roadmap: hydrated,
      profile: updatedProfile,
      recommendations,
      stats: getDashboardStatsForUser(userId),
    });
  });

  router.delete('/roadmaps/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    execute('DELETE FROM career_roadmaps WHERE id = ? AND user_id = ?', [req.params.id, req.authUser!.id]);
    res.json({ ok: true });
  });

  // --- 4. Smart Skill Gap Analysis ---
  router.get('/intelligence/skill-gap', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const profile = getCandidateProfileByUserId(req.authUser!.id);
    if (!profile) {
      res.status(404).json({ error: 'Candidate profile not found.' });
      return;
    }
    const opps = listOpportunities();
    const report = computeSkillGapReport({
      profile,
      opportunities: opps,
      opportunityId: req.query.opportunityId ? String(req.query.opportunityId) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
    });
    res.json({ report });
  });

  router.post('/intelligence/skill-gap/add-skill', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const skill = String(req.body?.skill || '').trim();
    if (!skill) {
      res.status(400).json({ error: 'Skill name is required.' });
      return;
    }
    upsertUserSkill(userId, skill, 'Intermediate');
    const profile = getCandidateProfileByUserId(userId)!;
    const opps = listOpportunities();
    const recommendations = refreshUserRecommendationsInDb(userId, profile, opps);
    const report = computeSkillGapReport({
      profile,
      opportunities: opps,
      opportunityId: req.body?.opportunityId ? String(req.body.opportunityId) : undefined,
      category: req.body?.category ? String(req.body.category) : undefined,
    });
    res.json({
      profile,
      recommendations,
      stats: getDashboardStatsForUser(userId),
      report,
    });
  });

  // --- 5. Application Reminders ---
  router.get('/applications/reminders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<{
      id: string;
      application_id: string;
      title: string;
      due_at: string;
      completed: number;
      created_at: string;
      opportunity_title: string;
      company_name: string;
    }>(
      `SELECT r.*, a.opportunity_title, a.company_name
       FROM application_reminders r
       JOIN applications a ON r.application_id = a.id
       WHERE r.user_id = ?
       ORDER BY r.completed ASC, r.due_at ASC`,
      [req.authUser!.id]
    );
    const reminders: ApplicationReminder[] = rows.map((r) => ({
      id: r.id,
      applicationId: r.application_id,
      opportunityTitle: r.opportunity_title,
      companyName: r.company_name,
      title: r.title,
      dueAt: r.due_at,
      completed: Boolean(r.completed),
      createdAt: r.created_at,
    }));
    res.json({ reminders });
  });

  router.post('/applications/reminders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const applicationId = String(req.body?.applicationId || '').trim();
    const title = String(req.body?.title || '').trim();
    const dueAt = String(req.body?.dueAt || new Date(Date.now() + 2 * 86400000).toISOString());

    const app = queryOne<{ id: string }>(
      'SELECT id FROM applications WHERE id = ? AND user_id = ?',
      [applicationId, userId]
    );
    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (title.length < 3) {
      res.status(400).json({ error: 'Reminder title must be at least 3 characters.' });
      return;
    }

    const id = `rem-${crypto.randomUUID().slice(0, 8)}`;
    execute(
      `INSERT INTO application_reminders (id, user_id, application_id, title, due_at, completed, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?)`,
      [id, userId, applicationId, title, dueAt, new Date().toISOString()]
    );
    res.status(201).json({ id, ok: true });
  });

  router.patch('/applications/reminders/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const completed = Boolean(req.body?.completed);
    execute(
      'UPDATE application_reminders SET completed = ? WHERE id = ? AND user_id = ?',
      [completed ? 1 : 0, req.params.id, req.authUser!.id]
    );
    res.json({ ok: true, completed });
  });

  router.delete('/applications/reminders/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    execute('DELETE FROM application_reminders WHERE id = ? AND user_id = ?', [
      req.params.id,
      req.authUser!.id,
    ]);
    res.json({ ok: true });
  });

  // --- 6. Smart Job Alerts & Notification Preferences ---
  router.get('/alerts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const opps = listOpportunities();
    const profile = getCandidateProfileByUserId(userId);
    const recMap = new Map(
      (profile ? computeRecommendationsForProfile(profile, opps) : []).map((r) => [r.opportunityId, r.score])
    );
    const savedSet = new Set(listSavedIdsByUser(userId));
    const appliedSet = new Set(
      listApplicationsByUser(userId)
        .filter((a) => a.status !== 'Withdrawn')
        .map((a) => a.opportunityId)
    );

    const alertRows = queryAll<{
      id: string;
      name: string;
      opportunity_type: 'all' | 'job' | 'internship';
      query: string;
      location: string;
      work_mode: string;
      min_compensation: number;
      skills_json: string;
      frequency: 'instant' | 'daily' | 'weekly';
      active: number;
      last_checked_at: string | null;
      created_at: string;
    }>('SELECT * FROM job_alerts WHERE user_id = ? ORDER BY created_at DESC', [userId]);

    const alerts: JobAlertRule[] = alertRows.map((a) => {
      const skills = safeJson<string[]>(a.skills_json, []);
      const matches = evaluateJobAlertMatches(
        {
          opportunityType: a.opportunity_type,
          query: a.query,
          location: a.location,
          workMode: a.work_mode,
          minCompensation: a.min_compensation,
          skills,
        },
        opps
      );
      return {
        id: a.id,
        name: a.name,
        opportunityType: a.opportunity_type,
        query: a.query,
        location: a.location,
        workMode: a.work_mode,
        minCompensation: a.min_compensation,
        skills,
        frequency: a.frequency,
        active: Boolean(a.active),
        matchingCount: matches.length,
        matchingOpportunities: matches.slice(0, 6),
        lastCheckedAt: a.last_checked_at || undefined,
        createdAt: a.created_at,
      };
    });

    const nowMs = Date.now();
    const deadlines: DeadlineReminderItem[] = opps
      .filter((o) => Boolean(o.expiresAt))
      .map((o) => {
        const daysLeft = Math.max(0, Math.ceil((new Date(o.expiresAt!).getTime() - nowMs) / 86400000));
        return {
          opportunityId: o.id,
          title: o.title,
          company: o.company,
          type: o.type,
          expiresAt: o.expiresAt!,
          daysLeft,
          isSaved: savedSet.has(o.id),
          hasApplied: appliedSet.has(o.id),
          matchScore: recMap.get(o.id) || 50,
        };
      })
      .sort((a, b) => {
        if (a.isSaved !== b.isSaved) return a.isSaved ? -1 : 1;
        return a.daysLeft - b.daysLeft;
      })
      .slice(0, 10);

    res.json({
      alerts,
      preferences: getOrCreateNotificationPrefs(userId),
      deadlines,
    });
  });

  router.post('/alerts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Alert name is required.' });
      return;
    }
    const opportunityType =
      b.opportunityType === 'job' || b.opportunityType === 'internship' ? b.opportunityType : 'all';
    const frequency =
      b.frequency === 'instant' || b.frequency === 'weekly' ? b.frequency : 'daily';
    const skills = Array.isArray(b.skills)
      ? b.skills.map((s: unknown) => String(s || '').trim()).filter(Boolean)
      : [];
    const now = new Date().toISOString();
    const id = `alert-${crypto.randomUUID().slice(0, 8)}`;

    execute(
      `INSERT INTO job_alerts (
        id, user_id, name, opportunity_type, query, location, work_mode,
        min_compensation, skills_json, frequency, active, last_checked_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        userId,
        name,
        opportunityType,
        String(b.query || '').trim(),
        String(b.location || '').trim(),
        String(b.workMode || 'All').trim(),
        Math.max(0, Number(b.minCompensation || 0)),
        JSON.stringify(skills),
        frequency,
        now,
        now,
      ]
    );
    res.status(201).json({ id, ok: true });
  });

  router.patch('/alerts/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const b = req.body || {};
    execute(
      `UPDATE job_alerts
       SET active = COALESCE(?, active), frequency = COALESCE(?, frequency)
       WHERE id = ? AND user_id = ?`,
      [
        b.active === undefined ? null : b.active ? 1 : 0,
        b.frequency === 'instant' || b.frequency === 'daily' || b.frequency === 'weekly'
          ? b.frequency
          : null,
        req.params.id,
        req.authUser!.id,
      ]
    );
    res.json({ ok: true });
  });

  router.delete('/alerts/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    execute('DELETE FROM job_alerts WHERE id = ? AND user_id = ?', [req.params.id, req.authUser!.id]);
    res.json({ ok: true });
  });

  router.put('/alerts/preferences', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const b = req.body || {};
    const now = new Date().toISOString();
    const digest =
      b.digestFrequency === 'instant' || b.digestFrequency === 'weekly' ? b.digestFrequency : 'daily';
    const minScore = Math.max(30, Math.min(95, Number(b.minMatchScore || 65)));

    execute(
      `INSERT INTO notification_preferences (
        user_id, job_alerts_enabled, deadline_reminders_enabled, status_updates_enabled,
        interview_reminders_enabled, digest_frequency, min_match_score, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        job_alerts_enabled = excluded.job_alerts_enabled,
        deadline_reminders_enabled = excluded.deadline_reminders_enabled,
        status_updates_enabled = excluded.status_updates_enabled,
        interview_reminders_enabled = excluded.interview_reminders_enabled,
        digest_frequency = excluded.digest_frequency,
        min_match_score = excluded.min_match_score,
        updated_at = excluded.updated_at`,
      [
        userId,
        b.jobAlertsEnabled === false ? 0 : 1,
        b.deadlineRemindersEnabled === false ? 0 : 1,
        b.statusUpdatesEnabled === false ? 0 : 1,
        b.interviewRemindersEnabled === false ? 0 : 1,
        digest,
        minScore,
        now,
      ]
    );

    res.json({ preferences: getOrCreateNotificationPrefs(userId) });
  });

  router.post('/alerts/scan', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const prefs = getOrCreateNotificationPrefs(userId);
    const opps = listOpportunities();
    const now = new Date().toISOString();
    let createdCount = 0;

    if (prefs.jobAlertsEnabled) {
      const activeAlerts = queryAll<{
        id: string;
        name: string;
        opportunity_type: 'all' | 'job' | 'internship';
        query: string;
        location: string;
        work_mode: string;
        min_compensation: number;
        skills_json: string;
      }>('SELECT * FROM job_alerts WHERE user_id = ? AND active = 1', [userId]);

      for (const a of activeAlerts) {
        const matches = evaluateJobAlertMatches(
          {
            opportunityType: a.opportunity_type,
            query: a.query,
            location: a.location,
            workMode: a.work_mode,
            minCompensation: a.min_compensation,
            skills: safeJson<string[]>(a.skills_json, []),
          },
          opps
        );
        execute('UPDATE job_alerts SET last_checked_at = ? WHERE id = ?', [now, a.id]);
        if (matches.length > 0) {
          execute(
            `INSERT INTO notifications (id, user_id, title, message, type, read, created_at)
             VALUES (?, ?, ?, ?, 'recommendation', 0, ?)`,
            [
              `notif-${crypto.randomUUID().slice(0, 8)}`,
              userId,
              `Alert Match: ${a.name}`,
              `Found ${matches.length} active ${matches.length === 1 ? 'opportunity' : 'opportunities'} including ${matches[0].title} at ${matches[0].company}.`,
              now,
            ]
          );
          createdCount += 1;
        }
      }
    }

    res.json({
      createdCount,
      notifications: listNotificationsByUser(userId),
    });
  });

  // --- 11. Dashboard Career Progress & Recent Activity ---
  router.get('/dashboard/progress', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const profile = getCandidateProfileByUserId(userId);
    const opps = listOpportunities();
    const recs = profile ? computeRecommendationsForProfile(profile, opps) : [];
    const topMatch = recs[0];

    const latestRoadmapRow = queryOne<Parameters<typeof hydrateRoadmap>[0]>(
      'SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1',
      [userId]
    );
    const latestRoadmap = latestRoadmapRow
      ? hydrateRoadmap(latestRoadmapRow, profile?.skills || [])
      : null;

    const completedMocks = queryAll<{ overall_score: number | null; role_title: string; completed_at: string | null }>(
      "SELECT overall_score, role_title, completed_at FROM mock_interview_sessions WHERE user_id = ? AND status = 'completed' ORDER BY completed_at DESC",
      [userId]
    );
    const mockScores = completedMocks.map((m) => m.overall_score).filter((v): v is number => typeof v === 'number');
    const avgMockScore = mockScores.length
      ? Math.round(mockScores.reduce((a, b) => a + b, 0) / mockScores.length)
      : null;

    const latestAts = queryOne<{ ats_score: number }>(
      'SELECT ats_score FROM resume_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    const activeAlertsCount =
      queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM job_alerts WHERE user_id = ? AND active = 1', [userId])
        ?.cnt || 0;
    const pendingRemindersCount =
      queryOne<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM application_reminders WHERE user_id = ? AND completed = 0',
        [userId]
      )?.cnt || 0;

    // Build data-grounded insights
    const insights: CareerProgressSummary['insights'] = [];
    if (topMatch && topMatch.missingSkills.length > 0) {
      const opp = opps.find((o) => o.id === topMatch.opportunityId);
      insights.push({
        title: `Unlock higher fit for ${opp?.company || 'top match'}`,
        detail: `Adding ${topMatch.missingSkills.slice(0, 2).join(' & ')} addresses missing requirements on your top ${topMatch.score}% match.`,
        actionTab: 'skill-gap',
        actionLabel: 'Open Skill Gap',
      });
    } else if (topMatch) {
      const opp = opps.find((o) => o.id === topMatch.opportunityId);
      insights.push({
        title: `Top role match: ${topMatch.score}%`,
        detail: `${opp?.title || 'Role'} at ${opp?.company || ''} aligns with all required core skills in your profile.`,
        actionTab: 'recommendations',
        actionLabel: 'View AI Matches',
      });
    }

    if (!latestAts) {
      insights.push({
        title: 'Run your first ATS Resume Audit',
        detail: 'Score section structure, quantified metrics, and missing keywords against real job descriptions.',
        actionTab: 'resume-intelligence',
        actionLabel: 'Audit Resume',
      });
    } else if (latestAts.ats_score < 80) {
      insights.push({
        title: `Latest ATS score: ${latestAts.ats_score}/100`,
        detail: 'Tighten quantified metrics and missing role keywords to push past the 80+ ATS threshold.',
        actionTab: 'resume-intelligence',
        actionLabel: 'Improve Resume',
      });
    }

    if (completedMocks.length === 0) {
      insights.push({
        title: 'Practice a role-based Mock Interview',
        detail: 'Test Technical & HR answers with rubric scoring and improvement feedback before live rounds.',
        actionTab: 'mock-interview',
        actionLabel: 'Start Practice',
      });
    }

    if (!latestRoadmap) {
      insights.push({
        title: 'Create a Personalized Career Roadmap',
        detail: 'Track Beginner, Intermediate, and Advanced milestones synced with your profile skills.',
        actionTab: 'career-roadmap',
        actionLabel: 'Build Roadmap',
      });
    }

    // Merge Recent Activity
    const activity: DashboardActivityItem[] = [];
    const apps = listApplicationsByUser(userId);
    for (const a of apps.slice(0, 5)) {
      const lastH = a.history?.[a.history.length - 1];
      const iso = lastH?.changedAt || a.updatedAt || a.appliedAt || new Date().toISOString();
      activity.push({
        id: `act-app-${a.id}`,
        kind: 'application',
        title: `${a.company} — ${a.status}`,
        description: lastH?.note || `Application for ${a.opportunityTitle}`,
        timestamp: formatRelative(iso),
        isoDate: iso,
      });
    }
    const interviews = listInterviewsByUser(userId);
    for (const iv of interviews.slice(0, 3)) {
      const iso = iv.targetTimestamp ? new Date(iv.targetTimestamp).toISOString() : new Date().toISOString();
      activity.push({
        id: `act-int-${iv.id}`,
        kind: 'interview',
        title: `Interview (${iv.status}): ${iv.company}`,
        description: `${iv.roundName}${iv.selectedDate ? ` · ${iv.selectedDate}` : ' · Awaiting slot'}`,
        timestamp: iv.selectedDate || 'Upcoming',
        isoDate: new Date(Date.now() - 3600000).toISOString(),
      });
    }
    for (const mk of completedMocks.slice(0, 3)) {
      if (mk.completed_at) {
        activity.push({
          id: `act-mk-${mk.completed_at}`,
          kind: 'mock_interview',
          title: `Mock Interview Completed (${mk.overall_score ?? 0}/100)`,
          description: `Practiced for ${mk.role_title}`,
          timestamp: formatRelative(mk.completed_at),
          isoDate: mk.completed_at,
        });
      }
    }
    if (latestRoadmap) {
      activity.push({
        id: `act-rm-${latestRoadmap.id}`,
        kind: 'roadmap',
        title: `Roadmap: ${latestRoadmap.targetRole}`,
        description: `${latestRoadmap.completedSkills}/${latestRoadmap.totalSkills} skills completed (${latestRoadmap.readinessScore}% readiness)`,
        timestamp: formatRelative(latestRoadmap.updatedAt),
        isoDate: latestRoadmap.updatedAt,
      });
    }

    activity.sort((a, b) => b.isoDate.localeCompare(a.isoDate));

    const summary: CareerProgressSummary = {
      profileCompletion: profile?.profileCompletion || 0,
      roadmapReadiness: latestRoadmap?.readinessScore || 0,
      roadmapTargetRole: latestRoadmap?.targetRole || null,
      mockInterviewsCompleted: completedMocks.length,
      avgMockScore,
      topMatchScore: topMatch?.score || 0,
      latestAtsScore: latestAts?.ats_score ?? null,
      activeAlertsCount,
      pendingRemindersCount,
      insights: insights.slice(0, 3),
      recentActivity: activity.slice(0, 8),
    };

    res.json({ progress: summary });
  });

  return router;
}

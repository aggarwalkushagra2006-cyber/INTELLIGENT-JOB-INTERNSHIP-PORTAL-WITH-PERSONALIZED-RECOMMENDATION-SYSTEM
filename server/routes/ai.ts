import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { execute, queryAll } from '../db.ts';
import { getCandidateProfileByUserId, getOpportunityById, listOpportunities } from '../dataAccess.ts';
import { computeRecommendationsForProfile } from '../recommendationEngine.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_TIMEOUT_MS = 75_000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.length < 10) {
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

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error('GEMINI_REQUEST_TIMEOUT'));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function formatGeminiError(err: unknown, fallback: string): { status: number; code: string; error: string } {
  const raw = err instanceof Error ? err.message : fallback;
  const lower = raw.toLowerCase();

  if (raw === 'GEMINI_REQUEST_TIMEOUT' || lower.includes('timeout') || lower.includes('aborted')) {
    return {
      status: 504,
      code: 'AI_TIMEOUT',
      error: 'Gemini AI took too long to respond. Please retry with a shorter or more specific prompt.',
    };
  }
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('unauthenticated')
  ) {
    return {
      status: 502,
      code: 'AI_AUTH_ERROR',
      error:
        'Gemini API key was rejected or lacks permission. Verify GEMINI_API_KEY in AI Studio Secrets (or your local .env file) and restart the server.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('429')) {
    return {
      status: 429,
      code: 'AI_RATE_LIMITED',
      error: 'Gemini API rate limit or quota exceeded. Please wait a moment and try again.',
    };
  }
  if (lower.includes('not_found') || lower.includes('is not found') || lower.includes('404')) {
    return {
      status: 502,
      code: 'AI_MODEL_UNAVAILABLE',
      error: `The configured Gemini model (${GEMINI_MODEL}) is not accessible with the current API key.`,
    };
  }
  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('econnreset')) {
    return {
      status: 502,
      code: 'AI_NETWORK_ERROR',
      error: 'Could not reach the Gemini AI service. Check your internet connection and retry.',
    };
  }
  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    error: `Gemini AI service error: ${raw}`,
  };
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

export function createAiRouter(): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/status', (_req: AuthenticatedRequest, res: Response) => {
    const client = getGeminiClient();
    res.json({
      configured: Boolean(client),
      model: GEMINI_MODEL,
    });
  });

  // 1a. Load persisted Copilot chat history
  router.get('/chat/history', (req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
      created_at: string;
    }>(
      `SELECT id, role, content, created_at
       FROM ai_chat_messages
       WHERE user_id = ?
       ORDER BY created_at ASC, rowid ASC
       LIMIT 60`,
      [req.authUser!.id]
    );

    res.json({
      messages: rows.map((r) => ({
        id: r.id,
        role: r.role,
        content: r.content,
        createdAt: r.created_at,
      })),
    });
  });

  // 1b. Clear persisted Copilot chat history
  router.delete('/chat/history', (req: AuthenticatedRequest, res: Response) => {
    execute('DELETE FROM ai_chat_messages WHERE user_id = ?', [req.authUser!.id]);
    res.json({ cleared: true });
  });

  // 1c. AI Career Assistant Chat (multi-turn, persistent)
  router.post('/chat', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your .env file (or AI Studio Secrets) and restart the server.',
      });
      return;
    }

    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({ error: 'Message is too long. Please keep prompts under 4,000 characters.' });
      return;
    }

    const userId = req.authUser!.id;
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-12) : [];

    const profile = getCandidateProfileByUserId(userId);
    const opportunities = listOpportunities();
    const topRecs = profile ? computeRecommendationsForProfile(profile, opportunities).slice(0, 5) : [];
    const topRolesContext = topRecs
      .map((r) => {
        const opp = opportunities.find((o) => o.id === r.opportunityId);
        return opp
          ? `- ${opp.title} at ${opp.company} (${opp.type}, ${opp.location}, ${opp.workMode}, ${opp.compensation.amount}) — ${r.score}% Match (Missing: ${r.missingSkills.join(', ') || 'None'})`
          : '';
      })
      .filter(Boolean)
      .join('\n');

    const systemInstruction = `You are CareerOrbit AI Career Copilot, a practical, concise, data-grounded career advisor for tech job and internship seekers.
Candidate Profile:
- Name: ${profile?.name || req.authUser!.name}
- Role: ${req.authUser!.role}
- Headline: ${profile?.headline || 'Candidate'}
- Skills: ${(profile?.skills || []).join(', ') || 'Not specified'}
- Preferred Locations: ${(profile?.preferredLocations || []).join(', ') || 'Flexible'}
- Experience: ${profile?.experienceYears || 0} years
- Top Live Portal Matches:
${topRolesContext || 'No active recommendations computed yet'}

Guidelines:
- Give clear, structured, actionable advice tailored to their profile and the live portal roles above.
- Keep responses concise and scannable using short bullet points where helpful.
- Never invent portal listings that are not in the context above; when suggesting general roles, label them clearly as general advice.`;

    // Build structured multi-turn contents using official user/model roles
    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    for (const item of rawHistory) {
      const text = typeof item?.content === 'string' ? item.content.trim() : '';
      if (!text) continue;
      const role: 'user' | 'model' = item?.role === 'user' ? 'user' : 'model';
      // Skip leading assistant greeting before the first user turn
      if (contents.length === 0 && role === 'model') continue;
      contents.push({ role, parts: [{ text: text.slice(0, 3000) }] });
    }
    // Avoid duplicating the current message if caller already appended it to history
    const lastTurn = contents[contents.length - 1];
    if (!lastTurn || lastTurn.role !== 'user' || lastTurn.parts[0]?.text !== message) {
      contents.push({ role: 'user', parts: [{ text: message }] });
    }

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        GEMINI_TIMEOUT_MS
      );

      const reply = (response.text || '').trim();
      if (!reply) {
        res.status(502).json({
          code: 'AI_EMPTY_RESPONSE',
          error: 'Gemini AI returned an empty response. Please try rephrasing your question.',
        });
        return;
      }

      const nowUser = new Date().toISOString();
      const nowAssistant = new Date(Date.now() + 1).toISOString();
      const userMsgId = `chat_${crypto.randomUUID()}`;
      const assistantMsgId = `chat_${crypto.randomUUID()}`;

      execute(
        `INSERT INTO ai_chat_messages (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)`,
        [userMsgId, userId, 'user', message, nowUser]
      );
      execute(
        `INSERT INTO ai_chat_messages (id, user_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)`,
        [assistantMsgId, userId, 'assistant', reply, nowAssistant]
      );

      res.json({
        reply,
        model: GEMINI_MODEL,
        messageId: assistantMsgId,
        createdAt: nowAssistant,
      });
    } catch (err) {
      console.error('[AI Copilot /chat error]:', err instanceof Error ? err.message : err);
      const formatted = formatGeminiError(err, 'Gemini request failed.');
      res.status(formatted.status).json({ code: formatted.code, error: formatted.error });
    }
  });

  // 2. AI Resume Analysis
  router.post('/resume-analysis', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in .env or Secrets to run Gemini Resume Analysis.',
      });
      return;
    }

    const profile = getCandidateProfileByUserId(req.authUser!.id);
    const resumeText = String(req.body?.resumeText || profile?.resumeText || '').trim();
    const targetRole = String(
      req.body?.targetRole || profile?.preferredRoles?.[0] || profile?.headline || 'Software Engineer'
    ).trim();

    if (!resumeText) {
      res.status(400).json({ error: 'Please paste or upload your resume text before running AI analysis.' });
      return;
    }

    const prompt = `Analyze the following candidate resume for the target career track: "${targetRole}".
Candidate Listed Skills: ${(profile?.skills || []).join(', ')}
Resume Content:
${resumeText.slice(0, 6000)}

Return ONLY valid JSON matching this schema (no markdown fences):
{
  "atsScore": 84,
  "summary": "2-sentence executive summary of resume readiness",
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "improvements": ["specific actionable bullet improvement 1", "improvement 2", "improvement 3"],
  "missingKeywords": ["keyword1", "keyword2", "keyword3", "keyword4"],
  "suggestedCareerPaths": ["Role Title 1", "Role Title 2", "Role Title 3"]
}`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        GEMINI_TIMEOUT_MS
      );
      const parsed = parseJsonObject<{
        atsScore: number;
        summary: string;
        strengths: string[];
        improvements: string[];
        missingKeywords: string[];
        suggestedCareerPaths: string[];
      }>(response.text);

      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected format from Gemini AI. Please retry.' });
        return;
      }
      res.json({ analysis: parsed });
    } catch (err) {
      console.error('[AI Copilot /resume-analysis error]:', err instanceof Error ? err.message : err);
      const formatted = formatGeminiError(err, 'Gemini resume analysis failed.');
      res.status(formatted.status).json({ code: formatted.code, error: formatted.error });
    }
  });

  // 3. AI Resume-to-JD Match Analysis
  router.post('/match-analysis', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in .env or Secrets to use Gemini JD Matching.',
      });
      return;
    }

    const opp = getOpportunityById(String(req.body?.opportunityId || ''));
    if (!opp) {
      res.status(404).json({ error: 'Selected opportunity not found.' });
      return;
    }

    const profile = getCandidateProfileByUserId(req.authUser!.id);
    const resumeText = String(req.body?.resumeText || profile?.resumeText || '').trim();

    const prompt = `Perform an expert Resume-to-Job-Description fit evaluation.
Opportunity: ${opp.title} at ${opp.company} (${opp.type}, ${opp.location}, ${opp.experienceLevel})
Required Skills: ${opp.requiredSkills.join(', ')}
Nice to Have: ${(opp.niceToHaveSkills || []).join(', ')}
Description: ${opp.description}
Responsibilities: ${opp.keyResponsibilities.join(' | ')}

Candidate Profile:
- Name: ${profile?.name || req.authUser!.name}
- Skills: ${(profile?.skills || []).join(', ')}
- Education: ${profile?.education || 'Not specified'}
- Resume Text: ${resumeText.slice(0, 4000)}

Return ONLY valid JSON (no markdown fences):
{
  "fitVerdict": "Strong Fit / Moderate Fit / Stretch Role",
  "estimatedMatchPercent": 86,
  "matchedCompetencies": ["skill or experience match 1", "match 2"],
  "missingSkills": ["missing skill 1", "missing skill 2"],
  "tailoredCoverNote": "A crisp 3-sentence personalized cover note for this role",
  "upskillingPlan": ["7-day action step 1", "step 2", "step 3"]
}`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        GEMINI_TIMEOUT_MS
      );
      const parsed = parseJsonObject<Record<string, unknown>>(response.text);
      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected response format from Gemini AI.' });
        return;
      }
      res.json({ matchAnalysis: parsed, opportunity: opp });
    } catch (err) {
      console.error('[AI Copilot /match-analysis error]:', err instanceof Error ? err.message : err);
      const formatted = formatGeminiError(err, 'Gemini match analysis failed.');
      res.status(formatted.status).json({ code: formatted.code, error: formatted.error });
    }
  });

  // 4. AI Interview Prep for Specific Role
  router.post('/interview-prep', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in .env or Secrets to generate live Gemini interview prep.',
      });
      return;
    }

    const opp = getOpportunityById(String(req.body?.opportunityId || ''));
    if (!opp) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    const profile = getCandidateProfileByUserId(req.authUser!.id);

    const prompt = `Act as an engineering hiring manager at ${opp.company} preparing interview guidance for ${opp.title}.
Role Location: ${opp.location}, Compensation: ${opp.compensation.amount}
Required Skills: ${opp.requiredSkills.join(', ')}
Candidate: ${profile?.name || req.authUser!.name}, Skills: ${(profile?.skills || []).join(', ')}

Return ONLY valid JSON (no markdown fences):
{
  "interviewQuestions": [
    "Technical question 1 tailored to this role and stack",
    "Architecture or debugging question 2",
    "Behavioral / product impact question 3"
  ],
  "gapRecommendations": [
    "Actionable preparation tip 1",
    "Actionable preparation tip 2"
  ],
  "tailoredPitch": "A concise 2-sentence candidate introduction pitch",
  "salaryInsight": "Tactical compensation & negotiation insight for this level"
}`;

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
        GEMINI_TIMEOUT_MS
      );
      const parsed = parseJsonObject<Record<string, unknown>>(response.text);
      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected format from Gemini AI.' });
        return;
      }
      res.json({ prep: parsed });
    } catch (err) {
      console.error('[AI Copilot /interview-prep error]:', err instanceof Error ? err.message : err);
      const formatted = formatGeminiError(err, 'Gemini interview prep failed.');
      res.status(formatted.status).json({ code: formatted.code, error: formatted.error });
    }
  });

  return router;
}

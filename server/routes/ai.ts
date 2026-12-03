import { Router, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { getCandidateProfileByUserId, getOpportunityById, listOpportunities } from '../dataAccess.ts';
import { computeRecommendationsForProfile } from '../recommendationEngine.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';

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

  // 1. AI Career Assistant Chat
  router.post('/chat', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in .env or Secrets to use live Gemini AI.',
      });
      return;
    }

    const message = String(req.body?.message || '').trim();
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const profile = getCandidateProfileByUserId(req.authUser!.id);
    const opportunities = listOpportunities();
    const topRecs = profile ? computeRecommendationsForProfile(profile, opportunities).slice(0, 4) : [];
    const topRolesContext = topRecs
      .map((r) => {
        const opp = opportunities.find((o) => o.id === r.opportunityId);
        return opp
          ? `- ${opp.title} at ${opp.company} (${opp.type}, ${opp.workMode}, ${opp.compensation.amount}) — ${r.score}% Match (Missing: ${r.missingSkills.join(', ') || 'None'})`
          : '';
      })
      .filter(Boolean)
      .join('\n');

    const systemContext = `You are CareerOrbit AI Career Advisor, a practical, concise, data-grounded career mentor for tech job and internship seekers.
Candidate Profile:
- Name: ${profile?.name || req.authUser!.name}
- Headline: ${profile?.headline || 'Candidate'}
- Skills: ${(profile?.skills || []).join(', ') || 'Not specified'}
- Preferred Locations: ${(profile?.preferredLocations || []).join(', ') || 'Flexible'}
- Experience: ${profile?.experienceYears || 0} years
- Top Database Matches:
${topRolesContext || 'None computed yet'}

Conversation History:
${history.map((m: { role?: string; content?: string }) => `${m.role === 'user' ? 'Candidate' : 'Advisor'}: ${m.content}`).join('\n')}

Candidate Question: ${message}
Provide clear, actionable, concise guidance tailored to their profile and real portal roles.`;

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: systemContext,
      });
      res.json({ reply: response.text || 'I could not generate a response right now. Please try again.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      res.status(502).json({ error: `Gemini AI service error: ${msg}` });
    }
  });

  // 2. AI Resume Analysis
  router.post('/resume-analysis', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in .env or Secrets to run Gemini Resume Analysis.',
      });
      return;
    }

    const profile = getCandidateProfileByUserId(req.authUser!.id);
    const resumeText = String(req.body?.resumeText || profile?.resumeText || '').trim();
    const targetRole = String(req.body?.targetRole || profile?.preferredRoles?.[0] || profile?.headline || 'Software Engineer').trim();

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
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
      });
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
      const msg = err instanceof Error ? err.message : 'Gemini resume analysis failed.';
      res.status(502).json({ error: `Gemini AI service error: ${msg}` });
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
- Name: ${profile?.name}
- Skills: ${(profile?.skills || []).join(', ')}
- Education: ${profile?.education}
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
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
      });
      const parsed = parseJsonObject<Record<string, unknown>>(response.text);
      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected response format from Gemini AI.' });
        return;
      }
      res.json({ matchAnalysis: parsed, opportunity: opp });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini match analysis failed.';
      res.status(502).json({ error: `Gemini AI service error: ${msg}` });
    }
  });

  // 4. AI Interview Prep for Specific Role
  router.post('/interview-prep', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in .env or Secrets to generate live Gemini interview prep.',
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
Candidate: ${profile?.name}, Skills: ${(profile?.skills || []).join(', ')}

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
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
      });
      const parsed = parseJsonObject<Record<string, unknown>>(response.text);
      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected format from Gemini AI.' });
        return;
      }
      res.json({ prep: parsed });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini interview prep failed.';
      res.status(502).json({ error: `Gemini AI service error: ${msg}` });
    }
  });

  return router;
}

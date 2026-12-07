import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { execute, queryAll } from '../db.ts';
import { getCandidateProfileByUserId, getOpportunityById, listOpportunities } from '../dataAccess.ts';
import { computeRecommendationsForProfile } from '../recommendationEngine.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';

const GEMINI_PRIMARY_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const GEMINI_ATTEMPT_TIMEOUT_MS = 35_000;
const GEMINI_TOTAL_BUDGET_MS = 95_000;

export function getGeminiClient(): GoogleGenAI | null {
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

async function withTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(controller.signal),
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('GEMINI_REQUEST_TIMEOUT'));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isTransientGeminiError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  return (
    raw === 'GEMINI_REQUEST_TIMEOUT' ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('"code":503') ||
    lower.includes('503') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  );
}

export async function generateWithFailover(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    systemInstruction?: string;
    responseMimeType?: string;
  }
) {
  const startedAt = Date.now();
  const attempts: Array<{ model: string; useLowThinking: boolean; backoffMs: number }> = [
    { model: GEMINI_PRIMARY_MODEL, useLowThinking: true, backoffMs: 500 },
    { model: GEMINI_FALLBACK_MODEL, useLowThinking: false, backoffMs: 1200 },
    { model: GEMINI_PRIMARY_MODEL, useLowThinking: true, backoffMs: 2200 },
    { model: GEMINI_FALLBACK_MODEL, useLowThinking: false, backoffMs: 0 },
  ];

  let lastErr: unknown;
  let lastTransientErr: unknown;
  for (let i = 0; i < attempts.length; i++) {
    const elapsed = Date.now() - startedAt;
    const remaining = GEMINI_TOTAL_BUDGET_MS - elapsed;
    if (remaining < 5_000) break;

    const { model, useLowThinking, backoffMs } = attempts[i];
    const attemptTimeout = Math.min(GEMINI_ATTEMPT_TIMEOUT_MS, remaining);

    try {
      return await withTimeout(
        (abortSignal) =>
          ai.models.generateContent({
            model,
            contents: params.contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
            config: {
              abortSignal,
              ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
              ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
              ...(useLowThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            },
          }),
        attemptTimeout
      );
    } catch (err) {
      lastErr = err;
      const transient = isTransientGeminiError(err);
      if (transient) lastTransientErr = err;
      const raw = err instanceof Error ? err.message : String(err || '');
      const lower = raw.toLowerCase();
      const isNotFound =
        lower.includes('not_found') ||
        lower.includes('is not found') ||
        lower.includes('404');

      if (i < attempts.length - 1 && (transient || isNotFound)) {
        const waitMs = Math.min(backoffMs, Math.max(0, remaining - 5_000));
        if (waitMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }
        continue;
      }
      throw lastTransientErr || err;
    }
  }
  throw lastTransientErr || lastErr;
}

function logGeminiFailure(route: string, formatted: { status: number; code: string; error: string }, err: unknown): void {
  const raw = err instanceof Error ? err.message : String(err);
  if (formatted.code === 'AI_TIMEOUT' || formatted.code === 'AI_OVERLOADED' || formatted.code === 'AI_RATE_LIMITED') {
    console.warn(`[AI Copilot ${route}]: ${formatted.code} (${formatted.status})`);
  } else {
    console.error(`[AI Copilot ${route} error]:`, raw);
  }
}

export function extractResponseText(response: {
  text?: string;
  candidates?: Array<{
    finishReason?: string;
    content?: { parts?: Array<{ text?: string; thought?: boolean }> };
  }>;
}): { text: string; finishReason?: string } {
  const direct = (response.text || '').trim();
  if (direct) {
    return { text: direct, finishReason: response.candidates?.[0]?.finishReason };
  }
  const candidate = response.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  const joined = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text!.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
  return { text: joined, finishReason: candidate?.finishReason };
}

export function formatGeminiError(err: unknown, fallback: string): { status: number; code: string; error: string } {
  const raw = err instanceof Error ? err.message : fallback;
  const lower = raw.toLowerCase();

  if (raw === 'GEMINI_REQUEST_TIMEOUT' || lower.includes('timeout') || lower.includes('aborted')) {
    return {
      status: 504,
      code: 'AI_TIMEOUT',
      error: 'CareerOrbit AI took too long to respond. Please retry with a shorter or more specific prompt.',
    };
  }
  if (
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('"code":503')
  ) {
    return {
      status: 503,
      code: 'AI_OVERLOADED',
      error: 'CareerOrbit AI is currently busy due to high traffic. Please wait a few seconds and click Retry.',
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
      error: 'Server AI configuration is invalid or unauthorized. Please verify your server environment key and restart.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('429')) {
    return {
      status: 429,
      code: 'AI_RATE_LIMITED',
      error: 'AI request limit reached. Please wait a moment and try again.',
    };
  }
  if (lower.includes('not_found') || lower.includes('is not found') || lower.includes('404')) {
    return {
      status: 502,
      code: 'AI_MODEL_UNAVAILABLE',
      error: 'CareerOrbit AI service is temporarily unavailable for this configuration.',
    };
  }
  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('econnreset')) {
    return {
      status: 502,
      code: 'AI_NETWORK_ERROR',
      error: 'Could not reach the CareerOrbit AI service. Check your internet connection and retry.',
    };
  }
  return {
    status: 502,
    code: 'AI_UPSTREAM_ERROR',
    error: 'CareerOrbit AI encountered a temporary error. Please click Retry.',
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
          'CareerOrbit AI is not configured on the server. Add your API key to .env and restart the server.',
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
- Never invent portal listings that are not in the context above; when suggesting general roles, label them clearly as general advice.
- You are strictly CareerOrbit AI Copilot. Never mention underlying model names, version IDs, or external AI providers if asked who you are.`;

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
      let reply = '';
      let finishReason: string | undefined;

      for (let emptyRetry = 0; emptyRetry < 2; emptyRetry++) {
        const response = await generateWithFailover(ai, {
          contents,
          systemInstruction,
        });
        const extracted = extractResponseText(response);
        reply = extracted.text;
        finishReason = extracted.finishReason;
        if (reply) break;
        if (finishReason === 'SAFETY' || finishReason === 'RECITATION') break;
        await new Promise((resolve) => setTimeout(resolve, 400));
      }

      if (!reply) {
        const reasonHint =
          finishReason === 'SAFETY'
            ? 'Your prompt could not be processed. Please rephrase your question.'
            : 'CareerOrbit AI returned an empty response. Please click Retry or rephrase your question.';
        res.status(502).json({
          code: 'AI_EMPTY_RESPONSE',
          error: reasonHint,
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
        messageId: assistantMsgId,
        createdAt: nowAssistant,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI request failed.');
      logGeminiFailure('/chat', formatted, err);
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
          'Server AI key is not configured. Configure it in server environment variables to run CareerOrbit AI Resume Analysis.',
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
      const response = await generateWithFailover(ai, {
        contents: prompt,
        responseMimeType: 'application/json',
      });
      const { text: rawJson } = extractResponseText(response);
      const parsed = parseJsonObject<{
        atsScore: number;
        summary: string;
        strengths: string[];
        improvements: string[];
        missingKeywords: string[];
        suggestedCareerPaths: string[];
      }>(rawJson);

      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected format from CareerOrbit AI. Please retry.' });
        return;
      }
      res.json({ analysis: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI resume analysis failed.');
      logGeminiFailure('/resume-analysis', formatted, err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.error });
    }
  });

  // 3. AI Resume-to-JD Match Analysis
  router.post('/match-analysis', async (req: AuthenticatedRequest, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_NOT_CONFIGURED',
        error: 'Server AI key is not configured. Configure it in server environment variables to use CareerOrbit AI JD Matching.',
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
      const response = await generateWithFailover(ai, {
        contents: prompt,
        responseMimeType: 'application/json',
      });
      const parsed = parseJsonObject<Record<string, unknown>>(extractResponseText(response).text);
      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected response format from CareerOrbit AI.' });
        return;
      }
      res.json({ matchAnalysis: parsed, opportunity: opp });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI match analysis failed.');
      logGeminiFailure('/match-analysis', formatted, err);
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
          'Server AI key is not configured. Configure it in server environment variables to generate live CareerOrbit AI interview prep.',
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
      const response = await generateWithFailover(ai, {
        contents: prompt,
        responseMimeType: 'application/json',
      });
      const parsed = parseJsonObject<Record<string, unknown>>(extractResponseText(response).text);
      if (!parsed) {
        res.status(502).json({ error: 'Received an unexpected format from CareerOrbit AI.' });
        return;
      }
      res.json({ prep: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI interview prep failed.');
      logGeminiFailure('/interview-prep', formatted, err);
      res.status(formatted.status).json({ code: formatted.code, error: formatted.error });
    }
  });

  return router;
}

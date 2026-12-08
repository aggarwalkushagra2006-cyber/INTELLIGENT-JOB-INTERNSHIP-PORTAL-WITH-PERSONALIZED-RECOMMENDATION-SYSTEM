import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { execute, queryAll } from '../db.ts';
import { getCandidateProfileByUserId, getOpportunityById, listOpportunities } from '../dataAccess.ts';
import { computeRecommendationsForProfile } from '../recommendationEngine.ts';
import { analyzeResumeAts } from '../intelligence.ts';
import { requireAuth, type AuthenticatedRequest } from './auth.ts';

const GEMINI_PRIMARY_MODEL = (process.env.AI_PRIMARY_MODEL || '').trim() || 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = (process.env.AI_FALLBACK_MODEL || '').trim() || 'gemini-3.1-flash-lite';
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
      demoMode: !client,
    });
  });

  function buildDemoChatReply(req: AuthenticatedRequest, message: string): string {
    const userId = req.authUser!.id;
    const profile = getCandidateProfileByUserId(userId);
    const opportunities = listOpportunities();
    const topRecs = profile ? computeRecommendationsForProfile(profile, opportunities).slice(0, 3) : [];
    const firstName = (profile?.name || req.authUser!.name || 'there').split(' ')[0];
    const skills = profile?.skills || [];
    const q = message.toLowerCase();

    const matchedLines = topRecs
      .map((r) => {
        const opp = opportunities.find((o) => o.id === r.opportunityId);
        if (!opp) return null;
        return `- **${opp.title}** at **${opp.company}** (${opp.location} · ${opp.workMode} · ${opp.compensation.amount}) — **${r.score}% match**${
          r.missingSkills.length ? ` · Learn next: \`${r.missingSkills.slice(0, 2).join('`, `')}\`` : ''
        }`;
      })
      .filter(Boolean)
      .join('\n');

    const missingPool = Array.from(
      new Set(topRecs.flatMap((r) => r.missingSkills))
    ).slice(0, 4);

    if (/\b(who are you|what are you|model|introduce)\b/.test(q)) {
      return `Hi ${firstName}! I'm **CareerOrbit AI Copilot** *(running in Local Demo Mode right now)*. I analyze your profile skills, portal opportunities, and ATS metrics locally to help with job matches, interview prep, resumes, and roadmaps.`;
    }
    if (/\b(salary|stipend|ctc|lpa|package|pay|negotiat)\b/.test(q)) {
      return `### Indicative Compensation Guidance (India · Demo Estimate)\n- **Internships (Tech/AI):** Typically ₹15,000 – ₹45,000/month depending on city, company stage, and role.\n- **Fresher Software / Full Stack (0–1 yr):** Often ₹5 – ₹12 LPA (higher at product companies).\n- **Data / AI-ML (0–2 yrs):** Commonly ₹6 – ₹14 LPA.\n\n*Note: These are sample market estimates, not guaranteed offers. Check the **Salary Insights** tab for charts built from active portal listings.*`;
    }
    if (/\b(interview|pitch|question|dsa|hr|behavioral)\b/.test(q)) {
      const role = profile?.preferredRoles?.[0] || profile?.headline || 'Software Engineer';
      return `### Quick Interview Prep for **${role}** *(Demo Advisor)*\n1. **30-Second Pitch:** *"Hi, I'm ${profile?.name || firstName}, focused on ${role} with hands-on skills in ${skills.slice(0, 4).join(', ') || 'modern web & backend development'}. I enjoy shipping reliable, measurable projects and am excited to contribute to your team."*\n2. **Technical Focus:** Be ready to explain one architecture trade-off, API error handling, and database indexing from your strongest project.\n3. **Behavioral Prompt (STAR):** Prepare one story where you debugged a tricky production or project issue under a deadline.\n\nTip: Open the **Mock Interview** tab for full rubric-scored Q&A offline.`;
    }
    if (/\b(resume|ats|cv|bullet)\b/.test(q)) {
      return `### Resume Quick Checklist *(Demo Advisor)*\n- **Lead with quantified impact:** Replace *"Worked on React app"* with *"Built 6 reusable React/TypeScript views, cutting page load time by 32%."*\n- **Mirror target keywords:** Based on your top portal matches, consider highlighting or adding ${missingPool.length ? missingPool.map((s) => `\`${s}\``).join(', ') : '`TypeScript`, `SQL`, `Docker`'}.\n- **Keep formatting ATS-clean:** Single column, standard section headings (*Education, Skills, Projects, Experience*), and consistent dates.\n\nRun a full local score anytime in the **Resume Analyzer** tab!`;
    }
    if (/\b(roadmap|learn|skill|gap|plan|week|month)\b/.test(q)) {
      return `### 4-Week Focused Skill Plan *(Demo Advisor)*\n- **Your current strengths:** ${skills.slice(0, 6).join(', ') || 'Add skills in your Profile to personalize this further'}\n- **Highest-leverage skills to add next:** ${missingPool.length ? missingPool.map((s) => `**${s}**`).join(', ') : '**System Design, Docker, Automated Testing**'}\n- **Week 1–2:** Complete core tutorials & build a mini-project using ${missingPool[0] || 'Docker & REST APIs'}.\n- **Week 3:** Add tests, documentation, and deploy a live demo link.\n- **Week 4:** Update your resume bullets and run 2 sessions in **Mock Interview**.\n\nOpen **Career Roadmap** to track milestone checkboxes persistently.`;
    }

    return `### Personalized Matches for ${firstName} *(Local Demo Mode)*\nBased on your profile skills (${skills.slice(0, 5).join(', ') || 'not listed yet'}), here are your top active portal matches:\n\n${matchedLines || '- Add skills in **Profile** to compute personalized recommendations.'}\n\n${
      missingPool.length
        ? `**Next skills to boost your match score:** ${missingPool.map((s) => `\`${s}\``).join(', ')}\n\n`
        : ''
    }*Live AI is currently offline or unconfigured, so this answer was generated locally from your real profile & portal data.*`;
  }

  function persistChatTurn(userId: string, message: string, reply: string) {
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
    return { assistantMsgId, nowAssistant };
  }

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

  function buildCopilotContext(req: AuthenticatedRequest, message: string) {
    const userId = req.authUser!.id;
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-14) : [];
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

    const educationSummary = profile?.education?.trim() || 'Not specified';

    const systemInstruction = `You are CareerOrbit AI Career Copilot, an expert, practical, data-grounded career advisor for job and internship seekers across India and global remote roles.
Candidate Profile:
- Name: ${profile?.name || req.authUser!.name}
- Account Role: ${req.authUser!.role}
- Headline: ${profile?.headline || 'Candidate'}
- Education: ${educationSummary}
- Target Roles: ${(profile?.preferredRoles || []).join(', ') || 'Open'}
- Skills: ${(profile?.skills || []).join(', ') || 'Not specified'}
- Preferred Locations: ${(profile?.preferredLocations || []).join(', ') || 'All India / Remote'}
- Experience: ${profile?.experienceYears || 0} years
- Resume Uploaded: ${profile?.resumeText && profile.resumeText.length > 50 ? 'Yes' : 'No'}
- Top Portal Matches:
${topRolesContext || 'No active recommendations computed yet'}

Capabilities & Guidelines:
- Help with technical questions, career paths, placements, resume critiques, mock interview Q&A, skill gap plans, salary range guidance, and job/internship strategy.
- Give clear, structured, actionable advice tailored to the candidate's profile and skills using Markdown headings, short bullet points, and code blocks when helpful.
- Never invent portal job listings or guaranteed salary numbers; when sharing general market salary guidance, label it clearly as an estimate.
- Never claim a resume readiness score is an official score from any employer's ATS.
- You are strictly CareerOrbit AI Copilot. Never mention underlying model names, version IDs, or external AI providers if asked who you are.`;

    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    for (const item of rawHistory) {
      const text = typeof item?.content === 'string' ? item.content.trim() : '';
      if (!text) continue;
      const role: 'user' | 'model' = item?.role === 'user' ? 'user' : 'model';
      if (contents.length === 0 && role === 'model') continue;
      contents.push({ role, parts: [{ text: text.slice(0, 3000) }] });
    }
    const lastTurn = contents[contents.length - 1];
    if (!lastTurn || lastTurn.role !== 'user' || lastTurn.parts[0]?.text !== message) {
      contents.push({ role: 'user', parts: [{ text: message }] });
    }

    return { userId, systemInstruction, contents };
  }

  // 1c. AI Career Assistant Chat (non-streaming multi-turn, persistent + Demo Mode fallback)
  router.post('/chat', async (req: AuthenticatedRequest, res: Response) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({ error: 'Message is too long. Please keep prompts under 4,000 characters.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      const reply = buildDemoChatReply(req, message);
      const { assistantMsgId, nowAssistant } = persistChatTurn(req.authUser!.id, message, reply);
      res.json({ reply, messageId: assistantMsgId, createdAt: nowAssistant, demoMode: true });
      return;
    }

    const { userId, systemInstruction, contents } = buildCopilotContext(req, message);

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
        if (finishReason === 'SAFETY') {
          res.status(400).json({
            code: 'AI_BLOCKED',
            error: 'Your prompt could not be processed. Please rephrase your question.',
          });
          return;
        }
        const fallbackReply = buildDemoChatReply(req, message);
        const { assistantMsgId, nowAssistant } = persistChatTurn(userId, message, fallbackReply);
        res.json({ reply: fallbackReply, messageId: assistantMsgId, createdAt: nowAssistant, demoMode: true });
        return;
      }

      const { assistantMsgId, nowAssistant } = persistChatTurn(userId, message, reply);
      res.json({
        reply,
        messageId: assistantMsgId,
        createdAt: nowAssistant,
        demoMode: false,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI request failed.');
      logGeminiFailure('/chat', formatted, err);
      // Graceful Demo Mode fallback so chat never hits a dead end when external API is unavailable
      const fallbackReply = buildDemoChatReply(req, message);
      const { assistantMsgId, nowAssistant } = persistChatTurn(userId, message, fallbackReply);
      res.json({
        reply: fallbackReply,
        messageId: assistantMsgId,
        createdAt: nowAssistant,
        demoMode: true,
      });
    }
  });

  // 1d. AI Career Assistant Chat (Server-Sent Events real-time streaming + Demo Mode fallback)
  router.post('/chat/stream', async (req: AuthenticatedRequest, res: Response) => {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({ error: 'Message is too long. Please keep prompts under 4,000 characters.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const sendDemoFallbackStream = () => {
      const fallbackReply = buildDemoChatReply(req, message);
      const { assistantMsgId, nowAssistant } = persistChatTurn(req.authUser!.id, message, fallbackReply);
      sendEvent({ delta: fallbackReply });
      sendEvent({ done: true, messageId: assistantMsgId, createdAt: nowAssistant, demoMode: true });
      if (!res.writableEnded) res.end();
    };

    const ai = getGeminiClient();
    if (!ai) {
      sendDemoFallbackStream();
      return;
    }

    const { userId, systemInstruction, contents } = buildCopilotContext(req, message);

    const controller = new AbortController();
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        controller.abort();
      }
    });

    const attempts: Array<{ model: string; useLowThinking: boolean }> = [
      { model: GEMINI_PRIMARY_MODEL, useLowThinking: GEMINI_PRIMARY_MODEL.includes('gemini-4') },
      { model: GEMINI_FALLBACK_MODEL, useLowThinking: false },
    ];

    let fullReply = '';
    let lastErr: unknown;

    try {
      for (let i = 0; i < attempts.length; i++) {
        if (clientClosed) break;
        const { model, useLowThinking } = attempts[i];
        const timeoutTimer = setTimeout(() => controller.abort(), GEMINI_ATTEMPT_TIMEOUT_MS);

        try {
          const stream = await ai.models.generateContentStream({
            model,
            contents,
            config: {
              abortSignal: controller.signal,
              systemInstruction,
              ...(useLowThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            },
          });

          for await (const chunk of stream) {
            if (clientClosed) break;
            const c = chunk as {
              text?: string;
              candidates?: Array<{
                content?: { parts?: Array<{ text?: string; thought?: boolean }> };
              }>;
            };
            const parts = c.candidates?.[0]?.content?.parts || [];
            const deltaText =
              parts.length > 0
                ? parts
                    .filter((p) => p && !p.thought && typeof p.text === 'string')
                    .map((p) => p.text || '')
                    .join('')
                : typeof c.text === 'string'
                ? c.text
                : '';
            if (deltaText) {
              fullReply += deltaText;
              sendEvent({ delta: deltaText });
            }
          }

          clearTimeout(timeoutTimer);
          if (fullReply.trim().length > 0) {
            break;
          }
        } catch (err) {
          clearTimeout(timeoutTimer);
          lastErr = err;
          if (clientClosed || fullReply.trim().length > 0) {
            break;
          }
          const raw = err instanceof Error ? err.message : String(err || '');
          const lower = raw.toLowerCase();
          const canRetry =
            isTransientGeminiError(err) ||
            lower.includes('not_found') ||
            lower.includes('is not found') ||
            lower.includes('404');
          if (i < attempts.length - 1 && canRetry) {
            await new Promise((resolve) => setTimeout(resolve, 400));
            continue;
          }
          throw err;
        }
      }

      if (clientClosed) {
        if (!res.writableEnded) res.end();
        return;
      }

      const trimmedReply = fullReply.trim();
      if (!trimmedReply) {
        if (lastErr) {
          const formatted = formatGeminiError(lastErr, 'CareerOrbit AI request failed.');
          logGeminiFailure('/chat/stream', formatted, lastErr);
        }
        sendDemoFallbackStream();
        return;
      }

      const { assistantMsgId, nowAssistant } = persistChatTurn(userId, message, trimmedReply);
      sendEvent({
        done: true,
        messageId: assistantMsgId,
        createdAt: nowAssistant,
        demoMode: false,
      });
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI streaming failed.');
      logGeminiFailure('/chat/stream', formatted, err);
      sendDemoFallbackStream();
    }
  });

  // 2. AI Resume Analysis (with local ATS Demo Mode fallback)
  router.post('/resume-analysis', async (req: AuthenticatedRequest, res: Response) => {
    const profile = getCandidateProfileByUserId(req.authUser!.id);
    const resumeText = String(req.body?.resumeText || profile?.resumeText || '').trim();
    const targetRole = String(
      req.body?.targetRole || profile?.preferredRoles?.[0] || profile?.headline || 'Software Engineer'
    ).trim();

    if (!resumeText) {
      res.status(400).json({ error: 'Please paste or upload your resume text before running analysis.' });
      return;
    }

    const buildDemoResumePayload = () => {
      const report = analyzeResumeAts({
        resumeText,
        filename: 'Resume.txt',
        targetRole,
        profile,
        allOpportunities: listOpportunities(),
      });
      const derivedStrengths: string[] = [];
      if (report.detectedSkills.length > 0) {
        derivedStrengths.push(
          `Detected ${report.detectedSkills.length} relevant skills: ${report.detectedSkills.slice(0, 5).join(', ')}.`
        );
      }
      if (report.quantifiedMetricsCount > 0) {
        derivedStrengths.push(
          `Includes ${report.quantifiedMetricsCount} quantified impact metric${report.quantifiedMetricsCount === 1 ? '' : 's'}.`
        );
      }
      if (report.actionVerbsFound.length > 0) {
        derivedStrengths.push(
          `Strong action verbs found: ${report.actionVerbsFound.slice(0, 4).join(', ')}.`
        );
      }
      const completeSections = report.sections
        .filter((s) => s.status === 'present')
        .map((s) => s.section);
      if (completeSections.length > 0) {
        derivedStrengths.push(`Key sections present: ${completeSections.slice(0, 4).join(', ')}.`);
      }

      return {
        atsScore: report.atsScore,
        summary: `Demo Mode readiness estimate: ${report.atsScore}/100 for ${targetRole} (${report.wordCount} words, ${report.detectedSkills.length} skills detected, ${report.quantifiedMetricsCount} quantified metrics). Not an official employer ATS score.`,
        strengths:
          derivedStrengths.length > 0
            ? derivedStrengths.slice(0, 4)
            : ['Clear plain-text resume structure suitable for automated parsing.'],
        improvements:
          report.suggestions.length > 0
            ? report.suggestions.slice(0, 4)
            : ['Add quantified percentages/metrics to top project bullets.'],
        missingKeywords: report.missingKeywords.slice(0, 6),
        suggestedCareerPaths: [targetRole, 'Full Stack Developer', 'Software Engineer'],
      };
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.json({ analysis: buildDemoResumePayload(), demoMode: true });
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
        res.json({ analysis: buildDemoResumePayload(), demoMode: true });
        return;
      }
      res.json({ analysis: parsed, demoMode: false });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI resume analysis failed.');
      logGeminiFailure('/resume-analysis', formatted, err);
      res.json({ analysis: buildDemoResumePayload(), demoMode: true });
    }
  });

  // 3. AI Resume-to-JD Match Analysis (with local Demo Mode fallback)
  router.post('/match-analysis', async (req: AuthenticatedRequest, res: Response) => {
    const opp = getOpportunityById(String(req.body?.opportunityId || ''));
    if (!opp) {
      res.status(404).json({ error: 'Selected opportunity not found.' });
      return;
    }

    const profile = getCandidateProfileByUserId(req.authUser!.id);
    const resumeText = String(req.body?.resumeText || profile?.resumeText || '').trim();

    const buildDemoMatch = () => {
      const lowerResume = resumeText.toLowerCase();
      const userSkills = new Set((profile?.skills || []).map((s) => s.toLowerCase()));
      const matched = opp.requiredSkills.filter(
        (sk) => userSkills.has(sk.toLowerCase()) || lowerResume.includes(sk.toLowerCase())
      );
      const missing = opp.requiredSkills.filter((sk) => !matched.includes(sk));
      const pct = opp.requiredSkills.length
        ? Math.round((matched.length / opp.requiredSkills.length) * 100)
        : 65;
      return {
        fitVerdict: pct >= 75 ? 'Strong Fit (Demo)' : pct >= 45 ? 'Moderate Fit (Demo)' : 'Stretch Role (Demo)',
        estimatedMatchPercent: pct,
        matchedCompetencies: matched.length ? matched : ['Transferable software engineering fundamentals'],
        missingSkills: missing,
        tailoredCoverNote: `Dear ${opp.company} Hiring Team, I am excited to apply for the ${opp.title} position. My hands-on experience in ${matched.slice(0, 3).join(', ') || 'modern development'} aligns directly with your core requirements, and I would welcome the chance to contribute from day one.`,
        upskillingPlan: [
          missing[0] ? `Build a focused mini-project highlighting ${missing[0]} within 7 days.` : 'Add 2 quantified impact bullets to your top project.',
          missing[1] ? `Review core concepts and interview questions for ${missing[1]}.` : 'Practice system design trade-offs for this stack.',
          `Tailor your resume summary explicitly for ${opp.title} at ${opp.company}.`,
        ],
      };
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.json({ matchAnalysis: buildDemoMatch(), opportunity: opp, demoMode: true });
      return;
    }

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
        res.json({ matchAnalysis: buildDemoMatch(), opportunity: opp, demoMode: true });
        return;
      }
      res.json({ matchAnalysis: parsed, opportunity: opp, demoMode: false });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI match analysis failed.');
      logGeminiFailure('/match-analysis', formatted, err);
      res.json({ matchAnalysis: buildDemoMatch(), opportunity: opp, demoMode: true });
    }
  });

  // 4. AI Interview Prep for Specific Role (with local Demo Mode fallback)
  router.post('/interview-prep', async (req: AuthenticatedRequest, res: Response) => {
    const opp = getOpportunityById(String(req.body?.opportunityId || ''));
    if (!opp) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    const profile = getCandidateProfileByUserId(req.authUser!.id);

    const buildDemoPrep = () => {
      const topSkills = opp.requiredSkills.slice(0, 3);
      return {
        interviewQuestions: [
          `Walk through a real project where you used ${topSkills[0] || 'your core stack'} and explain the hardest bug you solved.`,
          `How would you design a scalable, fault-tolerant workflow for ${opp.title} at ${opp.company}?`,
          `Tell me about a time you collaborated across requirements changes and delivered measurable impact.`,
        ],
        gapRecommendations: [
          `Review core fundamentals of ${opp.requiredSkills.slice(0, 4).join(', ')}.`,
          `Prepare 2 STAR-method behavioral stories showing ownership and clear metrics.`,
        ],
        tailoredPitch: `Hi, I'm ${profile?.name || req.authUser!.name}. I specialize in ${(profile?.skills || []).slice(0, 3).join(', ') || topSkills.join(', ')} and am excited to apply my project experience to the ${opp.title} role at ${opp.company}.`,
        salaryInsight: `Listed range: ${opp.compensation.amount}. Demo guidance: anchor negotiations around verified project impact, matched skills, and total compensation (base + benefits).`,
      };
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.json({ prep: buildDemoPrep(), demoMode: true });
      return;
    }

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
        res.json({ prep: buildDemoPrep(), demoMode: true });
        return;
      }
      res.json({ prep: parsed, demoMode: false });
    } catch (err) {
      const formatted = formatGeminiError(err, 'CareerOrbit AI interview prep failed.');
      logGeminiFailure('/interview-prep', formatted, err);
      res.json({ prep: buildDemoPrep(), demoMode: true });
    }
  });

  return router;
}

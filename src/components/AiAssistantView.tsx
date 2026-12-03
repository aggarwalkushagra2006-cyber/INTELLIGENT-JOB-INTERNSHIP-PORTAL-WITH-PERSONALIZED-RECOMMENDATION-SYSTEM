import React, { useState, useEffect } from 'react';
import {
  Bot,
  FileSearch,
  Target,
  Send,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lightbulb,
} from 'lucide-react';
import type { CandidateProfile, Opportunity } from '../types';
import {
  aiApi,
  ApiError,
  type AiMatchAnalysisResult,
  type AiResumeAnalysisResult,
} from '../services/api';

interface AiAssistantViewProps {
  candidateProfile: CandidateProfile;
  opportunities: Opportunity[];
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  candidateProfile,
  opportunities,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'chat' | 'resume' | 'matcher'>('chat');
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; model: string } | null>(null);

  // Chat state
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([
    {
      role: 'assistant',
      content: `Hello ${candidateProfile.name.split(' ')[0]}! I am your CareerOrbit AI Copilot. Ask me about career paths, interview prep, resume improvements, or which open roles best fit your profile.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Resume analyzer state
  const [resumeText, setResumeText] = useState(candidateProfile.resumeText || '');
  const [targetRole, setTargetRole] = useState(
    candidateProfile.preferredRoles?.[0] || candidateProfile.headline || 'Full Stack Engineer'
  );
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [resumeResult, setResumeResult] = useState<AiResumeAnalysisResult | null>(null);

  // JD matcher state
  const [selectedOppId, setSelectedOppId] = useState(opportunities[0]?.id || '');
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matchResult, setMatchResult] = useState<AiMatchAnalysisResult | null>(null);

  useEffect(() => {
    aiApi.status().then(setAiStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (!resumeText && candidateProfile.resumeText) {
      setResumeText(candidateProfile.resumeText);
    }
  }, [candidateProfile.resumeText, resumeText]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    const nextHistory = [...messages, { role: 'user' as const, content: trimmed }];
    setMessages(nextHistory);
    setChatInput('');
    setChatError(null);
    setChatLoading(true);

    try {
      const res = await aiApi.chat(trimmed, nextHistory);
      setMessages([...nextHistory, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : 'Unable to reach Gemini AI service.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleAnalyzeResume = async () => {
    setResumeError(null);
    setResumeLoading(true);
    try {
      const res = await aiApi.analyzeResume(resumeText, targetRole);
      setResumeResult(res.analysis);
    } catch (err) {
      setResumeError(err instanceof ApiError ? err.message : 'Resume analysis failed.');
    } finally {
      setResumeLoading(false);
    }
  };

  const handleMatchJd = async () => {
    if (!selectedOppId) return;
    setMatchError(null);
    setMatchLoading(true);
    try {
      const res = await aiApi.matchResumeToJd(selectedOppId, resumeText);
      setMatchResult(res.matchAnalysis);
    } catch (err) {
      setMatchError(err instanceof ApiError ? err.message : 'JD match evaluation failed.');
    } finally {
      setMatchLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="saas-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider text-[#5145E5] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>Server-Side Gemini AI Suite</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#172033] dark:text-white">
            AI Career Copilot &amp; Resume Intelligence
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
            Chat with your career advisor, run ATS resume audits, and evaluate exact fit against live job descriptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveSubTab('chat')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'chat'
                ? 'bg-[#5145E5] text-white'
                : 'bg-[#F7F8FF] dark:bg-slate-800 text-[#64748B] border border-[#E7E9F4] dark:border-slate-700'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Career Assistant</span>
          </button>
          <button
            onClick={() => setActiveSubTab('resume')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'resume'
                ? 'bg-[#5145E5] text-white'
                : 'bg-[#F7F8FF] dark:bg-slate-800 text-[#64748B] border border-[#E7E9F4] dark:border-slate-700'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>AI Resume Analyzer</span>
          </button>
          <button
            onClick={() => setActiveSubTab('matcher')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'matcher'
                ? 'bg-[#5145E5] text-white'
                : 'bg-[#F7F8FF] dark:bg-slate-800 text-[#64748B] border border-[#E7E9F4] dark:border-slate-700'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Resume-to-JD Matcher</span>
          </button>
        </div>
      </div>

      {aiStatus && !aiStatus.configured && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
          <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>GEMINI_API_KEY is not configured on the server.</strong> Add{' '}
            <code className="font-mono bg-white/80 dark:bg-slate-900 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code>{' '}
            to your <code className="font-mono">.env</code> file (or AI Studio Secrets) and restart the server to activate live Gemini responses.
          </div>
        </div>
      )}

      {/* 1. Career Assistant Chat */}
      {activeSubTab === 'chat' && (
        <div className="saas-card rounded-2xl p-5 flex flex-col h-[560px]">
          <div className="flex-1 overflow-y-auto space-y-4 pr-2">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#5145E5] text-white'
                      : 'bg-[#F7F8FF] dark:bg-slate-900 text-[#172033] dark:text-slate-200 border border-[#E7E9F4] dark:border-slate-800'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-[#64748B] p-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#5145E5]" />
                <span>Thinking with Gemini AI...</span>
              </div>
            )}
          </div>

          {chatError && (
            <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{chatError}</span>
            </div>
          )}

          <div className="pt-3 mt-3 border-t border-[#E7E9F4] dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {[
                'Which open internship suits my current skills best?',
                'What 2 skills should I learn this month to reach 90%+ match?',
                'Help me prepare a 30-second intro pitch for Razorpay.',
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => setChatInput(prompt)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#64748B] hover:text-[#5145E5] cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask CareerOrbit AI about roles, missing skills, or interview strategy..."
                className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#5145E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. Resume Analyzer */}
      {activeSubTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 saas-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#172033] dark:text-white">
              Resume Content &amp; Target Track
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">Target Role</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Resume Text (synced from your profile or paste below)
              </label>
              <textarea
                rows={12}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your resume text here..."
                className="w-full p-3.5 rounded-xl text-xs font-mono bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
              />
            </div>
            {resumeError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {resumeError}
              </div>
            )}
            <button
              onClick={handleAnalyzeResume}
              disabled={resumeLoading || !resumeText.trim()}
              className="w-full py-2.5 rounded-xl bg-[#5145E5] hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              {resumeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Run Gemini AI Resume Audit</span>
            </button>
          </div>

          <div className="lg:col-span-6 saas-card rounded-2xl p-6 space-y-5">
            {resumeResult ? (
              <>
                <div className="flex items-center justify-between pb-4 border-b border-[#E7E9F4] dark:border-slate-800">
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">ATS Readiness Score</div>
                    <div className="text-3xl font-extrabold text-[#5145E5] tabular-nums">
                      {resumeResult.atsScore}/100
                    </div>
                  </div>
                  <div className="text-xs text-[#64748B] max-w-xs text-right">{resumeResult.summary}</div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-2">
                    Key Strengths
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#172033] dark:text-slate-300">
                    {resumeResult.strengths.map((s, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">
                    Actionable Improvements
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#172033] dark:text-slate-300">
                    {resumeResult.improvements.map((imp, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        <span>{imp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                    Missing Keywords &amp; Suggested Career Paths
                  </h3>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {resumeResult.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="text-xs px-2.5 py-1 rounded-lg bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#5145E5] font-semibold"
                      >
                        +{kw}
                      </span>
                    ))}
                  </div>
                  <div className="text-xs text-[#64748B]">
                    Recommended Tracks: <strong className="text-[#172033] dark:text-white">{resumeResult.suggestedCareerPaths.join(' · ')}</strong>
                  </div>
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                <FileSearch className="w-10 h-10 text-[#64748B]" />
                <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                  Ready for AI Resume Evaluation
                </h3>
                <p className="text-xs text-[#64748B] max-w-sm">
                  Click &quot;Run Gemini AI Resume Audit&quot; to receive ATS scoring, missing keywords, and bullet refinements.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Resume-to-JD Matcher */}
      {activeSubTab === 'matcher' && (
        <div className="saas-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end gap-4">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Select Opportunity from Database
              </label>
              <select
                value={selectedOppId}
                onChange={(e) => setSelectedOppId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              >
                {opportunities.map((opp) => (
                  <option key={opp.id} value={opp.id}>
                    {opp.title} — {opp.company} ({opp.type})
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={handleMatchJd}
              disabled={matchLoading || !selectedOppId}
              className="px-6 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {matchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
              <span>Evaluate Resume vs JD</span>
            </button>
          </div>

          {matchError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {matchError}
            </div>
          )}

          {matchResult && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-[#64748B]">Fit Verdict</span>
                  <span className="text-lg font-extrabold text-[#5145E5] tabular-nums">
                    {matchResult.estimatedMatchPercent}% — {matchResult.fitVerdict}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mb-1">Matched Competencies</div>
                  <ul className="space-y-1 text-xs text-[#172033] dark:text-slate-300">
                    {matchResult.matchedCompetencies.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">Missing Skills</div>
                  <ul className="space-y-1 text-xs text-[#172033] dark:text-slate-300">
                    {matchResult.missingSkills.map((m, i) => (
                      <li key={i}>• {m}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 space-y-3">
                <div>
                  <div className="text-xs font-bold text-[#5145E5] mb-1">Tailored Cover Note</div>
                  <p className="text-xs text-[#172033] dark:text-slate-300 leading-relaxed italic">
                    &quot;{matchResult.tailoredCoverNote}&quot;
                  </p>
                </div>
                <div>
                  <div className="text-xs font-bold text-[#06B6D4] mb-1">Upskilling Action Plan</div>
                  <ul className="space-y-1 text-xs text-[#172033] dark:text-slate-300">
                    {matchResult.upskillingPlan.map((step, i) => (
                      <li key={i}>
                        {i + 1}. {step}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

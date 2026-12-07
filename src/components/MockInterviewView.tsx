import React, { useState, useEffect } from 'react';
import {
  Mic,
  Play,
  Send,
  CheckCircle2,
  Lightbulb,
  Trash2,
  Sparkles,
  Loader2,
  History,
  Award,
  AlertCircle,
  ChevronRight,
} from 'lucide-react';
import type {
  CandidateProfile,
  MockInterviewDifficulty,
  MockInterviewSession,
  MockInterviewType,
  Opportunity,
} from '../types';
import { intelligenceApi } from '../services/api';
import { Ambient3DScene } from './Ambient3DScene';
import { CircularScoreRing } from './CircularScoreRing';

interface MockInterviewViewProps {
  candidateProfile: CandidateProfile;
  opportunities: Opportunity[];
  onNotify?: (toast: { type: 'success' | 'error' | 'info'; title: string; message?: string }) => void;
}

export const MockInterviewView: React.FC<MockInterviewViewProps> = ({
  candidateProfile,
  opportunities,
  onNotify,
}) => {
  const [sessions, setSessions] = useState<MockInterviewSession[]>([]);
  const [activeSession, setActiveSession] = useState<MockInterviewSession | null>(null);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [answerDraft, setAnswerDraft] = useState('');
  const [showHint, setShowHint] = useState(false);

  // Setup state
  const [selectedOppId, setSelectedOppId] = useState(opportunities[0]?.id || '');
  const [customRole, setCustomRole] = useState(
    candidateProfile.preferredRoles?.[0] || 'Full Stack Engineer'
  );
  const [useCustomRole, setUseCustomRole] = useState(false);
  const [interviewType, setInterviewType] = useState<MockInterviewType>('Technical');
  const [difficulty, setDifficulty] = useState<MockInterviewDifficulty>('Entry / Intern');
  const [useGeminiEval, setUseGeminiEval] = useState(false);

  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    intelligenceApi
      .listMockInterviews()
      .then((res) => setSessions(res.sessions))
      .catch(() => {});
  }, []);

  const handleStart = async (useGeminiQuestions: boolean) => {
    setError(null);
    setStarting(true);
    try {
      const opp = !useCustomRole ? opportunities.find((o) => o.id === selectedOppId) : undefined;
      const res = await intelligenceApi.startMockInterview({
        opportunityId: opp?.id,
        roleTitle: useCustomRole ? customRole : opp?.title || customRole,
        companyName: opp?.company,
        interviewType,
        difficulty,
        useGemini: useGeminiQuestions,
      });
      setSessions((prev) => [res.session, ...prev]);
      setActiveSession(res.session);
      setActiveQIndex(0);
      setAnswerDraft('');
      setShowHint(false);
      onNotify?.({
        type: 'success',
        title: 'Mock Interview Started',
        message: `${res.session.questions.length} ${res.session.interviewType} questions generated.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start mock interview.';
      setError(msg);
      onNotify?.({ type: 'error', title: 'Start Failed', message: msg });
    } finally {
      setStarting(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!activeSession) return;
    const currentQ = activeSession.questions[activeQIndex];
    if (!currentQ) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await intelligenceApi.submitMockAnswer(activeSession.id, {
        questionId: currentQ.id,
        answer: answerDraft,
        useGemini: useGeminiEval,
      });
      setActiveSession(res.session);
      setSessions((prev) => prev.map((s) => (s.id === res.session.id ? res.session : s)));
      onNotify?.({
        type: 'success',
        title: `Answer Evaluated: ${res.evaluation.score}/100`,
        message: res.session.status === 'completed' ? 'Session completed & saved to history.' : undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to evaluate answer.';
      setError(msg);
      onNotify?.({ type: 'error', title: 'Evaluation Error', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await intelligenceApi.deleteMockInterview(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (activeSession?.id === id) setActiveSession(null);
    } catch {
      onNotify?.({ type: 'error', title: 'Delete Failed', message: 'Could not remove session.' });
    }
  };

  const currentQuestion = activeSession?.questions[activeQIndex] || null;
  const currentEval =
    activeSession && currentQuestion
      ? activeSession.answers.find((a) => a.questionId === currentQuestion.id) || null
      : null;

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E7E9F4] dark:border-slate-800 bg-gradient-to-br from-white via-[#F7F8FF] to-[#EEF2FF] dark:from-[#0F1629] dark:via-[#121B38] dark:to-[#0F172A] p-6 sm:p-7 shadow-sm">
        <Ambient3DScene variant="dashboard" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5145E5] dark:text-indigo-300">
              <Mic className="w-4 h-4 text-[#06B6D4]" />
              <span>AI Mock Interview Studio</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight">
              Role-Based Technical &amp; HR Interview Practice
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-300 max-w-2xl">
              Generate tailored Technical, HR, or Mixed interview loops, submit written responses, receive
              multi-dimensional rubric scoring (Relevance, Keyword Depth, STAR Structure, Clarity), and track your history.
            </p>
          </div>
          {activeSession && (
            <button
              type="button"
              onClick={() => setActiveSession(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white cursor-pointer self-start lg:self-auto"
            >
              + New Interview Session
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Stage */}
        <div className="lg:col-span-8 space-y-5">
          {!activeSession ? (
            <div className="saas-card rounded-2xl p-6 space-y-5">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                Configure Practice Session
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#172033] dark:text-white">
                    Interview Type
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Technical', 'HR', 'Mixed'] as MockInterviewType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setInterviewType(t)}
                        className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          interviewType === t
                            ? 'bg-[#5145E5] text-white border-[#5145E5]'
                            : 'bg-[#F7F8FF] dark:bg-slate-900 text-[#64748B] border-[#E7E9F4] dark:border-slate-700'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#172033] dark:text-white">
                    Difficulty Level
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as MockInterviewDifficulty)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  >
                    <option value="Entry / Intern">Entry / Intern</option>
                    <option value="Mid-Level">Mid-Level</option>
                    <option value="Senior">Senior</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#172033] dark:text-white">
                    Target Role / Opportunity
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseCustomRole(!useCustomRole)}
                    className="text-[11px] font-semibold text-[#5145E5] hover:underline cursor-pointer"
                  >
                    {useCustomRole ? 'Pick from portal roles' : 'Enter custom role instead'}
                  </button>
                </div>
                {useCustomRole ? (
                  <input
                    type="text"
                    value={customRole}
                    onChange={(e) => setCustomRole(e.target.value)}
                    placeholder="e.g., Backend Engineer (Node.js & PostgreSQL)"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  />
                ) : (
                  <select
                    value={selectedOppId}
                    onChange={(e) => setSelectedOppId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  >
                    {opportunities.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title} — {o.company} ({o.type})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => handleStart(false)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 disabled:opacity-60 cursor-pointer shadow-sm"
                >
                  {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span>Start Structured Practice (5 Qs)</span>
                </button>
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => handleStart(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold border border-[#5145E5] text-[#5145E5] dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 disabled:opacity-60 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Custom Loop with CareerOrbit AI</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Session Header & Question Tabs */}
              <div className="saas-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#5145E5]">
                      {activeSession.interviewType} · {activeSession.difficulty}
                      {activeSession.companyName ? ` · ${activeSession.companyName}` : ''}
                    </div>
                    <h2 className="text-lg font-extrabold text-[#172033] dark:text-white">
                      {activeSession.roleTitle}
                    </h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                      {activeSession.answers.length}/{activeSession.questions.length} answered
                    </span>
                    {activeSession.overallScore !== null && (
                      <CircularScoreRing score={activeSession.overallScore} size="sm" />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeSession.questions.map((q, idx) => {
                    const ans = activeSession.answers.find((a) => a.questionId === q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setActiveQIndex(idx);
                          setAnswerDraft(ans?.answer || '');
                          setShowHint(false);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                          activeQIndex === idx
                            ? 'bg-[#5145E5] text-white border-[#5145E5]'
                            : ans
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-[#F7F8FF] dark:bg-slate-900 text-[#64748B] border-[#E7E9F4] dark:border-slate-700'
                        }`}
                      >
                        <span>Q{idx + 1}</span>
                        {ans && <span className="font-mono text-[10px]">({ans.score})</span>}
                      </button>
                    );
                  })}
                </div>

                {activeSession.status === 'completed' && activeSession.feedbackSummary && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
                    <Award className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{activeSession.feedbackSummary}</span>
                  </div>
                )}
              </div>

              {/* Active Question Card */}
              {currentQuestion && (
                <div className="saas-card rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#06B6D4]">
                      Question {activeQIndex + 1} · {currentQuestion.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHint(!showHint)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
                    </button>
                  </div>

                  <p className="text-base font-bold text-[#172033] dark:text-white leading-relaxed">
                    {currentQuestion.prompt}
                  </p>

                  {showHint && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                      <strong>Tip:</strong> {currentQuestion.hint}
                    </div>
                  )}

                  <textarea
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    rows={6}
                    placeholder="Type your structured answer here (use STAR method + concrete metrics and technical trade-offs)..."
                    className="w-full p-3.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs text-[#64748B] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useGeminiEval}
                        onChange={(e) => setUseGeminiEval(e.target.checked)}
                        className="rounded accent-[#5145E5]"
                      />
                      <span>Evaluate with live CareerOrbit AI (uses server key)</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={submitting || answerDraft.trim().length < 10}
                        onClick={handleSubmitAnswer}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#5145E5] to-[#7C3AED] disabled:opacity-50 cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span>{currentEval ? 'Re-Evaluate Answer' : 'Submit & Score'}</span>
                      </button>
                      {activeQIndex < activeSession.questions.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx = activeQIndex + 1;
                            const nextQ = activeSession.questions[nextIdx];
                            const existing = activeSession.answers.find((a) => a.questionId === nextQ.id);
                            setActiveQIndex(nextIdx);
                            setAnswerDraft(existing?.answer || '');
                            setShowHint(false);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white cursor-pointer"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Evaluation Card */}
                  {currentEval && (
                    <div className="pt-4 border-t border-[#E7E9F4] dark:border-slate-800 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <CircularScoreRing score={currentEval.score} size="sm" />
                          <div>
                            <div className="text-xs font-bold text-[#172033] dark:text-white">
                              Evaluation Feedback
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {currentEval.evaluatedBy === 'gemini-ai'
                                ? 'Evaluated by CareerOrbit AI'
                                : 'Evaluated by Rubric Engine'}
                            </div>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-[#172033] dark:text-slate-200 leading-relaxed">
                        {currentEval.feedback}
                      </p>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { label: 'Relevance', val: currentEval.rubric.relevance },
                          { label: 'Concepts', val: currentEval.rubric.keywordCoverage },
                          { label: 'STAR Flow', val: currentEval.rubric.structure },
                          { label: 'Clarity', val: currentEval.rubric.clarity },
                        ].map((r) => (
                          <div key={r.label} className="soft-neu-inset rounded-xl p-2.5 text-center">
                            <div className="text-[10px] font-semibold text-[#64748B]">{r.label}</div>
                            <div className="text-sm font-extrabold font-mono text-[#172033] dark:text-white tabular-nums mt-0.5">
                              {r.val}%
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1">
                          <div className="font-bold text-emerald-700 dark:text-emerald-300">Strengths</div>
                          {currentEval.strengths.map((s, i) => (
                            <div key={i} className="flex items-start gap-1.5 text-emerald-800 dark:text-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{s}</span>
                            </div>
                          ))}
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1">
                          <div className="font-bold text-amber-800 dark:text-amber-300">To Improve</div>
                          {currentEval.improvements.map((s, i) => (
                            <div key={i} className="text-amber-900 dark:text-amber-200">
                              · {s}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Interview History */}
        <div className="lg:col-span-4 space-y-4">
          <div className="saas-card rounded-2xl p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              <span>Interview History ({sessions.length})</span>
            </h3>
            {sessions.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6 text-center">
                No practice sessions recorded yet. Start your first Technical or HR mock interview to build history.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      activeSession?.id === s.id
                        ? 'border-[#5145E5] bg-indigo-50/60 dark:bg-indigo-950/30'
                        : 'border-[#E7E9F4] dark:border-slate-800 bg-[#F7F8FF] dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveSession(s);
                          setActiveQIndex(0);
                          const firstAns = s.answers.find((a) => a.questionId === s.questions[0]?.id);
                          setAnswerDraft(firstAns?.answer || '');
                          setShowHint(false);
                        }}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <div className="text-xs font-bold text-[#172033] dark:text-white truncate">
                          {s.roleTitle}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {s.interviewType} · {s.answers.length}/{s.questions.length} Qs ·{' '}
                          {new Date(s.createdAt).toLocaleDateString('en-IN')}
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {s.overallScore !== null && (
                          <span className="text-xs font-extrabold font-mono text-[#5145E5] tabular-nums">
                            {s.overallScore}%
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(s.id)}
                          className="p-1 rounded-lg text-[#64748B] hover:text-rose-600 cursor-pointer"
                          aria-label="Delete session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

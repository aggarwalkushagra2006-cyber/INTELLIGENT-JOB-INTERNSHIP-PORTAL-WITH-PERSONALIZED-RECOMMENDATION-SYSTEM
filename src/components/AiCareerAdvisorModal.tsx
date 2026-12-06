import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  BookOpen,
  MessageSquare,
  CheckCircle2,
  ChevronRight,
  Loader2,
  AlertCircle,
  KeyRound,
} from 'lucide-react';
import type { Opportunity, CandidateProfile } from '../types';
import { calculateSkillMatch } from '../utils/recommendationEngine';
import { aiApi, ApiError, type AiInterviewPrepResult } from '../services/api';

interface AiCareerAdvisorModalProps {
  opportunity: Opportunity | null;
  candidateProfile: CandidateProfile;
  isOpen: boolean;
  onClose: () => void;
  onApply: (opportunity: Opportunity) => void;
}

export const AiCareerAdvisorModal: React.FC<AiCareerAdvisorModalProps> = ({
  opportunity,
  candidateProfile,
  isOpen,
  onClose,
  onApply,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isUnconfigured, setIsUnconfigured] = useState(false);
  const [adviceContent, setAdviceContent] = useState<AiInterviewPrepResult | null>(null);

  useEffect(() => {
    if (!isOpen || !opportunity) return;

    let isMounted = true;
    const fetchAiAdvice = async () => {
      setLoading(true);
      setErrorMsg(null);
      setIsUnconfigured(false);
      setAdviceContent(null);

      try {
        const res = await aiApi.interviewPrep(opportunity.id);
        if (isMounted) {
          setAdviceContent(res.prep);
        }
      } catch (err) {
        if (!isMounted) return;
        if (err instanceof ApiError && (err.code === 'AI_NOT_CONFIGURED' || err.status === 503)) {
          setIsUnconfigured(true);
          setErrorMsg(err.message);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to generate Gemini interview intelligence.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAiAdvice();

    return () => {
      isMounted = false;
    };
  }, [isOpen, opportunity?.id]);

  if (!isOpen || !opportunity) return null;

  const match = calculateSkillMatch(candidateProfile.skills || [], opportunity, candidateProfile);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-[#0F1629] border border-[#E7E9F4] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8 text-left my-8 max-h-[88vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#E7E9F4] dark:border-slate-800 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-[#5145E5] dark:text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-[#172033] dark:text-white">
                  AI Career Copilot &amp; Interview Intelligence
                </h3>
                <span className="text-[11px] font-semibold text-[#5145E5] dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
                  Gemini Server AI
                </span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Tailored strategy for {opportunity.title} at {opportunity.company}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#64748B] hover:text-[#172033] dark:hover:text-white hover:bg-[#F7F8FF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto space-y-5 pr-1">
          {/* Algorithmic Skill Alignment Snapshot */}
          <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Profile Match Score
              </div>
              <div className="text-lg font-extrabold text-[#5145E5] dark:text-indigo-400 tabular-nums">
                {match.score}% Compatibility
              </div>
            </div>
            <div className="text-xs text-[#64748B] dark:text-slate-300 space-y-0.5">
              <div>
                <strong className="text-emerald-700 dark:text-emerald-400">Matched:</strong>{' '}
                {match.matchingSkills.length > 0 ? match.matchingSkills.join(', ') : 'None yet'}
              </div>
              {match.missingSkills.length > 0 && (
                <div>
                  <strong className="text-amber-700 dark:text-amber-400">Gaps:</strong>{' '}
                  {match.missingSkills.join(', ')}
                </div>
              )}
            </div>
          </div>

          {loading ? (
            <div className="py-14 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#5145E5] dark:text-indigo-400 animate-spin mx-auto" />
              <p className="text-xs text-[#64748B] dark:text-slate-300">
                Synthesizing role-specific questions and interview strategy via Gemini AI...
              </p>
            </div>
          ) : errorMsg ? (
            <div className="p-5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                {isUnconfigured ? (
                  <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span>
                  {isUnconfigured
                    ? 'Server Gemini API Key Required'
                    : 'Unable to Generate Live AI Briefing'}
                </span>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                {errorMsg}
              </p>
              {isUnconfigured && (
                <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Set <code className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code> in{' '}
                  <code className="font-mono">.env</code> and restart the server to unlock live AI interview coaching.
                </p>
              )}
            </div>
          ) : adviceContent ? (
            <>
              {/* Pitch */}
              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5145E5] dark:text-indigo-300 mb-1 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Custom Recruiter Introduction Pitch</span>
                </div>
                <p className="text-xs text-[#172033] dark:text-slate-200 leading-relaxed italic">
                  &quot;{adviceContent.tailoredPitch}&quot;
                </p>
              </div>

              {/* Likely Interview Questions */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-300 mb-2 flex items-center gap-1.5">
                  <ChevronRight className="w-3.5 h-3.5 text-[#5145E5]" />
                  <span>Anticipated Technical Interview Questions</span>
                </div>
                <div className="space-y-2">
                  {(adviceContent.interviewQuestions || []).map((q, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-xs text-[#172033] dark:text-slate-200 flex items-start gap-2.5"
                    >
                      <span className="w-5 h-5 rounded-full bg-indigo-50 text-[#5145E5] dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center font-mono font-bold text-[10px] shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="leading-snug">{q}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Skill Gap Bridging */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-300 mb-2 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#06B6D4]" />
                  <span>Strategic Skill Preparation Tips</span>
                </div>
                <div className="space-y-2">
                  {(adviceContent.gapRecommendations || []).map((tip, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-300 flex items-start gap-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
                      <span className="leading-snug">{tip}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Compensation Insights */}
              <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-300">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 block mb-0.5">
                  Compensation Benchmark:
                </span>
                <span>{adviceContent.salaryInsight}</span>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="pt-4 mt-4 border-t border-[#E7E9F4] dark:border-slate-800 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white text-xs font-semibold cursor-pointer"
          >
            Close
          </button>

          <button
            onClick={() => {
              onClose();
              onApply(opportunity);
            }}
            className="px-5 py-2.5 rounded-xl bg-[#5145E5] hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            Apply to This Role
          </button>
        </div>
      </div>
    </div>
  );
};

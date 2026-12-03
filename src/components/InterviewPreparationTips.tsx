import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  Building2,
  Brain,
  Code2,
  Clock,
  HelpCircle,
  CheckCircle2,
  CheckSquare,
  Square,
  Copy,
  Check,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Layers,
  Flame,
  MessageSquare,
  Compass,
  ArrowRight
} from 'lucide-react';
import { getPreparationAdvice, ContextAwarePrepAdvice } from '../utils/interviewPrepIntelligence';

interface InterviewPreparationTipsProps {
  company: string;
  roleTitle: string;
  roundType?: string;
  notes?: string;
  existingTips?: string[];
  companyColor?: string;
}

export const InterviewPreparationTips: React.FC<InterviewPreparationTipsProps> = ({
  company,
  roleTitle,
  roundType = 'Technical',
  notes,
  existingTips = [],
  companyColor = '#4F46E5',
}) => {
  // Navigation tabs within Prep Tips
  const [activePrepTab, setActivePrepTab] = useState<'intel' | 'tech' | 'questions' | 'strategy' | 'checklist'>('intel');
  
  // Checklist state
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    'chk-env-1': true,
    'chk-tech-2': true,
  });

  // Copied question helper
  const [copiedQuestionIdx, setCopiedQuestionIdx] = useState<number | null>(null);

  // Generate context-aware advice based on company, role, round
  const prepAdvice: ContextAwarePrepAdvice = useMemo(() => {
    return getPreparationAdvice(company, roleTitle, roundType, existingTips);
  }, [company, roleTitle, roundType, existingTips]);

  const toggleCheck = (id: string) => {
    setCheckedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = prepAdvice.preFlightChecklist.filter(item => checkedItems[item.id]).length;
  const totalCount = prepAdvice.preFlightChecklist.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  const handleCopyQuestion = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedQuestionIdx(idx);
    setTimeout(() => setCopiedQuestionIdx(null), 2000);
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-slate-800 shadow-xs overflow-hidden transition-all">
      {/* HEADER BANNER */}
      <div className="p-4 sm:p-5 border-b border-[#E2E8F0] dark:border-slate-800 bg-gradient-to-r from-[#EFF6FF] via-blue-50/40 to-white dark:from-blue-950/40 dark:via-indigo-950/20 dark:to-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div 
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shadow-xs shrink-0"
              style={{ backgroundColor: companyColor }}
            >
              {company.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm sm:text-base font-bold text-[#1E293B] dark:text-white">
                  Context-Aware Preparation Tips
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50/70 text-[#4F46E5] dark:bg-blue-900/60 dark:text-blue-300 border border-[#E2E8F0] dark:border-blue-800">
                  <Sparkles className="w-3 h-3 text-[#4F46E5] dark:text-blue-400" />
                  <span>Targeted for {prepAdvice.companyName}</span>
                </span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                {prepAdvice.industryCategory} • {prepAdvice.roleCategory}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80">
              {prepAdvice.roundCategory.split(' ')[0]} Round
            </span>
          </div>
        </div>

        {/* Note from hiring team if provided */}
        {notes && (
          <div className="mt-3.5 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/80 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Interviewer's Special Note:</span> {notes}
            </div>
          </div>
        )}

        {/* SUB-TABS */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setActivePrepTab('intel')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activePrepTab === 'intel'
                ? 'bg-[#4F46E5] text-white shadow-xs font-bold'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#1E293B] dark:bg-slate-800/80 dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Company & Culture</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePrepTab('tech')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activePrepTab === 'tech'
                ? 'bg-[#4F46E5] text-white shadow-xs font-bold'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#1E293B] dark:bg-slate-800/80 dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>Tech Focus & Concepts</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePrepTab('questions')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activePrepTab === 'questions'
                ? 'bg-[#4F46E5] text-white shadow-xs font-bold'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#1E293B] dark:bg-slate-800/80 dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Likely Questions ({prepAdvice.likelyQuestions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePrepTab('strategy')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activePrepTab === 'strategy'
                ? 'bg-[#4F46E5] text-white shadow-xs font-bold'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#1E293B] dark:bg-slate-800/80 dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Round Strategy</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePrepTab('checklist')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
              activePrepTab === 'checklist'
                ? 'bg-[#4F46E5] text-white shadow-xs font-bold'
                : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#1E293B] dark:bg-slate-800/80 dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Pre-Flight ({completedCount}/{totalCount})</span>
          </button>
        </div>
      </div>

      {/* TAB BODY */}
      <div className="p-5 space-y-4">
        {/* 1. INTEL & CULTURE */}
        {activePrepTab === 'intel' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block">
                Company Architectural Landscape
              </span>
              <p className="text-xs text-[#1E293B] dark:text-slate-300 leading-relaxed font-medium">
                {prepAdvice.companyTagline}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-blue-950/30 border border-[#E2E8F0] dark:border-blue-900/50 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1E293B] dark:text-blue-300">
                  <Flame className="w-4 h-4 text-[#4F46E5]" />
                  <span>Interview Assessment Style</span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                  {prepAdvice.interviewStyle}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-[#E2E8F0] dark:border-indigo-900/50 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1E293B] dark:text-indigo-300">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <span>Engineering Culture Fit</span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                  {prepAdvice.cultureInsight}
                </p>
              </div>
            </div>

            {/* Smart questions to ask interviewer */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1E293B] dark:text-slate-200 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  <span>Tailored Questions to Ask Your Interviewer</span>
                </span>
                <span className="text-[10px] text-[#64748B]">Click to copy</span>
              </div>

              <div className="space-y-2">
                {prepAdvice.questionsToAskInterviewer.map((q, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleCopyQuestion(q, idx)}
                    className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 hover:border-[#4F46E5] dark:hover:border-blue-600 flex items-center justify-between gap-3 text-xs text-[#1E293B] dark:text-slate-300 cursor-pointer transition-colors shadow-xs"
                  >
                    <span className="flex-1">"{q}"</span>
                    <button
                      type="button"
                      className="text-[#64748B] hover:text-[#4F46E5] shrink-0"
                      aria-label="Copy question"
                    >
                      {copiedQuestionIdx === idx ? (
                        <Check className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 2. TECH FOCUS & CONCEPTS */}
        {activePrepTab === 'tech' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="space-y-3">
              <span className="text-xs font-bold text-[#1E293B] dark:text-slate-200 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#4F46E5]" />
                <span>Primary Technical Focus Areas for {prepAdvice.roleCategory}</span>
              </span>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {prepAdvice.techFocusAreas.map((area, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1E293B] dark:text-white">
                        {area.topic}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          area.priority === 'Critical'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                            : area.priority === 'High'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                            : 'bg-indigo-50/70 text-[#4F46E5] border border-[#E2E8F0] dark:bg-blue-950/70 dark:text-blue-300'
                        }`}
                      >
                        {area.priority}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                      {area.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Must-Review Concepts */}
            <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-[#E2E8F0] dark:border-indigo-900/50 space-y-2.5">
              <span className="text-xs font-bold text-[#1E293B] dark:text-indigo-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
                <span>Must-Review Architectural Concepts & Edge Cases</span>
              </span>

              <ul className="space-y-2">
                {prepAdvice.mustReviewConcepts.map((concept, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-[#1E293B] dark:text-slate-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#4F46E5] dark:bg-indigo-400 mt-1.5 shrink-0" />
                    <span className="leading-relaxed">{concept}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* 3. LIKELY INTERVIEW QUESTIONS */}
        {activePrepTab === 'questions' && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="text-xs text-[#64748B] dark:text-slate-400">
              High-probability interview prompts derived from {prepAdvice.companyName}'s engineering problem domain:
            </div>

            <div className="space-y-3">
              {prepAdvice.likelyQuestions.map((qObj, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 space-y-2.5 hover:border-[#4F46E5] dark:hover:border-blue-700 transition-all shadow-xs"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-50/70 text-[#4F46E5] border border-[#E2E8F0] dark:bg-blue-900/80 dark:text-blue-300 text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <h5 className="text-xs font-bold text-[#1E293B] dark:text-white leading-snug">
                      "{qObj.question}"
                    </h5>
                  </div>

                  <div className="pl-7 space-y-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-blue-950/40 text-[#1E293B] dark:text-blue-200 text-[11px] leading-relaxed border border-[#E2E8F0] dark:border-blue-900/40">
                      <strong>Interviewer's Context:</strong> {qObj.context}
                    </div>

                    <div className="p-2.5 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 text-[11px] leading-relaxed border border-emerald-200 dark:border-emerald-900/40">
                      <strong>Recommended Response Framework:</strong> {qObj.suggestedApproach}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. ROUND STRATEGY PLAYBOOK */}
        {activePrepTab === 'strategy' && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1E293B] dark:text-slate-200 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-[#4F46E5]" />
                <span>45-Minute Execution Playbook: {prepAdvice.roundCategory}</span>
              </span>
              <span className="text-[11px] font-semibold text-[#4F46E5] dark:text-blue-400">
                Time-Allocated
              </span>
            </div>

            <div className="space-y-2.5">
              {prepAdvice.strategyPlaybook.map((step, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-xs"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-slate-300 text-xs font-bold flex items-center justify-center shrink-0 shadow-xs">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-[#1E293B] dark:text-white">
                        {step.phase}
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 leading-relaxed">
                        {step.action}
                      </p>
                    </div>
                  </div>

                  <div className="sm:self-center shrink-0">
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50/70 text-[#4F46E5] border border-[#E2E8F0] dark:bg-blue-950/70 dark:text-blue-300 font-mono">
                      {step.duration}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. PRE-FLIGHT CHECKLIST */}
        {activePrepTab === 'checklist' && (
          <div className="space-y-3.5 animate-in fade-in duration-150">
            {/* Progress bar */}
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#1E293B] dark:text-slate-200">
                  Pre-Interview Readiness
                </span>
                <span className="font-bold text-[#4F46E5] dark:text-blue-400">
                  {progressPercent}% Complete ({completedCount}/{totalCount})
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#4F46E5] to-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-2">
              {prepAdvice.preFlightChecklist.map((item) => {
                const isChecked = !!checkedItems[item.id];
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleCheck(item.id)}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                      isChecked
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/40'
                        : 'bg-white dark:bg-slate-800/80 border-[#E2E8F0] dark:border-slate-700 hover:border-[#4F46E5]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-[#64748B] shrink-0" />
                      )}
                      <span className={`text-xs ${isChecked ? 'line-through text-[#64748B] dark:text-slate-500' : 'text-[#1E293B] dark:text-slate-200 font-medium'}`}>
                        {item.text}
                      </span>
                    </div>

                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0] dark:bg-slate-800 dark:text-slate-400 shrink-0">
                      {item.category}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

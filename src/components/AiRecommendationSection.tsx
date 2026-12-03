import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Bookmark,
  ArrowUpRight,
  Cpu,
  TrendingUp,
} from 'lucide-react';
import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../types';
import { rankOpportunities } from '../utils/recommendationEngine';

interface AiRecommendationSectionProps {
  opportunities: Opportunity[];
  candidateProfile: CandidateProfile;
  recommendations: RecommendationBreakdown[];
  savedOpportunityIds: string[];
  appliedOpportunityIds: string[];
  onApply: (opp: Opportunity) => void;
  onViewDetails: (opp: Opportunity) => void;
  onToggleSave: (oppId: string) => void;
  onOpenProfile: () => void;
}

export const AiRecommendationSection: React.FC<AiRecommendationSectionProps> = ({
  opportunities,
  candidateProfile,
  recommendations,
  savedOpportunityIds,
  appliedOpportunityIds,
  onApply,
  onViewDetails,
  onToggleSave,
  onOpenProfile,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'job' | 'internship'>('all');

  const ranked = useMemo(
    () =>
      rankOpportunities(
        opportunities,
        candidateProfile.skills || [],
        filterType,
        candidateProfile,
        recommendations
      ),
    [opportunities, candidateProfile, filterType, recommendations]
  );

  const appliedSet = useMemo(() => new Set(appliedOpportunityIds), [appliedOpportunityIds]);
  const savedSet = useMemo(() => new Set(savedOpportunityIds), [savedOpportunityIds]);

  const missingSkillsAgg = useMemo(() => {
    const counts: Record<string, number> = {};
    ranked.slice(0, 6).forEach(({ match }) => {
      match.missingSkills.forEach((sk) => {
        counts[sk] = (counts[sk] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [ranked]);

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Engine Overview Header */}
      <div className="saas-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
            <Cpu className="w-4 h-4" />
            <span>3-Signal Hybrid Recommendation Engine</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#1E293B] dark:text-white">
            AI Personalized Recommendations
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 max-w-3xl">
            Opportunities are dynamically scored using <strong>Skill Vector Overlap (45%)</strong>,{' '}
            <strong>TF-IDF Semantic Cosine Similarity (35%)</strong> across your resume &amp; projects, and{' '}
            <strong>Preference Alignment (20%)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'job', 'internship'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer ${
                filterType === t
                  ? 'bg-[#4F46E5] text-white'
                  : 'bg-[#F8FAFC] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border border-[#E2E8F0] dark:border-slate-700'
              }`}
            >
              {t === 'all' ? 'All Roles' : `${t}s`}
            </button>
          ))}
          <button
            onClick={onOpenProfile}
            className="px-4 py-2 rounded-xl text-xs font-bold text-[#0EA5A4] bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 cursor-pointer"
          >
            Tune Skills &amp; Preferences
          </button>
        </div>
      </div>

      {/* Recommended Skills to Learn Banner */}
      {missingSkillsAgg.length > 0 && (
        <div className="saas-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0EA5A4] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#1E293B] dark:text-white">
                Skill Upskilling Recommendations
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Adding these missing competencies from your top 6 matches boosts eligibility immediately:
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {missingSkillsAgg.map(([skill, count]) => (
              <span
                key={skill}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-slate-200"
              >
                {skill} <span className="text-[#0EA5A4] font-bold">({count} roles)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Ranked Opportunity Cards */}
      <div className="space-y-4">
        {ranked.map(({ opportunity: opp, match }) => {
          const isApplied = appliedSet.has(opp.id);
          const isSaved = savedSet.has(opp.id);

          return (
            <div
              key={opp.id}
              className="saas-card saas-card-hover rounded-2xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                    style={{ backgroundColor: opp.companyColor }}
                  >
                    {opp.companyLogoText}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#4F46E5] dark:text-indigo-400">{opp.company}</span>
                      <span className="text-[#CBD5E1]">·</span>
                      <span className="capitalize font-semibold text-[#0EA5A4]">{opp.type}</span>
                      <span className="text-[#CBD5E1]">·</span>
                      <span className="text-[#64748B] dark:text-slate-400">{opp.workMode}</span>
                      <span className="text-[#CBD5E1]">·</span>
                      <span className="text-[#64748B] dark:text-slate-400">{opp.location}</span>
                    </div>
                    <h3
                      onClick={() => onViewDetails(opp)}
                      className="text-lg font-extrabold text-[#1E293B] dark:text-white hover:text-[#4F46E5] cursor-pointer"
                    >
                      {opp.title}
                    </h3>
                    <div className="text-xs font-mono font-bold text-[#1E293B] dark:text-slate-200">
                      {opp.compensation.amount}
                    </div>
                  </div>
                </div>

                {/* Match Breakdown Bars */}
                <div className="flex flex-wrap items-center gap-4 bg-[#F8FAFC] dark:bg-slate-900 px-4 py-3 rounded-xl border border-[#E2E8F0] dark:border-slate-800 shrink-0">
                  <div className="pr-3 border-r border-[#E2E8F0] dark:border-slate-700 text-center">
                    <div className="text-2xl font-extrabold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                      {match.score}%
                    </div>
                    <div className="text-[10px] font-semibold text-[#64748B] uppercase">Overall</div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-xs">
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Skill Overlap</span>
                      <span className="font-bold text-[#1E293B] dark:text-white tabular-nums">
                        {match.skillOverlapScore}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">TF-IDF Cosine</span>
                      <span className="font-bold text-[#1E293B] dark:text-white tabular-nums">
                        {match.tfidfScore}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Preference</span>
                      <span className="font-bold text-[#1E293B] dark:text-white tabular-nums">
                        {match.preferenceScore}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Explanation */}
              <div className="p-3.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 text-xs text-[#1E293B] dark:text-slate-200 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" />
                <span>{match.explanation}</span>
              </div>

              {/* Skills & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {match.matchingSkills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {sk}
                    </span>
                  ))}
                  {match.missingSkills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                    >
                      <AlertCircle className="w-3 h-3" />
                      Missing: {sk}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onViewDetails(opp)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-[#4F46E5] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>View Details</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onToggleSave(opp.id)}
                    className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 border-[#4F46E5] text-[#4F46E5]'
                        : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#64748B]'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    onClick={() => onApply(opp)}
                    disabled={isApplied}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                      isApplied
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-[#4F46E5] hover:bg-indigo-700 text-white cursor-pointer'
                    }`}
                  >
                    {isApplied ? 'Applied' : 'Apply Now'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

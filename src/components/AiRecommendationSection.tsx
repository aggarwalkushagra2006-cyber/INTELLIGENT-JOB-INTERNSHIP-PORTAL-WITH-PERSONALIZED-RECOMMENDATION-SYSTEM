import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Bookmark,
  ArrowUpRight,
  Cpu,
  TrendingUp,
  MapPin,
} from 'lucide-react';
import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../types';
import { rankOpportunities } from '../utils/recommendationEngine';
import { extractStateFromLocation, REMOTE_STATE_LABEL } from '../utils/locationStates';
import { Ambient3DScene } from './Ambient3DScene';
import { CircularScoreRing } from './CircularScoreRing';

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
  const [stateFilter, setStateFilter] = useState<string>('All');

  const stateOptions = useMemo(() => {
    const counts = new Map<string, number>();
    opportunities
      .filter((o) => (o.status || 'active') === 'active' && (filterType === 'all' || o.type === filterType))
      .forEach((o) => {
        const st = extractStateFromLocation(o.location);
        counts.set(st, (counts.get(st) || 0) + 1);
      });
    return Array.from(counts.entries())
      .sort((a, b) => {
        if (a[0] === REMOTE_STATE_LABEL) return 1;
        if (b[0] === REMOTE_STATE_LABEL) return -1;
        return a[0].localeCompare(b[0]);
      })
      .map(([state, count]) => ({ state, count }));
  }, [opportunities, filterType]);

  const ranked = useMemo(() => {
    const list = rankOpportunities(
      opportunities,
      candidateProfile.skills || [],
      filterType,
      candidateProfile,
      recommendations
    );
    if (stateFilter === 'All') return list;
    return list.filter(({ opportunity }) => extractStateFromLocation(opportunity.location) === stateFilter);
  }, [opportunities, candidateProfile, filterType, stateFilter, recommendations]);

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
      {/* 3D AI Recommendation Identity Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E7E9F4] dark:border-slate-800 bg-gradient-to-br from-white via-[#F7F8FF] to-[#EEF2FF] dark:from-[#0F1629] dark:via-[#121B38] dark:to-[#0F172A] p-6 sm:p-7 shadow-sm">
        <Ambient3DScene variant="recommendation" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5145E5] dark:text-indigo-300">
              <Cpu className="w-4 h-4 text-[#06B6D4]" />
              <span>3-Signal Hybrid Recommendation Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight">
              AI Personalized Recommendations
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-300 max-w-3xl leading-relaxed">
              Every opportunity score is calculated live from <strong>Skill Vector Overlap (45%)</strong>,{' '}
              <strong>TF-IDF Semantic Cosine Similarity (35%)</strong> across your resume &amp; projects, and{' '}
              <strong>User Preference Alignment (20%)</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(['all', 'job', 'internship'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  filterType === t
                    ? 'bg-gradient-to-r from-[#5145E5] to-[#7C3AED] text-white shadow-sm'
                    : 'bg-white/90 dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5]'
                }`}
              >
                {t === 'all' ? 'All Roles' : `${t}s`}
              </button>
            ))}
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#5145E5] pointer-events-none" />
              <select
                aria-label="Filter recommendations by state"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
                className="pl-7 pr-3 py-2 rounded-xl text-xs font-bold bg-white/95 dark:bg-slate-800 text-[#172033] dark:text-slate-200 border border-[#E7E9F4] dark:border-slate-700 focus:outline-none focus:border-[#5145E5] cursor-pointer"
              >
                <option value="All">All States</option>
                {stateOptions.map(({ state, count }) => (
                  <option key={state} value={state}>
                    {state} ({count})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={onOpenProfile}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#06B6D4] bg-cyan-50/80 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800 cursor-pointer whitespace-nowrap"
            >
              Tune Skills &amp; Preferences
            </button>
          </div>
        </div>
      </section>

      {/* Recommended Skills to Learn Banner */}
      {missingSkillsAgg.length > 0 && (
        <div className="saas-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-[#06B6D4] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#172033] dark:text-white">
                Skill Upskilling Recommendations
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Adding these missing competencies from your top 6 matches improves ranking immediately:
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {missingSkillsAgg.map(([skill, count]) => (
              <span
                key={skill}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200"
              >
                {skill}{' '}
                <span className="text-[#06B6D4] font-bold tabular-nums">({count} roles)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Ranked Opportunity Cards with Circular Gauges & Signal Progress Bars */}
      <div className="space-y-4">
        {ranked.map(({ opportunity: opp, match }) => {
          const isApplied = appliedSet.has(opp.id);
          const isSaved = savedSet.has(opp.id);

          const signals = [
            {
              label: 'Skill Compatibility',
              value: match.skillOverlapScore,
              barClass: 'bg-[#5145E5]',
            },
            {
              label: 'Semantic Similarity (TF-IDF)',
              value: match.tfidfScore,
              barClass: 'bg-[#7C3AED]',
            },
            {
              label: 'Preference Alignment',
              value: match.preferenceScore,
              barClass: 'bg-[#06B6D4]',
            },
          ];

          return (
            <article
              key={opp.id}
              className="saas-card saas-card-hover rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                {/* Role Identity */}
                <div className="lg:col-span-5 flex items-start gap-4 min-w-0">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-sm"
                    style={{
                      background: `linear-gradient(135deg, ${opp.companyColor || '#5145E5'}, #7C3AED)`,
                    }}
                  >
                    {opp.companyLogoText}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#5145E5] dark:text-indigo-400">
                        {opp.company}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">
                        ·
                      </span>
                      <span className="capitalize font-semibold text-[#06B6D4]">{opp.type}</span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">
                        ·
                      </span>
                      <span className="text-[#64748B] dark:text-slate-400">{opp.workMode}</span>
                      <span aria-hidden="true" className="text-[#CBD5E1]">
                        ·
                      </span>
                      <span className="text-[#64748B] dark:text-slate-400">{opp.location}</span>
                    </div>
                    <h3
                      onClick={() => onViewDetails(opp)}
                      className="text-lg font-extrabold text-[#172033] dark:text-white hover:text-[#5145E5] cursor-pointer leading-snug"
                    >
                      {opp.title}
                    </h3>
                    <div className="text-xs font-mono font-bold text-[#172033] dark:text-slate-200 tabular-nums">
                      {opp.compensation.amount}
                    </div>
                  </div>
                </div>

                {/* Circular Match Score + Animated Signal Bars */}
                <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center gap-5 soft-neu-inset rounded-2xl p-4">
                  <CircularScoreRing score={match.score} size="lg" />

                  <div className="flex-1 space-y-2.5 min-w-0">
                    {signals.map((sig) => (
                      <div key={sig.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#64748B] dark:text-slate-300">
                            {sig.label}
                          </span>
                          <span className="font-bold text-[#172033] dark:text-white tabular-nums">
                            {sig.value}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#E7E9F4] dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${sig.barClass}`}
                            style={{ width: `${sig.value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Personalized AI Explanation Panel */}
              <div className="p-3.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-[#E7E9F4] dark:border-indigo-900/50 text-xs text-[#172033] dark:text-slate-200 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#5145E5] shrink-0 mt-0.5" />
                <span className="leading-relaxed">{match.explanation}</span>
              </div>

              {/* Matching / Missing Skills & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#E7E9F4] dark:border-slate-800">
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
                    type="button"
                    onClick={() => onViewDetails(opp)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold text-[#5145E5] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>View Details</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSave(opp.id)}
                    className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 border-[#5145E5] text-[#5145E5]'
                        : 'bg-white dark:bg-slate-900 border-[#E7E9F4] dark:border-slate-700 text-[#64748B]'
                    }`}
                    aria-label="Save Opportunity"
                  >
                    <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onApply(opp)}
                    disabled={isApplied}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      isApplied
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 text-white cursor-pointer shadow-sm'
                    }`}
                  >
                    {isApplied ? 'Applied' : 'Apply Now'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

import React from 'react';
import { MapPin, Bookmark, ArrowUpRight, CheckCircle2, Clock, BadgeCheck } from 'lucide-react';
import type { Opportunity, RecommendationBreakdown } from '../types';
import { CircularScoreRing } from './CircularScoreRing';

interface OpportunityCardProps {
  opportunity: Opportunity;
  match?: RecommendationBreakdown;
  isSaved?: boolean;
  isApplied?: boolean;
  onViewDetails: (opp: Opportunity) => void;
  onApply: (opp: Opportunity) => void;
  onToggleSave?: (oppId: string) => void;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity: opp,
  match,
  isSaved = false,
  isApplied = false,
  onViewDetails,
  onApply,
  onToggleSave,
}) => {
  const matchedSet = new Set(match?.matchingSkills || []);

  return (
    <article className="saas-card saas-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        {/* Header: Logo, Company/Title, AI Circular Score */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${opp.companyColor || '#5145E5'}, #7C3AED)`,
              }}
            >
              {opp.companyLogoText}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-bold text-[#5145E5] dark:text-indigo-400 truncate">
                  {opp.company}
                </span>
                {opp.companyVerified && (
                  <span title="Verified Company" className="inline-flex shrink-0 text-emerald-500">
                    <BadgeCheck className="w-3.5 h-3.5" aria-label="Verified Company" />
                  </span>
                )}
                <span aria-hidden="true" className="text-[#CBD5E1] dark:text-slate-600">
                  ·
                </span>
                <span className="text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                  {opp.postedDate}
                </span>
              </div>
              <h3
                onClick={() => onViewDetails(opp)}
                className="text-base font-bold text-[#172033] dark:text-white mt-0.5 hover:text-[#5145E5] dark:hover:text-indigo-400 cursor-pointer leading-snug line-clamp-2"
              >
                {opp.title}
              </h3>
            </div>
          </div>

          {match && <CircularScoreRing score={match.score} size="sm" />}
        </div>

        {/* Clean Unboxed Metadata Line */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span>{opp.location}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[#06B6D4]">{opp.workMode}</span>
          <span aria-hidden="true">·</span>
          <span>{opp.experienceLevel}</span>
          {opp.duration && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {opp.duration}
              </span>
            </>
          )}
        </div>

        {/* Compensation */}
        <div className="text-sm font-extrabold font-mono text-[#172033] dark:text-slate-100 tabular-nums">
          {opp.compensation.amount}
        </div>

        {/* Required Skills */}
        <div className="flex flex-wrap gap-1.5">
          {opp.requiredSkills.slice(0, 4).map((skill) => {
            const isMatched = matchedSet.has(skill);
            return (
              <span
                key={skill}
                className={`text-[11px] px-2.5 py-0.5 rounded-lg border transition-colors ${
                  isMatched
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 font-semibold'
                    : 'bg-[#F7F8FF] dark:bg-slate-800/80 text-[#64748B] dark:text-slate-300 border-[#E7E9F4] dark:border-slate-700'
                }`}
              >
                {skill}
              </span>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="pt-3.5 border-t border-[#E7E9F4] dark:border-slate-800 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onViewDetails(opp)}
          className="text-xs font-semibold text-[#5145E5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>View Details</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(opp.id)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 border-[#5145E5] text-[#5145E5] dark:text-indigo-300'
                  : 'bg-white dark:bg-slate-900 border-[#E7E9F4] dark:border-slate-700 text-[#64748B] hover:text-[#172033] dark:hover:text-white'
              }`}
              title={isSaved ? 'Remove Bookmark' : 'Save Opportunity'}
              aria-label={isSaved ? 'Remove Bookmark' : 'Save Opportunity'}
            >
              <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          )}

          <button
            type="button"
            onClick={() => onApply(opp)}
            disabled={isApplied}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              isApplied
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                : 'bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 text-white shadow-sm cursor-pointer'
            }`}
          >
            {isApplied && <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{isApplied ? 'Applied' : 'Apply Now'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};

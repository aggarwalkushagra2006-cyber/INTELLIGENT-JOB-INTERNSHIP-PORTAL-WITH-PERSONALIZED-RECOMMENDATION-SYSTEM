import React from 'react';
import { MapPin, Mail, ExternalLink, Sparkles, Clock, CheckCircle, Bookmark } from 'lucide-react';
import { Opportunity } from '../types';
import { MatchResult } from '../utils/recommendationEngine';

interface JobCardProps {
  opportunity: Opportunity;
  matchResult?: MatchResult;
  onApply: (opportunity: Opportunity) => void;
  onViewDetails: (opportunity: Opportunity) => void;
  onAnalyzeWithAi?: (opportunity: Opportunity) => void;
  hasApplied?: boolean;
  isSaved?: boolean;
  onToggleSave?: (opportunityId: string) => void;
}

export const JobCard: React.FC<JobCardProps> = ({
  opportunity,
  matchResult,
  onApply,
  onViewDetails,
  onAnalyzeWithAi,
  hasApplied = false,
  isSaved = false,
  onToggleSave,
}) => {
  const isInternship = opportunity.type === 'internship';
  const score = matchResult?.score;

  return (
    <div className="group relative rounded-2xl bg-white dark:bg-slate-900/70 border border-[#DBEAFE] dark:border-slate-800 hover:border-[#2563EB] dark:hover:border-blue-500/50 p-6 transition-all duration-300 shadow-xs hover:shadow-md hover:-translate-y-0.5 flex flex-col justify-between backdrop-blur-sm">
      
      {/* Top Header Row */}
      <div>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3.5">
            {/* Company Avatar with clean brand initials */}
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-base shadow-xs shrink-0"
              style={{
                backgroundColor: opportunity.companyColor || '#172554',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              {opportunity.companyLogoText}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-[#172554] dark:text-slate-300">
                  {opportunity.company}
                </span>
                <span className="text-[#64748B] dark:text-slate-600">·</span>
                <span className="text-xs text-[#64748B] dark:text-slate-400 capitalize">
                  {opportunity.workMode}
                </span>
                {isInternship && (
                  <>
                    <span className="text-[#64748B] dark:text-slate-600">·</span>
                    <span className="text-[11px] text-[#2563EB] dark:text-cyan-300 font-mono font-medium">
                      Internship ({opportunity.duration || '6 Mos'})
                    </span>
                  </>
                )}
              </div>

              <h3 
                onClick={() => onViewDetails(opportunity)}
                className="text-lg font-bold text-[#172554] dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-300 transition-colors cursor-pointer"
              >
                {opportunity.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleSave && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSave(opportunity.id);
                }}
                className={`p-2 rounded-xl border transition-all cursor-pointer ${
                  isSaved
                    ? 'bg-amber-50 dark:bg-blue-600/20 border-amber-300 dark:border-cyan-400 text-amber-600 dark:text-cyan-300'
                    : 'bg-[#F8FAFC] dark:bg-slate-800/60 border-[#DBEAFE] dark:border-slate-700/80 text-[#64748B] hover:text-[#172554] dark:hover:text-white hover:border-[#2563EB]'
                }`}
                title={isSaved ? 'Remove from saved jobs' : 'Save opportunity'}
              >
                <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-500 dark:fill-cyan-400' : ''}`} />
              </button>
            )}

            {/* AI Match Score Badge (When Calculated) */}
            {score !== undefined && (
              <div 
                className={`shrink-0 flex flex-col items-end px-2.5 py-1.5 rounded-xl border ${
                  score >= 85
                    ? 'bg-[#EFF6FF] dark:bg-blue-950/70 border-[#DBEAFE] dark:border-cyan-500/40 text-[#2563EB] dark:text-cyan-300'
                    : score >= 70
                    ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-violet-500/40 text-purple-700 dark:text-violet-300'
                    : 'bg-[#F8FAFC] dark:bg-slate-800/80 border-[#DBEAFE] dark:border-slate-700 text-[#172554] dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1 text-sm font-extrabold font-mono tabular-nums">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{score}%</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-[#64748B] dark:text-slate-400 font-medium">
                  AI Match
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Location & INR Compensation Row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#64748B] dark:text-slate-300 mb-4 pb-3.5 border-b border-[#DBEAFE] dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 text-[#64748B] dark:text-slate-400">
            <MapPin className="w-3.5 h-3.5 text-[#64748B] dark:text-slate-500 shrink-0" />
            <span>{opportunity.location}</span>
          </div>

          <div className="flex items-center gap-1 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            <span>{opportunity.compensation.amount}</span>
          </div>

          <div className="flex items-center gap-1.5 text-[#64748B] dark:text-slate-400 ml-auto font-mono text-[11px]">
            <Clock className="w-3 h-3 text-[#64748B] dark:text-slate-500" />
            <span>{opportunity.postedDate}</span>
          </div>
        </div>

        {/* Short Role Summary */}
        <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed mb-4 line-clamp-2">
          {opportunity.description}
        </p>

        {/* Required Skills list */}
        <div className="mb-5">
          <div className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-2">Required Skills:</div>
          <div className="flex flex-wrap gap-1.5">
            {opportunity.requiredSkills.map((skill) => {
              const isMatched = matchResult?.matchingSkills.includes(skill);
              return (
                <span
                  key={skill}
                  className={`text-xs px-2.5 py-1 rounded-md transition-colors ${
                    isMatched
                      ? 'bg-[#EFF6FF] dark:bg-blue-900/40 text-[#2563EB] dark:text-blue-200 border border-[#DBEAFE] dark:border-blue-500/30 font-medium'
                      : 'bg-[#F8FAFC] dark:bg-slate-800/80 text-[#172554] dark:text-slate-300 border border-[#DBEAFE] dark:border-slate-700/60'
                  }`}
                >
                  {skill}
                </span>
              );
            })}
          </div>
        </div>

        {/* HR Contact Lead info */}
        {opportunity.hrContact && (
          <div className="rounded-lg bg-[#F8FAFC] dark:bg-slate-950/60 border border-[#DBEAFE] dark:border-slate-800/70 p-2.5 mb-5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-slate-800 border border-[#DBEAFE] dark:border-slate-700 flex items-center justify-center text-[10px] font-bold text-[#2563EB] dark:text-slate-300">
                {opportunity.hrContact.name.charAt(0)}
              </div>
              <div className="leading-tight">
                <div className="text-[#172554] dark:text-slate-200 font-medium">{opportunity.hrContact.name}</div>
                <div className="text-[10px] text-[#64748B] dark:text-slate-400">{opportunity.hrContact.role}</div>
              </div>
            </div>
            <a
              href={`mailto:${opportunity.hrContact.email}`}
              className="text-[#64748B] hover:text-[#2563EB] dark:hover:text-cyan-300 transition-colors p-1"
              title={`Email ${opportunity.hrContact.email}`}
            >
              <Mail className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="pt-3 border-t border-[#DBEAFE] dark:border-slate-800/80 flex items-center justify-between gap-3">
        <button
          onClick={() => onViewDetails(opportunity)}
          className="text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
        >
          <span>View Details</span>
          <ExternalLink className="w-3 h-3 text-[#64748B] dark:text-slate-500" />
        </button>

        <div className="flex items-center gap-2">
          {onAnalyzeWithAi && (
            <button
              onClick={() => onAnalyzeWithAi(opportunity)}
              className="p-2 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 dark:bg-violet-950/60 dark:hover:bg-violet-900/60 text-[#2563EB] dark:text-violet-300 border border-[#DBEAFE] dark:border-violet-500/30 transition-colors cursor-pointer"
              title="AI Match & Interview Prep Analysis"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          )}

          {hasApplied ? (
            <button
              disabled
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40 flex items-center gap-1.5 cursor-default"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Applied</span>
            </button>
          ) : (
            <button
              onClick={() => onApply(opportunity)}
              className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#2563EB] hover:bg-blue-700 shadow-xs transition-all cursor-pointer"
            >
              Apply Now
            </button>
          )}
        </div>
      </div>

    </div>
  );
};

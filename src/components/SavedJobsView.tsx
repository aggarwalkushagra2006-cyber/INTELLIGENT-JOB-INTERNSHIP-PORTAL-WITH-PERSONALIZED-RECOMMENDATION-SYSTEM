import React from 'react';
import { Bookmark, MapPin, ArrowUpRight, Trash2, CheckCircle2 } from 'lucide-react';
import type { CandidateProfile, Opportunity } from '../types';
import { calculateSkillMatch } from '../utils/recommendationEngine';

interface SavedJobsViewProps {
  savedOpportunities: Opportunity[];
  candidateProfile: CandidateProfile;
  appliedOpportunityIds: string[];
  onToggleSave: (oppId: string) => void;
  onApply: (opp: Opportunity) => void;
  onViewDetails: (opp: Opportunity) => void;
  onExploreMore: () => void;
}

export const SavedJobsView: React.FC<SavedJobsViewProps> = ({
  savedOpportunities,
  candidateProfile,
  appliedOpportunityIds,
  onToggleSave,
  onApply,
  onViewDetails,
  onExploreMore,
}) => {
  const appliedSet = new Set(appliedOpportunityIds);

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-[#0EA5A4] flex items-center justify-center">
            <Bookmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#1E293B] dark:text-white">Saved Opportunities</h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              {savedOpportunities.length} bookmarked jobs &amp; internships synced to your account
            </p>
          </div>
        </div>
        <button
          onClick={onExploreMore}
          className="px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          Browse More Roles
        </button>
      </div>

      {savedOpportunities.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center space-y-3">
          <Bookmark className="w-10 h-10 text-[#64748B] mx-auto" />
          <h3 className="text-base font-bold text-[#1E293B] dark:text-white">No saved opportunities yet</h3>
          <p className="text-xs text-[#64748B]">Bookmark roles while browsing Jobs or Internships to compare them here.</p>
          <button
            onClick={onExploreMore}
            className="px-5 py-2.5 rounded-xl bg-[#4F46E5] text-white text-xs font-bold cursor-pointer"
          >
            Explore Jobs
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {savedOpportunities.map((opp) => {
            const match = calculateSkillMatch(candidateProfile.skills || [], opp, candidateProfile);
            const isApplied = appliedSet.has(opp.id);

            return (
              <div key={opp.id} className="saas-card saas-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0"
                        style={{ backgroundColor: opp.companyColor }}
                      >
                        {opp.companyLogoText}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#4F46E5]">{opp.company} · <span className="capitalize text-[#0EA5A4]">{opp.type}</span></div>
                        <h3
                          onClick={() => onViewDetails(opp)}
                          className="text-base font-bold text-[#1E293B] dark:text-white mt-0.5 hover:text-[#4F46E5] cursor-pointer"
                        >
                          {opp.title}
                        </h3>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold text-[#4F46E5] tabular-nums">{match.score}%</span>
                  </div>

                  <div className="text-xs text-[#64748B] flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{opp.location} · {opp.workMode}</span>
                  </div>
                  <div className="text-sm font-mono font-bold text-[#1E293B] dark:text-slate-200">
                    {opp.compensation.amount}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onViewDetails(opp)}
                    className="text-xs font-semibold text-[#4F46E5] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Details</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onToggleSave(opp.id)}
                      className="p-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      title="Remove Bookmark"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onApply(opp)}
                      disabled={isApplied}
                      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1 ${
                        isApplied
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#4F46E5] hover:bg-indigo-700 text-white cursor-pointer'
                      }`}
                    >
                      {isApplied && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>{isApplied ? 'Applied' : 'Apply'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

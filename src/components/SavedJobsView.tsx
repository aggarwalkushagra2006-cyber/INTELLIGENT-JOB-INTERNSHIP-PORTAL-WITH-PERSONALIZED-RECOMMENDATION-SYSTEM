import React from 'react';
import { Bookmark } from 'lucide-react';
import type { CandidateProfile, Opportunity } from '../types';
import { calculateSkillMatch } from '../utils/recommendationEngine';
import { OpportunityCard } from './OpportunityCard';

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E7E9F4] dark:border-slate-800">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-[#06B6D4] flex items-center justify-center">
            <Bookmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#172033] dark:text-white tracking-tight">
              Saved Opportunities
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              {savedOpportunities.length} bookmarked jobs &amp; internships synced to your account
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExploreMore}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 text-white text-xs font-bold cursor-pointer self-start sm:self-auto shadow-sm"
        >
          Browse More Roles
        </button>
      </div>

      {savedOpportunities.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center space-y-3">
          <Bookmark className="w-10 h-10 text-[#64748B] mx-auto" />
          <h3 className="text-base font-bold text-[#172033] dark:text-white">
            No saved opportunities yet
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Bookmark roles while browsing Jobs or Internships to compare them here.
          </p>
          <button
            type="button"
            onClick={onExploreMore}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] text-white text-xs font-bold cursor-pointer"
          >
            Explore Jobs
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {savedOpportunities.map((opp) => {
            const match = calculateSkillMatch(
              candidateProfile.skills || [],
              opp,
              candidateProfile
            );
            return (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                match={match}
                isSaved={true}
                isApplied={appliedSet.has(opp.id)}
                onViewDetails={onViewDetails}
                onApply={onApply}
                onToggleSave={onToggleSave}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

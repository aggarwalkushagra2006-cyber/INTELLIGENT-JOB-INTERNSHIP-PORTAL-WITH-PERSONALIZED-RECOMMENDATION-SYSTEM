import React, { useState, useMemo } from 'react';
import {
  Search,
  Briefcase,
  GraduationCap,
  SlidersHorizontal,
  RotateCcw,
  MapPin,
} from 'lucide-react';
import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../types';
import { calculateSkillMatch } from '../utils/recommendationEngine';
import {
  extractStateFromLocation,
  isRemoteLocation,
  REMOTE_STATE_LABEL,
} from '../utils/locationStates';
import { OpportunityCard } from './OpportunityCard';

interface OpportunityListingsPageProps {
  mode: 'job' | 'internship';
  opportunities: Opportunity[];
  candidateProfile: CandidateProfile;
  recommendations: RecommendationBreakdown[];
  savedOpportunityIds: string[];
  appliedOpportunityIds: string[];
  initialSearch?: string;
  onViewDetails: (opp: Opportunity) => void;
  onApply: (opp: Opportunity) => void;
  onToggleSave: (oppId: string) => void;
}

const PAGE_SIZE = 6;

export const OpportunityListingsPage: React.FC<OpportunityListingsPageProps> = ({
  mode,
  opportunities,
  candidateProfile,
  recommendations,
  savedOpportunityIds,
  appliedOpportunityIds,
  initialSearch = '',
  onViewDetails,
  onApply,
  onToggleSave,
}) => {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [stateFilter, setStateFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [includeRemoteWithState, setIncludeRemoteWithState] = useState(false);
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [experienceFilter, setExperienceFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [skillFilter, setSkillFilter] = useState('');
  const [minCompFilter, setMinCompFilter] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'relevance' | 'newest' | 'compensation'>('relevance');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const typedOpportunities = useMemo(
    () => opportunities.filter((o) => o.type === mode && (o.status || 'active') === 'active'),
    [opportunities, mode]
  );

  const recMap = useMemo(
    () => new Map(recommendations.map((r) => [r.opportunityId, r])),
    [recommendations]
  );

  const stateOptions = useMemo(() => {
    const counts = new Map<string, number>();
    typedOpportunities.forEach((o) => {
      const st = extractStateFromLocation(o.location);
      counts.set(st, (counts.get(st) || 0) + 1);
    });
    const sorted = Array.from(counts.entries()).sort((a, b) => {
      if (a[0] === REMOTE_STATE_LABEL) return 1;
      if (b[0] === REMOTE_STATE_LABEL) return -1;
      return a[0].localeCompare(b[0]);
    });
    return sorted.map(([state, count]) => ({ state, count }));
  }, [typedOpportunities]);

  const uniqueLocations = useMemo(() => {
    const locs = new Set<string>(['All']);
    typedOpportunities.forEach((o) => {
      if (stateFilter === 'All' || extractStateFromLocation(o.location) === stateFilter) {
        locs.add(o.location);
      }
    });
    return Array.from(locs);
  }, [typedOpportunities, stateFilter]);

  const uniqueCategories = useMemo(() => {
    const cats = new Set<string>(['All']);
    typedOpportunities.forEach((o) => cats.add(o.category || 'Engineering'));
    return Array.from(cats);
  }, [typedOpportunities]);

  const filteredAndSorted = useMemo(() => {
    const list = typedOpportunities
      .filter((opp) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const hit =
            opp.title.toLowerCase().includes(q) ||
            opp.company.toLowerCase().includes(q) ||
            opp.location.toLowerCase().includes(q) ||
            extractStateFromLocation(opp.location).toLowerCase().includes(q) ||
            opp.requiredSkills.some((s) => s.toLowerCase().includes(q)) ||
            opp.description.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (stateFilter !== 'All') {
          const oppState = extractStateFromLocation(opp.location);
          const matchesState = oppState === stateFilter;
          const matchesRemoteBonus =
            includeRemoteWithState &&
            stateFilter !== REMOTE_STATE_LABEL &&
            isRemoteLocation(opp.location, opp.workMode);
          if (!matchesState && !matchesRemoteBonus) return false;
        }
        if (locationFilter !== 'All' && opp.location !== locationFilter) return false;
        if (workModeFilter !== 'All' && opp.workMode !== workModeFilter) return false;
        if (experienceFilter !== 'All' && opp.experienceLevel !== experienceFilter) return false;
        if (categoryFilter !== 'All' && opp.category !== categoryFilter) return false;
        if (skillFilter.trim()) {
          const sk = skillFilter.trim().toLowerCase();
          const hasSk =
            opp.requiredSkills.some((s) => s.toLowerCase().includes(sk)) ||
            (opp.niceToHaveSkills || []).some((s) => s.toLowerCase().includes(sk));
          if (!hasSk) return false;
        }
        if (minCompFilter > 0 && opp.compensation.numericMax < minCompFilter) return false;
        return true;
      })
      .map((opp) => {
        const match =
          recMap.get(opp.id) ||
          calculateSkillMatch(candidateProfile.skills || [], opp, candidateProfile, opportunities);
        return { opp, match };
      });

    if (sortBy === 'newest') {
      list.sort((a, b) => (b.opp.postedAt || '').localeCompare(a.opp.postedAt || ''));
    } else if (sortBy === 'compensation') {
      list.sort((a, b) => b.opp.compensation.numericMax - a.opp.compensation.numericMax);
    } else {
      list.sort((a, b) => b.match.score - a.match.score);
    }
    return list;
  }, [
    typedOpportunities,
    searchQuery,
    stateFilter,
    includeRemoteWithState,
    locationFilter,
    workModeFilter,
    experienceFilter,
    categoryFilter,
    skillFilter,
    minCompFilter,
    sortBy,
    recMap,
    candidateProfile,
    opportunities,
  ]);

  const visibleItems = filteredAndSorted.slice(0, visibleCount);
  const appliedSet = useMemo(() => new Set(appliedOpportunityIds), [appliedOpportunityIds]);
  const savedSet = useMemo(() => new Set(savedOpportunityIds), [savedOpportunityIds]);

  const resetFilters = () => {
    setSearchQuery('');
    setStateFilter('All');
    setLocationFilter('All');
    setIncludeRemoteWithState(false);
    setWorkModeFilter('All');
    setExperienceFilter('All');
    setCategoryFilter('All');
    setSkillFilter('');
    setMinCompFilter(0);
    setSortBy('relevance');
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E7E9F4] dark:border-slate-800">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              mode === 'job'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#5145E5]'
                : 'bg-cyan-50 dark:bg-cyan-950/60 text-[#06B6D4]'
            }`}
          >
            {mode === 'job' ? <Briefcase className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#172033] dark:text-white tracking-tight">
              {mode === 'job' ? 'Full-Time Jobs Explorer' : 'Internships Explorer'}
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              {filteredAndSorted.length} verified{' '}
              {mode === 'job' ? 'job openings' : 'internship programs'} matched to your skill profile
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-semibold text-[#64748B]">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'relevance' | 'newest' | 'compensation')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
          >
            <option value="relevance">AI Relevance Match</option>
            <option value="newest">Newest Posted</option>
            <option value="compensation">{mode === 'job' ? 'Highest Salary' : 'Highest Stipend'}</option>
          </select>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="saas-card rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={`Search ${mode === 'job' ? 'job title' : 'internship'}, company, state, or skills...`}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="text"
              value={skillFilter}
              onChange={(e) => {
                setSkillFilter(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Skill (e.g. React)"
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
            />
          </div>

          <div className="md:col-span-2 relative">
            <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#5145E5] pointer-events-none" />
            <select
              aria-label="Filter by state"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setLocationFilter('All');
                setVisibleCount(PAGE_SIZE);
              }}
              className="w-full pl-8 pr-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
            >
              <option value="All">All States ({typedOpportunities.length})</option>
              {stateOptions.map(({ state, count }) => (
                <option key={state} value={state}>
                  {state} ({count})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by city or location"
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
            >
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'All'
                    ? stateFilter === 'All'
                      ? 'All Cities'
                      : `All in ${stateFilter}`
                    : loc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by work mode"
              value={workModeFilter}
              onChange={(e) => {
                setWorkModeFilter(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
            >
              <option value="All">All Work Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7E9F4] dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>More filters:</span>
            </span>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            >
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <select
              value={experienceFilter}
              onChange={(e) => setExperienceFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            >
              <option value="All">All Experience Levels</option>
              <option value="Fresher / Entry">Fresher / Entry</option>
              <option value="1-3 Years">1-3 Years</option>
              <option value="3-5 Years">3-5 Years</option>
              <option value="5+ Years">5+ Years</option>
            </select>

            <select
              value={minCompFilter}
              onChange={(e) => setMinCompFilter(Number(e.target.value))}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            >
              <option value={0}>Any {mode === 'job' ? 'Salary' : 'Stipend'}</option>
              {mode === 'job' ? (
                <>
                  <option value={1200000}>₹12+ LPA</option>
                  <option value={1800000}>₹18+ LPA</option>
                  <option value={2400000}>₹24+ LPA</option>
                </>
              ) : (
                <>
                  <option value={35000}>₹35,000+ / mo</option>
                  <option value={45000}>₹45,000+ / mo</option>
                  <option value={55000}>₹55,000+ / mo</option>
                </>
              )}
            </select>

            {stateFilter !== 'All' && stateFilter !== REMOTE_STATE_LABEL && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 cursor-pointer pl-1">
                <input
                  type="checkbox"
                  checked={includeRemoteWithState}
                  onChange={(e) => {
                    setIncludeRemoteWithState(e.target.checked);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="rounded border-slate-300 text-[#5145E5] focus:ring-[#5145E5]"
                />
                <span>Also include Remote (All India)</span>
              </label>
            )}
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#5145E5] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>

      {/* Results Grid */}
      {visibleItems.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center space-y-3">
          <Briefcase className="w-10 h-10 text-[#64748B] mx-auto" />
          <h3 className="text-base font-bold text-[#172033] dark:text-white">
            No matching {mode === 'job' ? 'jobs' : 'internships'} found
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Try adjusting your location, skill, or compensation filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] text-white text-xs font-bold cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {visibleItems.map(({ opp, match }) => (
              <OpportunityCard
                key={opp.id}
                opportunity={opp}
                match={match}
                isSaved={savedSet.has(opp.id)}
                isApplied={appliedSet.has(opp.id)}
                onViewDetails={onViewDetails}
                onApply={onApply}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>

          {visibleCount < filteredAndSorted.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="px-6 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5] text-xs font-bold text-[#172033] dark:text-white transition-colors cursor-pointer shadow-xs"
              >
                Load More ({filteredAndSorted.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

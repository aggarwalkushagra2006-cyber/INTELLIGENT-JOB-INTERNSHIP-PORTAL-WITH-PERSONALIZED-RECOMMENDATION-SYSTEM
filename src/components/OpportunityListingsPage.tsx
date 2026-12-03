import React, { useState, useMemo } from 'react';
import {
  Search,
  MapPin,
  Briefcase,
  GraduationCap,
  Bookmark,
  SlidersHorizontal,
  ArrowUpRight,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../types';
import { calculateSkillMatch } from '../utils/recommendationEngine';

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
  const [locationFilter, setLocationFilter] = useState('All');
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

  const uniqueLocations = useMemo(() => {
    const locs = new Set<string>(['All']);
    typedOpportunities.forEach((o) => locs.add(o.location));
    return Array.from(locs);
  }, [typedOpportunities]);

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
            opp.requiredSkills.some((s) => s.toLowerCase().includes(q)) ||
            opp.description.toLowerCase().includes(q);
          if (!hit) return false;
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
    setLocationFilter('All');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              mode === 'job'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-[#4F46E5]'
                : 'bg-teal-50 dark:bg-teal-950/60 text-[#0EA5A4]'
            }`}
          >
            {mode === 'job' ? <Briefcase className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#1E293B] dark:text-white">
              {mode === 'job' ? 'Full-Time Jobs Explorer' : 'Internships Explorer'}
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              {filteredAndSorted.length} verified {mode === 'job' ? 'job openings' : 'internship programs'} matched to your skill profile
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#64748B]">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'relevance' | 'newest' | 'compensation')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5]"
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
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={`Search ${mode === 'job' ? 'job title' : 'internship'}, company, or skills...`}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5]"
            />
          </div>

          <div className="md:col-span-3">
            <input
              type="text"
              value={skillFilter}
              onChange={(e) => {
                setSkillFilter(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Filter by skill (e.g. Python, React)"
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5]"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5]"
            >
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'All' ? 'All Locations' : loc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={workModeFilter}
              onChange={(e) => setWorkModeFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5]"
            >
              <option value="All">All Work Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>More filters:</span>
            </span>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white"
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
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white"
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
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white"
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
          </div>

          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#4F46E5] cursor-pointer"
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
          <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
            No matching {mode === 'job' ? 'jobs' : 'internships'} found
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Try adjusting your location, skill, or compensation filters.
          </p>
          <button
            onClick={resetFilters}
            className="px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-bold cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {visibleItems.map(({ opp, match }) => {
              const isApplied = appliedSet.has(opp.id);
              const isSaved = savedSet.has(opp.id);

              return (
                <div
                  key={opp.id}
                  className="saas-card saas-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    {/* Top Company + Match */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                          style={{ backgroundColor: opp.companyColor }}
                        >
                          {opp.companyLogoText}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#4F46E5] dark:text-indigo-400 truncate">
                            {opp.company} · <span className="text-[#64748B] font-medium">{opp.postedDate}</span>
                          </div>
                          <h3
                            onClick={() => onViewDetails(opp)}
                            className="text-base font-bold text-[#1E293B] dark:text-white mt-0.5 hover:text-[#4F46E5] cursor-pointer leading-snug"
                          >
                            {opp.title}
                          </h3>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-extrabold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                          {match.score}%
                        </div>
                        <div className="text-[10px] text-[#64748B]">Match</div>
                      </div>
                    </div>

                    {/* Metadata Line (Zero Pill Enclosures) */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {opp.location}
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-[#0EA5A4]">{opp.workMode}</span>
                      <span>·</span>
                      <span>{opp.experienceLevel}</span>
                      {opp.duration && (
                        <>
                          <span>·</span>
                          <span>{opp.duration}</span>
                        </>
                      )}
                    </div>

                    {/* Salary / Stipend */}
                    <div className="text-sm font-extrabold font-mono text-[#1E293B] dark:text-slate-100">
                      {opp.compensation.amount}
                    </div>

                    {/* Required Skills */}
                    <div className="flex flex-wrap gap-1.5">
                      {opp.requiredSkills.slice(0, 4).map((skill) => {
                        const matched = match.matchingSkills.includes(skill);
                        return (
                          <span
                            key={skill}
                            className={`text-[11px] px-2 py-0.5 rounded-md border ${
                              matched
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 font-semibold'
                                : 'bg-[#F8FAFC] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border-[#E2E8F0] dark:border-slate-700'
                            }`}
                          >
                            {skill}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="pt-3.5 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      onClick={() => onViewDetails(opp)}
                      className="text-xs font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onToggleSave(opp.id)}
                        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                          isSaved
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 border-[#4F46E5] text-[#4F46E5]'
                            : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#64748B] hover:text-[#1E293B]'
                        }`}
                        title={isSaved ? 'Bookmarked' : 'Bookmark'}
                      >
                        <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                      </button>

                      <button
                        onClick={() => onApply(opp)}
                        disabled={isApplied}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                          isApplied
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                            : 'bg-[#4F46E5] hover:bg-indigo-700 text-white cursor-pointer'
                        }`}
                      >
                        {isApplied && <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>{isApplied ? 'Applied' : 'Apply Now'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleCount < filteredAndSorted.length && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="px-6 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 hover:border-[#4F46E5] text-xs font-bold text-[#1E293B] dark:text-white transition-colors cursor-pointer shadow-xs"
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

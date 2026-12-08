import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search,
  Briefcase,
  GraduationCap,
  SlidersHorizontal,
  RotateCcw,
  MapPin,
  Globe,
  RefreshCw,
  ExternalLink,
  Loader2,
  Building2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Info,
  Landmark,
  Bookmark,
  Eye,
  X,
} from 'lucide-react';
import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../types';
import { calculateSkillMatch } from '../utils/recommendationEngine';
import {
  extractStateFromLocation,
  GLOBAL_REMOTE_LABEL,
  INDIAN_STATES,
  INDIAN_UNION_TERRITORIES,
  isRemoteLocation,
  REMOTE_STATE_LABEL,
} from '../utils/locationStates';
import {
  liveJobsApi,
  type LiveJobItem,
  type LiveSourceStatus,
  type OfficialPortalLink,
} from '../services/api';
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
const LIVE_PAGE_SIZE = 9;

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatRelativeDate(iso: string | null): string {
  if (!iso) return 'Recently posted';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Recently posted';
  const diffHours = Math.max(0, Math.floor((Date.now() - dt.getTime()) / (1000 * 60 * 60)));
  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 30) return `${diffDays} days ago`;
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function computeLiveSkillOverlap(userSkills: string[], jobSkills: string[]): {
  score: number;
  matched: string[];
  missing: string[];
} {
  if (!jobSkills.length) return { score: 0, matched: [], missing: [] };
  const userSet = new Set(userSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const matched: string[] = [];
  const missing: string[] = [];
  for (const sk of jobSkills) {
    const low = sk.toLowerCase();
    const hit =
      userSet.has(low) ||
      Array.from(userSet).some((u) => (u.length > 2 && low.includes(u)) || (low.length > 2 && u.includes(low)));
    if (hit) matched.push(sk);
    else missing.push(sk);
  }
  const score = Math.round((matched.length / jobSkills.length) * 100);
  return { score, matched, missing };
}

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
  const [sourceTab, setSourceTab] = useState<'curated' | 'live' | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [stateFilter, setStateFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [includeRemoteWithState, setIncludeRemoteWithState] = useState(false);
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [experienceFilter, setExperienceFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sectorFilter, setSectorFilter] = useState<'All' | 'Private' | 'Government'>('All');
  const [skillFilter, setSkillFilter] = useState('');
  const [minCompFilter, setMinCompFilter] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'relevance' | 'newest' | 'compensation'>('relevance');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [visibleLiveCount, setVisibleLiveCount] = useState(LIVE_PAGE_SIZE);

  // Live API + All-India local demo feed state
  const [liveItems, setLiveItems] = useState<LiveJobItem[]>([]);
  const [liveSources, setLiveSources] = useState<LiveSourceStatus[]>([]);
  const [officialPortals, setOfficialPortals] = useState<OfficialPortalLink[]>([]);
  const [liveLastUpdated, setLiveLastUpdated] = useState<string | null>(null);
  const [liveDemoMode, setLiveDemoMode] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveLoadedOnce, setLiveLoadedOnce] = useState(false);
  const [selectedLiveJob, setSelectedLiveJob] = useState<LiveJobItem | null>(null);
  const [savedLiveIds, setSavedLiveIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('careerorbit_saved_ext_jobs');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const toggleSaveLiveJob = (id: string) => {
    setSavedLiveIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('careerorbit_saved_ext_jobs', JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const fetchLiveFeeds = useCallback(
    async (refresh = false) => {
      setLiveLoading(true);
      setLiveError(null);
      try {
        const res = await liveJobsApi.search({
          type: 'all',
          refresh,
        });
        setLiveItems(res.items || []);
        setLiveSources(res.sources || []);
        setOfficialPortals(res.officialPortals || []);
        setLiveLastUpdated(res.lastUpdated || null);
        setLiveDemoMode(Boolean(res.demoMode));
        setLiveLoadedOnce(true);
      } catch (err) {
        setLiveError(
          err instanceof Error ? err.message : 'Unable to load job feeds right now. Please retry.'
        );
      } finally {
        setLiveLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if ((sourceTab === 'live' || sourceTab === 'all') && !liveLoadedOnce && !liveLoading) {
      void fetchLiveFeeds(false);
    }
  }, [sourceTab, liveLoadedOnce, liveLoading, fetchLiveFeeds]);

  const typedOpportunities = useMemo(
    () => opportunities.filter((o) => o.type === mode && (o.status || 'active') === 'active'),
    [opportunities, mode]
  );

  const recMap = useMemo(
    () => new Map(recommendations.map((r) => [r.opportunityId, r])),
    [recommendations]
  );

  // Counts across curated + live listings for every Indian State & Union Territory
  const regionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    typedOpportunities.forEach((o) => {
      const st = extractStateFromLocation(o.location);
      counts.set(st, (counts.get(st) || 0) + 1);
    });
    liveItems.forEach((item) => {
      if (mode === 'internship' && item.type !== 'internship') return;
      counts.set(item.state, (counts.get(item.state) || 0) + 1);
    });
    return counts;
  }, [typedOpportunities, liveItems, mode]);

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
    liveItems.forEach((item) => {
      if (item.category) cats.add(item.category);
    });
    return Array.from(cats);
  }, [typedOpportunities, liveItems]);

  const filteredAndSorted = useMemo(() => {
    if (sectorFilter === 'Government') {
      // Curated portal listings are private/tech companies unless explicitly govt
      const govtHits = typedOpportunities.filter((opp) =>
        /\b(gov|government|ministry|psu|isro|drdo|nic|public sector)\b/i.test(
          `${opp.company} ${opp.title} ${opp.category || ''}`
        )
      );
      return govtHits.map((opp) => ({
        opp,
        match:
          recMap.get(opp.id) ||
          calculateSkillMatch(candidateProfile.skills || [], opp, candidateProfile, opportunities),
      }));
    }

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
            stateFilter !== GLOBAL_REMOTE_LABEL &&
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
    sectorFilter,
    skillFilter,
    minCompFilter,
    sortBy,
    recMap,
    candidateProfile,
    opportunities,
  ]);

  const filteredLiveItems = useMemo(() => {
    const userSkills = candidateProfile.skills || [];
    const list = liveItems
      .filter((item) => {
        if (mode === 'internship' && item.type !== 'internship') return false;
        if (mode === 'job' && item.type !== 'job') return false;
        if (sectorFilter !== 'All' && item.sector !== sectorFilter) return false;
        if (workModeFilter !== 'All' && item.workMode !== workModeFilter) return false;
        if (experienceFilter !== 'All' && item.experienceLevel !== experienceFilter) return false;
        if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;

        if (stateFilter !== 'All') {
          if (stateFilter === REMOTE_STATE_LABEL || stateFilter === GLOBAL_REMOTE_LABEL) {
            if (item.workMode !== 'Remote') return false;
          } else {
            const exact = item.state.toLowerCase() === stateFilter.toLowerCase();
            if (!exact && !(includeRemoteWithState && item.workMode === 'Remote')) return false;
          }
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const hit =
            item.title.toLowerCase().includes(q) ||
            item.company.toLowerCase().includes(q) ||
            item.location.toLowerCase().includes(q) ||
            item.state.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.summary.toLowerCase().includes(q) ||
            item.skills.some((s) => s.toLowerCase().includes(q));
          if (!hit) return false;
        }

        if (skillFilter.trim()) {
          const sk = skillFilter.trim().toLowerCase();
          const hasSk =
            item.skills.some((s) => s.toLowerCase().includes(sk)) ||
            item.title.toLowerCase().includes(sk) ||
            item.summary.toLowerCase().includes(sk);
          if (!hasSk) return false;
        }

        return true;
      })
      .map((item) => ({
        item,
        overlap: computeLiveSkillOverlap(userSkills, item.skills),
      }));

    if (sortBy === 'newest') {
      list.sort((a, b) => (b.item.postedAt || '').localeCompare(a.item.postedAt || ''));
    } else {
      list.sort(
        (a, b) =>
          b.overlap.score - a.overlap.score ||
          (b.item.postedAt || '').localeCompare(a.item.postedAt || '')
      );
    }
    return list;
  }, [
    liveItems,
    mode,
    sectorFilter,
    workModeFilter,
    experienceFilter,
    categoryFilter,
    stateFilter,
    includeRemoteWithState,
    searchQuery,
    skillFilter,
    sortBy,
    candidateProfile.skills,
  ]);

  const visibleItems = filteredAndSorted.slice(0, visibleCount);
  const visibleLive = filteredLiveItems.slice(0, visibleLiveCount);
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
    setSectorFilter('All');
    setSkillFilter('');
    setMinCompFilter(0);
    setSortBy('relevance');
    setVisibleCount(PAGE_SIZE);
    setVisibleLiveCount(LIVE_PAGE_SIZE);
  };

  const activeTotalCount =
    sourceTab === 'curated'
      ? filteredAndSorted.length
      : sourceTab === 'live'
      ? filteredLiveItems.length
      : filteredAndSorted.length + filteredLiveItems.length;

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E7E9F4] dark:border-white/[0.08]">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center ${
              mode === 'job'
                ? 'bg-indigo-50 dark:bg-[#FF806F]/15 text-[#5145E5] dark:text-[#FF806F]'
                : 'bg-cyan-50 dark:bg-[#FFA18F]/15 text-[#06B6D4] dark:text-[#FFA18F]'
            }`}
          >
            {mode === 'job' ? <Briefcase className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#172033] dark:text-[#F8FAFC] tracking-tight">
              {mode === 'job' ? 'All-India Jobs Explorer' : 'All-India Internships Explorer'}
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
              {activeTotalCount} active {mode === 'job' ? 'job openings' : 'internship programs'} across 28 States, 8 Union Territories &amp; Remote
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Source Selector Tabs */}
          <div className="inline-flex rounded-xl p-1 bg-[#F7F8FF] dark:bg-[#101B2D] border border-[#E7E9F4] dark:border-white/[0.09]">
            {(
              [
                { id: 'all', label: `All (${filteredAndSorted.length + filteredLiveItems.length})` },
                { id: 'curated', label: `Portal Curated (${filteredAndSorted.length})` },
                { id: 'live', label: `Live Feeds (${filteredLiveItems.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  sourceTab === tab.id
                    ? 'bg-[#5145E5] text-white dark-coral-btn shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort opportunities"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'relevance' | 'newest' | 'compensation')}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#101B2D] border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] focus:outline-none focus:border-[#5145E5] dark:focus:border-[#FF806F]"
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
                setVisibleLiveCount(LIVE_PAGE_SIZE);
              }}
              placeholder={`Search ${mode === 'job' ? 'job title' : 'internship'}, company, state, or skills...`}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] focus:outline-none focus:border-[#5145E5] dark:focus:border-[#FF806F]"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="text"
              value={skillFilter}
              onChange={(e) => {
                setSkillFilter(e.target.value);
                setVisibleCount(PAGE_SIZE);
                setVisibleLiveCount(LIVE_PAGE_SIZE);
              }}
              placeholder="Skill (e.g. React)"
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] focus:outline-none focus:border-[#5145E5] dark:focus:border-[#FF806F]"
            />
          </div>

          <div className="md:col-span-2 relative">
            <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#5145E5] dark:text-[#FF806F] pointer-events-none" />
            <select
              aria-label="Filter by Indian state or Union Territory"
              value={stateFilter}
              onChange={(e) => {
                setStateFilter(e.target.value);
                setLocationFilter('All');
                setVisibleCount(PAGE_SIZE);
                setVisibleLiveCount(LIVE_PAGE_SIZE);
              }}
              className="w-full pl-8 pr-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] focus:outline-none focus:border-[#5145E5] dark:focus:border-[#FF806F]"
            >
              <option value="All">All India (28 States + 8 UTs)</option>
              <optgroup label="Remote / Work From Home">
                <option value={REMOTE_STATE_LABEL}>
                  {REMOTE_STATE_LABEL} ({regionCounts.get(REMOTE_STATE_LABEL) || 0})
                </option>
                <option value={GLOBAL_REMOTE_LABEL}>
                  {GLOBAL_REMOTE_LABEL} ({regionCounts.get(GLOBAL_REMOTE_LABEL) || 0})
                </option>
              </optgroup>
              <optgroup label="Indian States (28)">
                {INDIAN_STATES.map((st) => {
                  const cnt = regionCounts.get(st) || 0;
                  return (
                    <option key={st} value={st}>
                      {st}{cnt > 0 ? ` (${cnt})` : ''}
                    </option>
                  );
                })}
              </optgroup>
              <optgroup label="Union Territories (8)">
                {INDIAN_UNION_TERRITORIES.map((ut) => {
                  const cnt = regionCounts.get(ut) || 0;
                  return (
                    <option key={ut} value={ut}>
                      {ut}{cnt > 0 ? ` (${cnt})` : ''}
                    </option>
                  );
                })}
              </optgroup>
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
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] focus:outline-none focus:border-[#5145E5] dark:focus:border-[#FF806F]"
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
                setVisibleLiveCount(LIVE_PAGE_SIZE);
              }}
              className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] focus:outline-none focus:border-[#5145E5] dark:focus:border-[#FF806F]"
            >
              <option value="All">All Work Modes</option>
              <option value="Remote">Remote / WFH</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7E9F4] dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>More filters:</span>
            </span>

            <select
              aria-label="Filter by sector"
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value as 'All' | 'Private' | 'Government')}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC]"
            >
              <option value="All">All Sectors (Private &amp; Govt)</option>
              <option value="Private">Private Sector</option>
              <option value="Government">Government / PSU</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC]"
            >
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by experience level"
              value={experienceFilter}
              onChange={(e) => setExperienceFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC]"
            >
              <option value="All">All Experience Levels</option>
              <option value="Fresher / Entry">Fresher / Entry</option>
              <option value="1-3 Years">1-3 Years</option>
              <option value="3-5 Years">3-5 Years</option>
              <option value="5+ Years">5+ Years</option>
            </select>

            <select
              aria-label="Filter by minimum compensation"
              value={minCompFilter}
              onChange={(e) => setMinCompFilter(Number(e.target.value))}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-[#081426]/90 border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC]"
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

            {stateFilter !== 'All' &&
              stateFilter !== REMOTE_STATE_LABEL &&
              stateFilter !== GLOBAL_REMOTE_LABEL && (
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 cursor-pointer pl-1">
                  <input
                    type="checkbox"
                    checked={includeRemoteWithState}
                    onChange={(e) => {
                      setIncludeRemoteWithState(e.target.checked);
                      setVisibleCount(PAGE_SIZE);
                      setVisibleLiveCount(LIVE_PAGE_SIZE);
                    }}
                    className="rounded border-slate-300 text-[#5145E5] focus:ring-[#5145E5]"
                  />
                  <span>Also include Remote / WFH</span>
                </label>
              )}
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#5145E5] dark:hover:text-[#FFA18F] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>

      {/* Portal Curated Listings Section */}
      {(sourceTab === 'curated' || sourceTab === 'all') && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#5145E5] dark:text-[#FF806F]" />
              <h2 className="text-sm sm:text-base font-extrabold text-[#172033] dark:text-[#F8FAFC]">
                Portal Curated {mode === 'job' ? 'Jobs' : 'Internships'} ({filteredAndSorted.length})
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-[#FF806F]/12 text-[#5145E5] dark:text-[#FFA18F] border border-indigo-200/70 dark:border-[#FF806F]/25">
                Direct In-App Apply
              </span>
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="saas-card rounded-2xl p-8 text-center space-y-2.5">
              <Briefcase className="w-8 h-8 text-[#64748B] mx-auto" />
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                No portal curated {mode === 'job' ? 'jobs' : 'internships'} match these filters
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Try toggling &ldquo;Also include Remote / WFH&rdquo;, checking Live Feeds below, or resetting filters.
              </p>
              {sourceTab === 'curated' && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] dark-coral-btn text-white text-xs font-bold cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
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
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    className="px-6 py-2.5 rounded-xl bg-white dark:bg-[#101B2D] border border-[#E7E9F4] dark:border-white/[0.11] hover:border-[#5145E5] dark:hover:border-[#FF806F] text-xs font-bold text-[#172033] dark:text-[#F8FAFC] transition-colors cursor-pointer shadow-xs"
                  >
                    Load More Curated ({filteredAndSorted.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Live External API Feeds Section */}
      {(sourceTab === 'live' || sourceTab === 'all') && (
        <section className="space-y-4 pt-2">
          <div className="saas-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-500 dark:text-[#FF806F]" />
                <h2 className="text-sm sm:text-base font-extrabold text-[#172033] dark:text-[#F8FAFC]">
                  All-India &amp; Remote Feeds ({filteredLiveItems.length})
                </h2>
                {liveDemoMode ? (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/30">
                    Demo Mode · No Paid Keys Needed
                  </span>
                ) : (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                    Live API · Verified Links
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {liveLastUpdated && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Last updated: {new Date(liveLastUpdated).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
                {liveSources.map((src) => (
                  <span
                    key={src.source}
                    title={src.message}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                      src.status === 'ok'
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                        : src.status === 'demo'
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {src.status === 'ok' ? (
                      <CheckCircle2 className="w-2.5 h-2.5" />
                    ) : src.status === 'demo' ? (
                      <Info className="w-2.5 h-2.5" />
                    ) : (
                      <AlertCircle className="w-2.5 h-2.5" />
                    )}
                    <span>
                      {src.source}
                      {src.status === 'ok' || src.status === 'demo'
                        ? ` (${src.count})`
                        : ' · Offline'}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void fetchLiveFeeds(true)}
              disabled={liveLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#F7F8FF] dark:bg-[#142238] border border-[#E7E9F4] dark:border-white/[0.11] text-[#172033] dark:text-[#F8FAFC] hover:border-[#5145E5] dark:hover:border-[#FF806F] disabled:opacity-50 cursor-pointer shrink-0 self-start lg:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
              <span>{liveLoading ? 'Refreshing...' : 'Refresh Feeds'}</span>
            </button>
          </div>

          {liveError && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{liveError}</span>
              </div>
              <button
                type="button"
                onClick={() => void fetchLiveFeeds(true)}
                className="px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {liveLoading && !liveLoadedOnce ? (
            <div className="saas-card rounded-2xl p-10 flex flex-col items-center justify-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Loader2 className="w-6 h-6 animate-spin text-[#5145E5] dark:text-[#FF806F]" />
              <span>Fetching live opportunities from connected public job feeds...</span>
            </div>
          ) : visibleLive.length === 0 ? (
            <div className="saas-card rounded-2xl p-8 text-center space-y-2">
              <Globe className="w-8 h-8 text-[#64748B] mx-auto" />
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                No live external {mode === 'job' ? 'jobs' : 'internships'} matched this exact filter
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-lg mx-auto">
                Public no-key feeds return mostly remote &amp; APAC software roles. For state/city-specific private &amp; government listings across all 28 Indian states, add optional Adzuna India or Jooble keys in <code className="font-mono">.env</code> or browse the official Indian recruitment portals below.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {visibleLive.map(({ item, overlap }) => {
                  const safeUrl = isSafeExternalUrl(item.applyUrl);
                  const isBookmarked = savedLiveIds.includes(item.id);
                  const isDemo = item.sourceType === 'demo-local';
                  return (
                    <article
                      key={item.id}
                      className="saas-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#5145E5]/40 dark:hover:border-[#FF806F]/40 transition-all"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                                isDemo
                                  ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                                  : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                              }`}
                            >
                              {isDemo ? 'Demo Sample' : `Live · ${item.source}`}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#F7F8FF] dark:bg-[#142238] text-[#64748B] dark:text-[#94A3B8] border border-[#E7E9F4] dark:border-white/[0.08]">
                              {item.workMode}
                            </span>
                            {item.sector === 'Government' && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
                                Govt / PSU
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.skills.length > 0 && (
                              <span
                                title={
                                  overlap.matched.length > 0
                                    ? `Matched: ${overlap.matched.join(', ')}`
                                    : 'Add matching skills in Profile to boost score'
                                }
                                className={`text-[11px] font-extrabold px-2 py-0.5 rounded-lg tabular-nums ${
                                  overlap.score >= 60
                                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : overlap.score >= 30
                                    ? 'bg-indigo-50 dark:bg-[#FF806F]/15 text-[#5145E5] dark:text-[#FFA18F]'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {overlap.score}% fit
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleSaveLiveJob(item.id)}
                              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark listing'}
                              title={isBookmarked ? 'Bookmarked' : 'Bookmark listing'}
                              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                                isBookmarked
                                  ? 'bg-indigo-50 dark:bg-[#FF806F]/20 border-[#5145E5]/40 dark:border-[#FF806F]/50 text-[#5145E5] dark:text-[#FF806F]'
                                  : 'bg-transparent border-[#E7E9F4] dark:border-white/[0.1] text-[#64748B] hover:text-[#5145E5] dark:hover:text-[#FFA18F]'
                              }`}
                            >
                              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-sm sm:text-base font-bold text-[#172033] dark:text-[#F8FAFC] leading-snug line-clamp-2">
                            {item.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#5145E5] dark:text-[#FFA18F] mt-0.5">
                            {item.company}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {item.location}
                          </span>
                          <span>· {item.employmentType}</span>
                          <span>· {item.experienceLevel}</span>
                        </div>

                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-3 leading-relaxed">
                          {item.summary}
                        </p>

                        {item.skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {item.skills.slice(0, 5).map((sk) => {
                              const isMatched = overlap.matched.includes(sk);
                              return (
                                <span
                                  key={sk}
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                                    isMatched
                                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-[#F7F8FF] dark:bg-[#142238] border-[#E7E9F4] dark:border-white/[0.08] text-[#64748B] dark:text-[#94A3B8]'
                                  }`}
                                >
                                  {sk}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#E7E9F4] dark:border-white/[0.08] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC] truncate">
                            {item.salary || 'Compensation not listed'}
                          </div>
                          <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                            {formatRelativeDate(item.postedAt)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedLiveJob(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#F7F8FF] dark:bg-[#142238] border border-[#E7E9F4] dark:border-white/[0.1] text-[#172033] dark:text-[#F8FAFC] hover:border-[#5145E5] dark:hover:border-[#FF806F] text-xs font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </button>
                          {safeUrl ? (
                            <a
                              href={item.applyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="dark-coral-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#5145E5] hover:bg-indigo-700 text-white text-xs font-bold transition-all"
                            >
                              <span>Apply</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-[#64748B]">Link unavailable</span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {visibleLiveCount < filteredLiveItems.length && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleLiveCount((c) => c + LIVE_PAGE_SIZE)}
                    className="px-6 py-2.5 rounded-xl bg-white dark:bg-[#101B2D] border border-[#E7E9F4] dark:border-white/[0.11] hover:border-[#5145E5] dark:hover:border-[#FF806F] text-xs font-bold text-[#172033] dark:text-[#F8FAFC] transition-colors cursor-pointer shadow-xs"
                  >
                    Load More Live Feeds ({filteredLiveItems.length - visibleLiveCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}

          {/* Official Government & National Internship Portals Directory */}
          {officialPortals.length > 0 && (
            <div className="saas-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#5145E5] dark:text-[#FF806F]" />
                <h3 className="text-xs sm:text-sm font-extrabold text-[#172033] dark:text-[#F8FAFC]">
                  Official All-India Government &amp; Internship Portals
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {officialPortals.map((portal) => (
                  <a
                    key={portal.name}
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-[#F7F8FF] dark:bg-[#081426]/80 border border-[#E7E9F4] dark:border-white/[0.08] hover:border-[#5145E5] dark:hover:border-[#FF806F] transition-colors flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#5145E5] dark:text-[#FFA18F]">
                          {portal.category}
                        </span>
                        <ExternalLink className="w-3 h-3 text-[#64748B]" />
                      </div>
                      <div className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC] mt-1">
                        {portal.name}
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 line-clamp-2">
                        {portal.description}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Demo / Live External Job Details Modal */}
      {selectedLiveJob && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedLiveJob(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#101B2D] border border-[#E7E9F4] dark:border-white/[0.12] shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                      selectedLiveJob.sourceType === 'demo-local'
                        ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                        : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                    }`}
                  >
                    {selectedLiveJob.sourceType === 'demo-local'
                      ? 'Demo Mode Sample'
                      : `Live · ${selectedLiveJob.source}`}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#F7F8FF] dark:bg-[#142238] text-[#64748B] dark:text-[#94A3B8]">
                    {selectedLiveJob.workMode} · {selectedLiveJob.sector}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-[#172033] dark:text-[#F8FAFC]">
                  {selectedLiveJob.title}
                </h3>
                <p className="text-xs font-semibold text-[#5145E5] dark:text-[#FFA18F]">
                  {selectedLiveJob.company}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLiveJob(null)}
                aria-label="Close job details"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-[#F7F8FF] dark:bg-[#081426]/80 border border-[#E7E9F4] dark:border-white/[0.08]">
                <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Location / State</div>
                <div className="font-bold text-[#172033] dark:text-[#F8FAFC] mt-0.5">
                  {selectedLiveJob.location}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F8FF] dark:bg-[#081426]/80 border border-[#E7E9F4] dark:border-white/[0.08]">
                <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Compensation</div>
                <div className="font-bold text-[#172033] dark:text-[#F8FAFC] mt-0.5">
                  {selectedLiveJob.salary || 'Not disclosed'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F8FF] dark:bg-[#081426]/80 border border-[#E7E9F4] dark:border-white/[0.08]">
                <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Employment Type</div>
                <div className="font-bold text-[#172033] dark:text-[#F8FAFC] mt-0.5">
                  {selectedLiveJob.employmentType}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F7F8FF] dark:bg-[#081426]/80 border border-[#E7E9F4] dark:border-white/[0.08]">
                <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">Experience Level</div>
                <div className="font-bold text-[#172033] dark:text-[#F8FAFC] mt-0.5">
                  {selectedLiveJob.experienceLevel}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC]">Role Overview</div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                {selectedLiveJob.summary}
              </p>
            </div>

            {selectedLiveJob.skills.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC]">Key Skills</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedLiveJob.skills.map((sk) => (
                    <span
                      key={sk}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F7F8FF] dark:bg-[#142238] border border-[#E7E9F4] dark:border-white/[0.09] text-[#172033] dark:text-[#F8FAFC]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#E7E9F4] dark:border-white/[0.08] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => toggleSaveLiveJob(selectedLiveJob.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border border-[#E7E9F4] dark:border-white/[0.12] text-[#172033] dark:text-[#F8FAFC] hover:border-[#5145E5] dark:hover:border-[#FF806F] cursor-pointer"
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${savedLiveIds.includes(selectedLiveJob.id) ? 'fill-current text-[#5145E5] dark:text-[#FF806F]' : ''}`}
                />
                <span>{savedLiveIds.includes(selectedLiveJob.id) ? 'Saved' : 'Save Bookmark'}</span>
              </button>

              {isSafeExternalUrl(selectedLiveJob.applyUrl) && (
                <a
                  href={selectedLiveJob.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dark-coral-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5145E5] hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  <span>
                    {selectedLiveJob.sourceType === 'demo-local'
                      ? 'Open Official Portal'
                      : `Apply on ${selectedLiveJob.source}`}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

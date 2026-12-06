import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  GraduationCap,
  Sparkles,
  FileCheck2,
  FileText,
  ArrowRight,
  Bot,
  UserCheck,
  TrendingUp,
  Clock,
  Bookmark,
  Activity,
  Target,
  Mic,
  Map as MapIcon,
  FileSearch,
  BellRing,
  IndianRupee,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import type {
  Application,
  CandidateProfile,
  CareerProgressSummary,
  DashboardStats,
  InterviewSlot,
  Opportunity,
  RecommendationBreakdown,
  ScheduledInterview,
} from '../types';
import { intelligenceApi } from '../services/api';
import { rankOpportunities } from '../utils/recommendationEngine';
import { UpcomingInterviewsSection } from './UpcomingInterviewsSection';
import { Ambient3DScene } from './Ambient3DScene';
import { CircularScoreRing } from './CircularScoreRing';
import { OpportunityCard } from './OpportunityCard';

interface DashboardViewProps {
  candidateProfile: CandidateProfile;
  opportunities: Opportunity[];
  applications: Application[];
  savedOpportunityIds: string[];
  interviews: ScheduledInterview[];
  recommendations: RecommendationBreakdown[];
  stats: DashboardStats;
  onExploreJobs: () => void;
  onExploreInternships: () => void;
  onOpenRecommendations: () => void;
  onOpenSavedJobs: () => void;
  onOpenApplications: () => void;
  onOpenProfile: () => void;
  onOpenResumeBuilder: () => void;
  onOpenAiAssistant: () => void;
  onOpenScheduler: (interviewId?: string) => void;
  onOpenNewScheduleModal: () => void;
  onQuickConfirmSlot: (interviewId: string, slot: InterviewSlot) => void;
  onApply: (opp: Opportunity) => void;
  onViewDetails: (opp: Opportunity) => void;
  onToggleSave: (oppId: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  candidateProfile,
  opportunities,
  applications,
  savedOpportunityIds,
  interviews,
  recommendations,
  stats,
  onExploreJobs,
  onExploreInternships,
  onOpenRecommendations,
  onOpenSavedJobs,
  onOpenApplications,
  onOpenProfile,
  onOpenResumeBuilder,
  onOpenAiAssistant,
  onOpenScheduler,
  onOpenNewScheduleModal,
  onQuickConfirmSlot,
  onApply,
  onViewDetails,
  onToggleSave,
  onNavigateTab,
}) => {
  const [progress, setProgress] = useState<CareerProgressSummary | null>(null);

  useEffect(() => {
    let mounted = true;
    intelligenceApi
      .getDashboardProgress()
      .then((res) => {
        if (mounted) setProgress(res.progress);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [applications.length, candidateProfile.skills.length]);

  const rankedAll = useMemo(
    () =>
      rankOpportunities(
        opportunities,
        candidateProfile.skills || [],
        'all',
        candidateProfile,
        recommendations
      ),
    [opportunities, candidateProfile, recommendations]
  );

  const topAiRecommendations = useMemo(() => rankedAll.slice(0, 4), [rankedAll]);

  const recentOpportunities = useMemo(
    () =>
      [...opportunities]
        .sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || ''))
        .slice(0, 4),
    [opportunities]
  );

  const appliedIds = useMemo(
    () =>
      new Set(
        applications.filter((a) => a.status !== 'Withdrawn').map((a) => a.opportunityId)
      ),
    [applications]
  );
  const savedSet = useMemo(() => new Set(savedOpportunityIds), [savedOpportunityIds]);

  const pipelineChartData = useMemo(() => {
    const stages = ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected'];
    const colors = ['#5145E5', '#7C3AED', '#06B6D4', '#0284C7', '#10B981'];
    return stages.map((stage, idx) => ({
      stage: stage.replace('Interview Scheduled', 'Interview'),
      count: applications.filter((a) => a.status === stage).length,
      color: colors[idx],
    }));
  }, [applications]);

  const missingSkillTop = useMemo(() => {
    const freq: Record<string, number> = {};
    rankedAll.slice(0, 8).forEach(({ match }) => {
      match.missingSkills.forEach((sk) => {
        freq[sk] = (freq[sk] || 0) + 1;
      });
    });
    return Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([skill, demand]) => ({ skill, demand }));
  }, [rankedAll]);

  const totalRecommendedCount =
    stats.recommendedJobsCount + stats.recommendedInternshipsCount;

  const kpiCards = [
    {
      label: 'Total Jobs',
      value: stats.totalJobs,
      sub: `${stats.recommendedJobsCount} high-match jobs`,
      icon: Briefcase,
      accent: 'text-[#5145E5] bg-indigo-50 dark:bg-indigo-950/60',
      onClick: onExploreJobs,
    },
    {
      label: 'Total Internships',
      value: stats.totalInternships,
      sub: `${stats.recommendedInternshipsCount} high-match internships`,
      icon: GraduationCap,
      accent: 'text-[#06B6D4] bg-cyan-50 dark:bg-cyan-950/60',
      onClick: onExploreInternships,
    },
    {
      label: 'Applications',
      value: stats.appliedCount,
      sub: `${stats.savedCount} saved opportunities`,
      icon: FileCheck2,
      accent: 'text-[#7C3AED] bg-purple-50 dark:bg-purple-950/60',
      onClick: onOpenApplications,
    },
    {
      label: 'AI Recommendations',
      value: totalRecommendedCount,
      sub: 'Roles scoring 70%+ match',
      icon: Sparkles,
      accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60',
      onClick: onOpenRecommendations,
    },
  ];

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* 3D-Inspired Glassmorphic Welcome Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E7E9F4] dark:border-white/[0.09] bg-gradient-to-br from-white via-[#F7F8FF] to-[#EEF2FF] dark:from-[#101B2D]/88 dark:via-[#0B172A]/86 dark:to-[#142238]/85 dark:backdrop-blur-2xl p-6 sm:p-7 shadow-sm dark:shadow-[0_20px_54px_-22px_rgba(2,6,18,0.88),0_0_40px_-20px_rgba(255,128,111,0.28)]">
        <Ambient3DScene variant="dashboard" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-[#5145E5] dark:text-[#FF806F]">
              Career Intelligence Command Center
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-[#F8FAFC] tracking-tight text-balance">
              Welcome back, {candidateProfile.name.split(' ')[0]}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
              {candidateProfile.headline ||
                'Track live applications, review AI skill-vector recommendations, and prepare for upcoming interviews.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAiAssistant}
              className="dark-coral-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 transition-all shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-4 h-4" />
              <span>AI Copilot &amp; Resume Check</span>
            </button>
            <button
              type="button"
              onClick={onOpenResumeBuilder}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#172033] dark:text-[#F8FAFC] bg-white/90 dark:bg-[#142238]/90 hover:bg-white dark:hover:bg-[#1A2B46] border border-[#E7E9F4] dark:border-white/[0.11] dark:hover:border-[#FF806F]/35 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4 text-[#06B6D4] dark:text-[#FFA18F]" />
              <span>ATS Resume Builder</span>
            </button>
            <button
              type="button"
              onClick={onOpenSavedJobs}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#5145E5] dark:text-[#FFA18F] bg-white/80 dark:bg-[#FF806F]/10 hover:bg-white dark:hover:bg-[#FF806F]/18 border border-[#E7E9F4] dark:border-[#FF806F]/30 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bookmark className="w-4 h-4 dark:text-[#FF806F]" />
              <span>Saved ({stats.savedCount})</span>
            </button>
          </div>
        </div>
      </section>

      {/* DB-Backed KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="saas-card saas-card-hover rounded-2xl p-5 text-left flex items-start justify-between gap-4 cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                  {kpi.label}
                </div>
                <div className="text-3xl font-extrabold text-[#172033] dark:text-white mt-1.5 tabular-nums">
                  {kpi.value}
                </div>
                <div className="text-xs text-[#64748B] dark:text-slate-400 mt-1">{kpi.sub}</div>
              </div>
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${kpi.accent}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </button>
          );
        })}
      </section>

      {/* Analytics + Profile Readiness Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Application Pipeline Chart */}
        <div className="lg:col-span-7 saas-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-[#F8FAFC] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#5145E5] dark:text-[#FF806F]" />
                <span>Application Pipeline Breakdown</span>
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                Live counts synchronized from your database applications
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenApplications}
              className="text-xs font-semibold text-[#5145E5] dark:text-[#FFA18F] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Manage Applications</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {applications.filter((a) => a.status !== 'Withdrawn').length === 0 ? (
            <div className="h-56 w-full rounded-xl bg-[#F7F8FF] dark:bg-slate-800/40 flex flex-col items-center justify-center text-center p-6">
              <FileCheck2 className="w-8 h-8 text-[#5145E5]/60 mb-2" />
              <div className="text-sm font-bold text-[#172033] dark:text-white">
                No active applications yet
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 max-w-xs">
                Apply to recommended jobs or internships to track your real-time pipeline stages here.
              </p>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineChartData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(81, 69, 229, 0.06)' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E7E9F4',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={44}>
                  {pipelineChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          )}
        </div>

        {/* Profile Completion & Skills Overview */}
        <div className="lg:col-span-5 saas-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#172033] dark:text-white">
                  Profile &amp; Skills Readiness
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                  Powers your Skill Vector &amp; TF-IDF recommendation quality
                </p>
              </div>
              <CircularScoreRing score={stats.profileCompletion} size="sm" />
            </div>

            <div className="pt-1">
              <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-2">
                <span>Verified Profile Skills ({candidateProfile.skills.length})</span>
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="text-[#5145E5] dark:text-[#FFA18F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {candidateProfile.skills.slice(0, 10).map((sk) => (
                  <span
                    key={sk}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[#F7F8FF] dark:bg-[#142238] text-[#172033] dark:text-[#F8FAFC] border border-[#E7E9F4] dark:border-white/[0.09]"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {missingSkillTop.length > 0 && (
            <div className="p-3.5 rounded-xl soft-neu-inset space-y-2">
              <div className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC]">
                High-Leverage Skills to Learn Next
              </div>
              <div className="flex flex-wrap gap-2">
                {missingSkillTop.map((item) => (
                  <span
                    key={item.skill}
                    className="text-xs font-semibold text-[#06B6D4] dark:text-[#FFA18F]"
                  >
                    +{item.skill} ({item.demand} roles)
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* AI Career Intelligence Quick Launchers */}
      {onNavigateTab && (
        <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {[
            { tab: 'resume-intelligence', label: 'ATS Resume AI', icon: FileSearch, value: progress?.latestAtsScore !== null && progress?.latestAtsScore !== undefined ? `${progress.latestAtsScore}%` : 'Scan', color: 'text-[#5145E5]' },
            { tab: 'mock-interview', label: 'Mock Interview', icon: Mic, value: progress?.avgMockScore !== null && progress?.avgMockScore !== undefined ? `${progress.avgMockScore}% avg` : 'Practice', color: 'text-[#7C3AED]' },
            { tab: 'career-roadmap', label: 'Career Roadmap', icon: MapIcon, value: progress?.roadmapTargetRole ? `${progress.roadmapReadiness}% ready` : 'Build', color: 'text-[#06B6D4]' },
            { tab: 'skill-gap', label: 'Skill Gap AI', icon: Target, value: 'Analyze', color: 'text-emerald-600' },
            { tab: 'job-alerts', label: 'Job Alerts', icon: BellRing, value: progress ? `${progress.activeAlertsCount} active` : 'Manage', color: 'text-amber-600' },
            { tab: 'salary-insights', label: 'Salary Insights', icon: IndianRupee, value: 'Explore', color: 'text-sky-600' },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.tab}
                type="button"
                onClick={() => onNavigateTab(tool.tab)}
                className="saas-card saas-card-hover rounded-2xl p-3.5 text-left flex items-center gap-3 cursor-pointer"
              >
                <div className={`w-9 h-9 rounded-xl bg-[#F7F8FF] dark:bg-slate-800 flex items-center justify-center shrink-0 ${tool.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#172033] dark:text-white truncate">
                    {tool.label}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums truncate">
                    {tool.value}
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Career Insights + Recent Activity Feed */}
      {progress && (progress.insights.length > 0 || progress.recentActivity.length > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 saas-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                <span>Personalized Career Insights</span>
              </h2>
              {progress.roadmapTargetRole && (
                <span className="text-xs font-semibold text-[#5145E5] dark:text-indigo-400 tabular-nums">
                  {progress.roadmapTargetRole} · {progress.roadmapReadiness}% ready
                </span>
              )}
            </div>
            {progress.insights.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                Your profile, resume, and career roadmap are up to date.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {progress.insights.slice(0, 4).map((ins, idx) => (
                  <div
                    key={`${ins.title}-${idx}`}
                    className="p-3.5 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/60 border border-[#E7E9F4] dark:border-slate-700/70 flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#172033] dark:text-white">
                        {ins.title}
                      </div>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 leading-relaxed">
                        {ins.detail}
                      </p>
                    </div>
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab(ins.actionTab)}
                        className="text-[11px] font-bold text-[#5145E5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 self-start cursor-pointer"
                      >
                        <span>{ins.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 saas-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#06B6D4]" />
              <span>Recent Activity</span>
            </h2>
            {progress.recentActivity.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No activity logged yet. Start by applying to a role or running a mock interview.
              </p>
            ) : (
              <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                {progress.recentActivity.slice(0, 6).map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start justify-between gap-3 text-xs pb-2.5 border-b border-[#E7E9F4]/70 dark:border-slate-800 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#172033] dark:text-white truncate">
                        {act.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                        {act.description}
                      </div>
                    </div>
                    <span className="text-[10px] text-[#64748B] whitespace-nowrap shrink-0">
                      {act.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Upcoming Interviews Section (Preserved Countdown Timer & Prep Tips) */}
      <UpcomingInterviewsSection
        interviews={interviews}
        onOpenScheduler={onOpenScheduler}
        onOpenNewScheduleModal={onOpenNewScheduleModal}
        onQuickConfirmSlot={onQuickConfirmSlot}
      />

      {/* AI Personalized Recommendations Showcase */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#172033] dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#5145E5]" />
              <span>AI-Powered Personalized Recommendations</span>
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Ranked by Skill Vector Overlap (45%), TF-IDF Cosine Similarity (35%), and Preference Fit (20%)
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRecommendations}
            className="text-xs font-bold text-[#5145E5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Open Full AI Recommendation Engine</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {topAiRecommendations.map(({ opportunity: opp, match }) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              match={match}
              isSaved={savedSet.has(opp.id)}
              isApplied={appliedIds.has(opp.id)}
              onViewDetails={onViewDetails}
              onApply={onApply}
              onToggleSave={onToggleSave}
            />
          ))}
        </div>
      </section>

      {/* Recently Added Opportunities */}
      <section className="saas-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#06B6D4]" />
            <h2 className="text-base font-bold text-[#172033] dark:text-white">
              Recently Added Opportunities
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <button
              type="button"
              onClick={onExploreJobs}
              className="text-[#5145E5] hover:underline cursor-pointer"
            >
              All Jobs
            </button>
            <button
              type="button"
              onClick={onExploreInternships}
              className="text-[#06B6D4] hover:underline cursor-pointer"
            >
              All Internships
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#E7E9F4] dark:divide-slate-800">
          {recentOpportunities.map((opp) => (
            <div
              key={opp.id}
              onClick={() => onViewDetails(opp)}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F7F8FF] dark:hover:bg-slate-900/50 px-2 rounded-xl transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${opp.companyColor || '#5145E5'}, #7C3AED)`,
                  }}
                >
                  {opp.companyLogoText}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#172033] dark:text-white truncate">
                    {opp.title}
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400">
                    {opp.company} · {opp.location} · <span className="capitalize">{opp.type}</span> ·{' '}
                    {opp.postedDate}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="text-xs font-mono font-bold text-[#172033] dark:text-slate-200 tabular-nums">
                  {opp.compensation.amount}
                </span>
                <ArrowRight className="w-4 h-4 text-[#64748B]" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

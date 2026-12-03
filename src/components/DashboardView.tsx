import React, { useMemo } from 'react';
import {
  Briefcase,
  GraduationCap,
  Sparkles,
  Bookmark,
  FileCheck2,
  FileText,
  ArrowRight,
  MapPin,
  Bot,
  UserCheck,
  TrendingUp,
  Clock,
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
  DashboardStats,
  InterviewSlot,
  Opportunity,
  RecommendationBreakdown,
  ScheduledInterview,
} from '../types';
import { rankOpportunities } from '../utils/recommendationEngine';
import { UpcomingInterviewsSection } from './UpcomingInterviewsSection';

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
}) => {
  const rankedAll = useMemo(
    () => rankOpportunities(opportunities, candidateProfile.skills || [], 'all', candidateProfile, recommendations),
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
    () => new Set(applications.filter((a) => a.status !== 'Withdrawn').map((a) => a.opportunityId)),
    [applications]
  );
  const savedSet = useMemo(() => new Set(savedOpportunityIds), [savedOpportunityIds]);

  const pipelineChartData = useMemo(() => {
    const stages = ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected'];
    const colors = ['#4F46E5', '#6366F1', '#0EA5A4', '#0284C7', '#10B981'];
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

  const kpiCards = [
    {
      label: 'Available Jobs',
      value: stats.totalJobs,
      sub: `${stats.recommendedJobsCount} high-match jobs`,
      icon: Briefcase,
      color: 'text-[#4F46E5] bg-indigo-50 dark:bg-indigo-950/60',
      onClick: onExploreJobs,
    },
    {
      label: 'Available Internships',
      value: stats.totalInternships,
      sub: `${stats.recommendedInternshipsCount} high-match internships`,
      icon: GraduationCap,
      color: 'text-[#0EA5A4] bg-teal-50 dark:bg-teal-950/60',
      onClick: onExploreInternships,
    },
    {
      label: 'Saved Roles',
      value: stats.savedCount,
      sub: 'Bookmarked for review',
      icon: Bookmark,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60',
      onClick: onOpenSavedJobs,
    },
    {
      label: 'Applications',
      value: stats.appliedCount,
      sub: 'Active submissions',
      icon: FileCheck2,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60',
      onClick: onOpenApplications,
    },
  ];

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Welcome & Quick Actions Header */}
      <section className="saas-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0EA5A4]">
            Personalized Career Workspace
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] dark:text-white tracking-tight">
            Welcome back, {candidateProfile.name.split(' ')[0]}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 max-w-2xl">
            {candidateProfile.headline || 'Track live applications, review AI skill-vector recommendations, and prepare for upcoming interviews.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onOpenAiAssistant}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#4F46E5] hover:bg-indigo-700 transition-colors shadow-xs cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>AI Copilot &amp; Resume Check</span>
          </button>
          <button
            onClick={onOpenResumeBuilder}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#1E293B] dark:text-slate-200 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#0EA5A4]" />
            <span>ATS Resume Builder</span>
          </button>
          <button
            onClick={onOpenProfile}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#4F46E5] dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            <span>Profile ({stats.profileCompletion}%)</span>
          </button>
        </div>
      </section>

      {/* DB-Backed KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              onClick={kpi.onClick}
              className="saas-card saas-card-hover rounded-2xl p-5 text-left flex items-start justify-between gap-4 cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">{kpi.label}</div>
                <div className="text-3xl font-extrabold text-[#1E293B] dark:text-white mt-1.5 tabular-nums">
                  {kpi.value}
                </div>
                <div className="text-xs text-[#64748B] dark:text-slate-400 mt-1">{kpi.sub}</div>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${kpi.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </button>
          );
        })}
      </section>

      {/* Analytics + Profile & Skills Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Application Pipeline Chart */}
        <div className="lg:col-span-7 saas-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#4F46E5]" />
                <span>Application Pipeline Breakdown</span>
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Live counts synced from your submitted database applications
              </p>
            </div>
            <button
              onClick={onOpenApplications}
              className="text-xs font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Manage Applications</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineChartData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(79, 70, 229, 0.06)' }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E2E8F0',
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
        </div>

        {/* Profile Completion & Skills Overview */}
        <div className="lg:col-span-5 saas-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
                Profile &amp; Skills Readiness
              </h2>
              <span className="text-sm font-extrabold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                {stats.profileCompletion}%
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#0EA5A4] transition-all duration-500"
                style={{ width: `${stats.profileCompletion}%` }}
              />
            </div>

            <div className="pt-2">
              <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400 mb-2">
                Verified Profile Skills ({candidateProfile.skills.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {candidateProfile.skills.slice(0, 10).map((sk) => (
                  <span
                    key={sk}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 border border-[#E2E8F0] dark:border-slate-700"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {missingSkillTop.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-[#1E293B] dark:text-white">
                High-Leverage Skills to Learn Next
              </div>
              <div className="flex flex-wrap gap-2">
                {missingSkillTop.map((item) => (
                  <span
                    key={item.skill}
                    className="text-xs font-semibold text-[#0EA5A4] dark:text-teal-400"
                  >
                    +{item.skill} ({item.demand} roles)
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Interviews Section (Preserved Countdown Timer & Prep Tips) */}
      <UpcomingInterviewsSection
        interviews={interviews}
        onOpenScheduler={onOpenScheduler}
        onOpenNewScheduleModal={onOpenNewScheduleModal}
        onQuickConfirmSlot={onQuickConfirmSlot}
      />

      {/* AI Personalized Recommendations Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E293B] dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#4F46E5]" />
              <span>Top AI-Recommended Opportunities</span>
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Ranked by Skill Vector Overlap (45%), TF-IDF Cosine Similarity (35%), and Preference Fit (20%)
            </p>
          </div>
          <button
            onClick={onOpenRecommendations}
            className="text-xs font-bold text-[#4F46E5] dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>See Full AI Breakdown</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {topAiRecommendations.map(({ opportunity: opp, match }) => {
            const isApplied = appliedIds.has(opp.id);
            const isSaved = savedSet.has(opp.id);
            return (
              <div key={opp.id} className="saas-card saas-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                        style={{ backgroundColor: opp.companyColor }}
                      >
                        {opp.companyLogoText}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-[#4F46E5] dark:text-indigo-400">{opp.company}</span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="capitalize font-semibold text-[#0EA5A4]">{opp.type}</span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="text-[#64748B] dark:text-slate-400">{opp.workMode}</span>
                        </div>
                        <h3 className="text-base font-bold text-[#1E293B] dark:text-white mt-0.5 truncate">
                          {opp.title}
                        </h3>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base font-extrabold text-[#4F46E5] dark:text-indigo-400 tabular-nums">
                        {match.score}%
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400">AI Match</div>
                    </div>
                  </div>

                  <p className="text-xs text-[#64748B] dark:text-slate-300 leading-relaxed bg-[#F8FAFC] dark:bg-slate-900/70 p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-800">
                    {match.explanation}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {opp.location}
                    </span>
                    <span className="font-mono font-semibold text-[#1E293B] dark:text-slate-200">
                      {opp.compensation.amount}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onViewDetails(opp)}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#1E293B] dark:hover:text-white cursor-pointer"
                  >
                    View Details
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onToggleSave(opp.id)}
                      className={`p-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 border-[#4F46E5] text-[#4F46E5]'
                          : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-700 text-[#64748B] hover:text-[#1E293B]'
                      }`}
                      title={isSaved ? 'Remove Bookmark' : 'Save Opportunity'}
                    >
                      <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>

                    <button
                      onClick={() => onApply(opp)}
                      disabled={isApplied}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        isApplied
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                          : 'bg-[#4F46E5] hover:bg-indigo-700 text-white'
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
      </section>

      {/* Recently Added Opportunities */}
      <section className="saas-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0EA5A4]" />
            <h2 className="text-base font-bold text-[#1E293B] dark:text-white">
              Recently Added Opportunities
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <button onClick={onExploreJobs} className="text-[#4F46E5] hover:underline cursor-pointer">
              All Jobs
            </button>
            <button onClick={onExploreInternships} className="text-[#0EA5A4] hover:underline cursor-pointer">
              All Internships
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
          {recentOpportunities.map((opp) => (
            <div
              key={opp.id}
              onClick={() => onViewDetails(opp)}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] dark:hover:bg-slate-900/50 px-2 rounded-xl transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
                  style={{ backgroundColor: opp.companyColor }}
                >
                  {opp.companyLogoText}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#1E293B] dark:text-white truncate">{opp.title}</div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400">
                    {opp.company} · {opp.location} · <span className="capitalize">{opp.type}</span> · {opp.postedDate}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <span className="text-xs font-mono font-bold text-[#1E293B] dark:text-slate-200">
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

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Target,
  CheckCircle2,
  AlertCircle,
  Plus,
  Loader2,
  TrendingUp,
  BookOpen,
  Sparkles,
  Layers,
  Briefcase,
  RefreshCw,
} from 'lucide-react';
import type {
  CandidateProfile,
  DashboardStats,
  Opportunity,
  RecommendationBreakdown,
  SkillGapReport,
} from '../types';
import { intelligenceApi } from '../services/api';

interface SkillGapViewProps {
  opportunities: Opportunity[];
  profile: CandidateProfile;
  onProfileSynced: (payload: {
    profile: CandidateProfile;
    recommendations?: RecommendationBreakdown[];
    stats: DashboardStats;
  }) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
  onNavigateRoadmap?: () => void;
}

export const SkillGapView: React.FC<SkillGapViewProps> = ({
  opportunities,
  profile,
  onProfileSynced,
  onNotify,
  onNavigateRoadmap,
}) => {
  const [scope, setScope] = useState<'all' | 'category' | 'opportunity'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string>('');
  const [report, setReport] = useState<SkillGapReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [addingSkill, setAddingSkill] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const o of opportunities) {
      if (o.category && o.status !== 'closed' && o.status !== 'expired') {
        set.add(o.category);
      }
    }
    return Array.from(set).sort();
  }, [opportunities]);

  const activeOpportunities = useMemo(
    () => opportunities.filter((o) => o.status !== 'closed' && o.status !== 'expired'),
    [opportunities]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: { opportunityId?: string; category?: string } = {};
      if (scope === 'category' && selectedCategory) {
        params.category = selectedCategory;
      } else if (scope === 'opportunity' && selectedOpportunityId) {
        params.opportunityId = selectedOpportunityId;
      }
      const res = await intelligenceApi.getSkillGap(params);
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute skill gap report.');
    } finally {
      setLoading(false);
    }
  }, [scope, selectedCategory, selectedOpportunityId]);

  useEffect(() => {
    if (scope === 'category' && !selectedCategory && categories.length > 0) {
      setSelectedCategory(categories[0]);
      return;
    }
    if (scope === 'opportunity' && !selectedOpportunityId && activeOpportunities.length > 0) {
      setSelectedOpportunityId(activeOpportunities[0].id);
      return;
    }
    void loadReport();
  }, [scope, selectedCategory, selectedOpportunityId, categories, activeOpportunities, loadReport, profile.skills.length]);

  const handleAddSkill = async (skill: string) => {
    setAddingSkill(skill);
    try {
      const res = await intelligenceApi.addSkillFromGap({
        skill,
        category: scope === 'category' ? selectedCategory : undefined,
        opportunityId: scope === 'opportunity' ? selectedOpportunityId : undefined,
      });
      setReport(res.report);
      onProfileSynced({
        profile: res.profile,
        recommendations: res.recommendations,
        stats: res.stats,
      });
      onNotify(`Added "${skill}" to your profile and recalculated match scores.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add skill.', 'warning');
    } finally {
      setAddingSkill(null);
    }
  };

  const readinessScore = report?.readinessScore ?? 0;
  const ringCircumference = 2 * Math.PI * 52;
  const ringOffset = ringCircumference - (Math.min(100, Math.max(0, readinessScore)) / 100) * ringCircumference;

  const scoreTone =
    readinessScore >= 75
      ? 'text-emerald-600 dark:text-emerald-400'
      : readinessScore >= 45
      ? 'text-[#5145E5] dark:text-indigo-400'
      : 'text-amber-600 dark:text-amber-400';

  const ringStroke =
    readinessScore >= 75 ? '#10B981' : readinessScore >= 45 ? '#5145E5' : '#F59E0B';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5145E5] dark:text-indigo-400 mb-1">
              <Target className="w-4 h-4" />
              Live Profile Benchmark
            </div>
            <h1 className="text-2xl font-bold text-[#172033] dark:text-white tracking-tight">
              Smart Skill Gap Analysis
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1 max-w-2xl">
              Compare your {profile.skills.length} verified profile skills against real job and internship requirements in the portal database to prioritize high-impact upskilling.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onNavigateRoadmap && (
              <button
                type="button"
                onClick={onNavigateRoadmap}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 transition-colors"
              >
                <BookOpen className="w-4 h-4 text-[#5145E5]" />
                Open Career Roadmap
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadReport()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white shadow-sm transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh Analysis
            </button>
          </div>
        </div>

        {/* Scope selector bar */}
        <div className="mt-5 pt-5 border-t border-[#E7E9F4] dark:border-slate-800 flex flex-col md:flex-row md:items-center gap-3">
          <div className="inline-flex rounded-xl bg-[#F7F8FF] dark:bg-slate-800/80 p-1 border border-[#E7E9F4] dark:border-slate-700">
            {[
              { id: 'all', label: 'All Active Roles', icon: Layers },
              { id: 'category', label: 'By Category', icon: TrendingUp },
              { id: 'opportunity', label: 'Specific Role', icon: Briefcase },
            ].map((item) => {
              const Icon = item.icon;
              const active = scope === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScope(item.id as 'all' | 'category' | 'opportunity')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-[#5145E5] dark:text-indigo-400 shadow-sm'
                      : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {scope === 'category' && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="flex-1 max-w-sm px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]/30"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}

          {scope === 'opportunity' && (
            <select
              value={selectedOpportunityId}
              onChange={(e) => setSelectedOpportunityId(e.target.value)}
              className="flex-1 max-w-md px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]/30"
            >
              {activeOpportunities.map((opp) => (
                <option key={opp.id} value={opp.id}>
                  {opp.title} — {opp.company} ({opp.type === 'internship' ? 'Internship' : 'Job'})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl p-4 flex items-center gap-3 text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !report ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-16 flex flex-col items-center justify-center text-[#64748B] dark:text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-[#5145E5] mb-3" />
          <p className="text-sm font-medium">Calculating skill overlap across active listings...</p>
        </div>
      ) : report ? (
        <>
          {/* Summary KPI & Readiness Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Readiness Gauge Card */}
            <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#64748B] dark:text-slate-400">
                  Skill Readiness Score
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-500 mt-0.5 truncate">
                  Scope: {report.targetLabel}
                </p>
              </div>
              <div className="my-5 flex items-center justify-center">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      strokeWidth="10"
                      fill="none"
                      className="stroke-[#E7E9F4] dark:stroke-slate-800"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      strokeWidth="10"
                      fill="none"
                      stroke={ringStroke}
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`text-3xl font-bold tabular-nums ${scoreTone}`}>
                      {report.readinessScore}%
                    </span>
                    <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                      {report.analyzedRolesCount} {report.analyzedRolesCount === 1 ? 'role' : 'roles'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-4 border-t border-[#E7E9F4] dark:border-slate-800 text-center">
                <div>
                  <div className="text-lg font-bold tabular-nums text-[#172033] dark:text-white">
                    {report.userSkillsCount}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">Your Skills</div>
                </div>
                <div>
                  <div className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {report.matchingSkills.length}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">Matched</div>
                </div>
                <div>
                  <div className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {report.missingSkills.length}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">Gaps Found</div>
                </div>
              </div>
            </div>

            {/* Category Readiness Bar Chart */}
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#172033] dark:text-white">
                    Readiness by Role Category
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    Average skill coverage across active portal categories
                  </p>
                </div>
              </div>
              {report.categoryReadiness.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-sm text-[#64748B] dark:text-slate-400 bg-[#F7F8FF] dark:bg-slate-800/40 rounded-xl">
                  No category benchmarks available for the current dataset.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.categoryReadiness}
                      margin={{ top: 8, right: 16, left: -12, bottom: 24 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" opacity={0.6} />
                      <XAxis
                        dataKey="category"
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        angle={-15}
                        textAnchor="end"
                        interval={0}
                        height={48}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        formatter={(value: unknown) => [`${value}% average match`, 'Readiness']}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E7E9F4',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="averageMatch" radius={[8, 8, 0, 0]} maxBarSize={44}>
                        {report.categoryReadiness.map((entry, idx) => (
                          <Cell
                            key={entry.category}
                            fill={
                              entry.averageMatch >= 70
                                ? '#10B981'
                                : idx % 2 === 0
                                ? '#5145E5'
                                : '#06B6D4'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Matching vs Missing Skills Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Prioritized Missing Skills */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#172033] dark:text-white">
                    Prioritized Missing Skills
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    Ranked by demand across analyzed roles. Already know a skill? Add it directly to your profile.
                  </p>
                </div>
              </div>

              {report.missingSkills.length === 0 ? (
                <div className="p-8 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 text-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                    No missing required skills for this scope
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                    Your profile already covers all required skills in {report.targetLabel}.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E7E9F4] dark:divide-slate-800">
                  {report.missingSkills.map((item) => (
                    <div
                      key={item.skill}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-sm font-semibold text-[#172033] dark:text-white">
                            {item.skill}
                          </span>
                          <span className="text-xs font-medium tabular-nums text-[#5145E5] dark:text-indigo-400 bg-[#5145E5]/10 px-2 py-0.5 rounded-md">
                            +{item.estimatedScoreLift}% est. lift
                          </span>
                          <span className="text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                            {item.demandCount} {item.demandCount === 1 ? 'role' : 'roles'} ({item.percentOfRoles}%)
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                          {item.recommendation}
                        </p>
                        {item.sampleRoles.length > 0 && (
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 truncate">
                            Requested by: {item.sampleRoles.join(', ')}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={addingSkill === item.skill}
                        onClick={() => void handleAddSkill(item.skill)}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#5145E5]/30 text-[#5145E5] dark:text-indigo-400 hover:bg-[#5145E5] hover:text-white transition-colors disabled:opacity-50"
                      >
                        {addingSkill === item.skill ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        Add to Profile
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Matching Skills & Sequenced Learning Plan */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Verified Matching Skills ({report.matchingSkills.length})
                </h2>
                {report.matchingSkills.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-3">
                    None of your current profile skills matched this scope yet. Add skills to your profile or resume to improve readiness.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {report.matchingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {report.bonusSkills.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[#E7E9F4] dark:border-slate-800">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-2">
                      Additional / Bonus Profile Skills ({report.bonusSkills.length})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {report.bonusSkills.slice(0, 14).map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 rounded-md text-xs text-[#64748B] dark:text-slate-300 bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                  Recommended Learning Sequence
                </h2>
                {report.learningPlan.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    No immediate learning steps needed for this selection.
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {report.learningPlan.map((step) => (
                      <li
                        key={step.step}
                        className="flex items-start gap-3 p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/60 border border-[#E7E9F4] dark:border-slate-700/70"
                      >
                        <span className="w-6 h-6 rounded-full bg-[#5145E5] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                          {step.step}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#172033] dark:text-white">
                              {step.skill}
                            </span>
                            <span
                              className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                                step.priority === 'High'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : step.priority === 'Medium'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300'
                              }`}
                            >
                              {step.priority}
                            </span>
                          </div>
                          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                            {step.action}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

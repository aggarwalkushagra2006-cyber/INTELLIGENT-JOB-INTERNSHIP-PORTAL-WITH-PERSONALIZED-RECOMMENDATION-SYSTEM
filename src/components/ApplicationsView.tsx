import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  FileCheck2,
  Search,
  ArrowRight,
  Briefcase,
  Calendar,
  FileText,
  ExternalLink,
  Clock,
  XCircle,
  ChevronDown,
  ChevronUp,
  Bell,
  Plus,
  Trash2,
  CheckCircle2,
  TrendingUp,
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
  ApplicationReminder,
  ApplicationStatus,
  Opportunity,
} from '../types';
import { intelligenceApi } from '../services/api';

interface ApplicationsViewProps {
  applications: Application[];
  opportunities: Opportunity[];
  onBrowseMore: () => void;
  onViewDetails?: (opp: Opportunity) => void;
  onWithdrawApplication?: (appId: string) => void;
  onOpenScheduler?: () => void;
  onNotify?: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
}

const TIMELINE_STAGES: ApplicationStatus[] = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Selected',
];

const STATUS_BADGE_MAP: Record<ApplicationStatus, string> = {
  Applied: 'bg-indigo-50 text-[#5145E5] border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  'Under Review': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  Shortlisted: 'bg-teal-50 text-[#06B6D4] border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
  'Interview Scheduled': 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  Withdrawn: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
};

export const ApplicationsView: React.FC<ApplicationsViewProps> = ({
  applications,
  opportunities,
  onBrowseMore,
  onViewDetails,
  onWithdrawApplication,
  onOpenScheduler,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ApplicationStatus>('All');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [confirmWithdrawId, setConfirmWithdrawId] = useState<string | null>(null);

  // Persistent Application Reminders
  const [reminders, setReminders] = useState<ApplicationReminder[]>([]);
  const [reminderAppId, setReminderAppId] = useState('');
  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDue, setReminderDue] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );
  const [addingReminder, setAddingReminder] = useState(false);

  const loadReminders = useCallback(async () => {
    try {
      const res = await intelligenceApi.listReminders();
      setReminders(res.reminders);
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    void loadReminders();
  }, [loadReminders]);

  useEffect(() => {
    if (!reminderAppId && applications.length > 0) {
      setReminderAppId(applications[0].id);
    }
  }, [applications, reminderAppId]);

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderAppId || !reminderTitle.trim()) return;
    setAddingReminder(true);
    try {
      await intelligenceApi.createReminder({
        applicationId: reminderAppId,
        title: reminderTitle.trim(),
        dueAt: new Date(`${reminderDue}T10:00:00`).toISOString(),
      });
      setReminderTitle('');
      await loadReminders();
      onNotify?.('Application reminder saved.', 'success');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to add reminder.', 'warning');
    } finally {
      setAddingReminder(false);
    }
  };

  const handleToggleReminder = async (r: ApplicationReminder) => {
    try {
      await intelligenceApi.toggleReminder(r.id, !r.completed);
      setReminders((prev) =>
        prev.map((item) => (item.id === r.id ? { ...item, completed: !r.completed } : item))
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to update reminder.', 'warning');
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      await intelligenceApi.deleteReminder(id);
      setReminders((prev) => prev.filter((item) => item.id !== id));
      onNotify?.('Reminder deleted.', 'info');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to delete reminder.', 'warning');
    }
  };

  const pipelineChartData = useMemo(() => {
    const colors = ['#5145E5', '#F59E0B', '#06B6D4', '#0284C7', '#10B981'];
    return TIMELINE_STAGES.map((stage, i) => ({
      stage: stage.replace('Interview Scheduled', 'Interview'),
      count: applications.filter((a) => a.status === stage).length,
      color: colors[i],
    }));
  }, [applications]);

  const counts = useMemo(() => {
    const active = applications.filter((a) => a.status !== 'Withdrawn');
    return {
      total: active.length,
      inProgress: active.filter((a) =>
        ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled'].includes(a.status)
      ).length,
      interviews: active.filter((a) => a.status === 'Interview Scheduled').length,
      selected: active.filter((a) => a.status === 'Selected').length,
    };
  }, [applications]);

  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        app.opportunityTitle.toLowerCase().includes(q) ||
        app.company.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (statusFilter === 'All') return true;
      return app.status === statusFilter;
    });
  }, [applications, searchQuery, statusFilter]);

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E7E9F4] dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5145E5] flex items-center justify-center">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#172033] dark:text-white">My Applications</h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              Real-time hiring status tracking, audit timeline, and withdrawal controls
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {onOpenScheduler && (
            <button
              onClick={onOpenScheduler}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-[#172033] dark:text-slate-200 bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5] cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#06B6D4]" />
              <span>Schedule Interview</span>
            </button>
          )}
          <button
            onClick={onBrowseMore}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#5145E5] hover:bg-indigo-700 cursor-pointer"
          >
            <Briefcase className="w-4 h-4" />
            <span>Explore Opportunities</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="saas-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#64748B]">Active Applications</div>
          <div className="text-2xl font-extrabold text-[#172033] dark:text-white mt-1 tabular-nums">{counts.total}</div>
        </div>
        <div className="saas-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#64748B]">In Pipeline</div>
          <div className="text-2xl font-extrabold text-[#5145E5] mt-1 tabular-nums">{counts.inProgress}</div>
        </div>
        <div className="saas-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#64748B]">Interview Scheduled</div>
          <div className="text-2xl font-extrabold text-[#06B6D4] mt-1 tabular-nums">{counts.interviews}</div>
        </div>
        <div className="saas-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#64748B]">Selected / Offers</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1 tabular-nums">{counts.selected}</div>
        </div>
      </div>

      {/* Analytics + Persistent Application Reminders Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 saas-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#172033] dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#5145E5]" />
              <span>Application Analytics</span>
            </h2>
            <span className="text-xs text-[#64748B] tabular-nums">
              {counts.total} active tracked
            </span>
          </div>
          {counts.total === 0 ? (
            <div className="h-44 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/40 flex items-center justify-center text-xs text-[#64748B]">
              Apply to jobs or internships to visualize your live hiring funnel.
            </div>
          ) : (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChartData} margin={{ top: 6, right: 12, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" vertical={false} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E7E9F4', fontSize: 12 }} />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={38}>
                    {pipelineChartData.map((entry) => (
                      <Cell key={entry.stage} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 saas-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#172033] dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <span>Follow-Up Reminders ({reminders.filter((r) => !r.completed).length} pending)</span>
          </h2>

          {applications.length > 0 && (
            <form onSubmit={(e) => void handleCreateReminder(e)} className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={reminderAppId}
                  onChange={(e) => setReminderAppId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                >
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.company} — {a.opportunityTitle}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={reminderDue}
                  onChange={(e) => setReminderDue(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  placeholder="e.g., Send recruiter follow-up or review DSA notes"
                  className="flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                />
                <button
                  type="submit"
                  disabled={addingReminder}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#5145E5] text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </form>
          )}

          <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
            {reminders.length === 0 ? (
              <p className="text-xs text-[#64748B] py-2">
                No follow-up reminders yet.
              </p>
            ) : (
              reminders.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleReminder(r)}
                    className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        r.completed ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <div
                        className={`font-medium truncate ${
                          r.completed
                            ? 'line-through text-[#64748B]'
                            : 'text-[#172033] dark:text-white'
                        }`}
                      >
                        {r.title}
                      </div>
                      <div className="text-[10px] text-[#64748B] truncate">
                        {r.companyName ? `${r.companyName} · ` : ''}
                        Due {new Date(r.dueAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteReminder(r.id)}
                    className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded cursor-pointer"
                    title="Delete reminder"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="saas-card rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by role or company..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(
            ['All', 'Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn'] as const
          ).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#5145E5] text-white'
                  : 'bg-[#F7F8FF] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 border border-[#E7E9F4] dark:border-slate-700'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Applications List */}
      {filteredApplications.length === 0 ? (
        <div className="saas-card rounded-2xl p-12 text-center space-y-3">
          <FileCheck2 className="w-10 h-10 text-[#64748B] mx-auto" />
          <h3 className="text-base font-bold text-[#172033] dark:text-white">No matching applications</h3>
          <button
            onClick={onBrowseMore}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#5145E5] cursor-pointer"
          >
            <span>Browse Opportunities</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredApplications.map((app) => {
            const matchedOpp = opportunities.find((o) => o.id === app.opportunityId);
            const isExpanded = expandedHistoryId === app.id;
            const canWithdraw = !['Withdrawn', 'Selected', 'Rejected'].includes(app.status);

            return (
              <div key={app.id} className="saas-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#172033] dark:text-white">
                      {app.opportunityTitle}
                    </h3>
                    <div className="text-xs text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#5145E5] dark:text-indigo-400">{app.company}</span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Applied {app.appliedDate}
                      </span>
                      {matchedOpp && (
                        <>
                          <span>·</span>
                          <span>{matchedOpp.location}</span>
                          <span>·</span>
                          <span className="font-mono font-semibold text-[#172033] dark:text-slate-200">
                            {matchedOpp.compensation.amount}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 self-start sm:self-auto">
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border ${
                        STATUS_BADGE_MAP[app.status] || STATUS_BADGE_MAP.Applied
                      }`}
                    >
                      {app.status}
                    </span>

                    {canWithdraw && onWithdrawApplication && (
                      confirmWithdrawId === app.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              onWithdrawApplication(app.id);
                              setConfirmWithdrawId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Confirm Withdraw
                          </button>
                          <button
                            onClick={() => setConfirmWithdrawId(null)}
                            className="px-2 py-1 text-xs text-[#64748B] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmWithdrawId(app.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-rose-200 dark:border-rose-800 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Withdraw</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Visual 5-Step Progress Timeline */}
                {!['Rejected', 'Withdrawn'].includes(app.status) && (
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {TIMELINE_STAGES.map((stage, idx) => {
                      const currentIdx = TIMELINE_STAGES.indexOf(app.status);
                      const reached = currentIdx >= idx;
                      return (
                        <div key={stage} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              reached
                                ? idx === currentIdx
                                  ? 'bg-[#5145E5]'
                                  : 'bg-emerald-500'
                                : 'bg-[#E7E9F4] dark:bg-slate-800'
                            }`}
                          />
                          <div
                            className={`text-[10px] font-semibold truncate ${
                              reached
                                ? 'text-[#172033] dark:text-slate-200'
                                : 'text-[#64748B] dark:text-slate-500'
                            }`}
                          >
                            {stage.replace('Interview Scheduled', 'Interview')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Document & Actions Bar */}
                <div className="p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-[#64748B]">
                    <FileText className="w-4 h-4 text-[#5145E5] shrink-0" />
                    <span>Resume:</span>
                    <span className="font-mono font-semibold text-[#172033] dark:text-slate-200">
                      {app.resumeName}
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => setExpandedHistoryId(isExpanded ? null : app.id)}
                      className="text-xs font-semibold text-[#64748B] hover:text-[#172033] dark:hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>History ({app.history?.length || 1})</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {matchedOpp && onViewDetails && (
                      <button
                        onClick={() => onViewDetails(matchedOpp)}
                        className="text-xs font-semibold text-[#5145E5] dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>View Role</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {app.coverNote && (
                  <p className="text-xs text-[#64748B] dark:text-slate-400 italic">
                    Cover Note: &quot;{app.coverNote}&quot;
                  </p>
                )}

                {isExpanded && app.history && app.history.length > 0 && (
                  <div className="pt-2 pl-3 border-l-2 border-indigo-200 dark:border-indigo-800 space-y-2.5">
                    {app.history.map((h) => (
                      <div key={h.id} className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#172033] dark:text-white">{h.status}</span>
                          <span className="text-[11px] text-[#64748B]">
                            {new Date(h.changedAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[#64748B] dark:text-slate-400">{h.note}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

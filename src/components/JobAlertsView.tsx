import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  Plus,
  Trash2,
  Clock,
  Sliders,
  Loader2,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Bookmark,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import type {
  DeadlineReminderItem,
  JobAlertRule,
  NotificationItem,
  NotificationPreferences,
  Opportunity,
} from '../types';
import { intelligenceApi } from '../services/api';

interface JobAlertsViewProps {
  onSelectOpportunity: (opp: Opportunity) => void;
  onNotificationsUpdated: (notifications: NotificationItem[]) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
  opportunities: Opportunity[];
}

export const JobAlertsView: React.FC<JobAlertsViewProps> = ({
  onSelectOpportunity,
  onNotificationsUpdated,
  onNotify,
  opportunities,
}) => {
  const [alerts, setAlerts] = useState<JobAlertRule[]>([]);
  const [deadlines, setDeadlines] = useState<DeadlineReminderItem[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    jobAlertsEnabled: true,
    deadlineRemindersEnabled: true,
    statusUpdatesEnabled: true,
    interviewRemindersEnabled: true,
    digestFrequency: 'daily',
    minMatchScore: 55,
  });
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(null);

  // New alert form state
  const [name, setName] = useState('');
  const [opportunityType, setOpportunityType] = useState<'all' | 'job' | 'internship'>('all');
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [minComp, setMinComp] = useState('');
  const [frequency, setFrequency] = useState<'instant' | 'daily' | 'weekly'>('daily');

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await intelligenceApi.getAlertsOverview();
      setAlerts(res.alerts);
      setPrefs(res.preferences);
      setDeadlines(res.deadlines);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load job alerts.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await intelligenceApi.createAlert({
        name: name.trim(),
        opportunityType,
        query: query.trim() || undefined,
        location: location.trim() || undefined,
        workMode: workMode || undefined,
        minCompensation: minComp ? Number(minComp) : 0,
        skills,
        frequency,
      });
      setName('');
      setQuery('');
      setLocation('');
      setWorkMode('');
      setSkillsText('');
      setMinComp('');
      setShowCreateForm(false);
      await loadAlerts();
      onNotify('Saved search alert created.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create alert.', 'warning');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleAlert = async (alert: JobAlertRule) => {
    try {
      await intelligenceApi.updateAlert(alert.id, { active: !alert.active });
      setAlerts((prev) =>
        prev.map((a) => (a.id === alert.id ? { ...a, active: !alert.active } : a))
      );
      onNotify(`Alert "${alert.name}" ${!alert.active ? 'enabled' : 'paused'}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update alert.', 'warning');
    }
  };

  const handleDeleteAlert = async (id: string) => {
    try {
      await intelligenceApi.deleteAlert(id);
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      onNotify('Job alert deleted.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete alert.', 'warning');
    }
  };

  const handleScanNow = async () => {
    setScanning(true);
    try {
      const res = await intelligenceApi.scanAlerts();
      onNotificationsUpdated(res.notifications);
      onNotify(
        res.createdCount > 0
          ? `Found ${res.createdCount} new alert ${res.createdCount === 1 ? 'notification' : 'notifications'}.`
          : 'All alerts scanned — no new unread alerts right now.',
        res.createdCount > 0 ? 'success' : 'info'
      );
      await loadAlerts();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Scan failed.', 'warning');
    } finally {
      setScanning(false);
    }
  };

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      const res = await intelligenceApi.updateNotificationPreferences(prefs);
      setPrefs(res.preferences);
      onNotify('Notification preferences saved.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save preferences.', 'warning');
    } finally {
      setSavingPrefs(false);
    }
  };

  const openOpportunityById = (oppId: string) => {
    const found = opportunities.find((o) => o.id === oppId);
    if (found) onSelectOpportunity(found);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5145E5] dark:text-indigo-400 mb-1">
            <BellRing className="w-4 h-4" />
            Proactive Discovery
          </div>
          <h1 className="text-2xl font-bold text-[#172033] dark:text-white tracking-tight">
            Smart Job & Internship Alerts
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
            Monitor saved search criteria, track upcoming internship & job deadlines, and control notification rules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleScanNow()}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-[#06B6D4] ${scanning ? 'animate-spin' : ''}`} />
            Scan Alerts Now
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Alert Rule
          </button>
        </div>
      </div>

      {/* Create Alert Form */}
      {showCreateForm && (
        <form
          onSubmit={(e) => void handleCreateAlert(e)}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-[#5145E5]/30 dark:border-indigo-700/50 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#172033] dark:text-white">
              Create Saved Search Alert
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs font-medium text-[#64748B] hover:text-[#172033] dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Alert Name *
              </label>
              <input
                required
                type="text"
                placeholder="e.g., Remote React Internships"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Opportunity Type
              </label>
              <select
                value={opportunityType}
                onChange={(e) => setOpportunityType(e.target.value as 'all' | 'job' | 'internship')}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              >
                <option value="all">Jobs & Internships</option>
                <option value="job">Jobs Only</option>
                <option value="internship">Internships Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Keyword / Role Query
              </label>
              <input
                type="text"
                placeholder="e.g., Frontend, ML, Backend"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Location
              </label>
              <input
                type="text"
                placeholder="e.g., Bengaluru, Hyderabad"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Work Mode
              </label>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              >
                <option value="">Any Work Mode</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as 'instant' | 'daily' | 'weekly')}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              >
                <option value="instant">Instant</option>
                <option value="daily">Daily Digest</option>
                <option value="weekly">Weekly Summary</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Skills (comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g., React, TypeScript, Node.js, Python"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Min Compensation (INR)
              </label>
              <input
                type="number"
                min={0}
                placeholder="e.g., 25000 or 800000"
                value={minComp}
                onChange={(e) => setMinComp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white disabled:opacity-60"
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Alert Rule
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-16 flex flex-col items-center justify-center text-[#64748B]">
          <Loader2 className="w-7 h-7 animate-spin text-[#5145E5] mb-3" />
          <p className="text-sm">Loading saved alerts and deadline tracker...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Saved Search Alerts */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#5145E5]" />
                  Saved Search Alerts ({alerts.length})
                </h2>
              </div>

              {alerts.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/50 text-center">
                  <Bell className="w-8 h-8 text-[#64748B] mx-auto mb-2 opacity-60" />
                  <p className="text-sm font-semibold text-[#172033] dark:text-white">
                    No job alerts configured yet
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                    Create a rule to automatically track matching roles and internships.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {alerts.map((alert) => {
                    const isExpanded = expandedAlertId === alert.id;
                    const criteriaParts = [
                      alert.opportunityType === 'all'
                        ? 'All Types'
                        : alert.opportunityType === 'internship'
                        ? 'Internships'
                        : 'Jobs',
                      alert.query ? `"${alert.query}"` : '',
                      alert.location || '',
                      alert.workMode || '',
                      alert.minCompensation > 0
                        ? `≥ ₹${alert.minCompensation.toLocaleString('en-IN')}`
                        : '',
                    ].filter(Boolean);

                    return (
                      <div
                        key={alert.id}
                        className={`rounded-xl border transition-colors ${
                          alert.active
                            ? 'border-[#E7E9F4] dark:border-slate-700 bg-[#F7F8FF]/60 dark:bg-slate-800/40'
                            : 'border-dashed border-slate-300 dark:border-slate-700 opacity-65'
                        }`}
                      >
                        <div className="p-4 flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                                {alert.name}
                              </h3>
                              <span className="text-xs font-semibold tabular-nums px-2 py-0.5 rounded-md bg-[#5145E5]/10 text-[#5145E5] dark:text-indigo-400">
                                {alert.matchingCount} matching
                              </span>
                              <span className="text-[11px] capitalize text-[#64748B] dark:text-slate-400">
                                • {alert.frequency}
                              </span>
                            </div>
                            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                              {criteriaParts.join(' · ')}
                            </p>
                            {alert.skills.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {alert.skills.map((s) => (
                                  <span
                                    key={s}
                                    className="text-[11px] px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-300"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleToggleAlert(alert)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                                alert.active
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {alert.active ? 'Active' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAlertId(isExpanded ? null : alert.id)
                              }
                              className="p-1.5 rounded-lg text-[#64748B] hover:bg-white dark:hover:bg-slate-800"
                              title="Preview matching roles"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteAlert(alert.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Delete alert"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-4 pb-4 pt-2 border-t border-[#E7E9F4] dark:border-slate-700/70 space-y-2">
                            {!alert.matchingOpportunities ||
                            alert.matchingOpportunities.length === 0 ? (
                              <p className="text-xs text-[#64748B] dark:text-slate-400 py-1">
                                No active opportunities currently match all criteria.
                              </p>
                            ) : (
                              alert.matchingOpportunities.slice(0, 5).map((opp) => (
                                <button
                                  key={opp.id}
                                  type="button"
                                  onClick={() => onSelectOpportunity(opp)}
                                  className="w-full text-left p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 hover:border-[#5145E5]/50 flex items-center justify-between gap-2 transition-colors"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-[#172033] dark:text-white truncate">
                                      {opp.title}
                                    </div>
                                    <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                                      {opp.company} · {opp.location} · {opp.compensation.amount}
                                    </div>
                                  </div>
                                  <ExternalLink className="w-3.5 h-3.5 text-[#5145E5] shrink-0" />
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Upcoming Deadlines */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
              <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-amber-500" />
                Upcoming Application Deadlines ({deadlines.length})
              </h2>
              {deadlines.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  No active roles are expiring in the immediate window.
                </p>
              ) : (
                <div className="divide-y divide-[#E7E9F4] dark:divide-slate-800">
                  {deadlines.slice(0, 8).map((item) => (
                    <div
                      key={item.opportunityId}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => openOpportunityById(item.opportunityId)}
                          className="text-sm font-semibold text-[#172033] dark:text-white hover:text-[#5145E5] text-left truncate block"
                        >
                          {item.title}
                        </button>
                        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400 mt-0.5 flex-wrap">
                          <span>{item.company}</span>
                          <span>•</span>
                          <span className="capitalize">{item.type}</span>
                          <span>•</span>
                          <span className="tabular-nums">{item.matchScore}% match</span>
                          {item.isSaved && (
                            <span className="inline-flex items-center gap-0.5 text-[#5145E5] dark:text-indigo-400">
                              <Bookmark className="w-3 h-3" /> Saved
                            </span>
                          )}
                          {item.hasApplied && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" /> Applied
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-bold tabular-nums px-2.5 py-1 rounded-lg ${
                          item.daysLeft <= 3
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : item.daysLeft <= 10
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-[#F7F8FF] text-[#64748B] dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {item.daysLeft <= 0 ? 'Closes today' : `${item.daysLeft}d left`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Notification Preferences */}
          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm space-y-5">
              <div>
                <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#7C3AED]" />
                  Notification Preferences
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                  Control which updates trigger in-app alerts and your minimum AI match score threshold.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    key: 'jobAlertsEnabled',
                    label: 'Saved Search & Job Alerts',
                    desc: 'Notify when new listings match your active rules.',
                  },
                  {
                    key: 'deadlineRemindersEnabled',
                    label: 'Deadline Reminders',
                    desc: 'Highlight internships & jobs closing soon.',
                  },
                  {
                    key: 'statusUpdatesEnabled',
                    label: 'Application Status Updates',
                    desc: 'Alert when a recruiter reviews or shortlists you.',
                  },
                  {
                    key: 'interviewRemindersEnabled',
                    label: 'Interview Reminders',
                    desc: 'Notify for scheduled interview rounds and slots.',
                  },
                ].map((toggle) => {
                  const checked = prefs[toggle.key as keyof NotificationPreferences] as boolean;
                  return (
                    <label
                      key={toggle.key}
                      className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/60 border border-[#E7E9F4] dark:border-slate-700/70 cursor-pointer"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#172033] dark:text-white">
                          {toggle.label}
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                          {toggle.desc}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setPrefs((prev) => ({
                            ...prev,
                            [toggle.key]: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-[#5145E5] focus:ring-[#5145E5]"
                      />
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1.5">
                  Digest Frequency
                </label>
                <select
                  value={prefs.digestFrequency}
                  onChange={(e) =>
                    setPrefs((prev) => ({
                      ...prev,
                      digestFrequency: e.target.value as 'instant' | 'daily' | 'weekly',
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                >
                  <option value="instant">Instant</option>
                  <option value="daily">Daily Digest</option>
                  <option value="weekly">Weekly Summary</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1.5">
                  <span>Minimum AI Match Threshold</span>
                  <span className="tabular-nums text-[#5145E5] dark:text-indigo-400">
                    {prefs.minMatchScore}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={95}
                  step={5}
                  value={prefs.minMatchScore}
                  onChange={(e) =>
                    setPrefs((prev) => ({
                      ...prev,
                      minMatchScore: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#5145E5]"
                />
                <div className="flex justify-between text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                  <span>20% (Broad)</span>
                  <span>60% (Balanced)</span>
                  <span>95% (Strict)</span>
                </div>
              </div>

              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => void handleSavePrefs()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white shadow-sm transition-colors disabled:opacity-60"
              >
                {savingPrefs && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

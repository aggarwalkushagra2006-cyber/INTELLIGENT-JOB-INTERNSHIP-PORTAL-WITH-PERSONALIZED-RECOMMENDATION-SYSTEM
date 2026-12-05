import React, { useCallback, useEffect, useState } from 'react';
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
  Building2,
  BadgeCheck,
  Briefcase,
  Users,
  Calendar,
  Plus,
  Loader2,
  AlertTriangle,
  Trash2,
  RefreshCw,
  Eye,
  X,
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import type {
  ApplicationStatus,
  CandidateProfile,
  Company,
  Opportunity,
  RecruiterApplicant,
  RecruiterDashboardMetrics,
} from '../types';
import { recruiterApi, type RecruiterInterviewRow } from '../services/api';

interface RecruiterDashboardViewProps {
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning') => void;
  onOpportunitiesChanged?: () => void;
}

type RecruiterTab = 'overview' | 'listings' | 'applicants' | 'company';

const APPLICATION_STATUSES: ApplicationStatus[] = [
  'Applied',
  'Under Review',
  'Shortlisted',
  'Interview Scheduled',
  'Selected',
  'Rejected',
];

const PIPELINE_COLORS = ['#5145E5', '#06B6D4', '#7C3AED', '#F59E0B', '#10B981', '#EF4444'];

export const RecruiterDashboardView: React.FC<RecruiterDashboardViewProps> = ({
  onNotify,
  onOpportunitiesChanged,
}) => {
  const [activeTab, setActiveTab] = useState<RecruiterTab>('overview');
  const [company, setCompany] = useState<Company | null>(null);
  const [metrics, setMetrics] = useState<RecruiterDashboardMetrics | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [applicants, setApplicants] = useState<RecruiterApplicant[]>([]);
  const [interviews, setInterviews] = useState<RecruiterInterviewRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Listing composer
  const [showComposer, setShowComposer] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [dupMatches, setDupMatches] = useState<
    { id: string; title: string; status: string; location: string }[]
  >([]);
  const [postForm, setPostForm] = useState({
    type: 'job' as 'job' | 'internship',
    title: '',
    category: 'Software Engineering',
    workMode: 'Hybrid',
    location: '',
    experienceLevel: 'Fresher / Entry',
    duration: '6 Months',
    compensationDisplay: '',
    numericMin: 600000,
    numericMax: 1000000,
    requiredSkills: '',
    description: '',
    openings: 2,
    validDays: 30,
  });

  // Candidate profile viewer
  const [viewingProfile, setViewingProfile] = useState<CandidateProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Schedule interview modal
  const [scheduleTarget, setScheduleTarget] = useState<RecruiterApplicant | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    roundName: 'Technical Round 1',
    roundType: 'Technical',
    selectedDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    selectedTime: '11:00 AM',
    meetingPlatform: 'Google Meet',
    meetingLink: '',
    interviewerName: '',
    interviewerRole: '',
    notes: '',
    durationMinutes: 45,
  });

  // Company profile edit
  const [companyForm, setCompanyForm] = useState({
    name: '',
    industry: '',
    headquarters: '',
    website: '',
    description: '',
    hrName: '',
    hrRole: '',
    hrEmail: '',
  });
  const [savingCompany, setSavingCompany] = useState(false);

  // Applicant filter
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await recruiterApi.getOverview();
      setCompany(res.company);
      setMetrics(res.metrics);
      setOpportunities(res.opportunities);
      setApplicants(res.applicants);
      setInterviews(res.interviews);
      if (res.company) {
        setCompanyForm({
          name: res.company.name || '',
          industry: res.company.industry || '',
          headquarters: res.company.headquarters || '',
          website: res.company.website || '',
          description: res.company.description || '',
          hrName: res.company.hrName || '',
          hrRole: res.company.hrRole || '',
          hrEmail: res.company.hrEmail || '',
        });
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load recruiter workspace.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleCheckDuplicate = async (title: string, type: 'job' | 'internship') => {
    if (title.trim().length < 4) {
      setDupMatches([]);
      return;
    }
    try {
      const res = await recruiterApi.checkDuplicate(title.trim(), type);
      setDupMatches(res.duplicates || []);
    } catch {
      // non-blocking check
    }
  };

  const handleCreateOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postForm.title.trim() || !postForm.description.trim()) return;
    setSavingPost(true);
    try {
      const skills = postForm.requiredSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const compText =
        postForm.compensationDisplay.trim() ||
        (postForm.type === 'internship'
          ? `₹${Number(postForm.numericMin).toLocaleString('en-IN')} - ₹${Number(postForm.numericMax).toLocaleString('en-IN')}/month`
          : `₹${(Number(postForm.numericMin) / 100000).toFixed(1)} - ₹${(Number(postForm.numericMax) / 100000).toFixed(1)} LPA`);

      const res = await recruiterApi.createOpportunity({
        type: postForm.type,
        title: postForm.title.trim(),
        category: postForm.category,
        workMode: postForm.workMode,
        location: postForm.location.trim() || company?.headquarters || 'Bengaluru',
        experienceLevel: postForm.experienceLevel,
        duration: postForm.type === 'internship' ? postForm.duration : undefined,
        compensationDisplay: compText,
        numericMin: Number(postForm.numericMin) || 0,
        numericMax: Number(postForm.numericMax) || Number(postForm.numericMin) || 0,
        requiredSkills: skills,
        description: postForm.description.trim(),
        openings: Number(postForm.openings) || 1,
        validDays: Number(postForm.validDays) || 30,
      });
      setOpportunities(res.opportunities);
      setMetrics(res.metrics);
      setShowComposer(false);
      setDupMatches([]);
      setPostForm({
        ...postForm,
        title: '',
        compensationDisplay: '',
        requiredSkills: '',
        description: '',
      });
      onOpportunitiesChanged?.();
      if (res.duplicateWarning?.length > 0) {
        onNotify(
          `Posted listing. Note: similar role(s) exist (${res.duplicateWarning.join(', ')}).`,
          'info'
        );
      } else {
        onNotify('New opportunity published successfully.', 'success');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to post opportunity.', 'warning');
    } finally {
      setSavingPost(false);
    }
  };

  const handleToggleOppStatus = async (opp: Opportunity) => {
    const nextStatus = opp.status === 'active' ? 'closed' : 'active';
    try {
      const res = await recruiterApi.updateOpportunity(opp.id, { status: nextStatus });
      setOpportunities(res.opportunities);
      setMetrics(res.metrics);
      onOpportunitiesChanged?.();
      onNotify(`Listing "${opp.title}" marked ${nextStatus}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update listing.', 'warning');
    }
  };

  const handleRenewOpp = async (opp: Opportunity) => {
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    try {
      const res = await recruiterApi.updateOpportunity(opp.id, {
        status: 'active',
        expiresAt,
      });
      setOpportunities(res.opportunities);
      setMetrics(res.metrics);
      onOpportunitiesChanged?.();
      onNotify(`Renewed "${opp.title}" for 30 days.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not renew listing.', 'warning');
    }
  };

  const handleDeleteOpp = async (opp: Opportunity) => {
    try {
      const res = await recruiterApi.deleteOpportunity(opp.id);
      setOpportunities(res.opportunities);
      setMetrics(res.metrics);
      onOpportunitiesChanged?.();
      onNotify(`Deleted listing "${opp.title}".`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete listing.', 'warning');
    }
  };

  const handleUpdateApplicantStatus = async (appId: string, status: ApplicationStatus) => {
    try {
      const res = await recruiterApi.updateApplicationStatus(appId, status);
      setApplicants(res.applicants);
      setMetrics(res.metrics);
      onNotify(`Applicant status updated to ${status}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status.', 'warning');
    }
  };

  const handleInspectCandidate = async (userId?: string) => {
    if (!userId) return;
    setLoadingProfile(true);
    try {
      const res = await recruiterApi.getCandidateProfile(userId);
      setViewingProfile(res.profile);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to view candidate profile.', 'warning');
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleTarget) return;
    setScheduling(true);
    try {
      const targetTs = new Date(`${scheduleForm.selectedDate}T11:00:00`).getTime();
      const res = await recruiterApi.scheduleInterview(scheduleTarget.id, {
        ...scheduleForm,
        targetTimestamp: Number.isNaN(targetTs) ? Date.now() + 3 * 86400000 : targetTs,
      });
      setApplicants(res.applicants);
      setMetrics(res.metrics);
      setScheduleTarget(null);
      await loadOverview();
      onNotify(`Interview scheduled for ${scheduleTarget.candidateName || 'candidate'}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not schedule interview.', 'warning');
    } finally {
      setScheduling(false);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    try {
      const res = await recruiterApi.updateCompany(companyForm);
      setCompany(res.company);
      onNotify('Company profile updated.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save company profile.', 'warning');
    } finally {
      setSavingCompany(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-16 flex flex-col items-center justify-center text-[#64748B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#5145E5] mb-3" />
        <p className="text-sm font-medium">Loading Recruiter & Company Portal...</p>
      </div>
    );
  }

  const filteredApplicants =
    statusFilter === 'ALL'
      ? applicants
      : applicants.filter((a) => a.status === statusFilter);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0 shadow-sm"
              style={{ backgroundColor: company?.brandColor || '#5145E5' }}
            >
              {company?.logoText || 'CO'}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-[#172033] dark:text-white tracking-tight">
                  {company?.name || 'Recruiter Portal'}
                </h1>
                {company?.verified ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    Verified Company
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    Pending Admin Verification
                  </span>
                )}
              </div>
              <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
                {company?.industry || 'Hiring Workspace'} · {company?.headquarters || 'India'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200 hover:bg-[#F7F8FF] dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('listings');
                setShowComposer(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Post Job / Internship
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="mt-5 pt-4 border-t border-[#E7E9F4] dark:border-slate-800 flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview', icon: Briefcase },
            { id: 'listings', label: `Listings (${opportunities.length})`, icon: Plus },
            { id: 'applicants', label: `Applicants (${applicants.length})`, icon: Users },
            { id: 'company', label: 'Company Profile', icon: Building2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as RecruiterTab)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#5145E5] text-white shadow-sm'
                    : 'bg-[#F7F8FF] dark:bg-slate-800 text-[#64748B] dark:text-slate-300 hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Active Jobs', value: metrics.activeJobs, accent: 'text-[#5145E5]' },
              { label: 'Active Internships', value: metrics.activeInternships, accent: 'text-[#06B6D4]' },
              { label: 'Total Applicants', value: metrics.totalApplicants, accent: 'text-[#172033] dark:text-white' },
              { label: 'Interviews Scheduled', value: metrics.interviewsScheduled, accent: 'text-emerald-600 dark:text-emerald-400' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-5 shadow-sm"
              >
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                  {kpi.label}
                </div>
                <div className={`text-3xl font-bold tabular-nums mt-1 ${kpi.accent}`}>
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
              <h2 className="text-base font-bold text-[#172033] dark:text-white mb-4">
                Hiring Pipeline by Stage
              </h2>
              {metrics.pipelineByStatus.every((p) => p.count === 0) ? (
                <div className="h-56 flex items-center justify-center rounded-xl bg-[#F7F8FF] dark:bg-slate-800/40 text-sm text-[#64748B]">
                  No applications received yet. Publish a role to start building your pipeline.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={metrics.pipelineByStatus}
                      margin={{ top: 8, right: 16, left: -16, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" opacity={0.6} />
                      <XAxis
                        dataKey="status"
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        angle={-15}
                        textAnchor="end"
                        interval={0}
                        height={44}
                      />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        contentStyle={{ borderRadius: '12px', border: '1px solid #E7E9F4', fontSize: '12px' }}
                      />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={42}>
                        {metrics.pipelineByStatus.map((entry, idx) => (
                          <Cell
                            key={entry.status}
                            fill={PIPELINE_COLORS[idx % PIPELINE_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
              <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2 mb-4">
                <Calendar className="w-4 h-4 text-[#5145E5]" />
                Scheduled Interviews ({interviews.length})
              </h2>
              {interviews.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  No interviews scheduled yet. Schedule one directly from the Applicants tab.
                </p>
              ) : (
                <div className="space-y-3">
                  {interviews.slice(0, 6).map((iv) => (
                    <div
                      key={iv.id}
                      className="p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/60 border border-[#E7E9F4] dark:border-slate-700"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#172033] dark:text-white">
                          {iv.candidate_name}
                        </span>
                        <span className="text-[11px] font-semibold text-[#5145E5] dark:text-indigo-400">
                          {iv.round_type}
                        </span>
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate">
                        {iv.opportunity_title} · {iv.round_name}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-500 mt-1 flex items-center gap-2">
                        <Clock className="w-3 h-3" />
                        {iv.selected_date || 'Pending'} {iv.selected_time || ''} · {iv.meeting_platform}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LISTINGS TAB */}
      {activeTab === 'listings' && (
        <div className="space-y-6">
          {showComposer && (
            <form
              onSubmit={(e) => void handleCreateOpportunity(e)}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-[#5145E5]/30 p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#172033] dark:text-white">
                  Publish New Opportunity
                </h2>
                <button
                  type="button"
                  onClick={() => setShowComposer(false)}
                  className="text-xs text-[#64748B] hover:text-[#172033] dark:hover:text-white"
                >
                  Close
                </button>
              </div>

              {dupMatches.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Potential duplicate detected:</span>{' '}
                    {dupMatches.map((d) => `${d.title} (${d.location}, ${d.status})`).join('; ')}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Type *
                  </label>
                  <select
                    value={postForm.type}
                    onChange={(e) => {
                      const nextType = e.target.value as 'job' | 'internship';
                      setPostForm((p) => ({
                        ...p,
                        type: nextType,
                        numericMin: nextType === 'internship' ? 25000 : 800000,
                        numericMax: nextType === 'internship' ? 40000 : 1200000,
                      }));
                      void handleCheckDuplicate(postForm.title, nextType);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  >
                    <option value="job">Full-Time Job</option>
                    <option value="internship">Internship</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Role Title *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="e.g., Frontend Engineer (React / TypeScript)"
                    value={postForm.title}
                    onChange={(e) => setPostForm((p) => ({ ...p, title: e.target.value }))}
                    onBlur={() => void handleCheckDuplicate(postForm.title, postForm.type)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Category
                  </label>
                  <select
                    value={postForm.category}
                    onChange={(e) => setPostForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  >
                    {[
                      'Software Engineering',
                      'Frontend & UI',
                      'Backend & Cloud',
                      'AI & Data Science',
                      'Product & Design',
                      'Cybersecurity',
                      'DevOps & SRE',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Work Mode
                  </label>
                  <select
                    value={postForm.workMode}
                    onChange={(e) => setPostForm((p) => ({ ...p, workMode: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  >
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="On-site">On-site</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Location *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder={company?.headquarters || 'Bengaluru'}
                    value={postForm.location}
                    onChange={(e) => setPostForm((p) => ({ ...p, location: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Min Compensation (INR {postForm.type === 'internship' ? '/mo' : '/yr'})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={postForm.numericMin}
                    onChange={(e) => setPostForm((p) => ({ ...p, numericMin: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Max Compensation (INR {postForm.type === 'internship' ? '/mo' : '/yr'})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={postForm.numericMax}
                    onChange={(e) => setPostForm((p) => ({ ...p, numericMax: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Openings / Valid Days
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={postForm.openings}
                      onChange={(e) => setPostForm((p) => ({ ...p, openings: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                      title="Number of openings"
                    />
                    <input
                      type="number"
                      min={7}
                      max={180}
                      value={postForm.validDays}
                      onChange={(e) => setPostForm((p) => ({ ...p, validDays: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                      title="Active days until expiry"
                    />
                  </div>
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Required Skills (comma-separated) *
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="React, TypeScript, Node.js, SQL, REST APIs"
                    value={postForm.requiredSkills}
                    onChange={(e) => setPostForm((p) => ({ ...p, requiredSkills: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                    Role Description *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Describe the team, responsibilities, and ideal candidate background..."
                    value={postForm.description}
                    onChange={(e) => setPostForm((p) => ({ ...p, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowComposer(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#E7E9F4] dark:border-slate-700 text-[#64748B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white disabled:opacity-60"
                >
                  {savingPost && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Publish Opportunity
                </button>
              </div>
            </form>
          )}

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                Company Opportunities ({opportunities.length})
              </h2>
              {!showComposer && (
                <button
                  type="button"
                  onClick={() => setShowComposer(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#5145E5]/10 text-[#5145E5] dark:text-indigo-400 hover:bg-[#5145E5] hover:text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Listing
                </button>
              )}
            </div>

            {opportunities.length === 0 ? (
              <div className="p-10 text-center rounded-xl bg-[#F7F8FF] dark:bg-slate-800/40 text-sm text-[#64748B]">
                No job or internship listings published under {company?.name} yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E9F4] dark:divide-slate-800">
                {opportunities.map((opp) => (
                  <div
                    key={opp.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#172033] dark:text-white">
                          {opp.title}
                        </span>
                        <span
                          className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                            opp.status === 'active'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {opp.status || 'active'}
                        </span>
                        <span className="text-[11px] capitalize text-[#5145E5] dark:text-indigo-400 font-medium">
                          {opp.type}
                        </span>
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                        {opp.location} · {opp.workMode} · {opp.compensation.amount} ·{' '}
                        <span className="tabular-nums">{opp.applicantsCount} applicants</span>
                        {opp.expiresAt && (
                          <> · Expires {new Date(opp.expiresAt).toLocaleDateString('en-IN')}</>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleRenewOpp(opp)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200 hover:bg-[#F7F8FF] dark:hover:bg-slate-800"
                      >
                        +30d Renew
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleOppStatus(opp)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[#E7E9F4] dark:border-slate-700 text-[#64748B] hover:text-[#172033] dark:hover:text-white"
                      >
                        {opp.status === 'active' ? 'Close' : 'Reopen'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteOpp(opp)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Delete listing"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* APPLICANTS TAB */}
      {activeTab === 'applicants' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#172033] dark:text-white">
              Candidate Applications ({filteredApplicants.length})
            </h2>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            >
              <option value="ALL">All Statuses</option>
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {filteredApplicants.length === 0 ? (
            <div className="p-10 text-center rounded-xl bg-[#F7F8FF] dark:bg-slate-800/40 text-sm text-[#64748B]">
              No applicants match this status filter yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E7E9F4] dark:divide-slate-800">
              {filteredApplicants.map((app) => (
                <div
                  key={app.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-sm font-bold text-[#172033] dark:text-white">
                        {app.candidateName || 'Candidate'}
                      </span>
                      <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-md bg-[#5145E5]/10 text-[#5145E5] dark:text-indigo-400">
                        {app.matchScore}% AI match
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-slate-400">
                        Applied {app.appliedDate}
                      </span>
                    </div>
                    <div className="text-xs text-[#172033] dark:text-slate-300 font-medium mt-0.5">
                      For: {app.opportunityTitle}
                    </div>
                    {app.candidateHeadline && (
                      <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                        {app.candidateHeadline}
                      </div>
                    )}
                    {app.candidateSkills.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {app.candidateSkills.slice(0, 8).map((s) => (
                          <span
                            key={s}
                            className="text-[11px] px-2 py-0.5 rounded bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#64748B] dark:text-slate-300"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleInspectCandidate(app.userId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200 hover:bg-[#F7F8FF] dark:hover:bg-slate-800"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => setScheduleTarget(app)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#06B6D4]/10 text-[#0891B2] dark:text-cyan-300 hover:bg-[#06B6D4] hover:text-white transition-colors"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Schedule
                    </button>
                    <select
                      value={app.status}
                      onChange={(e) =>
                        void handleUpdateApplicantStatus(
                          app.id,
                          e.target.value as ApplicationStatus
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                    >
                      {APPLICATION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* COMPANY PROFILE TAB */}
      {activeTab === 'company' && (
        <form
          onSubmit={(e) => void handleSaveCompany(e)}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                Company Profile & HR Contact
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Verification badges are granted exclusively by portal administrators after review.
              </p>
            </div>
            {company?.verified ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Verified Organization
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <Clock className="w-4 h-4" /> Verification Pending
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Company Name
              </label>
              <input
                required
                type="text"
                value={companyForm.name}
                onChange={(e) => setCompanyForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                Industry
              </label>
              <input
                type="text"
                value={companyForm.industry}
                onChange={(e) => setCompanyForm((f) => ({ ...f, industry: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Headquarters
              </label>
              <input
                type="text"
                value={companyForm.headquarters}
                onChange={(e) => setCompanyForm((f) => ({ ...f, headquarters: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" /> Website (https://)
              </label>
              <input
                type="url"
                placeholder="https://company.com"
                value={companyForm.website}
                onChange={(e) => setCompanyForm((f) => ({ ...f, website: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                About Company
              </label>
              <textarea
                rows={3}
                value={companyForm.description}
                onChange={(e) => setCompanyForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1">
                HR Contact Name
              </label>
              <input
                type="text"
                value={companyForm.hrName}
                onChange={(e) => setCompanyForm((f) => ({ ...f, hrName: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172033] dark:text-slate-200 mb-1 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> HR Contact Email
              </label>
              <input
                type="email"
                value={companyForm.hrEmail}
                onChange={(e) => setCompanyForm((f) => ({ ...f, hrEmail: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCompany}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white disabled:opacity-60"
            >
              {savingCompany && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Company Profile
            </button>
          </div>
        </form>
      )}

      {/* Candidate Profile Inspection Modal */}
      {(loadingProfile || viewingProfile) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#E7E9F4] dark:border-slate-800">
              <h3 className="text-lg font-bold text-[#172033] dark:text-white">
                Candidate Profile
              </h3>
              <button
                type="button"
                onClick={() => setViewingProfile(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {loadingProfile || !viewingProfile ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-[#5145E5]" />
              </div>
            ) : (
              <div className="pt-4 space-y-4">
                <div>
                  <h4 className="text-xl font-bold text-[#172033] dark:text-white">
                    {viewingProfile.name}
                  </h4>
                  <p className="text-sm text-[#64748B] dark:text-slate-400">
                    {viewingProfile.headline || viewingProfile.currentRole}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                    {viewingProfile.email} · {viewingProfile.location || viewingProfile.preferredLocation} ·{' '}
                    {viewingProfile.experienceYears} yrs exp
                  </p>
                </div>
                {viewingProfile.education && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                      Education
                    </div>
                    <p className="text-sm text-[#172033] dark:text-slate-200">
                      {viewingProfile.education}
                    </p>
                  </div>
                )}
                {viewingProfile.professionalSummary && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                      Summary
                    </div>
                    <p className="text-sm text-[#172033] dark:text-slate-200">
                      {viewingProfile.professionalSummary}
                    </p>
                  </div>
                )}
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                    Skills ({viewingProfile.skills.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingProfile.skills.map((s) => (
                      <span
                        key={s}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                {viewingProfile.projects && viewingProfile.projects.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                      Projects
                    </div>
                    <div className="space-y-2">
                      {viewingProfile.projects.map((p, i) => (
                        <div
                          key={`${p.title}-${i}`}
                          className="p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/60 border border-[#E7E9F4] dark:border-slate-700"
                        >
                          <div className="text-sm font-semibold text-[#172033] dark:text-white">
                            {p.title}{' '}
                            <span className="text-xs font-normal text-[#5145E5]">
                              ({p.techStack})
                            </span>
                          </div>
                          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                            {p.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Schedule Interview Modal */}
      {scheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleScheduleInterview(e)}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E9F4] dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-[#172033] dark:text-white">
                  Schedule Interview
                </h3>
                <p className="text-xs text-[#64748B]">
                  {scheduleTarget.candidateName} · {scheduleTarget.opportunityTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleTarget(null)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#172033] dark:text-slate-200">
                  Round Name
                </label>
                <input
                  required
                  type="text"
                  value={scheduleForm.roundName}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, roundName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#172033] dark:text-slate-200">
                  Round Type
                </label>
                <select
                  value={scheduleForm.roundType}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, roundType: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                >
                  <option value="Technical">Technical</option>
                  <option value="System Design">System Design</option>
                  <option value="HR / Culture">HR / Culture</option>
                  <option value="Hiring Manager">Hiring Manager</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#172033] dark:text-slate-200">
                  Date
                </label>
                <input
                  required
                  type="date"
                  value={scheduleForm.selectedDate}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, selectedDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#172033] dark:text-slate-200">
                  Time
                </label>
                <input
                  required
                  type="text"
                  placeholder="11:00 AM"
                  value={scheduleForm.selectedTime}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, selectedTime: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#172033] dark:text-slate-200">
                  Platform
                </label>
                <select
                  value={scheduleForm.meetingPlatform}
                  onChange={(e) =>
                    setScheduleForm((f) => ({ ...f, meetingPlatform: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                >
                  <option value="Google Meet">Google Meet</option>
                  <option value="Zoom">Zoom</option>
                  <option value="CareerOrbit Live Room">CareerOrbit Live Room</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#172033] dark:text-slate-200">
                  Meeting Link (optional)
                </label>
                <input
                  type="url"
                  placeholder="https://meet.google.com/..."
                  value={scheduleForm.meetingLink}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, meetingLink: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1 text-[#172033] dark:text-slate-200">
                  Notes for Candidate
                </label>
                <textarea
                  rows={2}
                  value={scheduleForm.notes}
                  onChange={(e) => setScheduleForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Agenda, coding environment, or portfolio discussion topics..."
                  className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#E7E9F4] dark:border-slate-700 text-[#64748B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={scheduling}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold bg-[#5145E5] hover:bg-[#4338CA] text-white disabled:opacity-60"
              >
                {scheduling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirm & Notify Candidate
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Briefcase,
  Building2,
  FileCheck2,
  Flag,
  Plus,
  Trash2,
  CheckCircle2,
  RefreshCw,
  BadgeCheck,
  Clock,
  Copy,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { adminApi, type AdminUserSummary } from '../services/api';
import type {
  AdminDashboardMetrics,
  Application,
  ApplicationStatus,
  Company,
  DuplicateOpportunityPair,
  Opportunity,
  OpportunityReport,
} from '../types';

export const AdminDashboardView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'opportunities' | 'companies' | 'applications' | 'users' | 'reports' | 'duplicates'
  >('overview');

  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [reports, setReports] = useState<OpportunityReport[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateOpportunityPair[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Opportunity Form
  const [showNewOpp, setShowNewOpp] = useState(false);
  const [oppForm, setOppForm] = useState({
    type: 'job' as 'job' | 'internship',
    title: '',
    companyId: '',
    category: 'Full Stack Engineering',
    workMode: 'Hybrid',
    location: 'Bengaluru, Karnataka',
    experienceLevel: '1-3 Years',
    duration: '6 Months',
    compensationDisplay: '₹14,00,000 - ₹18,00,000 / year',
    numericMin: 1400000,
    numericMax: 1800000,
    skillsCsv: 'React, TypeScript, Node.js, SQL',
    description: '',
    openings: 2,
  });

  // Create Company Form
  const [showNewCompany, setShowNewCompany] = useState(false);
  const [companyForm, setCompanyForm] = useState({
    name: '',
    industry: 'Technology & AI',
    headquarters: 'Bengaluru, Karnataka',
    hrName: '',
    hrEmail: '',
    brandColor: '#5145E5',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, appRes, usrRes] = await Promise.all([
        adminApi.getOverview(),
        adminApi.getApplications(),
        adminApi.getUsers(),
      ]);
      setMetrics(ov.metrics);
      setOpportunities(ov.opportunities);
      setCompanies(ov.companies);
      setReports(ov.reports);
      setDuplicates(ov.duplicates || []);
      setApplications(appRes.applications);
      setUsers(usrRes.users);
      if (!oppForm.companyId && ov.companies[0]) {
        setOppForm((p) => ({ ...p, companyId: ov.companies[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }, [oppForm.companyId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleCreateOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminApi.createOpportunity({
      type: oppForm.type,
      title: oppForm.title,
      companyId: oppForm.companyId,
      category: oppForm.category,
      workMode: oppForm.workMode,
      location: oppForm.location,
      experienceLevel: oppForm.experienceLevel,
      duration: oppForm.type === 'internship' ? oppForm.duration : undefined,
      compensationDisplay: oppForm.compensationDisplay,
      numericMin: Number(oppForm.numericMin),
      numericMax: Number(oppForm.numericMax),
      requiredSkills: oppForm.skillsCsv.split(',').map((s) => s.trim()).filter(Boolean),
      description: oppForm.description,
      keyResponsibilities: ['Collaborate with engineering squads on core product delivery.'],
      openings: Number(oppForm.openings),
    });
    setOpportunities(res.opportunities);
    setMetrics(res.metrics);
    setShowNewOpp(false);
    setOppForm((p) => ({ ...p, title: '', description: '' }));
    notify('Opportunity published to SQLite database.');
  };

  const handleToggleOppStatus = async (opp: Opportunity) => {
    const nextStatus = opp.status === 'active' ? 'closed' : 'active';
    const res = await adminApi.updateOpportunity(opp.id, { status: nextStatus });
    setOpportunities(res.opportunities);
    setMetrics(res.metrics);
    notify(`Updated "${opp.title}" status to ${nextStatus}.`);
  };

  const handleDeleteOpp = async (id: string) => {
    const res = await adminApi.deleteOpportunity(id);
    setOpportunities(res.opportunities);
    setMetrics(res.metrics);
    notify('Opportunity removed.');
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminApi.createCompany(companyForm);
    setCompanies(res.companies);
    setShowNewCompany(false);
    setCompanyForm({
      name: '',
      industry: 'Technology & AI',
      headquarters: 'Bengaluru, Karnataka',
      hrName: '',
      hrEmail: '',
      brandColor: '#5145E5',
    });
    notify('Company added.');
  };

  const handleUpdateAppStatus = async (appId: string, status: ApplicationStatus) => {
    const res = await adminApi.updateApplicationStatus(appId, status);
    setApplications((prev) => prev.map((a) => (a.id === appId ? { ...a, status: res.status } : a)));
    setMetrics(res.metrics);
    notify(`Application moved to ${status}.`);
  };

  const handleToggleUser = async (userId: string) => {
    const res = await adminApi.toggleUserActive(userId);
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isActive: res.isActive } : u)));
    notify('Candidate status updated.');
  };

  const handleReportAction = async (id: string, status: OpportunityReport['status'], closeOpportunity: boolean) => {
    const res = await adminApi.resolveReport(id, status, closeOpportunity);
    setReports(res.reports);
    setOpportunities(res.opportunities);
    setMetrics(res.metrics);
    notify(closeOpportunity ? 'Report resolved & listing closed.' : `Report marked ${status}.`);
  };

  const handleExpirySweep = async () => {
    const res = await adminApi.runExpiryCheck();
    setOpportunities(res.opportunities);
    setMetrics(res.metrics);
    notify(
      res.expiredCount > 0
        ? `Marked ${res.expiredCount} past-due listing(s) as expired.`
        : 'All active listings are within their valid expiry window.'
    );
  };

  const handleRenewOpp = async (opp: Opportunity) => {
    const res = await adminApi.renewOpportunity(opp.id, 30);
    setOpportunities(res.opportunities);
    setMetrics(res.metrics);
    notify(`Extended "${opp.title}" by 30 days.`);
  };

  const handleToggleCompanyVerified = async (company: Company) => {
    const res = await adminApi.updateCompany(company.id, { verified: !company.verified });
    setCompanies(res.companies);
    notify(
      !company.verified
        ? `Verified "${company.name}" — badge is now live across listings.`
        : `Revoked verification badge for "${company.name}".`
    );
  };

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="saas-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#5145E5] text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#172033] dark:text-white">
              Portal Administration Console
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              Live SQLite governance for jobs, internships, companies, candidates, and reported listings
            </p>
          </div>
        </div>

        <button
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white cursor-pointer self-start lg:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'overview', label: 'Overview & Analytics' },
            { id: 'opportunities', label: `Jobs & Internships (${opportunities.length})` },
            { id: 'companies', label: `Companies (${companies.length})` },
            { id: 'applications', label: `Applications (${applications.length})` },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'reports', label: `Reports (${reports.filter((r) => r.status === 'open').length} Open)` },
            { id: 'duplicates', label: `Duplicates (${duplicates.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#5145E5] text-white'
                : 'bg-white dark:bg-slate-900 text-[#64748B] border border-[#E7E9F4] dark:border-slate-800 hover:text-[#172033]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. Overview */}
      {activeTab === 'overview' && metrics && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Registered Candidates', val: metrics.totalUsers, icon: Users },
              { label: 'Active Jobs', val: metrics.activeJobs, icon: Briefcase },
              { label: 'Active Internships', val: metrics.activeInternships, icon: Briefcase },
              { label: 'Total Applications', val: metrics.totalApplications, icon: FileCheck2 },
              { label: 'Open Reports', val: metrics.openReports, icon: Flag },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="saas-card rounded-2xl p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span>{k.label}</span>
                    <Icon className="w-4 h-4 text-[#5145E5]" />
                  </div>
                  <div className="text-2xl font-extrabold text-[#172033] dark:text-white tabular-nums">{k.val}</div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="saas-card rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">Applications by Status</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.applicationsByStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" vertical={false} />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#5145E5" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="saas-card rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">Opportunities by Category</h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.opportunitiesByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" vertical={false} />
                    <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip />
                    <Bar dataKey="jobs" name="Jobs" fill="#5145E5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="internships" name="Internships" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Manage Jobs & Internships */}
      {activeTab === 'opportunities' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={handleExpirySweep}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E7E9F4] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#172033] dark:text-slate-200 text-xs font-bold cursor-pointer hover:border-[#5145E5]"
            >
              <Clock className="w-4 h-4 text-amber-500" />
              <span>Check Expired</span>
            </button>
            <button
              onClick={() => setShowNewOpp(!showNewOpp)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5145E5] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Job / Internship</span>
            </button>
          </div>

          {showNewOpp && (
            <form onSubmit={handleCreateOpportunity} className="saas-card rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <select
                value={oppForm.type}
                onChange={(e) => setOppForm({ ...oppForm, type: e.target.value as 'job' | 'internship' })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              >
                <option value="job">Full-Time Job</option>
                <option value="internship">Internship</option>
              </select>
              <input
                type="text"
                required
                placeholder="Role Title"
                value={oppForm.title}
                onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <select
                value={oppForm.companyId}
                onChange={(e) => setOppForm({ ...oppForm, companyId: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Location"
                value={oppForm.location}
                onChange={(e) => setOppForm({ ...oppForm, location: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <select
                value={oppForm.workMode}
                onChange={(e) => setOppForm({ ...oppForm, workMode: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              >
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>
              <input
                type="text"
                placeholder="Salary / Stipend Display"
                value={oppForm.compensationDisplay}
                onChange={(e) => setOppForm({ ...oppForm, compensationDisplay: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Required skills (comma separated)"
                value={oppForm.skillsCsv}
                onChange={(e) => setOppForm({ ...oppForm, skillsCsv: e.target.value })}
                className="md:col-span-2 px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Category"
                value={oppForm.category}
                onChange={(e) => setOppForm({ ...oppForm, category: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <textarea
                rows={2}
                required
                placeholder="Role description..."
                value={oppForm.description}
                onChange={(e) => setOppForm({ ...oppForm, description: e.target.value })}
                className="md:col-span-3 p-3 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <div className="md:col-span-3 flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewOpp(false)} className="px-4 py-2 text-xs text-[#64748B]">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#5145E5] text-white text-xs font-bold cursor-pointer">
                  Publish Listing
                </button>
              </div>
            </form>
          )}

          <div className="saas-card rounded-2xl overflow-hidden">
            <div className="divide-y divide-[#E7E9F4] dark:divide-slate-800">
              {opportunities.map((opp) => (
                <div key={opp.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-[#5145E5]">{opp.company}</span>
                      <span>·</span>
                      <span className="capitalize text-[#06B6D4] font-semibold">{opp.type}</span>
                      <span>·</span>
                      <span className={opp.status === 'active' ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
                        {opp.status || 'active'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#172033] dark:text-white">{opp.title}</div>
                    <div className="text-xs text-[#64748B]">
                      {opp.location} · {opp.compensation.amount} · {opp.applicantsCount} applicants
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRenewOpp(opp)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#E7E9F4] dark:border-slate-700 hover:border-emerald-500 text-emerald-700 dark:text-emerald-400 cursor-pointer"
                      title="Renew listing for 30 days"
                    >
                      +30d Renew
                    </button>
                    <button
                      onClick={() => handleToggleOppStatus(opp)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5] cursor-pointer"
                    >
                      {opp.status === 'active' ? 'Close Listing' : 'Reopen'}
                    </button>
                    <button
                      onClick={() => handleDeleteOpp(opp.id)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      title="Delete listing"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. Companies */}
      {activeTab === 'companies' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowNewCompany(!showNewCompany)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5145E5] text-white text-xs font-bold cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>Add Company</span>
            </button>
          </div>

          {showNewCompany && (
            <form onSubmit={handleCreateCompany} className="saas-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Company Name"
                value={companyForm.name}
                onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Industry"
                value={companyForm.industry}
                onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Headquarters"
                value={companyForm.headquarters}
                onChange={(e) => setCompanyForm({ ...companyForm, headquarters: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="HR Contact Name"
                value={companyForm.hrName}
                onChange={(e) => setCompanyForm({ ...companyForm, hrName: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="email"
                placeholder="HR Contact Email"
                value={companyForm.hrEmail}
                onChange={(e) => setCompanyForm({ ...companyForm, hrEmail: e.target.value })}
                className="px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5145E5] text-white text-xs font-bold cursor-pointer">
                Save Company
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {companies.map((c) => (
              <div key={c.id} className="saas-card rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0"
                      style={{ backgroundColor: c.brandColor }}
                    >
                      {c.logoText}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#172033] dark:text-white flex items-center gap-1.5 truncate">
                        <span className="truncate">{c.name}</span>
                        {c.verified && <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" />}
                      </div>
                      <div className="text-xs text-[#64748B] truncate">{c.industry} · {c.headquarters}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleCompanyVerified(c)}
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      c.verified
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    }`}
                  >
                    {c.verified ? 'Verified · Revoke' : 'Verify Company'}
                  </button>
                </div>
                <div className="text-xs text-[#64748B]">
                  HR: {c.hrName} ({c.hrEmail}) · <strong className="text-[#5145E5]">{c.openRolesCount || 0} active roles</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Applications Pipeline Governance */}
      {activeTab === 'applications' && (
        <div className="saas-card rounded-2xl overflow-hidden divide-y divide-[#E7E9F4] dark:divide-slate-800">
          {applications.map((app) => (
            <div key={app.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#172033] dark:text-white">
                  {app.candidateName || 'Candidate'} — {app.opportunityTitle}
                </div>
                <div className="text-xs text-[#64748B]">
                  {app.company} · {app.candidateEmail} · Applied {app.appliedDate}
                </div>
              </div>
              <select
                value={app.status}
                onChange={(e) => handleUpdateAppStatus(app.id, e.target.value as ApplicationStatus)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              >
                <option value="Applied">Applied</option>
                <option value="Under Review">Under Review</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Interview Scheduled">Interview Scheduled</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {/* 5. Users */}
      {activeTab === 'users' && (
        <div className="saas-card rounded-2xl overflow-hidden divide-y divide-[#E7E9F4] dark:divide-slate-800">
          {users.map((u) => (
            <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#172033] dark:text-white">{u.name}</span>
                  <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                    u.role === 'recruiter'
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}>
                    {u.role}
                  </span>
                </div>
                <div className="text-xs text-[#64748B]">
                  {u.role === 'recruiter'
                    ? `${u.email} · Recruiter workspace account`
                    : `${u.email} · ${u.skillsCount} skills · ${u.profileCompletion}% profile · ${u.applicationsCount} applications`}
                </div>
              </div>
              <button
                onClick={() => handleToggleUser(u.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  u.isActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {u.isActive ? 'Active (Click to Suspend)' : 'Suspended (Activate)'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 6. Reports */}
      {activeTab === 'reports' && (
        <div className="saas-card rounded-2xl overflow-hidden divide-y divide-[#E7E9F4] dark:divide-slate-800">
          {reports.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#64748B]">No opportunity reports submitted yet.</div>
          ) : (
            reports.map((rep) => (
              <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-rose-600 uppercase">{rep.reason} · {rep.status}</div>
                  <div className="text-sm font-bold text-[#172033] dark:text-white">
                    {rep.opportunityTitle} ({rep.companyName})
                  </div>
                  <div className="text-xs text-[#64748B]">
                    Reported by {rep.reporterName} ({rep.createdAt}) {rep.details ? `— "${rep.details}"` : ''}
                  </div>
                </div>
                {rep.status === 'open' && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleReportAction(rep.id, 'dismissed', false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E7E9F4] dark:border-slate-700 cursor-pointer"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={() => handleReportAction(rep.id, 'resolved', true)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white cursor-pointer"
                    >
                      Resolve &amp; Close Listing
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 7. Duplicate Opportunities Detection */}
      {activeTab === 'duplicates' && (
        <div className="saas-card rounded-2xl overflow-hidden divide-y divide-[#E7E9F4] dark:divide-slate-800">
          {duplicates.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Copy className="w-7 h-7 text-emerald-500 mx-auto opacity-80" />
              <div className="text-sm font-bold text-[#172033] dark:text-white">
                No duplicate listings detected
              </div>
              <p className="text-xs text-[#64748B]">
                All jobs and internships across companies have distinct titles and descriptions.
              </p>
            </div>
          ) : (
            duplicates.map((pair) => (
              <div
                key={`${pair.idA}-${pair.idB}`}
                className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                      {Math.round(pair.similarityScore * 100)}% similarity
                    </span>
                    <span>·</span>
                    <span className="capitalize text-[#06B6D4] font-semibold">{pair.type}</span>
                    <span>·</span>
                    <span className="text-[#64748B]">{pair.reason}</span>
                  </div>
                  <div className="text-xs text-[#172033] dark:text-slate-200">
                    <strong>A:</strong> {pair.titleA} ({pair.companyA}, {pair.locationA}) [{pair.statusA}]
                  </div>
                  <div className="text-xs text-[#172033] dark:text-slate-200">
                    <strong>B:</strong> {pair.titleB} ({pair.companyB}, {pair.locationB}) [{pair.statusB}]
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleDeleteOpp(pair.idB)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 text-white cursor-pointer"
                  >
                    Remove Duplicate B
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

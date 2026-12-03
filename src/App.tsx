/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Sidebar, NavTabType } from './components/Sidebar';
import { TopNavbar } from './components/TopNavbar';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { OpportunityListingsPage } from './components/OpportunityListingsPage';
import { AiRecommendationSection } from './components/AiRecommendationSection';
import { AiAssistantView } from './components/AiAssistantView';
import { SavedJobsView } from './components/SavedJobsView';
import { ApplicationsView } from './components/ApplicationsView';
import { ProfilePage } from './components/ProfilePage';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ResumeBuilderModal } from './components/ResumeBuilderModal';
import { ApplicationModal } from './components/ApplicationModal';
import { OpportunityDetailsModal } from './components/OpportunityDetailsModal';
import { AiCareerAdvisorModal } from './components/AiCareerAdvisorModal';
import { NotificationsModal } from './components/NotificationsModal';
import { SettingsModal } from './components/SettingsModal';
import { LogoutModal } from './components/LogoutModal';
import { InterviewSchedulerModal } from './components/InterviewSchedulerModal';
import { Footer } from './components/Footer';

import type {
  AuthUser,
  Opportunity,
  CandidateProfile,
  Application,
  NotificationItem,
  ScheduledInterview,
  InterviewSlot,
  RecommendationBreakdown,
  DashboardStats,
} from './types';
import { authApi, portalApi } from './services/api';
import { getInterviewTargetTimestamp } from './utils/interviewCountdown';

const EMPTY_PROFILE: CandidateProfile = {
  name: '',
  email: '',
  phone: '',
  headline: '',
  currentRole: '',
  education: '',
  experienceYears: 0,
  skills: [],
  preferredLocation: '',
  preferredType: 'all',
  projects: [],
  experience: [],
  certifications: [],
  softSkills: [],
  preferredRoles: [],
  preferredLocations: [],
  careerInterests: [],
  educationList: [],
};

const EMPTY_STATS: DashboardStats = {
  totalJobs: 0,
  totalInternships: 0,
  recommendedJobsCount: 0,
  recommendedInternshipsCount: 0,
  savedCount: 0,
  appliedCount: 0,
  profileCompletion: 0,
  statusBreakdown: {},
};

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('careerorbit_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage failure
    }
    return 'light';
  });

  useEffect(() => {
    try {
      localStorage.setItem('careerorbit_theme', theme);
    } catch {
      // ignore storage failure
    }
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Auth & Workspace Bootstrap State
  const [bootstrapping, setBootstrapping] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<NavTabType>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

  // Database-Synced Portal Data
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile>(EMPTY_PROFILE);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedOpportunityIds, setSavedOpportunityIds] = useState<string[]>([]);
  const [interviews, setInterviews] = useState<ScheduledInterview[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationBreakdown[]>([]);
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);

  // Modals State
  const [resumeBuilderOpen, setResumeBuilderOpen] = useState(false);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [interviewSchedulerOpen, setInterviewSchedulerOpen] = useState(false);
  const [activeInterviewIdForScheduler, setActiveInterviewIdForScheduler] = useState<string | null>(null);

  const [selectedDetailsOpportunity, setSelectedDetailsOpportunity] = useState<Opportunity | null>(null);
  const [selectedApplyOpportunity, setSelectedApplyOpportunity] = useState<Opportunity | null>(null);
  const [selectedAiAdvisorOpportunity, setSelectedAiAdvisorOpportunity] = useState<Opportunity | null>(null);

  const hydrateWorkspace = useCallback(async (preferredTab?: NavTabType) => {
    const data = await portalApi.bootstrap();
    setAuthUser(data.user);
    setCandidateProfile(data.profile || { ...EMPTY_PROFILE, name: data.user.name, email: data.user.email });
    setOpportunities(data.opportunities);
    setApplications(data.applications);
    setSavedOpportunityIds(data.savedIds);
    setInterviews(data.interviews);
    setNotifications(data.notifications);
    setRecommendations(data.recommendations);
    setStats(data.stats);
    if (preferredTab) {
      setActiveTab(preferredTab);
    } else if (data.user.role === 'admin') {
      setActiveTab('admin');
    } else {
      setActiveTab('dashboard');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const me = await authApi.me();
        if (!active) return;
        if (me.authenticated && me.user) {
          await hydrateWorkspace(me.user.role === 'admin' ? 'admin' : 'dashboard');
        }
      } catch {
        // Stay on AuthView if unauthenticated or offline
      } finally {
        if (active) setBootstrapping(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [hydrateWorkspace]);

  const handleAuthenticated = async (user: AuthUser) => {
    setBootstrapping(true);
    try {
      await hydrateWorkspace(user.role === 'admin' ? 'admin' : 'dashboard');
    } finally {
      setBootstrapping(false);
    }
  };

  const handleTabChange = (nextTab: NavTabType) => {
    if (nextTab === 'interviews') {
      setActiveInterviewIdForScheduler(null);
      setInterviewSchedulerOpen(true);
      return;
    }
    const wasAdmin = activeTab === 'admin';
    setActiveTab(nextTab);
    if (wasAdmin && nextTab !== 'admin') {
      // Refresh opportunities list in case admin modified listings
      portalApi.bootstrap().then((data) => {
        setOpportunities(data.opportunities);
        setStats(data.stats);
      }).catch(() => {});
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Profile & Skills Actions
  const handleSaveProfile = async (updatedProfile: CandidateProfile) => {
    const res = await portalApi.updateProfile(updatedProfile);
    setCandidateProfile(res.profile);
    setRecommendations(res.recommendations);
    setStats(res.stats);
    setAuthUser((prev) =>
      prev
        ? {
            ...prev,
            name: res.profile.name || prev.name,
            avatarUrl: res.profile.avatarUrl,
          }
        : prev
    );
  };

  const handleUploadResume = async (filename: string, resumeText: string) => {
    const res = await portalApi.uploadResume(filename, resumeText);
    setCandidateProfile(res.profile);
    setRecommendations(res.recommendations);
    setStats(res.stats);
  };

  const handleSyncSkillsFromResumeBuilder = async (skills: string[]) => {
    const res = await portalApi.updateProfile({
      ...candidateProfile,
      skills,
    });
    setCandidateProfile(res.profile);
    setRecommendations(res.recommendations);
    setStats(res.stats);
  };

  const handleUpdateSettingsPreferences = async (updated: Partial<CandidateProfile>) => {
    const res = await portalApi.updateProfile({
      ...candidateProfile,
      ...updated,
    });
    setCandidateProfile(res.profile);
    setRecommendations(res.recommendations);
    setStats(res.stats);
  };

  // Saved / Applications / Interviews Actions
  const handleToggleSave = async (oppId: string) => {
    const res = await portalApi.toggleSave(oppId);
    setSavedOpportunityIds(res.savedIds);
    setStats(res.stats);
  };

  const handleSubmitApplication = async (payload: {
    opportunityId: string;
    resumeName: string;
    resumeDataUrl?: string;
    coverNote?: string;
  }) => {
    const res = await portalApi.apply(payload);
    setApplications(res.applications);
    setNotifications(res.notifications);
    setStats(res.stats);
  };

  const handleWithdrawApplication = async (applicationId: string) => {
    const res = await portalApi.withdrawApplication(applicationId);
    setApplications(res.applications);
    setStats(res.stats);
  };

  const handleConfirmInterviewSlot = async (interviewId: string, slot: InterviewSlot) => {
    const target = interviews.find((i) => i.id === interviewId);
    const targetTimestamp = getInterviewTargetTimestamp({
      ...(target || {
        id: interviewId,
        opportunityTitle: '',
        company: '',
        companyLogoText: '',
        companyColor: '#4F46E5',
        roundName: '',
        roundType: 'Technical',
        status: 'Scheduled',
        interviewer: { name: '', role: '' },
        meetingPlatform: 'Google Meet',
        meetingLink: '',
        availableSlots: [slot],
      }),
      selectedDate: slot.dateLabel,
      selectedTime: slot.time,
      targetTimestamp: undefined,
    });

    const res = await portalApi.confirmInterviewSlot(interviewId, {
      selectedDate: slot.dateLabel,
      selectedTime: slot.time,
      targetTimestamp,
    });
    setInterviews(res.interviews);
  };

  const handleScheduleNewInterview = async (newInterview: ScheduledInterview) => {
    const res = await portalApi.createInterview(newInterview);
    setInterviews(res.interviews);
  };

  const handleOpenScheduler = (interviewId?: string) => {
    setActiveInterviewIdForScheduler(interviewId || null);
    setInterviewSchedulerOpen(true);
  };

  const handleMarkAllNotificationsRead = async () => {
    const res = await portalApi.markAllNotificationsRead();
    setNotifications(res.notifications);
  };

  const handleConfirmLogout = async () => {
    await authApi.logout();
    setLogoutModalOpen(false);
    setAuthUser(null);
    setCandidateProfile(EMPTY_PROFILE);
    setOpportunities([]);
    setApplications([]);
    setSavedOpportunityIds([]);
    setInterviews([]);
    setNotifications([]);
    setRecommendations([]);
    setStats(EMPTY_STATS);
    setActiveTab('dashboard');
  };

  // Derived Collections & Counts
  const activeAppliedOpportunityIds = useMemo(
    () => applications.filter((a) => a.status !== 'Withdrawn').map((a) => a.opportunityId),
    [applications]
  );

  const savedOpportunities = useMemo(() => {
    const savedSet = new Set(savedOpportunityIds);
    return opportunities.filter((o) => savedSet.has(o.id));
  }, [opportunities, savedOpportunityIds]);

  const recommendationMap = useMemo(
    () => new Map(recommendations.map((r) => [r.opportunityId, r])),
    [recommendations]
  );

  const pendingInterviewsCount = useMemo(
    () => interviews.filter((i) => i.status === 'Pending Slot').length,
    [interviews]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const profileCompletionPercentage = useMemo(() => {
    if (typeof candidateProfile.profileCompletion === 'number' && candidateProfile.profileCompletion > 0) {
      return candidateProfile.profileCompletion;
    }
    let score = 0;
    if (candidateProfile.name) score += 10;
    if (candidateProfile.email) score += 10;
    if (candidateProfile.phone) score += 10;
    if (candidateProfile.headline) score += 10;
    if (candidateProfile.college || candidateProfile.education || (candidateProfile.educationList && candidateProfile.educationList.length > 0)) score += 10;
    if (candidateProfile.skills && candidateProfile.skills.length >= 3) score += 15;
    if (candidateProfile.projects && candidateProfile.projects.length >= 1) score += 15;
    if (candidateProfile.experience && candidateProfile.experience.length >= 1) score += 10;
    if (candidateProfile.linkedinUrl || candidateProfile.githubUrl) score += 5;
    if (candidateProfile.careerObjective || candidateProfile.professionalSummary) score += 5;
    return Math.min(100, score);
  }, [candidateProfile]);

  if (bootstrapping) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center transition-colors ${
          theme === 'dark' ? 'bg-[#0B1120] text-slate-100' : 'bg-[#F8FAFC] text-[#1E293B]'
        }`}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-3 border-[#4F46E5] border-t-transparent animate-spin" />
          <p className="text-sm font-semibold text-[#64748B] dark:text-slate-400">
            Loading CareerOrbit AI workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthView
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${
        theme === 'dark' ? 'bg-[#0B1120] text-slate-100' : 'bg-[#F8FAFC] text-[#1E293B]'
      }`}
    >
      <div className="flex-1 flex w-full min-h-screen">
        {/* Sidebar Navigation */}
        <Sidebar
          activeTab={activeTab}
          setActiveTab={handleTabChange}
          userRole={authUser.role}
          openResumeBuilder={() => setResumeBuilderOpen(true)}
          openNotificationsModal={() => setNotificationsModalOpen(true)}
          openLogoutModal={() => setLogoutModalOpen(true)}
          openInterviewScheduler={() => handleOpenScheduler()}
          pendingInterviewsCount={pendingInterviewsCount}
          candidateProfile={candidateProfile}
          applicationsCount={activeAppliedOpportunityIds.length}
          unreadNotificationsCount={unreadNotificationsCount}
          savedJobsCount={savedOpportunityIds.length}
          profileCompletionPercentage={profileCompletionPercentage}
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          setMobileOpen={setMobileMenuOpen}
        />

        {/* Content Column */}
        <div className="flex-1 flex flex-col min-w-0">
          <TopNavbar
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            theme={theme}
            onToggleTheme={toggleTheme}
            authUser={authUser}
            candidateProfile={candidateProfile}
            unreadNotificationsCount={unreadNotificationsCount}
            savedJobsCount={savedOpportunityIds.length}
            applicationsCount={activeAppliedOpportunityIds.length}
            profileCompletionPercentage={profileCompletionPercentage}
            onOpenNotifications={() => setNotificationsModalOpen(true)}
            onOpenApplications={() => handleTabChange('applications')}
            onOpenProfile={() => handleTabChange('profile')}
            onOpenSavedJobs={() => handleTabChange('saved')}
            onOpenAiAssistant={() => handleTabChange('ai-assistant')}
            onOpenSettings={() => setSettingsModalOpen(true)}
            onOpenLogout={() => setLogoutModalOpen(true)}
            onOpenScheduler={() => handleOpenScheduler()}
            onOpenAdmin={() => handleTabChange('admin')}
            pendingInterviewsCount={pendingInterviewsCount}
            opportunities={opportunities}
            onSelectOpportunity={(opp) => setSelectedDetailsOpportunity(opp)}
            onSearchSubmit={(query) => {
              setGlobalSearchQuery(query);
              handleTabChange('jobs');
            }}
          />

          <main className="flex-1 overflow-x-hidden">
            {activeTab === 'dashboard' && (
              <DashboardView
                candidateProfile={candidateProfile}
                opportunities={opportunities}
                applications={applications}
                savedOpportunityIds={savedOpportunityIds}
                interviews={interviews}
                recommendations={recommendations}
                stats={stats}
                onExploreJobs={() => handleTabChange('jobs')}
                onExploreInternships={() => handleTabChange('internships')}
                onOpenRecommendations={() => handleTabChange('recommendations')}
                onOpenSavedJobs={() => handleTabChange('saved')}
                onOpenApplications={() => handleTabChange('applications')}
                onOpenProfile={() => handleTabChange('profile')}
                onOpenResumeBuilder={() => setResumeBuilderOpen(true)}
                onOpenAiAssistant={() => handleTabChange('ai-assistant')}
                onOpenScheduler={handleOpenScheduler}
                onOpenNewScheduleModal={() => handleOpenScheduler()}
                onQuickConfirmSlot={handleConfirmInterviewSlot}
                onApply={(opp) => setSelectedApplyOpportunity(opp)}
                onViewDetails={(opp) => setSelectedDetailsOpportunity(opp)}
                onToggleSave={handleToggleSave}
              />
            )}

            {activeTab === 'jobs' && (
              <OpportunityListingsPage
                key={`job-${globalSearchQuery}`}
                mode="job"
                opportunities={opportunities}
                candidateProfile={candidateProfile}
                recommendations={recommendations}
                savedOpportunityIds={savedOpportunityIds}
                appliedOpportunityIds={activeAppliedOpportunityIds}
                initialSearch={globalSearchQuery}
                onViewDetails={(opp) => setSelectedDetailsOpportunity(opp)}
                onApply={(opp) => setSelectedApplyOpportunity(opp)}
                onToggleSave={handleToggleSave}
              />
            )}

            {activeTab === 'internships' && (
              <OpportunityListingsPage
                key={`internship-${globalSearchQuery}`}
                mode="internship"
                opportunities={opportunities}
                candidateProfile={candidateProfile}
                recommendations={recommendations}
                savedOpportunityIds={savedOpportunityIds}
                appliedOpportunityIds={activeAppliedOpportunityIds}
                initialSearch={globalSearchQuery}
                onViewDetails={(opp) => setSelectedDetailsOpportunity(opp)}
                onApply={(opp) => setSelectedApplyOpportunity(opp)}
                onToggleSave={handleToggleSave}
              />
            )}

            {activeTab === 'recommendations' && (
              <AiRecommendationSection
                opportunities={opportunities}
                candidateProfile={candidateProfile}
                recommendations={recommendations}
                savedOpportunityIds={savedOpportunityIds}
                appliedOpportunityIds={activeAppliedOpportunityIds}
                onApply={(opp) => setSelectedApplyOpportunity(opp)}
                onViewDetails={(opp) => setSelectedDetailsOpportunity(opp)}
                onToggleSave={handleToggleSave}
                onOpenProfile={() => handleTabChange('profile')}
              />
            )}

            {activeTab === 'ai-assistant' && (
              <AiAssistantView
                candidateProfile={candidateProfile}
                opportunities={opportunities}
              />
            )}

            {activeTab === 'saved' && (
              <SavedJobsView
                savedOpportunities={savedOpportunities}
                candidateProfile={candidateProfile}
                appliedOpportunityIds={activeAppliedOpportunityIds}
                onToggleSave={handleToggleSave}
                onApply={(opp) => setSelectedApplyOpportunity(opp)}
                onViewDetails={(opp) => setSelectedDetailsOpportunity(opp)}
                onExploreMore={() => handleTabChange('jobs')}
              />
            )}

            {activeTab === 'applications' && (
              <ApplicationsView
                applications={applications}
                opportunities={opportunities}
                onBrowseMore={() => handleTabChange('jobs')}
                onViewDetails={(opp) => setSelectedDetailsOpportunity(opp)}
                onWithdrawApplication={handleWithdrawApplication}
              />
            )}

            {activeTab === 'profile' && (
              <ProfilePage
                key={candidateProfile.id || authUser.id}
                profile={candidateProfile}
                onSaveProfile={handleSaveProfile}
                onUploadResume={handleUploadResume}
                onViewRecommendations={() => handleTabChange('recommendations')}
              />
            )}

            {activeTab === 'admin' && authUser.role === 'admin' && (
              <AdminDashboardView />
            )}

            {activeTab === 'settings' && (
              <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
                <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-slate-800 shadow-xs space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#1E293B] dark:text-white">
                      Portal Preferences &amp; Display Settings
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
                      Configure your light/dark interface theme, notification preferences, and salary targets.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-[#1E293B] dark:text-white">
                        Appearance Theme
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-slate-400">
                        {theme === 'dark'
                          ? 'Dark Slate Workspace Active'
                          : 'Clean SaaS Light Workspace Active (Default)'}
                      </div>
                    </div>
                    <button
                      onClick={toggleTheme}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[#4F46E5] hover:bg-indigo-700 text-white shadow-xs cursor-pointer transition-colors"
                    >
                      Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
                    </button>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
                    <button
                      onClick={() => setSettingsModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#4F46E5] hover:bg-indigo-700 transition-colors cursor-pointer shadow-xs"
                    >
                      Configure Compensation &amp; Alerts
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>

          <Footer
            onNavClick={(tab) => {
              if (tab === 'resume') {
                setResumeBuilderOpen(true);
              } else if (tab === 'home') {
                handleTabChange(authUser.role === 'admin' ? 'admin' : 'dashboard');
              } else {
                handleTabChange(tab);
              }
            }}
          />
        </div>
      </div>

      {/* Modals */}
      <ResumeBuilderModal
        key={`resume-${candidateProfile.id || authUser.id}-${candidateProfile.skills.join(',')}`}
        isOpen={resumeBuilderOpen}
        onClose={() => setResumeBuilderOpen(false)}
        candidateProfile={candidateProfile}
        onSyncSkillsWithProfile={handleSyncSkillsFromResumeBuilder}
      />

      <ApplicationModal
        key={`apply-${selectedApplyOpportunity?.id || 'none'}`}
        opportunity={selectedApplyOpportunity}
        candidateProfile={candidateProfile}
        isOpen={selectedApplyOpportunity !== null}
        onClose={() => setSelectedApplyOpportunity(null)}
        onSubmitApplication={handleSubmitApplication}
      />

      <NotificationsModal
        isOpen={notificationsModalOpen}
        onClose={() => setNotificationsModalOpen(false)}
        notifications={notifications}
        onMarkAllAsRead={handleMarkAllNotificationsRead}
      />

      <OpportunityDetailsModal
        opportunity={selectedDetailsOpportunity}
        candidateProfile={candidateProfile}
        recommendation={
          selectedDetailsOpportunity
            ? recommendationMap.get(selectedDetailsOpportunity.id) || null
            : null
        }
        isOpen={selectedDetailsOpportunity !== null}
        isSaved={
          selectedDetailsOpportunity
            ? savedOpportunityIds.includes(selectedDetailsOpportunity.id)
            : false
        }
        hasApplied={
          selectedDetailsOpportunity
            ? activeAppliedOpportunityIds.includes(selectedDetailsOpportunity.id)
            : false
        }
        onClose={() => setSelectedDetailsOpportunity(null)}
        onApply={(opp) => setSelectedApplyOpportunity(opp)}
        onToggleSave={handleToggleSave}
        onAnalyzeWithAi={(opp) => setSelectedAiAdvisorOpportunity(opp)}
      />

      <AiCareerAdvisorModal
        opportunity={selectedAiAdvisorOpportunity}
        candidateProfile={candidateProfile}
        isOpen={selectedAiAdvisorOpportunity !== null}
        onClose={() => setSelectedAiAdvisorOpportunity(null)}
        onApply={(opp) => setSelectedApplyOpportunity(opp)}
      />

      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
        candidateProfile={candidateProfile}
        onUpdatePreferences={handleUpdateSettingsPreferences}
      />

      <LogoutModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirmLogout={handleConfirmLogout}
        authUser={authUser}
      />

      <InterviewSchedulerModal
        isOpen={interviewSchedulerOpen}
        onClose={() => setInterviewSchedulerOpen(false)}
        interviews={interviews}
        applications={applications}
        activeInterviewId={activeInterviewIdForScheduler}
        onConfirmSlot={handleConfirmInterviewSlot}
        onScheduleNewInterview={handleScheduleNewInterview}
      />
    </div>
  );
}

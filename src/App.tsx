/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Sidebar, NavTabType } from './components/Sidebar';
import { TopNavbar } from './components/TopNavbar';
import { AuthView } from './components/AuthView';
import { LandingPage } from './components/LandingPage';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { DashboardView } from './components/DashboardView';
import { OpportunityListingsPage } from './components/OpportunityListingsPage';
import { AiRecommendationSection } from './components/AiRecommendationSection';
import { AiAssistantView } from './components/AiAssistantView';
import { FuturisticDarkBackdrop } from './components/FuturisticDarkBackdrop';
import { SavedJobsView } from './components/SavedJobsView';
import { ApplicationsView } from './components/ApplicationsView';
import { ProfilePage } from './components/ProfilePage';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ResumeIntelligenceView } from './components/ResumeIntelligenceView';
import { MockInterviewView } from './components/MockInterviewView';
import { CareerRoadmapView } from './components/CareerRoadmapView';
import { SkillGapView } from './components/SkillGapView';
import { JobAlertsView } from './components/JobAlertsView';
import { SalaryInsightsView } from './components/SalaryInsightsView';
import { RecruiterDashboardView } from './components/RecruiterDashboardView';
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
    return 'dark';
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
  const [unauthView, setUnauthView] = useState<'landing' | 'auth'>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register' | 'admin'>('login');
  const [activeTab, setActiveTab] = useState<NavTabType>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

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
    } else if (data.user.role === 'recruiter') {
      setActiveTab('recruiter');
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
          const defaultTab: NavTabType =
            me.user.role === 'admin'
              ? 'admin'
              : me.user.role === 'recruiter'
              ? 'recruiter'
              : 'dashboard';
          await hydrateWorkspace(defaultTab);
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
      const defaultTab: NavTabType =
        user.role === 'admin'
          ? 'admin'
          : user.role === 'recruiter'
          ? 'recruiter'
          : 'dashboard';
      await hydrateWorkspace(defaultTab);
      pushToast({
        type: 'success',
        title: `Welcome back, ${user.name.split(' ')[0] || 'User'}`,
        message:
          user.role === 'recruiter'
            ? 'Your company hiring portal is ready.'
            : 'Your workspace and AI recommendations are synced.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Workspace Sync Failed',
        message: err instanceof Error ? err.message : 'Unable to load workspace.',
      });
    } finally {
      setBootstrapping(false);
    }
  };

  const handleLaunchDemo = async () => {
    try {
      const res = await authApi.demoCandidate();
      await handleAuthenticated(res.user);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Demo Launch Failed',
        message: err instanceof Error ? err.message : 'Unable to start demo session.',
      });
    }
  };

  const handleTabChange = (nextTab: NavTabType) => {
    if (nextTab === 'interviews') {
      setActiveInterviewIdForScheduler(null);
      setInterviewSchedulerOpen(true);
      return;
    }
    const wasPortalMgmt = activeTab === 'admin' || activeTab === 'recruiter';
    setActiveTab(nextTab);
    if (wasPortalMgmt && nextTab !== 'admin' && nextTab !== 'recruiter') {
      portalApi.bootstrap().then((data) => {
        setOpportunities(data.opportunities);
        setStats(data.stats);
      }).catch(() => {});
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProfileSynced = useCallback(
    (payload: {
      profile: CandidateProfile;
      recommendations?: RecommendationBreakdown[];
      stats: DashboardStats;
    }) => {
      setCandidateProfile(payload.profile);
      if (payload.recommendations) {
        setRecommendations(payload.recommendations);
      }
      setStats(payload.stats);
    },
    []
  );

  const notifySimple = useCallback(
    (msg: string, tone: 'success' | 'info' | 'warning' = 'info') => {
      pushToast({
        type: tone === 'warning' ? 'error' : tone,
        title: tone === 'success' ? 'Done' : tone === 'warning' ? 'Notice' : 'Update',
        message: msg,
      });
    },
    [pushToast]
  );

  // Profile & Skills Actions
  const handleSaveProfile = async (updatedProfile: CandidateProfile) => {
    try {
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
      pushToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'AI match rankings recalculated from your updated profile.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Profile Save Failed',
        message: err instanceof Error ? err.message : 'Could not save profile changes.',
      });
      throw err;
    }
  };

  const handleUploadResume = async (filename: string, resumeText: string) => {
    try {
      const res = await portalApi.uploadResume(filename, resumeText);
      setCandidateProfile(res.profile);
      setRecommendations(res.recommendations);
      setStats(res.stats);
      pushToast({
        type: 'success',
        title: 'Resume Parsed & Synced',
        message: `${filename} analyzed for skill extraction and AI ranking.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Resume Upload Failed',
        message: err instanceof Error ? err.message : 'Unable to parse resume.',
      });
      throw err;
    }
  };

  const handleSyncSkillsFromResumeBuilder = async (skills: string[]) => {
    try {
      const res = await portalApi.updateProfile({
        ...candidateProfile,
        skills,
      });
      setCandidateProfile(res.profile);
      setRecommendations(res.recommendations);
      setStats(res.stats);
      pushToast({
        type: 'success',
        title: 'Skills Synced from Resume',
        message: `${skills.length} skills synced with AI recommendations.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Skill Sync Failed',
        message: err instanceof Error ? err.message : 'Could not sync skills.',
      });
    }
  };

  const handleUpdateSettingsPreferences = async (updated: Partial<CandidateProfile>) => {
    try {
      const res = await portalApi.updateProfile({
        ...candidateProfile,
        ...updated,
      });
      setCandidateProfile(res.profile);
      setRecommendations(res.recommendations);
      setStats(res.stats);
      pushToast({
        type: 'success',
        title: 'Preferences Saved',
        message: 'Location, role, and compensation targets updated.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Settings Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update preferences.',
      });
    }
  };

  // Saved / Applications / Interviews Actions
  const handleToggleSave = async (oppId: string) => {
    try {
      const res = await portalApi.toggleSave(oppId);
      setSavedOpportunityIds(res.savedIds);
      setStats(res.stats);
      const isNowSaved = res.savedIds.includes(oppId);
      pushToast({
        type: 'info',
        title: isNowSaved ? 'Saved Opportunity' : 'Removed from Saved',
        message: isNowSaved
          ? 'Added to your Saved Opportunities list.'
          : 'Removed from your Saved Opportunities list.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Action Failed',
        message: err instanceof Error ? err.message : 'Unable to update saved status.',
      });
    }
  };

  const handleSubmitApplication = async (payload: {
    opportunityId: string;
    resumeName: string;
    resumeDataUrl?: string;
    coverNote?: string;
  }) => {
    try {
      const res = await portalApi.apply(payload);
      setApplications(res.applications);
      setNotifications(res.notifications);
      setStats(res.stats);
      pushToast({
        type: 'success',
        title: 'Application Submitted',
        message: 'Your application has been recorded and tracked in My Applications.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Application Failed',
        message: err instanceof Error ? err.message : 'Could not submit application.',
      });
      throw err;
    }
  };

  const handleWithdrawApplication = async (applicationId: string) => {
    try {
      const res = await portalApi.withdrawApplication(applicationId);
      setApplications(res.applications);
      setStats(res.stats);
      pushToast({
        type: 'info',
        title: 'Application Withdrawn',
        message: 'Status updated in your application audit log.',
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Withdrawal Failed',
        message: err instanceof Error ? err.message : 'Unable to withdraw application.',
      });
    }
  };

  const handleConfirmInterviewSlot = async (interviewId: string, slot: InterviewSlot) => {
    try {
      const target = interviews.find((i) => i.id === interviewId);
      const targetTimestamp = getInterviewTargetTimestamp({
        ...(target || {
          id: interviewId,
          opportunityTitle: '',
          company: '',
          companyLogoText: '',
          companyColor: '#5145E5',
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
      pushToast({
        type: 'success',
        title: 'Interview Slot Confirmed',
        message: `${slot.dateLabel} at ${slot.time} locked in with live countdown.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Slot Confirmation Failed',
        message: err instanceof Error ? err.message : 'Unable to confirm slot.',
      });
    }
  };

  const handleScheduleNewInterview = async (newInterview: ScheduledInterview) => {
    try {
      const res = await portalApi.createInterview(newInterview);
      setInterviews(res.interviews);
      pushToast({
        type: 'success',
        title: 'Interview Scheduled',
        message: `${newInterview.company} (${newInterview.roundName}) added to upcoming schedule.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Schedule Failed',
        message: err instanceof Error ? err.message : 'Unable to schedule interview.',
      });
    }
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
    setUnauthView('landing');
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
        className={`min-h-screen transition-colors ${
          theme === 'dark' ? 'bg-[#090D1A] text-slate-100' : 'bg-[#F7F8FF] text-[#172033]'
        }`}
      >
        <div className="flex min-h-screen">
          {/* Skeleton Sidebar */}
          <div className="hidden lg:flex w-[260px] flex-col gap-4 p-5 bg-white dark:bg-[#0F172A] border-r border-[#E7E9F4] dark:border-slate-800">
            <div className="h-9 w-36 rounded-xl bg-indigo-100/70 dark:bg-slate-800 animate-pulse" />
            <div className="space-y-2.5 mt-4">
              {Array.from({ length: 7 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800/80 animate-pulse"
                />
              ))}
            </div>
          </div>
          {/* Skeleton Content */}
          <div className="flex-1 flex flex-col">
            <div className="h-16 px-6 flex items-center justify-between bg-white/80 dark:bg-[#0F172A]/80 border-b border-[#E7E9F4] dark:border-slate-800">
              <div className="h-9 w-64 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-9 w-28 rounded-xl bg-indigo-100/70 dark:bg-slate-800 animate-pulse" />
              </div>
            </div>
            <div className="max-w-[1520px] w-full mx-auto p-6 space-y-6">
              <div className="h-40 rounded-3xl bg-white dark:bg-[#0F172A] border border-[#E7E9F4] dark:border-slate-800 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E7E9F4] dark:border-slate-800 animate-pulse"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!authUser) {
    if (unauthView === 'landing') {
      return (
        <>
          <FuturisticDarkBackdrop active={theme === 'dark'} />
          <div className="relative z-10">
          <LandingPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenAuth={(mode) => {
              setAuthInitialMode(mode);
              setUnauthView('auth');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onLaunchDemo={handleLaunchDemo}
            onViewOpportunityDetails={(opp) => setSelectedDetailsOpportunity(opp)}
          />
          <OpportunityDetailsModal
            opportunity={selectedDetailsOpportunity}
            candidateProfile={EMPTY_PROFILE}
            recommendation={null}
            isOpen={selectedDetailsOpportunity !== null}
            isSaved={false}
            hasApplied={false}
            onClose={() => setSelectedDetailsOpportunity(null)}
            onApply={() => {
              setSelectedDetailsOpportunity(null);
              setAuthInitialMode('register');
              setUnauthView('auth');
            }}
            onToggleSave={() => {
              setSelectedDetailsOpportunity(null);
              setAuthInitialMode('login');
              setUnauthView('auth');
            }}
            onAnalyzeWithAi={() => {
              setSelectedDetailsOpportunity(null);
              setAuthInitialMode('login');
              setUnauthView('auth');
            }}
          />
          <ToastBanner toasts={toasts} onDismiss={dismissToast} />
          </div>
        </>
      );
    }

    return (
      <>
        <FuturisticDarkBackdrop active={theme === 'dark'} />
        <div className="relative z-10">
          <AuthView
            theme={theme}
            onToggleTheme={toggleTheme}
            initialMode={authInitialMode}
            onBackToLanding={() => {
              setUnauthView('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAuthenticated={handleAuthenticated}
          />
          <ToastBanner toasts={toasts} onDismiss={dismissToast} />
        </div>
      </>
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 relative ${
        theme === 'dark' ? 'bg-[#050B18] text-[#F8FAFC]' : 'bg-[#F7F8FF] text-[#172033]'
      }`}
    >
      <FuturisticDarkBackdrop active={theme === 'dark'} />
      <div className="relative z-10 flex-1 flex w-full min-h-screen">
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

          <main key={activeTab} className="flex-1 overflow-x-hidden view-transition">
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
                onNavigateTab={(tab) => handleTabChange(tab as NavTabType)}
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

            {activeTab === 'resume-intelligence' && (
              <ResumeIntelligenceView
                candidateProfile={candidateProfile}
                opportunities={opportunities}
                onProfileSynced={handleProfileSynced}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'mock-interview' && (
              <MockInterviewView
                candidateProfile={candidateProfile}
                opportunities={opportunities}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'career-roadmap' && (
              <CareerRoadmapView
                onProfileSynced={handleProfileSynced}
                onNotify={pushToast}
              />
            )}

            {activeTab === 'skill-gap' && (
              <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <SkillGapView
                  opportunities={opportunities}
                  profile={candidateProfile}
                  onProfileSynced={handleProfileSynced}
                  onNotify={notifySimple}
                  onNavigateRoadmap={() => handleTabChange('career-roadmap')}
                />
              </div>
            )}

            {activeTab === 'job-alerts' && (
              <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <JobAlertsView
                  opportunities={opportunities}
                  onSelectOpportunity={(opp) => setSelectedDetailsOpportunity(opp)}
                  onNotificationsUpdated={(list) => setNotifications(list)}
                  onNotify={notifySimple}
                />
              </div>
            )}

            {activeTab === 'salary-insights' && (
              <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <SalaryInsightsView />
              </div>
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
                onOpenScheduler={() => handleOpenScheduler()}
                onNotify={notifySimple}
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

            {activeTab === 'recruiter' && authUser.role === 'recruiter' && (
              <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <RecruiterDashboardView
                  onNotify={notifySimple}
                  onOpportunitiesChanged={() => {
                    portalApi.bootstrap().then((data) => {
                      setOpportunities(data.opportunities);
                      setStats(data.stats);
                    }).catch(() => {});
                  }}
                />
              </div>
            )}

            {activeTab === 'admin' && authUser.role === 'admin' && (
              <AdminDashboardView />
            )}

            {activeTab === 'settings' && (
              <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
                <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E7E9F4] dark:border-slate-800 shadow-xs space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#172033] dark:text-white">
                      Portal Preferences &amp; Display Settings
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
                      Configure your light/dark interface theme, notification preferences, and salary targets.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-[#172033] dark:text-white">
                        Appearance Theme
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-slate-400">
                        {theme === 'dark'
                          ? 'Dark Obsidian Workspace Active'
                          : '3D AI SaaS Light Workspace Active (Default)'}
                      </div>
                    </div>
                    <button
                      onClick={toggleTheme}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[#5145E5] hover:bg-indigo-700 text-white shadow-xs cursor-pointer transition-colors"
                    >
                      Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
                    </button>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-[#E7E9F4] dark:border-slate-800">
                    <button
                      onClick={() => setSettingsModalOpen(true)}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#5145E5] hover:bg-indigo-700 transition-colors cursor-pointer shadow-xs"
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
                handleTabChange(
                  authUser.role === 'admin'
                    ? 'admin'
                    : authUser.role === 'recruiter'
                    ? 'recruiter'
                    : 'dashboard'
                );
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

      <ToastBanner toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

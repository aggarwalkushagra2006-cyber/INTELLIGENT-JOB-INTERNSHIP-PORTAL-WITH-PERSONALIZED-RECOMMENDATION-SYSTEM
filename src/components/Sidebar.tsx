import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  GraduationCap,
  Sparkles,
  Bookmark,
  FileCheck2,
  Bot,
  Calendar,
  FileText,
  User,
  Bell,
  Settings,
  ShieldCheck,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
  FileSearch,
  Mic,
  Map as MapIcon,
  Target,
  BellRing,
  IndianRupee,
  Building2,
} from 'lucide-react';
import type { CandidateProfile, UserRole } from '../types';

export type NavTabType =
  | 'dashboard'
  | 'jobs'
  | 'internships'
  | 'recommendations'
  | 'resume-intelligence'
  | 'mock-interview'
  | 'career-roadmap'
  | 'skill-gap'
  | 'job-alerts'
  | 'salary-insights'
  | 'saved'
  | 'applications'
  | 'ai-assistant'
  | 'interviews'
  | 'profile'
  | 'recruiter'
  | 'admin'
  | 'settings';

interface SidebarProps {
  activeTab: NavTabType;
  setActiveTab: (tab: NavTabType) => void;
  userRole: UserRole;
  openResumeBuilder: () => void;
  openNotificationsModal: () => void;
  openLogoutModal: () => void;
  openInterviewScheduler: () => void;
  pendingInterviewsCount: number;
  candidateProfile: CandidateProfile;
  applicationsCount: number;
  unreadNotificationsCount: number;
  savedJobsCount: number;
  profileCompletionPercentage: number;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  userRole,
  openResumeBuilder,
  openNotificationsModal,
  openLogoutModal,
  openInterviewScheduler,
  pendingInterviewsCount,
  candidateProfile,
  applicationsCount,
  unreadNotificationsCount,
  savedJobsCount,
  profileCompletionPercentage,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) => {
  const candidateNav = [
    { id: 'dashboard' as NavTabType, label: 'Dashboard', icon: LayoutDashboard, badge: null },
    { id: 'jobs' as NavTabType, label: 'Jobs', icon: Briefcase, badge: null },
    { id: 'internships' as NavTabType, label: 'Internships', icon: GraduationCap, badge: null },
    { id: 'recommendations' as NavTabType, label: 'AI Recommendations', icon: Sparkles, badge: 'AI' },
    { id: 'saved' as NavTabType, label: 'Saved', icon: Bookmark, badge: savedJobsCount > 0 ? String(savedJobsCount) : null },
    { id: 'applications' as NavTabType, label: 'Applications', icon: FileCheck2, badge: applicationsCount > 0 ? String(applicationsCount) : null },
    { id: 'job-alerts' as NavTabType, label: 'Smart Job Alerts', icon: BellRing, badge: null },
    { id: 'salary-insights' as NavTabType, label: 'Salary Insights', icon: IndianRupee, badge: null },
    { id: 'profile' as NavTabType, label: 'Profile', icon: User, badge: `${profileCompletionPercentage}%` },
    { id: 'settings' as NavTabType, label: 'Settings', icon: Settings, badge: null },
  ];

  const candidateAiNav = [
    { id: 'resume-intelligence' as NavTabType, label: 'ATS Resume AI', icon: FileSearch },
    { id: 'mock-interview' as NavTabType, label: 'Mock Interview', icon: Mic },
    { id: 'career-roadmap' as NavTabType, label: 'Career Roadmap', icon: MapIcon },
    { id: 'skill-gap' as NavTabType, label: 'Skill Gap Analysis', icon: Target },
    { id: 'ai-assistant' as NavTabType, label: 'AI Copilot Chat', icon: Bot },
  ];

  const recruiterNav = [
    { id: 'recruiter' as NavTabType, label: 'Recruiter Portal', icon: Building2, badge: null },
    { id: 'jobs' as NavTabType, label: 'Portal Jobs', icon: Briefcase, badge: null },
    { id: 'internships' as NavTabType, label: 'Portal Internships', icon: GraduationCap, badge: null },
    { id: 'salary-insights' as NavTabType, label: 'Salary Insights', icon: IndianRupee, badge: null },
    { id: 'settings' as NavTabType, label: 'Settings', icon: Settings, badge: null },
  ];

  const adminNav = [
    { id: 'admin' as NavTabType, label: 'Admin Console', icon: ShieldCheck, badge: null },
    { id: 'jobs' as NavTabType, label: 'Browse Jobs', icon: Briefcase, badge: null },
    { id: 'internships' as NavTabType, label: 'Browse Internships', icon: GraduationCap, badge: null },
    { id: 'salary-insights' as NavTabType, label: 'Salary Insights', icon: IndianRupee, badge: null },
    { id: 'settings' as NavTabType, label: 'Settings', icon: Settings, badge: null },
  ];

  const navItems =
    userRole === 'admin' ? adminNav : userRole === 'recruiter' ? recruiterNav : candidateNav;

  const sidebarContent = (
    <aside
      className={`h-full flex flex-col justify-between transition-all duration-200 select-none ${
        collapsed ? 'w-20' : 'w-64'
      } bg-white dark:bg-[#0F1629] border-r border-[#E7E9F4] dark:border-slate-800`}
    >
      {/* Top Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-[#E7E9F4] dark:border-slate-800">
        <button
          onClick={() => {
            setActiveTab(
              userRole === 'admin' ? 'admin' : userRole === 'recruiter' ? 'recruiter' : 'dashboard'
            );
            setMobileOpen(false);
          }}
          className="flex items-center gap-3 overflow-hidden text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-[#5145E5] flex items-center justify-center text-white shadow-xs shrink-0">
            <Briefcase className="w-4 h-4" />
          </div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-extrabold tracking-tight text-[#172033] dark:text-white truncate">
                CareerOrbit <span className="text-[#5145E5] dark:text-indigo-400">AI</span>
              </span>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                {userRole === 'admin'
                  ? 'Admin Control Center'
                  : userRole === 'recruiter'
                  ? 'Recruiter & Company Portal'
                  : 'Career Intelligence'}
              </span>
            </div>
          )}
        </button>

        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] dark:hover:text-white hover:bg-[#F7F8FF] dark:hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] dark:hover:text-white hover:bg-[#F7F8FF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div
          className={`px-2.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-500 ${
            collapsed ? 'text-center' : ''
          }`}
        >
          {collapsed
            ? '•••'
            : userRole === 'admin'
            ? 'Administration'
            : userRole === 'recruiter'
            ? 'Hiring Portal'
            : 'Workspace'}
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setMobileOpen(false);
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#5145E5] to-[#7C3AED] text-white shadow-sm'
                  : 'text-[#64748B] dark:text-slate-300 hover:bg-[#F7F8FF] dark:hover:bg-slate-800/70 hover:text-[#172033] dark:hover:text-white'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="flex-1 text-left truncate">{item.label}</span>}
              {!collapsed && item.badge && (
                <span
                  className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#5145E5] dark:text-indigo-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {userRole === 'candidate' && (
          <div className="pt-3 mt-3 border-t border-[#E7E9F4] dark:border-slate-800 space-y-1">
            <div
              className={`px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-500 ${
                collapsed ? 'text-center' : ''
              }`}
            >
              {collapsed ? 'AI' : 'AI Intelligence'}
            </div>
            {candidateAiNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileOpen(false);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#5145E5] to-[#7C3AED] text-white shadow-sm'
                      : 'text-[#64748B] dark:text-slate-300 hover:bg-[#F7F8FF] dark:hover:bg-slate-800/70 hover:text-[#172033] dark:hover:text-white'
                  } ${collapsed ? 'justify-center px-2' : ''}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="flex-1 text-left truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        )}

        {userRole === 'candidate' && (
          <div className="pt-3 mt-3 border-t border-[#E7E9F4] dark:border-slate-800 space-y-1">
            <div
              className={`px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-500 ${
                collapsed ? 'text-center' : ''
              }`}
            >
              {collapsed ? '•' : 'Career Tools'}
            </div>

            <button
              onClick={() => {
                openInterviewScheduler();
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#64748B] dark:text-slate-300 hover:bg-[#F7F8FF] dark:hover:bg-slate-800/70 hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer ${
                collapsed ? 'justify-center px-2' : ''
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0 text-[#06B6D4]" />
              {!collapsed && <span className="flex-1 text-left truncate">Interviews</span>}
              {!collapsed && pendingInterviewsCount > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                  {pendingInterviewsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                openResumeBuilder();
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#64748B] dark:text-slate-300 hover:bg-[#F7F8FF] dark:hover:bg-slate-800/70 hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer ${
                collapsed ? 'justify-center px-2' : ''
              }`}
            >
              <FileText className="w-4 h-4 shrink-0 text-[#5145E5]" />
              {!collapsed && <span className="flex-1 text-left truncate">Resume Builder</span>}
            </button>

            <button
              onClick={() => {
                openNotificationsModal();
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#64748B] dark:text-slate-300 hover:bg-[#F7F8FF] dark:hover:bg-slate-800/70 hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer ${
                collapsed ? 'justify-center px-2' : ''
              }`}
            >
              <Bell className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="flex-1 text-left truncate">Notifications</span>}
              {!collapsed && unreadNotificationsCount > 0 && (
                <span className="text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-md bg-[#5145E5] text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Bottom User & Sign Out */}
      <div className="p-3 border-t border-[#E7E9F4] dark:border-slate-800 space-y-2">
        {userRole === 'candidate' && (
          <div
            onClick={() => {
              setActiveTab('profile');
              setMobileOpen(false);
            }}
            className={`flex items-center gap-3 p-2 rounded-xl hover:bg-[#F7F8FF] dark:hover:bg-slate-800/70 transition-colors cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-full overflow-hidden bg-indigo-50 dark:bg-indigo-950/60 border border-[#E7E9F4] dark:border-slate-700 flex items-center justify-center shrink-0">
              {candidateProfile.avatarUrl ? (
                <img src={candidateProfile.avatarUrl} alt={candidateProfile.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs font-bold text-[#5145E5] dark:text-indigo-300">
                  {candidateProfile.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#172033] dark:text-white truncate">
                  {candidateProfile.name}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                  {candidateProfile.headline || candidateProfile.email}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          onClick={openLogoutModal}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block shrink-0 relative z-30 h-screen sticky top-0">
        {sidebarContent}
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  Bookmark,
  FileCheck2,
  Settings,
  LogOut,
  ChevronDown,
  Calendar,
  Bot,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { AuthUser, CandidateProfile, Opportunity } from '../types';

interface TopNavbarProps {
  onOpenMobileMenu: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  authUser: AuthUser;
  candidateProfile: CandidateProfile;
  unreadNotificationsCount: number;
  savedJobsCount: number;
  applicationsCount: number;
  profileCompletionPercentage: number;
  onOpenNotifications: () => void;
  onOpenApplications: () => void;
  onOpenProfile: () => void;
  onOpenSavedJobs: () => void;
  onOpenAiAssistant: () => void;
  onOpenSettings: () => void;
  onOpenLogout: () => void;
  onOpenScheduler: () => void;
  onOpenAdmin: () => void;
  pendingInterviewsCount: number;
  opportunities: Opportunity[];
  onSelectOpportunity: (opp: Opportunity) => void;
  onSearchSubmit: (query: string) => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  authUser,
  candidateProfile,
  unreadNotificationsCount,
  savedJobsCount,
  applicationsCount,
  profileCompletionPercentage,
  onOpenNotifications,
  onOpenApplications,
  onOpenProfile,
  onOpenSavedJobs,
  onOpenAiAssistant,
  onOpenSettings,
  onOpenLogout,
  onOpenScheduler,
  onOpenAdmin,
  pendingInterviewsCount,
  opportunities,
  onSelectOpportunity,
  onSearchSubmit,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matchingSuggestions = searchQuery.trim()
    ? opportunities
        .filter(
          (opp) =>
            opp.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            opp.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
            opp.requiredSkills.some((s) => s.toLowerCase().includes(searchQuery.toLowerCase()))
        )
        .slice(0, 5)
    : [];

  return (
    <header className="sticky top-0 z-30 w-full h-16 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl text-[#64748B] hover:text-[#1E293B] dark:text-slate-400 dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden md:flex items-center gap-2 text-xs">
          <span className="font-bold text-[#1E293B] dark:text-white">
            {authUser.role === 'admin' ? 'Admin Workspace' : 'Candidate Portal'}
          </span>
          <span className="text-[#CBD5E1] dark:text-slate-700">|</span>
          <span className="text-[#64748B] dark:text-slate-400">SQLite + AI Engine</span>
        </div>
      </div>

      {/* Search */}
      <div ref={searchRef} className="flex-1 max-w-xl relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 absolute left-3.5 text-[#64748B] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchDropdownOpen(e.target.value.trim().length > 0);
            }}
            onFocus={() => {
              if (searchQuery.trim()) setSearchDropdownOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onSearchSubmit(searchQuery);
                setSearchDropdownOpen(false);
              }
            }}
            placeholder="Search jobs, internships, companies, or skills..."
            className="w-full pl-9 pr-14 py-2 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] dark:bg-slate-900 text-[#1E293B] dark:text-slate-100 placeholder-[#64748B] border border-[#E2E8F0] dark:border-slate-700 focus:outline-none focus:border-[#4F46E5] transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSearchDropdownOpen(false);
              }}
              className="absolute right-3 text-xs text-[#64748B] hover:text-[#1E293B] dark:hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {searchDropdownOpen && matchingSuggestions.length > 0 && (
          <div className="absolute top-full mt-2 left-0 right-0 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-50">
            <div className="px-3 py-2 border-b border-[#E2E8F0] dark:border-slate-800 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider flex justify-between">
              <span>Quick Matches ({matchingSuggestions.length})</span>
              <button
                onClick={() => {
                  onSearchSubmit(searchQuery);
                  setSearchDropdownOpen(false);
                }}
                className="text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Explore All
              </button>
            </div>
            <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {matchingSuggestions.map((opp) => (
                <button
                  key={opp.id}
                  onClick={() => {
                    onSelectOpportunity(opp);
                    setSearchDropdownOpen(false);
                  }}
                  className="w-full p-3 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/70 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0"
                      style={{ backgroundColor: opp.companyColor || '#4F46E5' }}
                    >
                      {opp.companyLogoText}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1E293B] dark:text-white truncate">
                        {opp.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                        {opp.company} · {opp.location} · {opp.compensation.amount}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[#0EA5A4] capitalize shrink-0">
                    {opp.type}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Action Cluster */}
      <div className="flex items-center gap-2 shrink-0">
        {authUser.role !== 'admin' && (
          <>
            <button
              onClick={onOpenAiAssistant}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#4F46E5] dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Copilot</span>
            </button>

            <button
              onClick={onOpenScheduler}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#1E293B] dark:text-slate-200 bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#0EA5A4]" />
              <span>Interviews</span>
              {pendingInterviewsCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>
          </>
        )}

        <button
          onClick={onToggleTheme}
          className="p-2 rounded-xl text-[#64748B] hover:text-[#1E293B] dark:text-slate-300 dark:hover:text-white bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 transition-colors cursor-pointer"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#4F46E5]" />}
        </button>

        {authUser.role !== 'admin' && (
          <button
            onClick={onOpenNotifications}
            className="relative p-2 rounded-xl text-[#64748B] hover:text-[#1E293B] dark:text-slate-300 dark:hover:text-white bg-[#F8FAFC] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 transition-colors cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#4F46E5] text-white text-[10px] font-bold tabular-nums">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        )}

        {/* User Menu */}
        <div ref={profileRef} className="relative">
          <button
            onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
            className="flex items-center gap-2 p-1 sm:pl-2 sm:pr-2.5 py-1 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full overflow-hidden bg-indigo-50 dark:bg-indigo-950/60 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center shrink-0">
              {candidateProfile.avatarUrl ? (
                <img src={candidateProfile.avatarUrl} alt={authUser.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-[11px] font-bold text-[#4F46E5] dark:text-indigo-300">
                  {authUser.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-[#1E293B] dark:text-slate-200 max-w-[110px] truncate">
              {authUser.name.split(' ')[0]}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
          </button>

          {profileDropdownOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-xl p-2 z-50">
              <div className="px-3 py-2.5 border-b border-[#E2E8F0] dark:border-slate-800 mb-1">
                <div className="text-xs font-bold text-[#1E293B] dark:text-white truncate">{authUser.name}</div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">{authUser.email}</div>
                {authUser.role !== 'admin' && (
                  <div className="mt-2">
                    <div className="flex justify-between text-[10px] text-[#64748B] mb-1">
                      <span>Profile Readiness</span>
                      <span className="font-bold text-[#4F46E5] tabular-nums">{profileCompletionPercentage}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4F46E5]"
                        style={{ width: `${profileCompletionPercentage}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-0.5">
                {authUser.role === 'admin' ? (
                  <button
                    onClick={() => {
                      onOpenAdmin();
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#4F46E5]" />
                    <span>Admin Dashboard</span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        onOpenProfile();
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <User className="w-4 h-4 text-[#4F46E5]" />
                      <span>Profile &amp; Resume</span>
                    </button>

                    <button
                      onClick={() => {
                        onOpenSavedJobs();
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bookmark className="w-4 h-4 text-[#0EA5A4]" />
                        <span>Saved Opportunities</span>
                      </span>
                      <span className="text-[11px] font-bold tabular-nums text-[#64748B]">{savedJobsCount}</span>
                    </button>

                    <button
                      onClick={() => {
                        onOpenApplications();
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <FileCheck2 className="w-4 h-4 text-[#4F46E5]" />
                        <span>My Applications</span>
                      </span>
                      <span className="text-[11px] font-bold tabular-nums text-[#64748B]">{applicationsCount}</span>
                    </button>
                  </>
                )}

                <button
                  onClick={() => {
                    onOpenSettings();
                    setProfileDropdownOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[#64748B]" />
                  <span>Settings</span>
                </button>
              </div>

              <div className="pt-1.5 mt-1 border-t border-[#E2E8F0] dark:border-slate-800">
                <button
                  onClick={() => {
                    onOpenLogout();
                    setProfileDropdownOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

import React, { useState } from 'react';
import { Sparkles, Briefcase, FileText, User, Bell, Menu, X, PlusCircle } from 'lucide-react';
import { CandidateProfile } from '../types';

interface NavbarProps {
  activeTab: 'home' | 'jobs' | 'internships' | 'recommendations' | 'resume' | 'profile';
  setActiveTab: (tab: 'home' | 'jobs' | 'internships' | 'recommendations' | 'resume' | 'profile') => void;
  openResumeBuilder: () => void;
  openApplicationsModal: () => void;
  openNotificationsModal: () => void;
  openPostJobModal: () => void;
  candidateProfile: CandidateProfile;
  applicationsCount: number;
  unreadNotificationsCount: number;
  savedJobsCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  openResumeBuilder,
  openApplicationsModal,
  openNotificationsModal,
  openPostJobModal,
  candidateProfile,
  applicationsCount,
  unreadNotificationsCount,
  savedJobsCount = 0,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (tab: 'home' | 'jobs' | 'internships' | 'recommendations' | 'resume' | 'profile') => {
    if (tab === 'resume') {
      openResumeBuilder();
    } else {
      setActiveTab(tab);
    }
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-[#0B1120]/85 border-b border-slate-800/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4 lg:gap-8">
          
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-2.5 text-left group focus:outline-none cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:shadow-blue-500/30 transition-shadow">
                <Briefcase className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold tracking-tight text-white flex items-center gap-1.5 whitespace-nowrap">
                  CareerOrbit <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-violet-400 font-extrabold text-xs uppercase px-1.5 py-0.5 rounded bg-blue-950/60 border border-blue-500/30">AI</span>
                </span>
                <span className="text-[10px] text-slate-400 font-medium tracking-wide">Jobs & Internships</span>
              </div>
            </button>
          </div>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2">
            <button
              onClick={() => handleNavClick('home')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'text-white bg-blue-600/20 text-blue-300 border border-blue-500/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              Home
            </button>
            <button
              onClick={() => handleNavClick('jobs')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'jobs'
                  ? 'text-white bg-blue-600/20 text-blue-300 border border-blue-500/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              Find Jobs
            </button>
            <button
              onClick={() => handleNavClick('internships')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'internships'
                  ? 'text-white bg-blue-600/20 text-blue-300 border border-blue-500/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              Internships
            </button>
            <button
              onClick={() => handleNavClick('recommendations')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'recommendations'
                  ? 'text-white bg-gradient-to-r from-blue-600/30 to-violet-600/30 text-cyan-300 border border-violet-500/40 shadow-sm shadow-violet-500/20'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              AI Recommendations
            </button>
            <button
              onClick={openResumeBuilder}
              className="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors text-slate-300 hover:text-white hover:bg-slate-800/50 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-blue-400" />
              Resume Builder
            </button>
            <button
              onClick={() => handleNavClick('profile')}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'profile'
                  ? 'text-white bg-blue-600/20 text-blue-300 border border-blue-500/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <User className="w-3.5 h-3.5 text-cyan-400" />
              <span>Profile</span>
            </button>
          </nav>

          {/* Zone 3: Actions & Notifications */}
          <div className="hidden sm:flex items-center gap-2.5 shrink-0">
            {/* Post Job / Recruiter quick action */}
            <button
              onClick={openPostJobModal}
              className="p-1.5 text-xs font-semibold rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors flex items-center gap-1 cursor-pointer"
              title="Post an opening (Recruiter)"
            >
              <PlusCircle className="w-4 h-4 text-cyan-400" />
              <span className="hidden xl:inline">Post Job</span>
            </button>

            {/* Notification Bell */}
            <button
              onClick={openNotificationsModal}
              className="relative p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
              )}
            </button>

            {/* Application Pipeline */}
            {applicationsCount > 0 && (
              <button
                onClick={openApplicationsModal}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-cyan-300 border border-cyan-500/30 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                title="View applied jobs & pipeline"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span>Apps ({applicationsCount})</span>
              </button>
            )}

            {/* Profile Avatar / Persona trigger */}
            <button
              onClick={() => handleNavClick('profile')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-blue-600 text-white border-blue-400 shadow-md shadow-blue-500/30'
                  : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-700'
              }`}
            >
              <div className="w-5 h-5 rounded-full overflow-hidden bg-blue-500/20 flex items-center justify-center shrink-0">
                {candidateProfile.avatarUrl ? (
                  <img src={candidateProfile.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-3.5 h-3.5 text-cyan-300" />
                )}
              </div>
              <span>{candidateProfile.name.split(' ')[0]}</span>
            </button>
          </div>

          {/* Mobile hamburger */}
          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={openNotificationsModal}
              className="relative p-2 rounded-lg text-slate-300 hover:text-white"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-violet-400" />
              )}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 focus:outline-none"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-slate-800 bg-[#0B1120]/95 backdrop-blur-xl px-4 py-4 space-y-2">
          <button
            onClick={() => handleNavClick('home')}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800"
          >
            Home
          </button>
          <button
            onClick={() => handleNavClick('jobs')}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800"
          >
            Find Jobs
          </button>
          <button
            onClick={() => handleNavClick('internships')}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800"
          >
            Internships
          </button>
          <button
            onClick={() => handleNavClick('recommendations')}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-cyan-300 hover:bg-slate-800 flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-violet-400" />
            AI Recommendations
          </button>
          <button
            onClick={() => { setMobileMenuOpen(false); openResumeBuilder(); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-blue-300 hover:bg-slate-800 flex items-center gap-2"
          >
            <FileText className="w-4 h-4 text-blue-400" />
            Resume Builder
          </button>
          <button
            onClick={() => handleNavClick('profile')}
            className="w-full text-left px-3 py-2 rounded-lg text-sm text-white hover:bg-slate-800 flex items-center gap-2"
          >
            <User className="w-4 h-4 text-cyan-400" />
            Profile & Settings
          </button>
          <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
            <button
              onClick={() => { setMobileMenuOpen(false); openPostJobModal(); }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 border border-slate-800 flex items-center gap-2"
            >
              <PlusCircle className="w-3.5 h-3.5 text-cyan-400" />
              <span>Post New Opportunity (Recruiter)</span>
            </button>
            {applicationsCount > 0 && (
              <button
                onClick={() => { setMobileMenuOpen(false); openApplicationsModal(); }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-cyan-300 bg-slate-800/80"
              >
                Track Applications ({applicationsCount})
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

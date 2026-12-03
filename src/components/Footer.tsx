import React from 'react';
import { Briefcase, ArrowUp, Github, Linkedin, ShieldCheck } from 'lucide-react';

interface FooterProps {
  onNavClick: (tab: 'home' | 'jobs' | 'internships' | 'recommendations' | 'resume') => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavClick }) => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative border-t border-[#E7E9F4] dark:border-slate-800/80 bg-white dark:bg-[#070B14] py-12 text-xs text-[#64748B] dark:text-slate-400 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#E7E9F4] dark:border-slate-800/60">
          
          {/* Brand info */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#5145E5] to-indigo-600 flex items-center justify-center text-white shadow-xs">
                <Briefcase className="w-4 h-4" />
              </div>
              <span className="text-sm font-bold text-[#172033] dark:text-white tracking-tight">
                CareerOrbit AI
              </span>
            </div>
            <p className="text-[#64748B] dark:text-slate-400 leading-relaxed max-w-sm">
              Job/Internship Portal with intelligent AI recommendation system. Connecting engineering and tech talent with verified opportunities across India.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#5145E5] dark:text-cyan-400" />
              <span>Verified Indian Startup & MNC Talent Pipeline</span>
            </div>
          </div>

          {/* Opportunities Links */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-bold text-[#172033] dark:text-white uppercase tracking-wider">
              Explore Opportunities
            </h4>
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => onNavClick('jobs')}
                  className="hover:text-[#5145E5] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Software Engineer Jobs
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavClick('internships')}
                  className="hover:text-[#5145E5] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  AI & Product Internships
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavClick('recommendations')}
                  className="hover:text-[#5145E5] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  AI Skill Match Engine
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavClick('resume')}
                  className="hover:text-[#5145E5] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  ATS Resume Builder
                </button>
              </li>
            </ul>
          </div>

          {/* Regional Tech Hubs */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs font-bold text-[#172033] dark:text-white uppercase tracking-wider">
              Key Indian Tech Hubs
            </h4>
            <div className="grid grid-cols-2 gap-2 text-[#64748B] dark:text-slate-400">
              <span>Bengaluru, Karnataka</span>
              <span>Gurgaon, Haryana</span>
              <span>Hyderabad, Telangana</span>
              <span>Pune, Maharashtra</span>
              <span>Mumbai, Maharashtra</span>
              <span>Remote (All India)</span>
            </div>
          </div>

        </div>

        {/* Bottom bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-[11px] text-[#64748B] dark:text-slate-400">
            © {new Date().getFullYear()} CareerOrbit AI · Job/Internship Portal with AI Recommendation System. All rights reserved.
          </div>

          <button
            onClick={scrollToTop}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-[#172033] dark:text-slate-300 hover:bg-[#F7F8FF] transition-colors cursor-pointer text-xs shadow-xs"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};

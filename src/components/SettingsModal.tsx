import React, { useState, useEffect } from 'react';
import { X, Settings, Sun, Moon, Check } from 'lucide-react';
import type { CandidateProfile } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  candidateProfile: CandidateProfile;
  onUpdatePreferences: (updated: Partial<CandidateProfile>) => Promise<void> | void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  candidateProfile,
  onUpdatePreferences,
}) => {
  const [notifApplications, setNotifApplications] = useState(true);
  const [notifRecommendations, setNotifRecommendations] = useState(true);
  const [notifRecruiters, setNotifRecruiters] = useState(true);
  const [openToWork, setOpenToWork] = useState(true);
  const [expectedSalary, setExpectedSalary] = useState(
    candidateProfile.expectedSalary || '₹16,00,000 - ₹22,00,000 / year'
  );
  const [expectedStipend, setExpectedStipend] = useState(
    candidateProfile.expectedStipend || '₹45,000 - ₹60,000 / month'
  );
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    setExpectedSalary(candidateProfile.expectedSalary || '₹16,00,000 - ₹22,00,000 / year');
    setExpectedStipend(candidateProfile.expectedStipend || '₹45,000 - ₹60,000 / month');
  }, [candidateProfile.expectedSalary, candidateProfile.expectedStipend]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdatePreferences({
        expectedSalary,
        expectedStipend,
      });
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="relative w-full max-w-xl bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 text-left flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] dark:border-slate-800 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-[#4F46E5] dark:text-indigo-400">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1E293B] dark:text-white">
                Account &amp; Preferences
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Customize theme, alerts, and candidate compensation expectations
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#64748B] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-1">
          {/* Appearance Section */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
              Display &amp; Appearance
            </h4>
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-[#1E293B] dark:text-white">Color Theme</div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">
                  {theme === 'dark' ? 'Slate Dark Theme Active' : 'Clean SaaS Light Theme Active (Default)'}
                </div>
              </div>

              <button
                onClick={onToggleTheme}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#1E293B] dark:text-slate-200 text-xs font-semibold hover:border-[#4F46E5] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span>Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[#4F46E5]" />
                    <span>Dark Mode</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Notifications Section */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
              Notification Preferences
            </h4>
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#1E293B] dark:text-white">
                    Application Status Updates
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                    Get alerted when an employer or admin updates your application stage
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={notifApplications}
                  onChange={(e) => setNotifApplications(e.target.checked)}
                  className="rounded text-[#4F46E5] focus:ring-indigo-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                <div>
                  <div className="text-xs font-bold text-[#1E293B] dark:text-white">
                    High AI Match Alerts
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                    Highlight openings matching 85%+ of your skill vector
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={notifRecommendations}
                  onChange={(e) => setNotifRecommendations(e.target.checked)}
                  className="rounded text-[#4F46E5] focus:ring-indigo-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
                <div>
                  <div className="text-xs font-bold text-[#1E293B] dark:text-white">
                    Interview Reminders
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                    Receive slot confirmation and pre-interview countdown notices
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={notifRecruiters}
                  onChange={(e) => setNotifRecruiters(e.target.checked)}
                  className="rounded text-[#4F46E5] focus:ring-indigo-500 w-4 h-4"
                />
              </label>
            </div>
          </div>

          {/* Compensation Expectations */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
              Compensation Expectations (INR ₹)
            </h4>
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1E293B] dark:text-slate-300 mb-1">
                  Expected Full-Time Salary (CTC / Year)
                </label>
                <input
                  type="text"
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E293B] dark:text-slate-300 mb-1">
                  Expected Internship Stipend (Per Month)
                </label>
                <input
                  type="text"
                  value={expectedStipend}
                  onChange={(e) => setExpectedStipend(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>
          </div>

          {/* Visibility */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
              Visibility
            </h4>
            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#1E293B] dark:text-white">Open to Opportunities</div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                  Allow verified partner companies to review your skill readiness
                </div>
              </div>
              <input
                type="checkbox"
                checked={openToWork}
                onChange={(e) => setOpenToWork(e.target.checked)}
                className="rounded text-[#4F46E5] focus:ring-indigo-500 w-4 h-4"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800 mt-5 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || savedSuccess}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#4F46E5] hover:bg-indigo-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {savedSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved!</span>
              </>
            ) : (
              <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

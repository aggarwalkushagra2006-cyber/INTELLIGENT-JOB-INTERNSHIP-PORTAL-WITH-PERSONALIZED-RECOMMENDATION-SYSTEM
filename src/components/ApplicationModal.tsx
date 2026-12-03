import React, { useState, useId } from 'react';
import { X, CheckCircle, FileText, Send, Upload, AlertCircle } from 'lucide-react';
import type { Opportunity, CandidateProfile } from '../types';

interface ApplicationModalProps {
  opportunity: Opportunity | null;
  candidateProfile: CandidateProfile;
  isOpen: boolean;
  onClose: () => void;
  onSubmitApplication: (payload: {
    opportunityId: string;
    resumeName: string;
    resumeDataUrl?: string;
    coverNote?: string;
  }) => Promise<void> | void;
}

export const ApplicationModal: React.FC<ApplicationModalProps> = ({
  opportunity,
  candidateProfile,
  isOpen,
  onClose,
  onSubmitApplication,
}) => {
  const defaultResumeName =
    candidateProfile.resumeFilename ||
    `${candidateProfile.name.replace(/\s+/g, '_')}_Resume.pdf`;

  const [coverNote, setCoverNote] = useState('');
  const [portfolioLink, setPortfolioLink] = useState(
    candidateProfile.githubUrl || candidateProfile.portfolioUrl || ''
  );
  const [resumeName, setResumeName] = useState(defaultResumeName);
  const [resumeDataUrl, setResumeDataUrl] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputId = useId();

  if (!isOpen || !opportunity) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Resume file must be under 4 MB.');
      return;
    }
    setErrorMsg(null);
    setResumeName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setResumeDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    const composedCoverNote = [
      coverNote.trim(),
      portfolioLink.trim() ? `Portfolio/GitHub: ${portfolioLink.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    try {
      await onSubmitApplication({
        opportunityId: opportunity.id,
        resumeName: resumeName || defaultResumeName,
        resumeDataUrl,
        coverNote: composedCoverNote,
      });
      setIsSubmitted(true);
      setTimeout(() => {
        setIsSubmitted(false);
        setCoverNote('');
        onClose();
      }, 1400);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0F1629] border border-[#E7E9F4] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 text-left">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-[#E7E9F4] dark:border-slate-800 mb-5">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
              style={{ backgroundColor: opportunity.companyColor }}
            >
              {opportunity.companyLogoText}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#172033] dark:text-white leading-tight">
                Apply for {opportunity.title}
              </h3>
              <div className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-2 mt-0.5">
                <span className="text-[#5145E5] dark:text-indigo-400 font-semibold">{opportunity.company}</span>
                <span>·</span>
                <span>{opportunity.location}</span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] dark:hover:text-white hover:bg-[#F7F8FF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close application modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSubmitted ? (
          <div className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-[#172033] dark:text-white">Application Submitted!</h4>
            <p className="text-xs text-[#64748B] dark:text-slate-300 max-w-xs mx-auto">
              Your application and resume have been saved to {opportunity.company}&apos;s hiring pipeline.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Compensation & Role snapshot */}
            <div className="p-3.5 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 flex items-center justify-between text-xs">
              <div>
                <span className="text-[#64748B] block text-[10px] uppercase font-semibold">
                  {opportunity.type === 'job' ? 'Annual Compensation' : 'Monthly Stipend'}
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 font-bold font-mono text-sm">
                  {opportunity.compensation.amount}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[#64748B] block text-[10px] uppercase font-semibold">Hiring Contact</span>
                <span className="text-[#172033] dark:text-slate-200 font-medium">
                  {opportunity.hrContact?.name || 'Talent Lead'}
                </span>
              </div>
            </div>

            {/* Applicant details */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#64748B] dark:text-slate-400 mb-1 font-medium">Applicant Name</label>
                <input
                  type="text"
                  disabled
                  value={candidateProfile.name}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-[#172033] dark:text-slate-300 opacity-90 cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-[#64748B] dark:text-slate-400 mb-1 font-medium">Email Address</label>
                <input
                  type="email"
                  disabled
                  value={candidateProfile.email}
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-[#172033] dark:text-slate-300 opacity-90 cursor-not-allowed"
                />
              </div>
            </div>

            {/* Attached Resume + Upload */}
            <div className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-[#5145E5] dark:text-indigo-400 shrink-0" />
                <span className="text-[#172033] dark:text-slate-200 font-medium truncate">
                  {resumeName}
                </span>
              </div>
              <label
                htmlFor={fileInputId}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5145E5] dark:text-indigo-300 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-700 cursor-pointer shrink-0 hover:bg-indigo-50"
              >
                <Upload className="w-3 h-3" />
                <span>Change File</span>
              </label>
              <input
                id={fileInputId}
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Portfolio / GitHub Link */}
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1 font-medium">
                Portfolio or GitHub Profile Link
              </label>
              <input
                type="text"
                value={portfolioLink}
                onChange={(e) => setPortfolioLink(e.target.value)}
                placeholder="github.com/your-username"
                className="w-full px-3 py-2 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white placeholder-[#64748B] focus:outline-none focus:border-[#5145E5]"
              />
            </div>

            {/* Cover Note */}
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1 font-medium">
                Quick Pitch / Cover Note (Optional)
              </label>
              <textarea
                rows={3}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder={`Briefly highlight your projects or experience relevant to ${opportunity.title}...`}
                className="w-full px-3 py-2 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5] placeholder-[#64748B]"
              />
            </div>

            {/* Submit Action */}
            <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E7E9F4] dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-[#64748B] hover:text-[#172033] dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-[#5145E5] hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Submitting...' : 'Submit Application'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

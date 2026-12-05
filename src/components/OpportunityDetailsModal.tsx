import React, { useState } from 'react';
import {
  X,
  MapPin,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Mail,
  Users,
  Briefcase,
  Bookmark,
  Flag,
  Check,
  Gift,
  ListChecks,
  BadgeCheck,
} from 'lucide-react';
import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../types';
import { calculateSkillMatch } from '../utils/recommendationEngine';
import { portalApi } from '../services/api';

interface OpportunityDetailsModalProps {
  opportunity: Opportunity | null;
  candidateProfile: CandidateProfile;
  recommendation?: RecommendationBreakdown | null;
  isOpen: boolean;
  isSaved: boolean;
  hasApplied: boolean;
  onClose: () => void;
  onApply: (opportunity: Opportunity) => void;
  onToggleSave: (opportunityId: string) => void;
  onAnalyzeWithAi: (opportunity: Opportunity) => void;
}

export const OpportunityDetailsModal: React.FC<OpportunityDetailsModalProps> = ({
  opportunity,
  candidateProfile,
  recommendation,
  isOpen,
  isSaved,
  hasApplied,
  onClose,
  onApply,
  onToggleSave,
  onAnalyzeWithAi,
}) => {
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Expired or already filled');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  if (!isOpen || !opportunity) return null;

  const match = recommendation || calculateSkillMatch(candidateProfile.skills || [], opportunity, candidateProfile);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    try {
      await portalApi.reportOpportunity(opportunity.id, reportReason, reportDetails);
      setReportSent(true);
      setTimeout(() => {
        setReportOpen(false);
        setReportSent(false);
        setReportDetails('');
      }, 1500);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#0F1629] border border-[#E7E9F4] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 sm:p-8 text-left my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-5 border-b border-[#E7E9F4] dark:border-slate-800 gap-4">
          <div className="flex items-start gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0"
              style={{ backgroundColor: opportunity.companyColor }}
            >
              {opportunity.companyLogoText}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                <span className="font-bold text-[#5145E5] dark:text-indigo-400">{opportunity.company}</span>
                {opportunity.companyVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <BadgeCheck className="w-3 h-3" />
                    Verified
                  </span>
                )}
                <span className="text-[#CBD5E1]">·</span>
                <span className="capitalize font-semibold text-[#06B6D4]">{opportunity.type}</span>
                <span className="text-[#CBD5E1]">·</span>
                <span className="text-[#64748B] dark:text-slate-400">{opportunity.workMode}</span>
                {opportunity.duration && (
                  <>
                    <span className="text-[#CBD5E1]">·</span>
                    <span className="font-mono font-semibold text-[#172033] dark:text-slate-300">
                      {opportunity.duration}
                    </span>
                  </>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[#172033] dark:text-white leading-tight">
                {opportunity.title}
              </h2>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-slate-400 mt-2">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#5145E5]" />
                  {opportunity.location}
                </span>
                <span className="flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5 text-[#06B6D4]" />
                  {opportunity.experienceLevel}
                </span>
                <span className="flex items-center gap-1 tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  {opportunity.openings} Openings · {opportunity.applicantsCount} Applicants
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onToggleSave(opportunity.id)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 border-[#5145E5] text-[#5145E5]'
                  : 'border-[#E7E9F4] dark:border-slate-700 text-[#64748B] hover:text-[#172033]'
              }`}
              title={isSaved ? 'Saved' : 'Save Bookmark'}
            >
              <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
            </button>
            <button
              onClick={() => setReportOpen(!reportOpen)}
              className="p-2 rounded-xl border border-[#E7E9F4] dark:border-slate-700 text-[#64748B] hover:text-rose-600 transition-colors cursor-pointer"
              title="Report opportunity"
            >
              <Flag className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-[#64748B] hover:text-[#172033] dark:hover:text-white hover:bg-[#F7F8FF] dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto py-5 space-y-6 pr-1">
          {/* Report Form (if opened) */}
          {reportOpen && (
            <form
              onSubmit={handleSubmitReport}
              className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-3"
            >
              <div className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center justify-between">
                <span>Report Listing Issue</span>
                {reportSent && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <Check className="w-3.5 h-3.5" /> Submitted to Admin
                  </span>
                )}
              </div>
              {reportError && <div className="text-xs text-rose-700">{reportError}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800"
                >
                  <option value="Expired or already filled">Expired or already filled</option>
                  <option value="Inaccurate salary / stipend">Inaccurate salary / stipend</option>
                  <option value="Spam or misleading posting">Spam or misleading posting</option>
                  <option value="Broken application details">Broken application details</option>
                </select>
                <input
                  type="text"
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Optional context for moderators..."
                  className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#64748B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          )}

          {/* Compensation & 3-Factor AI Compatibility */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800">
              <div className="text-[11px] uppercase tracking-wider text-[#64748B] font-semibold mb-1">
                {opportunity.type === 'job' ? 'Annual Compensation' : 'Monthly Stipend'}
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-[#172033] dark:text-white font-mono">
                {opportunity.compensation.amount}
              </div>
              <div className="text-[11px] text-[#64748B] mt-1">
                Posted {opportunity.postedDate} · {opportunity.employmentType || (opportunity.type === 'job' ? 'Full-Time' : 'Internship')}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-[#5145E5] dark:text-indigo-300 font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Match Score</span>
                </span>
                <span className="text-lg font-extrabold text-[#5145E5] dark:text-indigo-300 tabular-nums">
                  {match.score}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <span className="text-[#64748B] block">Skills</span>
                  <strong className="text-[#172033] dark:text-white tabular-nums">{match.skillOverlapScore}%</strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">TF-IDF</span>
                  <strong className="text-[#172033] dark:text-white tabular-nums">{match.tfidfScore}%</strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">Preference</span>
                  <strong className="text-[#172033] dark:text-white tabular-nums">{match.preferenceScore}%</strong>
                </div>
              </div>
              <p className="text-xs text-[#172033] dark:text-slate-300 leading-snug">{match.explanation}</p>
            </div>
          </div>

          {/* Role Overview */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">Role Overview</h3>
            <p className="text-sm text-[#172033] dark:text-slate-300 leading-relaxed">{opportunity.description}</p>
          </div>

          {/* Responsibilities */}
          {opportunity.keyResponsibilities?.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Key Responsibilities
              </h3>
              <ul className="space-y-2 text-sm text-[#172033] dark:text-slate-300">
                {opportunity.keyResponsibilities.map((resp, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#5145E5] shrink-0 mt-0.5" />
                    <span>{resp}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Requirements */}
          {opportunity.requirements && opportunity.requirements.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2 flex items-center gap-1.5">
                <ListChecks className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>Qualifications &amp; Requirements</span>
              </h3>
              <ul className="space-y-1.5 text-sm text-[#172033] dark:text-slate-300">
                {opportunity.requirements.map((req, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#06B6D4] mt-2 shrink-0" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Skills Match */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2.5">
              Required Skills Breakdown
            </h3>
            <div className="flex flex-wrap gap-2">
              {opportunity.requiredSkills.map((skill) => {
                const isMatched = match.matchingSkills.includes(skill);
                return (
                  <span
                    key={skill}
                    className={`text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 border ${
                      isMatched
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 font-semibold'
                        : 'bg-[#F7F8FF] dark:bg-slate-900 text-[#172033] dark:text-slate-300 border-[#E7E9F4] dark:border-slate-700'
                    }`}
                  >
                    {isMatched ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-[#64748B]" />
                    )}
                    <span>{skill}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Benefits */}
          {opportunity.benefits && opportunity.benefits.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2 flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-[#5145E5]" />
                <span>Perks &amp; Benefits</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {opportunity.benefits.map((b, idx) => (
                  <span
                    key={idx}
                    className="text-xs px-3 py-1.5 rounded-lg bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-[#172033] dark:text-slate-300"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Hiring Contact */}
          {opportunity.hrContact && (
            <div className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-[#E7E9F4] dark:border-slate-700 flex items-center justify-center text-sm font-bold text-[#5145E5]">
                  {opportunity.hrContact.name.charAt(0)}
                </div>
                <div>
                  <div className="text-sm font-bold text-[#172033] dark:text-white">{opportunity.hrContact.name}</div>
                  <div className="text-xs text-[#64748B]">
                    {opportunity.hrContact.role} · {opportunity.company}
                  </div>
                </div>
              </div>
              <a
                href={`mailto:${opportunity.hrContact.email}`}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-xs font-semibold text-[#5145E5] dark:text-indigo-300 flex items-center gap-1.5 w-fit"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{opportunity.hrContact.email}</span>
              </a>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-[#E7E9F4] dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => {
              onClose();
              onAnalyzeWithAi(opportunity);
            }}
            className="px-4 py-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-[#06B6D4] dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Interview Prep</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#172033] dark:hover:text-white cursor-pointer"
            >
              Close
            </button>
            {hasApplied ? (
              <button
                disabled
                className="px-6 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold"
              >
                Already Applied
              </button>
            ) : (
              <button
                onClick={() => {
                  onClose();
                  onApply(opportunity);
                }}
                className="px-6 py-2.5 rounded-xl bg-[#5145E5] hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Apply Now
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

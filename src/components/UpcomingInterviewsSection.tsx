import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Video,
  ChevronRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  PlusCircle,
  RefreshCw,
  CalendarPlus,
  Check,
  Building2,
  User,
  ArrowUpRight
} from 'lucide-react';
import { ScheduledInterview, InterviewSlot } from '../types';
import { generateGoogleCalendarUrl } from '../utils/calendarExport';
import { InterviewCountdownTimer } from './InterviewCountdownTimer';
import { getInterviewTargetTimestamp } from '../utils/interviewCountdown';

interface UpcomingInterviewsSectionProps {
  interviews: ScheduledInterview[];
  onOpenScheduler: (interviewId?: string) => void;
  onOpenNewScheduleModal: () => void;
  onQuickConfirmSlot: (interviewId: string, slot: InterviewSlot) => void;
}

export const UpcomingInterviewsSection: React.FC<UpcomingInterviewsSectionProps> = ({
  interviews,
  onOpenScheduler,
  onOpenNewScheduleModal,
  onQuickConfirmSlot,
}) => {
  // Track inline slot selections for pending interviews on dashboard
  const [selectedQuickSlots, setSelectedQuickSlots] = useState<Record<string, string>>({});
  const [justConfirmedId, setJustConfirmedId] = useState<string | null>(null);

  const pendingCount = interviews.filter((i) => i.status === 'Pending Slot').length;
  const scheduledCount = interviews.filter((i) => i.status === 'Scheduled').length;

  const nextScheduled = interviews
    .filter((i) => i.status === 'Scheduled')
    .sort((a, b) => getInterviewTargetTimestamp(a) - getInterviewTargetTimestamp(b))[0];

  const handleSelectSlot = (interviewId: string, slotId: string) => {
    setSelectedQuickSlots((prev) => ({ ...prev, [interviewId]: slotId }));
  };

  const handleConfirm = (interview: ScheduledInterview) => {
    const slotId = selectedQuickSlots[interview.id];
    if (!slotId) return;
    const slot = interview.availableSlots.find((s) => s.id === slotId);
    if (!slot) return;

    onQuickConfirmSlot(interview.id, slot);
    setJustConfirmedId(interview.id);
    setTimeout(() => setJustConfirmedId(null), 3000);
  };

  return (
    <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 shadow-xs space-y-4">
      {/* SECTION HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E7E9F4] dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-8 h-8 rounded-xl bg-indigo-50/70 dark:bg-blue-950/60 border border-[#E7E9F4] dark:border-blue-800 flex items-center justify-center text-[#5145E5] dark:text-blue-400 shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#172033] dark:text-white flex items-center gap-2 flex-wrap">
              <span>Upcoming Interviews & Scheduling</span>
              {pendingCount > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1 animate-pulse">
                  <AlertCircle className="w-3 h-3 text-amber-600" />
                  <span>{pendingCount} Slot Action Required</span>
                </span>
              )}
              {nextScheduled && (
                <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50/70 dark:bg-blue-950/60 border border-[#E7E9F4] dark:border-blue-800 text-[11px] font-medium text-[#5145E5] dark:text-blue-300">
                  <span className="font-bold text-[#172033] dark:text-slate-200">Next: {nextScheduled.company}</span>
                  <InterviewCountdownTimer interview={nextScheduled} variant="compact" />
                </div>
              )}
            </h2>
          </div>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 pl-10">
            Live candidate screening rounds, interviewer slot reservations, and direct video links
          </p>
        </div>

        <div className="flex items-center gap-2.5 pl-10 sm:pl-0">
          <button
            onClick={() => onOpenScheduler()}
            className="text-xs font-semibold text-[#5145E5] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Full Scheduler ({interviews.length})</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onOpenNewScheduleModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#5145E5] hover:bg-blue-700 shadow-xs transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Book Mock / Round</span>
          </button>
        </div>
      </div>

      {/* INTERVIEWS LIST */}
      {interviews.length === 0 ? (
        <div className="p-8 text-center bg-[#F7F8FF] dark:bg-slate-950/40 rounded-xl border border-dashed border-[#E7E9F4] dark:border-slate-800 space-y-2">
          <Calendar className="w-8 h-8 text-[#64748B] mx-auto" />
          <p className="text-sm font-semibold text-[#172033] dark:text-slate-300">
            No interviews scheduled at this time
          </p>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Once companies review your job applications, their interview invitations and slot options will appear here.
          </p>
          <button
            onClick={onOpenNewScheduleModal}
            className="mt-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#5145E5] hover:bg-blue-700 cursor-pointer shadow-xs"
          >
            Schedule AI Mock Interview
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {interviews.map((interview) => {
            const isPending = interview.status === 'Pending Slot';
            const currentSelectedSlotId = selectedQuickSlots[interview.id] || (isPending ? interview.availableSlots[0]?.id : '');
            const selectedSlotObj = interview.availableSlots.find((s) => s.id === currentSelectedSlotId);
            const isJustConfirmed = justConfirmedId === interview.id;

            return (
              <div
                key={interview.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  isPending
                    ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-300/80 dark:border-amber-800/80 shadow-xs'
                    : 'bg-white dark:bg-slate-950/60 border-[#E7E9F4] dark:border-slate-800 hover:border-[#5145E5] dark:hover:border-blue-700 shadow-xs'
                }`}
              >
                {/* Upper row: Company, role, round & status */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-xs"
                      style={{ backgroundColor: interview.companyColor || '#5145E5' }}
                    >
                      {interview.companyLogoText}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#172033] dark:text-white">
                          {interview.company}
                        </span>
                        <span className="text-[#64748B]">•</span>
                        <span className="text-xs font-medium text-[#64748B] dark:text-slate-300">
                          {interview.opportunityTitle}
                        </span>
                      </div>

                      <h3 className="text-sm font-extrabold text-[#5145E5] dark:text-blue-300 mt-0.5">
                        {interview.roundName}
                      </h3>

                      <div className="text-xs text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-2 mt-1">
                        <span className="flex items-center gap-1 font-medium text-[#172033] dark:text-slate-300">
                          <User className="w-3.5 h-3.5 text-[#5145E5] dark:text-blue-400" />
                          {interview.interviewer.name} ({interview.interviewer.role})
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {interview.durationMinutes || 45} mins
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status & Countdown Badges */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                    {!isPending && (
                      <InterviewCountdownTimer interview={interview} variant="badge" />
                    )}
                    <span className={`text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 border ${
                      isPending
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200 border-amber-300 dark:border-amber-700'
                        : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${isPending ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                      {isJustConfirmed ? 'Slot Confirmed!' : isPending ? 'Action: Pick Time Slot' : 'Confirmed'}
                    </span>
                  </div>
                </div>

                {/* MIDDLE ROW: INTERACTIVE SLOT SELECTION (If Pending Slot) */}
                {isPending ? (
                  <div className="mt-4 pt-3.5 border-t border-amber-200/60 dark:border-amber-800/40 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-xs font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-600" />
                        <span>Select your time slot to confirm with the hiring team:</span>
                      </div>
                      <button
                        onClick={() => onOpenScheduler(interview.id)}
                        className="text-[11px] font-bold text-[#5145E5] dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <span>View All Slots / Calendar</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Inline Quick Slot Chips */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                      {interview.availableSlots.slice(0, 4).map((slot) => {
                        const isSelected = slot.id === currentSelectedSlotId;

                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => handleSelectSlot(interview.id, slot.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? 'bg-[#5145E5] text-white border-[#5145E5] shadow-xs ring-2 ring-blue-400/30 font-semibold'
                                : 'bg-white dark:bg-slate-900 border-[#E7E9F4] dark:border-slate-800 text-[#172033] dark:text-slate-200 hover:border-[#5145E5] dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold truncate">
                                {slot.dateLabel}
                              </span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                            </div>
                            <div className={`text-[10px] mt-1 ${isSelected ? 'text-blue-100' : 'text-[#64748B] dark:text-slate-400'}`}>
                              {slot.time.split(' IST')[0]}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Confirm CTA */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <div className="text-xs text-[#64748B] dark:text-slate-400">
                        {selectedSlotObj && (
                          <span>
                            Selected: <strong className="text-[#172033] dark:text-white">{selectedSlotObj.dateLabel}</strong> at <strong className="text-[#172033] dark:text-white">{selectedSlotObj.time}</strong>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenScheduler(interview.id)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-xl text-[#5145E5] dark:text-blue-300 bg-indigo-50/70 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-[#E7E9F4] dark:border-blue-800 transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#5145E5] dark:text-blue-400" />
                          <span>Prep Tips & Details</span>
                        </button>

                        <button
                          type="button"
                          disabled={!currentSelectedSlotId}
                          onClick={() => handleConfirm(interview)}
                          className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-[#5145E5] hover:bg-blue-700 shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm Selected Slot</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* MIDDLE ROW: CONFIRMED TIME, COUNTDOWN & ACTIONS */
                  <div className="mt-3.5 pt-3.5 border-t border-[#E7E9F4] dark:border-slate-800/80 space-y-3">
                    {/* Urgency Countdown Timer */}
                    <InterviewCountdownTimer
                      interview={interview}
                      variant="detailed"
                      onPrepClick={() => onOpenScheduler(interview.id)}
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
                      <div className="flex items-center gap-3 text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-[#172033] dark:text-white">
                          <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>{interview.selectedDate}</span>
                        </div>
                      <span className="text-[#E7E9F4] dark:text-slate-700">•</span>
                      <div className="flex items-center gap-1.5 font-semibold text-[#5145E5] dark:text-blue-400">
                        <Clock className="w-4 h-4" />
                        <span>{interview.selectedTime}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => onOpenScheduler(interview.id)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#5145E5] dark:text-blue-300 bg-indigo-50/70 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-[#E7E9F4] dark:border-blue-800 transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#5145E5] dark:text-blue-400" />
                        <span>Prep Tips / Reschedule</span>
                      </button>

                      <a
                        href={generateGoogleCalendarUrl(interview)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-xl text-[#64748B] dark:text-slate-400 hover:text-[#5145E5] dark:hover:text-blue-400 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 transition-colors cursor-pointer"
                        title="Add to Google Calendar"
                      >
                        <CalendarPlus className="w-4 h-4" />
                      </a>

                      <a
                        href={interview.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-all cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Join Call</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

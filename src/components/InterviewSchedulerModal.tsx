import React, { useState, useMemo } from 'react';
import {
  X,
  Calendar,
  Clock,
  Video,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Building2,
  User,
  Sparkles,
  CalendarPlus,
  Share2,
  Copy,
  Check,
  ChevronRight,
  RefreshCw,
  HelpCircle,
  Laptop,
  CheckSquare,
  Square,
  ArrowRight,
  Info,
} from 'lucide-react';
import { ScheduledInterview, InterviewSlot, Application } from '../types';
import { generateGoogleCalendarUrl, downloadIcsCalendar } from '../utils/calendarExport';
import { InterviewPreparationTips } from './InterviewPreparationTips';
import { InterviewCountdownTimer } from './InterviewCountdownTimer';

interface InterviewSchedulerModalProps {
  isOpen: boolean;
  onClose: () => void;
  interviews: ScheduledInterview[];
  applications: Application[];
  activeInterviewId?: string | null;
  onConfirmSlot: (interviewId: string, slot: InterviewSlot) => void;
  onScheduleNewInterview: (newInterview: ScheduledInterview) => void;
  onCancelInterview?: (interviewId: string) => void;
}

export const InterviewSchedulerModal: React.FC<InterviewSchedulerModalProps> = ({
  isOpen,
  onClose,
  interviews,
  applications,
  activeInterviewId = null,
  onConfirmSlot,
  onScheduleNewInterview,
  onCancelInterview,
}) => {
  // Navigation tabs within scheduler: 'manage' | 'book_new'
  const [activeTab, setActiveTab] = useState<'manage' | 'book_new'>('manage');

  // Currently selected interview to review or pick slot for
  const [selectedInterviewId, setSelectedInterviewId] = useState<string>(() => {
    if (activeInterviewId) return activeInterviewId;
    const pending = interviews.find((i) => i.status === 'Pending Slot');
    return pending ? pending.id : interviews[0]?.id || '';
  });

  // Track if user is in "rescheduling" mode for an already scheduled interview
  const [isRescheduling, setIsRescheduling] = useState<boolean>(false);

  // Selected date filter in slot picker
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');

  // Copy meeting link state
  const [copiedLink, setCopiedLink] = useState(false);

  // Success toast / confirmation message
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(null);

  // Preparation checklist items
  const [checkedChecklist, setCheckedChecklist] = useState<Record<string, boolean>>({
    'chk-1': true,
    'chk-2': false,
    'chk-3': false,
    'chk-4': false,
  });

  // Book new interview form state
  const [newCompany, setNewCompany] = useState<string>('CareerOrbit AI Mock Interview');
  const [newRole, setNewRole] = useState<string>('Full-Stack Engineer Evaluation');
  const [newRoundType, setNewRoundType] = useState<ScheduledInterview['roundType']>('AI Mock Screening');
  const defaultTomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const [newSelectedDate, setNewSelectedDate] = useState<string>(defaultTomorrow);
  const [newSelectedTime, setNewSelectedTime] = useState<string>('02:00 PM - 02:45 PM IST');
  const [newInterviewerName, setNewInterviewerName] = useState<string>('CareerOrbit AI Technical Evaluator');

  // Sync selectedInterviewId when activeInterviewId prop changes
  React.useEffect(() => {
    if (activeInterviewId) {
      setSelectedInterviewId(activeInterviewId);
    }
  }, [activeInterviewId]);

  const currentInterview = useMemo(() => {
    return interviews.find((i) => i.id === selectedInterviewId) || interviews[0];
  }, [interviews, selectedInterviewId]);

  // Unique dates from current interview's available slots
  const availableDates = useMemo(() => {
    if (!currentInterview || !currentInterview.availableSlots) return [];
    const dateMap = new Map<string, string>();
    currentInterview.availableSlots.forEach((slot) => {
      if (!dateMap.has(slot.date)) {
        dateMap.set(slot.date, slot.dateLabel);
      }
    });
    return Array.from(dateMap.entries()).map(([date, dateLabel]) => ({ date, dateLabel }));
  }, [currentInterview]);

  // Set default selected date when current interview changes
  React.useEffect(() => {
    if (availableDates.length > 0 && (!selectedDate || !availableDates.some((d) => d.date === selectedDate))) {
      setSelectedDate(availableDates[0].date);
      setSelectedSlotId('');
    }
  }, [availableDates, selectedDate]);

  // Slots for the selected date
  const filteredSlots = useMemo(() => {
    if (!currentInterview || !currentInterview.availableSlots) return [];
    return currentInterview.availableSlots.filter((s) => s.date === selectedDate);
  }, [currentInterview, selectedDate]);

  if (!isOpen) return null;

  const handleSlotSelect = (slot: InterviewSlot) => {
    setSelectedSlotId(slot.id);
  };

  const handleConfirmSelectedSlot = () => {
    if (!currentInterview || !selectedSlotId) return;
    const slot = currentInterview.availableSlots.find((s) => s.id === selectedSlotId);
    if (!slot) return;

    onConfirmSlot(currentInterview.id, slot);
    setIsRescheduling(false);
    setConfirmationNotice(`Slot confirmed for ${slot.dateLabel} at ${slot.time}! Google Meet link updated.`);
    setTimeout(() => {
      setConfirmationNotice(null);
    }, 4500);
  };

  const handleCopyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const toggleChecklist = (id: string) => {
    setCheckedChecklist((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateNewInterview = (e: React.FormEvent) => {
    e.preventDefault();
    const newId = `int-user-${Date.now()}`;
    const parsedDate = new Date(`${newSelectedDate}T14:00:00`);
    const targetTs = !isNaN(parsedDate.getTime()) ? parsedDate.getTime() : Date.now() + 24 * 3600 * 1000;

    const created: ScheduledInterview = {
      id: newId,
      opportunityTitle: newRole,
      company: newCompany,
      companyLogoText: newCompany.slice(0, 2).toUpperCase(),
      companyColor: '#5145E5',
      roundName: `${newRoundType}: In-Depth Technical & Coding Screening`,
      roundType: newRoundType,
      status: 'Scheduled',
      selectedDate: newSelectedDate,
      selectedTime: newSelectedTime,
      targetTimestamp: targetTs,
      interviewer: {
        name: newInterviewerName,
        role: 'Senior Technical Evaluator',
        email: 'evaluations@careerorbit.ai',
      },
      meetingPlatform: 'Google Meet',
      meetingLink: `https://meet.google.com/orb-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 6)}`,
      durationMinutes: 45,
      notes: 'Scheduled by candidate. Interactive live coding room and audio bridge enabled.',
      preparationTips: [
        'Practice live technical problem solving on a clean canvas.',
        'Review core algorithmic complexity (Big-O time and space).',
        'Have 2 questions ready regarding tech stack and engineering culture.',
      ],
      availableSlots: [
        {
          id: `slot-new-1`,
          date: newSelectedDate,
          dateLabel: newSelectedDate,
          time: newSelectedTime,
          period: 'Afternoon',
          available: true,
          popularityTag: 'Recommended',
        },
      ],
    };

    onScheduleNewInterview(created);
    setSelectedInterviewId(created.id);
    setActiveTab('manage');
    setConfirmationNotice(`New ${newRoundType} scheduled successfully! Calendar invite ready.`);
    setTimeout(() => setConfirmationNotice(null), 4500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-[#0F1629] border border-[#E7E9F4] dark:border-slate-800 shadow-2xl overflow-hidden text-[#172033] dark:text-slate-100"
        role="dialog"
        aria-modal="true"
      >
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-[#E7E9F4] dark:border-slate-800 bg-white dark:bg-[#0B1222]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50/70 dark:bg-blue-950/60 border border-[#E7E9F4] dark:border-blue-800 flex items-center justify-center text-[#5145E5] dark:text-blue-400 shrink-0 shadow-xs">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-[#172033] dark:text-white tracking-tight">
                  Interview Scheduler
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50/70 text-[#5145E5] dark:bg-blue-900/60 dark:text-blue-300 border border-[#E7E9F4] dark:border-blue-800">
                  Live Sync
                </span>
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Reserve slots with hiring teams, reschedule upcoming rounds, and sync to your calendar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-[#64748B] hover:text-[#172033] dark:hover:text-slate-200 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* NOTIFICATION BANNER (if confirmed) */}
        {confirmationNotice && (
          <div className="px-6 py-2.5 bg-emerald-50 dark:bg-emerald-950/60 border-b border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-3 animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{confirmationNotice}</span>
            </div>
            <button 
              onClick={() => setConfirmationNotice(null)}
              className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TOP TAB CONTROLS */}
        <div className="px-6 pt-3 pb-2 bg-[#F7F8FF] dark:bg-slate-900/60 border-b border-[#E7E9F4] dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('manage')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'manage'
                  ? 'bg-white dark:bg-slate-800 text-[#5145E5] dark:text-blue-400 shadow-xs border border-[#E7E9F4] dark:border-slate-700'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              My Interviews & Pending Slots ({interviews.length})
            </button>
            <button
              onClick={() => setActiveTab('book_new')}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'book_new'
                  ? 'bg-white dark:bg-slate-800 text-[#5145E5] dark:text-blue-400 shadow-xs border border-[#E7E9F4] dark:border-slate-700'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#5145E5] dark:text-blue-400" />
              <span>Schedule New Mock / Interview</span>
            </button>
          </div>

          <div className="text-[11px] text-[#64748B] dark:text-slate-400 hidden sm:block">
            All times in <strong>Indian Standard Time (IST, GMT+5:30)</strong>
          </div>
        </div>

        {/* MODAL BODY */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {activeTab === 'manage' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* LEFT COLUMN: INTERVIEW SELECTOR LIST (4 cols) */}
              <div className="lg:col-span-4 space-y-3">
                <div className="text-xs font-bold text-[#64748B] dark:text-slate-400 uppercase tracking-wider">
                  Select Interview Round
                </div>

                <div className="space-y-2.5">
                  {interviews.map((item) => {
                    const isSelected = item.id === selectedInterviewId;
                    const isPending = item.status === 'Pending Slot';

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedInterviewId(item.id);
                          setIsRescheduling(false);
                          setSelectedSlotId('');
                        }}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer text-left ${
                          isSelected
                            ? 'bg-indigo-50/70 dark:bg-blue-950/40 border-[#5145E5] ring-2 ring-blue-500/10 shadow-xs'
                            : 'bg-white dark:bg-slate-900/80 border-[#E7E9F4] dark:border-slate-800 hover:border-[#5145E5] dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-xs"
                              style={{ backgroundColor: item.companyColor || '#5145E5' }}
                            >
                              {item.companyLogoText}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-[#172033] dark:text-white truncate">
                                {item.company}
                              </h4>
                              <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                                {item.opportunityTitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                            {!isPending && (
                              <InterviewCountdownTimer interview={item} variant="badge" />
                            )}
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              isPending
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            }`}>
                              {isPending ? 'Action Needed' : 'Confirmed'}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-[#E7E9F4] dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                          <span className="font-medium text-[#172033] dark:text-slate-300 truncate">
                            {item.roundName.split(':')[0]}
                          </span>
                          <span className="text-[#64748B] dark:text-slate-400 shrink-0">
                            {isPending ? 'Pick a slot →' : item.selectedDate?.split(',')[0]}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Hint Card */}
                <div className="p-4 rounded-2xl bg-[#F7F8FF] dark:bg-slate-900/60 border border-[#E7E9F4] dark:border-slate-800 space-y-1.5 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#172033] dark:text-slate-200">
                    <Info className="w-3.5 h-3.5 text-[#5145E5] dark:text-blue-400" />
                    <span>How slot confirmation works</span>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">
                    Once you select an available time slot, your interviewer receives an automated calendar invite. You can change your slot anytime up to 2 hours prior to the call.
                  </p>
                </div>
              </div>

              {/* RIGHT COLUMN: INTERACTIVE SLOT PICKER & ROUND DETAILS (8 cols) */}
              <div className="lg:col-span-8 space-y-5">
                {currentInterview && (
                  <>
                    {/* Selected Interview Summary Header */}
                    <div className="p-4.5 rounded-2xl bg-indigo-50/70 dark:from-slate-900 dark:via-[#0F1D38] dark:to-slate-900 border border-[#E7E9F4] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#5145E5] text-white shadow-xs">
                            {currentInterview.roundType}
                          </span>
                          <span className="text-xs font-bold text-[#172033] dark:text-white">
                            {currentInterview.company}
                          </span>
                          <span className="text-[#64748B]">•</span>
                          <span className="text-xs text-[#64748B] dark:text-slate-300">
                            {currentInterview.opportunityTitle}
                          </span>
                        </div>

                        <h3 className="text-base font-extrabold text-[#172033] dark:text-white">
                          {currentInterview.roundName}
                        </h3>

                        <div className="flex items-center gap-3 text-xs text-[#64748B] dark:text-slate-300 pt-0.5">
                          <span className="flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-[#5145E5] dark:text-blue-400" />
                            {currentInterview.interviewer.name} ({currentInterview.interviewer.role})
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                            {currentInterview.durationMinutes || 45} mins
                          </span>
                        </div>
                      </div>

                      {/* Current Status Badge */}
                      <div className="flex flex-col items-start sm:items-end justify-center shrink-0">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border ${
                          currentInterview.status === 'Pending Slot' || isRescheduling
                            ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        }`}>
                          <span className={`w-2 h-2 rounded-full ${
                            currentInterview.status === 'Pending Slot' || isRescheduling ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
                          }`} />
                          {isRescheduling
                            ? 'Rescheduling in Progress'
                            : currentInterview.status === 'Pending Slot'
                            ? 'Slot Selection Required'
                            : 'Slot Confirmed'}
                        </span>

                        {currentInterview.status === 'Scheduled' && !isRescheduling && (
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 font-medium">
                            {currentInterview.selectedDate} • {currentInterview.selectedTime}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* INTERACTIVE TIME SLOT PICKER (When pending slot OR rescheduling) */}
                    {(currentInterview.status === 'Pending Slot' || isRescheduling) ? (
                      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 shadow-xs space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[#E7E9F4] dark:border-slate-800">
                          <div>
                            <h4 className="text-sm font-bold text-[#172033] dark:text-white flex items-center gap-1.5">
                              <Calendar className="w-4 h-4 text-[#5145E5] dark:text-blue-400" />
                              <span>Select Your Preferred Time Slot</span>
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Choose a date and slot that works best for your schedule
                            </p>
                          </div>

                          {isRescheduling && (
                            <button
                              onClick={() => setIsRescheduling(false)}
                              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                            >
                              Cancel Reschedule
                            </button>
                          )}
                        </div>

                        {/* Date selection pill tabs */}
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                            Available Dates
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {availableDates.map((item) => {
                              const isDateSelected = item.date === selectedDate;
                              return (
                                <button
                                  key={item.date}
                                  type="button"
                                  onClick={() => {
                                    setSelectedDate(item.date);
                                    setSelectedSlotId('');
                                  }}
                                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                                    isDateSelected
                                      ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/20'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>{item.dateLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Time slots for selected date */}
                        <div className="space-y-2 pt-1">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                              Available Time Slots on {availableDates.find((d) => d.date === selectedDate)?.dateLabel || selectedDate}
                            </label>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {filteredSlots.length} slots open
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                            {filteredSlots.map((slot) => {
                              const isSlotSelected = slot.id === selectedSlotId;

                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  onClick={() => handleSlotSelect(slot)}
                                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer relative flex flex-col justify-between ${
                                    isSlotSelected
                                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-900 dark:text-white shadow-sm ring-2 ring-blue-500/20'
                                      : 'bg-white dark:bg-slate-900 hover:bg-blue-50/40 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-bold flex items-center gap-1.5">
                                      <Clock className={`w-3.5 h-3.5 ${isSlotSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                                      {slot.time.split(' IST')[0]}
                                    </span>
                                    {isSlotSelected && (
                                      <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                                    )}
                                  </div>

                                  <div className="mt-2 flex items-center justify-between text-[10px]">
                                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                                      {slot.period}
                                    </span>
                                    {slot.popularityTag && (
                                      <span className={`px-1.5 py-0.5 rounded font-bold ${
                                        slot.popularityTag === 'Recommended'
                                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                      }`}>
                                        {slot.popularityTag}
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Confirmation Button CTA */}
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-3">
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {selectedSlotId ? (
                              <span className="text-blue-700 dark:text-blue-300 font-medium">
                                Selected: <strong>{currentInterview.availableSlots.find((s) => s.id === selectedSlotId)?.dateLabel}</strong> at <strong>{currentInterview.availableSlots.find((s) => s.id === selectedSlotId)?.time}</strong>
                              </span>
                            ) : (
                              <span>Please select a slot above to confirm your interview appointment.</span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={!selectedSlotId}
                            onClick={handleConfirmSelectedSlot}
                            className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                              selectedSlotId
                                ? 'bg-[#5145E5] hover:bg-blue-700 text-white shadow-md hover:shadow-lg'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Confirm This Slot</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* CONFIRMED INTERVIEW ACTION PANEL WITH COUNTDOWN */
                      <div className="space-y-4">
                        <InterviewCountdownTimer
                          interview={currentInterview}
                          variant="detailed"
                        />

                        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 shadow-xs space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#E7E9F4] dark:border-slate-800">
                          <div>
                            <div className="text-xs font-bold text-[#172033] dark:text-white flex items-center gap-1.5">
                              <Video className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              <span>Live Meeting Room & Video Bridge</span>
                            </div>
                            <p className="text-xs text-[#64748B] dark:text-slate-400">
                              Hosted on Google Meet • Audio, video, and screen sharing enabled
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setIsRescheduling(true)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#172033] dark:text-slate-300 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 transition-colors cursor-pointer flex items-center gap-1"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Change Slot</span>
                            </button>
                          </div>
                        </div>

                        {/* Meeting Link Box */}
                        <div className="p-3.5 rounded-xl bg-[#F7F8FF] dark:bg-slate-950/60 border border-[#E7E9F4] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                              Meeting URL
                            </span>
                            <div className="font-mono text-xs font-bold text-[#5145E5] dark:text-blue-400 truncate">
                              {currentInterview.meetingLink}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleCopyLink(currentInterview.meetingLink)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#172033] dark:text-slate-300 bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 hover:bg-[#F7F8FF] transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
                            >
                              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                            </button>

                            <a
                              href={currentInterview.meetingLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                            >
                              <Video className="w-3.5 h-3.5" />
                              <span>Join Google Meet</span>
                            </a>
                          </div>
                        </div>

                        {/* Calendar Sync Buttons */}
                        <div className="flex items-center gap-3 flex-wrap">
                          <a
                            href={generateGoogleCalendarUrl(currentInterview)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#5145E5] dark:text-blue-300 bg-indigo-50/70 hover:bg-[#E7E9F4] dark:bg-blue-950/60 dark:hover:bg-blue-900/60 border border-[#E7E9F4] dark:border-blue-800 transition-colors cursor-pointer shadow-xs"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>Add to Google Calendar</span>
                          </a>

                          <button
                            onClick={() => downloadIcsCalendar(currentInterview)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#172033] dark:text-slate-300 bg-[#F7F8FF] hover:bg-[#F7F8FF] dark:bg-slate-800 dark:hover:bg-slate-700 border border-[#E7E9F4] dark:border-slate-700 transition-colors cursor-pointer shadow-xs"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Download .ICS Invite</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                    {/* CONTEXT-AWARE PREPARATION TIPS & INTEL */}
                    <InterviewPreparationTips
                      company={currentInterview.company}
                      roleTitle={currentInterview.opportunityTitle}
                      roundType={currentInterview.roundType}
                      notes={currentInterview.notes}
                      existingTips={currentInterview.preparationTips}
                      companyColor={currentInterview.companyColor}
                    />
                  </>
                )}
              </div>

            </div>
          ) : (
            /* TAB 2: SCHEDULE NEW INTERVIEW / MOCK FORM */
            <form onSubmit={handleCreateNewInterview} className="max-w-2xl mx-auto space-y-5">
              <div className="text-center space-y-1">
                <h3 className="text-lg font-bold text-[#172033] dark:text-white">
                  Schedule an Upcoming Interview or AI Mock
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Book a mock screening session to practice or register an invitation received via email
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 shadow-xs space-y-4">
                
                <div>
                  <label className="block text-xs font-bold text-[#172033] dark:text-slate-300 mb-1">
                    Company / Platform
                  </label>
                  <input
                    type="text"
                    required
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="e.g. Razorpay, Swiggy, Cred, Google"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#172033] dark:text-slate-300 mb-1">
                    Target Role / Position
                  </label>
                  <input
                    type="text"
                    required
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    placeholder="e.g. Full Stack Engineer, ML Intern"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#172033] dark:text-slate-300 mb-1">
                      Round Type
                    </label>
                    <select
                      value={newRoundType}
                      onChange={(e) => setNewRoundType(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]"
                    >
                      <option value="Technical">Technical Coding / DSA</option>
                      <option value="System Design">System Design & Architecture</option>
                      <option value="HR / Culture">HR & Behavioral Screening</option>
                      <option value="AI Mock Screening">CareerOrbit AI Mock</option>
                      <option value="Hiring Manager">Hiring Manager 1-on-1</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#172033] dark:text-slate-300 mb-1">
                      Interviewer Name
                    </label>
                    <input
                      type="text"
                      value={newInterviewerName}
                      onChange={(e) => setNewInterviewerName(e.target.value)}
                      placeholder="e.g. Staff Engineer, Hiring Manager"
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#172033] dark:text-slate-300 mb-1">
                      Interview Date
                    </label>
                    <input
                      type="date"
                      required
                      value={newSelectedDate}
                      onChange={(e) => setNewSelectedDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#172033] dark:text-slate-300 mb-1">
                      Time Slot (IST)
                    </label>
                    <select
                      value={newSelectedTime}
                      onChange={(e) => setNewSelectedTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5145E5]"
                    >
                      <option value="10:00 AM - 10:45 AM IST">10:00 AM - 10:45 AM IST (Morning)</option>
                      <option value="11:30 AM - 12:15 PM IST">11:30 AM - 12:15 PM IST (Morning)</option>
                      <option value="02:00 PM - 02:45 PM IST">02:00 PM - 02:45 PM IST (Afternoon)</option>
                      <option value="03:30 PM - 04:15 PM IST">03:30 PM - 04:15 PM IST (Afternoon)</option>
                      <option value="05:00 PM - 05:45 PM IST">05:00 PM - 05:45 PM IST (Evening)</option>
                      <option value="06:30 PM - 07:15 PM IST">06:30 PM - 07:15 PM IST (Evening)</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E7E9F4] dark:border-slate-800 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('manage')}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] dark:text-slate-300 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#5145E5] hover:bg-blue-700 transition-all shadow-xs cursor-pointer flex items-center gap-2"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    <span>Confirm & Schedule Interview</span>
                  </button>
                </div>

              </div>

              {/* LIVE CONTEXT-AWARE ADVICE PREVIEW FOR TARGET ROLE & COMPANY */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-[#172033] dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#5145E5] dark:text-blue-400" />
                    <span>Live Context-Aware Advice Preview ({newCompany || 'Target Company'})</span>
                  </span>
                  <span className="text-[11px] text-[#64748B] dark:text-slate-400">Auto-tailored as you type</span>
                </div>
                <InterviewPreparationTips
                  company={newCompany || 'Target Company'}
                  roleTitle={newRole || 'Software Engineer'}
                  roundType={newRoundType}
                  notes="Self-scheduled session. Keep your development sandbox open and prepare to articulate trade-offs aloud."
                />
              </div>
            </form>
          )}

        </div>

        {/* MODAL FOOTER */}
        <div className="px-6 py-3.5 border-t border-[#E7E9F4] dark:border-slate-800 bg-[#F7F8FF] dark:bg-[#0B1222] flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Google Calendar & Meet Integration Active</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-bold text-[#172033] dark:text-slate-300 bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 hover:bg-[#F7F8FF] transition-colors cursor-pointer shadow-xs"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};

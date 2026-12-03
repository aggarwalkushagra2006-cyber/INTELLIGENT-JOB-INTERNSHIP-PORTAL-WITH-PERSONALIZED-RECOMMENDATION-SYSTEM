import React, { useState, useEffect, useMemo } from 'react';
import { Clock, Flame, Video } from 'lucide-react';
import { ScheduledInterview } from '../types';
import { getInterviewTargetTimestamp, calculateCountdown, CountdownState } from '../utils/interviewCountdown';

interface InterviewCountdownTimerProps {
  interview: ScheduledInterview;
  variant?: 'detailed' | 'compact' | 'badge';
  onPrepClick?: () => void;
}

export const InterviewCountdownTimer: React.FC<InterviewCountdownTimerProps> = ({
  interview,
  variant = 'detailed',
  onPrepClick,
}) => {
  const targetTimestamp = useMemo(() => {
    return getInterviewTargetTimestamp(interview);
  }, [interview]);

  const [countdown, setCountdown] = useState<CountdownState>(() => {
    return calculateCountdown(targetTimestamp, interview.durationMinutes || 45);
  });

  useEffect(() => {
    setCountdown(calculateCountdown(targetTimestamp, interview.durationMinutes || 45));

    const interval = setInterval(() => {
      setCountdown(calculateCountdown(targetTimestamp, interview.durationMinutes || 45));
    }, 1000);

    return () => clearInterval(interval);
  }, [targetTimestamp, interview.durationMinutes]);

  // If completed/past
  if (countdown.isPast) {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
        <Clock className="w-3.5 h-3.5 text-slate-400" />
        <span>Interview Concluded</span>
      </div>
    );
  }

  // If Live right now
  if (countdown.isLive) {
    return (
      <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 animate-pulse">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
        </span>
        <span className="text-xs font-bold tracking-wide">
          LIVE INTERVIEW IN PROGRESS ({countdown.minutes}m remaining)
        </span>
        <a
          href={interview.meetingLink}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm"
        >
          <Video className="w-3 h-3" />
          <span>Join Now</span>
        </a>
      </div>
    );
  }

  // Variant: Simple badge
  if (variant === 'badge') {
    const isCritical = countdown.urgencyLevel === 'critical';
    const isWarning = countdown.urgencyLevel === 'warning';

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold tracking-tight border ${
          isCritical
            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border-rose-300 dark:border-rose-800 animate-pulse'
            : isWarning
            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border-amber-300 dark:border-amber-800'
            : 'bg-indigo-50/70 text-[#5145E5] dark:bg-blue-950/70 dark:text-blue-300 border-[#E7E9F4] dark:border-blue-800'
        }`}
      >
        <Clock className="w-3 h-3 shrink-0" />
        <span className="font-mono">{countdown.formattedString}</span>
      </span>
    );
  }

  // Variant: Compact header strip
  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-1.5 text-xs">
        <div className="flex items-center gap-1 text-[#64748B] dark:text-slate-400 font-medium">
          <Clock className="w-3 h-3 text-[#5145E5] dark:text-blue-400" />
          <span>Starts in:</span>
        </div>
        <span className="font-mono font-bold text-[#172033] dark:text-white bg-white dark:bg-slate-800 px-2 py-0.5 rounded-md border border-[#E7E9F4] dark:border-slate-700 shadow-2xs">
          {countdown.formattedString}
        </span>
      </div>
    );
  }

  // Variant: Detailed (Segmented Timer Boxes + Urgency Banner)
  const isCritical = countdown.urgencyLevel === 'critical';
  const isWarning = countdown.urgencyLevel === 'warning';

  const pad = (n: number) => n.toString().padStart(2, '0');

  return (
    <div
      className={`p-3 sm:p-3.5 rounded-2xl border transition-all ${
        isCritical
          ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/90 dark:border-rose-900/50'
          : isWarning
          ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-900/50'
          : 'bg-indigo-50/70 dark:bg-blue-950/20 border-[#E7E9F4] dark:border-blue-900/40'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        
        {/* Left: Urgency label & hint */}
        <div className="flex items-center gap-2.5">
          <div
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
              isCritical
                ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 animate-pulse'
                : isWarning
                ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400'
                : 'bg-[#E7E9F4] dark:bg-blue-900/60 text-[#5145E5] dark:text-blue-400'
            }`}
          >
            {isCritical ? <Flame className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[#172033] dark:text-white">
                Countdown to Interview
              </span>
              {isCritical && (
                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-200 text-rose-900 dark:bg-rose-900 dark:text-rose-200">
                  Critical
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              {isCritical
                ? 'Under 2 hours remaining — test audio & keep questions ready'
                : isWarning
                ? 'Scheduled for tomorrow — review company preparation guide'
                : 'Locked slot — pacing your technical readiness'}
            </p>
          </div>
        </div>

        {/* Right: Segmented Timer Tiles */}
        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {/* Days */}
          {countdown.days > 0 && (
            <>
              <div className="flex flex-col items-center bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-[#E7E9F4] dark:border-slate-800 shadow-2xs min-w-[42px]">
                <span className="text-sm font-bold font-mono text-[#172033] dark:text-white leading-tight">
                  {pad(countdown.days)}
                </span>
                <span className="text-[9px] font-semibold text-[#64748B] uppercase tracking-wider">
                  Days
                </span>
              </div>
              <span className="text-xs font-bold text-[#64748B] font-mono">:</span>
            </>
          )}

          {/* Hours */}
          <div className="flex flex-col items-center bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-[#E7E9F4] dark:border-slate-800 shadow-2xs min-w-[42px]">
            <span className="text-sm font-bold font-mono text-[#172033] dark:text-white leading-tight">
              {pad(countdown.hours)}
            </span>
            <span className="text-[9px] font-semibold text-[#64748B] uppercase tracking-wider">
              Hours
            </span>
          </div>

          <span className="text-xs font-bold text-[#64748B] font-mono">:</span>

          {/* Minutes */}
          <div className="flex flex-col items-center bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-[#E7E9F4] dark:border-slate-800 shadow-2xs min-w-[42px]">
            <span className="text-sm font-bold font-mono text-[#172033] dark:text-white leading-tight">
              {pad(countdown.minutes)}
            </span>
            <span className="text-[9px] font-semibold text-[#64748B] uppercase tracking-wider">
              Mins
            </span>
          </div>

          <span className="text-xs font-bold text-[#64748B] font-mono">:</span>

          {/* Seconds */}
          <div
            className={`flex flex-col items-center bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border shadow-2xs min-w-[42px] ${
              isCritical
                ? 'border-rose-400 dark:border-rose-700 text-rose-600 dark:text-rose-400'
                : 'border-[#E7E9F4] dark:border-slate-800'
            }`}
          >
            <span
              className={`text-sm font-bold font-mono leading-tight ${
                isCritical
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-[#5145E5] dark:text-blue-400'
              }`}
            >
              {pad(countdown.seconds)}
            </span>
            <span className="text-[9px] font-semibold text-[#64748B] uppercase tracking-wider">
              Secs
            </span>
          </div>
        </div>

      </div>
    </div>
  );
};

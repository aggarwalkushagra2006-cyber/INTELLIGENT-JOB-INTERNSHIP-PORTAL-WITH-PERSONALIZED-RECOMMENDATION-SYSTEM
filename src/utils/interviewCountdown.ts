import { ScheduledInterview } from '../types';

export interface CountdownState {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
  isLive: boolean; // within start time and duration (e.g. 45 min)
  urgencyLevel: 'live' | 'critical' | 'warning' | 'normal';
  formattedString: string;
}

/**
 * Extracts and calculates an absolute target timestamp (milliseconds) for a scheduled interview.
 */
export function getInterviewTargetTimestamp(interview: ScheduledInterview): number {
  if (interview.targetTimestamp && !isNaN(interview.targetTimestamp)) {
    return interview.targetTimestamp;
  }

  const dateStr = interview.selectedDate || '';
  const timeStr = interview.selectedTime || '';

  // Try parsing directly from date + time
  try {
    // Check if slot has matching date in availableSlots
    const matchingSlot = interview.availableSlots?.find(
      s => s.dateLabel === dateStr || (dateStr.includes('Oct 16') && s.date.includes('10-16'))
    );

    let year = 2026;
    let month = 9; // 0-indexed: 9 = October
    let day = 16;
    let hours = 15;
    let minutes = 0;

    // Check for year in dateStr
    const yearMatch = dateStr.match(/\b(202\d)\b/);
    if (yearMatch) {
      year = parseInt(yearMatch[1], 10);
    }

    // Check for month names
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const lowerDate = dateStr.toLowerCase();
    for (let i = 0; i < months.length; i++) {
      if (lowerDate.includes(months[i])) {
        month = i;
        break;
      }
    }

    // Check for day of month (e.g. "Oct 16" or "19")
    const dayMatch = dateStr.match(/\b([1-9]|[12]\d|3[01])\b/);
    if (dayMatch) {
      day = parseInt(dayMatch[1], 10);
    }

    // Check time (e.g. "03:00 PM" or "11:30 AM")
    const timeMatch = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (timeMatch) {
      let h = parseInt(timeMatch[1], 10);
      const m = parseInt(timeMatch[2], 10);
      const ampm = timeMatch[3].toUpperCase();

      if (ampm === 'PM' && h < 12) h += 12;
      if (ampm === 'AM' && h === 12) h = 0;

      hours = h;
      minutes = m;
    }

    // If matching slot with ISO date is present (e.g. "2026-10-16")
    if (matchingSlot?.date) {
      const parts = matchingSlot.date.split('-');
      if (parts.length === 3) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10) - 1;
        day = parseInt(parts[2], 10);
      }
    }

    // Construct Date in local time
    const targetDate = new Date(year, month, day, hours, minutes, 0, 0);
    const ts = targetDate.getTime();
    if (!isNaN(ts)) {
      return ts;
    }
  } catch (err) {
    // fallback
  }

  // Graceful fallback: 18 hours from now
  return Date.now() + 18 * 3600 * 1000;
}

/**
 * Calculates countdown numbers from a target timestamp.
 */
export function calculateCountdown(targetTimestamp: number, durationMinutes: number = 45): CountdownState {
  const now = Date.now();
  const diffMs = targetTimestamp - now;
  const durationMs = durationMinutes * 60 * 1000;

  // Check if live (started within duration window)
  if (diffMs <= 0 && diffMs > -durationMs) {
    return {
      totalMs: diffMs,
      days: 0,
      hours: 0,
      minutes: Math.floor((durationMs + diffMs) / 60000),
      seconds: Math.floor(((durationMs + diffMs) % 60000) / 1000),
      isPast: false,
      isLive: true,
      urgencyLevel: 'live',
      formattedString: 'Live Meeting in Progress',
    };
  }

  // Check if past
  if (diffMs <= -durationMs) {
    return {
      totalMs: diffMs,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isPast: true,
      isLive: false,
      urgencyLevel: 'normal',
      formattedString: 'Round Concluded',
    };
  }

  const seconds = Math.floor((diffMs / 1000) % 60);
  const minutes = Math.floor((diffMs / (1000 * 60)) % 60);
  const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let urgencyLevel: 'live' | 'critical' | 'warning' | 'normal' = 'normal';
  if (diffMs < 2 * 60 * 60 * 1000) {
    urgencyLevel = 'critical'; // < 2 hours
  } else if (diffMs < 24 * 60 * 60 * 1000) {
    urgencyLevel = 'warning'; // < 24 hours
  }

  let formattedString = '';
  if (days > 0) {
    formattedString = `${days}d ${hours}h ${minutes}m ${seconds}s`;
  } else if (hours > 0) {
    formattedString = `${hours}h ${minutes}m ${seconds}s`;
  } else {
    formattedString = `${minutes}m ${seconds}s`;
  }

  return {
    totalMs: diffMs,
    days,
    hours,
    minutes,
    seconds,
    isPast: false,
    isLive: false,
    urgencyLevel,
    formattedString,
  };
}

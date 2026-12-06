import type { ScheduledInterview } from '../types';

function toUtcCalendarStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function resolveInterviewWindow(interview: ScheduledInterview): { start: Date; end: Date } {
  const durationMin = interview.durationMinutes && interview.durationMinutes > 0 ? interview.durationMinutes : 45;
  let start: Date;

  if (typeof interview.targetTimestamp === 'number' && Number.isFinite(interview.targetTimestamp)) {
    start = new Date(interview.targetTimestamp);
  } else if (interview.selectedDate) {
    const combined = interview.selectedTime
      ? `${interview.selectedDate} ${interview.selectedTime}`
      : interview.selectedDate;
    const parsed = new Date(combined);
    start = Number.isNaN(parsed.getTime()) ? new Date(Date.now() + 24 * 60 * 60 * 1000) : parsed;
  } else {
    start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  }

  const end = new Date(start.getTime() + durationMin * 60 * 1000);
  return { start, end };
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function generateGoogleCalendarUrl(interview: ScheduledInterview): string {
  const { start, end } = resolveInterviewWindow(interview);
  const title = `${interview.roundName} — ${interview.opportunityTitle} (${interview.company})`;
  const details = [
    `Company: ${interview.company}`,
    `Role: ${interview.opportunityTitle}`,
    `Round: ${interview.roundName} (${interview.roundType})`,
    `Interviewer: ${interview.interviewer?.name || 'Hiring Panel'} (${interview.interviewer?.role || 'Interviewer'})`,
    `Platform: ${interview.meetingPlatform}`,
    interview.meetingLink ? `Meeting Link: ${interview.meetingLink}` : '',
    interview.notes ? `Notes: ${interview.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toUtcCalendarStamp(start)}/${toUtcCalendarStamp(end)}`,
    details,
    location: interview.meetingLink || interview.meetingPlatform,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadIcsCalendar(interview: ScheduledInterview): void {
  const { start, end } = resolveInterviewWindow(interview);
  const summary = `${interview.roundName} - ${interview.opportunityTitle} (${interview.company})`;
  const description = [
    `Company: ${interview.company}`,
    `Role: ${interview.opportunityTitle}`,
    `Round: ${interview.roundName} (${interview.roundType})`,
    `Interviewer: ${interview.interviewer?.name || 'Hiring Panel'}`,
    interview.meetingLink ? `Meeting Link: ${interview.meetingLink}` : '',
    interview.notes ? `Notes: ${interview.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CareerOrbit AI//Interview Scheduler//EN',
    'BEGIN:VEVENT',
    `UID:${interview.id}@careerorbit.ai`,
    `DTSTAMP:${toUtcCalendarStamp(new Date())}`,
    `DTSTART:${toUtcCalendarStamp(start)}`,
    `DTEND:${toUtcCalendarStamp(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(interview.meetingLink || interview.meetingPlatform)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = `${interview.company}-${interview.roundName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.href = url;
  link.download = `interview-${safeSlug || interview.id}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

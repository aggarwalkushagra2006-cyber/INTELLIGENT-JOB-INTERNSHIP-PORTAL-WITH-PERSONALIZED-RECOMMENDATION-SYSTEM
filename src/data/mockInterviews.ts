import { ScheduledInterview, InterviewSlot } from '../types';

export const INITIAL_INTERVIEWS: ScheduledInterview[] = [
  {
    id: 'int-1',
    applicationId: 'app-init-1',
    opportunityId: 'opp-1',
    opportunityTitle: 'Full Stack Engineer (React + Node.js)',
    company: 'Razorpay',
    companyLogoText: 'RZ',
    companyColor: '#0C2340',
    roundName: 'Round 2: Technical Deep-Dive & React Architecture',
    roundType: 'Technical',
    status: 'Pending Slot',
    interviewer: {
      name: 'Siddharth Rao',
      role: 'Staff Architect & Frontend Lead',
      email: 'siddharth.rao@razorpay.com',
    },
    meetingPlatform: 'Google Meet',
    meetingLink: 'https://meet.google.com/rzp-tech-9281',
    durationMinutes: 45,
    notes: 'Please keep your IDE ready with Node.js and a web browser. You will be walking through concurrent React state patterns and a high-load payment API scenario.',
    preparationTips: [
      'Revise React 18 Concurrent Features, useTransition, and server-side state hydration.',
      'Be prepared to design an idempotent payment webhook receiver in Express/Node.js.',
      'Review system design for idempotency keys, Redis rate-limiting, and error fallback.',
    ],
    availableSlots: [
      {
        id: 'slot-1',
        date: '2026-10-16',
        dateLabel: 'Tomorrow, Oct 16',
        time: '10:30 AM - 11:15 AM IST',
        period: 'Morning',
        available: true,
        popularityTag: 'Fast Filling',
      },
      {
        id: 'slot-2',
        date: '2026-10-16',
        dateLabel: 'Tomorrow, Oct 16',
        time: '02:00 PM - 02:45 PM IST',
        period: 'Afternoon',
        available: true,
        popularityTag: 'Recommended',
      },
      {
        id: 'slot-3',
        date: '2026-10-16',
        dateLabel: 'Tomorrow, Oct 16',
        time: '04:30 PM - 05:15 PM IST',
        period: 'Afternoon',
        available: true,
      },
      {
        id: 'slot-4',
        date: '2026-10-17',
        dateLabel: 'Sat, Oct 17',
        time: '11:00 AM - 11:45 AM IST',
        period: 'Morning',
        available: true,
        popularityTag: 'Recommended',
      },
      {
        id: 'slot-5',
        date: '2026-10-17',
        dateLabel: 'Sat, Oct 17',
        time: '03:30 PM - 04:15 PM IST',
        period: 'Afternoon',
        available: true,
      },
      {
        id: 'slot-6',
        date: '2026-10-19',
        dateLabel: 'Mon, Oct 19',
        time: '05:00 PM - 05:45 PM IST',
        period: 'Evening',
        available: true,
        popularityTag: 'Prime Time',
      },
    ],
  },
  {
    id: 'int-2',
    applicationId: 'app-init-3',
    opportunityId: 'opp-3',
    opportunityTitle: 'Frontend Developer (Next.js & UI/UX)',
    company: 'Cred',
    companyLogoText: 'CR',
    companyColor: '#121212',
    roundName: 'Round 1: UI Engineering, Design Tokens & Web Vitals',
    roundType: 'Technical',
    status: 'Scheduled',
    selectedDate: 'Tomorrow, Oct 16, 2026',
    selectedTime: '03:00 PM - 03:45 PM IST',
    interviewer: {
      name: 'Ananya Sharma',
      role: 'Principal Design Technologist',
      email: 'ananya.s@cred.club',
    },
    meetingPlatform: 'Google Meet',
    meetingLink: 'https://meet.google.com/crd-dsgn-4491',
    durationMinutes: 45,
    notes: 'Discussion on building accessible 60fps micro-interactions, responsive CSS grids without reflow, and design token pipelines.',
    preparationTips: [
      'Deep dive into Core Web Vitals (LCP, INP, CLS) and how to diagnose layout shifts.',
      'Showcase your responsive token architecture and Tailwind theme customization.',
      'Discuss performance profiling using Chrome DevTools Performance panel.',
    ],
    availableSlots: [
      {
        id: 'slot-c1',
        date: '2026-10-16',
        dateLabel: 'Tomorrow, Oct 16',
        time: '03:00 PM - 03:45 PM IST',
        period: 'Afternoon',
        available: true,
        popularityTag: 'Recommended',
      },
      {
        id: 'slot-c2',
        date: '2026-10-17',
        dateLabel: 'Sat, Oct 17',
        time: '12:00 PM - 12:45 PM IST',
        period: 'Afternoon',
        available: true,
      },
      {
        id: 'slot-c3',
        date: '2026-10-19',
        dateLabel: 'Mon, Oct 19',
        time: '04:00 PM - 04:45 PM IST',
        period: 'Afternoon',
        available: true,
      },
    ],
  },
  {
    id: 'int-3',
    applicationId: 'app-init-2',
    opportunityId: 'opp-2',
    opportunityTitle: 'AI/ML Engineering Intern',
    company: 'Swiggy',
    companyLogoText: 'SW',
    companyColor: '#FC8019',
    roundName: 'Round 1: Problem Solving & Recommendation Vectors',
    roundType: 'System Design',
    status: 'Scheduled',
    selectedDate: 'Mon, Oct 19, 2026',
    selectedTime: '11:30 AM - 12:15 PM IST',
    interviewer: {
      name: 'Dr. Vikram Sen',
      role: 'Lead Applied Scientist (Delivery Intelligence)',
      email: 'vikram.sen@swiggy.in',
    },
    meetingPlatform: 'Google Meet',
    meetingLink: 'https://meet.google.com/swg-recom-7712',
    durationMinutes: 45,
    notes: 'Technical discussion on vector embeddings, cosine similarity ranking, and low-latency feature stores.',
    preparationTips: [
      'Revise vector search algorithms (HNSW, FAISS) and cosine similarity indexing.',
      'Be prepared to write clean Python/NumPy logic for dynamic ranking rerankers.',
      'Review handling real-time features like partner distance and restaurant prep times.',
    ],
    availableSlots: [
      {
        id: 'slot-s1',
        date: '2026-10-19',
        dateLabel: 'Mon, Oct 19',
        time: '11:30 AM - 12:15 PM IST',
        period: 'Morning',
        available: true,
        popularityTag: 'Recommended',
      },
      {
        id: 'slot-s2',
        date: '2026-10-20',
        dateLabel: 'Tue, Oct 20',
        time: '02:30 PM - 03:15 PM IST',
        period: 'Afternoon',
        available: true,
      },
      {
        id: 'slot-s3',
        date: '2026-10-21',
        dateLabel: 'Wed, Oct 21',
        time: '05:00 PM - 05:45 PM IST',
        period: 'Evening',
        available: true,
      },
    ],
  },
];

export const generateGoogleCalendarUrl = (interview: ScheduledInterview): string => {
  const title = encodeURIComponent(`Interview: ${interview.roundName} with ${interview.company}`);
  const details = encodeURIComponent(
    `Candidate Interview for ${interview.opportunityTitle} at ${interview.company}.\n` +
    `Interviewer: ${interview.interviewer.name} (${interview.interviewer.role})\n` +
    `Meeting Link: ${interview.meetingLink}\n\n` +
    (interview.notes ? `Notes: ${interview.notes}\n\n` : '') +
    `Scheduled via CareerOrbit AI Jobs & Internships Portal.`
  );
  const location = encodeURIComponent(interview.meetingLink);

  // Default to a 2026 fallback date string
  const now = new Date();
  const startStr = now.toISOString().replace(/-|:|\.\d\d\d/g, '');
  const end = new Date(now.getTime() + 45 * 60000);
  const endStr = end.toISOString().replace(/-|:|\.\d\d\d/g, '');

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&location=${location}&dates=${startStr}/${endStr}`;
};

export const downloadIcsCalendar = (interview: ScheduledInterview) => {
  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CareerOrbit AI//Interview Scheduler//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `SUMMARY:Interview: ${interview.roundName} - ${interview.company}`,
    `DESCRIPTION:${interview.opportunityTitle} with ${interview.interviewer.name}\\nLink: ${interview.meetingLink}`,
    `LOCATION:${interview.meetingLink}`,
    `STATUS:CONFIRMED`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Interview_${interview.company.replace(/\s+/g, '_')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

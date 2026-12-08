import type {
  AdminDashboardMetrics,
  Application,
  ApplicationReminder,
  ApplicationStatus,
  AuthUser,
  CandidateProfile,
  CareerProgressSummary,
  CareerRoadmap,
  Company,
  CompensationInsightsResponse,
  DashboardStats,
  DeadlineReminderItem,
  DuplicateOpportunityPair,
  JobAlertRule,
  MockInterviewAnswerEval,
  MockInterviewDifficulty,
  MockInterviewSession,
  MockInterviewType,
  NotificationItem,
  NotificationPreferences,
  Opportunity,
  OpportunityReport,
  RecommendationBreakdown,
  RecruiterApplicant,
  RecruiterDashboardMetrics,
  ResumeIntelligenceReport,
  ScheduledInterview,
  SkillGapReport,
} from '../types';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = 30_000, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers || {});
  if (!headers.has('Content-Type') && fetchOptions.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      ...fetchOptions,
      headers,
      credentials: 'include',
      signal: fetchOptions.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'The request timed out while waiting for the server. Please try again.',
        504,
        'REQUEST_TIMEOUT'
      );
    }
    throw new ApiError(
      'Unable to connect to the server. Make sure the backend is running and try again.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  let parsedAsJson = false;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
      parsedAsJson = true;
    } catch {
      const trimmedLower = text.trimStart().toLowerCase();
      if (trimmedLower.startsWith('<!doctype') || trimmedLower.startsWith('<!') || trimmedLower.startsWith('<html')) {
        if (res.status === 504) {
          data = {
            code: 'GATEWAY_TIMEOUT',
            error: 'The server took too long to respond (504). Please try again.',
          };
        } else if (res.status === 502 || res.status === 503) {
          data = {
            code: 'SERVER_UNAVAILABLE',
            error: 'The backend server is restarting or temporarily unavailable. Please wait a moment and retry.',
          };
        } else if (res.status === 401 || res.status === 403) {
          data = {
            code: 'AUTH_REQUIRED',
            error: 'Your session expired or access was blocked. Please refresh the page and sign in again.',
          };
        } else {
          data = {
            code: 'INVALID_API_RESPONSE',
            error:
              'API server is not reachable on this origin (received HTML instead of JSON). If running locally, start the full-stack server with "npm run dev" and open http://localhost:3000.',
          };
        }
      } else {
        data = { error: text || 'Unexpected server response.' };
      }
    }
  } else {
    parsedAsJson = true;
  }

  if (!res.ok) {
    throw new ApiError(
      String(data.error || `Request failed (${res.status})`),
      res.status,
      typeof data.code === 'string' ? data.code : undefined
    );
  }

  if (!parsedAsJson) {
    throw new ApiError(
      String(data.error || 'Server returned a non-JSON response. Please retry.'),
      502,
      typeof data.code === 'string' ? data.code : 'INVALID_API_RESPONSE'
    );
  }

  return data as T;
}

export const authApi = {
  me: () => request<{ authenticated: boolean; user: AuthUser | null }>('/api/auth/me'),

  register: async (payload: {
    name: string;
    email: string;
    password: string;
    headline?: string;
    location?: string;
    skills?: string[];
  }) => {
    const res = await request<{ user: AuthUser; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  login: async (payload: { email: string; password: string }) => {
    const res = await request<{ user: AuthUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  demoCandidate: async () => {
    const res = await request<{ user: AuthUser; token: string }>('/api/auth/demo-candidate', {
      method: 'POST',
    });
    setAuthToken(res.token);
    return res;
  },

  demoRecruiter: async () => {
    const res = await request<{ user: AuthUser; token: string }>('/api/auth/demo-recruiter', {
      method: 'POST',
    });
    setAuthToken(res.token);
    return res;
  },

  recruiterRegister: async (payload: {
    name: string;
    email: string;
    password: string;
    companyName: string;
    industry?: string;
    headquarters?: string;
    website?: string;
    jobTitle?: string;
    description?: string;
    phone?: string;
  }) => {
    const res = await request<{ user: AuthUser; token: string }>('/api/auth/recruiter-register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  forgotPassword: (email: string) =>
    request<{ message: string; verificationCodePreview?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { email: string; code: string; newPassword: string }) =>
    request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminStatus: () =>
    request<{ hasAdmin: boolean; hasEnvPasscode: boolean; companiesCount: number }>('/api/auth/admin-status'),

  adminSetup: async (payload: { name: string; email: string; password: string; passcode?: string }) => {
    const res = await request<{ user: AuthUser; token: string }>('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  adminLogin: async (payload: { email: string; password: string }) => {
    const res = await request<{ user: AuthUser; token: string }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  logout: async () => {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },
};

export interface BootstrapResponse {
  user: AuthUser;
  profile: CandidateProfile;
  opportunities: Opportunity[];
  companies: Company[];
  applications: Application[];
  savedIds: string[];
  interviews: ScheduledInterview[];
  notifications: NotificationItem[];
  recommendations: RecommendationBreakdown[];
  stats: DashboardStats;
}

export interface PublicOverviewResponse {
  stats: {
    totalJobs: number;
    totalInternships: number;
    totalCompanies: number;
    totalApplications: number;
    totalCandidates: number;
  };
  featuredJobs: Opportunity[];
  featuredInternships: Opportunity[];
  companies: Company[];
  topSkills: { skill: string; count: number }[];
}

export const portalApi = {
  getPublicOverview: () => request<PublicOverviewResponse>('/api/public/overview'),

  bootstrap: () => request<BootstrapResponse>('/api/bootstrap'),

  getPublicOpportunities: (params?: Record<string, string | number>) => {
    const qs = params ? `?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}` : '';
    return request<{ items: Opportunity[]; total: number; page: number; pageSize: number }>(
      `/api/opportunities${qs}`
    );
  },

  getOpportunityDetails: (id: string) =>
    request<{ opportunity: Opportunity; recommendation: RecommendationBreakdown | null }>(`/api/opportunities/${id}`),

  reportOpportunity: (id: string, reason: string, details: string) =>
    request<{ ok: boolean; reportId: string }>(`/api/opportunities/${id}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason, details }),
    }),

  updateProfile: (profile: CandidateProfile) =>
    request<{ profile: CandidateProfile; recommendations: RecommendationBreakdown[]; stats: DashboardStats }>(
      '/api/profile',
      {
        method: 'PUT',
        body: JSON.stringify(profile),
      }
    ),

  uploadResume: (filename: string, resumeText: string) =>
    request<{ profile: CandidateProfile; recommendations: RecommendationBreakdown[]; stats: DashboardStats }>(
      '/api/profile/resume',
      {
        method: 'POST',
        body: JSON.stringify({ filename, resumeText }),
      }
    ),

  toggleSave: (opportunityId: string) =>
    request<{ saved: boolean; savedIds: string[]; stats: DashboardStats }>('/api/saved/toggle', {
      method: 'POST',
      body: JSON.stringify({ opportunityId }),
    }),

  apply: (payload: {
    opportunityId: string;
    resumeName: string;
    resumeDataUrl?: string;
    coverNote?: string;
  }) =>
    request<{ applications: Application[]; notifications: NotificationItem[]; stats: DashboardStats }>(
      '/api/applications',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  withdrawApplication: (applicationId: string) =>
    request<{ applications: Application[]; stats: DashboardStats }>(
      `/api/applications/${applicationId}/withdraw`,
      { method: 'POST' }
    ),

  confirmInterviewSlot: (
    interviewId: string,
    payload: { selectedDate: string; selectedTime: string; targetTimestamp: number }
  ) =>
    request<{ interviews: ScheduledInterview[] }>(`/api/interviews/${interviewId}/confirm`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createInterview: (payload: Partial<ScheduledInterview>) =>
    request<{ interviews: ScheduledInterview[] }>('/api/interviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  markAllNotificationsRead: () =>
    request<{ notifications: NotificationItem[] }>('/api/notifications/read-all', { method: 'POST' }),

  markNotificationRead: (id: string) =>
    request<{ notifications: NotificationItem[] }>(`/api/notifications/${id}/read`, { method: 'POST' }),
};

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  headline: string;
  skillsCount: number;
  profileCompletion: number;
  applicationsCount: number;
}

export const adminApi = {
  getOverview: () =>
    request<{
      metrics: AdminDashboardMetrics;
      opportunities: Opportunity[];
      companies: Company[];
      reports: OpportunityReport[];
      duplicates?: DuplicateOpportunityPair[];
    }>('/api/admin/stats'),

  getDuplicates: () => request<{ duplicates: DuplicateOpportunityPair[] }>('/api/admin/duplicates'),

  runExpiryCheck: () =>
    request<{ expiredCount: number; opportunities: Opportunity[]; metrics: AdminDashboardMetrics }>(
      '/api/admin/opportunities/expire-check',
      { method: 'POST' }
    ),

  renewOpportunity: (id: string, days = 30) =>
    request<{ opportunities: Opportunity[]; metrics: AdminDashboardMetrics }>(
      `/api/admin/opportunities/${id}/renew`,
      { method: 'POST', body: JSON.stringify({ days }) }
    ),

  getUsers: () => request<{ users: AdminUserSummary[] }>('/api/admin/users'),

  toggleUserActive: (userId: string) =>
    request<{ ok: boolean; isActive: boolean }>(`/api/admin/users/${userId}/toggle-active`, { method: 'PATCH' }),

  createCompany: (payload: Partial<Company>) =>
    request<{ companies: Company[]; id: string }>('/api/admin/companies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCompany: (id: string, payload: Partial<Company>) =>
    request<{ companies: Company[] }>(`/api/admin/companies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  createOpportunity: (payload: {
    type: 'job' | 'internship';
    title: string;
    companyId?: string;
    companyName?: string;
    companyColor?: string;
    category: string;
    workMode: string;
    location: string;
    experienceLevel: string;
    employmentType?: string;
    duration?: string;
    compensationDisplay: string;
    numericMin: number;
    numericMax: number;
    requiredSkills: string[];
    niceToHaveSkills?: string[];
    description: string;
    keyResponsibilities?: string[];
    requirements?: string[];
    benefits?: string[];
    openings: number;
    featured?: boolean;
  }) =>
    request<{ opportunities: Opportunity[]; metrics: AdminDashboardMetrics }>('/api/admin/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOpportunity: (id: string, payload: Record<string, unknown>) =>
    request<{ opportunities: Opportunity[]; metrics: AdminDashboardMetrics }>(`/api/admin/opportunities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteOpportunity: (id: string) =>
    request<{ opportunities: Opportunity[]; metrics: AdminDashboardMetrics }>(`/api/admin/opportunities/${id}`, {
      method: 'DELETE',
    }),

  getApplications: () => request<{ applications: Application[] }>('/api/admin/applications'),

  updateApplicationStatus: (id: string, status: ApplicationStatus, note?: string) =>
    request<{ ok: boolean; status: ApplicationStatus; metrics: AdminDashboardMetrics }>(
      `/api/admin/applications/${id}/status`,
      {
        method: 'PUT',
        body: JSON.stringify({ status, note }),
      }
    ),

  resolveReport: (id: string, status: OpportunityReport['status'], closeOpportunity = false) =>
    request<{ reports: OpportunityReport[]; opportunities: Opportunity[]; metrics: AdminDashboardMetrics }>(
      `/api/admin/reports/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify({ status, closeOpportunity }),
      }
    ),
};

export interface AiResumeAnalysisResult {
  atsScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  missingKeywords: string[];
  suggestedCareerPaths: string[];
}

export interface AiMatchAnalysisResult {
  fitVerdict: string;
  estimatedMatchPercent: number;
  matchedCompetencies: string[];
  missingSkills: string[];
  tailoredCoverNote: string;
  upskillingPlan: string[];
}

export interface AiInterviewPrepResult {
  interviewQuestions: string[];
  gapRecommendations: string[];
  tailoredPitch: string;
  salaryInsight: string;
}

export interface AiChatMessageItem {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: string;
}

export const aiApi = {
  status: () => request<{ configured: boolean; demoMode?: boolean }>('/api/ai/status'),

  getChatHistory: () => request<{ messages: AiChatMessageItem[] }>('/api/ai/chat/history'),

  clearChatHistory: () =>
    request<{ cleared: boolean }>('/api/ai/chat/history', {
      method: 'DELETE',
    }),

  chat: (message: string, history: { role: 'user' | 'assistant'; content: string }[]) =>
    request<{ reply: string; messageId?: string; createdAt?: string; demoMode?: boolean }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
      timeoutMs: 110_000,
    }),

  chatStream: async (
    message: string,
    history: { role: 'user' | 'assistant'; content: string }[],
    onDelta: (delta: string) => void,
    signal?: AbortSignal
  ): Promise<{ reply: string; messageId?: string; createdAt?: string; demoMode?: boolean }> => {
    const headers = new Headers({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'X-Requested-With': 'XMLHttpRequest',
    });
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }

    const res = await fetch('/api/ai/chat/stream', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ message, history }),
      signal,
    });

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('text/event-stream') || !res.body) {
      const raw = await res.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        // Non-JSON response handled below
      }
      throw new ApiError(
        String(parsed.error || `Request failed (${res.status})`),
        res.status || 502,
        typeof parsed.code === 'string' ? parsed.code : 'STREAM_ERROR'
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';
    let messageId: string | undefined;
    let createdAt: string | undefined;
    let demoMode: boolean | undefined;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const block of parts) {
        const line = block
          .split('\n')
          .find((l) => l.startsWith('data:'));
        if (!line) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        let evt: Record<string, unknown>;
        try {
          evt = JSON.parse(jsonStr) as Record<string, unknown>;
        } catch {
          continue;
        }
        if (typeof evt.error === 'string') {
          throw new ApiError(
            evt.error,
            typeof evt.status === 'number' ? evt.status : 502,
            typeof evt.code === 'string' ? evt.code : 'AI_UPSTREAM_ERROR'
          );
        }
        if (typeof evt.delta === 'string' && evt.delta) {
          reply += evt.delta;
          onDelta(evt.delta);
        }
        if (evt.done) {
          if (typeof evt.messageId === 'string') messageId = evt.messageId;
          if (typeof evt.createdAt === 'string') createdAt = evt.createdAt;
          if (typeof evt.demoMode === 'boolean') demoMode = evt.demoMode;
        }
      }
    }

    return { reply: reply.trim(), messageId, createdAt, demoMode };
  },

  analyzeResume: (resumeText: string, targetRole?: string) =>
    request<{ analysis: AiResumeAnalysisResult }>('/api/ai/resume-analysis', {
      method: 'POST',
      body: JSON.stringify({ resumeText, targetRole }),
      timeoutMs: 110_000,
    }),

  matchResumeToJd: (opportunityId: string, resumeText?: string) =>
    request<{ matchAnalysis: AiMatchAnalysisResult; opportunity: Opportunity }>('/api/ai/match-analysis', {
      method: 'POST',
      body: JSON.stringify({ opportunityId, resumeText }),
      timeoutMs: 110_000,
    }),

  interviewPrep: (opportunityId: string) =>
    request<{ prep: AiInterviewPrepResult }>('/api/ai/interview-prep', {
      method: 'POST',
      body: JSON.stringify({ opportunityId }),
      timeoutMs: 110_000,
    }),
};

export const intelligenceApi = {
  // 1. AI Resume Intelligence
  getResumeHistory: () => request<{ history: ResumeIntelligenceReport[] }>('/api/resume/history'),

  analyzeResumeIntelligence: (payload: {
    resumeText: string;
    filename?: string;
    targetRole?: string;
    opportunityId?: string;
    customJobDescription?: string;
    saveToProfile?: boolean;
    syncDetectedSkills?: boolean;
    enhanceWithGemini?: boolean;
  }) =>
    request<{
      report: ResumeIntelligenceReport;
      profile: CandidateProfile | null;
      recommendations?: RecommendationBreakdown[];
      stats: DashboardStats;
    }>('/api/resume/intelligence', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // 2. AI Mock Interview
  listMockInterviews: () => request<{ sessions: MockInterviewSession[] }>('/api/mock-interviews'),

  startMockInterview: (payload: {
    roleTitle?: string;
    opportunityId?: string;
    companyName?: string;
    interviewType: MockInterviewType;
    difficulty: MockInterviewDifficulty;
    useGemini?: boolean;
  }) =>
    request<{ session: MockInterviewSession }>('/api/mock-interviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitMockAnswer: (
    sessionId: string,
    payload: { questionId: string; answer: string; useGemini?: boolean }
  ) =>
    request<{ session: MockInterviewSession; evaluation: MockInterviewAnswerEval }>(
      `/api/mock-interviews/${sessionId}/answer`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteMockInterview: (sessionId: string) =>
    request<{ ok: boolean }>(`/api/mock-interviews/${sessionId}`, { method: 'DELETE' }),

  // 3. AI Career Roadmap
  listRoadmaps: () => request<{ roadmaps: CareerRoadmap[]; tracks: string[] }>('/api/roadmaps'),

  createRoadmap: (payload: { targetRole: string; useGemini?: boolean }) =>
    request<{ roadmap: CareerRoadmap }>('/api/roadmaps', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleRoadmapSkill: (
    roadmapId: string,
    payload: { skillName: string; completed: boolean; syncToProfile?: boolean }
  ) =>
    request<{
      roadmap: CareerRoadmap;
      profile: CandidateProfile | null;
      recommendations?: RecommendationBreakdown[];
      stats: DashboardStats;
    }>(`/api/roadmaps/${roadmapId}/skills`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteRoadmap: (roadmapId: string) =>
    request<{ ok: boolean }>(`/api/roadmaps/${roadmapId}`, { method: 'DELETE' }),

  // 4. Smart Skill Gap Analysis
  getSkillGap: (params?: { opportunityId?: string; category?: string }) => {
    const qs = params
      ? `?${new URLSearchParams(
          Object.entries(params)
            .filter(([, v]) => Boolean(v))
            .map(([k, v]) => [k, String(v)])
        )}`
      : '';
    return request<{ report: SkillGapReport }>(`/api/intelligence/skill-gap${qs}`);
  },

  addSkillFromGap: (payload: { skill: string; opportunityId?: string; category?: string }) =>
    request<{
      profile: CandidateProfile;
      recommendations: RecommendationBreakdown[];
      stats: DashboardStats;
      report: SkillGapReport;
    }>('/api/intelligence/skill-gap/add-skill', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // 5. Application Reminders
  listReminders: () => request<{ reminders: ApplicationReminder[] }>('/api/applications/reminders'),

  createReminder: (payload: { applicationId: string; title: string; dueAt: string }) =>
    request<{ id: string; ok: boolean }>('/api/applications/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  toggleReminder: (id: string, completed: boolean) =>
    request<{ ok: boolean; completed: boolean }>(`/api/applications/reminders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),

  deleteReminder: (id: string) =>
    request<{ ok: boolean }>(`/api/applications/reminders/${id}`, { method: 'DELETE' }),

  // 6. Smart Job Alerts
  getAlertsOverview: () =>
    request<{
      alerts: JobAlertRule[];
      preferences: NotificationPreferences;
      deadlines: DeadlineReminderItem[];
    }>('/api/alerts'),

  createAlert: (payload: {
    name: string;
    opportunityType: 'all' | 'job' | 'internship';
    query?: string;
    location?: string;
    workMode?: string;
    minCompensation?: number;
    skills?: string[];
    frequency?: 'instant' | 'daily' | 'weekly';
  }) =>
    request<{ id: string; ok: boolean }>('/api/alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAlert: (id: string, payload: { active?: boolean; frequency?: 'instant' | 'daily' | 'weekly' }) =>
    request<{ ok: boolean }>(`/api/alerts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAlert: (id: string) => request<{ ok: boolean }>(`/api/alerts/${id}`, { method: 'DELETE' }),

  updateNotificationPreferences: (prefs: NotificationPreferences) =>
    request<{ preferences: NotificationPreferences }>('/api/alerts/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),

  scanAlerts: () =>
    request<{ createdCount: number; notifications: NotificationItem[] }>('/api/alerts/scan', {
      method: 'POST',
    }),

  // 8. Salary & Stipend Insights
  getCompensationInsights: () =>
    request<CompensationInsightsResponse>('/api/insights/compensation'),

  // 11. Dashboard Progress
  getDashboardProgress: () =>
    request<{ progress: CareerProgressSummary }>('/api/dashboard/progress'),
};

export interface RecruiterInterviewRow {
  id: string;
  user_id: string;
  opportunity_title: string;
  round_name: string;
  round_type: string;
  status: string;
  selected_date: string | null;
  selected_time: string | null;
  meeting_platform: string;
  meeting_link: string;
  candidate_name: string;
}

export const recruiterApi = {
  getOverview: () =>
    request<{
      company: Company | null;
      metrics: RecruiterDashboardMetrics;
      opportunities: Opportunity[];
      applicants: RecruiterApplicant[];
      interviews: RecruiterInterviewRow[];
    }>('/api/recruiter/overview'),

  updateCompany: (payload: Partial<Company>) =>
    request<{ company: Company }>('/api/recruiter/company', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  checkDuplicate: (title: string, type: 'job' | 'internship') =>
    request<{ duplicates: { id: string; title: string; status: string; location: string }[] }>(
      '/api/recruiter/opportunities/check-duplicate',
      { method: 'POST', body: JSON.stringify({ title, type }) }
    ),

  createOpportunity: (payload: {
    type: 'job' | 'internship';
    title: string;
    category: string;
    workMode: string;
    location: string;
    experienceLevel: string;
    employmentType?: string;
    duration?: string;
    compensationDisplay: string;
    numericMin: number;
    numericMax: number;
    requiredSkills: string[];
    niceToHaveSkills?: string[];
    description: string;
    keyResponsibilities?: string[];
    requirements?: string[];
    benefits?: string[];
    openings: number;
    validDays?: number;
  }) =>
    request<{
      opportunities: Opportunity[];
      metrics: RecruiterDashboardMetrics;
      duplicateWarning: string[];
    }>('/api/recruiter/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOpportunity: (id: string, payload: Record<string, unknown>) =>
    request<{ opportunities: Opportunity[]; metrics: RecruiterDashboardMetrics }>(
      `/api/recruiter/opportunities/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    ),

  deleteOpportunity: (id: string) =>
    request<{ opportunities: Opportunity[]; metrics: RecruiterDashboardMetrics }>(
      `/api/recruiter/opportunities/${id}`,
      { method: 'DELETE' }
    ),

  getCandidateProfile: (userId: string) =>
    request<{ profile: CandidateProfile }>(`/api/recruiter/candidates/${userId}`),

  updateApplicationStatus: (appId: string, status: ApplicationStatus, note?: string) =>
    request<{ applicants: RecruiterApplicant[]; metrics: RecruiterDashboardMetrics }>(
      `/api/recruiter/applications/${appId}/status`,
      { method: 'PUT', body: JSON.stringify({ status, note }) }
    ),

  scheduleInterview: (
    appId: string,
    payload: {
      roundName: string;
      roundType: string;
      selectedDate: string;
      selectedTime: string;
      meetingPlatform: string;
      meetingLink?: string;
      interviewerName?: string;
      interviewerRole?: string;
      notes?: string;
      durationMinutes?: number;
      targetTimestamp?: number;
    }
  ) =>
    request<{
      interviewId: string;
      applicants: RecruiterApplicant[];
      metrics: RecruiterDashboardMetrics;
    }>(`/api/recruiter/applications/${appId}/schedule-interview`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export interface LiveJobItem {
  id: string;
  source: 'Remotive' | 'Arbeitnow' | 'Jobicy' | 'Adzuna India' | 'Jooble India' | 'Demo Dataset';
  sourceType: 'live-api' | 'demo-local';
  title: string;
  company: string;
  location: string;
  state: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site';
  type: 'job' | 'internship';
  sector: 'Private' | 'Government';
  employmentType: string;
  category: string;
  experienceLevel: string;
  salary: string | null;
  postedAt: string | null;
  deadline: string | null;
  applyUrl: string;
  summary: string;
  skills: string[];
}

export interface LiveSourceStatus {
  source: string;
  status: 'ok' | 'demo' | 'unconfigured' | 'unavailable';
  count: number;
  message: string;
}

export interface OfficialPortalLink {
  name: string;
  category: 'Government' | 'Internship' | 'All-India';
  description: string;
  url: string;
}

export interface LiveJobsResponse {
  items: LiveJobItem[];
  total: number;
  totalCached: number;
  cached: boolean;
  demoMode: boolean;
  demoCount: number;
  lastUpdated: string;
  sources: LiveSourceStatus[];
  officialPortals: OfficialPortalLink[];
}

export const liveJobsApi = {
  search: (params?: {
    q?: string;
    state?: string;
    workMode?: string;
    type?: 'all' | 'job' | 'internship';
    sector?: string;
    includeRemote?: boolean;
    refresh?: boolean;
  }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.state && params.state !== 'All') sp.set('state', params.state);
    if (params?.workMode && params.workMode !== 'All') sp.set('workMode', params.workMode);
    if (params?.type && params.type !== 'all') sp.set('type', params.type);
    if (params?.sector && params.sector !== 'All') sp.set('sector', params.sector);
    if (params?.includeRemote) sp.set('includeRemote', '1');
    if (params?.refresh) sp.set('refresh', '1');
    const qs = sp.toString();
    return request<LiveJobsResponse>(`/api/live-jobs${qs ? `?${qs}` : ''}`, {
      timeoutMs: 25_000,
    });
  },
};

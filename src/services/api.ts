import type {
  AdminDashboardMetrics,
  Application,
  ApplicationStatus,
  AuthUser,
  CandidateProfile,
  Company,
  DashboardStats,
  NotificationItem,
  Opportunity,
  OpportunityReport,
  RecommendationBreakdown,
  ScheduledInterview,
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

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = { error: text || 'Unexpected server response.' };
  }

  if (!res.ok) {
    throw new ApiError(
      String(data.error || `Request failed (${res.status})`),
      res.status,
      typeof data.code === 'string' ? data.code : undefined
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
    }>('/api/admin/stats'),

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

export const aiApi = {
  status: () => request<{ configured: boolean; model: string }>('/api/ai/status'),

  chat: (message: string, history: { role: 'user' | 'assistant'; content: string }[]) =>
    request<{ reply: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),

  analyzeResume: (resumeText: string, targetRole?: string) =>
    request<{ analysis: AiResumeAnalysisResult }>('/api/ai/resume-analysis', {
      method: 'POST',
      body: JSON.stringify({ resumeText, targetRole }),
    }),

  matchResumeToJd: (opportunityId: string, resumeText?: string) =>
    request<{ matchAnalysis: AiMatchAnalysisResult; opportunity: Opportunity }>('/api/ai/match-analysis', {
      method: 'POST',
      body: JSON.stringify({ opportunityId, resumeText }),
    }),

  interviewPrep: (opportunityId: string) =>
    request<{ prep: AiInterviewPrepResult }>('/api/ai/interview-prep', {
      method: 'POST',
      body: JSON.stringify({ opportunityId }),
    }),
};

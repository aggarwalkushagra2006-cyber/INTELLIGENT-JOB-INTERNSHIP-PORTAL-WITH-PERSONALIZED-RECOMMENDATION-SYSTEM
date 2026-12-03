export type OpportunityType = 'job' | 'internship';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

export type UserRole = 'candidate' | 'admin';

export interface HRContact {
  name: string;
  role: string;
  email: string;
  avatar?: string;
  linkedinUrl?: string;
}

export interface Company {
  id: string;
  name: string;
  logoText: string;
  brandColor: string;
  industry: string;
  website?: string;
  headquarters: string;
  description?: string;
  hrName: string;
  hrRole: string;
  hrEmail: string;
  verified: boolean;
  openRolesCount?: number;
}

export interface Opportunity {
  id: string;
  companyId?: string;
  title: string;
  company: string;
  companyLogoText: string;
  companyColor: string;
  type: OpportunityType;
  category: string;
  employmentType?: string;
  workMode: WorkMode;
  location: string;
  experienceLevel: 'Fresher / Entry' | '1-3 Years' | '3-5 Years' | '5+ Years';
  duration?: string;
  compensation: {
    amount: string;
    numericMin: number;
    numericMax: number;
    period: 'year' | 'month';
  };
  requiredSkills: string[];
  niceToHaveSkills?: string[];
  description: string;
  keyResponsibilities: string[];
  requirements?: string[];
  benefits?: string[];
  hrContact: HRContact;
  postedDate: string;
  postedAt?: string;
  expiresAt?: string;
  openings: number;
  applicantsCount: number;
  featured?: boolean;
  status?: 'active' | 'closed' | 'expired';
}

export interface Certification {
  title: string;
  issuer: string;
  year: string;
}

export interface ProfileProject {
  title: string;
  techStack: string;
  description: string;
  link?: string;
}

export interface ProfileExperience {
  company: string;
  role: string;
  duration: string;
  description: string;
}

export interface EducationEntry {
  id?: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  semester?: string;
  graduationYear: string;
  score: string;
}

export interface CandidateProfile {
  id?: string;
  name: string;
  email: string;
  phone: string;
  headline: string;
  currentRole: string;
  education: string;
  educationList?: EducationEntry[];
  experienceYears: number;
  skills: string[];
  preferredLocation: string;
  preferredType: 'all' | 'job' | 'internship';
  avatarUrl?: string;
  location?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  college?: string;
  degree?: string;
  semester?: string;
  graduationYear?: string;
  careerObjective?: string;
  professionalSummary?: string;
  softSkills?: string[];
  certifications?: Certification[];
  projects?: ProfileProject[];
  experience?: ProfileExperience[];
  preferredRoles?: string[];
  preferredLocations?: string[];
  careerInterests?: string[];
  expectedSalary?: string;
  expectedStipend?: string;
  resumeFilename?: string;
  resumeText?: string;
  resumeUploadedAt?: string;
  profileCompletion?: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
}

export type ApplicationStatus =
  | 'Applied'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Selected'
  | 'Rejected'
  | 'Withdrawn';

export interface ApplicationHistoryItem {
  id: string;
  status: ApplicationStatus;
  note: string;
  changedAt: string;
}

export interface Application {
  id: string;
  userId?: string;
  candidateName?: string;
  candidateEmail?: string;
  opportunityId: string;
  opportunityType?: OpportunityType;
  opportunityTitle: string;
  company: string;
  appliedDate: string;
  appliedAt?: string;
  updatedAt?: string;
  status: ApplicationStatus;
  resumeName: string;
  coverNote?: string;
  history?: ApplicationHistoryItem[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'application' | 'recommendation' | 'reminder';
}

export interface RecommendationBreakdown {
  opportunityId: string;
  score: number;
  skillOverlapScore: number;
  tfidfScore: number;
  preferenceScore: number;
  matchingSkills: string[];
  missingSkills: string[];
  bonusSkills: string[];
  recommendedSkillsToLearn: string[];
  explanation: string;
}

export interface DashboardStats {
  totalJobs: number;
  totalInternships: number;
  recommendedJobsCount: number;
  recommendedInternshipsCount: number;
  savedCount: number;
  appliedCount: number;
  profileCompletion: number;
  statusBreakdown: Record<string, number>;
}

export interface ResumeData {
  fullName: string;
  email: string;
  phone: string;
  github: string;
  linkedin: string;
  portfolio: string;
  summary: string;
  education: {
    institution: string;
    degree: string;
    year: string;
    score: string;
  }[];
  experience: {
    company: string;
    role: string;
    duration: string;
    highlights: string[];
  }[];
  projects: {
    title: string;
    techStack: string;
    description: string;
  }[];
  skills: string[];
}

export interface InterviewSlot {
  id: string;
  date: string;
  dateLabel: string;
  time: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  available: boolean;
  popularityTag?: 'Recommended' | 'Fast Filling' | 'Prime Time';
}

export type InterviewRoundType =
  | 'Technical'
  | 'HR / Culture'
  | 'System Design'
  | 'AI Mock Screening'
  | 'Hiring Manager';

export interface ScheduledInterview {
  id: string;
  applicationId?: string;
  opportunityId?: string;
  opportunityTitle: string;
  company: string;
  companyLogoText: string;
  companyColor: string;
  roundName: string;
  roundType: InterviewRoundType;
  status: 'Scheduled' | 'Pending Slot' | 'Completed' | 'Rescheduled';
  selectedDate?: string;
  selectedTime?: string;
  targetTimestamp?: number;
  interviewer: {
    name: string;
    role: string;
    avatar?: string;
    email?: string;
  };
  meetingPlatform: 'Google Meet' | 'Zoom' | 'CareerOrbit Live Room';
  meetingLink: string;
  notes?: string;
  availableSlots: InterviewSlot[];
  preparationTips?: string[];
  durationMinutes?: number;
}

export interface OpportunityReport {
  id: string;
  opportunityId: string;
  opportunityType: OpportunityType;
  opportunityTitle: string;
  companyName: string;
  reporterName?: string;
  reporterEmail?: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface AdminDashboardMetrics {
  totalUsers: number;
  activeJobs: number;
  activeInternships: number;
  closedOrExpired: number;
  totalApplications: number;
  totalCompanies: number;
  openReports: number;
  applicationsByStatus: { status: string; count: number }[];
  opportunitiesByCategory: { category: string; jobs: number; internships: number }[];
}

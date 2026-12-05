export type OpportunityType = 'job' | 'internship';

export type WorkMode = 'Remote' | 'Hybrid' | 'On-site';

export type UserRole = 'candidate' | 'recruiter' | 'admin';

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
  companyVerified?: boolean;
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
  companyId?: string;
  companyName?: string;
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
  totalRecruiters?: number;
  activeJobs: number;
  activeInternships: number;
  closedOrExpired: number;
  expiringSoon?: number;
  unverifiedCompanies?: number;
  totalApplications: number;
  totalCompanies: number;
  openReports: number;
  applicationsByStatus: { status: string; count: number }[];
  opportunitiesByCategory: { category: string; jobs: number; internships: number }[];
}

// --- 1. AI Resume Intelligence ---
export interface ResumeSectionCheck {
  section: string;
  status: 'present' | 'weak' | 'missing';
  score: number;
  details: string;
}

export interface ResumeIntelligenceReport {
  id?: string;
  filename: string;
  targetRole: string;
  opportunityId?: string | null;
  atsScore: number;
  breakdown: {
    structureScore: number;
    keywordMatchScore: number;
    quantifiedImpactScore: number;
    readabilityScore: number;
  };
  wordCount: number;
  actionVerbsFound: string[];
  quantifiedMetricsCount: number;
  detectedSkills: string[];
  matchedKeywords: string[];
  missingKeywords: string[];
  sections: ResumeSectionCheck[];
  suggestions: string[];
  jdSimilarityScore?: number;
  engine: 'deterministic-ats' | 'gemini-enhanced';
  geminiSummary?: string;
  geminiStrengths?: string[];
  geminiImprovements?: string[];
  createdAt?: string;
}

// --- 2. AI Mock Interview ---
export type MockInterviewType = 'Technical' | 'HR' | 'Mixed';
export type MockInterviewDifficulty = 'Entry / Intern' | 'Mid-Level' | 'Senior';

export interface MockInterviewQuestion {
  id: string;
  prompt: string;
  category: 'Technical' | 'System Design' | 'Behavioral / HR' | 'Problem Solving';
  expectedKeywords: string[];
  hint: string;
}

export interface MockInterviewAnswerEval {
  questionId: string;
  answer: string;
  score: number;
  rubric: {
    relevance: number;
    keywordCoverage: number;
    structure: number;
    clarity: number;
  };
  matchedConcepts: string[];
  missingConcepts: string[];
  strengths: string[];
  improvements: string[];
  feedback: string;
  evaluatedBy: 'rubric-engine' | 'gemini-ai';
  answeredAt: string;
}

export interface MockInterviewSession {
  id: string;
  userId: string;
  roleTitle: string;
  interviewType: MockInterviewType;
  difficulty: MockInterviewDifficulty;
  opportunityId?: string | null;
  companyName?: string | null;
  generatedBy: 'question-bank' | 'gemini-ai';
  questions: MockInterviewQuestion[];
  answers: MockInterviewAnswerEval[];
  overallScore: number | null;
  feedbackSummary: string;
  status: 'in_progress' | 'completed';
  createdAt: string;
  completedAt?: string | null;
}

// --- 3. AI Career Roadmap ---
export interface RoadmapSkillItem {
  name: string;
  stage: 'Beginner' | 'Intermediate' | 'Advanced';
  description: string;
  estimatedHours: number;
  resourceHint: string;
  completed: boolean;
  inProfile?: boolean;
}

export interface RoadmapStage {
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  title: string;
  durationWeeks: number;
  goal: string;
  milestoneProject: string;
  skills: RoadmapSkillItem[];
}

export interface CareerRoadmap {
  id: string;
  userId: string;
  targetRole: string;
  generatedBy: 'portal-engine' | 'gemini-ai';
  readinessScore: number;
  matchingRoleCount: number;
  totalSkills: number;
  completedSkills: number;
  stages: RoadmapStage[];
  createdAt: string;
  updatedAt: string;
}

// --- 4. Smart Skill Gap Analysis ---
export interface MissingSkillPriority {
  skill: string;
  demandCount: number;
  percentOfRoles: number;
  estimatedScoreLift: number;
  recommendation: string;
  sampleRoles: string[];
}

export interface CategoryReadiness {
  category: string;
  roleCount: number;
  averageMatch: number;
  matchedSkillsCount: number;
  missingSkillsCount: number;
  topMissing: string[];
}

export interface SkillGapReport {
  scope: 'all' | 'category' | 'opportunity';
  targetLabel: string;
  readinessScore: number;
  userSkillsCount: number;
  analyzedRolesCount: number;
  matchingSkills: string[];
  bonusSkills: string[];
  missingSkills: MissingSkillPriority[];
  categoryReadiness: CategoryReadiness[];
  learningPlan: { step: number; skill: string; action: string; priority: 'High' | 'Medium' | 'Foundational' }[];
}

// --- 5. Application Reminders & Analytics ---
export interface ApplicationReminder {
  id: string;
  applicationId: string;
  opportunityTitle?: string;
  companyName?: string;
  title: string;
  dueAt: string;
  completed: boolean;
  createdAt: string;
}

// --- 6. Smart Job Alerts & Notification Preferences ---
export interface JobAlertRule {
  id: string;
  name: string;
  opportunityType: 'all' | 'job' | 'internship';
  query: string;
  location: string;
  workMode: string;
  minCompensation: number;
  skills: string[];
  frequency: 'instant' | 'daily' | 'weekly';
  active: boolean;
  matchingCount: number;
  matchingOpportunities?: Opportunity[];
  lastCheckedAt?: string;
  createdAt: string;
}

export interface NotificationPreferences {
  jobAlertsEnabled: boolean;
  deadlineRemindersEnabled: boolean;
  statusUpdatesEnabled: boolean;
  interviewRemindersEnabled: boolean;
  digestFrequency: 'instant' | 'daily' | 'weekly';
  minMatchScore: number;
  updatedAt?: string;
}

export interface DeadlineReminderItem {
  opportunityId: string;
  title: string;
  company: string;
  type: OpportunityType;
  expiresAt: string;
  daysLeft: number;
  isSaved: boolean;
  hasApplied: boolean;
  matchScore: number;
}

// --- 7. Recruiter Portal ---
export interface RecruiterDashboardMetrics {
  activeJobs: number;
  activeInternships: number;
  closedOrExpired: number;
  totalApplicants: number;
  shortlistedCount: number;
  interviewsScheduled: number;
  selectedCount: number;
  pipelineByStatus: { status: string; count: number }[];
}

export interface RecruiterApplicant extends Application {
  candidateHeadline?: string;
  candidateLocation?: string;
  candidateSkills: string[];
  matchScore: number;
  profileCompletion: number;
  experienceYears: number;
  education?: string;
}

// --- 8. Salary & Stipend Insights ---
export interface CompensationBucket {
  label: string;
  count: number;
  min: number;
  avg: number;
  max: number;
  period: 'year' | 'month';
}

export interface CompensationInsightsResponse {
  datasetSummary: {
    activeJobsCount: number;
    activeInternshipsCount: number;
    avgJobAnnual: number;
    minJobAnnual: number;
    maxJobAnnual: number;
    avgInternshipMonthly: number;
    minInternshipMonthly: number;
    maxInternshipMonthly: number;
    isEstimatedDisclaimer: string;
  };
  jobsByCategory: CompensationBucket[];
  internshipsByCategory: CompensationBucket[];
  jobsByLocation: CompensationBucket[];
  internshipsByLocation: CompensationBucket[];
  jobsByWorkMode: CompensationBucket[];
  internshipsByWorkMode: CompensationBucket[];
  jobsByExperience: CompensationBucket[];
}

// --- 10. Duplicate Detection ---
export interface DuplicateOpportunityPair {
  idA: string;
  titleA: string;
  companyA: string;
  locationA: string;
  statusA: string;
  idB: string;
  titleB: string;
  companyB: string;
  locationB: string;
  statusB: string;
  type: OpportunityType;
  similarityScore: number;
  reason: string;
}

// --- 11. Dashboard Activity & Career Progress ---
export interface DashboardActivityItem {
  id: string;
  kind: 'application' | 'interview' | 'notification' | 'mock_interview' | 'roadmap';
  title: string;
  description: string;
  timestamp: string;
  isoDate: string;
}

export interface CareerProgressSummary {
  profileCompletion: number;
  roadmapReadiness: number;
  roadmapTargetRole: string | null;
  mockInterviewsCompleted: number;
  avgMockScore: number | null;
  topMatchScore: number;
  latestAtsScore: number | null;
  activeAlertsCount: number;
  pendingRemindersCount: number;
  insights: { title: string; detail: string; actionTab: string; actionLabel: string }[];
  recentActivity: DashboardActivityItem[];
}


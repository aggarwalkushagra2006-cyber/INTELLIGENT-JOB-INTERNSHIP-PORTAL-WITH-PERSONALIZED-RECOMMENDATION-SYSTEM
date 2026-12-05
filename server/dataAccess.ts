import { queryAll, queryOne } from './db.ts';
import type {
  AdminDashboardMetrics,
  Application,
  ApplicationHistoryItem,
  ApplicationStatus,
  CandidateProfile,
  Company,
  DashboardStats,
  EducationEntry,
  NotificationItem,
  Opportunity,
  OpportunityReport,
  ScheduledInterview,
} from '../src/types/index.ts';

function formatRelativeDate(isoDate: string): string {
  if (!isoDate) return 'Recently';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffHours = Math.floor(diffMs / 3600000);
  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;
  const weeks = Math.floor(diffDays / 7);
  return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function listCompanies(): Company[] {
  const rows = queryAll<{
    id: string;
    name: string;
    logo_text: string;
    brand_color: string;
    industry: string;
    website: string;
    headquarters: string;
    description: string;
    hr_name: string;
    hr_role: string;
    hr_email: string;
    verified: number;
  }>('SELECT * FROM companies ORDER BY name ASC');

  return rows.map((c) => {
    const jobCount = queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM jobs WHERE company_id = ? AND status = 'active'",
      [c.id]
    );
    const intCount = queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM internships WHERE company_id = ? AND status = 'active'",
      [c.id]
    );
    return {
      id: c.id,
      name: c.name,
      logoText: c.logo_text,
      brandColor: c.brand_color,
      industry: c.industry,
      website: c.website,
      headquarters: c.headquarters,
      description: c.description,
      hrName: c.hr_name,
      hrRole: c.hr_role,
      hrEmail: c.hr_email,
      verified: Boolean(c.verified),
      openRolesCount: (jobCount?.cnt || 0) + (intCount?.cnt || 0),
    };
  });
}

export function listOpportunities(options?: {
  type?: 'job' | 'internship' | 'all';
  includeInactive?: boolean;
  companyId?: string;
}): Opportunity[] {
  const includeInactive = options?.includeInactive ?? false;
  const typeFilter = options?.type ?? 'all';
  const companyId = options?.companyId;
  const clauses: string[] = [];
  const params: string[] = [];
  if (!includeInactive) clauses.push("t.status = 'active'");
  if (companyId) {
    clauses.push('t.company_id = ?');
    params.push(companyId);
  }
  const whereClause = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const results: Opportunity[] = [];

  const getApplicantCount = (oppId: string) => {
    const row = queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM applications WHERE opportunity_id = ? AND status != 'Withdrawn'",
      [oppId]
    );
    return row?.cnt || 0;
  };

  if (typeFilter === 'all' || typeFilter === 'job') {
    const jobRows = queryAll<{
      id: string;
      company_id: string;
      title: string;
      category: string;
      work_mode: 'Remote' | 'Hybrid' | 'On-site';
      location: string;
      experience_level: 'Fresher / Entry' | '1-3 Years' | '3-5 Years' | '5+ Years';
      employment_type: string;
      salary_display: string;
      salary_min: number;
      salary_max: number;
      required_skills_json: string;
      nice_to_have_skills_json: string;
      description: string;
      responsibilities_json: string;
      requirements_json: string;
      benefits_json: string;
      openings: number;
      featured: number;
      status: 'active' | 'closed' | 'expired';
      posted_at: string;
      expires_at: string;
      company_name: string;
      logo_text: string;
      brand_color: string;
      company_verified: number;
      hr_name: string;
      hr_role: string;
      hr_email: string;
    }>(
      `SELECT t.*, c.name as company_name, c.logo_text, c.brand_color, c.verified as company_verified, c.hr_name, c.hr_role, c.hr_email
       FROM jobs t
       JOIN companies c ON t.company_id = c.id
       ${whereClause}
       ORDER BY t.posted_at DESC`,
      params
    );

    for (const j of jobRows) {
      results.push({
        id: j.id,
        companyId: j.company_id,
        title: j.title,
        company: j.company_name,
        companyLogoText: j.logo_text,
        companyColor: j.brand_color,
        companyVerified: Boolean(j.company_verified),
        type: 'job',
        category: j.category,
        employmentType: j.employment_type,
        workMode: j.work_mode,
        location: j.location,
        experienceLevel: j.experience_level,
        compensation: {
          amount: j.salary_display,
          numericMin: j.salary_min,
          numericMax: j.salary_max,
          period: 'year',
        },
        requiredSkills: safeParseJson<string[]>(j.required_skills_json, []),
        niceToHaveSkills: safeParseJson<string[]>(j.nice_to_have_skills_json, []),
        description: j.description,
        keyResponsibilities: safeParseJson<string[]>(j.responsibilities_json, []),
        requirements: safeParseJson<string[]>(j.requirements_json, []),
        benefits: safeParseJson<string[]>(j.benefits_json, []),
        hrContact: {
          name: j.hr_name,
          role: j.hr_role,
          email: j.hr_email,
        },
        postedDate: formatRelativeDate(j.posted_at),
        postedAt: j.posted_at,
        expiresAt: j.expires_at,
        openings: j.openings,
        applicantsCount: getApplicantCount(j.id),
        featured: Boolean(j.featured),
        status: j.status,
      });
    }
  }

  if (typeFilter === 'all' || typeFilter === 'internship') {
    const intRows = queryAll<{
      id: string;
      company_id: string;
      title: string;
      category: string;
      work_mode: 'Remote' | 'Hybrid' | 'On-site';
      location: string;
      duration: string;
      experience_level: 'Fresher / Entry' | '1-3 Years' | '3-5 Years' | '5+ Years';
      stipend_display: string;
      stipend_min: number;
      stipend_max: number;
      required_skills_json: string;
      nice_to_have_skills_json: string;
      description: string;
      responsibilities_json: string;
      requirements_json: string;
      benefits_json: string;
      openings: number;
      featured: number;
      status: 'active' | 'closed' | 'expired';
      posted_at: string;
      expires_at: string;
      company_name: string;
      logo_text: string;
      brand_color: string;
      company_verified: number;
      hr_name: string;
      hr_role: string;
      hr_email: string;
    }>(
      `SELECT t.*, c.name as company_name, c.logo_text, c.brand_color, c.verified as company_verified, c.hr_name, c.hr_role, c.hr_email
       FROM internships t
       JOIN companies c ON t.company_id = c.id
       ${whereClause}
       ORDER BY t.posted_at DESC`,
      params
    );

    for (const i of intRows) {
      results.push({
        id: i.id,
        companyId: i.company_id,
        title: i.title,
        company: i.company_name,
        companyLogoText: i.logo_text,
        companyColor: i.brand_color,
        companyVerified: Boolean(i.company_verified),
        type: 'internship',
        category: i.category,
        employmentType: 'Internship',
        workMode: i.work_mode,
        location: i.location,
        duration: i.duration,
        experienceLevel: i.experience_level,
        compensation: {
          amount: i.stipend_display,
          numericMin: i.stipend_min,
          numericMax: i.stipend_max,
          period: 'month',
        },
        requiredSkills: safeParseJson<string[]>(i.required_skills_json, []),
        niceToHaveSkills: safeParseJson<string[]>(i.nice_to_have_skills_json, []),
        description: i.description,
        keyResponsibilities: safeParseJson<string[]>(i.responsibilities_json, []),
        requirements: safeParseJson<string[]>(i.requirements_json, []),
        benefits: safeParseJson<string[]>(i.benefits_json, []),
        hrContact: {
          name: i.hr_name,
          role: i.hr_role,
          email: i.hr_email,
        },
        postedDate: formatRelativeDate(i.posted_at),
        postedAt: i.posted_at,
        expiresAt: i.expires_at,
        openings: i.openings,
        applicantsCount: getApplicantCount(i.id),
        featured: Boolean(i.featured),
        status: i.status,
      });
    }
  }

  return results.sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || ''));
}

export function getOpportunityById(id: string): Opportunity | null {
  const all = listOpportunities({ includeInactive: true });
  return all.find((o) => o.id === id) || null;
}

export function calculateProfileCompletion(profile: CandidateProfile): number {
  let score = 0;
  if (profile.name) score += 10;
  if (profile.email) score += 10;
  if (profile.phone) score += 8;
  if (profile.headline) score += 10;
  if ((profile.educationList && profile.educationList.length > 0) || profile.education) score += 12;
  if (profile.skills && profile.skills.length >= 3) score += 15;
  if (profile.projects && profile.projects.length >= 1) score += 10;
  if (profile.experience && profile.experience.length >= 1) score += 10;
  if (profile.resumeFilename || profile.resumeText) score += 10;
  if (profile.linkedinUrl || profile.githubUrl) score += 5;
  return Math.min(100, score);
}

export function getCandidateProfileByUserId(userId: string): CandidateProfile | null {
  const user = queryOne<{
    id: string;
    name: string;
    email: string;
    avatar_url: string;
  }>('SELECT id, name, email, avatar_url FROM users WHERE id = ?', [userId]);

  if (!user) return null;

  const prof = queryOne<{
    phone: string;
    headline: string;
    current_role: string;
    location: string;
    experience_years: number;
    career_objective: string;
    professional_summary: string;
    linkedin_url: string;
    github_url: string;
    portfolio_url: string;
    preferred_type: 'all' | 'job' | 'internship';
    preferred_roles_json: string;
    preferred_locations_json: string;
    career_interests_json: string;
    expected_salary: string;
    expected_stipend: string;
    resume_filename: string;
    resume_text: string;
    resume_uploaded_at: string;
    projects_json: string;
    experience_json: string;
    certifications_json: string;
    soft_skills_json: string;
  }>('SELECT * FROM user_profiles WHERE user_id = ?', [userId]);

  const skillRows = queryAll<{ name: string }>(
    `SELECT s.name FROM user_skills us JOIN skills s ON us.skill_id = s.id WHERE us.user_id = ?`,
    [userId]
  );

  const eduRows = queryAll<{
    id: string;
    institution: string;
    degree: string;
    field_of_study: string;
    semester: string;
    graduation_year: string;
    score: string;
  }>('SELECT * FROM education WHERE user_id = ?', [userId]);

  const educationList: EducationEntry[] = eduRows.map((e) => ({
    id: e.id,
    institution: e.institution,
    degree: e.degree,
    fieldOfStudy: e.field_of_study,
    semester: e.semester,
    graduationYear: e.graduation_year,
    score: e.score,
  }));

  const primaryEdu = educationList[0];
  const preferredLocations = safeParseJson<string[]>(prof?.preferred_locations_json, []);

  const profile: CandidateProfile = {
    id: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatar_url || '',
    phone: prof?.phone || '',
    headline: prof?.headline || '',
    currentRole: prof?.current_role || '',
    location: prof?.location || '',
    education: primaryEdu
      ? `${primaryEdu.degree}${primaryEdu.fieldOfStudy ? ` in ${primaryEdu.fieldOfStudy}` : ''} — ${primaryEdu.institution}`
      : '',
    college: primaryEdu?.institution || '',
    degree: primaryEdu ? `${primaryEdu.degree}${primaryEdu.fieldOfStudy ? ` in ${primaryEdu.fieldOfStudy}` : ''}` : '',
    semester: primaryEdu?.semester || '',
    graduationYear: primaryEdu?.graduationYear || '',
    educationList,
    experienceYears: prof?.experience_years || 0,
    skills: skillRows.map((s) => s.name),
    preferredLocation: preferredLocations.join(' / ') || prof?.location || 'Remote',
    preferredType: prof?.preferred_type || 'all',
    linkedinUrl: prof?.linkedin_url || '',
    githubUrl: prof?.github_url || '',
    portfolioUrl: prof?.portfolio_url || '',
    careerObjective: prof?.career_objective || '',
    professionalSummary: prof?.professional_summary || '',
    softSkills: safeParseJson(prof?.soft_skills_json, []),
    certifications: safeParseJson(prof?.certifications_json, []),
    projects: safeParseJson(prof?.projects_json, []),
    experience: safeParseJson(prof?.experience_json, []),
    preferredRoles: safeParseJson(prof?.preferred_roles_json, []),
    preferredLocations,
    careerInterests: safeParseJson(prof?.career_interests_json, []),
    expectedSalary: prof?.expected_salary || '',
    expectedStipend: prof?.expected_stipend || '',
    resumeFilename: prof?.resume_filename || '',
    resumeText: prof?.resume_text || '',
    resumeUploadedAt: prof?.resume_uploaded_at || '',
  };

  profile.profileCompletion = calculateProfileCompletion(profile);
  return profile;
}

export function listApplicationsByUser(userId: string): Application[] {
  const rows = queryAll<{
    id: string;
    user_id: string;
    opportunity_type: 'job' | 'internship';
    opportunity_id: string;
    opportunity_title: string;
    company_name: string;
    status: ApplicationStatus;
    resume_name: string;
    cover_note: string;
    applied_at: string;
    updated_at: string;
  }>('SELECT * FROM applications WHERE user_id = ? ORDER BY applied_at DESC', [userId]);

  return rows.map((r) => {
    const historyRows = queryAll<{
      id: string;
      status: ApplicationStatus;
      note: string;
      changed_at: string;
    }>(
      'SELECT id, status, note, changed_at FROM application_history WHERE application_id = ? ORDER BY changed_at ASC',
      [r.id]
    );
    const history: ApplicationHistoryItem[] = historyRows.map((h) => ({
      id: h.id,
      status: h.status,
      note: h.note,
      changedAt: h.changed_at,
    }));

    return {
      id: r.id,
      userId: r.user_id,
      opportunityType: r.opportunity_type,
      opportunityId: r.opportunity_id,
      opportunityTitle: r.opportunity_title,
      company: r.company_name,
      appliedDate: formatRelativeDate(r.applied_at),
      appliedAt: r.applied_at,
      updatedAt: r.updated_at,
      status: r.status,
      resumeName: r.resume_name,
      coverNote: r.cover_note,
      history,
    };
  });
}

export function listSavedIdsByUser(userId: string): string[] {
  const rows = queryAll<{ opportunity_id: string }>(
    'SELECT opportunity_id FROM saved_opportunities WHERE user_id = ? ORDER BY saved_at DESC',
    [userId]
  );
  return rows.map((r) => r.opportunity_id);
}

export function listInterviewsByUser(userId: string): ScheduledInterview[] {
  const rows = queryAll<{
    id: string;
    application_id: string | null;
    opportunity_id: string | null;
    opportunity_title: string;
    company_name: string;
    company_logo_text: string;
    company_color: string;
    round_name: string;
    round_type: ScheduledInterview['roundType'];
    status: ScheduledInterview['status'];
    selected_date: string | null;
    selected_time: string | null;
    target_timestamp: number | null;
    interviewer_json: string;
    meeting_platform: ScheduledInterview['meetingPlatform'];
    meeting_link: string;
    notes: string;
    available_slots_json: string;
    preparation_tips_json: string;
    duration_minutes: number;
  }>('SELECT * FROM interviews WHERE user_id = ? ORDER BY created_at DESC', [userId]);

  return rows.map((r) => ({
    id: r.id,
    applicationId: r.application_id || undefined,
    opportunityId: r.opportunity_id || undefined,
    opportunityTitle: r.opportunity_title,
    company: r.company_name,
    companyLogoText: r.company_logo_text,
    companyColor: r.company_color,
    roundName: r.round_name,
    roundType: r.round_type,
    status: r.status,
    selectedDate: r.selected_date || undefined,
    selectedTime: r.selected_time || undefined,
    targetTimestamp: r.target_timestamp || undefined,
    interviewer: safeParseJson(r.interviewer_json, { name: 'Hiring Lead', role: 'Interviewer' }),
    meetingPlatform: r.meeting_platform,
    meetingLink: r.meeting_link,
    notes: r.notes,
    availableSlots: safeParseJson(r.available_slots_json, []),
    preparationTips: safeParseJson(r.preparation_tips_json, []),
    durationMinutes: r.duration_minutes,
  }));
}

export function listNotificationsByUser(userId: string): NotificationItem[] {
  const rows = queryAll<{
    id: string;
    title: string;
    message: string;
    type: NotificationItem['type'];
    read: number;
    created_at: string;
  }>('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30', [userId]);

  return rows.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    read: Boolean(n.read),
    timestamp: formatRelativeDate(n.created_at),
  }));
}

export function getDashboardStatsForUser(userId: string): DashboardStats {
  const jobsCount = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM jobs WHERE status = 'active'")?.cnt || 0;
  const intCount = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM internships WHERE status = 'active'")?.cnt || 0;
  const recJobsCount =
    queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM recommendations WHERE user_id = ? AND opportunity_type = 'job' AND match_score >= 65",
      [userId]
    )?.cnt || 0;
  const recIntCount =
    queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM recommendations WHERE user_id = ? AND opportunity_type = 'internship' AND match_score >= 65",
      [userId]
    )?.cnt || 0;
  const savedCount =
    queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM saved_opportunities WHERE user_id = ?', [userId])?.cnt || 0;
  const appliedRows = queryAll<{ status: string }>(
    "SELECT status FROM applications WHERE user_id = ? AND status != 'Withdrawn'",
    [userId]
  );

  const statusBreakdown: Record<string, number> = {};
  for (const row of appliedRows) {
    statusBreakdown[row.status] = (statusBreakdown[row.status] || 0) + 1;
  }

  const profile = getCandidateProfileByUserId(userId);

  return {
    totalJobs: jobsCount,
    totalInternships: intCount,
    recommendedJobsCount: recJobsCount,
    recommendedInternshipsCount: recIntCount,
    savedCount,
    appliedCount: appliedRows.length,
    profileCompletion: profile?.profileCompletion || 0,
    statusBreakdown,
  };
}

export function getAdminMetrics(): AdminDashboardMetrics {
  const totalUsers = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM users WHERE role = 'candidate'")?.cnt || 0;
  const totalRecruiters = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM users WHERE role = 'recruiter'")?.cnt || 0;
  const activeJobs = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM jobs WHERE status = 'active'")?.cnt || 0;
  const activeInternships = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM internships WHERE status = 'active'")?.cnt || 0;
  const closedJobs = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM jobs WHERE status != 'active'")?.cnt || 0;
  const closedInts = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM internships WHERE status != 'active'")?.cnt || 0;
  const in14DaysIso = new Date(Date.now() + 14 * 86400000).toISOString();
  const expJobs = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM jobs WHERE status = 'active' AND expires_at <= ?", [in14DaysIso])?.cnt || 0;
  const expInts = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM internships WHERE status = 'active' AND expires_at <= ?", [in14DaysIso])?.cnt || 0;
  const totalApplications = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM applications')?.cnt || 0;
  const totalCompanies = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM companies')?.cnt || 0;
  const unverifiedCompanies = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM companies WHERE verified = 0')?.cnt || 0;
  const openReports = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM reported_opportunities WHERE status = 'open'")?.cnt || 0;

  const statusRows = queryAll<{ status: string; count: number }>(
    'SELECT status, COUNT(*) as count FROM applications GROUP BY status'
  );

  const jobCatRows = queryAll<{ category: string; cnt: number }>(
    'SELECT category, COUNT(*) as cnt FROM jobs GROUP BY category'
  );
  const intCatRows = queryAll<{ category: string; cnt: number }>(
    'SELECT category, COUNT(*) as cnt FROM internships GROUP BY category'
  );

  const catMap = new Map<string, { jobs: number; internships: number }>();
  for (const r of jobCatRows) {
    catMap.set(r.category, { jobs: r.cnt, internships: 0 });
  }
  for (const r of intCatRows) {
    const cur = catMap.get(r.category) || { jobs: 0, internships: 0 };
    cur.internships = r.cnt;
    catMap.set(r.category, cur);
  }

  return {
    totalUsers,
    totalRecruiters,
    activeJobs,
    activeInternships,
    closedOrExpired: closedJobs + closedInts,
    expiringSoon: expJobs + expInts,
    unverifiedCompanies,
    totalApplications,
    totalCompanies,
    openReports,
    applicationsByStatus: statusRows,
    opportunitiesByCategory: Array.from(catMap.entries()).map(([category, counts]) => ({
      category,
      jobs: counts.jobs,
      internships: counts.internships,
    })),
  };
}

export function listAllReports(): OpportunityReport[] {
  const rows = queryAll<{
    id: string;
    opportunity_id: string;
    opportunity_type: 'job' | 'internship';
    opportunity_title: string;
    company_name: string;
    reason: string;
    details: string;
    status: OpportunityReport['status'];
    created_at: string;
    reporter_name: string | null;
    reporter_email: string | null;
  }>(
    `SELECT r.*, u.name as reporter_name, u.email as reporter_email
     FROM reported_opportunities r
     LEFT JOIN users u ON r.reporter_user_id = u.id
     ORDER BY r.created_at DESC`
  );

  return rows.map((r) => ({
    id: r.id,
    opportunityId: r.opportunity_id,
    opportunityType: r.opportunity_type,
    opportunityTitle: r.opportunity_title,
    companyName: r.company_name,
    reporterName: r.reporter_name || 'Candidate',
    reporterEmail: r.reporter_email || '',
    reason: r.reason,
    details: r.details,
    status: r.status,
    createdAt: formatRelativeDate(r.created_at),
  }));
}

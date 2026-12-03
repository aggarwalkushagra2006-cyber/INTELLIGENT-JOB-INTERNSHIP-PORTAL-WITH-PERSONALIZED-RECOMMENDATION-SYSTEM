import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { execute, queryOne, runTransaction, upsertUserSkill } from '../db.ts';
import {
  getCandidateProfileByUserId,
  getDashboardStatsForUser,
  getOpportunityById,
  listApplicationsByUser,
  listCompanies,
  listInterviewsByUser,
  listNotificationsByUser,
  listOpportunities,
  listSavedIdsByUser,
} from '../dataAccess.ts';
import {
  computeRecommendationsForProfile,
  getStoredRecommendations,
  refreshUserRecommendationsInDb,
} from '../recommendationEngine.ts';
import { getSessionUser, requireAuth, type AuthenticatedRequest } from './auth.ts';
import type { Opportunity } from '../../src/types/index.ts';

function filterAndSortOpportunities(
  items: Opportunity[],
  query: Request['query'],
  recScoreMap: Map<string, number>
): { items: Opportunity[]; total: number; page: number; pageSize: number } {
  const search = String(query.search || '').trim().toLowerCase();
  const location = String(query.location || '').trim().toLowerCase();
  const workMode = String(query.workMode || '').trim();
  const experience = String(query.experienceLevel || '').trim();
  const category = String(query.category || '').trim();
  const skill = String(query.skill || '').trim().toLowerCase();
  const employmentType = String(query.employmentType || '').trim();
  const minComp = Number(query.minCompensation || 0);
  const sortBy = String(query.sort || 'relevance');
  const page = Math.max(1, Number(query.page || 1));
  const pageSize = Math.max(1, Math.min(50, Number(query.pageSize || 12)));

  let filtered = items.filter((opp) => {
    if (search) {
      const hay = `${opp.title} ${opp.company} ${opp.category} ${opp.description} ${opp.requiredSkills.join(' ')}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (location && location !== 'all') {
      if (!opp.location.toLowerCase().includes(location)) return false;
    }
    if (workMode && workMode !== 'All') {
      if (opp.workMode !== workMode) return false;
    }
    if (experience && experience !== 'All') {
      if (opp.experienceLevel !== experience) return false;
    }
    if (category && category !== 'All') {
      if (opp.category !== category) return false;
    }
    if (employmentType && employmentType !== 'All') {
      if ((opp.employmentType || '') !== employmentType) return false;
    }
    if (skill) {
      const hasSkill =
        opp.requiredSkills.some((s) => s.toLowerCase().includes(skill)) ||
        (opp.niceToHaveSkills || []).some((s) => s.toLowerCase().includes(skill));
      if (!hasSkill) return false;
    }
    if (minComp > 0 && opp.compensation.numericMax < minComp) {
      return false;
    }
    return true;
  });

  if (sortBy === 'newest') {
    filtered = filtered.sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || ''));
  } else {
    filtered = filtered.sort((a, b) => {
      const scoreB = recScoreMap.get(b.id) || 0;
      const scoreA = recScoreMap.get(a.id) || 0;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return (b.postedAt || '').localeCompare(a.postedAt || '');
    });
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  const paged = filtered.slice(start, start + pageSize);

  return { items: paged, total, page, pageSize };
}

export function createPortalRouter(): Router {
  const router = Router();

  // Public Landing Page Overview (Real DB metrics + featured roles + skill demand)
  router.get('/public/overview', (_req: Request, res: Response) => {
    const jobs = listOpportunities({ type: 'job' });
    const internships = listOpportunities({ type: 'internship' });
    const companies = listCompanies();
    const totalApplications = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM applications')?.cnt || 0;
    const totalCandidates = queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM users WHERE role = 'candidate'")?.cnt || 0;

    const skillCounts: Record<string, number> = {};
    for (const opp of [...jobs, ...internships]) {
      for (const sk of opp.requiredSkills) {
        skillCounts[sk] = (skillCounts[sk] || 0) + 1;
      }
    }
    const topSkills = Object.entries(skillCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([skill, count]) => ({ skill, count }));

    res.json({
      stats: {
        totalJobs: jobs.length,
        totalInternships: internships.length,
        totalCompanies: companies.length,
        totalApplications,
        totalCandidates,
      },
      featuredJobs: jobs.slice(0, 6),
      featuredInternships: internships.slice(0, 6),
      companies,
      topSkills,
    });
  });

  // Public Companies List
  router.get('/companies', (_req: Request, res: Response) => {
    res.json({ companies: listCompanies() });
  });

  // Public / Personalized Opportunities List
  router.get('/opportunities', (req: Request, res: Response) => {
    const user = getSessionUser(req);
    const typeParam = req.query.type === 'job' || req.query.type === 'internship' ? req.query.type : 'all';
    const all = listOpportunities({ type: typeParam });
    const recMap = new Map<string, number>();

    if (user && user.role === 'candidate') {
      const profile = getCandidateProfileByUserId(user.id);
      if (profile) {
        const recs = computeRecommendationsForProfile(profile, all);
        for (const r of recs) recMap.set(r.opportunityId, r.score);
      }
    }

    const result = filterAndSortOpportunities(all, req.query, recMap);
    res.json(result);
  });

  // Separate Jobs Endpoint
  router.get('/jobs', (req: Request, res: Response) => {
    const user = getSessionUser(req);
    const jobs = listOpportunities({ type: 'job' });
    const recMap = new Map<string, number>();
    if (user && user.role === 'candidate') {
      const profile = getCandidateProfileByUserId(user.id);
      if (profile) {
        for (const r of computeRecommendationsForProfile(profile, jobs)) {
          recMap.set(r.opportunityId, r.score);
        }
      }
    }
    res.json(filterAndSortOpportunities(jobs, req.query, recMap));
  });

  // Separate Internships Endpoint
  router.get('/internships', (req: Request, res: Response) => {
    const user = getSessionUser(req);
    const internships = listOpportunities({ type: 'internship' });
    const recMap = new Map<string, number>();
    if (user && user.role === 'candidate') {
      const profile = getCandidateProfileByUserId(user.id);
      if (profile) {
        for (const r of computeRecommendationsForProfile(profile, internships)) {
          recMap.set(r.opportunityId, r.score);
        }
      }
    }
    res.json(filterAndSortOpportunities(internships, req.query, recMap));
  });

  // Single Opportunity Details
  router.get('/opportunities/:id', (req: Request, res: Response) => {
    const opp = getOpportunityById(req.params.id);
    if (!opp) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    const user = getSessionUser(req);
    let recommendation = null;
    if (user && user.role === 'candidate') {
      const profile = getCandidateProfileByUserId(user.id);
      if (profile) {
        const computed = computeRecommendationsForProfile(profile, listOpportunities());
        recommendation = computed.find((r) => r.opportunityId === opp.id) || null;
      }
    }
    res.json({ opportunity: opp, recommendation });
  });

  // Report Opportunity
  router.post('/opportunities/:id/report', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const opp = getOpportunityById(req.params.id);
    if (!opp) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    const details = String(req.body?.details || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Please select a reason for reporting this opportunity.' });
      return;
    }

    const reportId = `rep-${crypto.randomUUID().slice(0, 8)}`;
    execute(
      `INSERT INTO reported_opportunities (
        id, opportunity_id, opportunity_type, opportunity_title, company_name,
        reporter_user_id, reason, details, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
      [
        reportId,
        opp.id,
        opp.type,
        opp.title,
        opp.company,
        req.authUser!.id,
        reason,
        details,
        new Date().toISOString(),
      ]
    );
    res.status(201).json({ ok: true, reportId });
  });

  // Candidate Full Bootstrap Bundle (DB-backed)
  router.get('/bootstrap', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const opportunities = listOpportunities();
    const profile = getCandidateProfileByUserId(userId);
    let recommendations = getStoredRecommendations(userId);
    if (profile && recommendations.length === 0) {
      recommendations = refreshUserRecommendationsInDb(userId, profile, opportunities);
    }

    res.json({
      user: req.authUser,
      profile,
      opportunities,
      companies: listCompanies(),
      applications: listApplicationsByUser(userId),
      savedIds: listSavedIdsByUser(userId),
      interviews: listInterviewsByUser(userId),
      notifications: listNotificationsByUser(userId),
      recommendations,
      stats: getDashboardStatsForUser(userId),
    });
  });

  // Dashboard Metrics
  router.get('/dashboard', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const stats = getDashboardStatsForUser(userId);
    const opportunities = listOpportunities();
    const profile = getCandidateProfileByUserId(userId);
    const recommendations = profile
      ? refreshUserRecommendationsInDb(userId, profile, opportunities)
      : [];

    res.json({
      stats,
      recentOpportunities: opportunities.slice(0, 6),
      recommendations: recommendations.slice(0, 6),
    });
  });

  // Recommendations (live compute + persist)
  router.get('/recommendations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const profile = getCandidateProfileByUserId(userId);
    if (!profile) {
      res.status(404).json({ error: 'Candidate profile not found.' });
      return;
    }
    const opportunities = listOpportunities();
    const recommendations = refreshUserRecommendationsInDb(userId, profile, opportunities);
    res.json({ recommendations });
  });

  // Profile Read & Update
  router.get('/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const profile = getCandidateProfileByUserId(req.authUser!.id);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ profile });
  });

  router.put('/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const body = req.body || {};
    const now = new Date().toISOString();

    runTransaction(() => {
      if (body.name || body.avatarUrl !== undefined) {
        execute(
          'UPDATE users SET name = COALESCE(?, name), avatar_url = COALESCE(?, avatar_url), updated_at = ? WHERE id = ?',
          [body.name ? String(body.name).trim() : null, body.avatarUrl !== undefined ? String(body.avatarUrl) : null, now, userId]
        );
      }

      const preferredLocations = Array.isArray(body.preferredLocations)
        ? body.preferredLocations
        : body.preferredLocation
        ? String(body.preferredLocation)
            .split('/')
            .map((s: string) => s.trim())
            .filter(Boolean)
        : [];

      execute(
        `INSERT INTO user_profiles (
          user_id, phone, headline, current_role, location, experience_years,
          career_objective, professional_summary, linkedin_url, github_url, portfolio_url,
          preferred_type, preferred_roles_json, preferred_locations_json, career_interests_json,
          expected_salary, expected_stipend, resume_filename, resume_text, resume_uploaded_at,
          projects_json, experience_json, certifications_json, soft_skills_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          phone = excluded.phone,
          headline = excluded.headline,
          current_role = excluded.current_role,
          location = excluded.location,
          experience_years = excluded.experience_years,
          career_objective = excluded.career_objective,
          professional_summary = excluded.professional_summary,
          linkedin_url = excluded.linkedin_url,
          github_url = excluded.github_url,
          portfolio_url = excluded.portfolio_url,
          preferred_type = excluded.preferred_type,
          preferred_roles_json = excluded.preferred_roles_json,
          preferred_locations_json = excluded.preferred_locations_json,
          career_interests_json = excluded.career_interests_json,
          expected_salary = excluded.expected_salary,
          expected_stipend = excluded.expected_stipend,
          resume_filename = COALESCE(NULLIF(excluded.resume_filename, ''), user_profiles.resume_filename),
          resume_text = COALESCE(NULLIF(excluded.resume_text, ''), user_profiles.resume_text),
          resume_uploaded_at = COALESCE(NULLIF(excluded.resume_uploaded_at, ''), user_profiles.resume_uploaded_at),
          projects_json = excluded.projects_json,
          experience_json = excluded.experience_json,
          certifications_json = excluded.certifications_json,
          soft_skills_json = excluded.soft_skills_json,
          updated_at = excluded.updated_at`,
        [
          userId,
          String(body.phone || ''),
          String(body.headline || ''),
          String(body.currentRole || ''),
          String(body.location || ''),
          Number(body.experienceYears || 0),
          String(body.careerObjective || ''),
          String(body.professionalSummary || ''),
          String(body.linkedinUrl || ''),
          String(body.githubUrl || ''),
          String(body.portfolioUrl || ''),
          body.preferredType === 'job' || body.preferredType === 'internship' ? body.preferredType : 'all',
          JSON.stringify(Array.isArray(body.preferredRoles) ? body.preferredRoles : []),
          JSON.stringify(preferredLocations),
          JSON.stringify(Array.isArray(body.careerInterests) ? body.careerInterests : []),
          String(body.expectedSalary || ''),
          String(body.expectedStipend || ''),
          String(body.resumeFilename || ''),
          String(body.resumeText || ''),
          String(body.resumeUploadedAt || ''),
          JSON.stringify(Array.isArray(body.projects) ? body.projects : []),
          JSON.stringify(Array.isArray(body.experience) ? body.experience : []),
          JSON.stringify(Array.isArray(body.certifications) ? body.certifications : []),
          JSON.stringify(Array.isArray(body.softSkills) ? body.softSkills : []),
          now,
        ]
      );

      if (Array.isArray(body.skills)) {
        execute('DELETE FROM user_skills WHERE user_id = ?', [userId]);
        for (const sk of body.skills) {
          upsertUserSkill(userId, String(sk || ''));
        }
      }

      if (Array.isArray(body.educationList)) {
        execute('DELETE FROM education WHERE user_id = ?', [userId]);
        for (const edu of body.educationList) {
          if (!edu?.institution && !edu?.degree) continue;
          execute(
            `INSERT INTO education (id, user_id, institution, degree, field_of_study, semester, graduation_year, score)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              edu.id || `edu-${crypto.randomUUID().slice(0, 8)}`,
              userId,
              String(edu.institution || ''),
              String(edu.degree || ''),
              String(edu.fieldOfStudy || ''),
              String(edu.semester || ''),
              String(edu.graduationYear || ''),
              String(edu.score || ''),
            ]
          );
        }
      } else if (body.college || body.degree) {
        execute('DELETE FROM education WHERE user_id = ?', [userId]);
        execute(
          `INSERT INTO education (id, user_id, institution, degree, field_of_study, semester, graduation_year, score)
           VALUES (?, ?, ?, ?, '', ?, ?, ?)`,
          [
            `edu-${crypto.randomUUID().slice(0, 8)}`,
            userId,
            String(body.college || ''),
            String(body.degree || ''),
            String(body.semester || ''),
            String(body.graduationYear || ''),
            '',
          ]
        );
      }
    });

    const updatedProfile = getCandidateProfileByUserId(userId)!;
    const recommendations = refreshUserRecommendationsInDb(userId, updatedProfile, listOpportunities());
    res.json({ profile: updatedProfile, recommendations, stats: getDashboardStatsForUser(userId) });
  });

  // Upload/Update Resume Text & Metadata
  router.post('/profile/resume', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const filename = String(req.body?.filename || '').trim();
    const resumeText = String(req.body?.resumeText || '').trim();
    if (!filename && !resumeText) {
      res.status(400).json({ error: 'Resume filename or text content is required.' });
      return;
    }

    const now = new Date().toISOString();
    execute(
      `UPDATE user_profiles SET resume_filename = ?, resume_text = ?, resume_uploaded_at = ?, updated_at = ? WHERE user_id = ?`,
      [filename || 'Uploaded_Resume.pdf', resumeText, now, now, userId]
    );

    const updatedProfile = getCandidateProfileByUserId(userId)!;
    const recommendations = refreshUserRecommendationsInDb(userId, updatedProfile, listOpportunities());
    res.json({ profile: updatedProfile, recommendations, stats: getDashboardStatsForUser(userId) });
  });

  // Saved / Bookmarked Toggle
  router.post('/saved/toggle', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const opportunityId = String(req.body?.opportunityId || '').trim();
    const opp = getOpportunityById(opportunityId);
    if (!opp) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }

    const existing = queryOne<{ opportunity_id: string }>(
      'SELECT opportunity_id FROM saved_opportunities WHERE user_id = ? AND opportunity_id = ?',
      [userId, opportunityId]
    );

    let saved = false;
    if (existing) {
      execute('DELETE FROM saved_opportunities WHERE user_id = ? AND opportunity_id = ?', [userId, opportunityId]);
      saved = false;
    } else {
      execute(
        'INSERT INTO saved_opportunities (user_id, opportunity_id, opportunity_type, saved_at) VALUES (?, ?, ?, ?)',
        [userId, opportunityId, opp.type, new Date().toISOString()]
      );
      saved = true;
    }

    res.json({
      saved,
      savedIds: listSavedIdsByUser(userId),
      stats: getDashboardStatsForUser(userId),
    });
  });

  // Applications List & Submit & Withdraw
  router.get('/applications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ applications: listApplicationsByUser(req.authUser!.id) });
  });

  router.post('/applications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const opportunityId = String(req.body?.opportunityId || '').trim();
    const resumeName = String(req.body?.resumeName || 'Candidate_Resume.pdf').trim();
    const resumeDataUrl = String(req.body?.resumeDataUrl || '');
    const coverNote = String(req.body?.coverNote || '').trim();

    const opp = getOpportunityById(opportunityId);
    if (!opp || opp.status !== 'active') {
      res.status(404).json({ error: 'This opportunity is no longer active.' });
      return;
    }

    const duplicate = queryOne<{ id: string; status: string }>(
      "SELECT id, status FROM applications WHERE user_id = ? AND opportunity_id = ? AND status != 'Withdrawn'",
      [userId, opportunityId]
    );
    if (duplicate) {
      res.status(409).json({ error: 'You have already applied to this opportunity.' });
      return;
    }

    const appId = `app-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    runTransaction(() => {
      execute(
        `INSERT INTO applications (
          id, user_id, opportunity_type, opportunity_id, opportunity_title,
          company_name, status, resume_name, resume_data_url, cover_note, applied_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'Applied', ?, ?, ?, ?, ?)`,
        [appId, userId, opp.type, opp.id, opp.title, opp.company, resumeName, resumeDataUrl, coverNote, now, now]
      );
      execute(
        `INSERT INTO application_history (id, application_id, status, note, changed_at)
         VALUES (?, ?, 'Applied', 'Application submitted by candidate.', ?)`,
        [`ah-${crypto.randomUUID().slice(0, 8)}`, appId, now]
      );
      execute(
        `INSERT INTO notifications (id, user_id, title, message, type, read, created_at)
         VALUES (?, ?, ?, ?, 'application', 0, ?)`,
        [
          `notif-${crypto.randomUUID().slice(0, 8)}`,
          userId,
          `Application Submitted: ${opp.company}`,
          `Your application for ${opp.title} at ${opp.company} has been recorded.`,
          now,
        ]
      );
    });

    res.status(201).json({
      applications: listApplicationsByUser(userId),
      notifications: listNotificationsByUser(userId),
      stats: getDashboardStatsForUser(userId),
    });
  });

  router.post('/applications/:id/withdraw', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const appId = req.params.id;
    const row = queryOne<{ id: string; status: string; opportunity_title: string; company_name: string }>(
      'SELECT id, status, opportunity_title, company_name FROM applications WHERE id = ? AND user_id = ?',
      [appId, userId]
    );

    if (!row) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (row.status === 'Withdrawn') {
      res.status(400).json({ error: 'Application is already withdrawn.' });
      return;
    }

    const now = new Date().toISOString();
    runTransaction(() => {
      execute("UPDATE applications SET status = 'Withdrawn', updated_at = ? WHERE id = ?", [now, appId]);
      execute(
        `INSERT INTO application_history (id, application_id, status, note, changed_at)
         VALUES (?, ?, 'Withdrawn', 'Withdrawn by candidate.', ?)`,
        [`ah-${crypto.randomUUID().slice(0, 8)}`, appId, now]
      );
    });

    res.json({
      applications: listApplicationsByUser(userId),
      stats: getDashboardStatsForUser(userId),
    });
  });

  // Interviews Slot Booking, Rescheduling & Creation
  router.post('/interviews', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const body = req.body || {};
    const id = String(body.id || `int-${crypto.randomUUID().slice(0, 8)}`);
    const now = new Date().toISOString();

    execute(
      `INSERT INTO interviews (
        id, user_id, application_id, opportunity_id, opportunity_title, company_name,
        company_logo_text, company_color, round_name, round_type, status, selected_date,
        selected_time, target_timestamp, interviewer_json, meeting_platform, meeting_link,
        notes, available_slots_json, preparation_tips_json, duration_minutes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        body.applicationId || null,
        body.opportunityId || null,
        String(body.opportunityTitle || 'Mock Technical Interview'),
        String(body.company || 'CareerOrbit AI'),
        String(body.companyLogoText || 'CO'),
        String(body.companyColor || '#4F46E5'),
        String(body.roundName || 'Technical Screening Round'),
        String(body.roundType || 'Technical'),
        String(body.status || 'Scheduled'),
        body.selectedDate || null,
        body.selectedTime || null,
        body.targetTimestamp || Date.now() + 24 * 3600 * 1000,
        JSON.stringify(body.interviewer || { name: 'Technical Lead', role: 'Panelist' }),
        String(body.meetingPlatform || 'Google Meet'),
        String(body.meetingLink || 'https://meet.google.com/career-orbit-live'),
        String(body.notes || ''),
        JSON.stringify(body.availableSlots || []),
        JSON.stringify(body.preparationTips || []),
        Number(body.durationMinutes || 45),
        now,
      ]
    );

    res.status(201).json({ interviews: listInterviewsByUser(userId) });
  });

  router.put('/interviews/:id/confirm', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    const interviewId = req.params.id;
    const { selectedDate, selectedTime, targetTimestamp } = req.body || {};
    const existing = queryOne<{ id: string }>('SELECT id FROM interviews WHERE id = ? AND user_id = ?', [
      interviewId,
      userId,
    ]);
    if (!existing) {
      res.status(404).json({ error: 'Interview not found.' });
      return;
    }

    execute(
      `UPDATE interviews SET status = 'Scheduled', selected_date = ?, selected_time = ?, target_timestamp = ? WHERE id = ? AND user_id = ?`,
      [
        String(selectedDate || ''),
        String(selectedTime || ''),
        Number(targetTimestamp || Date.now() + 24 * 3600 * 1000),
        interviewId,
        userId,
      ]
    );

    res.json({ interviews: listInterviewsByUser(userId) });
  });

  // Notifications
  router.post('/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    execute('UPDATE notifications SET read = 1 WHERE user_id = ?', [req.authUser!.id]);
    res.json({ notifications: listNotificationsByUser(req.authUser!.id) });
  });

  router.post('/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    execute('UPDATE notifications SET read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.authUser!.id]);
    res.json({ notifications: listNotificationsByUser(req.authUser!.id) });
  });

  return router;
}

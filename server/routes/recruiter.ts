import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db.ts';
import {
  calculateProfileCompletion,
  getCandidateProfileByUserId,
  listCompanies,
  listOpportunities,
} from '../dataAccess.ts';
import { computeRecommendationsForProfile } from '../recommendationEngine.ts';
import { findPotentialDuplicatesForDraft } from '../intelligence.ts';
import { sanitizeHttpUrl } from '../security.ts';
import { requireRecruiter, type AuthenticatedRequest } from './auth.ts';
import type {
  ApplicationStatus,
  RecruiterApplicant,
  RecruiterDashboardMetrics,
} from '../../src/types/index.ts';

export function createRecruiterRouter(): Router {
  const router = Router();
  router.use(requireRecruiter);

  const getCompanyForRecruiter = (companyId: string) =>
    listCompanies().find((c) => c.id === companyId) || null;

  const listApplicantsForCompany = (companyId: string): RecruiterApplicant[] => {
    const companyOpps = listOpportunities({ includeInactive: true, companyId });
    const oppIds = companyOpps.map((o) => o.id);
    if (oppIds.length === 0) return [];
    const oppMap = new Map(companyOpps.map((o) => [o.id, o]));

    const placeholders = oppIds.map(() => '?').join(', ');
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
      candidate_name: string;
      candidate_email: string;
    }>(
      `SELECT a.*, u.name as candidate_name, u.email as candidate_email
       FROM applications a
       JOIN users u ON a.user_id = u.id
       WHERE a.opportunity_id IN (${placeholders})
       ORDER BY a.applied_at DESC`,
      oppIds
    );

    return rows.map((r) => {
      const profile = getCandidateProfileByUserId(r.user_id);
      const opp = oppMap.get(r.opportunity_id);
      const rec = profile && opp ? computeRecommendationsForProfile(profile, [opp])[0] : null;
      return {
        id: r.id,
        userId: r.user_id,
        candidateName: r.candidate_name,
        candidateEmail: r.candidate_email,
        candidateHeadline: profile?.headline || '',
        candidateLocation: profile?.location || '',
        candidateSkills: profile?.skills || [],
        matchScore: rec?.score || 0,
        profileCompletion: profile ? calculateProfileCompletion(profile) : 0,
        experienceYears: profile?.experienceYears || 0,
        education: profile?.education || '',
        opportunityType: r.opportunity_type,
        opportunityId: r.opportunity_id,
        opportunityTitle: r.opportunity_title,
        company: r.company_name,
        appliedDate: new Date(r.applied_at).toLocaleDateString('en-IN', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        appliedAt: r.applied_at,
        updatedAt: r.updated_at,
        status: r.status,
        resumeName: r.resume_name,
        coverNote: r.cover_note,
      };
    });
  };

  const buildMetrics = (companyId: string): RecruiterDashboardMetrics => {
    const opps = listOpportunities({ includeInactive: true, companyId });
    const applicants = listApplicantsForCompany(companyId).filter((a) => a.status !== 'Withdrawn');
    const stages = ['Applied', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected'];
    const counts = new Map<string, number>();
    for (const a of applicants) counts.set(a.status, (counts.get(a.status) || 0) + 1);

    return {
      activeJobs: opps.filter((o) => o.type === 'job' && o.status === 'active').length,
      activeInternships: opps.filter((o) => o.type === 'internship' && o.status === 'active').length,
      closedOrExpired: opps.filter((o) => o.status !== 'active').length,
      totalApplicants: applicants.length,
      shortlistedCount: counts.get('Shortlisted') || 0,
      interviewsScheduled: counts.get('Interview Scheduled') || 0,
      selectedCount: counts.get('Selected') || 0,
      pipelineByStatus: stages.map((status) => ({ status, count: counts.get(status) || 0 })),
    };
  };

  // Overview bundle
  router.get('/overview', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const company = getCompanyForRecruiter(companyId);
    const opportunities = listOpportunities({ includeInactive: true, companyId });
    const applicants = listApplicantsForCompany(companyId);
    const metrics = buildMetrics(companyId);

    const oppIds = opportunities.map((o) => o.id);
    const interviews =
      oppIds.length > 0
        ? queryAll<{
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
          }>(
            `SELECT i.id, i.user_id, i.opportunity_title, i.round_name, i.round_type, i.status,
                    i.selected_date, i.selected_time, i.meeting_platform, i.meeting_link, u.name as candidate_name
             FROM interviews i
             JOIN users u ON i.user_id = u.id
             WHERE i.opportunity_id IN (${oppIds.map(() => '?').join(', ')})
             ORDER BY i.created_at DESC`,
            oppIds
          )
        : [];

    res.json({ company, metrics, opportunities, applicants, interviews });
  });

  // Update Own Company Profile (cannot self-verify)
  router.put('/company', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const b = req.body || {};
    const safeWebsite = b.website !== undefined ? sanitizeHttpUrl(b.website, '') : null;

    execute(
      `UPDATE companies SET
        name = COALESCE(?, name),
        logo_text = COALESCE(?, logo_text),
        brand_color = COALESCE(?, brand_color),
        industry = COALESCE(?, industry),
        website = COALESCE(?, website),
        headquarters = COALESCE(?, headquarters),
        description = COALESCE(?, description),
        hr_name = COALESCE(?, hr_name),
        hr_role = COALESCE(?, hr_role),
        hr_email = COALESCE(?, hr_email)
       WHERE id = ?`,
      [
        b.name ? String(b.name).trim() : null,
        b.logoText ? String(b.logoText).trim().slice(0, 3).toUpperCase() : null,
        b.brandColor ? String(b.brandColor).trim() : null,
        b.industry ? String(b.industry).trim() : null,
        safeWebsite,
        b.headquarters ? String(b.headquarters).trim() : null,
        b.description !== undefined ? String(b.description).trim() : null,
        b.hrName ? String(b.hrName).trim() : null,
        b.hrRole ? String(b.hrRole).trim() : null,
        b.hrEmail ? String(b.hrEmail).trim() : null,
        companyId,
      ]
    );

    res.json({ company: getCompanyForRecruiter(companyId) });
  });

  // Duplicate check before posting
  router.post('/opportunities/check-duplicate', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const title = String(req.body?.title || '').trim();
    const type = req.body?.type === 'internship' ? 'internship' : 'job';
    if (title.length < 3) {
      res.json({ duplicates: [] });
      return;
    }
    const existing = listOpportunities({ includeInactive: true, companyId });
    const duplicates = findPotentialDuplicatesForDraft({ title, companyId, type }, existing);
    res.json({
      duplicates: duplicates.map((d) => ({ id: d.id, title: d.title, status: d.status, location: d.location })),
    });
  });

  // Post Job or Internship
  router.post('/opportunities', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const b = req.body || {};
    const type = b.type === 'internship' ? 'internship' : 'job';
    const title = String(b.title || '').trim();
    if (title.length < 3) {
      res.status(400).json({ error: 'Opportunity title (at least 3 characters) is required.' });
      return;
    }

    const existing = listOpportunities({ includeInactive: true, companyId });
    const duplicates = findPotentialDuplicatesForDraft({ title, companyId, type }, existing);
    const now = new Date().toISOString();
    const validDays = Math.max(7, Math.min(180, Number(b.validDays || 45)));
    const expiresAt = new Date(Date.now() + validDays * 86400000).toISOString();

    const reqSkills = JSON.stringify(Array.isArray(b.requiredSkills) ? b.requiredSkills : []);
    const niceSkills = JSON.stringify(Array.isArray(b.niceToHaveSkills) ? b.niceToHaveSkills : []);
    const resp = JSON.stringify(Array.isArray(b.keyResponsibilities) ? b.keyResponsibilities : []);
    const reqs = JSON.stringify(Array.isArray(b.requirements) ? b.requirements : []);
    const bens = JSON.stringify(Array.isArray(b.benefits) ? b.benefits : []);

    if (type === 'job') {
      const id = `job-${crypto.randomUUID().slice(0, 8)}`;
      execute(
        `INSERT INTO jobs (
          id, company_id, title, category, work_mode, location, experience_level, employment_type,
          salary_display, salary_min, salary_max, required_skills_json, nice_to_have_skills_json,
          description, responsibilities_json, requirements_json, benefits_json, openings, featured, status, posted_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)`,
        [
          id,
          companyId,
          title,
          String(b.category || 'Full Stack Engineering'),
          String(b.workMode || 'Hybrid'),
          String(b.location || 'Bengaluru, Karnataka'),
          String(b.experienceLevel || '1-3 Years'),
          String(b.employmentType || 'Full-Time'),
          String(b.compensationDisplay || '₹12,00,000 - ₹18,00,000 / year'),
          Math.max(0, Number(b.numericMin || 1200000)),
          Math.max(0, Number(b.numericMax || 1800000)),
          reqSkills,
          niceSkills,
          String(b.description || ''),
          resp,
          reqs,
          bens,
          Math.max(1, Number(b.openings || 1)),
          now,
          expiresAt,
        ]
      );
    } else {
      const id = `int-opp-${crypto.randomUUID().slice(0, 8)}`;
      execute(
        `INSERT INTO internships (
          id, company_id, title, category, work_mode, location, duration, experience_level,
          stipend_display, stipend_min, stipend_max, required_skills_json, nice_to_have_skills_json,
          description, responsibilities_json, requirements_json, benefits_json, openings, featured, status, posted_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)`,
        [
          id,
          companyId,
          title,
          String(b.category || 'Full Stack Engineering'),
          String(b.workMode || 'Hybrid'),
          String(b.location || 'Bengaluru, Karnataka'),
          String(b.duration || '6 Months'),
          String(b.experienceLevel || 'Fresher / Entry'),
          String(b.compensationDisplay || '₹40,000 / month'),
          Math.max(0, Number(b.numericMin || 40000)),
          Math.max(0, Number(b.numericMax || 40000)),
          reqSkills,
          niceSkills,
          String(b.description || ''),
          resp,
          reqs,
          bens,
          Math.max(1, Number(b.openings || 2)),
          now,
          expiresAt,
        ]
      );
    }

    res.status(201).json({
      opportunities: listOpportunities({ includeInactive: true, companyId }),
      metrics: buildMetrics(companyId),
      duplicateWarning: duplicates.length > 0 ? duplicates.map((d) => d.title) : [],
    });
  });

  // Update / Close / Renew own opportunity
  router.put('/opportunities/:id', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const id = req.params.id;
    const b = req.body || {};

    const jobRow = queryOne<{ id: string }>('SELECT id FROM jobs WHERE id = ? AND company_id = ?', [id, companyId]);
    const intRow = queryOne<{ id: string }>('SELECT id FROM internships WHERE id = ? AND company_id = ?', [id, companyId]);
    if (!jobRow && !intRow) {
      res.status(404).json({ error: 'Opportunity not found in your company workspace.' });
      return;
    }

    const newExpiresAt = b.extendDays
      ? new Date(Date.now() + Math.max(7, Math.min(180, Number(b.extendDays))) * 86400000).toISOString()
      : null;

    if (jobRow) {
      execute(
        `UPDATE jobs SET
          title = COALESCE(?, title),
          status = COALESCE(?, status),
          location = COALESCE(?, location),
          work_mode = COALESCE(?, work_mode),
          openings = COALESCE(?, openings),
          salary_display = COALESCE(?, salary_display),
          expires_at = COALESCE(?, expires_at)
         WHERE id = ? AND company_id = ?`,
        [
          b.title ?? null,
          b.status ?? null,
          b.location ?? null,
          b.workMode ?? null,
          b.openings ?? null,
          b.compensationDisplay ?? null,
          newExpiresAt,
          id,
          companyId,
        ]
      );
    } else {
      execute(
        `UPDATE internships SET
          title = COALESCE(?, title),
          status = COALESCE(?, status),
          location = COALESCE(?, location),
          work_mode = COALESCE(?, work_mode),
          openings = COALESCE(?, openings),
          stipend_display = COALESCE(?, stipend_display),
          expires_at = COALESCE(?, expires_at)
         WHERE id = ? AND company_id = ?`,
        [
          b.title ?? null,
          b.status ?? null,
          b.location ?? null,
          b.workMode ?? null,
          b.openings ?? null,
          b.compensationDisplay ?? null,
          newExpiresAt,
          id,
          companyId,
        ]
      );
    }

    res.json({
      opportunities: listOpportunities({ includeInactive: true, companyId }),
      metrics: buildMetrics(companyId),
    });
  });

  // Delete own opportunity
  router.delete('/opportunities/:id', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const id = req.params.id;
    execute('DELETE FROM jobs WHERE id = ? AND company_id = ?', [id, companyId]);
    execute('DELETE FROM internships WHERE id = ? AND company_id = ?', [id, companyId]);
    res.json({
      opportunities: listOpportunities({ includeInactive: true, companyId }),
      metrics: buildMetrics(companyId),
    });
  });

  // View Candidate Profile (strictly only candidates who applied to this company!)
  router.get('/candidates/:userId', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const targetUserId = req.params.userId;
    const companyOpps = listOpportunities({ includeInactive: true, companyId });
    const oppIds = companyOpps.map((o) => o.id);
    if (oppIds.length === 0) {
      res.status(403).json({ error: 'Not authorized to view this candidate profile.' });
      return;
    }
    const applied = queryOne<{ id: string }>(
      `SELECT id FROM applications WHERE user_id = ? AND opportunity_id IN (${oppIds.map(() => '?').join(', ')}) LIMIT 1`,
      [targetUserId, ...oppIds]
    );
    if (!applied) {
      res.status(403).json({ error: 'You may only view profiles of candidates who applied to your company.' });
      return;
    }

    const profile = getCandidateProfileByUserId(targetUserId);
    if (!profile) {
      res.status(404).json({ error: 'Candidate profile not found.' });
      return;
    }
    res.json({ profile });
  });

  // Update Application Status (scoped to company opportunities)
  router.put('/applications/:id/status', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const appId = req.params.id;
    const status = String(req.body?.status || '').trim() as ApplicationStatus;
    const note = String(req.body?.note || `Recruiter updated status to ${status}.`).trim();
    const validStatuses: ApplicationStatus[] = [
      'Applied',
      'Under Review',
      'Shortlisted',
      'Interview Scheduled',
      'Selected',
      'Rejected',
    ];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid application status.' });
      return;
    }

    const row = queryOne<{
      id: string;
      user_id: string;
      opportunity_id: string;
      opportunity_title: string;
      company_name: string;
    }>('SELECT id, user_id, opportunity_id, opportunity_title, company_name FROM applications WHERE id = ?', [appId]);

    if (!row) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const ownsOpp =
      queryOne('SELECT id FROM jobs WHERE id = ? AND company_id = ?', [row.opportunity_id, companyId]) ||
      queryOne('SELECT id FROM internships WHERE id = ? AND company_id = ?', [row.opportunity_id, companyId]);
    if (!ownsOpp) {
      res.status(403).json({ error: 'This application does not belong to your company.' });
      return;
    }

    const now = new Date().toISOString();
    runTransaction(() => {
      execute('UPDATE applications SET status = ?, updated_at = ? WHERE id = ?', [status, now, appId]);
      execute(
        'INSERT INTO application_history (id, application_id, status, note, changed_at) VALUES (?, ?, ?, ?, ?)',
        [`ah-${crypto.randomUUID().slice(0, 8)}`, appId, status, note, now]
      );
      execute(
        `INSERT INTO notifications (id, user_id, title, message, type, read, created_at)
         VALUES (?, ?, ?, ?, 'application', 0, ?)`,
        [
          `notif-${crypto.randomUUID().slice(0, 8)}`,
          row.user_id,
          `Status Update: ${row.company_name}`,
          `Your application for ${row.opportunity_title} moved to ${status}.`,
          now,
        ]
      );
    });

    res.json({
      applicants: listApplicantsForCompany(companyId),
      metrics: buildMetrics(companyId),
    });
  });

  // Schedule Interview directly for a candidate applicant
  router.post('/applications/:id/schedule-interview', (req: AuthenticatedRequest, res: Response) => {
    const companyId = req.authUser!.companyId!;
    const appId = req.params.id;
    const b = req.body || {};

    const app = queryOne<{
      id: string;
      user_id: string;
      opportunity_id: string;
      opportunity_title: string;
      company_name: string;
    }>('SELECT id, user_id, opportunity_id, opportunity_title, company_name FROM applications WHERE id = ?', [appId]);

    if (!app) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    const ownsOpp =
      queryOne('SELECT id FROM jobs WHERE id = ? AND company_id = ?', [app.opportunity_id, companyId]) ||
      queryOne('SELECT id FROM internships WHERE id = ? AND company_id = ?', [app.opportunity_id, companyId]);
    if (!ownsOpp) {
      res.status(403).json({ error: 'Unauthorized: application belongs to another company.' });
      return;
    }

    const company = getCompanyForRecruiter(companyId);
    const roundName = String(b.roundName || 'Round 1: Technical Interview').trim();
    const roundType = String(b.roundType || 'Technical').trim();
    const selectedDate = String(b.selectedDate || 'In 2 Days').trim();
    const selectedTime = String(b.selectedTime || '11:00 AM IST').trim();
    const meetingPlatform = String(b.meetingPlatform || 'Google Meet').trim();
    const meetingLink = sanitizeHttpUrl(b.meetingLink, 'https://meet.google.com/careerorbit-interview');
    const interviewerName = String(b.interviewerName || req.authUser!.name).trim();
    const interviewerRole = String(b.interviewerRole || company?.hrRole || 'Hiring Manager').trim();
    const notes = String(b.notes || '').trim();
    const targetTimestamp = Number(b.targetTimestamp || Date.now() + 48 * 3600 * 1000);
    const now = new Date().toISOString();
    const interviewId = `int-${crypto.randomUUID().slice(0, 8)}`;

    runTransaction(() => {
      execute(
        `INSERT INTO interviews (
          id, user_id, application_id, opportunity_id, opportunity_title, company_name,
          company_logo_text, company_color, round_name, round_type, status, selected_date,
          selected_time, target_timestamp, interviewer_json, meeting_platform, meeting_link,
          notes, available_slots_json, preparation_tips_json, duration_minutes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?, ?, ?, ?, ?, ?, ?, '[]', '[]', ?, ?)`,
        [
          interviewId,
          app.user_id,
          app.id,
          app.opportunity_id,
          app.opportunity_title,
          company?.name || app.company_name,
          company?.logoText || app.company_name.slice(0, 2).toUpperCase(),
          company?.brandColor || '#5145E5',
          roundName,
          roundType,
          selectedDate,
          selectedTime,
          targetTimestamp,
          JSON.stringify({ name: interviewerName, role: interviewerRole, email: req.authUser!.email }),
          meetingPlatform,
          meetingLink,
          notes,
          Number(b.durationMinutes || 45),
          now,
        ]
      );
      execute(
        "UPDATE applications SET status = 'Interview Scheduled', updated_at = ? WHERE id = ?",
        [now, app.id]
      );
      execute(
        `INSERT INTO application_history (id, application_id, status, note, changed_at)
         VALUES (?, ?, 'Interview Scheduled', ?, ?)`,
        [`ah-${crypto.randomUUID().slice(0, 8)}`, app.id, `${roundName} scheduled for ${selectedDate} (${selectedTime}).`, now]
      );
      execute(
        `INSERT INTO notifications (id, user_id, title, message, type, read, created_at)
         VALUES (?, ?, ?, ?, 'reminder', 0, ?)`,
        [
          `notif-${crypto.randomUUID().slice(0, 8)}`,
          app.user_id,
          `Interview Scheduled: ${company?.name || app.company_name}`,
          `${roundName} for ${app.opportunity_title} is scheduled on ${selectedDate} at ${selectedTime}.`,
          now,
        ]
      );
    });

    res.status(201).json({
      interviewId,
      applicants: listApplicantsForCompany(companyId),
      metrics: buildMetrics(companyId),
    });
  });

  return router;
}

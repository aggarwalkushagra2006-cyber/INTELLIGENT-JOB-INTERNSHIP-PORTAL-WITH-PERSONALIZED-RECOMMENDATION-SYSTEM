import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { execute, queryAll, queryOne, runTransaction } from '../db.ts';
import {
  calculateProfileCompletion,
  getAdminMetrics,
  getCandidateProfileByUserId,
  listAllReports,
  listCompanies,
  listOpportunities,
} from '../dataAccess.ts';
import { requireAdmin, type AuthenticatedRequest } from './auth.ts';
import { detectDuplicateOpportunities } from '../intelligence.ts';
import type { ApplicationStatus } from '../../src/types/index.ts';

export function createAdminRouter(): Router {
  const router = Router();
  router.use(requireAdmin);

  // Admin Overview Metrics + Lists
  router.get('/stats', (_req: AuthenticatedRequest, res: Response) => {
    const opportunities = listOpportunities({ includeInactive: true });
    res.json({
      metrics: getAdminMetrics(),
      opportunities,
      companies: listCompanies(),
      reports: listAllReports(),
      duplicates: detectDuplicateOpportunities(opportunities),
    });
  });

  // Duplicate Opportunity Detection
  router.get('/duplicates', (_req: AuthenticatedRequest, res: Response) => {
    const opportunities = listOpportunities({ includeInactive: true });
    res.json({ duplicates: detectDuplicateOpportunities(opportunities) });
  });

  // Run Opportunity Expiry Sweep
  router.post('/opportunities/expire-check', (_req: AuthenticatedRequest, res: Response) => {
    const nowIso = new Date().toISOString();
    const expiredJobs = queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM jobs WHERE status = 'active' AND expires_at < ?",
      [nowIso]
    )?.cnt || 0;
    const expiredInts = queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM internships WHERE status = 'active' AND expires_at < ?",
      [nowIso]
    )?.cnt || 0;

    runTransaction(() => {
      execute("UPDATE jobs SET status = 'expired' WHERE status = 'active' AND expires_at < ?", [nowIso]);
      execute("UPDATE internships SET status = 'expired' WHERE status = 'active' AND expires_at < ?", [nowIso]);
    });

    res.json({
      expiredCount: expiredJobs + expiredInts,
      opportunities: listOpportunities({ includeInactive: true }),
      metrics: getAdminMetrics(),
    });
  });

  // Renew / extend opportunity expiry
  router.post('/opportunities/:id/renew', (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    const days = Math.max(7, Math.min(180, Number(req.body?.days || 30)));
    const newExpiry = new Date(Date.now() + days * 86400000).toISOString();
    execute("UPDATE jobs SET status = 'active', expires_at = ? WHERE id = ?", [newExpiry, id]);
    execute("UPDATE internships SET status = 'active', expires_at = ? WHERE id = ?", [newExpiry, id]);
    res.json({
      opportunities: listOpportunities({ includeInactive: true }),
      metrics: getAdminMetrics(),
    });
  });

  // Manage Users
  router.get('/users', (_req: AuthenticatedRequest, res: Response) => {
    const rows = queryAll<{
      id: string;
      name: string;
      email: string;
      role: string;
      is_active: number;
      created_at: string;
    }>("SELECT id, name, email, role, is_active, created_at FROM users WHERE role IN ('candidate', 'recruiter') ORDER BY created_at DESC");

    const users = rows.map((u) => {
      const profile = getCandidateProfileByUserId(u.id);
      const appCount = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM applications WHERE user_id = ?', [u.id])?.cnt || 0;
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: Boolean(u.is_active),
        createdAt: u.created_at,
        headline: profile?.headline || '',
        skillsCount: profile?.skills.length || 0,
        profileCompletion: profile ? calculateProfileCompletion(profile) : 0,
        applicationsCount: appCount,
      };
    });

    res.json({ users });
  });

  router.patch('/users/:id/toggle-active', (req: AuthenticatedRequest, res: Response) => {
    const userRow = queryOne<{ id: string; is_active: number }>(
      "SELECT id, is_active FROM users WHERE id = ? AND role = 'candidate'",
      [req.params.id]
    );
    if (!userRow) {
      res.status(404).json({ error: 'Candidate user not found.' });
      return;
    }
    const nextState = userRow.is_active ? 0 : 1;
    execute('UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?', [
      nextState,
      new Date().toISOString(),
      req.params.id,
    ]);
    res.json({ ok: true, isActive: Boolean(nextState) });
  });

  // Manage Companies (Create / Update)
  router.post('/companies', (req: AuthenticatedRequest, res: Response) => {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Company name is required.' });
      return;
    }
    const existing = queryOne<{ id: string }>('SELECT id FROM companies WHERE LOWER(name) = LOWER(?)', [name]);
    if (existing) {
      res.status(409).json({ error: 'A company with this name already exists.' });
      return;
    }

    const id = `comp-${crypto.randomUUID().slice(0, 8)}`;
    const logoText = String(b.logoText || name.slice(0, 2)).toUpperCase();
    execute(
      `INSERT INTO companies (
        id, name, logo_text, brand_color, industry, website, headquarters, description,
        hr_name, hr_role, hr_email, verified, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        name,
        logoText,
        String(b.brandColor || '#4F46E5'),
        String(b.industry || 'Technology'),
        String(b.website || ''),
        String(b.headquarters || 'Bengaluru, India'),
        String(b.description || ''),
        String(b.hrName || 'Talent Partner'),
        String(b.hrRole || 'Technical Recruiter'),
        String(b.hrEmail || `careers@${name.toLowerCase().replace(/\s+/g, '')}.com`),
        b.verified === false ? 0 : 1,
        new Date().toISOString(),
      ]
    );

    res.status(201).json({ companies: listCompanies(), id });
  });

  router.put('/companies/:id', (req: AuthenticatedRequest, res: Response) => {
    const b = req.body || {};
    const existing = queryOne<{ id: string }>('SELECT id FROM companies WHERE id = ?', [req.params.id]);
    if (!existing) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    execute(
      `UPDATE companies SET
        name = COALESCE(?, name),
        industry = COALESCE(?, industry),
        headquarters = COALESCE(?, headquarters),
        website = COALESCE(?, website),
        hr_name = COALESCE(?, hr_name),
        hr_email = COALESCE(?, hr_email),
        verified = COALESCE(?, verified)
       WHERE id = ?`,
      [
        b.name ?? null,
        b.industry ?? null,
        b.headquarters ?? null,
        b.website ?? null,
        b.hrName ?? null,
        b.hrEmail ?? null,
        b.verified === undefined ? null : b.verified ? 1 : 0,
        req.params.id,
      ]
    );
    res.json({ companies: listCompanies() });
  });

  // Create Job or Internship
  router.post('/opportunities', (req: AuthenticatedRequest, res: Response) => {
    const b = req.body || {};
    const type = b.type === 'internship' ? 'internship' : 'job';
    const title = String(b.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Opportunity title is required.' });
      return;
    }

    // Resolve or create company
    let companyId = String(b.companyId || '').trim();
    if (!companyId && b.companyName) {
      const compName = String(b.companyName).trim();
      const found = queryOne<{ id: string }>('SELECT id FROM companies WHERE LOWER(name) = LOWER(?)', [compName]);
      if (found) {
        companyId = found.id;
      } else {
        companyId = `comp-${crypto.randomUUID().slice(0, 8)}`;
        execute(
          `INSERT INTO companies (id, name, logo_text, brand_color, industry, headquarters, hr_name, hr_role, hr_email, verified, created_at)
           VALUES (?, ?, ?, ?, 'Technology', ?, ?, 'Talent Partner', ?, 1, ?)`,
          [
            companyId,
            compName,
            compName.slice(0, 2).toUpperCase(),
            String(b.companyColor || '#4F46E5'),
            String(b.location || 'Bengaluru, India'),
            String(b.hrName || 'Hiring Team'),
            String(b.hrEmail || 'careers@company.com'),
            new Date().toISOString(),
          ]
        );
      }
    }

    if (!companyId) {
      res.status(400).json({ error: 'Please select or enter a company.' });
      return;
    }

    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 45 * 86400000).toISOString();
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
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
        [
          id,
          companyId,
          title,
          String(b.category || 'Engineering'),
          String(b.workMode || 'Hybrid'),
          String(b.location || 'Bengaluru, Karnataka'),
          String(b.experienceLevel || '1-3 Years'),
          String(b.employmentType || 'Full-Time'),
          String(b.compensationDisplay || '₹12,00,000 - ₹18,00,000 / year'),
          Number(b.numericMin || 1200000),
          Number(b.numericMax || 1800000),
          reqSkills,
          niceSkills,
          String(b.description || ''),
          resp,
          reqs,
          bens,
          Number(b.openings || 1),
          b.featured ? 1 : 0,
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
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
        [
          id,
          companyId,
          title,
          String(b.category || 'Engineering'),
          String(b.workMode || 'Hybrid'),
          String(b.location || 'Bengaluru, Karnataka'),
          String(b.duration || '6 Months'),
          String(b.experienceLevel || 'Fresher / Entry'),
          String(b.compensationDisplay || '₹40,000 / month'),
          Number(b.numericMin || 40000),
          Number(b.numericMax || 40000),
          reqSkills,
          niceSkills,
          String(b.description || ''),
          resp,
          reqs,
          bens,
          Number(b.openings || 2),
          b.featured ? 1 : 0,
          now,
          expiresAt,
        ]
      );
    }

    res.status(201).json({
      opportunities: listOpportunities({ includeInactive: true }),
      metrics: getAdminMetrics(),
    });
  });

  // Update Job or Internship (including status active/closed/expired)
  router.put('/opportunities/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    const b = req.body || {};
    const jobExists = queryOne<{ id: string }>('SELECT id FROM jobs WHERE id = ?', [id]);
    const intExists = queryOne<{ id: string }>('SELECT id FROM internships WHERE id = ?', [id]);

    if (!jobExists && !intExists) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }

    if (jobExists) {
      execute(
        `UPDATE jobs SET
          title = COALESCE(?, title),
          category = COALESCE(?, category),
          work_mode = COALESCE(?, work_mode),
          location = COALESCE(?, location),
          experience_level = COALESCE(?, experience_level),
          salary_display = COALESCE(?, salary_display),
          salary_min = COALESCE(?, salary_min),
          salary_max = COALESCE(?, salary_max),
          description = COALESCE(?, description),
          required_skills_json = COALESCE(?, required_skills_json),
          openings = COALESCE(?, openings),
          status = COALESCE(?, status)
         WHERE id = ?`,
        [
          b.title ?? null,
          b.category ?? null,
          b.workMode ?? null,
          b.location ?? null,
          b.experienceLevel ?? null,
          b.compensationDisplay ?? null,
          b.numericMin ?? null,
          b.numericMax ?? null,
          b.description ?? null,
          Array.isArray(b.requiredSkills) ? JSON.stringify(b.requiredSkills) : null,
          b.openings ?? null,
          b.status ?? null,
          id,
        ]
      );
    } else {
      execute(
        `UPDATE internships SET
          title = COALESCE(?, title),
          category = COALESCE(?, category),
          work_mode = COALESCE(?, work_mode),
          location = COALESCE(?, location),
          duration = COALESCE(?, duration),
          stipend_display = COALESCE(?, stipend_display),
          stipend_min = COALESCE(?, stipend_min),
          stipend_max = COALESCE(?, stipend_max),
          description = COALESCE(?, description),
          required_skills_json = COALESCE(?, required_skills_json),
          openings = COALESCE(?, openings),
          status = COALESCE(?, status)
         WHERE id = ?`,
        [
          b.title ?? null,
          b.category ?? null,
          b.workMode ?? null,
          b.location ?? null,
          b.duration ?? null,
          b.compensationDisplay ?? null,
          b.numericMin ?? null,
          b.numericMax ?? null,
          b.description ?? null,
          Array.isArray(b.requiredSkills) ? JSON.stringify(b.requiredSkills) : null,
          b.openings ?? null,
          b.status ?? null,
          id,
        ]
      );
    }

    res.json({
      opportunities: listOpportunities({ includeInactive: true }),
      metrics: getAdminMetrics(),
    });
  });

  // Delete Job or Internship
  router.delete('/opportunities/:id', (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    execute('DELETE FROM jobs WHERE id = ?', [id]);
    execute('DELETE FROM internships WHERE id = ?', [id]);
    execute('DELETE FROM saved_opportunities WHERE opportunity_id = ?', [id]);
    res.json({
      opportunities: listOpportunities({ includeInactive: true }),
      metrics: getAdminMetrics(),
    });
  });

  // Manage All Applications + Update Status with History & Notification
  router.get('/applications', (_req: AuthenticatedRequest, res: Response) => {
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
       ORDER BY a.applied_at DESC`
    );

    res.json({
      applications: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        candidateName: r.candidate_name,
        candidateEmail: r.candidate_email,
        opportunityType: r.opportunity_type,
        opportunityId: r.opportunity_id,
        opportunityTitle: r.opportunity_title,
        company: r.company_name,
        appliedDate: new Date(r.applied_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
        appliedAt: r.applied_at,
        updatedAt: r.updated_at,
        status: r.status,
        resumeName: r.resume_name,
        coverNote: r.cover_note,
      })),
    });
  });

  router.put('/applications/:id/status', (req: AuthenticatedRequest, res: Response) => {
    const appId = req.params.id;
    const status = String(req.body?.status || '').trim() as ApplicationStatus;
    const note = String(req.body?.note || `Application status updated to ${status}.`).trim();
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

    const row = queryOne<{ id: string; user_id: string; opportunity_title: string; company_name: string }>(
      'SELECT id, user_id, opportunity_title, company_name FROM applications WHERE id = ?',
      [appId]
    );
    if (!row) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }

    const now = new Date().toISOString();
    runTransaction(() => {
      execute('UPDATE applications SET status = ?, updated_at = ? WHERE id = ?', [status, now, appId]);
      execute(
        `INSERT INTO application_history (id, application_id, status, note, changed_at) VALUES (?, ?, ?, ?, ?)`,
        [`ah-${crypto.randomUUID().slice(0, 8)}`, appId, status, note, now]
      );
      execute(
        `INSERT INTO notifications (id, user_id, title, message, type, read, created_at)
         VALUES (?, ?, ?, ?, 'application', 0, ?)`,
        [
          `notif-${crypto.randomUUID().slice(0, 8)}`,
          row.user_id,
          `Status Update: ${row.company_name}`,
          `Your application for ${row.opportunity_title} is now ${status}.`,
          now,
        ]
      );
    });

    res.json({ ok: true, status, metrics: getAdminMetrics() });
  });

  // Manage Reported Opportunities
  router.get('/reports', (_req: AuthenticatedRequest, res: Response) => {
    res.json({ reports: listAllReports() });
  });

  router.put('/reports/:id', (req: AuthenticatedRequest, res: Response) => {
    const reportId = req.params.id;
    const status = String(req.body?.status || 'resolved');
    const closeOpportunity = Boolean(req.body?.closeOpportunity);

    const report = queryOne<{ id: string; opportunity_id: string; opportunity_type: 'job' | 'internship' }>(
      'SELECT id, opportunity_id, opportunity_type FROM reported_opportunities WHERE id = ?',
      [reportId]
    );
    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    runTransaction(() => {
      execute('UPDATE reported_opportunities SET status = ? WHERE id = ?', [status, reportId]);
      if (closeOpportunity) {
        if (report.opportunity_type === 'job') {
          execute("UPDATE jobs SET status = 'closed' WHERE id = ?", [report.opportunity_id]);
        } else {
          execute("UPDATE internships SET status = 'closed' WHERE id = ?", [report.opportunity_id]);
        }
      }
    });

    res.json({
      reports: listAllReports(),
      opportunities: listOpportunities({ includeInactive: true }),
      metrics: getAdminMetrics(),
    });
  });

  return router;
}

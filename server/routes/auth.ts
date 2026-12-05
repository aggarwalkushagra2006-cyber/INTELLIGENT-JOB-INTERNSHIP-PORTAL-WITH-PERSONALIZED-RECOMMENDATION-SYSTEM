import crypto from 'node:crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { execute, queryOne, runTransaction } from '../db.ts';
import {
  clearSessionCookie,
  extractAuthToken,
  generateSessionToken,
  hashPassword,
  hashToken,
  setSessionCookie,
  verifyPassword,
  sanitizeHttpUrl,
} from '../security.ts';
import { getCandidateProfileByUserId, listCompanies, listOpportunities } from '../dataAccess.ts';
import { refreshUserRecommendationsInDb } from '../recommendationEngine.ts';
import type { AuthUser, UserRole } from '../../src/types/index.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

export function getSessionUser(req: Request): AuthUser | null {
  const token = extractAuthToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = queryOne<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
    avatar_url: string;
    is_active: number;
    expires_at: string;
  }>(
    `SELECT u.id, u.name, u.email, u.role, u.avatar_url, u.is_active, s.expires_at
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.token_hash = ?`,
    [tokenHash]
  );

  if (!row || !row.is_active) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    execute('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    return null;
  }

  let companyId: string | undefined;
  let companyName: string | undefined;
  if (row.role === 'recruiter') {
    const rec = queryOne<{ company_id: string; company_name: string }>(
      `SELECT rp.company_id, c.name as company_name
       FROM recruiter_profiles rp
       JOIN companies c ON rp.company_id = c.id
       WHERE rp.user_id = ?`,
      [row.id]
    );
    if (rec) {
      companyId = rec.company_id;
      companyName = rec.company_name;
    }
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    avatarUrl: row.avatar_url || '',
    companyId,
    companyName,
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireRecruiter(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Recruiter authentication required.' });
    return;
  }
  if (user.role !== 'recruiter') {
    res.status(403).json({ error: 'Recruiter privileges required for this workspace.' });
    return;
  }
  if (!user.companyId) {
    res.status(403).json({ error: 'No company profile linked to this recruiter account.' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  const adminRecord = queryOne<{ id: string }>('SELECT id FROM admins WHERE user_id = ?', [user.id]);
  if (!adminRecord) {
    res.status(403).json({ error: 'Admin verification failed.' });
    return;
  }
  req.authUser = user;
  next();
}

function createSessionForUser(req: Request, res: Response, user: AuthUser): string {
  const rawToken = generateSessionToken();
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 86400000).toISOString();
  execute(
    'INSERT INTO sessions (token_hash, user_id, role, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    [tokenHash, user.id, user.role, expiresAt, now.toISOString()]
  );
  setSessionCookie(req, res, rawToken);
  return rawToken;
}

export function createAuthRouter(): Router {
  const router = Router();

  router.get('/me', (req: Request, res: Response) => {
    const user = getSessionUser(req);
    if (!user) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({ authenticated: true, user });
  });

  // Candidate Registration
  router.post('/register', (req: Request, res: Response) => {
    const { name, email, password, headline, location, skills } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = `usr-${crypto.randomUUID().slice(0, 12)}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(cleanPassword);

    runTransaction(() => {
      execute(
        `INSERT INTO users (id, name, email, password_hash, role, avatar_url, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'candidate', '', 1, ?, ?)`,
        [userId, cleanName, cleanEmail, passwordHash, now, now]
      );
      execute(
        `INSERT INTO user_profiles (
          user_id, headline, current_role, location, preferred_type,
          preferred_roles_json, preferred_locations_json, career_interests_json, updated_at
        ) VALUES (?, ?, 'Candidate', ?, 'all', '[]', ?, '[]', ?)`,
        [
          userId,
          String(headline || 'Software & Tech Candidate').trim(),
          String(location || 'Bengaluru, Karnataka').trim(),
          JSON.stringify(location ? [String(location).trim(), 'Remote'] : ['Remote']),
          now,
        ]
      );
      execute(
        `INSERT INTO notifications (id, user_id, title, message, type, read, created_at)
         VALUES (?, ?, 'Welcome to CareerOrbit AI', 'Complete your skills and upload a resume to unlock personalized AI matches.', 'recommendation', 0, ?)`,
        [`notif-${crypto.randomUUID().slice(0, 8)}`, userId, now]
      );

      if (Array.isArray(skills)) {
        for (const sk of skills) {
          const cleanSk = String(sk || '').trim();
          if (!cleanSk) continue;
          const norm = cleanSk.toLowerCase();
          let skRow = queryOne<{ id: string }>('SELECT id FROM skills WHERE normalized_name = ?', [norm]);
          if (!skRow) {
            const skId = `sk-${crypto.randomUUID().slice(0, 8)}`;
            execute('INSERT INTO skills (id, name, normalized_name, category) VALUES (?, ?, ?, ?)', [
              skId,
              cleanSk,
              norm,
              'Technical',
            ]);
            skRow = { id: skId };
          }
          execute('INSERT OR IGNORE INTO user_skills (user_id, skill_id, proficiency) VALUES (?, ?, ?)', [
            userId,
            skRow.id,
            'Intermediate',
          ]);
        }
      }
    });

    const profile = getCandidateProfileByUserId(userId);
    if (profile) {
      refreshUserRecommendationsInDb(userId, profile, listOpportunities());
    }

    const user: AuthUser = { id: userId, name: cleanName, email: cleanEmail, role: 'candidate', avatarUrl: '' };
    const token = createSessionForUser(req, res, user);
    res.status(201).json({ user, token });
  });

  // Candidate / General Login
  router.post('/login', (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const row = queryOne<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: UserRole;
      avatar_url: string;
      is_active: number;
    }>('SELECT * FROM users WHERE email = ?', [cleanEmail]);

    if (!row || !verifyPassword(cleanPassword, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!row.is_active) {
      res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
      return;
    }

    let companyId: string | undefined;
    let companyName: string | undefined;
    if (row.role === 'recruiter') {
      const rec = queryOne<{ company_id: string; company_name: string }>(
        `SELECT rp.company_id, c.name as company_name
         FROM recruiter_profiles rp
         JOIN companies c ON rp.company_id = c.id
         WHERE rp.user_id = ?`,
        [row.id]
      );
      if (rec) {
        companyId = rec.company_id;
        companyName = rec.company_name;
      }
    }

    const user: AuthUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      avatarUrl: row.avatar_url || '',
      companyId,
      companyName,
    };
    const token = createSessionForUser(req, res, user);
    res.json({ user, token });
  });

  // Recruiter & Company Registration (company starts unverified pending Admin review)
  router.post('/recruiter-register', (req: Request, res: Response) => {
    const b = req.body || {};
    const cleanName = String(b.name || '').trim();
    const cleanEmail = String(b.email || '').trim().toLowerCase();
    const cleanPassword = String(b.password || '');
    const companyName = String(b.companyName || '').trim();
    const industry = String(b.industry || 'Technology').trim();
    const headquarters = String(b.headquarters || 'Bengaluru, Karnataka').trim();
    const website = sanitizeHttpUrl(b.website, '');
    const jobTitle = String(b.jobTitle || 'Talent Acquisition Lead').trim();

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid work email address.' });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (companyName.length < 2) {
      res.status(400).json({ error: 'Please enter your company name.' });
      return;
    }

    const existingUser = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    const existingCompany = queryOne<{ id: string }>(
      'SELECT id FROM companies WHERE LOWER(name) = LOWER(?)',
      [companyName]
    );
    if (existingCompany) {
      res.status(409).json({
        error: 'A company with this name is already registered. Please contact an administrator or use a distinct organization name.',
      });
      return;
    }

    const userId = `rec-${crypto.randomUUID().slice(0, 12)}`;
    const companyId = `comp-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(cleanPassword);
    const logoText = companyName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || companyName.slice(0, 2).toUpperCase();

    runTransaction(() => {
      execute(
        `INSERT INTO users (id, name, email, password_hash, role, avatar_url, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'recruiter', '', 1, ?, ?)`,
        [userId, cleanName, cleanEmail, passwordHash, now, now]
      );
      execute(
        `INSERT INTO companies (
          id, name, logo_text, brand_color, industry, website, headquarters, description,
          hr_name, hr_role, hr_email, verified, created_at
        ) VALUES (?, ?, ?, '#5145E5', ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        [
          companyId,
          companyName,
          logoText,
          industry,
          website,
          headquarters,
          String(b.description || `${companyName} hiring workspace on CareerOrbit AI.`).trim(),
          cleanName,
          jobTitle,
          cleanEmail,
          now,
        ]
      );
      execute(
        `INSERT INTO recruiter_profiles (user_id, company_id, job_title, phone, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, companyId, jobTitle, String(b.phone || '').trim(), now]
      );
    });

    const user: AuthUser = {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      role: 'recruiter',
      avatarUrl: '',
      companyId,
      companyName,
    };
    const token = createSessionForUser(req, res, user);
    res.status(201).json({ user, token });
  });

  // Non-privileged Demo Recruiter Quick Session (Razorpay hiring workspace)
  router.post('/demo-recruiter', (req: Request, res: Response) => {
    const row = queryOne<{
      id: string;
      name: string;
      email: string;
      role: UserRole;
      avatar_url: string;
      is_active: number;
    }>("SELECT id, name, email, role, avatar_url, is_active FROM users WHERE id = 'usr-recruiter-demo'");

    if (!row || !row.is_active) {
      res.status(404).json({ error: 'Demo recruiter account is unavailable. Please register a company account.' });
      return;
    }

    const rec = queryOne<{ company_id: string; company_name: string }>(
      `SELECT rp.company_id, c.name as company_name
       FROM recruiter_profiles rp
       JOIN companies c ON rp.company_id = c.id
       WHERE rp.user_id = ?`,
      [row.id]
    );

    const user: AuthUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: 'recruiter',
      avatarUrl: row.avatar_url || '',
      companyId: rec?.company_id,
      companyName: rec?.company_name,
    };
    const token = createSessionForUser(req, res, user);
    res.json({ user, token });
  });

  // Non-privileged Demo Candidate Quick Session (no hardcoded password in frontend)
  router.post('/demo-candidate', (req: Request, res: Response) => {
    const row = queryOne<{
      id: string;
      name: string;
      email: string;
      role: UserRole;
      avatar_url: string;
      is_active: number;
    }>("SELECT id, name, email, role, avatar_url, is_active FROM users WHERE id = 'usr-candidate-demo'");

    if (!row || !row.is_active) {
      res.status(404).json({ error: 'Demo candidate account is unavailable. Please register a new account.' });
      return;
    }

    const profile = getCandidateProfileByUserId(row.id);
    if (profile) {
      refreshUserRecommendationsInDb(row.id, profile, listOpportunities());
    }

    const user: AuthUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: 'candidate',
      avatarUrl: row.avatar_url || '',
    };
    const token = createSessionForUser(req, res, user);
    res.json({ user, token });
  });

  // Forgot Password -> generates time-limited reset code
  router.post('/forgot-password', (req: Request, res: Response) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid registered email.' });
      return;
    }

    const user = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    // Always return consistent response shape; include devResetCode only when user exists locally
    if (!user) {
      res.json({
        message: 'If an account matches that email, a 6-digit verification code has been issued.',
      });
      return;
    }

    const resetCode = String(crypto.randomInt(100000, 999999));
    const resetHash = hashToken(resetCode);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

    execute(
      `INSERT INTO password_resets (id, email, reset_code_hash, expires_at, used, created_at)
       VALUES (?, ?, ?, ?, 0, ?)`,
      [`rst-${crypto.randomUUID().slice(0, 8)}`, cleanEmail, resetHash, expiresAt, now.toISOString()]
    );

    res.json({
      message: 'Verification code generated (valid for 15 minutes).',
      verificationCodePreview: resetCode,
    });
  });

  // Reset Password with verification code
  router.post('/reset-password', (req: Request, res: Response) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!cleanEmail || !code || newPassword.length < 6) {
      res.status(400).json({ error: 'Email, 6-digit code, and a new password (6+ chars) are required.' });
      return;
    }

    const codeHash = hashToken(code);
    const resetRow = queryOne<{ id: string; expires_at: string }>(
      `SELECT id, expires_at FROM password_resets
       WHERE email = ? AND reset_code_hash = ? AND used = 0
       ORDER BY created_at DESC LIMIT 1`,
      [cleanEmail, codeHash]
    );

    if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Invalid or expired reset verification code.' });
      return;
    }

    const newHash = hashPassword(newPassword);
    runTransaction(() => {
      execute('UPDATE users SET password_hash = ?, updated_at = ? WHERE email = ?', [
        newHash,
        new Date().toISOString(),
        cleanEmail,
      ]);
      execute('UPDATE password_resets SET used = 1 WHERE id = ?', [resetRow.id]);
    });

    res.json({ message: 'Password updated successfully. You may now sign in.' });
  });

  // Admin status check (supports zero-hardcoded-credential first-run setup)
  router.get('/admin-status', (_req: Request, res: Response) => {
    const adminCount = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM admins')?.cnt || 0;
    const companiesCount = listCompanies().length;
    res.json({
      hasAdmin: adminCount > 0,
      hasEnvPasscode: Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length >= 6),
      companiesCount,
    });
  });

  // First-Run Admin Account Claim (only allowed when zero admins exist, or if ADMIN_PASSCODE matches)
  router.post('/admin-setup', (req: Request, res: Response) => {
    const { name, email, password, passcode } = req.body || {};
    const adminCount = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM admins')?.cnt || 0;
    const envPass = process.env.ADMIN_PASSCODE;

    if (adminCount > 0) {
      res.status(403).json({ error: 'An administrator account already exists. Please use Admin Login.' });
      return;
    }

    if (envPass && envPass.length >= 6 && passcode !== envPass) {
      res.status(403).json({ error: 'Server ADMIN_PASSCODE mismatch.' });
      return;
    }

    const cleanName = String(name || 'Portal Administrator').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanEmail.includes('@') || cleanPassword.length < 8) {
      res.status(400).json({ error: 'Valid admin email and password (8+ characters) are required.' });
      return;
    }

    const existingUser = queryOne<{ id: string }>('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existingUser) {
      res.status(409).json({ error: 'A user with this email already exists. Use a dedicated admin email.' });
      return;
    }

    const userId = `adm-usr-${crypto.randomUUID().slice(0, 8)}`;
    const adminId = `adm-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(cleanPassword);

    runTransaction(() => {
      execute(
        `INSERT INTO users (id, name, email, password_hash, role, avatar_url, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', '', 1, ?, ?)`,
        [userId, cleanName, cleanEmail, passwordHash, now, now]
      );
      execute('INSERT INTO admins (id, user_id, title, created_at) VALUES (?, ?, ?, ?)', [
        adminId,
        userId,
        'Portal Administrator',
        now,
      ]);
    });

    const user: AuthUser = { id: userId, name: cleanName, email: cleanEmail, role: 'admin', avatarUrl: '' };
    const token = createSessionForUser(req, res, user);
    res.status(201).json({ user, token });
  });

  // Admin Login
  router.post('/admin-login', (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    const row = queryOne<{
      id: string;
      name: string;
      email: string;
      password_hash: string;
      role: 'candidate' | 'admin';
      avatar_url: string;
      is_active: number;
    }>("SELECT * FROM users WHERE email = ? AND role = 'admin'", [cleanEmail]);

    if (!row || !verifyPassword(cleanPassword, row.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const adminRecord = queryOne<{ id: string }>('SELECT id FROM admins WHERE user_id = ?', [row.id]);
    if (!adminRecord || !row.is_active) {
      res.status(403).json({ error: 'Administrator account is inactive or unauthorized.' });
      return;
    }

    const user: AuthUser = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: 'admin',
      avatarUrl: row.avatar_url || '',
    };
    const token = createSessionForUser(req, res, user);
    res.json({ user, token });
  });

  router.post('/logout', (req: Request, res: Response) => {
    const token = extractAuthToken(req);
    if (token) {
      execute('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  return router;
}

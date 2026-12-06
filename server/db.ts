import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import { hashPassword } from './security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'careerorbit.db');

let dbInstance: Database | null = null;
let inTransaction = false;

export async function initDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const SQL = await initSqlJs({
    locateFile: (file: string) =>
      path.resolve(__dirname, '..', 'node_modules', 'sql.js', 'dist', file),
  });

  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run('PRAGMA foreign_keys = ON;');
  createSchema(dbInstance);
  migrateUsersRoleConstraintIfNeeded(dbInstance);
  seedDatabaseIfEmpty(dbInstance);
  ensureExtendedSeedRecords(dbInstance);
  persistDatabase();
  return dbInstance;
}

export function getDb(): Database {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return dbInstance;
}

export function persistDatabase(): void {
  if (!dbInstance || inTransaction) return;
  const data = dbInstance.export();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, Buffer.from(data));
  fs.renameSync(tmpFile, DB_FILE);
}

export function queryAll<T = Record<string, SqlValue>>(
  sql: string,
  params: SqlValue[] = []
): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T = Record<string, SqlValue>>(
  sql: string,
  params: SqlValue[] = []
): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(sql: string, params: SqlValue[] = []): void {
  const db = getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  persistDatabase();
}

export function runTransaction<T>(fn: () => T): T {
  const db = getDb();
  inTransaction = true;
  db.run('BEGIN TRANSACTION;');
  try {
    const result = fn();
    db.run('COMMIT;');
    inTransaction = false;
    persistDatabase();
    return result;
  } catch (err) {
    db.run('ROLLBACK;');
    inTransaction = false;
    throw err;
  }
}

function createSchema(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'candidate' CHECK(role IN ('candidate', 'recruiter', 'admin')),
      avatar_url TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      reset_code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY,
      phone TEXT DEFAULT '',
      headline TEXT DEFAULT '',
      current_role TEXT DEFAULT '',
      location TEXT DEFAULT '',
      experience_years REAL DEFAULT 0,
      career_objective TEXT DEFAULT '',
      professional_summary TEXT DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      github_url TEXT DEFAULT '',
      portfolio_url TEXT DEFAULT '',
      preferred_type TEXT DEFAULT 'all',
      preferred_roles_json TEXT DEFAULT '[]',
      preferred_locations_json TEXT DEFAULT '[]',
      career_interests_json TEXT DEFAULT '[]',
      expected_salary TEXT DEFAULT '',
      expected_stipend TEXT DEFAULT '',
      resume_filename TEXT DEFAULT '',
      resume_text TEXT DEFAULT '',
      resume_uploaded_at TEXT DEFAULT '',
      projects_json TEXT DEFAULT '[]',
      experience_json TEXT DEFAULT '[]',
      certifications_json TEXT DEFAULT '[]',
      soft_skills_json TEXT DEFAULT '[]',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE,
      category TEXT DEFAULT 'Technical'
    );

    CREATE TABLE IF NOT EXISTS user_skills (
      user_id TEXT NOT NULL,
      skill_id TEXT NOT NULL,
      proficiency TEXT DEFAULT 'Intermediate',
      PRIMARY KEY (user_id, skill_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS education (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      institution TEXT NOT NULL,
      degree TEXT NOT NULL,
      field_of_study TEXT DEFAULT '',
      semester TEXT DEFAULT '',
      graduation_year TEXT DEFAULT '',
      score TEXT DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      logo_text TEXT NOT NULL,
      brand_color TEXT NOT NULL DEFAULT '#4F46E5',
      industry TEXT NOT NULL DEFAULT 'Technology',
      website TEXT DEFAULT '',
      headquarters TEXT NOT NULL DEFAULT 'Bengaluru, India',
      description TEXT DEFAULT '',
      hr_name TEXT DEFAULT 'Talent Team',
      hr_role TEXT DEFAULT 'Technical Recruiter',
      hr_email TEXT DEFAULT 'careers@company.com',
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Engineering',
      work_mode TEXT NOT NULL DEFAULT 'Hybrid',
      location TEXT NOT NULL,
      experience_level TEXT NOT NULL DEFAULT '1-3 Years',
      employment_type TEXT NOT NULL DEFAULT 'Full-Time',
      salary_display TEXT NOT NULL,
      salary_min INTEGER NOT NULL DEFAULT 0,
      salary_max INTEGER NOT NULL DEFAULT 0,
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      nice_to_have_skills_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      responsibilities_json TEXT NOT NULL DEFAULT '[]',
      requirements_json TEXT NOT NULL DEFAULT '[]',
      benefits_json TEXT NOT NULL DEFAULT '[]',
      openings INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'closed', 'expired')),
      posted_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS internships (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Engineering',
      work_mode TEXT NOT NULL DEFAULT 'Hybrid',
      location TEXT NOT NULL,
      duration TEXT NOT NULL DEFAULT '6 Months',
      experience_level TEXT NOT NULL DEFAULT 'Fresher / Entry',
      stipend_display TEXT NOT NULL,
      stipend_min INTEGER NOT NULL DEFAULT 0,
      stipend_max INTEGER NOT NULL DEFAULT 0,
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      nice_to_have_skills_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      responsibilities_json TEXT NOT NULL DEFAULT '[]',
      requirements_json TEXT NOT NULL DEFAULT '[]',
      benefits_json TEXT NOT NULL DEFAULT '[]',
      openings INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'closed', 'expired')),
      posted_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      opportunity_type TEXT NOT NULL CHECK(opportunity_type IN ('job', 'internship')),
      opportunity_id TEXT NOT NULL,
      opportunity_title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Applied',
      resume_name TEXT NOT NULL,
      resume_data_url TEXT DEFAULT '',
      cover_note TEXT DEFAULT '',
      applied_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS application_history (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL,
      status TEXT NOT NULL,
      note TEXT NOT NULL,
      changed_at TEXT NOT NULL,
      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_opportunities (
      user_id TEXT NOT NULL,
      opportunity_id TEXT NOT NULL,
      opportunity_type TEXT NOT NULL CHECK(opportunity_type IN ('job', 'internship')),
      saved_at TEXT NOT NULL,
      PRIMARY KEY (user_id, opportunity_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recommendations (
      user_id TEXT NOT NULL,
      opportunity_id TEXT NOT NULL,
      opportunity_type TEXT NOT NULL CHECK(opportunity_type IN ('job', 'internship')),
      match_score INTEGER NOT NULL,
      skill_overlap_score INTEGER NOT NULL,
      tfidf_score INTEGER NOT NULL,
      preference_score INTEGER NOT NULL,
      matching_skills_json TEXT NOT NULL DEFAULT '[]',
      missing_skills_json TEXT NOT NULL DEFAULT '[]',
      recommended_skills_json TEXT NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL,
      computed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, opportunity_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL DEFAULT 'Portal Administrator',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reported_opportunities (
      id TEXT PRIMARY KEY,
      opportunity_id TEXT NOT NULL,
      opportunity_type TEXT NOT NULL CHECK(opportunity_type IN ('job', 'internship')),
      opportunity_title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      reporter_user_id TEXT,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'reviewed', 'resolved', 'dismissed')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (reporter_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS interviews (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      application_id TEXT,
      opportunity_id TEXT,
      opportunity_title TEXT NOT NULL,
      company_name TEXT NOT NULL,
      company_logo_text TEXT NOT NULL,
      company_color TEXT NOT NULL,
      round_name TEXT NOT NULL,
      round_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending Slot',
      selected_date TEXT,
      selected_time TEXT,
      target_timestamp INTEGER,
      interviewer_json TEXT NOT NULL,
      meeting_platform TEXT NOT NULL DEFAULT 'Google Meet',
      meeting_link TEXT NOT NULL,
      notes TEXT DEFAULT '',
      available_slots_json TEXT NOT NULL DEFAULT '[]',
      preparation_tips_json TEXT NOT NULL DEFAULT '[]',
      duration_minutes INTEGER NOT NULL DEFAULT 45,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'recommendation',
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recruiter_profiles (
      user_id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      job_title TEXT NOT NULL DEFAULT 'Talent Acquisition Lead',
      phone TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS resume_analyses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      filename TEXT NOT NULL DEFAULT 'Resume',
      target_role TEXT NOT NULL DEFAULT 'Software Engineer',
      opportunity_id TEXT,
      ats_score INTEGER NOT NULL,
      report_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mock_interview_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role_title TEXT NOT NULL,
      interview_type TEXT NOT NULL DEFAULT 'Technical',
      difficulty TEXT NOT NULL DEFAULT 'Entry / Intern',
      opportunity_id TEXT,
      company_name TEXT,
      generated_by TEXT NOT NULL DEFAULT 'question-bank',
      questions_json TEXT NOT NULL DEFAULT '[]',
      answers_json TEXT NOT NULL DEFAULT '[]',
      overall_score INTEGER,
      feedback_summary TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'completed')),
      created_at TEXT NOT NULL,
      completed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS career_roadmaps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      target_role TEXT NOT NULL,
      generated_by TEXT NOT NULL DEFAULT 'portal-engine',
      readiness_score INTEGER NOT NULL DEFAULT 0,
      matching_role_count INTEGER NOT NULL DEFAULT 0,
      stages_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roadmap_skill_progress (
      roadmap_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      skill_name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'Beginner',
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      PRIMARY KEY (roadmap_id, skill_name),
      FOREIGN KEY (roadmap_id) REFERENCES career_roadmaps(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS application_reminders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      application_id TEXT NOT NULL,
      title TEXT NOT NULL,
      due_at TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS job_alerts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      opportunity_type TEXT NOT NULL DEFAULT 'all' CHECK(opportunity_type IN ('all', 'job', 'internship')),
      query TEXT DEFAULT '',
      location TEXT DEFAULT '',
      work_mode TEXT DEFAULT 'All',
      min_compensation INTEGER NOT NULL DEFAULT 0,
      skills_json TEXT NOT NULL DEFAULT '[]',
      frequency TEXT NOT NULL DEFAULT 'daily' CHECK(frequency IN ('instant', 'daily', 'weekly')),
      active INTEGER NOT NULL DEFAULT 1,
      last_checked_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notification_preferences (
      user_id TEXT PRIMARY KEY,
      job_alerts_enabled INTEGER NOT NULL DEFAULT 1,
      deadline_reminders_enabled INTEGER NOT NULL DEFAULT 1,
      status_updates_enabled INTEGER NOT NULL DEFAULT 1,
      interview_reminders_enabled INTEGER NOT NULL DEFAULT 1,
      digest_frequency TEXT NOT NULL DEFAULT 'daily',
      min_match_score INTEGER NOT NULL DEFAULT 65,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_chat_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_user_created
      ON ai_chat_messages(user_id, created_at);
  `);
}

function migrateUsersRoleConstraintIfNeeded(db: Database): void {
  const res = db.exec("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'");
  const createSql = String(res[0]?.values[0]?.[0] || '');
  if (createSql && !createSql.includes("'recruiter'")) {
    db.run('PRAGMA foreign_keys = OFF;');
    db.run(`
      CREATE TABLE users_new (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'candidate' CHECK(role IN ('candidate', 'recruiter', 'admin')),
        avatar_url TEXT DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO users_new SELECT * FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
    `);
    db.run('PRAGMA foreign_keys = ON;');
  }
}

function ensureExtendedSeedRecords(db: Database): void {
  const now = new Date().toISOString();

  // Ensure demo recruiter account linked to Razorpay exists
  const recCheck = db.exec("SELECT COUNT(*) FROM users WHERE id = 'usr-recruiter-demo'");
  const hasDemoRec = Number(recCheck[0]?.values[0]?.[0] || 0) > 0;
  const rzpCheck = db.exec("SELECT COUNT(*) FROM companies WHERE id = 'comp-razorpay'");
  const hasRzp = Number(rzpCheck[0]?.values[0]?.[0] || 0) > 0;

  if (!hasDemoRec && hasRzp) {
    const recHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    db.run(
      `INSERT OR IGNORE INTO users (id, name, email, password_hash, role, avatar_url, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'recruiter', '', 1, ?, ?)`,
      ['usr-recruiter-demo', 'Priyanka Sharma', 'recruiter@razorpay.example.com', recHash, daysAgoIso(20), now]
    );
    db.run(
      `INSERT OR IGNORE INTO recruiter_profiles (user_id, company_id, job_title, phone, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      ['usr-recruiter-demo', 'comp-razorpay', 'Lead Tech Recruiter', '+91 80 4567 8900', daysAgoIso(20)]
    );
  }

  // Ensure starter job alerts, notification prefs, and reminder for demo candidate
  const candCheck = db.exec("SELECT COUNT(*) FROM users WHERE id = 'usr-candidate-demo'");
  if (Number(candCheck[0]?.values[0]?.[0] || 0) > 0) {
    db.run(
      `INSERT OR IGNORE INTO notification_preferences (
        user_id, job_alerts_enabled, deadline_reminders_enabled, status_updates_enabled,
        interview_reminders_enabled, digest_frequency, min_match_score, updated_at
      ) VALUES ('usr-candidate-demo', 1, 1, 1, 1, 'daily', 65, ?)`,
      [now]
    );

    const alertCount = Number(
      db.exec("SELECT COUNT(*) FROM job_alerts WHERE user_id = 'usr-candidate-demo'")[0]?.values[0]?.[0] || 0
    );
    if (alertCount === 0) {
      db.run(
        `INSERT INTO job_alerts (id, user_id, name, opportunity_type, query, location, work_mode, min_compensation, skills_json, frequency, active, last_checked_at, created_at)
         VALUES (?, 'usr-candidate-demo', ?, 'job', ?, ?, 'All', 1400000, ?, 'daily', 1, ?, ?)`,
        ['alert-demo-1', 'Full Stack React/Node Roles (₹14L+)', 'Full Stack', 'Bengaluru', JSON.stringify(['React', 'TypeScript', 'Node.js']), now, daysAgoIso(3)]
      );
      db.run(
        `INSERT INTO job_alerts (id, user_id, name, opportunity_type, query, location, work_mode, min_compensation, skills_json, frequency, active, last_checked_at, created_at)
         VALUES (?, 'usr-candidate-demo', ?, 'internship', ?, '', 'All', 40000, ?, 'instant', 1, ?, ?)`,
        ['alert-demo-2', 'AI / ML & High-Stipend Internships', 'AI', JSON.stringify(['Python', 'Machine Learning']), now, daysAgoIso(2)]
      );
    }

    const appCheck = Number(db.exec("SELECT COUNT(*) FROM applications WHERE id = 'app-1'")[0]?.values[0]?.[0] || 0);
    const remCount = Number(
      db.exec("SELECT COUNT(*) FROM application_reminders WHERE user_id = 'usr-candidate-demo'")[0]?.values[0]?.[0] || 0
    );
    if (appCheck > 0 && remCount === 0) {
      db.run(
        `INSERT INTO application_reminders (id, user_id, application_id, title, due_at, completed, created_at)
         VALUES ('rem-demo-1', 'usr-candidate-demo', 'app-1', 'Confirm Round 2 technical slot & review webhook idempotency notes', ?, 0, ?)`,
        [daysAheadIso(1), now]
      );
    }
  }

  // Ensure pan-India multi-state companies, jobs, and internships exist (idempotent for existing DBs)
  const regionalCompanies = [
    { id: 'comp-nykaa', name: 'Nykaa', logo: 'NY', color: '#DB2777', industry: 'E-Commerce & Retail Tech', hq: 'Mumbai, Maharashtra', web: 'https://nykaa.com', desc: 'Consumer beauty and fashion commerce platform operating high-scale mobile and web storefronts.', hrName: 'Ritu Kulkarni', hrRole: 'Engineering Talent Lead', hrEmail: 'ritu.k@nykaa.com' },
    { id: 'comp-persistent', name: 'Persistent Systems', logo: 'PS', color: '#EA580C', industry: 'Cloud & Digital Engineering', hq: 'Pune, Maharashtra', web: 'https://persistent.com', desc: 'Global digital engineering and enterprise cloud modernization company headquartered in Pune.', hrName: 'Siddharth Joshi', hrRole: 'Campus & Lateral Hiring', hrEmail: 'siddharth.j@persistent.com' },
    { id: 'comp-darwinbox', name: 'Darwinbox', logo: 'DB', color: '#0284C7', industry: 'Enterprise HR SaaS', hq: 'Hyderabad, Telangana', web: 'https://darwinbox.com', desc: 'AI-enabled cloud HCM platform serving 900+ enterprises across Asia and globally.', hrName: 'Ananya Reddy', hrRole: 'Tech Talent Partner', hrEmail: 'ananya.r@darwinbox.io' },
    { id: 'comp-bharatpe', name: 'BharatPe', logo: 'BP', color: '#0F766E', industry: 'Merchant Fintech', hq: 'New Delhi, Delhi', web: 'https://bharatpe.com', desc: 'Merchant payments, QR infrastructure, and lending products serving millions of Indian businesses.', hrName: 'Vikram Malhotra', hrRole: 'Senior Recruiter', hrEmail: 'vikram.m@bharatpe.com' },
    { id: 'comp-paytm', name: 'Paytm', logo: 'PT', color: '#0369A1', industry: 'Payments & Financial Tech', hq: 'Noida, Uttar Pradesh', web: 'https://paytm.com', desc: 'Digital payments, soundbox IoT, and merchant commerce cloud built in Noida.', hrName: 'Shalini Verma', hrRole: 'University Relations', hrEmail: 'shalini.v@paytm.com' },
    { id: 'comp-einfochips', name: 'eInfochips', logo: 'EI', color: '#4338CA', industry: 'Embedded, AI & Cloud', hq: 'Ahmedabad, Gujarat', web: 'https://einfochips.com', desc: 'Product engineering, IoT, silicon, and cloud AI solutions from Ahmedabad.', hrName: 'Krunal Patel', hrRole: 'Talent Acquisition Lead', hrEmail: 'krunal.p@einfochips.com' },
    { id: 'comp-tcgdigital', name: 'TCG Digital', logo: 'TD', color: '#1D4ED8', industry: 'Data Analytics & AI', hq: 'Kolkata, West Bengal', web: 'https://tcgdigital.com', desc: 'Enterprise data engineering, MLOps, and decision intelligence platform company.', hrName: 'Sohini Chatterjee', hrRole: 'Technical Recruiter', hrEmail: 'sohini.c@tcgdigital.com' },
    { id: 'comp-cardekho', name: 'CarDekho', logo: 'CD', color: '#DC2626', industry: 'AutoTech & Marketplace', hq: 'Jaipur, Rajasthan', web: 'https://cardekho.com', desc: 'Indias leading automotive marketplace, fintech, and AI inspection platform based in Jaipur.', hrName: 'Nikhil Rathore', hrRole: 'Engineering Hiring Lead', hrEmail: 'nikhil.r@cardekho.com' },
    { id: 'comp-ust', name: 'UST', logo: 'US', color: '#0F172A', industry: 'Digital Transformation', hq: 'Kochi, Kerala', web: 'https://ust.com', desc: 'Cloud-native engineering, cybersecurity, and AI innovation center in Kochi.', hrName: 'Meera Menon', hrRole: 'Early Career Recruiter', hrEmail: 'meera.m@ust.com' },
    { id: 'comp-impetus', name: 'Impetus Technologies', logo: 'IM', color: '#7C3AED', industry: 'Big Data & Cloud AI', hq: 'Indore, Madhya Pradesh', web: 'https://impetus.com', desc: 'Data warehouse modernization, Spark pipelines, and generative AI engineering.', hrName: 'Aakash Tiwari', hrRole: 'Talent Partner', hrEmail: 'aakash.t@impetus.com' },
    { id: 'comp-grazitti', name: 'Grazitti Interactive', logo: 'GI', color: '#059669', industry: 'MarTech & SaaS', hq: 'Chandigarh, Punjab', web: 'https://grazitti.com', desc: 'Enterprise search, analytics, CRM integrations, and AI automation products.', hrName: 'Harpreet Kaur', hrRole: 'HR & Campus Lead', hrEmail: 'harpreet.k@grazitti.com' },
    { id: 'comp-mindfire', name: 'Mindfire Solutions', logo: 'MF', color: '#B45309', industry: 'Software Engineering', hq: 'Bhubaneswar, Odisha', web: 'https://mindfiresolutions.com', desc: 'Full-stack web, mobile, and AI product engineering studio in Bhubaneswar.', hrName: 'Subham Mohanty', hrRole: 'Tech Hiring Lead', hrEmail: 'subham.m@mindfiresolutions.com' },
  ];

  for (const c of regionalCompanies) {
    db.run(
      `INSERT OR IGNORE INTO companies (id, name, logo_text, brand_color, industry, website, headquarters, description, hr_name, hr_role, hr_email, verified, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [c.id, c.name, c.logo, c.color, c.industry, c.web, c.hq, c.desc, c.hrName, c.hrRole, c.hrEmail, daysAgoIso(18)]
    );
  }

  const regionalJobs = [
    { id: 'job-mh-1', company_id: 'comp-nykaa', title: 'Frontend Software Engineer (React / Next.js)', category: 'Frontend Engineering', work_mode: 'Hybrid', location: 'Mumbai, Maharashtra', exp: '1-3 Years', disp: '₹14,00,000 - ₹20,00,000 / year', min: 1400000, max: 2000000, req: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'REST APIs'], nice: ['GraphQL', 'Performance Optimization'], desc: 'Build high-conversion beauty and fashion commerce experiences used by millions of shoppers across India.', openings: 3, daysAgo: 2 },
    { id: 'job-mh-2', company_id: 'comp-persistent', title: 'Cloud Backend Engineer (Java / Node.js)', category: 'Backend Engineering', work_mode: 'Hybrid', location: 'Pune, Maharashtra', exp: '1-3 Years', disp: '₹11,00,000 - ₹16,00,000 / year', min: 1100000, max: 1600000, req: ['Node.js', 'TypeScript', 'SQL', 'AWS', 'Docker'], nice: ['Kubernetes', 'Kafka'], desc: 'Design and scale multi-tenant microservices and cloud APIs for enterprise SaaS customers.', openings: 4, daysAgo: 4 },
    { id: 'job-ts-1', company_id: 'comp-darwinbox', title: 'Full Stack Product Engineer', category: 'Full Stack Engineering', work_mode: 'Hybrid', location: 'Hyderabad, Telangana', exp: '1-3 Years', disp: '₹15,00,000 - ₹22,00,000 / year', min: 1500000, max: 2200000, req: ['React', 'Node.js', 'MongoDB', 'TypeScript', 'REST APIs'], nice: ['Redis', 'AWS'], desc: 'Own end-to-end HR automation workflows and analytics dashboards powering 900+ global enterprises.', openings: 3, daysAgo: 1 },
    { id: 'job-dl-1', company_id: 'comp-bharatpe', title: 'Backend Software Engineer (Fintech APIs)', category: 'Backend Engineering', work_mode: 'On-site', location: 'New Delhi, Delhi', exp: '1-3 Years', disp: '₹16,00,000 - ₹23,00,000 / year', min: 1600000, max: 2300000, req: ['Node.js', 'Python', 'SQL', 'Microservices', 'Redis'], nice: ['Kafka', 'Docker'], desc: 'Build resilient merchant settlement pipelines and real-time UPI reconciliation services.', openings: 2, daysAgo: 3 },
    { id: 'job-up-1', company_id: 'comp-paytm', title: 'Software Engineer - Payments Platform', category: 'Full Stack Engineering', work_mode: 'Hybrid', location: 'Noida, Uttar Pradesh', exp: 'Fresher / Entry', disp: '₹10,00,000 - ₹15,00,000 / year', min: 1000000, max: 1500000, req: ['Java', 'SQL', 'React', 'REST APIs', 'Git'], nice: ['Spring Boot', 'Docker'], desc: 'Develop reliable merchant onboarding portals and transaction monitoring services.', openings: 5, daysAgo: 2 },
    { id: 'job-gj-1', company_id: 'comp-einfochips', title: 'AI / Computer Vision Engineer', category: 'AI & Data Science', work_mode: 'Hybrid', location: 'Ahmedabad, Gujarat', exp: '1-3 Years', disp: '₹9,50,000 - ₹14,50,000 / year', min: 950000, max: 1450000, req: ['Python', 'Machine Learning', 'PyTorch', 'OpenCV', 'Docker'], nice: ['FastAPI', 'AWS'], desc: 'Deploy real-time visual inspection and edge AI inference pipelines for industrial clients.', openings: 2, daysAgo: 5 },
    { id: 'job-wb-1', company_id: 'comp-tcgdigital', title: 'Data & Analytics Engineer', category: 'AI & Data Science', work_mode: 'Hybrid', location: 'Kolkata, West Bengal', exp: '1-3 Years', disp: '₹9,00,000 - ₹13,50,000 / year', min: 900000, max: 1350000, req: ['Python', 'SQL', 'Data Structures', 'Power BI', 'Machine Learning'], nice: ['Spark', 'Azure'], desc: 'Transform enterprise datasets into automated predictive analytics models and executive dashboards.', openings: 3, daysAgo: 4 },
    { id: 'job-rj-1', company_id: 'comp-cardekho', title: 'Full Stack Developer (React + Python)', category: 'Full Stack Engineering', work_mode: 'Hybrid', location: 'Jaipur, Rajasthan', exp: 'Fresher / Entry', disp: '₹8,50,000 - ₹13,00,000 / year', min: 850000, max: 1300000, req: ['React', 'JavaScript', 'Python', 'SQL', 'REST APIs'], nice: ['Next.js', 'AWS'], desc: 'Build vehicle discovery, pricing estimator, and dealer CRM web applications.', openings: 3, daysAgo: 3 },
    { id: 'job-kl-1', company_id: 'comp-ust', title: 'Cloud & DevOps Engineer', category: 'Cloud & DevOps', work_mode: 'Hybrid', location: 'Kochi, Kerala', exp: '1-3 Years', disp: '₹9,00,000 - ₹14,00,000 / year', min: 900000, max: 1400000, req: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'CI/CD'], nice: ['Terraform', 'Python'], desc: 'Automate infrastructure provisioning, observability, and zero-downtime release pipelines.', openings: 2, daysAgo: 6 },
    { id: 'job-mp-1', company_id: 'comp-impetus', title: 'Associate Big Data Engineer', category: 'AI & Data Science', work_mode: 'Hybrid', location: 'Indore, Madhya Pradesh', exp: 'Fresher / Entry', disp: '₹7,50,000 - ₹11,50,000 / year', min: 750000, max: 1150000, req: ['Python', 'SQL', 'Apache Spark', 'AWS', 'Git'], nice: ['Airflow', 'Docker'], desc: 'Implement scalable ETL workflows and cloud lakehouse migrations for Fortune 500 clients.', openings: 4, daysAgo: 5 },
    { id: 'job-pb-1', company_id: 'comp-grazitti', title: 'React UI Engineer', category: 'Frontend Engineering', work_mode: 'Hybrid', location: 'Chandigarh, Punjab', exp: 'Fresher / Entry', disp: '₹7,00,000 - ₹11,00,000 / year', min: 700000, max: 1100000, req: ['React', 'TypeScript', 'JavaScript', 'Tailwind CSS', 'Git'], nice: ['Redux', 'Jest'], desc: 'Craft accessible enterprise search UIs and SaaS analytics portals with modern React.', openings: 3, daysAgo: 4 },
    { id: 'job-od-1', company_id: 'comp-mindfire', title: 'Junior Software Developer (MERN)', category: 'Full Stack Engineering', work_mode: 'On-site', location: 'Bhubaneswar, Odisha', exp: 'Fresher / Entry', disp: '₹6,50,000 - ₹10,00,000 / year', min: 650000, max: 1000000, req: ['React', 'Node.js', 'MongoDB', 'JavaScript', 'REST APIs'], nice: ['TypeScript', 'Docker'], desc: 'Deliver full-stack SaaS web applications in agile product engineering squads.', openings: 3, daysAgo: 6 },
  ];

  for (const j of regionalJobs) {
    db.run(
      `INSERT OR IGNORE INTO jobs (
        id, company_id, title, category, work_mode, location, experience_level, employment_type,
        salary_display, salary_min, salary_max, required_skills_json, nice_to_have_skills_json,
        description, responsibilities_json, requirements_json, benefits_json, openings, featured, status, posted_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Full-Time', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)`,
      [
        j.id, j.company_id, j.title, j.category, j.work_mode, j.location, j.exp,
        j.disp, j.min, j.max, JSON.stringify(j.req), JSON.stringify(j.nice),
        j.desc,
        JSON.stringify(['Collaborate with cross-functional engineers to ship tested features.', 'Participate in code reviews and performance optimization.']),
        JSON.stringify(['Strong CS fundamentals and hands-on project experience.', 'Clear written and verbal communication.']),
        JSON.stringify(['Health insurance & wellness stipend', 'Learning & certification budget', 'Flexible hybrid policy']),
        j.openings, daysAgoIso(j.daysAgo), daysAheadIso(45),
      ]
    );
  }

  const regionalInternships = [
    { id: 'int-mh-1', company_id: 'comp-nykaa', title: 'Frontend Engineering Intern (React)', category: 'Frontend Engineering', work_mode: 'Hybrid', location: 'Mumbai, Maharashtra', duration: '6 Months', disp: '₹35,000 - ₹45,000 / month', min: 35000, max: 45000, req: ['React', 'JavaScript', 'TypeScript', 'CSS', 'Git'], nice: ['Next.js', 'Tailwind CSS'], desc: 'Work with storefront engineers to build responsive shopping flows and reusable UI components.', openings: 3, daysAgo: 1 },
    { id: 'int-mh-2', company_id: 'comp-persistent', title: 'Software Engineering Intern (Cloud & APIs)', category: 'Full Stack Engineering', work_mode: 'Hybrid', location: 'Pune, Maharashtra', duration: '6 Months', disp: '₹25,000 - ₹35,000 / month', min: 25000, max: 35000, req: ['Node.js', 'SQL', 'React', 'REST APIs', 'Git'], nice: ['AWS', 'Docker'], desc: 'Build internal developer portals and assist with cloud microservices testing.', openings: 5, daysAgo: 3 },
    { id: 'int-ts-1', company_id: 'comp-darwinbox', title: 'AI & Product Engineering Intern', category: 'AI & Data Science', work_mode: 'Hybrid', location: 'Hyderabad, Telangana', duration: '6 Months', disp: '₹38,000 - ₹48,000 / month', min: 38000, max: 48000, req: ['Python', 'Machine Learning', 'REST APIs', 'SQL', 'React'], nice: ['NLP', 'FastAPI'], desc: 'Prototype intelligent talent matching and HR assistant workflows with senior AI engineers.', openings: 4, daysAgo: 2 },
    { id: 'int-dl-1', company_id: 'comp-bharatpe', title: 'Backend Engineering Intern', category: 'Backend Engineering', work_mode: 'On-site', location: 'New Delhi, Delhi', duration: '4 Months', disp: '₹35,000 - ₹45,000 / month', min: 35000, max: 45000, req: ['Python', 'Node.js', 'SQL', 'REST APIs', 'Git'], nice: ['Redis', 'Docker'], desc: 'Contribute to merchant analytics APIs and automated reconciliation jobs.', openings: 3, daysAgo: 2 },
    { id: 'int-up-1', company_id: 'comp-paytm', title: 'Full Stack Developer Intern', category: 'Full Stack Engineering', work_mode: 'Hybrid', location: 'Noida, Uttar Pradesh', duration: '6 Months', disp: '₹30,000 - ₹40,000 / month', min: 30000, max: 40000, req: ['React', 'JavaScript', 'Node.js', 'SQL', 'Git'], nice: ['TypeScript', 'MongoDB'], desc: 'Assist the payments dashboard team in shipping reporting and alert tools.', openings: 4, daysAgo: 3 },
    { id: 'int-gj-1', company_id: 'comp-einfochips', title: 'Machine Learning Intern', category: 'AI & Data Science', work_mode: 'Hybrid', location: 'Ahmedabad, Gujarat', duration: '6 Months', disp: '₹22,000 - ₹30,000 / month', min: 22000, max: 30000, req: ['Python', 'Machine Learning', 'NumPy', 'Pandas', 'Git'], nice: ['PyTorch', 'OpenCV'], desc: 'Train, benchmark, and evaluate vision and NLP models on real engineering datasets.', openings: 3, daysAgo: 4 },
    { id: 'int-wb-1', company_id: 'comp-tcgdigital', title: 'Data Science Intern', category: 'AI & Data Science', work_mode: 'Hybrid', location: 'Kolkata, West Bengal', duration: '4 Months', disp: '₹20,000 - ₹28,000 / month', min: 20000, max: 28000, req: ['Python', 'SQL', 'Pandas', 'Machine Learning'], nice: ['Power BI', 'Scikit-learn'], desc: 'Support feature engineering, EDA notebooks, and dashboard storytelling.', openings: 3, daysAgo: 5 },
    { id: 'int-rj-1', company_id: 'comp-cardekho', title: 'Web Development Intern (React)', category: 'Frontend Engineering', work_mode: 'Hybrid', location: 'Jaipur, Rajasthan', duration: '4 Months', disp: '₹22,000 - ₹32,000 / month', min: 22000, max: 32000, req: ['React', 'JavaScript', 'Tailwind CSS', 'REST APIs'], nice: ['TypeScript', 'Next.js'], desc: 'Enhance car comparison tools, EMI calculators, and SEO-friendly listing pages.', openings: 4, daysAgo: 2 },
    { id: 'int-kl-1', company_id: 'comp-ust', title: 'Cloud Engineering Intern', category: 'Cloud & DevOps', work_mode: 'Hybrid', location: 'Kochi, Kerala', duration: '6 Months', disp: '₹22,000 - ₹30,000 / month', min: 22000, max: 30000, req: ['Linux', 'Docker', 'AWS', 'Python', 'Git'], nice: ['Kubernetes', 'CI/CD'], desc: 'Work alongside SRE mentors to monitor container workloads and CI pipelines.', openings: 3, daysAgo: 4 },
    { id: 'int-mp-1', company_id: 'comp-impetus', title: 'Data Engineering Intern', category: 'AI & Data Science', work_mode: 'Hybrid', location: 'Indore, Madhya Pradesh', duration: '6 Months', disp: '₹20,000 - ₹28,000 / month', min: 20000, max: 28000, req: ['Python', 'SQL', 'Git', 'Data Structures'], nice: ['Apache Spark', 'AWS'], desc: 'Build automated SQL validation scripts and cloud ETL proof-of-concepts.', openings: 4, daysAgo: 3 },
    { id: 'int-pb-1', company_id: 'comp-grazitti', title: 'UI / React Development Intern', category: 'Frontend Engineering', work_mode: 'Hybrid', location: 'Chandigarh, Punjab', duration: '6 Months', disp: '₹18,000 - ₹26,000 / month', min: 18000, max: 26000, req: ['React', 'JavaScript', 'HTML', 'CSS', 'Git'], nice: ['TypeScript', 'Figma'], desc: 'Create responsive customer portal templates and interactive analytics widgets.', openings: 3, daysAgo: 5 },
    { id: 'int-od-1', company_id: 'comp-mindfire', title: 'Full Stack Software Intern', category: 'Full Stack Engineering', work_mode: 'On-site', location: 'Bhubaneswar, Odisha', duration: '6 Months', disp: '₹18,000 - ₹25,000 / month', min: 18000, max: 25000, req: ['JavaScript', 'React', 'Node.js', 'SQL', 'Git'], nice: ['MongoDB', 'TypeScript'], desc: 'Pair with senior mentors to ship production web modules with PPO opportunity.', openings: 4, daysAgo: 4 },
  ];

  for (const i of regionalInternships) {
    db.run(
      `INSERT OR IGNORE INTO internships (
        id, company_id, title, category, work_mode, location, duration, experience_level,
        stipend_display, stipend_min, stipend_max, required_skills_json, nice_to_have_skills_json,
        description, responsibilities_json, requirements_json, benefits_json, openings, featured, status, posted_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Fresher / Entry', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?, ?)`,
      [
        i.id, i.company_id, i.title, i.category, i.work_mode, i.location, i.duration,
        i.disp, i.min, i.max, JSON.stringify(i.req), JSON.stringify(i.nice),
        i.desc,
        JSON.stringify(['Implement scoped product stories under mentor guidance.', 'Write clean documentation and unit tests.']),
        JSON.stringify(['Pursuing or completed B.Tech / B.E. / MCA / B.Sc CS.', 'Active GitHub portfolio or academic projects.']),
        JSON.stringify(['Pre-placement offer (PPO) evaluation', 'Completion certificate & mentorship', 'Flexible exam leave']),
        i.openings, daysAgoIso(i.daysAgo), daysAheadIso(45),
      ]
    );
  }
}

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

function daysAheadIso(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString();
}

export function upsertUserSkill(userId: string, skillName: string, proficiency = 'Intermediate'): void {
  const cleanName = skillName.trim();
  if (!cleanName) return;
  const norm = cleanName.toLowerCase();
  let skillRow = queryOne<{ id: string }>('SELECT id FROM skills WHERE normalized_name = ?', [norm]);
  if (!skillRow) {
    const newId = `sk-${crypto.randomUUID().slice(0, 8)}`;
    execute(
      'INSERT INTO skills (id, name, normalized_name, category) VALUES (?, ?, ?, ?)',
      [newId, cleanName, norm, 'Technical']
    );
    skillRow = { id: newId };
  }
  execute(
    'INSERT OR REPLACE INTO user_skills (user_id, skill_id, proficiency) VALUES (?, ?, ?)',
    [userId, skillRow.id, proficiency]
  );
}

function seedDatabaseIfEmpty(db: Database): void {
  const existingCompanies = db.exec('SELECT COUNT(*) as cnt FROM companies');
  const count = existingCompanies[0]?.values[0]?.[0] as number;
  if (count > 0) return;

  const now = new Date().toISOString();

  // 1. Seed Demo Candidate User (authenticated via /api/auth/demo-candidate or registration)
  const demoUserId = 'usr-candidate-demo';
  const demoPasswordHash = hashPassword(crypto.randomBytes(24).toString('hex'));

  db.run(
    `INSERT INTO users (id, name, email, password_hash, role, avatar_url, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'candidate', '', 1, ?, ?)`,
    [demoUserId, 'Kushagra Aggarwal', 'kushagra.tech@example.com', demoPasswordHash, daysAgoIso(30), now]
  );

  const demoProjects = [
    {
      title: 'Distributed Payment Gateway Telemetry Engine',
      techStack: 'TypeScript, React, Node.js, PostgreSQL, Redis',
      description: 'Built an idempotent webhook processor and real-time analytics monitor handling 12k simulated events/min.',
      link: 'https://github.com/example/telemetry-engine',
    },
    {
      title: 'Semantic Resume-to-JD Matcher',
      techStack: 'Python, Scikit-learn, TF-IDF, FastAPI',
      description: 'Implemented cosine similarity ranking and skill-gap diagnostics across 1,500+ engineering job descriptions.',
      link: 'https://github.com/example/jd-matcher',
    },
  ];

  const demoExperience = [
    {
      company: 'FinStack Labs',
      role: 'Full Stack Software Intern',
      duration: 'May 2025 - Aug 2025',
      description: 'Developed React dashboard widgets, REST API endpoints in Node.js, and SQL query optimizations reducing p95 latency by 34%.',
    },
  ];

  const demoCerts = [
    { title: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', year: '2025' },
    { title: 'Machine Learning Specialization', issuer: 'DeepLearning.AI', year: '2025' },
  ];

  const demoResumeText = `Kushagra Aggarwal
Aspiring Full Stack & AI/ML Engineer | Pre-Final Year B.Tech CSE (CGPA 8.9/10)
Skills: React, TypeScript, Node.js, Python, Machine Learning, Tailwind CSS, SQL, PostgreSQL, Git, REST APIs, Docker, PyTorch
Experience: Full Stack Software Intern at FinStack Labs - built React dashboards, Node.js REST APIs, and PostgreSQL optimizations.
Projects: Distributed Payment Gateway Telemetry Engine (TypeScript, React, Node.js, PostgreSQL, Redis); Semantic Resume-to-JD Matcher (Python, TF-IDF, Machine Learning, Cosine Similarity).
Interests: Full Stack Development, AI/ML Systems, Fintech Infrastructure, Cloud Engineering.`;

  db.run(
    `INSERT INTO user_profiles (
      user_id, phone, headline, current_role, location, experience_years,
      career_objective, professional_summary, linkedin_url, github_url, portfolio_url,
      preferred_type, preferred_roles_json, preferred_locations_json, career_interests_json,
      expected_salary, expected_stipend, resume_filename, resume_text, resume_uploaded_at,
      projects_json, experience_json, certifications_json, soft_skills_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      demoUserId,
      '+91 98765 43210',
      'Full Stack & AI/ML Engineer | B.Tech Computer Science',
      'Computer Science Student & Software Intern',
      'Bengaluru, Karnataka',
      1.2,
      'Building scalable web platforms and intelligent AI recommendation products with clean architecture and measurable latency gains.',
      'Pre-final year CSE undergraduate with hands-on internship experience in React, TypeScript, Node.js, Python, SQL, and applied machine learning.',
      'https://linkedin.com/in/kushagra-aggarwal',
      'https://github.com/kushagra-aggarwal',
      'https://kushagra.dev',
      'all',
      JSON.stringify(['Full Stack Engineer', 'Frontend Developer', 'AI/ML Engineer', 'Backend Intern']),
      JSON.stringify(['Bengaluru', 'Gurgaon', 'Remote']),
      JSON.stringify(['Full Stack Engineering', 'AI & Machine Learning', 'Fintech Infrastructure', 'Developer Tools']),
      '₹14,00,000 - ₹20,00,000 / year',
      '₹45,000 - ₹60,000 / month',
      'Kushagra_Aggarwal_Resume_2026.pdf',
      demoResumeText,
      daysAgoIso(5),
      JSON.stringify(demoProjects),
      JSON.stringify(demoExperience),
      JSON.stringify(demoCerts),
      JSON.stringify(['System Design Thinking', 'Technical Communication', 'Agile Execution']),
      now,
    ]
  );

  db.run(
    `INSERT INTO education (id, user_id, institution, degree, field_of_study, semester, graduation_year, score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ['edu-1', demoUserId, 'National Institute of Technology', 'B.Tech', 'Computer Science & Engineering', 'Semester 6', '2027', '8.9 / 10 CGPA']
  );

  const initialSkills = ['React', 'TypeScript', 'Node.js', 'Python', 'Machine Learning', 'Tailwind CSS', 'SQL', 'PostgreSQL', 'REST APIs', 'Git'];
  for (const s of initialSkills) {
    const skId = `sk-${crypto.createHash('md5').update(s.toLowerCase()).digest('hex').slice(0, 8)}`;
    db.run(`INSERT OR IGNORE INTO skills (id, name, normalized_name, category) VALUES (?, ?, ?, 'Technical')`, [skId, s, s.toLowerCase()]);
    db.run(`INSERT OR IGNORE INTO user_skills (user_id, skill_id, proficiency) VALUES (?, ?, 'Advanced')`, [demoUserId, skId]);
  }

  // 2. Seed Companies
  const companies = [
    { id: 'comp-razorpay', name: 'Razorpay', logo: 'RZ', color: '#0C2340', industry: 'Fintech & Payments', hq: 'Bengaluru, Karnataka', web: 'https://razorpay.com', desc: 'Full-stack financial solutions and payment gateway infrastructure powering Indian commerce.', hrName: 'Priyanka Sharma', hrRole: 'Lead Tech Recruiter', hrEmail: 'priyanka.sharma@razorpay.com' },
    { id: 'comp-swiggy', name: 'Swiggy', logo: 'SW', color: '#EA580C', industry: 'Consumer Tech & AI', hq: 'Bengaluru, Karnataka', web: 'https://swiggy.com', desc: 'Hyperlocal food & quick commerce platform powered by real-time dispatch AI.', hrName: 'Aditya Verma', hrRole: 'University Talent Lead', hrEmail: 'aditya.v@swiggy.in' },
    { id: 'comp-cred', name: 'Cred', logo: 'CR', color: '#1E293B', industry: 'Fintech & Design', hq: 'Bengaluru, Karnataka', web: 'https://cred.club', desc: 'High-trust creditworthiness community and luxury digital financial products.', hrName: 'Shreya Kapoor', hrRole: 'Talent Acquisition Partner', hrEmail: 'shreya.k@cred.club' },
    { id: 'comp-zomato', name: 'Zomato', logo: 'ZM', color: '#DC2626', industry: 'Consumer Platforms', hq: 'Gurgaon, Haryana', web: 'https://zomato.com', desc: 'High-throughput restaurant discovery, dining, and delivery logistics engineering.', hrName: 'Manish Rawat', hrRole: 'Early Talent Scout', hrEmail: 'manish.rawat@zomato.com' },
    { id: 'comp-phonepe', name: 'PhonePe', logo: 'PP', color: '#5F259F', industry: 'Digital Payments', hq: 'Bengaluru, Karnataka', web: 'https://phonepe.com', desc: 'Indias largest UPI payment network processing billions of secure monthly transactions.', hrName: 'Neha Nair', hrRole: 'Analytics Talent Partner', hrEmail: 'neha.nair@phonepe.com' },
    { id: 'comp-postman', name: 'Postman', logo: 'PM', color: '#EA580C', industry: 'Developer Tools', hq: 'Bengaluru / Remote', web: 'https://postman.com', desc: 'Global API platform helping 30M+ developers design, test, and monitor APIs.', hrName: 'Rohan Deshmukh', hrRole: 'Infrastructure Recruiter', hrEmail: 'rohan.d@postman.com' },
    { id: 'comp-groww', name: 'Groww', logo: 'GW', color: '#059669', industry: 'WealthTech', hq: 'Bengaluru, Karnataka', web: 'https://groww.in', desc: 'Retail investing and wealth management platform serving 40M+ active investors.', hrName: 'Kavita Joshi', hrRole: 'Engineering Hiring Lead', hrEmail: 'kavita.j@groww.in' },
    { id: 'comp-urban', name: 'Urban Company', logo: 'UC', color: '#334155', industry: 'Marketplace & Design', hq: 'Gurgaon, Haryana', web: 'https://urbancompany.com', desc: 'Tech-enabled home services marketplace across India, UAE, and Singapore.', hrName: 'Tanya Sen', hrRole: 'Design Talent Specialist', hrEmail: 'tanya.sen@urbancompany.com' },
    { id: 'comp-atlassian', name: 'Atlassian', logo: 'AT', color: '#2563EB', industry: 'Enterprise SaaS', hq: 'Bengaluru / Remote', web: 'https://atlassian.com', desc: 'Collaboration software maker behind Jira, Confluence, and Bitbucket.', hrName: 'Meera Iyer', hrRole: 'Senior Engineering Recruiter', hrEmail: 'meera.iyer@atlassian.com' },
    { id: 'comp-freshworks', name: 'Freshworks', logo: 'FW', color: '#0D9488', industry: 'Cloud SaaS', hq: 'Chennai, Tamil Nadu', web: 'https://freshworks.com', desc: 'AI-first customer service and IT service management SaaS suite.', hrName: 'Karthik Rajan', hrRole: 'Campus & Lateral Hiring', hrEmail: 'karthik.r@freshworks.com' },
  ];

  for (const c of companies) {
    db.run(
      `INSERT INTO companies (id, name, logo_text, brand_color, industry, website, headquarters, description, hr_name, hr_role, hr_email, verified, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [c.id, c.name, c.logo, c.color, c.industry, c.web, c.hq, c.desc, c.hrName, c.hrRole, c.hrEmail, daysAgoIso(40)]
    );
  }

  // 3. Seed Jobs (10 rich full-time roles)
  const jobs = [
    {
      id: 'job-1', company_id: 'comp-razorpay', title: 'Full Stack Engineer (React + Node.js)', category: 'Full Stack Engineering',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', experience_level: '1-3 Years', employment_type: 'Full-Time',
      salary_display: '₹14,00,000 - ₹19,00,000 / year', salary_min: 1400000, salary_max: 1900000,
      req: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'REST APIs'], nice: ['AWS', 'Docker', 'Redis'],
      desc: 'Build mission-critical checkout modules, merchant reconciliation dashboards, and high-concurrency payment gateway services.',
      resp: ['Architect reliable web applications handling millions of daily transactions.', 'Partner with product designers to ship accessible checkout flows.', 'Optimize PostgreSQL queries and Node.js services for sub-100ms p95 latency.'],
      reqs: ['1+ years building production React & TypeScript apps', 'Strong SQL and relational database design fundamentals', 'Experience designing fault-tolerant REST APIs'],
      bens: ['Health & wellness coverage for family', 'Flexible hybrid work policy', 'Annual learning & conference stipend'],
      openings: 3, featured: 1, daysAgo: 2,
    },
    {
      id: 'job-2', company_id: 'comp-cred', title: 'Frontend Developer (Next.js & Design Systems)', category: 'Frontend Engineering',
      work_mode: 'On-site', location: 'Bengaluru, Karnataka', experience_level: '1-3 Years', employment_type: 'Full-Time',
      salary_display: '₹16,00,000 - ₹24,00,000 / year', salary_min: 1600000, salary_max: 2400000,
      req: ['React', 'Next.js', 'Tailwind CSS', 'TypeScript', 'Web Performance'], nice: ['GraphQL', 'Motion', 'Design Systems'],
      desc: 'Craft responsive financial interfaces, design token libraries, and 60fps interactive web journeys.',
      resp: ['Build accessible UI primitives and reusable design system tokens.', 'Audit Core Web Vitals and optimize bundle splitting.', 'Collaborate closely with visual designers on interaction polish.'],
      reqs: ['Strong mastery of React, TypeScript, and modern CSS', 'Deep understanding of browser rendering & performance', 'Portfolio demonstrating UI craft'],
      bens: ['Comprehensive medical insurance', 'Catered meals & wellness allowance', 'ESOP wealth participation'],
      openings: 2, featured: 1, daysAgo: 3,
    },
    {
      id: 'job-3', company_id: 'comp-phonepe', title: 'Data Science & Analytics Associate', category: 'Data & Analytics',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', experience_level: '1-3 Years', employment_type: 'Full-Time',
      salary_display: '₹12,00,000 - ₹17,00,000 / year', salary_min: 1200000, salary_max: 1700000,
      req: ['Python', 'SQL', 'Tableau', 'Statistical Modeling', 'Pandas'], nice: ['BigQuery', 'A/B Testing', 'Airflow'],
      desc: 'Analyze merchant adoption trends, cashback attribution, and real-time fraud risk signals across Indias largest UPI network.',
      resp: ['Build automated analytics pipelines tracking payment conversion.', 'Design controlled A/B experiments for product launches.', 'Develop predictive churn and anomaly models in Python.'],
      reqs: ['Strong Python (Pandas, Scikit-learn) and advanced SQL', 'Experience with BI dashboards and statistical testing', 'Clear analytical storytelling'],
      bens: ['Performance bonus & ESOPs', 'Relocation assistance', '24x7 medical support'],
      openings: 2, featured: 1, daysAgo: 4,
    },
    {
      id: 'job-4', company_id: 'comp-groww', title: 'Android & Mobile Engineer (Kotlin)', category: 'Mobile Engineering',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', experience_level: '1-3 Years', employment_type: 'Full-Time',
      salary_display: '₹15,00,000 - ₹22,00,000 / year', salary_min: 1500000, salary_max: 2200000,
      req: ['Kotlin', 'Android SDK', 'Jetpack Compose', 'MVVM', 'Coroutines'], nice: ['Unit Testing', 'WebSockets', 'Fintech Security'],
      desc: 'Deliver ultra-responsive stock trading and mutual fund investing experiences for 40M+ retail investors.',
      resp: ['Build reactive UI screens using Jetpack Compose.', 'Maintain real-time market tick WebSocket pipelines.', 'Write automated UI and unit test suites.'],
      reqs: ['Solid Kotlin & Jetpack Compose production experience', 'Understanding of mobile memory & battery optimization', 'Experience with clean MVVM architecture'],
      bens: ['WealthTech learning credits', 'Medical insurance & wellness', 'Flexible work hours'],
      openings: 3, featured: 0, daysAgo: 3,
    },
    {
      id: 'job-5', company_id: 'comp-atlassian', title: 'Software Engineer I (Cloud Backend)', category: 'Backend Engineering',
      work_mode: 'Remote', location: 'Remote (India)', experience_level: 'Fresher / Entry', employment_type: 'Full-Time',
      salary_display: '₹18,00,000 - ₹25,00,000 / year', salary_min: 1800000, salary_max: 2500000,
      req: ['Java', 'Node.js', 'TypeScript', 'PostgreSQL', 'AWS'], nice: ['Kubernetes', 'Docker', 'Microservices'],
      desc: 'Join Atlassians distributed cloud platform team to build reliable collaboration APIs used by engineering teams worldwide.',
      resp: ['Design and ship scalable cloud microservices with comprehensive telemetry.', 'Participate in architectural design reviews and on-call readiness.', 'Improve automated CI/CD deployment velocity.'],
      reqs: ['Strong CS fundamentals in data structures and distributed systems', 'Proficiency in TypeScript/Node.js or Java', 'Familiarity with cloud databases and Docker'],
      bens: ['100% Remote flexibility (Team Anywhere)', 'Home office setup stipend', '5 paid volunteer days'],
      openings: 4, featured: 1, daysAgo: 1,
    },
    {
      id: 'job-6', company_id: 'comp-swiggy', title: 'Applied AI Engineer (Recommendation Systems)', category: 'AI & Machine Learning',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', experience_level: '1-3 Years', employment_type: 'Full-Time',
      salary_display: '₹20,00,000 - ₹28,00,000 / year', salary_min: 2000000, salary_max: 2800000,
      req: ['Python', 'Machine Learning', 'PyTorch', 'SQL', 'Information Retrieval'], nice: ['TF-IDF', 'Vector Databases', 'FastAPI'],
      desc: 'Build personalization and semantic ranking models powering Swiggys food & Instamart discovery feeds.',
      resp: ['Train hybrid neural + TF-IDF retrieval and reranking pipelines.', 'Run offline evaluations and online interleaving experiments.', 'Serve sub-30ms inference endpoints at scale.'],
      reqs: ['Hands-on ML modeling in Python & PyTorch', 'Solid grounding in ranking metrics (NDCG, MAP)', 'Production SQL and feature engineering skills'],
      bens: ['Relocation & wellness benefits', 'Annual AI research budget', 'Competitive equity package'],
      openings: 2, featured: 1, daysAgo: 2,
    },
    {
      id: 'job-7', company_id: 'comp-postman', title: 'Site Reliability & Cloud Engineer', category: 'Cloud & DevOps',
      work_mode: 'Remote', location: 'Remote (India)', experience_level: '1-3 Years', employment_type: 'Full-Time',
      salary_display: '₹16,00,000 - ₹23,00,000 / year', salary_min: 1600000, salary_max: 2300000,
      req: ['AWS', 'Docker', 'Kubernetes', 'Linux', 'Terraform'], nice: ['Python', 'GitHub Actions', 'Prometheus'],
      desc: 'Scale multi-region Kubernetes clusters and developer CI/CD observability pipelines across global regions.',
      resp: ['Automate infrastructure-as-code with Terraform.', 'Build proactive SLO alerting and incident playbooks.', 'Harden container security and zero-downtime rollouts.'],
      reqs: ['Production experience with AWS & Kubernetes', 'Strong Linux networking and scripting skills', 'CI/CD automation mindset'],
      bens: ['Remote-first culture', 'Hardware & home office grant', 'Comprehensive health insurance'],
      openings: 2, featured: 0, daysAgo: 5,
    },
    {
      id: 'job-8', company_id: 'comp-freshworks', title: 'Product Engineer (Full Stack SaaS)', category: 'Full Stack Engineering',
      work_mode: 'Hybrid', location: 'Chennai, Tamil Nadu', experience_level: 'Fresher / Entry', employment_type: 'Full-Time',
      salary_display: '₹10,00,000 - ₹14,00,000 / year', salary_min: 1000000, salary_max: 1400000,
      req: ['React', 'JavaScript', 'Node.js', 'SQL', 'HTML/CSS'], nice: ['TypeScript', 'Tailwind CSS', 'Redis'],
      desc: 'Build customer support automation workflows and real-time agent productivity workspaces.',
      resp: ['Develop modular React interfaces and REST microservices.', 'Collaborate with PMs to iterate rapidly on customer feedback.', 'Ensure high automated test coverage.'],
      reqs: ['Strong web fundamentals (JS/TS, React, SQL)', 'Solid problem-solving skills', 'Eagerness to own end-to-end features'],
      bens: ['Health & life insurance', 'Hybrid work flexibility', 'Structured mentorship program'],
      openings: 5, featured: 0, daysAgo: 6,
    },
    {
      id: 'job-9', company_id: 'comp-zomato', title: 'Backend Software Engineer (Go / Java)', category: 'Backend Engineering',
      work_mode: 'On-site', location: 'Gurgaon, Haryana', experience_level: '1-3 Years', employment_type: 'Full-Time',
      salary_display: '₹15,00,000 - ₹21,00,000 / year', salary_min: 1500000, salary_max: 2100000,
      req: ['Java', 'Go', 'MySQL', 'Kafka', 'System Design'], nice: ['Redis', 'Docker', 'gRPC'],
      desc: 'Architect high-concurrency order orchestration and live delivery tracking pipelines during peak meal rushes.',
      resp: ['Build low-latency distributed APIs handling thousands of RPS.', 'Design asynchronous Kafka event consumers.', 'Profile database bottlenecks and tune indexing.'],
      reqs: ['Strong concurrency and relational database skills', 'Experience with Go or Java Spring Boot', 'System design aptitude'],
      bens: ['Meal credits & health coverage', 'Performance incentives', 'Fast-track growth'],
      openings: 3, featured: 0, daysAgo: 7,
    },
    {
      id: 'job-10', company_id: 'comp-razorpay', title: 'Application Security Engineer', category: 'Cybersecurity',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', experience_level: '3-5 Years', employment_type: 'Full-Time',
      salary_display: '₹22,00,000 - ₹32,00,000 / year', salary_min: 2200000, salary_max: 3200000,
      req: ['Application Security', 'OWASP', 'Node.js', 'Python', 'Cloud Security'], nice: ['AWS', 'Penetration Testing', 'SAST/DAST'],
      desc: 'Safeguard payment APIs, perform threat modeling, and build automated security guardrails into CI/CD pipelines.',
      resp: ['Lead architecture threat models for new fintech launches.', 'Automate SAST/DAST scanning across repositories.', 'Partner with engineering teams to remediate vulnerabilities.'],
      reqs: ['3+ years in AppSec or secure software engineering', 'Deep knowledge of OWASP Top 10 and OAuth/JWT security', 'Scripting fluency in Python or Node.js'],
      bens: ['Top-quartile fintech compensation', 'Security conference sponsorships', 'Comprehensive family insurance'],
      openings: 1, featured: 0, daysAgo: 8,
    },
  ];

  for (const j of jobs) {
    db.run(
      `INSERT INTO jobs (
        id, company_id, title, category, work_mode, location, experience_level, employment_type,
        salary_display, salary_min, salary_max, required_skills_json, nice_to_have_skills_json,
        description, responsibilities_json, requirements_json, benefits_json, openings, featured, status, posted_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [
        j.id, j.company_id, j.title, j.category, j.work_mode, j.location, j.experience_level, j.employment_type,
        j.salary_display, j.salary_min, j.salary_max, JSON.stringify(j.req), JSON.stringify(j.nice),
        j.desc, JSON.stringify(j.resp), JSON.stringify(j.reqs), JSON.stringify(j.bens),
        j.openings, j.featured, daysAgoIso(j.daysAgo), daysAheadIso(45),
      ]
    );
  }

  // 4. Seed Internships (8 rich internship roles)
  const internships = [
    {
      id: 'int-opp-1', company_id: 'comp-swiggy', title: 'AI/ML Engineering Intern', category: 'AI & Machine Learning',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', duration: '6 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹45,000 - ₹60,000 / month', stipend_min: 45000, stipend_max: 60000,
      req: ['Python', 'PyTorch', 'Machine Learning', 'Data Structures', 'SQL'], nice: ['NLP', 'TF-IDF', 'FastAPI'],
      desc: 'Work directly with Swiggy AI Labs fine-tuning delivery ETA models, semantic menu search, and personalized recommendations.',
      resp: ['Train and evaluate ranking models for discovery feeds.', 'Run offline and A/B benchmarks on recommendation pipelines.', 'Package inference services with Python and FastAPI.'],
      reqs: ['Currently pursuing B.Tech/M.Tech in CS/AI', 'Hands-on projects in Python & Machine Learning', 'Strong SQL and algorithmic fundamentals'],
      bens: ['PPO conversion opportunity', 'Mentorship from Applied Scientists', 'Swiggy meal allowance'],
      openings: 5, featured: 1, daysAgo: 1,
    },
    {
      id: 'int-opp-2', company_id: 'comp-zomato', title: 'Software Development Intern (Backend)', category: 'Backend Engineering',
      work_mode: 'On-site', location: 'Gurgaon, Haryana', duration: '4 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹40,000 - ₹50,000 / month', stipend_min: 40000, stipend_max: 50000,
      req: ['Java', 'Node.js', 'SQL', 'REST APIs', 'Git'], nice: ['Docker', 'Redis', 'System Design'],
      desc: 'Build high-volume order ingestion services, live restaurant partner APIs, and order tracking endpoints.',
      resp: ['Implement clean unit-tested REST APIs.', 'Assist engineers in debugging asynchronous queues.', 'Optimize SQL queries for dinner-hour spikes.'],
      reqs: ['Strong CS fundamentals and SQL fluency', 'Familiarity with Java or Node.js backend development', 'Available for 4 months on-site'],
      bens: ['Pre-placement interview for FTE roles', 'Free lunches & snacks', 'Relocation support'],
      openings: 4, featured: 0, daysAgo: 0,
    },
    {
      id: 'int-opp-3', company_id: 'comp-postman', title: 'Cloud DevOps & Platform Intern', category: 'Cloud & DevOps',
      work_mode: 'Remote', location: 'Remote (India)', duration: '6 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹50,000 / month', stipend_min: 50000, stipend_max: 50000,
      req: ['Linux', 'Docker', 'AWS', 'Python', 'Git'], nice: ['Kubernetes', 'Terraform', 'GitHub Actions'],
      desc: 'Join Postmans infrastructure squad building developer-first CI/CD automation and ephemeral testing clusters.',
      resp: ['Maintain ephemeral staging environments for product teams.', 'Automate container vulnerability checks in GitHub Actions.', 'Write Python & Bash observability scripts.'],
      reqs: ['Hands-on familiarity with Linux & Docker containers', 'Scripting comfort in Python or Bash', 'Curiosity about cloud reliability'],
      bens: ['100% Remote stipend', 'MacBook Pro provided during internship', 'Direct staff mentor pairing'],
      openings: 2, featured: 1, daysAgo: 2,
    },
    {
      id: 'int-opp-4', company_id: 'comp-urban', title: 'Product Design (UI/UX) Intern', category: 'Product Design',
      work_mode: 'Hybrid', location: 'Gurgaon, Haryana', duration: '3 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹35,000 / month', stipend_min: 35000, stipend_max: 35000,
      req: ['Figma', 'User Research', 'Wireframing', 'Prototyping', 'Design Systems'], nice: ['HTML/CSS', 'Accessibility', 'Micro-interactions'],
      desc: 'Design intuitive service booking flows and technician partner mobile experiences.',
      resp: ['Conduct usability tests with consumers and partners.', 'Build interactive Figma prototypes and reusable design components.', 'Collaborate with frontend engineers on handoff.'],
      reqs: ['Portfolio showcasing 2+ UX case studies', 'Proficiency in Figma auto-layout & variants', 'Empathy for real-world service workflows'],
      bens: ['Design mentorship', 'PPO path', 'Hybrid flexibility'],
      openings: 2, featured: 0, daysAgo: 5,
    },
    {
      id: 'int-opp-5', company_id: 'comp-razorpay', title: 'Full Stack Product Engineering Intern', category: 'Full Stack Engineering',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', duration: '6 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹55,000 / month', stipend_min: 55000, stipend_max: 55000,
      req: ['React', 'TypeScript', 'Node.js', 'SQL', 'Tailwind CSS'], nice: ['PostgreSQL', 'REST APIs', 'Git'],
      desc: 'Ship merchant dashboard workflows, checkout components, and analytics widgets with Razorpay product squads.',
      resp: ['Build responsive React + TypeScript UI screens.', 'Integrate Node.js and PostgreSQL backend endpoints.', 'Write unit & integration tests before production release.'],
      reqs: ['Strong portfolio with React & TypeScript projects', 'Understanding of relational SQL databases', 'Available for 6-month internship'],
      bens: ['Industry-leading ₹55k/mo stipend', 'High PPO conversion rate', 'Relocation & wellness perks'],
      openings: 4, featured: 1, daysAgo: 1,
    },
    {
      id: 'int-opp-6', company_id: 'comp-phonepe', title: 'Data Analytics & BI Intern', category: 'Data & Analytics',
      work_mode: 'Hybrid', location: 'Bengaluru, Karnataka', duration: '6 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹40,000 / month', stipend_min: 40000, stipend_max: 40000,
      req: ['SQL', 'Python', 'Tableau', 'Pandas', 'Excel'], nice: ['Statistics', 'BigQuery', 'Data Visualization'],
      desc: 'Uncover customer payment insights, funnel drop-offs, and regional UPI growth trends.',
      resp: ['Write complex SQL queries over billion-row warehouse tables.', 'Automate weekly executive KPI dashboards.', 'Present actionable insights to product managers.'],
      reqs: ['Strong SQL & Python Pandas data manipulation skills', 'Analytical degree or strong quantitative coursework', 'Attention to metric accuracy'],
      bens: ['Mentorship from senior data scientists', 'Certificate & PPO track', 'Bengaluru campus perks'],
      openings: 3, featured: 0, daysAgo: 4,
    },
    {
      id: 'int-opp-7', company_id: 'comp-atlassian', title: 'Frontend Engineering Intern (React)', category: 'Frontend Engineering',
      work_mode: 'Remote', location: 'Remote (India)', duration: '3 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹65,000 / month', stipend_min: 65000, stipend_max: 65000,
      req: ['React', 'TypeScript', 'JavaScript', 'CSS', 'Git'], nice: ['Tailwind CSS', 'Accessibility', 'Jest'],
      desc: 'Contribute to Jira and Confluence frontend modules with a global engineering team.',
      resp: ['Implement accessible UI features in React & TypeScript.', 'Write automated frontend unit and integration tests.', 'Participate in weekly design & code reviews.'],
      reqs: ['Penultimate year CS/IT student', 'Solid TypeScript & React fundamentals', 'Strong communication in async remote teams'],
      bens: ['Remote hardware allowance', 'High PPO conversion', 'Global engineering mentorship'],
      openings: 3, featured: 1, daysAgo: 2,
    },
    {
      id: 'int-opp-8', company_id: 'comp-freshworks', title: 'Cybersecurity & Cloud Intern', category: 'Cybersecurity',
      work_mode: 'Hybrid', location: 'Chennai, Tamil Nadu', duration: '6 Months', experience_level: 'Fresher / Entry',
      stipend_display: '₹32,000 / month', stipend_min: 32000, stipend_max: 32000,
      req: ['Python', 'Linux', 'Network Security', 'OWASP', 'Git'], nice: ['AWS', 'Docker', 'SQL'],
      desc: 'Assist the SaaS security operations team with vulnerability triage, cloud posture audits, and automation scripts.',
      resp: ['Build Python automation to parse vulnerability reports.', 'Audit IAM policies and container configurations.', 'Document security remediation guides.'],
      reqs: ['Interest in application & cloud security', 'Working knowledge of Linux, HTTP, and Python', 'Problem-solving mindset'],
      bens: ['Hands-on enterprise SaaS security exposure', 'Certification sponsorship', 'Full-time offer potential'],
      openings: 2, featured: 0, daysAgo: 6,
    },
  ];

  for (const i of internships) {
    db.run(
      `INSERT INTO internships (
        id, company_id, title, category, work_mode, location, duration, experience_level,
        stipend_display, stipend_min, stipend_max, required_skills_json, nice_to_have_skills_json,
        description, responsibilities_json, requirements_json, benefits_json, openings, featured, status, posted_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [
        i.id, i.company_id, i.title, i.category, i.work_mode, i.location, i.duration, i.experience_level,
        i.stipend_display, i.stipend_min, i.stipend_max, JSON.stringify(i.req), JSON.stringify(i.nice),
        i.desc, JSON.stringify(i.resp), JSON.stringify(i.reqs), JSON.stringify(i.bens),
        i.openings, i.featured, daysAgoIso(i.daysAgo), daysAheadIso(45),
      ]
    );
  }

  // 5. Seed Sample Applications + History for demo candidate
  const apps = [
    { id: 'app-1', type: 'job', oppId: 'job-1', title: 'Full Stack Engineer (React + Node.js)', comp: 'Razorpay', status: 'Under Review', daysAgo: 3, note: 'Excited about scaling Razorpay payment infrastructure and TypeScript dashboards.' },
    { id: 'app-2', type: 'internship', oppId: 'int-opp-1', title: 'AI/ML Engineering Intern', comp: 'Swiggy', status: 'Interview Scheduled', daysAgo: 5, note: 'Passionate about recommendation vectors and TF-IDF ranking pipelines.' },
    { id: 'app-3', type: 'job', oppId: 'job-2', title: 'Frontend Developer (Next.js & Design Systems)', comp: 'Cred', status: 'Shortlisted', daysAgo: 7, note: 'Ready to craft 60fps design systems and accessible UI architectures.' },
  ];

  for (const a of apps) {
    const appliedAt = daysAgoIso(a.daysAgo);
    db.run(
      `INSERT INTO applications (id, user_id, opportunity_type, opportunity_id, opportunity_title, company_name, status, resume_name, cover_note, applied_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Kushagra_Aggarwal_Resume_2026.pdf', ?, ?, ?)`,
      [a.id, demoUserId, a.type, a.oppId, a.title, a.comp, a.status, a.note, appliedAt, now]
    );
    db.run(
      `INSERT INTO application_history (id, application_id, status, note, changed_at) VALUES (?, ?, 'Applied', 'Application submitted with resume.', ?)`,
      [`ah-${a.id}-1`, a.id, appliedAt]
    );
    if (a.status !== 'Applied') {
      db.run(
        `INSERT INTO application_history (id, application_id, status, note, changed_at) VALUES (?, ?, ?, ?, ?)`,
        [`ah-${a.id}-2`, a.id, a.status, `Recruiter moved application to ${a.status}.`, daysAgoIso(Math.max(0, a.daysAgo - 2))]
      );
    }
  }

  // 6. Seed Saved Opportunities
  db.run(`INSERT INTO saved_opportunities (user_id, opportunity_id, opportunity_type, saved_at) VALUES (?, 'job-5', 'job', ?)`, [demoUserId, daysAgoIso(1)]);
  db.run(`INSERT INTO saved_opportunities (user_id, opportunity_id, opportunity_type, saved_at) VALUES (?, 'int-opp-5', 'internship', ?)`, [demoUserId, daysAgoIso(2)]);

  // 7. Seed Interviews (no Unsplash URLs!)
  const tomorrowMs = Date.now() + 26 * 3600 * 1000;
  const threeDaysMs = Date.now() + 72 * 3600 * 1000;

  db.run(
    `INSERT INTO interviews (
      id, user_id, application_id, opportunity_id, opportunity_title, company_name, company_logo_text, company_color,
      round_name, round_type, status, selected_date, selected_time, target_timestamp, interviewer_json,
      meeting_platform, meeting_link, notes, available_slots_json, preparation_tips_json, duration_minutes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'int-1', demoUserId, 'app-1', 'job-1', 'Full Stack Engineer (React + Node.js)', 'Razorpay', 'RZ', '#0C2340',
      'Round 2: Technical Deep-Dive & React Architecture', 'Technical', 'Pending Slot', null, null, null,
      JSON.stringify({ name: 'Siddharth Rao', role: 'Staff Architect & Frontend Lead', email: 'siddharth.rao@razorpay.com' }),
      'Google Meet', 'https://meet.google.com/rzp-tech-9281',
      'Keep your IDE ready with Node.js. You will walk through concurrent React state patterns and an idempotent webhook design.',
      JSON.stringify([
        { id: 'slot-1', date: '2026-12-03', dateLabel: 'Tomorrow', time: '10:30 AM - 11:15 AM IST', period: 'Morning', available: true, popularityTag: 'Recommended' },
        { id: 'slot-2', date: '2026-12-03', dateLabel: 'Tomorrow', time: '02:00 PM - 02:45 PM IST', period: 'Afternoon', available: true, popularityTag: 'Fast Filling' },
        { id: 'slot-3', date: '2026-12-04', dateLabel: 'In 2 Days', time: '11:00 AM - 11:45 AM IST', period: 'Morning', available: true },
        { id: 'slot-4', date: '2026-12-05', dateLabel: 'In 3 Days', time: '04:30 PM - 05:15 PM IST', period: 'Afternoon', available: true, popularityTag: 'Prime Time' },
      ]),
      JSON.stringify([
        'Revise React 19 state patterns, hooks optimization, and hydration.',
        'Be ready to design an idempotent payment webhook receiver in Node.js + PostgreSQL.',
      ]),
      45,
      daysAgoIso(1),
    ]
  );

  db.run(
    `INSERT INTO interviews (
      id, user_id, application_id, opportunity_id, opportunity_title, company_name, company_logo_text, company_color,
      round_name, round_type, status, selected_date, selected_time, target_timestamp, interviewer_json,
      meeting_platform, meeting_link, notes, available_slots_json, preparation_tips_json, duration_minutes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'int-2', demoUserId, 'app-2', 'int-opp-1', 'AI/ML Engineering Intern', 'Swiggy', 'SW', '#EA580C',
      'Round 1: Recommendation Vectors & ML Problem Solving', 'System Design', 'Scheduled',
      new Date(tomorrowMs).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }),
      '03:00 PM - 03:45 PM IST',
      tomorrowMs,
      JSON.stringify({ name: 'Dr. Vikram Sen', role: 'Lead Applied Scientist', email: 'vikram.sen@swiggy.in' }),
      'Google Meet', 'https://meet.google.com/swg-recom-7712',
      'Discussion on cosine similarity ranking, TF-IDF sparse representations, and low-latency feature stores.',
      JSON.stringify([
        { id: 'slot-s1', date: '2026-12-03', dateLabel: 'Tomorrow', time: '03:00 PM - 03:45 PM IST', period: 'Afternoon', available: true, popularityTag: 'Recommended' },
        { id: 'slot-s2', date: '2026-12-04', dateLabel: 'In 2 Days', time: '11:30 AM - 12:15 PM IST', period: 'Morning', available: true },
      ]),
      JSON.stringify([
        'Revise TF-IDF cosine similarity and hybrid skill-vector ranking.',
        'Prepare clean Python/PyTorch examples for cold-start handling.',
      ]),
      45,
      daysAgoIso(2),
    ]
  );

  db.run(
    `INSERT INTO interviews (
      id, user_id, application_id, opportunity_id, opportunity_title, company_name, company_logo_text, company_color,
      round_name, round_type, status, selected_date, selected_time, target_timestamp, interviewer_json,
      meeting_platform, meeting_link, notes, available_slots_json, preparation_tips_json, duration_minutes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'int-3', demoUserId, 'app-3', 'job-2', 'Frontend Developer (Next.js & Design Systems)', 'Cred', 'CR', '#1E293B',
      'Round 1: UI Engineering & Web Vitals', 'Technical', 'Scheduled',
      new Date(threeDaysMs).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }),
      '11:30 AM - 12:15 PM IST',
      threeDaysMs,
      JSON.stringify({ name: 'Ananya Sharma', role: 'Principal Design Technologist', email: 'ananya.s@cred.club' }),
      'Google Meet', 'https://meet.google.com/crd-dsgn-4491',
      'Deep dive on accessible design tokens, responsive layouts without CLS reflow, and TypeScript component APIs.',
      JSON.stringify([
        { id: 'slot-c1', date: '2026-12-05', dateLabel: 'In 3 Days', time: '11:30 AM - 12:15 PM IST', period: 'Morning', available: true, popularityTag: 'Recommended' },
      ]),
      JSON.stringify([
        'Review Core Web Vitals (LCP, INP, CLS) optimization strategies.',
        'Walk through component token architecture.',
      ]),
      45,
      daysAgoIso(3),
    ]
  );

  // 8. Seed Notifications
  db.run(
    `INSERT INTO notifications (id, user_id, title, message, type, read, created_at) VALUES (?, ?, ?, ?, 'application', 0, ?)`,
    ['notif-1', demoUserId, 'Shortlisted at Cred', 'Your application for Frontend Developer (Next.js & Design Systems) moved to Shortlisted.', daysAgoIso(0)]
  );
  db.run(
    `INSERT INTO notifications (id, user_id, title, message, type, read, created_at) VALUES (?, ?, ?, ?, 'recommendation', 0, ?)`,
    ['notif-2', demoUserId, 'High-Match Internship Available', 'Razorpay Full Stack Product Engineering Intern matches your React, TypeScript & SQL vector.', daysAgoIso(1)]
  );
  db.run(
    `INSERT INTO notifications (id, user_id, title, message, type, read, created_at) VALUES (?, ?, ?, ?, 'reminder', 1, ?)`,
    ['notif-3', demoUserId, 'Interview Slot Action Required', 'Razorpay Round 2 interview is awaiting your time slot confirmation.', daysAgoIso(1)]
  );
}

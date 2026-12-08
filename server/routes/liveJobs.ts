import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router, type Request, type Response } from 'express';
import {
  ALL_INDIA_REGIONS,
  extractStateFromLocation,
  GLOBAL_REMOTE_LABEL,
  REMOTE_STATE_LABEL,
} from '../../src/utils/locationStates.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

const OFFICIAL_INDIA_PORTALS: OfficialPortalLink[] = [
  {
    name: 'National Career Service (NCS)',
    category: 'Government',
    description: 'Ministry of Labour & Employment official All-India job & government vacancy portal.',
    url: 'https://www.ncs.gov.in/',
  },
  {
    name: 'AICTE Internship Portal',
    category: 'Internship',
    description: 'Official All-India student internship portal across government ministries, PSUs, and industry.',
    url: 'https://internship.aicte-india.org/',
  },
  {
    name: 'PM Internship Scheme (MCA)',
    category: 'Internship',
    description: 'Ministry of Corporate Affairs national internship portal across all 28 states & 8 UTs.',
    url: 'https://pminternship.mca.gov.in/',
  },
  {
    name: 'Staff Selection Commission (SSC)',
    category: 'Government',
    description: 'Official central government recruitment notifications and examination portal.',
    url: 'https://ssc.gov.in/',
  },
  {
    name: 'UPSC Official Portal',
    category: 'Government',
    description: 'Union Public Service Commission civil services & engineering recruitment.',
    url: 'https://upsc.gov.in/',
  },
];

const KNOWN_SKILLS = [
  'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'Java', 'C++', 'C#', 'Go', 'Rust',
  'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Docker', 'Kubernetes', 'AWS', 'Azure', 'GCP',
  'Machine Learning', 'Deep Learning', 'Data Science', 'PyTorch', 'TensorFlow', 'NLP', 'LLM',
  'Next.js', 'Vue', 'Angular', 'Tailwind', 'Express', 'FastAPI', 'Django', 'Spring Boot',
  'GraphQL', 'REST', 'Git', 'Linux', 'Cybersecurity', 'DevOps', 'CI/CD', 'Terraform', 'Figma',
  'Power BI', 'Tableau', 'Excel', 'Spark', 'Hadoop', 'Android', 'Kotlin', 'Swift', 'Flutter',
];

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const REFRESH_COOLDOWN_MS = 30 * 1000; // 30s guard against repeated manual refreshes
const FETCH_TIMEOUT_MS = 9_000;

let cachedDemoJobs: LiveJobItem[] | null = null;

function loadLocalDemoJobs(): LiveJobItem[] {
  if (cachedDemoJobs) return cachedDemoJobs;
  try {
    const filePath = path.resolve(__dirname, '../../data/demo_all_india_jobs.json');
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    cachedDemoJobs = parsed
      .filter((row): row is LiveJobItem => Boolean(row && typeof row === 'object' && 'id' in row && 'title' in row))
      .map((row) => ({
        ...row,
        source: 'Demo Dataset' as const,
        sourceType: 'demo-local' as const,
        applyUrl: sanitizeExternalUrl(row.applyUrl) || 'https://www.ncs.gov.in/',
      }));
    return cachedDemoJobs;
  } catch (err) {
    console.warn('[liveJobs] Could not load local demo_all_india_jobs.json:', err instanceof Error ? err.message : err);
    return [];
  }
}

interface CacheEntry {
  items: LiveJobItem[];
  sources: LiveSourceStatus[];
  demoMode: boolean;
  demoCount: number;
  lastUpdated: string;
  fetchedAtMs: number;
}

const feedCache = new Map<string, CacheEntry>();

function sanitizeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function stripHtml(raw: unknown, maxLen = 280): string {
  if (typeof raw !== 'string') return '';
  const plain = raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen - 1).trimEnd()}…` : plain;
}

function detectSkills(text: string, tags: string[] = []): string[] {
  const found = new Set<string>();
  for (const tag of tags) {
    const clean = String(tag || '').trim();
    if (clean.length >= 2 && clean.length <= 28) {
      found.add(clean);
    }
    if (found.size >= 6) break;
  }
  const lower = text.toLowerCase();
  for (const skill of KNOWN_SKILLS) {
    if (found.size >= 8) break;
    const skLower = skill.toLowerCase();
    if (skLower.length <= 2) {
      const re = new RegExp(`\\b${skLower.replace(/[+#.]/g, '\\$&')}\\b`, 'i');
      if (re.test(text)) found.add(skill);
    } else if (lower.includes(skLower)) {
      found.add(skill);
    }
  }
  return Array.from(found).slice(0, 8);
}

function classifyType(title: string, empType: string, tags: string[] = []): 'job' | 'internship' {
  const blob = `${title} ${empType} ${tags.join(' ')}`.toLowerCase();
  if (/\b(intern|internship|trainee|apprentice|co-op|summer analyst)\b/.test(blob)) {
    return 'internship';
  }
  return 'job';
}

function classifyWorkMode(location: string, title: string, isRemoteFlag?: boolean): 'Remote' | 'Hybrid' | 'On-site' {
  const blob = `${location} ${title}`.toLowerCase();
  if (blob.includes('hybrid')) return 'Hybrid';
  if (isRemoteFlag || /\b(remote|work from home|wfh|anywhere|worldwide)\b/.test(blob)) return 'Remote';
  return 'On-site';
}

function classifySector(company: string, title: string, category: string): 'Private' | 'Government' {
  const blob = `${company} ${title} ${category}`.toLowerCase();
  if (/\b(ministry|government|govt|psu|isro|drdo|nic|rrb|ssc|upsc|public sector|municipal)\b/.test(blob)) {
    return 'Government';
  }
  return 'Private';
}

function classifyExperience(title: string, summary: string, type: 'job' | 'internship'): string {
  if (type === 'internship') return 'Fresher / Entry';
  const blob = `${title} ${summary}`.toLowerCase();
  if (/\b(fresher|entry[\s-]?level|graduate|junior|jr\.?|0[\s-]?[12]\s*years?)\b/.test(blob)) {
    return 'Fresher / Entry';
  }
  if (/\b(staff|principal|lead|architect|director|vp|head of|senior|sr\.?|[5-9]\+\s*years?)\b/.test(blob)) {
    return '5+ Years';
  }
  if (/\b([3-5]\+?\s*years?|mid[\s-]?level|intermediate)\b/.test(blob)) {
    return '3-5 Years';
  }
  return '1-3 Years';
}

function normalizeCategory(raw: string, title: string): string {
  const blob = `${raw} ${title}`.toLowerCase();
  if (/\b(ai|ml|machine learning|data scien|llm|nlp|deep learning)\b/.test(blob)) return 'AI / ML & Data';
  if (/\b(data analyst|analytics|bi |sql|tableau|power bi)\b/.test(blob)) return 'Data & Analytics';
  if (/\b(frontend|front-end|react|vue|angular|ui developer)\b/.test(blob)) return 'Frontend Engineering';
  if (/\b(backend|back-end|node|django|fastapi|spring|golang)\b/.test(blob)) return 'Backend Engineering';
  if (/\b(full[\s-]?stack|web dev)\b/.test(blob)) return 'Full Stack';
  if (/\b(devops|cloud|sre|kubernetes|aws|infrastructure|security|cyber)\b/.test(blob)) return 'Cloud & Security';
  if (/\b(product|design|ux|ui\/ux|figma)\b/.test(blob)) return 'Product & Design';
  if (/\b(software|engineer|developer|mobile|android|ios|qa|test)\b/.test(blob)) return 'Software Engineering';
  return raw?.trim() ? raw.trim().slice(0, 32) : 'General';
}

function normalizeIsoDate(raw: unknown): string | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const ms = raw > 1e12 ? raw : raw * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof raw === 'string' && raw.trim()) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

function isExpired(deadlineIso: string | null): boolean {
  if (!deadlineIso) return false;
  const d = new Date(deadlineIso);
  if (Number.isNaN(d.getTime())) return false;
  return d.getTime() < Date.now();
}

async function fetchJsonWithTimeout<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': 'CareerOrbitAI/1.0 (+https://careerorbit.app)',
        Accept: 'application/json',
        ...(init?.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRemotive(): Promise<{ items: LiveJobItem[]; status: LiveSourceStatus }> {
  try {
    const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
      'https://remotive.com/api/remote-jobs?limit=60'
    );
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    const items: LiveJobItem[] = [];

    for (const j of jobs) {
      const applyUrl = sanitizeExternalUrl(j.url);
      const title = String(j.title || '').trim();
      const company = String(j.company_name || '').trim();
      if (!applyUrl || !title || !company) continue;

      const rawLoc = String(j.candidate_required_location || 'Worldwide').trim();
      const lowerLoc = rawLoc.toLowerCase();
      // Keep jobs open to India, Worldwide, APAC, Asia, or Anywhere (skip US/EU-only restricted listings)
      const openToIndia =
        !rawLoc ||
        /\b(india|worldwide|anywhere|global|apac|asia|remote|emea|international)\b/.test(lowerLoc);
      if (!openToIndia) continue;

      const tags = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const empType = String(j.job_type || 'Full-time').replace(/_/g, ' ');
      const summary = stripHtml(j.description, 260);
      const type = classifyType(title, empType, tags);
      const location = lowerLoc.includes('india') ? rawLoc : `Remote (${rawLoc || 'Worldwide'})`;
      const state = lowerLoc.includes('india') ? extractStateFromLocation(rawLoc) : GLOBAL_REMOTE_LABEL;
      const salaryRaw = typeof j.salary === 'string' && j.salary.trim() ? j.salary.trim() : null;

      items.push({
        id: `live-remotive-${String(j.id || items.length)}`,
        source: 'Remotive',
        sourceType: 'live-api',
        title,
        company,
        location,
        state,
        workMode: 'Remote',
        type,
        sector: classifySector(company, title, String(j.category || '')),
        employmentType: empType,
        category: normalizeCategory(String(j.category || ''), title),
        experienceLevel: classifyExperience(title, summary, type),
        salary: salaryRaw,
        postedAt: normalizeIsoDate(j.publication_date),
        deadline: null,
        applyUrl,
        summary: summary || `${title} role at ${company} open to remote applicants.`,
        skills: detectSkills(`${title} ${summary}`, tags),
      });
    }

    return {
      items,
      status: {
        source: 'Remotive',
        status: 'ok',
        count: items.length,
        message: `${items.length} India-eligible remote listings fetched live.`,
      },
    };
  } catch (err) {
    return {
      items: [],
      status: {
        source: 'Remotive',
        status: 'unavailable',
        count: 0,
        message: `Remotive feed unavailable (${err instanceof Error ? err.message : 'network error'}).`,
      },
    };
  }
}

async function fetchJobicy(): Promise<{ items: LiveJobItem[]; status: LiveSourceStatus }> {
  try {
    const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
      'https://jobicy.com/api/v2/remote-jobs?count=50&geo=apac'
    );
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    const items: LiveJobItem[] = [];

    for (const j of jobs) {
      const applyUrl = sanitizeExternalUrl(j.url);
      const title = stripHtml(j.jobTitle, 140);
      const company = stripHtml(j.companyName, 100);
      if (!applyUrl || !title || !company) continue;

      const geo = String(j.jobGeo || 'APAC / Remote').trim();
      const jobTypes = Array.isArray(j.jobType) ? j.jobType.map(String) : [];
      const industries = Array.isArray(j.jobIndustry) ? j.jobIndustry.map(String) : [];
      const empType = jobTypes.join(', ') || 'Full-time';
      const summary = stripHtml(j.jobExcerpt || j.jobDescription, 260);
      const type = classifyType(title, empType, industries);
      const state = geo.toLowerCase().includes('india')
        ? extractStateFromLocation(geo)
        : GLOBAL_REMOTE_LABEL;

      let salary: string | null = null;
      const minSal = Number(j.annualSalaryMin || 0);
      const maxSal = Number(j.annualSalaryMax || 0);
      const curr = String(j.salaryCurrency || 'USD').trim();
      if (minSal > 0 && maxSal > 0) {
        salary = `${curr} ${minSal.toLocaleString('en-US')} – ${maxSal.toLocaleString('en-US')} / yr`;
      } else if (maxSal > 0) {
        salary = `Up to ${curr} ${maxSal.toLocaleString('en-US')} / yr`;
      }

      items.push({
        id: `live-jobicy-${String(j.id || items.length)}`,
        source: 'Jobicy',
        sourceType: 'live-api',
        title,
        company,
        location: geo.toLowerCase().includes('remote') ? geo : `Remote (${geo})`,
        state,
        workMode: 'Remote',
        type,
        sector: classifySector(company, title, industries.join(' ')),
        employmentType: empType,
        category: normalizeCategory(industries[0] || '', title),
        experienceLevel: classifyExperience(title, summary, type),
        salary,
        postedAt: normalizeIsoDate(j.pubDate),
        deadline: null,
        applyUrl,
        summary: summary || `${title} remote opportunity at ${company}.`,
        skills: detectSkills(`${title} ${summary}`, industries),
      });
    }

    return {
      items,
      status: {
        source: 'Jobicy',
        status: 'ok',
        count: items.length,
        message: `${items.length} APAC / India remote listings fetched live.`,
      },
    };
  } catch (err) {
    return {
      items: [],
      status: {
        source: 'Jobicy',
        status: 'unavailable',
        count: 0,
        message: `Jobicy feed unavailable (${err instanceof Error ? err.message : 'network error'}).`,
      },
    };
  }
}

async function fetchArbeitnow(): Promise<{ items: LiveJobItem[]; status: LiveSourceStatus }> {
  try {
    const data = await fetchJsonWithTimeout<{ data?: Array<Record<string, unknown>> }>(
      'https://www.arbeitnow.com/api/job-board-api?page=1'
    );
    const jobs = Array.isArray(data.data) ? data.data : [];
    const items: LiveJobItem[] = [];

    for (const j of jobs) {
      const isRemote = Boolean(j.remote);
      const rawLoc = String(j.location || '').trim();
      const lowerLoc = rawLoc.toLowerCase();
      // Keep only remote or India-located postings
      if (!isRemote && !lowerLoc.includes('india')) continue;

      const applyUrl = sanitizeExternalUrl(j.url);
      const title = String(j.title || '').trim();
      const company = String(j.company_name || '').trim();
      if (!applyUrl || !title || !company) continue;

      const tags = Array.isArray(j.tags) ? j.tags.map(String) : [];
      const jobTypes = Array.isArray(j.job_types) ? j.job_types.map(String) : [];
      const empType = jobTypes.join(', ') || 'Full-time';
      const summary = stripHtml(j.description, 260);
      const type = classifyType(title, empType, tags);
      const state = lowerLoc.includes('india')
        ? extractStateFromLocation(rawLoc)
        : GLOBAL_REMOTE_LABEL;

      items.push({
        id: `live-arbeitnow-${String(j.slug || items.length)}`,
        source: 'Arbeitnow',
        sourceType: 'live-api',
        title,
        company,
        location: isRemote ? `Remote (${rawLoc || 'Global'})` : rawLoc,
        state,
        workMode: classifyWorkMode(rawLoc, title, isRemote),
        type,
        sector: classifySector(company, title, tags.join(' ')),
        employmentType: empType,
        category: normalizeCategory(tags[0] || '', title),
        experienceLevel: classifyExperience(title, summary, type),
        salary: null,
        postedAt: normalizeIsoDate(j.created_at),
        deadline: null,
        applyUrl,
        summary: summary || `${title} at ${company}.`,
        skills: detectSkills(`${title} ${summary}`, tags),
      });

      if (items.length >= 40) break;
    }

    return {
      items,
      status: {
        source: 'Arbeitnow',
        status: 'ok',
        count: items.length,
        message: `${items.length} remote/international listings fetched live.`,
      },
    };
  } catch (err) {
    return {
      items: [],
      status: {
        source: 'Arbeitnow',
        status: 'unavailable',
        count: 0,
        message: `Arbeitnow feed unavailable (${err instanceof Error ? err.message : 'network error'}).`,
      },
    };
  }
}

async function fetchAdzunaIndia(
  query: string,
  where: string
): Promise<{ items: LiveJobItem[]; status: LiveSourceStatus }> {
  const appId = (process.env.ADZUNA_APP_ID || '').trim();
  const appKey = (process.env.ADZUNA_APP_KEY || '').trim();
  if (!appId || !appKey) {
    return {
      items: [],
      status: {
        source: 'Adzuna India',
        status: 'unconfigured',
        count: 0,
        message: 'Add ADZUNA_APP_ID and ADZUNA_APP_KEY in .env to enable All-India state & city live listings.',
      },
    };
  }

  try {
    const params = new URLSearchParams({
      app_id: appId,
      app_key: appKey,
      results_per_page: '30',
      'content-type': 'application/json',
    });
    if (query) params.set('what', query.slice(0, 120));
    if (where && where !== 'All' && where !== REMOTE_STATE_LABEL && where !== GLOBAL_REMOTE_LABEL) {
      params.set('where', where.slice(0, 80));
    }
    const url = `https://api.adzuna.com/v1/api/jobs/in/search/1?${params.toString()}`;
    const data = await fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(url);
    const results = Array.isArray(data.results) ? data.results : [];
    const items: LiveJobItem[] = [];

    for (const j of results) {
      const applyUrl = sanitizeExternalUrl(j.redirect_url);
      const title = stripHtml(j.title, 140);
      const compObj = j.company as Record<string, unknown> | undefined;
      const locObj = j.location as Record<string, unknown> | undefined;
      const catObj = j.category as Record<string, unknown> | undefined;
      const company = stripHtml(compObj?.display_name || 'Hiring Company', 100);
      if (!applyUrl || !title) continue;

      const location = String(locObj?.display_name || 'India').trim();
      const summary = stripHtml(j.description, 260);
      const empType = String(j.contract_time || j.contract_type || 'Full-time').replace(/_/g, ' ');
      const type = classifyType(title, empType);
      const minSal = Number(j.salary_min || 0);
      const maxSal = Number(j.salary_max || 0);
      let salary: string | null = null;
      if (minSal > 0 && maxSal > 0) {
        salary = `₹${Math.round(minSal).toLocaleString('en-IN')} – ₹${Math.round(maxSal).toLocaleString('en-IN')} / yr`;
      } else if (maxSal > 0) {
        salary = `Up to ₹${Math.round(maxSal).toLocaleString('en-IN')} / yr`;
      }

      items.push({
        id: `live-adzuna-${String(j.id || items.length)}`,
        source: 'Adzuna India',
        sourceType: 'live-api',
        title,
        company,
        location,
        state: extractStateFromLocation(location),
        workMode: classifyWorkMode(location, title),
        type,
        sector: classifySector(company, title, String(catObj?.label || '')),
        employmentType: empType,
        category: normalizeCategory(String(catObj?.label || ''), title),
        experienceLevel: classifyExperience(title, summary, type),
        salary,
        postedAt: normalizeIsoDate(j.created),
        deadline: null,
        applyUrl,
        summary,
        skills: detectSkills(`${title} ${summary}`),
      });
    }

    return {
      items,
      status: {
        source: 'Adzuna India',
        status: 'ok',
        count: items.length,
        message: `${items.length} live India jobs fetched.`,
      },
    };
  } catch (err) {
    return {
      items: [],
      status: {
        source: 'Adzuna India',
        status: 'unavailable',
        count: 0,
        message: `Adzuna India unavailable (${err instanceof Error ? err.message : 'network error'}).`,
      },
    };
  }
}

async function fetchJoobleIndia(
  query: string,
  where: string
): Promise<{ items: LiveJobItem[]; status: LiveSourceStatus }> {
  const apiKey = (process.env.JOOBLE_API_KEY || '').trim();
  if (!apiKey) {
    return {
      items: [],
      status: {
        source: 'Jooble India',
        status: 'unconfigured',
        count: 0,
        message: 'Add JOOBLE_API_KEY in .env to enable All-India private, fresher & internship live listings.',
      },
    };
  }

  try {
    const locationParam =
      where && where !== 'All' && where !== REMOTE_STATE_LABEL && where !== GLOBAL_REMOTE_LABEL
        ? `${where}, India`
        : 'India';
    const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
      `https://jooble.org/api/${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keywords: query ? query.slice(0, 120) : 'software developer internship fresher',
          location: locationParam,
          page: 1,
        }),
      }
    );
    const jobs = Array.isArray(data.jobs) ? data.jobs : [];
    const items: LiveJobItem[] = [];

    for (const j of jobs.slice(0, 30)) {
      const applyUrl = sanitizeExternalUrl(j.link);
      const title = stripHtml(j.title, 140);
      const company = stripHtml(j.company || 'Hiring Organization', 100);
      if (!applyUrl || !title) continue;

      const location = String(j.location || locationParam).trim();
      const summary = stripHtml(j.snippet, 260);
      const empType = String(j.type || 'Full-time').trim();
      const type = classifyType(title, empType);
      const salary = typeof j.salary === 'string' && j.salary.trim() ? j.salary.trim() : null;

      items.push({
        id: `live-jooble-${String(j.id || items.length)}`,
        source: 'Jooble India',
        sourceType: 'live-api',
        title,
        company,
        location,
        state: extractStateFromLocation(location),
        workMode: classifyWorkMode(location, title),
        type,
        sector: classifySector(company, title, ''),
        employmentType: empType,
        category: normalizeCategory('', title),
        experienceLevel: classifyExperience(title, summary, type),
        salary,
        postedAt: normalizeIsoDate(j.updated),
        deadline: null,
        applyUrl,
        summary,
        skills: detectSkills(`${title} ${summary}`),
      });
    }

    return {
      items,
      status: {
        source: 'Jooble India',
        status: 'ok',
        count: items.length,
        message: `${items.length} live India jobs fetched.`,
      },
    };
  } catch (err) {
    return {
      items: [],
      status: {
        source: 'Jooble India',
        status: 'unavailable',
        count: 0,
        message: `Jooble India unavailable (${err instanceof Error ? err.message : 'network error'}).`,
      },
    };
  }
}

function deduplicateLiveJobs(items: LiveJobItem[]): LiveJobItem[] {
  const seen = new Set<string>();
  const unique: LiveJobItem[] = [];
  for (const item of items) {
    if (isExpired(item.deadline)) continue;
    const key = `${item.title.toLowerCase().replace(/[^a-z0-9]/g, '')}|${item.company
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')}|${item.state.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique.sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || ''));
}

export function getLiveJobsConfigSummary() {
  return {
    publicFeeds: ['Remotive', 'Jobicy', 'Arbeitnow'],
    adzunaIndiaConfigured: Boolean(process.env.ADZUNA_APP_ID?.trim() && process.env.ADZUNA_APP_KEY?.trim()),
    joobleIndiaConfigured: Boolean(process.env.JOOBLE_API_KEY?.trim()),
    statesCovered: ALL_INDIA_REGIONS.length,
  };
}

export function createLiveJobsRouter(): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const state = String(req.query.state || 'All').trim().slice(0, 80);
    const workMode = String(req.query.workMode || 'All').trim().slice(0, 24);
    const type = String(req.query.type || 'all').trim().toLowerCase();
    const sector = String(req.query.sector || 'All').trim();
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    // Cache key scopes dynamic Adzuna/Jooble calls if configured; public feeds share the base bucket
    const hasGeoKeys = Boolean(
      (process.env.ADZUNA_APP_ID?.trim() && process.env.ADZUNA_APP_KEY?.trim()) ||
        process.env.JOOBLE_API_KEY?.trim()
    );
    const cacheKey = hasGeoKeys ? `${q.toLowerCase()}|${state.toLowerCase()}` : 'default';
    const existing = feedCache.get(cacheKey);
    const now = Date.now();

    let entry: CacheEntry;
    const canReuse =
      existing &&
      ((!forceRefresh && now - existing.fetchedAtMs < CACHE_TTL_MS) ||
        (forceRefresh && now - existing.fetchedAtMs < REFRESH_COOLDOWN_MS));

    if (canReuse && existing) {
      entry = existing;
    } else {
      const results = await Promise.all([
        fetchRemotive(),
        fetchJobicy(),
        fetchArbeitnow(),
        fetchAdzunaIndia(q, state),
        fetchJoobleIndia(q, state),
      ]);

      const liveFetched = results.flatMap((r) => r.items);
      const activeSources = results
        .map((r) => r.status)
        // Only show configured/active external APIs (never nag about optional paid keys)
        .filter((s) => s.status !== 'unconfigured');

      const shouldIncludeDemo = !hasGeoKeys || liveFetched.length === 0;
      const demoJobs = shouldIncludeDemo ? loadLocalDemoJobs() : [];

      if (shouldIncludeDemo && demoJobs.length > 0) {
        activeSources.push({
          source: 'All-India Demo JSON',
          status: 'demo',
          count: demoJobs.length,
          message: 'Local sample dataset covering all 28 Indian States, 8 Union Territories & Remote India (no API key required).',
        });
      }

      const combined = deduplicateLiveJobs([...demoJobs, ...liveFetched]);
      entry = {
        items: combined,
        sources: activeSources,
        demoMode: shouldIncludeDemo && demoJobs.length > 0,
        demoCount: demoJobs.length,
        lastUpdated: new Date().toISOString(),
        fetchedAtMs: now,
      };
      // Bound cache size
      if (feedCache.size > 25) {
        const oldestKey = feedCache.keys().next().value;
        if (oldestKey) feedCache.delete(oldestKey);
      }
      feedCache.set(cacheKey, entry);
    }

    const filtered = entry.items.filter((item) => {
      if (type === 'job' && item.type !== 'job') return false;
      if (type === 'internship' && item.type !== 'internship') return false;
      if (workMode !== 'All' && item.workMode !== workMode) return false;
      if (sector !== 'All' && item.sector !== sector) return false;

      if (state !== 'All') {
        if (state === REMOTE_STATE_LABEL || state === GLOBAL_REMOTE_LABEL) {
          if (item.workMode !== 'Remote') return false;
        } else {
          const matchesExactState = item.state.toLowerCase() === state.toLowerCase();
          const includeRemote = req.query.includeRemote === '1' || req.query.includeRemote === 'true';
          if (!matchesExactState && !(includeRemote && item.workMode === 'Remote')) {
            return false;
          }
        }
      }

      if (q) {
        const ql = q.toLowerCase();
        const hit =
          item.title.toLowerCase().includes(ql) ||
          item.company.toLowerCase().includes(ql) ||
          item.location.toLowerCase().includes(ql) ||
          item.state.toLowerCase().includes(ql) ||
          item.category.toLowerCase().includes(ql) ||
          item.summary.toLowerCase().includes(ql) ||
          item.skills.some((s) => s.toLowerCase().includes(ql));
        if (!hit) return false;
      }

      return true;
    });

    res.json({
      items: filtered.slice(0, 80),
      total: filtered.length,
      totalCached: entry.items.length,
      cached: Boolean(canReuse),
      demoMode: entry.demoMode,
      demoCount: entry.demoCount,
      lastUpdated: entry.lastUpdated,
      sources: entry.sources,
      officialPortals: OFFICIAL_INDIA_PORTALS,
    });
  });

  return router;
}

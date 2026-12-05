import { normalizeSkill, computeRecommendationsForProfile } from './recommendationEngine.ts';
import type {
  CandidateProfile,
  CategoryReadiness,
  CompensationBucket,
  CompensationInsightsResponse,
  DuplicateOpportunityPair,
  JobAlertRule,
  MissingSkillPriority,
  MockInterviewAnswerEval,
  MockInterviewDifficulty,
  MockInterviewQuestion,
  MockInterviewType,
  Opportunity,
  ResumeIntelligenceReport,
  ResumeSectionCheck,
  RoadmapStage,
  SkillGapReport,
} from '../src/types/index.ts';

const KNOWN_SKILLS_CATALOG = [
  'React', 'Next.js', 'TypeScript', 'JavaScript', 'Node.js', 'Express', 'Python', 'Java', 'Go',
  'Kotlin', 'C++', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Kafka', 'GraphQL',
  'REST APIs', 'Tailwind CSS', 'HTML/CSS', 'CSS', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure',
  'Linux', 'Terraform', 'Git', 'GitHub Actions', 'CI/CD', 'Machine Learning', 'PyTorch',
  'TensorFlow', 'NLP', 'TF-IDF', 'FastAPI', 'Pandas', 'Scikit-learn', 'Tableau', 'Excel',
  'BigQuery', 'Airflow', 'Statistical Modeling', 'A/B Testing', 'Data Structures', 'System Design',
  'Microservices', 'Web Performance', 'Design Systems', 'Figma', 'User Research', 'Wireframing',
  'Prototyping', 'Accessibility', 'Android SDK', 'Jetpack Compose', 'MVVM', 'Coroutines',
  'Application Security', 'Network Security', 'OWASP', 'Cloud Security', 'Penetration Testing',
  'Prometheus', 'gRPC', 'WebSockets', 'Jest', 'Unit Testing', 'Information Retrieval', 'Vector Databases',
];

const ACTION_VERBS = [
  'built', 'developed', 'architected', 'designed', 'engineered', 'implemented', 'optimized',
  'reduced', 'increased', 'launched', 'shipped', 'led', 'automated', 'scaled', 'delivered',
  'created', 'improved', 'migrated', 'integrated', 'deployed', 'analyzed', 'streamlined',
  'refactored', 'trained', 'evaluated', 'mentored', 'resolved', 'accelerated',
];

const STAR_MARKERS = {
  situation: ['when', 'during', 'at', 'project', 'team', 'company', 'internship', 'context', 'while'],
  task: ['goal', 'needed', 'responsible', 'challenge', 'problem', 'requirement', 'task', 'objective'],
  action: ['built', 'implemented', 'designed', 'refactored', 'created', 'analyzed', 'debugged', 'decided', 'used', 'led'],
  result: ['reduced', 'improved', 'increased', 'saved', 'result', 'achieved', 'outcome', 'latency', 'faster', '%', 'learned'],
};

function tokenizeSimple(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

export function extractSkillsFromText(text: string, extraCatalog: string[] = []): string[] {
  const lower = text.toLowerCase();
  const catalog = Array.from(new Set([...KNOWN_SKILLS_CATALOG, ...extraCatalog]));
  const found: string[] = [];
  const seen = new Set<string>();

  for (const sk of catalog) {
    const norm = normalizeSkill(sk);
    if (seen.has(norm)) continue;
    const escaped = sk.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower) || (norm.length >= 4 && lower.includes(norm))) {
      found.push(sk);
      seen.add(norm);
    }
  }
  return found;
}

export function analyzeResumeAts(params: {
  resumeText: string;
  filename?: string;
  targetRole?: string;
  opportunity?: Opportunity | null;
  customJobDescription?: string;
  profile?: CandidateProfile | null;
  allOpportunities?: Opportunity[];
}): ResumeIntelligenceReport {
  const text = params.resumeText.trim();
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const catalogExtra = (params.allOpportunities || []).flatMap((o) => [
    ...o.requiredSkills,
    ...(o.niceToHaveSkills || []),
  ]);
  const detectedSkills = extractSkillsFromText(text, catalogExtra);
  const detectedNorm = new Set(detectedSkills.map(normalizeSkill));

  // Section detection
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
  const hasPhone = /(\+?\d[\d\s\-()]{8,}\d)/.test(text);
  const hasLinks = /(github\.com|linkedin\.com|https?:\/\/)/i.test(text);
  const contactScore = (hasEmail ? 40 : 0) + (hasPhone ? 30 : 0) + (hasLinks ? 30 : 0);

  const hasSummary = /(summary|objective|profile|about|aspiring|undergraduate|engineer\s*\|)/i.test(text);
  const hasEducation = /(education|b\.tech|b\.e\.|b\.sc|m\.tech|university|institute|college|cgpa|gpa|degree)/i.test(text);
  const hasSkillsSec = /(skills|technologies|tech stack|tools|languages|frameworks)/i.test(text) || detectedSkills.length >= 4;
  const hasExperience = /(experience|intern|employment|work history|engineer at|developer at|labs)/i.test(text);
  const hasProjects = /(project|built|telemetry|matcher|repository|github|application|platform)/i.test(text);
  const hasCerts = /(certification|certified|award|achievement|hackathon|specialization)/i.test(text);

  const sections: ResumeSectionCheck[] = [
    {
      section: 'Contact & Links',
      status: contactScore >= 70 ? 'present' : contactScore >= 30 ? 'weak' : 'missing',
      score: contactScore,
      details:
        contactScore >= 70
          ? 'Email, phone/links found for recruiter reachability.'
          : 'Include email, phone number, and GitHub/LinkedIn URLs.',
    },
    {
      section: 'Professional Summary',
      status: hasSummary ? 'present' : 'missing',
      score: hasSummary ? 100 : 25,
      details: hasSummary
        ? 'Clear positioning headline or summary detected.'
        : 'Add a 2-line target role summary with core strengths.',
    },
    {
      section: 'Technical Skills',
      status: detectedSkills.length >= 5 && hasSkillsSec ? 'present' : detectedSkills.length >= 2 ? 'weak' : 'missing',
      score: Math.min(100, (hasSkillsSec ? 35 : 0) + detectedSkills.length * 10),
      details: `${detectedSkills.length} recognized technical skills parsed.`,
    },
    {
      section: 'Experience / Internships',
      status: hasExperience ? 'present' : 'missing',
      score: hasExperience ? 100 : 30,
      details: hasExperience
        ? 'Work or internship experience section detected.'
        : 'Add internships, open-source contributions, or freelance roles.',
    },
    {
      section: 'Projects & Portfolio',
      status: hasProjects ? 'present' : 'missing',
      score: hasProjects ? 100 : 30,
      details: hasProjects
        ? 'Technical project evidence identified.'
        : 'Add 2-3 projects with tech stack and measurable impact.',
    },
    {
      section: 'Education',
      status: hasEducation ? 'present' : 'missing',
      score: hasEducation ? 100 : 20,
      details: hasEducation
        ? 'Degree / academic credentials identified.'
        : 'Include institution, degree, graduation year, and CGPA/score.',
    },
    {
      section: 'Certifications / Achievements',
      status: hasCerts ? 'present' : 'weak',
      score: hasCerts ? 100 : 50,
      details: hasCerts
        ? 'Certifications or honors detected.'
        : 'Optional: adding relevant certifications boosts ATS trust.',
    },
  ];

  const structureScore = Math.round(
    sections.reduce((acc, s) => acc + s.score, 0) / sections.length
  );

  // Target keywords from selected opportunity, custom JD, or targetRole-matching opportunities
  let targetKeywords: string[] = [];
  let jdTextForSim = '';

  if (params.opportunity) {
    targetKeywords = [
      ...params.opportunity.requiredSkills,
      ...(params.opportunity.niceToHaveSkills || []),
    ];
    jdTextForSim = `${params.opportunity.title} ${params.opportunity.description} ${params.opportunity.requiredSkills.join(' ')} ${params.opportunity.keyResponsibilities.join(' ')}`;
  } else if (params.customJobDescription && params.customJobDescription.trim().length > 20) {
    jdTextForSim = params.customJobDescription.trim();
    targetKeywords = extractSkillsFromText(jdTextForSim, catalogExtra);
    if (targetKeywords.length < 4) {
      const freq = new Map<string, number>();
      for (const tok of tokenizeSimple(jdTextForSim)) {
        if (tok.length >= 4) freq.set(tok, (freq.get(tok) || 0) + 1);
      }
      const extra = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([k]) => k);
      targetKeywords = Array.from(new Set([...targetKeywords, ...extra]));
    }
  } else {
    const roleLower = (params.targetRole || 'Software Engineer').toLowerCase();
    const relevant = (params.allOpportunities || []).filter((o) => {
      const hay = `${o.title} ${o.category}`.toLowerCase();
      return roleLower.split(/\s+/).some((w) => w.length >= 3 && hay.includes(w));
    });
    const pool = relevant.length > 0 ? relevant : (params.allOpportunities || []);
    const counts = new Map<string, number>();
    for (const o of pool) {
      for (const sk of o.requiredSkills) {
        counts.set(sk, (counts.get(sk) || 0) + 1);
      }
    }
    targetKeywords = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([sk]) => sk);
    jdTextForSim = pool.map((o) => `${o.title} ${o.requiredSkills.join(' ')}`).join(' ');
  }

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of Array.from(new Set(targetKeywords))) {
    const norm = normalizeSkill(kw);
    if (detectedNorm.has(norm) || lower.includes(kw.toLowerCase()) || lower.includes(norm)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const keywordMatchScore =
    targetKeywords.length > 0
      ? Math.round((matchedKeywords.length / targetKeywords.length) * 100)
      : Math.min(100, detectedSkills.length * 12);

  // Quantified impact & action verbs
  const actionVerbsFound = ACTION_VERBS.filter((v) =>
    new RegExp(`\\b${v}\\b`, 'i').test(lower)
  );
  const metricMatches = text.match(/\b\d+(\.\d+)?\s?(%|x|ms|s|k|m|b|lpa|\+|users|requests|rps|events|cgpa)\b/gi) || [];
  const quantifiedMetricsCount = metricMatches.length;
  const quantifiedImpactScore = Math.min(
    100,
    Math.round(Math.min(5, actionVerbsFound.length) * 10 + Math.min(5, quantifiedMetricsCount) * 10)
  );

  // Readability & length
  let readabilityScore = 50;
  if (wordCount >= 180 && wordCount <= 900) readabilityScore = 92;
  else if (wordCount >= 90 && wordCount < 180) readabilityScore = 72;
  else if (wordCount > 900 && wordCount <= 1400) readabilityScore = 76;
  else if (wordCount >= 40) readabilityScore = 55;
  else readabilityScore = 30;

  // Token overlap similarity against JD
  let jdSimilarityScore: number | undefined;
  if (jdTextForSim) {
    const resSet = new Set(tokenizeSimple(text));
    const jdSet = new Set(tokenizeSimple(jdTextForSim));
    let inter = 0;
    for (const t of jdSet) if (resSet.has(t)) inter++;
    const raw = jdSet.size > 0 ? inter / Math.sqrt(resSet.size * jdSet.size) : 0;
    jdSimilarityScore = Math.max(15, Math.min(98, Math.round(Math.min(1, raw / 0.45) * 100)));
  }

  const atsScore = Math.max(
    15,
    Math.min(
      99,
      Math.round(
        structureScore * 0.25 +
          keywordMatchScore * 0.35 +
          quantifiedImpactScore * 0.2 +
          readabilityScore * 0.2
      )
    )
  );

  const suggestions: string[] = [];
  if (missingKeywords.length > 0) {
    suggestions.push(
      `Add evidence of high-value missing keywords: ${missingKeywords.slice(0, 5).join(', ')} (only where you have genuine hands-on experience).`
    );
  }
  if (quantifiedMetricsCount < 3) {
    suggestions.push(
      'Quantify more achievements with concrete metrics (e.g., latency reduction %, throughput handled, users served, test coverage %).'
    );
  }
  if (actionVerbsFound.length < 4) {
    suggestions.push(
      'Lead experience and project bullets with strong action verbs such as Architected, Engineered, Optimized, Automated, or Scaled.'
    );
  }
  for (const sec of sections) {
    if (sec.status === 'missing') {
      suggestions.push(`Missing section — ${sec.section}: ${sec.details}`);
    }
  }
  if (wordCount < 150) {
    suggestions.push(
      `Resume text is brief (${wordCount} words). Aim for 250–700 words detailing project architecture, trade-offs, and measurable results.`
    );
  } else if (wordCount > 950) {
    suggestions.push(
      `Resume text is lengthy (${wordCount} words). Tighten older bullets to keep a crisp 1-page ATS-friendly format.`
    );
  }
  if (suggestions.length === 0) {
    suggestions.push('Strong ATS baseline. Tailor your top 3 project bullets directly to the company domain before applying.');
  }

  return {
    filename: params.filename || params.profile?.resumeFilename || 'Pasted_Resume.txt',
    targetRole: params.opportunity?.title || params.targetRole || 'Software Engineer',
    opportunityId: params.opportunity?.id || null,
    atsScore,
    breakdown: {
      structureScore,
      keywordMatchScore,
      quantifiedImpactScore,
      readabilityScore,
    },
    wordCount,
    actionVerbsFound,
    quantifiedMetricsCount,
    detectedSkills,
    matchedKeywords,
    missingKeywords,
    sections,
    suggestions: suggestions.slice(0, 6),
    jdSimilarityScore,
    engine: 'deterministic-ats',
  };
}

// --- 2. AI Mock Interview Structured Engine ---
export function buildRoleMockQuestions(params: {
  roleTitle: string;
  interviewType: MockInterviewType;
  difficulty: MockInterviewDifficulty;
  skills: string[];
  companyName?: string;
}): MockInterviewQuestion[] {
  const role = params.roleTitle || 'Software Engineer';
  const primarySkill = params.skills[0] || 'JavaScript / Python';
  const secondarySkill = params.skills[1] || 'SQL';
  const tertiarySkill = params.skills[2] || 'REST APIs';
  const companyRef = params.companyName ? ` at ${params.companyName}` : '';

  const techQuestions: MockInterviewQuestion[] = [
    {
      id: 'q-tech-1',
      category: 'Technical',
      prompt: `Walk through a challenging production bug or performance bottleneck you solved using ${primarySkill}. How did you diagnose the root cause and verify the fix?`,
      expectedKeywords: [primarySkill.toLowerCase(), 'debug', 'root cause', 'metric', 'latency', 'test', 'fix', 'profile'],
      hint: 'Cover symptoms observed, profiling/logging tools used, root cause, fix implemented, and before/after metrics.',
    },
    {
      id: 'q-tech-2',
      category: 'System Design',
      prompt: `For a ${role} role${companyRef}, how would you design a scalable API endpoint backed by ${secondarySkill} that handles sudden traffic spikes without dropping requests or creating duplicate writes?`,
      expectedKeywords: ['idempotent', 'index', 'cache', 'queue', 'rate limit', 'scale', 'database', 'retry'],
      hint: 'Mention idempotency keys, database indexing, caching/Redis, async queues, pagination, and rate limiting.',
    },
    {
      id: 'q-tech-3',
      category: 'Problem Solving',
      prompt: `How do you structure error handling, security validation, and automated testing when shipping a feature that uses ${tertiarySkill}?`,
      expectedKeywords: ['validation', 'error', 'auth', 'test', 'edge case', 'monitoring', 'log', 'security'],
      hint: 'Discuss input validation, parameterized queries, auth boundaries, unit/integration tests, and graceful error responses.',
    },
    {
      id: 'q-tech-4',
      category: 'Technical',
      prompt: `Explain a key architectural trade-off you recently made in a project (${params.difficulty} level). What alternative did you reject and why?`,
      expectedKeywords: ['trade-off', 'complexity', 'performance', 'maintainability', 'alternative', 'scale', 'cost'],
      hint: 'Compare two concrete options (e.g., SQL vs NoSQL, REST vs GraphQL, SSR vs CSR) and tie to product constraints.',
    },
  ];

  const hrQuestions: MockInterviewQuestion[] = [
    {
      id: 'q-hr-1',
      category: 'Behavioral / HR',
      prompt: `Tell me about yourself and why you are excited about the ${role} opportunity${companyRef}.`,
      expectedKeywords: ['experience', 'project', 'skills', 'impact', 'goal', 'team', 'product'],
      hint: 'Use Present -> Past -> Future: current background, 1-2 quantified highlights, and why this specific role fits.',
    },
    {
      id: 'q-hr-2',
      category: 'Behavioral / HR',
      prompt: 'Describe a time you received critical feedback or disagreed with a teammate on a technical decision. How did you handle it?',
      expectedKeywords: ['feedback', 'listen', 'data', 'compromise', 'team', 'result', 'learned'],
      hint: 'Use STAR: show empathy, objective evidence, collaboration, and what you changed afterward.',
    },
    {
      id: 'q-hr-3',
      category: 'Behavioral / HR',
      prompt: 'Tell me about a time you worked under a tight deadline with ambiguous requirements. How did you prioritize and deliver?',
      expectedKeywords: ['priority', 'scope', 'deadline', 'communicate', 'deliver', 'trade-off', 'stakeholder'],
      hint: 'Explain how you clarified unknowns, negotiated MVP scope, communicated risks early, and hit the milestone.',
    },
    {
      id: 'q-hr-4',
      category: 'Behavioral / HR',
      prompt: 'What is one technical or professional skill you are actively strengthening right now, and how do you practice it?',
      expectedKeywords: ['learning', 'project', 'practice', 'feedback', 'progress', 'goal'],
      hint: 'Pick a real growth area, explain concrete weekly habits/projects, and share recent progress.',
    },
  ];

  if (params.interviewType === 'Technical') {
    return [techQuestions[0], techQuestions[1], techQuestions[2], techQuestions[3], hrQuestions[0]];
  }
  if (params.interviewType === 'HR') {
    return [hrQuestions[0], hrQuestions[1], hrQuestions[2], hrQuestions[3], techQuestions[3]];
  }
  return [hrQuestions[0], techQuestions[0], techQuestions[1], hrQuestions[1], techQuestions[2]];
}

export function evaluateMockAnswerRubric(
  question: MockInterviewQuestion,
  answer: string
): MockInterviewAnswerEval {
  const clean = answer.trim();
  const lower = clean.toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const matchedConcepts = question.expectedKeywords.filter((kw) => lower.includes(kw.toLowerCase()));
  const missingConcepts = question.expectedKeywords
    .filter((kw) => !lower.includes(kw.toLowerCase()))
    .slice(0, 4);

  const keywordCoverage =
    question.expectedKeywords.length > 0
      ? Math.min(100, Math.round((matchedConcepts.length / Math.max(3, question.expectedKeywords.length * 0.65)) * 100))
      : 70;

  let starHits = 0;
  for (const list of Object.values(STAR_MARKERS)) {
    if (list.some((m) => lower.includes(m))) starHits++;
  }
  const hasNumbers = /\d+/.test(clean);
  const structure = Math.min(100, starHits * 22 + (hasNumbers ? 12 : 0));

  let clarity = 35;
  if (wordCount >= 65 && wordCount <= 280) clarity = 92;
  else if (wordCount >= 35 && wordCount < 65) clarity = 75;
  else if (wordCount > 280) clarity = 80;
  else if (wordCount >= 18) clarity = 58;

  const relevance = Math.min(
    100,
    Math.round(keywordCoverage * 0.55 + (wordCount >= 25 ? 35 : 15) + (hasNumbers ? 10 : 0))
  );

  const score = Math.max(
    20,
    Math.min(
      98,
      Math.round(relevance * 0.3 + keywordCoverage * 0.3 + structure * 0.25 + clarity * 0.15)
    )
  );

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (matchedConcepts.length >= 2) {
    strengths.push(`Addressed key concepts directly: ${matchedConcepts.slice(0, 4).join(', ')}.`);
  }
  if (starHits >= 3) {
    strengths.push('Followed a logical Situation → Action → Result narrative flow.');
  }
  if (hasNumbers) {
    strengths.push('Included concrete numbers or measurable impact.');
  }
  if (wordCount >= 55 && wordCount <= 260) {
    strengths.push(`Balanced answer depth (${wordCount} words, ~${Math.max(1, Math.round(wordCount / 130))} min spoken).`);
  }
  if (strengths.length === 0) {
    strengths.push('Clear initial response addressing the core question.');
  }

  if (missingConcepts.length > 0) {
    improvements.push(`Weave in stronger technical/role depth around: ${missingConcepts.slice(0, 3).join(', ')}.`);
  }
  if (!hasNumbers) {
    improvements.push('Add at least one quantified result (e.g., latency %, time saved, team size, or scale).');
  }
  if (wordCount < 45) {
    improvements.push('Expand your response to 75–180 words with a concrete project example.');
  }
  if (starHits < 3) {
    improvements.push('Explicitly state the problem context, your individual action, and the final outcome (STAR method).');
  }

  const feedback =
    score >= 80
      ? `Strong ${question.category} response (${score}/100). Good conceptual coverage and clear delivery.`
      : score >= 60
      ? `Solid foundation (${score}/100). Adding specific metrics and deeper trade-offs will elevate this to an interview-winning answer.`
      : `Brief or high-level answer (${score}/100). Structure your reply with a concrete example, technical specifics, and measurable outcome.`;

  return {
    questionId: question.id,
    answer: clean,
    score,
    rubric: { relevance, keywordCoverage, structure, clarity },
    matchedConcepts,
    missingConcepts,
    strengths,
    improvements,
    feedback,
    evaluatedBy: 'rubric-engine',
    answeredAt: new Date().toISOString(),
  };
}

// --- 3. Career Roadmap Builder ---
const ROADMAP_BLUEPRINTS: Record<
  string,
  {
    beginner: { name: string; desc: string; hours: number; hint: string }[];
    intermediate: { name: string; desc: string; hours: number; hint: string }[];
    advanced: { name: string; desc: string; hours: number; hint: string }[];
    projects: [string, string, string];
  }
> = {
  'Full Stack Engineer': {
    beginner: [
      { name: 'HTML/CSS', desc: 'Semantic layout, Flexbox, Grid, accessibility basics.', hours: 16, hint: 'MDN Web Docs & responsive layout drills' },
      { name: 'JavaScript', desc: 'ES6+, async/await, closures, DOM & fetch APIs.', hours: 28, hint: 'javascript.info + small SPA utilities' },
      { name: 'Git', desc: 'Branching, rebasing, pull requests, and conflict resolution.', hours: 8, hint: 'GitHub Flow & collaborative PR practice' },
      { name: 'SQL', desc: 'SELECT, JOINs, aggregations, indexing fundamentals.', hours: 18, hint: 'PostgreSQL interactive query exercises' },
    ],
    intermediate: [
      { name: 'React', desc: 'Hooks, state architecture, composition, memoization.', hours: 32, hint: 'Official React docs & reusable component library' },
      { name: 'TypeScript', desc: 'Strict types, generics, discriminated unions, API contracts.', hours: 20, hint: 'Type-safe React + Express shared DTOs' },
      { name: 'Node.js', desc: 'Express/REST APIs, middleware, auth & session security.', hours: 28, hint: 'Build authenticated CRUD + validation API' },
      { name: 'PostgreSQL', desc: 'Schema normalization, transactions, query plans (EXPLAIN).', hours: 20, hint: 'Design multi-tenant relational schema' },
      { name: 'Tailwind CSS', desc: 'Design tokens, responsive systems, dark mode architecture.', hours: 12, hint: 'Build accessible dashboard primitives' },
    ],
    advanced: [
      { name: 'Docker', desc: 'Multi-stage Dockerfiles, Compose, reproducible builds.', hours: 16, hint: 'Containerize full-stack app + database' },
      { name: 'Redis', desc: 'Caching strategies, rate limiting, session/job queues.', hours: 16, hint: 'Add cache-aside & rate-limit middleware' },
      { name: 'AWS', desc: 'Compute, managed DBs, S3, IAM least privilege, CI/CD.', hours: 24, hint: 'Deploy zero-downtime app with telemetry' },
      { name: 'System Design', desc: 'Idempotency, horizontal scaling, observability, SLAs.', hours: 30, hint: 'Design payment gateway & notification pipeline' },
    ],
    projects: [
      'Responsive Task & Habit Tracker with SQL persistence',
      'Full-Stack SaaS Portal (React, TypeScript, Node.js, PostgreSQL, Auth)',
      'Dockerized High-Concurrency Event & Webhook Platform with Redis caching',
    ],
  },
  'AI / Machine Learning Engineer': {
    beginner: [
      { name: 'Python', desc: 'Data structures, OOP, typing, virtual environments.', hours: 24, hint: 'Write clean modular Python scripts' },
      { name: 'SQL', desc: 'Feature extraction queries, window functions, CTEs.', hours: 18, hint: 'Analytical SQL on real datasets' },
      { name: 'Pandas', desc: 'Data cleaning, joins, aggregations, vectorized transforms.', hours: 20, hint: 'Exploratory analysis notebook project' },
      { name: 'Git', desc: 'Reproducible versioning for code and experiment configs.', hours: 8, hint: 'Clean repo structure & experiment logs' },
    ],
    intermediate: [
      { name: 'Machine Learning', desc: 'Supervised/unsupervised algorithms, cross-validation, metrics.', hours: 36, hint: 'Scikit-learn end-to-end modeling pipeline' },
      { name: 'Statistical Modeling', desc: 'Hypothesis testing, A/B testing, probability distributions.', hours: 22, hint: 'Design & analyze simulated experiments' },
      { name: 'TF-IDF', desc: 'Text tokenization, sparse vectors, cosine similarity ranking.', hours: 14, hint: 'Build semantic document search engine' },
      { name: 'Data Structures', desc: 'Algorithms, complexity analysis, trees/graphs/heaps.', hours: 30, hint: 'Timed problem solving in Python' },
    ],
    advanced: [
      { name: 'PyTorch', desc: 'Neural architectures, training loops, GPU acceleration.', hours: 36, hint: 'Train & evaluate custom embedding/ranking model' },
      { name: 'FastAPI', desc: 'Low-latency typed model inference APIs & batching.', hours: 16, hint: 'Serve sub-50ms inference endpoint' },
      { name: 'Information Retrieval', desc: 'Two-tower retrieval, reranking, NDCG/MAP evaluation.', hours: 24, hint: 'Hybrid lexical + vector search benchmark' },
      { name: 'Docker', desc: 'Reproducible ML inference containers & CI testing.', hours: 16, hint: 'Package FastAPI + model weights image' },
    ],
    projects: [
      'Exploratory Data & Feature Engineering Pipeline in Python + SQL',
      'Hybrid TF-IDF & Skill-Vector Recommendation Engine with Evaluation Metrics',
      'Production PyTorch Reranker served via Dockerized FastAPI',
    ],
  },
  'Frontend Developer': {
    beginner: [
      { name: 'HTML/CSS', desc: 'Semantic HTML5, Grid/Flexbox, responsive units.', hours: 16, hint: 'Accessible layout templates' },
      { name: 'JavaScript', desc: 'Event loop, promises, modules, browser APIs.', hours: 28, hint: 'Core JS mechanics & DOM patterns' },
      { name: 'Git', desc: 'Version control, PR workflows, code reviews.', hours: 8, hint: 'Clean commit discipline' },
    ],
    intermediate: [
      { name: 'React', desc: 'State management, custom hooks, rendering lifecycle.', hours: 32, hint: 'Build multi-view interactive dashboard' },
      { name: 'TypeScript', desc: 'Typed props, hooks, API responses, utility types.', hours: 20, hint: 'Strict mode migration drill' },
      { name: 'Tailwind CSS', desc: 'Design systems, utility composition, responsive polish.', hours: 14, hint: 'Themeable light/dark component kit' },
      { name: 'REST APIs', desc: 'Data fetching, caching, optimistic UI, error states.', hours: 14, hint: 'Resilient async state flows' },
    ],
    advanced: [
      { name: 'Next.js', desc: 'App Router, SSR/SSG, streaming, route optimization.', hours: 26, hint: 'SEO-ready full-stack web storefront' },
      { name: 'Web Performance', desc: 'Core Web Vitals (LCP, INP, CLS), bundle splitting.', hours: 18, hint: 'Lighthouse & Chrome DevTools profiling' },
      { name: 'Design Systems', desc: 'Reusable accessible primitives, tokens, documentation.', hours: 22, hint: 'Tokenized UI library with keyboard nav' },
      { name: 'Accessibility', desc: 'WCAG AA contrast, ARIA roles, screen-reader testing.', hours: 12, hint: 'Audit & remediate keyboard focus traps' },
    ],
    projects: [
      'Accessible Responsive Portfolio & Component Showcase',
      'Typed React + Tailwind Analytics Workspace with Live API State',
      'Tokenized Design System & High-Lighthouse Next.js Application',
    ],
  },
  'Backend Engineer': {
    beginner: [
      { name: 'Java', desc: 'Core OOP, collections, concurrency basics (or Go/Node.js).', hours: 28, hint: 'Write clean modular backend services' },
      { name: 'SQL', desc: 'Relational modeling, joins, ACID transactions.', hours: 20, hint: 'Complex reporting & schema exercises' },
      { name: 'REST APIs', desc: 'HTTP semantics, status codes, pagination, OpenAPI.', hours: 14, hint: 'Design resource-oriented API spec' },
      { name: 'Git', desc: 'Branching, release tags, bisect debugging.', hours: 8, hint: 'Team workflow hygiene' },
    ],
    intermediate: [
      { name: 'Node.js', desc: 'Async I/O, auth middleware, structured logging.', hours: 26, hint: 'Build RBAC-protected backend service' },
      { name: 'PostgreSQL', desc: 'B-tree/GIN indexes, locks, connection pooling.', hours: 22, hint: 'Optimize slow queries using EXPLAIN ANALYZE' },
      { name: 'Docker', desc: 'Container networking, health checks, minimal images.', hours: 16, hint: 'Multi-service local Compose stack' },
      { name: 'Go', desc: 'Goroutines, channels, high-throughput HTTP servers.', hours: 26, hint: 'Concurrent worker pool service' },
    ],
    advanced: [
      { name: 'Kafka', desc: 'Event-driven pipelines, consumer groups, dead-letter queues.', hours: 24, hint: 'Async order processing simulation' },
      { name: 'Redis', desc: 'Distributed locks, TTL caching, pub/sub.', hours: 16, hint: 'Sliding-window rate limiter' },
      { name: 'AWS', desc: 'ECS/EKS, RDS, CloudWatch, VPC networking.', hours: 24, hint: 'Production deployment blueprint' },
      { name: 'System Design', desc: 'Sharding, replication, CAP trade-offs, fault tolerance.', hours: 32, hint: 'High-RPS feed & payment architecture' },
    ],
    projects: [
      'RESTful Inventory & Auth Service with SQL Migrations',
      'High-Throughput API with PostgreSQL Indexing & Docker Compose',
      'Event-Driven Order Pipeline with Kafka, Redis Rate Limiting & Telemetry',
    ],
  },
  'Data Science & Analytics': {
    beginner: [
      { name: 'SQL', desc: 'Aggregations, CTEs, window functions, cohort analysis.', hours: 24, hint: 'Retention & funnel SQL drills' },
      { name: 'Python', desc: 'Scripting, notebooks, clean data workflows.', hours: 22, hint: 'Automate CSV/API data ingestion' },
      { name: 'Excel', desc: 'Pivot tables, lookup formulas, quick financial modeling.', hours: 12, hint: 'Executive KPI summary workbook' },
    ],
    intermediate: [
      { name: 'Pandas', desc: 'DataFrames, time series, missing-value imputation.', hours: 22, hint: 'Clean & merge multi-table dataset' },
      { name: 'Tableau', desc: 'Interactive dashboards, drill-downs, visual storytelling.', hours: 20, hint: 'Executive revenue & churn dashboard' },
      { name: 'Statistical Modeling', desc: 'Regression, confidence intervals, p-values, bias.', hours: 24, hint: 'Analyze conversion funnel variance' },
    ],
    advanced: [
      { name: 'A/B Testing', desc: 'Sample size calculation, guardrail metrics, novelty effects.', hours: 18, hint: 'End-to-end experiment readout memo' },
      { name: 'Machine Learning', desc: 'Churn prediction, segmentation, feature importance.', hours: 30, hint: 'Interpretable gradient boosting model' },
      { name: 'Airflow', desc: 'Scheduled ETL DAGs, data quality checks, retries.', hours: 18, hint: 'Automated daily metrics pipeline' },
    ],
    projects: [
      'SQL Funnel & Retention Cohort Report',
      'Interactive Tableau Payment Analytics Dashboard',
      'A/B Experimentation & Predictive Churn Model in Python',
    ],
  },
  'Cloud & DevOps Engineer': {
    beginner: [
      { name: 'Linux', desc: 'Shell scripting, processes, permissions, systemd, networking.', hours: 24, hint: 'Linux server administration labs' },
      { name: 'Git', desc: 'GitOps workflows, signed commits, hooks.', hours: 8, hint: 'Release automation basics' },
      { name: 'Python', desc: 'Automation scripting, API clients, log parsers.', hours: 20, hint: 'Write health-check & alert CLI tool' },
    ],
    intermediate: [
      { name: 'Docker', desc: 'Layers, security scanning, multi-arch builds.', hours: 18, hint: 'Harden non-root container images' },
      { name: 'AWS', desc: 'IAM, EC2, S3, RDS, VPC, CloudWatch fundamentals.', hours: 28, hint: 'Deploy tiered web stack on AWS' },
      { name: 'GitHub Actions', desc: 'Automated lint/test/build/deploy CI/CD pipelines.', hours: 14, hint: 'Zero-downtime deployment workflow' },
    ],
    advanced: [
      { name: 'Kubernetes', desc: 'Deployments, ingress, HPA, secrets, rolling updates.', hours: 32, hint: 'Multi-service cluster with probes' },
      { name: 'Terraform', desc: 'Infrastructure-as-Code modules, remote state, drift.', hours: 22, hint: 'Provision VPC + cluster declaratively' },
      { name: 'Prometheus', desc: 'SLIs/SLOs, dashboards, alert routing, incident playbooks.', hours: 18, hint: 'Observe latency, errors & saturation' },
    ],
    projects: [
      'Linux Observability & Backup Automation Toolkit',
      'Dockerized App with Full GitHub Actions CI/CD Pipeline',
      'Terraform-Provisioned Kubernetes Stack with Prometheus Alerting',
    ],
  },
  'Cybersecurity Engineer': {
    beginner: [
      { name: 'Linux', desc: 'Hardening, firewalls, log forensics, networking.', hours: 22, hint: 'Packet inspection & audit logs' },
      { name: 'Python', desc: 'Security automation, report parsing, safe scanners.', hours: 20, hint: 'Automated header/TLS checker' },
      { name: 'Network Security', desc: 'TCP/IP, TLS, DNS, firewalls, zero-trust basics.', hours: 22, hint: 'Analyze network traces safely' },
    ],
    intermediate: [
      { name: 'OWASP', desc: 'OWASP Top 10, XSS, SQLi, SSRF, CSRF, broken auth.', hours: 26, hint: 'Patch vulnerable lab apps' },
      { name: 'Application Security', desc: 'Threat modeling, secure code review, auth/RBAC.', hours: 24, hint: 'STRIDE threat model on sample API' },
      { name: 'SQL', desc: 'Parameterized queries, least-privilege DB accounts.', hours: 14, hint: 'Audit database access boundaries' },
    ],
    advanced: [
      { name: 'Cloud Security', desc: 'IAM least privilege, KMS, container posture, secrets.', hours: 26, hint: 'Cloud security posture audit' },
      { name: 'Penetration Testing', desc: 'Ethical recon, authorized API security verification.', hours: 28, hint: 'Write remediation-focused pentest report' },
      { name: 'Docker', desc: 'Image scanning, rootless containers, SBOMs.', hours: 16, hint: 'Integrate SAST/DAST checks in CI' },
    ],
    projects: [
      'HTTP Security Header & TLS Audit CLI in Python',
      'OWASP Top 10 Threat Model & Hardened API Reference',
      'Automated CI/CD SAST & Container Vulnerability Gate',
    ],
  },
};

export function listAvailableRoadmapTracks(): string[] {
  return Object.keys(ROADMAP_BLUEPRINTS);
}

export function buildCareerRoadmapStages(
  targetRole: string,
  profileSkills: string[],
  completedOverride: Record<string, boolean>,
  opportunities: Opportunity[]
): { stages: RoadmapStage[]; matchingRoleCount: number; readinessScore: number; totalSkills: number; completedSkills: number } {
  const matchedKey =
    Object.keys(ROADMAP_BLUEPRINTS).find(
      (k) => k.toLowerCase() === targetRole.trim().toLowerCase()
    ) ||
    Object.keys(ROADMAP_BLUEPRINTS).find((k) =>
      targetRole
        .toLowerCase()
        .split(/[\s/]+/)
        .some((w) => w.length >= 3 && k.toLowerCase().includes(w))
    ) ||
    'Full Stack Engineer';

  const bp = ROADMAP_BLUEPRINTS[matchedKey];
  const userNorm = new Set(profileSkills.map(normalizeSkill));

  const roleWords = targetRole.toLowerCase().split(/[\s/]+/).filter((w) => w.length >= 3);
  const matchingRoleCount = opportunities.filter((o) => {
    const hay = `${o.title} ${o.category}`.toLowerCase();
    return roleWords.some((w) => hay.includes(w));
  }).length;

  const mapItems = (
    list: { name: string; desc: string; hours: number; hint: string }[],
    stage: 'Beginner' | 'Intermediate' | 'Advanced'
  ) =>
    list.map((item) => {
      const inProfile = userNorm.has(normalizeSkill(item.name));
      const override = completedOverride[item.name];
      const completed = override !== undefined ? override : inProfile;
      return {
        name: item.name,
        stage,
        description: item.desc,
        estimatedHours: item.hours,
        resourceHint: item.hint,
        completed,
        inProfile,
      };
    });

  const begSkills = mapItems(bp.beginner, 'Beginner');
  const intSkills = mapItems(bp.intermediate, 'Intermediate');
  const advSkills = mapItems(bp.advanced, 'Advanced');

  const stages: RoadmapStage[] = [
    {
      level: 'Beginner',
      title: 'Core Foundations',
      durationWeeks: 4,
      goal: `Establish reliable day-one fundamentals required for ${targetRole} interviews.`,
      milestoneProject: bp.projects[0],
      skills: begSkills,
    },
    {
      level: 'Intermediate',
      title: 'Production Engineering Stack',
      durationWeeks: 6,
      goal: `Ship end-to-end production workflows matching top active ${targetRole} listings.`,
      milestoneProject: bp.projects[1],
      skills: intSkills,
    },
    {
      level: 'Advanced',
      title: 'Scale, Reliability & Differentiation',
      durationWeeks: 6,
      goal: 'Stand out in technical loops with cloud, architecture, and systems rigor.',
      milestoneProject: bp.projects[2],
      skills: advSkills,
    },
  ];

  const all = [...begSkills, ...intSkills, ...advSkills];
  const completedSkills = all.filter((s) => s.completed).length;
  const totalSkills = all.length;
  const readinessScore = totalSkills > 0 ? Math.round((completedSkills / totalSkills) * 100) : 0;

  return { stages, matchingRoleCount, readinessScore, totalSkills, completedSkills };
}

// --- 4. Smart Skill Gap Analysis ---
export function computeSkillGapReport(params: {
  profile: CandidateProfile;
  opportunities: Opportunity[];
  opportunityId?: string;
  category?: string;
}): SkillGapReport {
  const { profile, opportunities, opportunityId, category } = params;
  const userNorm = new Set((profile.skills || []).map(normalizeSkill));
  const resumeLower = (profile.resumeText || '').toLowerCase();

  const hasSkill = (sk: string) => {
    const norm = normalizeSkill(sk);
    if (userNorm.has(norm)) return true;
    for (const us of userNorm) {
      if (us.includes(norm) || norm.includes(us)) return true;
    }
    return Boolean(resumeLower && norm.length >= 4 && resumeLower.includes(norm));
  };

  let targetOpps = opportunities;
  let scope: 'all' | 'category' | 'opportunity' = 'all';
  let targetLabel = 'All Active Portal Opportunities';

  if (opportunityId) {
    const found = opportunities.find((o) => o.id === opportunityId);
    if (found) {
      targetOpps = [found];
      scope = 'opportunity';
      targetLabel = `${found.title} — ${found.company}`;
    }
  } else if (category && category !== 'All') {
    const filtered = opportunities.filter((o) => o.category === category);
    if (filtered.length > 0) {
      targetOpps = filtered;
      scope = 'category';
      targetLabel = category;
    }
  }

  const allRecs = computeRecommendationsForProfile(profile, opportunities);
  const recMap = new Map(allRecs.map((r) => [r.opportunityId, r]));

  const matchedSet = new Set<string>();
  const bonusSet = new Set<string>();
  const missingCounts = new Map<string, { count: number; roles: string[] }>();

  for (const opp of targetOpps) {
    for (const sk of opp.requiredSkills) {
      if (hasSkill(sk)) {
        matchedSet.add(sk);
      } else {
        const cur = missingCounts.get(sk) || { count: 0, roles: [] };
        cur.count += 1;
        if (cur.roles.length < 3) cur.roles.push(`${opp.title} (${opp.company})`);
        missingCounts.set(sk, cur);
      }
    }
    for (const sk of opp.niceToHaveSkills || []) {
      if (hasSkill(sk)) bonusSet.add(sk);
    }
  }

  const totalRoles = targetOpps.length || 1;
  const missingSkills: MissingSkillPriority[] = Array.from(missingCounts.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 12)
    .map(([skill, info]) => {
      const percentOfRoles = Math.round((info.count / totalRoles) * 100);
      const estimatedScoreLift =
        scope === 'opportunity'
          ? Math.max(4, Math.round(37 / Math.max(1, targetOpps[0].requiredSkills.length)))
          : Math.max(2, Math.min(18, Math.round((info.count / totalRoles) * 22)));
      return {
        skill,
        demandCount: info.count,
        percentOfRoles,
        estimatedScoreLift,
        recommendation:
          percentOfRoles >= 50
            ? `Core blocker: build 1 focused project demonstrating ${skill} and highlight it in your resume.`
            : `High-value differentiator: unlocks stronger match scores for ${info.count} active ${info.count === 1 ? 'role' : 'roles'}.`,
        sampleRoles: info.roles,
      };
    });

  // Category readiness across all active opportunities
  const catGroups = new Map<string, Opportunity[]>();
  for (const opp of opportunities) {
    const arr = catGroups.get(opp.category) || [];
    arr.push(opp);
    catGroups.set(opp.category, arr);
  }

  const categoryReadiness: CategoryReadiness[] = Array.from(catGroups.entries())
    .map(([cat, list]) => {
      const avgMatch = Math.round(
        list.reduce((acc, o) => acc + (recMap.get(o.id)?.score || 50), 0) / list.length
      );
      const reqUnique = new Set(list.flatMap((o) => o.requiredSkills));
      const matched: string[] = [];
      const missing: string[] = [];
      for (const sk of reqUnique) {
        if (hasSkill(sk)) matched.push(sk);
        else missing.push(sk);
      }
      return {
        category: cat,
        roleCount: list.length,
        averageMatch: avgMatch,
        matchedSkillsCount: matched.length,
        missingSkillsCount: missing.length,
        topMissing: missing.slice(0, 3),
      };
    })
    .sort((a, b) => b.averageMatch - a.averageMatch);

  const readinessScore =
    targetOpps.length > 0
      ? Math.round(
          targetOpps.reduce((acc, o) => acc + (recMap.get(o.id)?.score || 50), 0) / targetOpps.length
        )
      : 0;

  const learningPlan = missingSkills.slice(0, 5).map((ms, idx) => ({
    step: idx + 1,
    skill: ms.skill,
    action: `Complete fundamentals + 1 portfolio artifact using ${ms.skill}, then update your Profile skills to gain ~+${ms.estimatedScoreLift}% match lift.`,
    priority: (idx < 2 ? 'High' : idx < 4 ? 'Medium' : 'Foundational') as 'High' | 'Medium' | 'Foundational',
  }));

  return {
    scope,
    targetLabel,
    readinessScore,
    userSkillsCount: profile.skills.length,
    analyzedRolesCount: targetOpps.length,
    matchingSkills: Array.from(matchedSet),
    bonusSkills: Array.from(bonusSet),
    missingSkills,
    categoryReadiness,
    learningPlan,
  };
}

// --- 6. Job Alerts Matching ---
export function evaluateJobAlertMatches(
  alert: Pick<JobAlertRule, 'opportunityType' | 'query' | 'location' | 'workMode' | 'minCompensation' | 'skills'>,
  opportunities: Opportunity[]
): Opportunity[] {
  const q = (alert.query || '').trim().toLowerCase();
  const loc = (alert.location || '').trim().toLowerCase();
  const wm = (alert.workMode || 'All').trim();
  const minComp = Number(alert.minCompensation || 0);
  const reqSkills = (alert.skills || []).map(normalizeSkill).filter(Boolean);

  return opportunities.filter((opp) => {
    if (alert.opportunityType !== 'all' && opp.type !== alert.opportunityType) return false;
    if (q) {
      const hay = `${opp.title} ${opp.company} ${opp.category} ${opp.description} ${opp.requiredSkills.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (loc && loc !== 'all') {
      if (!opp.location.toLowerCase().includes(loc)) return false;
    }
    if (wm && wm !== 'All' && opp.workMode !== wm) return false;
    if (minComp > 0 && opp.compensation.numericMax < minComp) return false;
    if (reqSkills.length > 0) {
      const oppSkills = new Set(
        [...opp.requiredSkills, ...(opp.niceToHaveSkills || [])].map(normalizeSkill)
      );
      const anyMatch = reqSkills.some((sk) => oppSkills.has(sk));
      if (!anyMatch) return false;
    }
    return true;
  });
}

// --- 8. Salary & Stipend Insights (Real DB aggregations) ---
function aggregateBuckets(
  items: Opportunity[],
  keyFn: (o: Opportunity) => string,
  period: 'year' | 'month'
): CompensationBucket[] {
  const groups = new Map<string, Opportunity[]>();
  for (const item of items) {
    if (item.compensation.numericMin <= 0 && item.compensation.numericMax <= 0) continue;
    const key = keyFn(item) || 'Other';
    const arr = groups.get(key) || [];
    arr.push(item);
    groups.set(key, arr);
  }

  return Array.from(groups.entries())
    .map(([label, list]) => {
      const mins = list.map((o) => o.compensation.numericMin || o.compensation.numericMax);
      const maxs = list.map((o) => o.compensation.numericMax || o.compensation.numericMin);
      const mids = list.map((o) => {
        const lo = o.compensation.numericMin || o.compensation.numericMax;
        const hi = o.compensation.numericMax || o.compensation.numericMin;
        return (lo + hi) / 2;
      });
      return {
        label,
        count: list.length,
        min: Math.round(Math.min(...mins)),
        avg: Math.round(mids.reduce((a, b) => a + b, 0) / mids.length),
        max: Math.round(Math.max(...maxs)),
        period,
      };
    })
    .sort((a, b) => b.avg - a.avg);
}

function normalizeCity(location: string): string {
  if (!location) return 'Other';
  if (location.toLowerCase().includes('remote')) return 'Remote (India)';
  return location.split(',')[0].trim();
}

export function computeCompensationInsights(opportunities: Opportunity[]): CompensationInsightsResponse {
  const jobs = opportunities.filter((o) => o.type === 'job' && o.status === 'active');
  const internships = opportunities.filter((o) => o.type === 'internship' && o.status === 'active');

  const jobMids = jobs.map((j) => (j.compensation.numericMin + j.compensation.numericMax) / 2).filter((v) => v > 0);
  const intMids = internships.map((i) => (i.compensation.numericMin + i.compensation.numericMax) / 2).filter((v) => v > 0);

  return {
    datasetSummary: {
      activeJobsCount: jobs.length,
      activeInternshipsCount: internships.length,
      avgJobAnnual: jobMids.length ? Math.round(jobMids.reduce((a, b) => a + b, 0) / jobMids.length) : 0,
      minJobAnnual: jobs.length ? Math.min(...jobs.map((j) => j.compensation.numericMin)) : 0,
      maxJobAnnual: jobs.length ? Math.max(...jobs.map((j) => j.compensation.numericMax)) : 0,
      avgInternshipMonthly: intMids.length ? Math.round(intMids.reduce((a, b) => a + b, 0) / intMids.length) : 0,
      minInternshipMonthly: internships.length ? Math.min(...internships.map((i) => i.compensation.numericMin)) : 0,
      maxInternshipMonthly: internships.length ? Math.max(...internships.map((i) => i.compensation.numericMax)) : 0,
      isEstimatedDisclaimer: `Computed directly from ${jobs.length} active job listings and ${internships.length} active internship listings in the portal database. Midpoints are averaged from posted min/max bands; these reflect portal dataset estimates rather than external national salary surveys.`,
    },
    jobsByCategory: aggregateBuckets(jobs, (o) => o.category, 'year'),
    internshipsByCategory: aggregateBuckets(internships, (o) => o.category, 'month'),
    jobsByLocation: aggregateBuckets(jobs, (o) => normalizeCity(o.location), 'year'),
    internshipsByLocation: aggregateBuckets(internships, (o) => normalizeCity(o.location), 'month'),
    jobsByWorkMode: aggregateBuckets(jobs, (o) => o.workMode, 'year'),
    internshipsByWorkMode: aggregateBuckets(internships, (o) => o.workMode, 'month'),
    jobsByExperience: aggregateBuckets(jobs, (o) => o.experienceLevel, 'year'),
  };
}

// --- 10. Duplicate Opportunity Detection ---
function titleSimilarity(a: string, b: string): number {
  const setA = new Set(tokenizeSimple(a));
  const setB = new Set(tokenizeSimple(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let inter = 0;
  for (const t of setA) if (setB.has(t)) inter++;
  const union = new Set([...setA, ...setB]).size;
  return union > 0 ? inter / union : 0;
}

export function detectDuplicateOpportunities(opportunities: Opportunity[]): DuplicateOpportunityPair[] {
  const pairs: DuplicateOpportunityPair[] = [];
  for (let i = 0; i < opportunities.length; i++) {
    for (let j = i + 1; j < opportunities.length; j++) {
      const a = opportunities[i];
      const b = opportunities[j];
      if (a.type !== b.type) continue;

      const sameCompany = a.company.trim().toLowerCase() === b.company.trim().toLowerCase();
      const sim = titleSimilarity(a.title, b.title);
      const sameCity = normalizeCity(a.location).toLowerCase() === normalizeCity(b.location).toLowerCase();

      const score = Math.round((sim * 0.65 + (sameCompany ? 0.25 : 0) + (sameCity ? 0.1 : 0)) * 100);
      if ((sameCompany && sim >= 0.55) || sim >= 0.85) {
        pairs.push({
          idA: a.id,
          titleA: a.title,
          companyA: a.company,
          locationA: a.location,
          statusA: a.status || 'active',
          idB: b.id,
          titleB: b.title,
          companyB: b.company,
          locationB: b.location,
          statusB: b.status || 'active',
          type: a.type,
          similarityScore: Math.min(99, score),
          reason: sameCompany
            ? `Same company (${a.company}) with ${Math.round(sim * 100)}% title overlap.`
            : `${Math.round(sim * 100)}% title overlap across listings.`,
        });
      }
    }
  }
  return pairs.sort((a, b) => b.similarityScore - a.similarityScore);
}

export function findPotentialDuplicatesForDraft(
  draft: { title: string; companyId: string; type: 'job' | 'internship' },
  existing: Opportunity[]
): Opportunity[] {
  return existing.filter((o) => {
    if (o.type !== draft.type || o.companyId !== draft.companyId) return false;
    return titleSimilarity(o.title, draft.title) >= 0.6;
  });
}

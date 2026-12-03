import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../types';

export interface MatchResult extends RecommendationBreakdown {}

const SKILL_SYNONYMS: Record<string, string> = {
  'reactjs': 'react',
  'react.js': 'react',
  'nextjs': 'next.js',
  'nodejs': 'node.js',
  'node': 'node.js',
  'ts': 'typescript',
  'js': 'javascript',
  'py': 'python',
  'ml': 'machine learning',
  'ai': 'artificial intelligence',
  'postgres': 'postgresql',
  'tailwindcss': 'tailwind css',
  'tailwind': 'tailwind css',
  'k8s': 'kubernetes',
  'rest': 'rest apis',
  'restful apis': 'rest apis',
  'dsa': 'data structures',
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'will', 'your', 'our', 'you', 'has', 'have', 'had', 'not', 'but', 'all',
  'can', 'into', 'using', 'used', 'work', 'build', 'strong', 'experience',
]);

function normalizeSkill(skill: string): string {
  const lower = skill.trim().toLowerCase();
  return SKILL_SYNONYMS[lower] || lower;
}

function tokenize(text: string): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    .map((t) => SKILL_SYNONYMS[t] || t);
}

function buildTfMap(tokens: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const t of tokens) counts.set(t, (counts.get(t) || 0) + 1);
  const len = tokens.length || 1;
  const tf = new Map<string, number>();
  for (const [term, count] of counts.entries()) tf.set(term, count / len);
  return tf;
}

function cosineSimilarity(vecA: Map<string, number>, vecB: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const v of vecA.values()) normA += v * v;
  for (const v of vecB.values()) normB += v * v;
  if (normA === 0 || normB === 0) return 0;
  for (const [term, valA] of vecA.entries()) {
    const valB = vecB.get(term);
    if (valB) dot += valA * valB;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function calculateSkillMatch(
  userSkills: string[],
  opportunity: Opportunity,
  profile?: CandidateProfile,
  allOpportunities?: Opportunity[]
): MatchResult {
  const normalizedUserSkills = new Set(userSkills.map(normalizeSkill));
  const resumeLower = (profile?.resumeText || '').toLowerCase();
  const required = opportunity.requiredSkills || [];
  const niceToHave = opportunity.niceToHaveSkills || [];

  const matchingSkills: string[] = [];
  const missingSkills: string[] = [];
  const bonusSkills: string[] = [];

  const hasSkill = (sk: string) => {
    const norm = normalizeSkill(sk);
    if (normalizedUserSkills.has(norm)) return true;
    for (const us of normalizedUserSkills) {
      if (us.includes(norm) || norm.includes(us)) return true;
    }
    if (resumeLower && norm.length >= 3 && resumeLower.includes(norm)) return true;
    return false;
  };

  for (const skill of required) {
    if (hasSkill(skill)) matchingSkills.push(skill);
    else missingSkills.push(skill);
  }
  for (const skill of niceToHave) {
    if (hasSkill(skill)) bonusSkills.push(skill);
  }

  const reqOverlap = required.length > 0 ? matchingSkills.length / required.length : 0.7;
  const niceOverlap = niceToHave.length > 0 ? bonusSkills.length / niceToHave.length : 0;
  const skillOverlapScore = Math.max(15, Math.min(100, Math.round(reqOverlap * 82 + niceOverlap * 18)));

  // TF-IDF cosine calculation
  const oppText = [
    opportunity.title,
    opportunity.category,
    opportunity.description,
    required.join(' '),
    niceToHave.join(' '),
    (opportunity.keyResponsibilities || []).join(' '),
  ].join(' ');
  const candText = [
    userSkills.join(' '),
    profile?.headline || '',
    profile?.careerObjective || '',
    profile?.resumeText || '',
    (profile?.preferredRoles || []).join(' '),
    (profile?.careerInterests || []).join(' '),
    (profile?.projects || []).map((p) => `${p.title} ${p.techStack}`).join(' '),
  ].join(' ');

  const corpus = allOpportunities && allOpportunities.length > 0
    ? [
        ...allOpportunities.map((o) =>
          tokenize(`${o.title} ${o.category} ${o.description} ${o.requiredSkills.join(' ')}`)
        ),
        tokenize(candText),
      ]
    : [tokenize(oppText), tokenize(candText)];

  const df = new Map<string, number>();
  for (const doc of corpus) {
    for (const term of new Set(doc)) df.set(term, (df.get(term) || 0) + 1);
  }
  const toVec = (tokens: string[]) => {
    const tf = buildTfMap(tokens);
    const vec = new Map<string, number>();
    for (const [term, tfVal] of tf.entries()) {
      const idfVal = Math.log((corpus.length + 1) / ((df.get(term) || 1) + 1)) + 1;
      vec.set(term, tfVal * idfVal);
    }
    return vec;
  };
  const cos = cosineSimilarity(toVec(tokenize(candText)), toVec(tokenize(oppText)));
  const tfidfScore = Math.max(18, Math.min(98, Math.round(Math.min(1, cos / 0.42) * 100)));

  // Preference alignment
  let prefScore = 50;
  if (profile) {
    if (profile.preferredType === 'all' || profile.preferredType === opportunity.type) prefScore += 15;
    const prefLoc = `${(profile.preferredLocations || []).join(' ')} ${profile.preferredLocation || ''} ${profile.location || ''}`.toLowerCase();
    if (opportunity.workMode === 'Remote' || opportunity.location.toLowerCase().split(/[,\s/]+/).some((p) => p.length >= 4 && prefLoc.includes(p))) {
      prefScore += 15;
    }
    const roleStr = `${opportunity.title} ${opportunity.category}`.toLowerCase();
    if ((profile.preferredRoles || []).some((r) => r.toLowerCase().split(/\s+/).some((w) => w.length >= 3 && roleStr.includes(w)))) {
      prefScore += 12;
    }
    if ((profile.careerInterests || []).some((i) => i.toLowerCase().split(/\s+/).some((w) => w.length >= 3 && roleStr.includes(w)))) {
      prefScore += 8;
    }
  }
  const preferenceScore = Math.max(20, Math.min(100, prefScore));

  const score = Math.max(
    25,
    Math.min(98, Math.round(skillOverlapScore * 0.45 + tfidfScore * 0.35 + preferenceScore * 0.2))
  );

  const recommendedSkillsToLearn = [
    ...missingSkills,
    ...niceToHave.filter((s) => !bonusSkills.includes(s)),
  ].slice(0, 4);

  const explanation =
    matchingSkills.length > 0
      ? `${score}% Match — Your ${matchingSkills.slice(0, 3).join(', ')} skills match ${matchingSkills.length}/${required.length} core requirements${
          missingSkills.length > 0 ? `. Adding ${missingSkills.slice(0, 2).join(' & ')} lifts your rank further.` : '.'
        }`
      : `${score}% Match — Aligned with your profile context; building ${missingSkills.slice(0, 2).join(' & ')} unlocks core fit.`;

  return {
    opportunityId: opportunity.id,
    score,
    skillOverlapScore,
    tfidfScore,
    preferenceScore,
    matchingSkills,
    missingSkills,
    bonusSkills,
    recommendedSkillsToLearn,
    explanation,
  };
}

export function rankOpportunities(
  opportunities: Opportunity[],
  userSkills: string[],
  filterType: 'all' | 'job' | 'internship' = 'all',
  profile?: CandidateProfile,
  serverRecs?: RecommendationBreakdown[]
): { opportunity: Opportunity; match: MatchResult }[] {
  const filtered = filterType === 'all' ? opportunities : opportunities.filter((o) => o.type === filterType);
  const serverMap = new Map((serverRecs || []).map((r) => [r.opportunityId, r]));

  return filtered
    .map((opp) => {
      const serverMatch = serverMap.get(opp.id);
      const match = serverMatch || calculateSkillMatch(userSkills, opp, profile, opportunities);
      return { opportunity: opp, match };
    })
    .sort((a, b) => b.match.score - a.match.score);
}

import { queryAll, execute, runTransaction } from './db.ts';
import type { CandidateProfile, Opportunity, RecommendationBreakdown } from '../src/types/index.ts';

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
  'api': 'rest apis',
  'stats': 'statistical modeling',
  'statistics': 'statistical modeling',
  'dsa': 'data structures',
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were',
  'will', 'your', 'our', 'you', 'has', 'have', 'had', 'not', 'but', 'all',
  'can', 'into', 'using', 'used', 'work', 'build', 'strong', 'experience',
  'team', 'teams', 'role', 'years', 'year', 'month', 'months', 'india',
]);

export function normalizeSkill(skill: string): string {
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
  for (const t of tokens) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  const len = tokens.length || 1;
  const tf = new Map<string, number>();
  for (const [term, count] of counts.entries()) {
    tf.set(term, count / len);
  }
  return tf;
}

function cosineSimilarity(vecA: Map<string, number>, vecB: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const val of vecA.values()) normA += val * val;
  for (const val of vecB.values()) normB += val * val;
  if (normA === 0 || normB === 0) return 0;

  for (const [term, valA] of vecA.entries()) {
    const valB = vecB.get(term);
    if (valB) dot += valA * valB;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function buildOpportunityDocument(opp: Opportunity): string {
  return [
    opp.title,
    opp.category,
    opp.company,
    opp.workMode,
    opp.location,
    opp.experienceLevel,
    opp.description,
    opp.requiredSkills.join(' '),
    (opp.niceToHaveSkills || []).join(' '),
    (opp.keyResponsibilities || []).join(' '),
    (opp.requirements || []).join(' '),
  ].join(' ');
}

function buildCandidateDocument(profile: CandidateProfile): string {
  return [
    profile.headline,
    profile.currentRole,
    profile.education,
    profile.degree || '',
    profile.careerObjective || '',
    profile.professionalSummary || '',
    profile.skills.join(' '),
    (profile.softSkills || []).join(' '),
    (profile.preferredRoles || []).join(' '),
    (profile.careerInterests || []).join(' '),
    (profile.projects || []).map((p) => `${p.title} ${p.techStack} ${p.description}`).join(' '),
    (profile.experience || []).map((e) => `${e.role} ${e.company} ${e.description}`).join(' '),
    profile.resumeText || '',
  ].join(' ');
}

function computePreferenceScore(profile: CandidateProfile, opp: Opportunity): number {
  let score = 45; // neutral baseline

  // 1. Opportunity Type Preference (Job vs Internship)
  if (profile.preferredType === 'all' || profile.preferredType === opp.type) {
    score += 15;
  } else {
    score -= 10;
  }

  // 2. Location Alignment (Remote matches broadly; city substring match scores full)
  const prefLocs = [
    ...(profile.preferredLocations || []),
    profile.preferredLocation || '',
    profile.location || '',
  ]
    .join(' ')
    .toLowerCase();

  const oppLoc = opp.location.toLowerCase();
  if (opp.workMode === 'Remote' || oppLoc.includes('remote')) {
    score += 15;
  } else if (
    oppLoc
      .split(/[,\s/]+/)
      .some((part) => part.length >= 4 && prefLocs.includes(part))
  ) {
    score += 15;
  }

  // 3. Preferred Role & Career Interest Alignment
  const titleLower = `${opp.title} ${opp.category}`.toLowerCase();
  const roleMatches = (profile.preferredRoles || []).some((r) => {
    const words = r.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    return words.some((w) => titleLower.includes(w));
  });
  const interestMatches = (profile.careerInterests || []).some((interest) => {
    const words = interest.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    return words.some((w) => titleLower.includes(w));
  });
  if (roleMatches) score += 15;
  if (interestMatches) score += 10;

  // 4. Experience Level Fit
  const exp = profile.experienceYears || 0;
  if (opp.experienceLevel === 'Fresher / Entry' && exp <= 2) score += 10;
  else if (opp.experienceLevel === '1-3 Years' && exp >= 0.5 && exp <= 4) score += 10;
  else if (opp.experienceLevel === '3-5 Years' && exp >= 2.5) score += 10;
  else if (opp.experienceLevel === '5+ Years' && exp >= 4) score += 10;

  return Math.max(20, Math.min(100, Math.round(score)));
}

export function computeRecommendationsForProfile(
  profile: CandidateProfile,
  opportunities: Opportunity[]
): RecommendationBreakdown[] {
  if (opportunities.length === 0) return [];

  // Build IDF across all opportunities + candidate document
  const docsTokens = opportunities.map((opp) => tokenize(buildOpportunityDocument(opp)));
  const candidateTokens = tokenize(buildCandidateDocument(profile));
  const allDocs = [...docsTokens, candidateTokens];
  const totalDocs = allDocs.length;

  const docFreq = new Map<string, number>();
  for (const tokens of allDocs) {
    const unique = new Set(tokens);
    for (const t of unique) {
      docFreq.set(t, (docFreq.get(t) || 0) + 1);
    }
  }

  const idf = new Map<string, number>();
  for (const [term, df] of docFreq.entries()) {
    idf.set(term, Math.log((totalDocs + 1) / (df + 1)) + 1);
  }

  const toTfIdfVector = (tokens: string[]): Map<string, number> => {
    const tf = buildTfMap(tokens);
    const vec = new Map<string, number>();
    for (const [term, tfVal] of tf.entries()) {
      vec.set(term, tfVal * (idf.get(term) || 1));
    }
    return vec;
  };

  const candidateVec = toTfIdfVector(candidateTokens);
  const userNormSkills = new Set((profile.skills || []).map(normalizeSkill));
  // Also extract skills mentioned in resumeText if present
  const resumeLower = (profile.resumeText || '').toLowerCase();

  const results: RecommendationBreakdown[] = opportunities.map((opp, idx) => {
    const oppVec = toTfIdfVector(docsTokens[idx]);
    const rawCosine = cosineSimilarity(candidateVec, oppVec);
    // Calibrate cosine similarity (typically 0.08 - 0.55 for tech resumes vs JDs) to 0-100
    const tfidfScore = Math.max(15, Math.min(99, Math.round(Math.min(1, rawCosine / 0.42) * 100)));

    const required = opp.requiredSkills || [];
    const niceToHave = opp.niceToHaveSkills || [];

    const matchingSkills: string[] = [];
    const missingSkills: string[] = [];
    const bonusSkills: string[] = [];

    const candidateHasSkill = (sk: string): boolean => {
      const norm = normalizeSkill(sk);
      if (userNormSkills.has(norm)) return true;
      for (const us of userNormSkills) {
        if (us.includes(norm) || norm.includes(us)) return true;
      }
      if (resumeLower && norm.length >= 3 && resumeLower.includes(norm)) return true;
      return false;
    };

    for (const sk of required) {
      if (candidateHasSkill(sk)) matchingSkills.push(sk);
      else missingSkills.push(sk);
    }
    for (const sk of niceToHave) {
      if (candidateHasSkill(sk)) bonusSkills.push(sk);
    }

    const reqOverlap = required.length > 0 ? matchingSkills.length / required.length : 0.7;
    const niceOverlap = niceToHave.length > 0 ? bonusSkills.length / niceToHave.length : 0;
    const skillOverlapScore = Math.max(
      15,
      Math.min(100, Math.round(reqOverlap * 82 + niceOverlap * 18))
    );

    const preferenceScore = computePreferenceScore(profile, opp);

    // Hybrid AI Score: 45% Skill Vector Overlap + 35% TF-IDF Semantic Similarity + 20% Preference Alignment
    const combined = Math.round(
      skillOverlapScore * 0.45 + tfidfScore * 0.35 + preferenceScore * 0.2
    );
    const finalScore = Math.max(25, Math.min(98, combined));

    const recommendedSkillsToLearn = [
      ...missingSkills,
      ...niceToHave.filter((s) => !bonusSkills.includes(s)),
    ].slice(0, 4);

    let explanation = '';
    if (matchingSkills.length > 0) {
      const matchedList = matchingSkills.slice(0, 3).join(', ');
      explanation = `${finalScore}% Match — Your ${matchedList} ${
        matchingSkills.length === 1 ? 'skill matches' : 'skills match'
      } ${matchingSkills.length}/${required.length} core requirements${
        tfidfScore >= 70 ? ' with strong resume semantic alignment' : ''
      }${
        missingSkills.length > 0
          ? `. Learning ${missingSkills.slice(0, 2).join(' & ')} will boost your ranking further.`
          : '.'
      }`;
    } else {
      explanation = `${finalScore}% Match — Semantic profile & ${opp.workMode.toLowerCase()} preference alignment. Developing ${missingSkills
        .slice(0, 2)
        .join(' and ')} unlocks core eligibility.`;
    }

    return {
      opportunityId: opp.id,
      score: finalScore,
      skillOverlapScore,
      tfidfScore,
      preferenceScore,
      matchingSkills,
      missingSkills,
      bonusSkills,
      recommendedSkillsToLearn,
      explanation,
    };
  });

  return results.sort((a, b) => b.score - a.score);
}

export function refreshUserRecommendationsInDb(
  userId: string,
  profile: CandidateProfile,
  opportunities: Opportunity[]
): RecommendationBreakdown[] {
  const computed = computeRecommendationsForProfile(profile, opportunities);
  const now = new Date().toISOString();

  runTransaction(() => {
    execute('DELETE FROM recommendations WHERE user_id = ?', [userId]);
    for (const rec of computed) {
      const opp = opportunities.find((o) => o.id === rec.opportunityId);
      if (!opp) continue;
      execute(
        `INSERT INTO recommendations (
          user_id, opportunity_id, opportunity_type, match_score,
          skill_overlap_score, tfidf_score, preference_score,
          matching_skills_json, missing_skills_json, recommended_skills_json,
          explanation, computed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          rec.opportunityId,
          opp.type,
          rec.score,
          rec.skillOverlapScore,
          rec.tfidfScore,
          rec.preferenceScore,
          JSON.stringify(rec.matchingSkills),
          JSON.stringify(rec.missingSkills),
          JSON.stringify(rec.recommendedSkillsToLearn),
          rec.explanation,
          now,
        ]
      );
    }
  });

  return computed;
}

export function getStoredRecommendations(userId: string): RecommendationBreakdown[] {
  const rows = queryAll<{
    opportunity_id: string;
    match_score: number;
    skill_overlap_score: number;
    tfidf_score: number;
    preference_score: number;
    matching_skills_json: string;
    missing_skills_json: string;
    recommended_skills_json: string;
    explanation: string;
  }>('SELECT * FROM recommendations WHERE user_id = ? ORDER BY match_score DESC', [userId]);

  return rows.map((r) => ({
    opportunityId: r.opportunity_id,
    score: r.match_score,
    skillOverlapScore: r.skill_overlap_score,
    tfidfScore: r.tfidf_score,
    preferenceScore: r.preference_score,
    matchingSkills: JSON.parse(r.matching_skills_json || '[]'),
    missingSkills: JSON.parse(r.missing_skills_json || '[]'),
    bonusSkills: [],
    recommendedSkillsToLearn: JSON.parse(r.recommended_skills_json || '[]'),
    explanation: r.explanation,
  }));
}

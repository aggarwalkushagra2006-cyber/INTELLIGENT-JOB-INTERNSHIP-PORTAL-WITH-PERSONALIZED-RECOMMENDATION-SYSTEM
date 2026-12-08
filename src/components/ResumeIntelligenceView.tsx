import React, { useState, useEffect } from 'react';
import {
  FileSearch,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Loader2,
  History,
  Target,
  Zap,
  FileText,
} from 'lucide-react';
import type {
  CandidateProfile,
  DashboardStats,
  Opportunity,
  RecommendationBreakdown,
  ResumeIntelligenceReport,
} from '../types';
import { intelligenceApi, aiApi } from '../services/api';
import { Ambient3DScene } from './Ambient3DScene';
import { CircularScoreRing } from './CircularScoreRing';

interface ResumeIntelligenceViewProps {
  candidateProfile: CandidateProfile;
  opportunities: Opportunity[];
  onProfileSynced?: (payload: {
    profile: CandidateProfile;
    recommendations?: RecommendationBreakdown[];
    stats: DashboardStats;
  }) => void;
  onNotify?: (toast: { type: 'success' | 'error' | 'info'; title: string; message?: string }) => void;
}

export const ResumeIntelligenceView: React.FC<ResumeIntelligenceViewProps> = ({
  candidateProfile,
  opportunities,
  onProfileSynced,
  onNotify,
}) => {
  const [resumeText, setResumeText] = useState(candidateProfile.resumeText || '');
  const [filename, setFilename] = useState(candidateProfile.resumeFilename || 'Candidate_Resume.txt');
  const [targetMode, setTargetMode] = useState<'opportunity' | 'custom' | 'role'>('opportunity');
  const [selectedOppId, setSelectedOppId] = useState(opportunities[0]?.id || '');
  const [targetRole, setTargetRole] = useState(
    candidateProfile.preferredRoles?.[0] || 'Full Stack Engineer'
  );
  const [customJd, setCustomJd] = useState('');
  const [saveToProfile, setSaveToProfile] = useState(true);
  const [syncDetectedSkills, setSyncDetectedSkills] = useState(false);

  const [loading, setLoading] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [report, setReport] = useState<ResumeIntelligenceReport | null>(null);
  const [history, setHistory] = useState<ResumeIntelligenceReport[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    intelligenceApi
      .getResumeHistory()
      .then((res) => {
        setHistory(res.history);
        if (res.history.length > 0 && !report) {
          setReport(res.history[0]);
        }
      })
      .catch(() => {});
    aiApi
      .status()
      .then((s) => setGeminiConfigured(s.configured))
      .catch(() => setGeminiConfigured(false));
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedExt = /\.(txt|md|pdf|docx?|rtf)$/i;
    if (!allowedExt.test(file.name)) {
      setError('Unsupported file format. Please upload a .txt, .md, .pdf, .docx, or .rtf file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File is too large (max 5 MB). Please upload a smaller file or paste your resume text.');
      return;
    }
    setFilename(file.name);
    setError(null);

    try {
      const text = await file.text();
      // Filter binary PDF/DOCX streams gracefully; plain text / markdown works directly
      const printable = text.replace(/[^\x20-\x7E\r\n\t]/g, ' ').replace(/\s{3,}/g, '\n').trim();
      const lowerName = file.name.toLowerCase();
      if ((lowerName.endsWith('.pdf') || lowerName.endsWith('.docx') || lowerName.endsWith('.doc')) && printable.length < 80) {
        setError(
          'This document uses compressed binary streams. Please copy-paste the resume text into the editor below for accurate ATS analysis.'
        );
        return;
      }
      setResumeText(printable.slice(0, 18000));
      onNotify?.({
        type: 'info',
        title: 'Resume Loaded',
        message: `${file.name} extracted into editor (${printable.split(/\s+/).length} words).`,
      });
    } catch {
      setError('Could not read the selected file. Please paste your resume text directly.');
    }
  };

  const handleAnalyze = async (enhanceWithGemini = false) => {
    setError(null);
    if (resumeText.trim().length < 30) {
      setError('Please upload or paste at least 30 characters of resume text.');
      return;
    }

    setLoading(true);
    try {
      const res = await intelligenceApi.analyzeResumeIntelligence({
        resumeText,
        filename,
        targetRole: targetMode === 'role' ? targetRole : undefined,
        opportunityId: targetMode === 'opportunity' ? selectedOppId : undefined,
        customJobDescription: targetMode === 'custom' ? customJd : undefined,
        saveToProfile,
        syncDetectedSkills,
        enhanceWithGemini,
      });
      setReport(res.report);
      setHistory((prev) => [res.report, ...prev.filter((h) => h.id !== res.report.id)].slice(0, 15));
      if (saveToProfile && res.profile && onProfileSynced) {
        onProfileSynced({
          profile: res.profile,
          recommendations: res.recommendations,
          stats: res.stats,
        });
      }
      onNotify?.({
        type: 'success',
        title: enhanceWithGemini ? 'AI-Enhanced ATS Report Ready' : 'ATS Report Ready',
        message: `Scored ${res.report.atsScore}/100 for ${res.report.targetRole}.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Resume analysis failed.';
      setError(msg);
      onNotify?.({ type: 'error', title: 'Analysis Error', message: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E7E9F4] dark:border-slate-800 bg-gradient-to-br from-white via-[#F7F8FF] to-[#EEF2FF] dark:from-[#0F1629] dark:via-[#121B38] dark:to-[#0F172A] p-6 sm:p-7 shadow-sm">
        <Ambient3DScene variant="recommendation" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5145E5] dark:text-indigo-300">
              <FileSearch className="w-4 h-4 text-[#06B6D4]" />
              <span>AI Resume Intelligence</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight">
              ATS Scanner, Section Audit &amp; JD Matcher
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-300 max-w-2xl">
              Upload or paste your resume to calculate real ATS compatibility, inspect section structure,
              detect missing keywords against live portal roles or custom job descriptions, and save analysis history.
            </p>
          </div>
          {report && (
            <div className="glass-surface rounded-2xl px-4 py-3 flex items-center gap-3 self-start lg:self-auto">
              <CircularScoreRing score={report.atsScore} size="sm" />
              <div className="text-xs">
                <div className="font-bold text-[#172033] dark:text-white">Latest ATS Score</div>
                <div className="text-[#64748B] dark:text-slate-400 truncate max-w-[160px]">
                  {report.targetRole}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Input & Controls */}
        <div className="lg:col-span-5 space-y-5">
          <div className="saas-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#172033] dark:text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#5145E5]" />
                <span>Resume Content</span>
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFilename('Sample_FullStack_Candidate_Resume.txt');
                    setError(null);
                    setResumeText(
                      `Aarav Sharma
Bengaluru, Karnataka | aarav.sharma@example.com | +91 98765 43210 | github.com/aarav-dev

SUMMARY
Computer Science undergraduate and Full Stack Developer with hands-on experience building React, TypeScript, Node.js, and Python applications. Delivered measurable performance gains across 3 production-style web platforms.

EDUCATION
B.Tech in Computer Science & Engineering — National Institute of Technology (2022 – 2026) | CGPA: 8.7/10

SKILLS
Languages: TypeScript, JavaScript, Python, Java, SQL
Frontend: React, Next.js, Tailwind CSS, HTML5, CSS3, Recharts
Backend & Data: Node.js, Express, FastAPI, PostgreSQL, MongoDB, Redis, REST APIs
Tools & Cloud: Git, Docker, AWS (EC2/S3), Linux, CI/CD, Figma

EXPERIENCE
Software Engineering Intern — FinEdge Cloud Labs (May 2025 – Aug 2025)
- Built 12 reusable React and TypeScript dashboard components, reducing UI render latency by 34%.
- Designed 8 Node.js + PostgreSQL REST API endpoints with indexed queries, cutting p95 response time from 420ms to 145ms.
- Automated unit and API integration tests, achieving 88% code coverage across core payment modules.

PROJECTS
CareerOrbit AI — Job & Internship Recommendation Portal
- Engineered hybrid skill-overlap and TF-IDF cosine similarity matching engine across 80+ roles.
- Built real-time ATS resume analyzer, mock interview rubric scorer, and interactive Recharts analytics.

SmartQueue — Distributed Task Scheduler
- Implemented Redis-backed worker queue in Python FastAPI processing 5,000+ background jobs/hour with retry backoff.

CERTIFICATIONS
- AWS Certified Cloud Practitioner (2025)
- Meta Front-End Developer Professional Certificate (2024)`
                    );
                    onNotify?.({
                      type: 'info',
                      title: 'Sample Resume Loaded',
                      message: 'Click "Run ATS Score" to generate a full demo readiness report.',
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Sample</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#5145E5] dark:text-indigo-300 hover:border-[#5145E5] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept=".txt,.md,.pdf,.docx,.doc,.rtf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="text-[11px] text-[#64748B] dark:text-slate-400 flex items-center justify-between">
              <span className="font-mono truncate">{filename}</span>
              <span className="tabular-nums">
                {resumeText.trim() ? resumeText.trim().split(/\s+/).length : 0} words
              </span>
            </div>

            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={9}
              placeholder="Paste your full resume text (Contact, Summary, Education, Skills, Experience, Projects)..."
              className="w-full p-3.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-100 focus:outline-none focus:border-[#5145E5] font-mono leading-relaxed"
            />

            {/* Match Target Selector */}
            <div className="space-y-2.5 pt-2 border-t border-[#E7E9F4] dark:border-slate-800">
              <label className="text-xs font-bold text-[#172033] dark:text-white flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#06B6D4]" />
                <span>Benchmark Against</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'opportunity', label: 'Portal Role' },
                  { id: 'custom', label: 'Custom JD' },
                  { id: 'role', label: 'Career Track' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTargetMode(m.id as 'opportunity' | 'custom' | 'role')}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                      targetMode === m.id
                        ? 'bg-[#5145E5] text-white border-[#5145E5]'
                        : 'bg-[#F7F8FF] dark:bg-slate-900 text-[#64748B] border-[#E7E9F4] dark:border-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {targetMode === 'opportunity' && (
                <select
                  value={selectedOppId}
                  onChange={(e) => setSelectedOppId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                >
                  {opportunities.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} — {o.company} ({o.type})
                    </option>
                  ))}
                </select>
              )}

              {targetMode === 'custom' && (
                <textarea
                  value={customJd}
                  onChange={(e) => setCustomJd(e.target.value)}
                  rows={4}
                  placeholder="Paste any external Job Description here to check keyword gaps..."
                  className="w-full p-3 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                />
              )}

              {targetMode === 'role' && (
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g., Full Stack Engineer, AI/ML Intern"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                />
              )}
            </div>

            <div className="space-y-2 text-xs text-[#64748B] dark:text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToProfile}
                  onChange={(e) => setSaveToProfile(e.target.checked)}
                  className="rounded accent-[#5145E5]"
                />
                <span>Save resume text to my profile &amp; refresh AI matches</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncDetectedSkills}
                  onChange={(e) => setSyncDetectedSkills(e.target.checked)}
                  disabled={!saveToProfile}
                  className="rounded accent-[#5145E5]"
                />
                <span>Auto-add newly detected skills to my profile</span>
              </label>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleAnalyze(false)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 disabled:opacity-60 cursor-pointer shadow-sm"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                <span>Run ATS Audit</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleAnalyze(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border border-[#5145E5] text-[#5145E5] dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100/70 disabled:opacity-60 cursor-pointer"
                title={
                  geminiConfigured === false
                    ? 'Requires server AI key to be configured'
                    : 'Enhance report with live CareerOrbit AI critique'
                }
              >
                <Sparkles className="w-4 h-4" />
                <span>+ AI Deep Review</span>
              </button>
            </div>
          </div>

          {/* Saved History */}
          {history.length > 0 && (
            <div className="saas-card rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Saved ATS Reports ({history.length})</span>
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setReport(item)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      report?.id === item.id
                        ? 'border-[#5145E5] bg-indigo-50/60 dark:bg-indigo-950/30'
                        : 'border-[#E7E9F4] dark:border-slate-800 bg-[#F7F8FF] dark:bg-slate-900/60 hover:border-[#5145E5]/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#172033] dark:text-white truncate">
                        {item.targetRole}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate">
                        {item.filename} ·{' '}
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : 'Recent'}
                      </div>
                    </div>
                    <span className="text-sm font-extrabold font-mono text-[#5145E5] tabular-nums shrink-0">
                      {item.atsScore}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Report Visualization */}
        <div className="lg:col-span-7 space-y-5">
          {!report ? (
            <div className="saas-card rounded-2xl p-12 text-center space-y-3">
              <FileSearch className="w-10 h-10 text-[#5145E5] mx-auto opacity-80" />
              <h3 className="text-base font-bold text-[#172033] dark:text-white">
                No Resume Report Yet
              </h3>
              <p className="text-xs text-[#64748B] max-w-md mx-auto">
                Click <strong>Run ATS Audit</strong> on the left to inspect your section completeness,
                quantified impact metrics, keyword overlap, and actionable rewrite tips.
              </p>
            </div>
          ) : (
            <>
              {/* Score Overview */}
              <div className="saas-card rounded-2xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                  <CircularScoreRing score={report.atsScore} size="lg" />
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-extrabold text-[#172033] dark:text-white">
                          {report.targetRole}
                        </h2>
                        <div className="text-xs text-[#64748B]">
                          {report.wordCount} words · {report.quantifiedMetricsCount} quantified metrics ·{' '}
                          {report.actionVerbsFound.length} action verbs
                          {report.jdSimilarityScore !== undefined && (
                            <> · <span className="font-semibold text-[#06B6D4]">JD Similarity {report.jdSimilarityScore}%</span></>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-[#5145E5] dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {report.engine === 'gemini-enhanced' ? 'ATS + CareerOrbit AI' : 'Backend ATS Engine'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      {[
                        { label: 'Structure (25%)', value: report.breakdown.structureScore, color: 'bg-[#5145E5]' },
                        { label: 'Keywords (35%)', value: report.breakdown.keywordMatchScore, color: 'bg-[#7C3AED]' },
                        { label: 'Impact (20%)', value: report.breakdown.quantifiedImpactScore, color: 'bg-[#06B6D4]' },
                        { label: 'Readability (20%)', value: report.breakdown.readabilityScore, color: 'bg-emerald-500' },
                      ].map((b) => (
                        <div key={b.label} className="soft-neu-inset rounded-xl p-2.5 space-y-1.5">
                          <div className="text-[10px] font-semibold text-[#64748B] truncate">{b.label}</div>
                          <div className="text-base font-extrabold text-[#172033] dark:text-white tabular-nums">
                            {b.value}%
                          </div>
                          <div className="h-1.5 rounded-full bg-[#E7E9F4] dark:bg-slate-800 overflow-hidden">
                            <div className={`h-full rounded-full ${b.color}`} style={{ width: `${b.value}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 pt-1">
                      Note: This score is an independent readiness estimate generated from keyword coverage, structure, and readability checks — it is not an official score from any specific employer&apos;s ATS.
                    </p>
                  </div>
                </div>
              </div>

              {/* Gemini Deep Review (when invoked) */}
              {report.geminiSummary && (
                <div className="saas-card rounded-2xl p-5 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#5145E5] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>CareerOrbit AI Executive Review</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#172033] dark:text-slate-200 leading-relaxed">
                    {report.geminiSummary}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {report.geminiStrengths && report.geminiStrengths.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">Strengths</div>
                        <ul className="space-y-1 text-xs text-[#64748B] dark:text-slate-300">
                          {report.geminiStrengths.map((s, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {report.geminiImprovements && report.geminiImprovements.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-amber-700 dark:text-amber-400">Rewrite Suggestions</div>
                        <ul className="space-y-1 text-xs text-[#64748B] dark:text-slate-300">
                          {report.geminiImprovements.map((s, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Keywords Matched vs Missing */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="saas-card rounded-2xl p-5 space-y-3">
                  <h3 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Matched Keywords ({report.matchedKeywords.length})</span>
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {report.matchedKeywords.length === 0 ? (
                      <span className="text-xs text-[#64748B]">No benchmark keywords matched yet.</span>
                    ) : (
                      report.matchedKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                        >
                          {kw}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="saas-card rounded-2xl p-5 space-y-3">
                  <h3 className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                    <XCircle className="w-4 h-4" />
                    <span>Missing Keywords ({report.missingKeywords.length})</span>
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {report.missingKeywords.length === 0 ? (
                      <span className="text-xs text-emerald-600 font-medium">
                        All target keywords are covered.
                      </span>
                    ) : (
                      report.missingKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                        >
                          {kw}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Section-by-Section Analysis */}
              <div className="saas-card rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                  Resume Section Analysis
                </h3>
                <div className="divide-y divide-[#E7E9F4] dark:divide-slate-800">
                  {report.sections.map((sec) => (
                    <div key={sec.section} className="py-3 flex items-start justify-between gap-4">
                      <div className="flex items-start gap-2.5">
                        {sec.status === 'present' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        ) : sec.status === 'weak' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="text-xs font-bold text-[#172033] dark:text-white">
                            {sec.section}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                            {sec.details}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums text-[#172033] dark:text-slate-200 shrink-0">
                        {sec.score}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Improvement Recommendations */}
              <div className="saas-card rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                  Actionable Improvement Checklist
                </h3>
                <ul className="space-y-2">
                  {report.suggestions.map((tip, idx) => (
                    <li
                      key={idx}
                      className="p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-xs text-[#172033] dark:text-slate-200 flex items-start gap-2.5"
                    >
                      <span className="w-5 h-5 rounded-md bg-[#5145E5] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

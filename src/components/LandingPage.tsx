import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  GraduationCap,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Sun,
  Moon,
  Cpu,
  FileSearch,
  Building2,
  ShieldCheck,
  Target,
  Clock,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { portalApi, type PublicOverviewResponse } from '../services/api';
import { calculateSkillMatch } from '../utils/recommendationEngine';
import type { CandidateProfile, Opportunity } from '../types';
import { Ambient3DScene } from './Ambient3DScene';
import { CircularScoreRing } from './CircularScoreRing';
import { OpportunityCard } from './OpportunityCard';
import { Footer } from './Footer';

interface LandingPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenAuth: (mode: 'login' | 'register' | 'admin') => void;
  onLaunchDemo: () => Promise<void>;
  onViewOpportunityDetails: (opp: Opportunity) => void;
}

const PREVIEW_CANDIDATE_BASE: CandidateProfile = {
  name: 'Preview Candidate',
  email: 'preview@careerorbit.ai',
  phone: '',
  headline: 'Full-Stack & AI Engineering Student',
  currentRole: 'B.Tech CS Pre-Final Year',
  education: 'B.Tech Computer Science',
  experienceYears: 1,
  skills: ['React', 'TypeScript', 'Node.js', 'Python', 'SQL'],
  preferredLocation: 'Bengaluru',
  preferredType: 'all',
  preferredLocations: ['Bengaluru', 'Remote'],
  preferredRoles: ['Full Stack Engineer', 'AI/ML Intern'],
  careerInterests: ['Distributed Systems', 'Applied AI', 'Frontend Architecture'],
};

const SELECTABLE_PREVIEW_SKILLS = [
  'React',
  'TypeScript',
  'Node.js',
  'Python',
  'SQL',
  'Docker',
  'PyTorch',
  'Next.js',
];

export const LandingPage: React.FC<LandingPageProps> = ({
  theme,
  onToggleTheme,
  onOpenAuth,
  onLaunchDemo,
  onViewOpportunityDetails,
}) => {
  const [overview, setOverview] = useState<PublicOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoLoading, setDemoLoading] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewSkills, setPreviewSkills] = useState<string[]>([
    'React',
    'TypeScript',
    'Node.js',
    'Python',
    'SQL',
  ]);

  useEffect(() => {
    let active = true;
    portalApi
      .getPublicOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const previewProfile = useMemo<CandidateProfile>(
    () => ({
      ...PREVIEW_CANDIDATE_BASE,
      skills: previewSkills,
    }),
    [previewSkills]
  );

  const allPreviewOpportunities = useMemo(
    () => [...(overview?.featuredJobs || []), ...(overview?.featuredInternships || [])],
    [overview]
  );

  const heroScoredOpportunities = useMemo(() => {
    return allPreviewOpportunities
      .map((opp) => ({
        opp,
        match: calculateSkillMatch(previewSkills, opp, previewProfile, allPreviewOpportunities),
      }))
      .sort((a, b) => b.match.score - a.match.score);
  }, [allPreviewOpportunities, previewSkills, previewProfile]);

  const topHeroMatch = heroScoredOpportunities[0] || null;
  const secondaryHeroMatch = heroScoredOpportunities[1] || null;

  const jobsWithMatches = useMemo(() => {
    return (overview?.featuredJobs || []).map((opp) => ({
      opp,
      match: calculateSkillMatch(previewSkills, opp, previewProfile, allPreviewOpportunities),
    }));
  }, [overview, previewSkills, previewProfile, allPreviewOpportunities]);

  const internshipsWithMatches = useMemo(() => {
    return (overview?.featuredInternships || []).map((opp) => ({
      opp,
      match: calculateSkillMatch(previewSkills, opp, previewProfile, allPreviewOpportunities),
    }));
  }, [overview, previewSkills, previewProfile, allPreviewOpportunities]);

  const togglePreviewSkill = (skill: string) => {
    setPreviewSkills((prev) =>
      prev.includes(skill) ? (prev.length > 1 ? prev.filter((s) => s !== skill) : prev) : [...prev, skill]
    );
  };

  const handleQuickDemo = async () => {
    setDemoLoading(true);
    try {
      await onLaunchDemo();
    } finally {
      setDemoLoading(false);
    }
  };

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F7F8FF] dark:bg-transparent text-[#172033] dark:text-[#F8FAFC] flex flex-col">
      {/* Top 3-Zone Navigation Bar */}
      <header className="sticky top-0 z-40 w-full bg-white/85 dark:bg-[#081426]/80 backdrop-blur-xl border-b border-[#E7E9F4] dark:border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Wordmark */}
          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-lg font-extrabold tracking-tight text-[#172033] dark:text-white whitespace-nowrap shrink-0"
          >
            CareerOrbit AI
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B] dark:text-slate-300">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#5145E5] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('ai-technology')}
              className="hover:text-[#5145E5] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              AI Engine
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('explore-jobs')}
              className="hover:text-[#5145E5] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Jobs
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('explore-internships')}
              className="hover:text-[#5145E5] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Internships
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('career-insights')}
              className="hover:text-[#5145E5] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Insights
            </button>
          </nav>

          {/* Zone 3: Action Controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 text-[#64748B] hover:text-[#172033] dark:text-slate-300 cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#5145E5]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 text-white text-xs font-bold shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="md:hidden p-2 rounded-xl border border-[#E7E9F4] dark:border-slate-800 text-[#64748B]"
              aria-label="Toggle mobile menu"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden px-4 py-3 border-t border-[#E7E9F4] dark:border-slate-800 bg-white dark:bg-[#0F1629] flex flex-wrap gap-3 text-xs font-semibold">
            <button onClick={() => scrollToSection('how-it-works')} className="py-1.5 px-2">
              How It Works
            </button>
            <button onClick={() => scrollToSection('ai-technology')} className="py-1.5 px-2">
              AI Engine
            </button>
            <button onClick={() => scrollToSection('explore-jobs')} className="py-1.5 px-2">
              Jobs
            </button>
            <button onClick={() => scrollToSection('explore-internships')} className="py-1.5 px-2">
              Internships
            </button>
            <button onClick={() => onOpenAuth('login')} className="py-1.5 px-2 text-[#5145E5]">
              Sign In
            </button>
            <button onClick={() => onOpenAuth('admin')} className="py-1.5 px-2 text-[#7C3AED]">
              Admin Portal
            </button>
          </div>
        )}
      </header>

      {/* 1. HERO SECTION WITH 3D ABSTRACT STAGE */}
      <section id="hero" className="relative overflow-hidden border-b border-[#E7E9F4] dark:border-slate-800/80">
        <Ambient3DScene variant="hero" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#5145E5] dark:text-indigo-300">
                <Sparkles className="w-4 h-4 text-[#06B6D4]" />
                <span>Skill Vector Overlap · TF-IDF Cosine · Preference Intelligence</span>
              </div>

              <h1
                className="font-extrabold tracking-tight text-[#172033] dark:text-white leading-[1.08] text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.65rem)' }}
              >
                Discover Opportunities.{' '}
                <span className="bg-gradient-to-r from-[#5145E5] via-[#7C3AED] to-[#06B6D4] bg-clip-text text-transparent">
                  Unlock Your Potential.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#64748B] dark:text-slate-300 leading-relaxed max-w-xl">
                An intelligent AI-powered career platform that connects your skills, ambitions and
                future opportunities.
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] hover:opacity-95 text-white text-sm font-bold shadow-lg shadow-indigo-500/20 inline-flex items-center gap-2 transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('explore-jobs')}
                  className="px-6 py-3.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-[#F7F8FF] dark:hover:bg-slate-800 text-[#172033] dark:text-white border border-[#E7E9F4] dark:border-slate-700 text-sm font-bold shadow-sm inline-flex items-center gap-2 transition-transform hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Explore Opportunities</span>
                </button>

                <button
                  type="button"
                  onClick={handleQuickDemo}
                  disabled={demoLoading}
                  className="px-4 py-3 text-xs font-bold text-[#5145E5] dark:text-indigo-300 hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{demoLoading ? 'Launching Workspace...' : 'Try Live Candidate Workspace'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>

            {/* Right 3D AI Recommendation Preview Stage */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="lg:col-span-6 perspective-3d relative"
            >
              <div className="glass-surface transform-3d-hero rounded-3xl p-6 sm:p-7 space-y-5 relative">
                {/* Interactive Preview Header */}
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E7E9F4] dark:border-slate-800">
                  <div>
                    <div className="text-xs font-bold text-[#5145E5] dark:text-indigo-300 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-[#06B6D4]" />
                      <span>Live AI Recommendation Preview</span>
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                      Toggle skills below to recompute match percentage from real listings
                    </p>
                  </div>
                  {topHeroMatch && <CircularScoreRing score={topHeroMatch.match.score} size="md" />}
                </div>

                {/* Interactive Skill Selector */}
                <div className="flex flex-wrap gap-1.5">
                  {SELECTABLE_PREVIEW_SKILLS.map((sk) => {
                    const active = previewSkills.includes(sk);
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => togglePreviewSkill(sk)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#5145E5] text-white border-[#5145E5]'
                            : 'bg-white/80 dark:bg-slate-900 text-[#64748B] dark:text-slate-300 border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5]'
                        }`}
                      >
                        {sk}
                      </button>
                    );
                  })}
                </div>

                {/* Top Matched Role Preview */}
                {loading || !topHeroMatch ? (
                  <div className="space-y-3 animate-pulse">
                    <div className="h-20 rounded-2xl bg-[#E7E9F4]/60 dark:bg-slate-800/70" />
                    <div className="h-14 rounded-2xl bg-[#E7E9F4]/50 dark:bg-slate-800/50" />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div
                      onClick={() => onViewOpportunityDetails(topHeroMatch.opp)}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-[#E7E9F4] dark:border-slate-800 shadow-sm hover:border-[#5145E5]/50 transition-all cursor-pointer space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${topHeroMatch.opp.companyColor}, #7C3AED)`,
                            }}
                          >
                            {topHeroMatch.opp.companyLogoText}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#5145E5] dark:text-indigo-400">
                              {topHeroMatch.opp.company} · {topHeroMatch.opp.workMode}
                            </div>
                            <div className="text-sm font-extrabold text-[#172033] dark:text-white truncate">
                              {topHeroMatch.opp.title}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#172033] dark:text-slate-200 shrink-0 tabular-nums">
                          {topHeroMatch.opp.compensation.amount}
                        </span>
                      </div>

                      {/* 3-Signal Live Breakdown */}
                      <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#E7E9F4] dark:border-slate-800 text-[11px]">
                        <div>
                          <span className="text-[#64748B] block">Skill Overlap</span>
                          <span className="font-bold text-[#5145E5] tabular-nums">
                            {topHeroMatch.match.skillOverlapScore}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[#64748B] block">TF-IDF Cosine</span>
                          <span className="font-bold text-[#7C3AED] tabular-nums">
                            {topHeroMatch.match.tfidfScore}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[#64748B] block">Preference</span>
                          <span className="font-bold text-[#06B6D4] tabular-nums">
                            {topHeroMatch.match.preferenceScore}%
                          </span>
                        </div>
                      </div>
                    </div>

                    {secondaryHeroMatch && (
                      <div
                        onClick={() => onViewOpportunityDetails(secondaryHeroMatch.opp)}
                        className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-[#E7E9F4] dark:border-slate-800 flex items-center justify-between gap-3 hover:border-[#06B6D4]/50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0"
                            style={{ backgroundColor: secondaryHeroMatch.opp.companyColor }}
                          >
                            {secondaryHeroMatch.opp.companyLogoText}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#172033] dark:text-white truncate">
                              {secondaryHeroMatch.opp.title}
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate">
                              {secondaryHeroMatch.opp.company} · {secondaryHeroMatch.opp.location}
                            </div>
                          </div>
                        </div>
                        <span className="text-sm font-extrabold text-[#7C3AED] dark:text-indigo-300 tabular-nums shrink-0">
                          {secondaryHeroMatch.match.score}% match
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>

          {/* 4-Column Database KPI Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Active Full-Time Jobs',
                value: overview?.stats.totalJobs ?? '—',
                sub: 'Verified industry openings',
                icon: Briefcase,
                accent: 'text-[#5145E5]',
              },
              {
                label: 'Active Internships',
                value: overview?.stats.totalInternships ?? '—',
                sub: 'Transparent INR stipends',
                icon: GraduationCap,
                accent: 'text-[#06B6D4]',
              },
              {
                label: 'Partner Companies',
                value: overview?.stats.totalCompanies ?? '—',
                sub: 'Direct recruiter contacts',
                icon: Building2,
                accent: 'text-[#7C3AED]',
              },
              {
                label: 'Tracked Applications',
                value: overview?.stats.totalApplications ?? '—',
                sub: 'Live pipeline milestones',
                icon: CheckCircle2,
                accent: 'text-emerald-600',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="glass-surface rounded-2xl p-4 sm:p-5 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#64748B] dark:text-slate-400">
                      {item.label}
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white mt-1 tabular-nums">
                      {item.value}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5">
                      {item.sub}
                    </div>
                  </div>
                  <div className={`p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 ${item.accent}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS */}
      <section id="how-it-works" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="max-w-2xl space-y-2 mb-10">
          <div className="text-xs font-bold uppercase tracking-wider text-[#5145E5] dark:text-indigo-400">
            Workflow Architecture
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight text-balance">
            How CareerOrbit AI Connects Talent to Verified Roles
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              step: '01. Profile & Resume Indexing',
              desc: 'Add your technical skills, projects, education, and resume text. Our parser extracts your technical vocabulary into weighted feature vectors.',
              icon: FileSearch,
            },
            {
              step: '02. 3-Signal AI Scoring',
              desc: 'Every job and internship is scored dynamically using Skill Vector Overlap (45%), TF-IDF Semantic Cosine Similarity (35%), and Preference Alignment (20%).',
              icon: Cpu,
            },
            {
              step: '03. Apply & Interview Countdown',
              desc: 'Submit applications with one click, track audit history, inspect missing skill gaps, and prepare with live interview timers and company-aware prep tips.',
              icon: Clock,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="saas-card saas-card-hover rounded-2xl p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5145E5] dark:text-indigo-300 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#172033] dark:text-white">{item.step}</h3>
                <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. AI RECOMMENDATION TECHNOLOGY */}
      <section
        id="ai-technology"
        className="relative py-16 border-y border-[#E7E9F4] dark:border-slate-800/80 overflow-hidden bg-white/60 dark:bg-[#0D1326]"
      >
        <Ambient3DScene variant="recommendation" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] dark:text-purple-400">
              Transparent Match Intelligence
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight text-balance">
              Explainable AI Recommendations Built on Real Mathematics
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-300 leading-relaxed">
              Instead of opaque black-box guesses, CareerOrbit computes a deterministic weighted score
              combining direct skill vector intersection, TF-IDF cosine similarity across your
              resume and project experience, and role/location preference alignment.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleQuickDemo}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] text-white text-xs font-bold shadow-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Open Interactive Recommendation Console</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                title: 'Skill Vector Overlap',
                weight: 45,
                desc: 'Weighted coverage of required and bonus competencies.',
              },
              {
                title: 'TF-IDF Cosine',
                weight: 35,
                desc: 'Semantic document similarity between resume and role description.',
              },
              {
                title: 'Preference Fit',
                weight: 20,
                desc: 'Work mode, target location, role title, and experience level fit.',
              },
            ].map((sig) => (
              <div key={sig.title} className="glass-surface rounded-2xl p-5 flex flex-col items-center text-center gap-3">
                <CircularScoreRing score={sig.weight} size="md" label="Signal Weight" />
                <div>
                  <div className="text-sm font-bold text-[#172033] dark:text-white">{sig.title}</div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 leading-snug">
                    {sig.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. EXPLORE JOBS */}
      <section id="explore-jobs" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#5145E5]">
              Full-Time Engineering &amp; Product Roles
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight mt-1">
              Explore Jobs
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="text-xs font-bold text-[#5145E5] dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Sign in to filter all {overview?.stats.totalJobs || ''} jobs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading
            ? [1, 2, 3].map((n) => (
                <div key={n} className="saas-card rounded-2xl p-5 h-60 animate-pulse bg-white/70 dark:bg-slate-900" />
              ))
            : jobsWithMatches.slice(0, 6).map(({ opp, match }) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  match={match}
                  onViewDetails={onViewOpportunityDetails}
                  onApply={() => onOpenAuth('register')}
                  onToggleSave={() => onOpenAuth('login')}
                />
              ))}
        </div>
      </section>

      {/* 5. EXPLORE INTERNSHIPS */}
      <section
        id="explore-internships"
        className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-6 border-t border-[#E7E9F4] dark:border-slate-800/80"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#06B6D4]">
              Student &amp; Pre-Final Year Tracks
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight mt-1">
              Explore Internships
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="text-xs font-bold text-[#06B6D4] hover:underline inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Explore all {overview?.stats.totalInternships || ''} internships</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading
            ? [1, 2, 3].map((n) => (
                <div key={n} className="saas-card rounded-2xl p-5 h-60 animate-pulse bg-white/70 dark:bg-slate-900" />
              ))
            : internshipsWithMatches.slice(0, 6).map(({ opp, match }) => (
                <OpportunityCard
                  key={opp.id}
                  opportunity={opp}
                  match={match}
                  onViewDetails={onViewOpportunityDetails}
                  onApply={() => onOpenAuth('register')}
                  onToggleSave={() => onOpenAuth('login')}
                />
              ))}
        </div>
      </section>

      {/* 6. SMART RESUME MATCHING & CAREER INSIGHTS + WHY CHOOSE */}
      <section
        id="career-insights"
        className="py-16 border-t border-[#E7E9F4] dark:border-slate-800/80 bg-white/70 dark:bg-[#0D1326]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Smart Resume & Skill Insights */}
          <div className="lg:col-span-6 saas-card rounded-3xl p-6 sm:p-7 space-y-5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#5145E5]">
                Smart Resume Matching &amp; Career Insights
              </div>
              <h3 className="text-xl font-extrabold text-[#172033] dark:text-white mt-1">
                Live In-Demand Skills Across Active Listings
              </h3>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-1">
                Aggregated directly from our active SQLite jobs and internships inventory.
              </p>
            </div>

            <div className="space-y-3">
              {(overview?.topSkills || []).map((item) => {
                const maxCount = Math.max(1, overview?.topSkills?.[0]?.count || 1);
                const pct = Math.round((item.count / maxCount) * 100);
                return (
                  <div key={item.skill} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#172033] dark:text-white">{item.skill}</span>
                      <span className="font-mono text-[#64748B] dark:text-slate-400 tabular-nums">
                        {item.count} open roles
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EEF0FA] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#5145E5] via-[#7C3AED] to-[#06B6D4]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Why Choose Our Platform */}
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#06B6D4]">
                Platform Standards
              </div>
              <h3 className="text-2xl font-extrabold text-[#172033] dark:text-white">
                Why Choose CareerOrbit AI
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  title: 'Skill-Gap Guided Upskilling',
                  desc: 'See exact matching and missing skills before applying so every application is strategic.',
                  icon: Target,
                },
                {
                  title: 'Live Interview Countdowns',
                  desc: 'Real-time interview scheduling with urgency countdown timers and company-aware prep tips.',
                  icon: Clock,
                },
                {
                  title: 'Verified HR Contacts',
                  desc: 'Transparent Indian INR salary/stipend bands alongside direct recruiter contact metadata.',
                  icon: ShieldCheck,
                },
                {
                  title: 'AI Copilot & ATS Builder',
                  desc: 'Built-in ATS resume sheet synced with your profile plus optional CareerOrbit AI career review.',
                  icon: Sparkles,
                },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.title} className="saas-card rounded-2xl p-5 space-y-2">
                    <Icon className="w-5 h-5 text-[#5145E5] dark:text-indigo-400" />
                    <div className="text-sm font-bold text-[#172033] dark:text-white">{card.title}</div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="saas-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-[#172033] dark:text-white">
                  Ready to evaluate the full portal?
                </div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">
                  Create a candidate account, explore the live demo workspace, or sign in as administrator.
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAuth('admin')}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5] cursor-pointer"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#5145E5] to-[#7C3AED] text-white text-xs font-bold cursor-pointer"
                >
                  Get Started
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer
        onNavClick={(tab) => {
          if (tab === 'jobs') scrollToSection('explore-jobs');
          else if (tab === 'internships') scrollToSection('explore-internships');
          else if (tab === 'recommendations') scrollToSection('ai-technology');
          else if (tab === 'resume') onOpenAuth('register');
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
};

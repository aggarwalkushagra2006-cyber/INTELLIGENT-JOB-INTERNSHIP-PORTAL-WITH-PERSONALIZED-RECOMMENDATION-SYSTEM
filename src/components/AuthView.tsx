import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Mail,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  Sparkles,
  CheckCircle2,
  Sun,
  Moon,
  AlertCircle,
  Loader2,
  MapPin,
  Building2,
} from 'lucide-react';
import { authApi, ApiError } from '../services/api';
import type { AuthUser } from '../types';

interface AuthViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
  initialMode?: 'login' | 'register' | 'admin';
  onBackToLanding?: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  theme,
  onToggleTheme,
  onAuthenticated,
  initialMode = 'login',
  onBackToLanding,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'recruiter-register' | 'forgot' | 'reset' | 'admin'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Recruiter company fields
  const [companyName, setCompanyName] = useState('');
  const [companyIndustry, setCompanyIndustry] = useState('Software & AI');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [recruiterTitle, setRecruiterTitle] = useState('Technical Recruiter');

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('Bengaluru, Karnataka');
  const [skillsInput, setSkillsInput] = useState('React, TypeScript, Python, SQL');

  // Password reset
  const [resetCode, setResetCode] = useState('');
  const [codePreview, setCodePreview] = useState<string | null>(null);

  // Admin status
  const [adminStatus, setAdminStatus] = useState<{ hasAdmin: boolean; hasEnvPasscode: boolean } | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (mode === 'admin') {
      authApi.adminStatus().then(setAdminStatus).catch(() => {});
    }
  }, [mode]);

  const clearFeedback = () => {
    setError(null);
    setInfoMsg(null);
  };

  const handleCandidateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await authApi.login({ email, password });
        onAuthenticated(res.user);
      } else if (mode === 'register') {
        const skills = skillsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const res = await authApi.register({
          name,
          email,
          password,
          headline,
          location,
          skills,
        });
        onAuthenticated(res.user);
      } else if (mode === 'recruiter-register') {
        const res = await authApi.recruiterRegister({
          name,
          email,
          password,
          companyName,
          industry: companyIndustry,
          headquarters: location,
          website: companyWebsite || undefined,
          jobTitle: recruiterTitle,
        });
        onAuthenticated(res.user);
      } else if (mode === 'forgot') {
        const res = await authApi.forgotPassword(email);
        setInfoMsg(res.message);
        if (res.verificationCodePreview) {
          setCodePreview(res.verificationCodePreview);
        }
        setMode('reset');
      } else if (mode === 'reset') {
        const res = await authApi.resetPassword({ email, code: resetCode, newPassword: password });
        setInfoMsg(res.message);
        setPassword('');
        setResetCode('');
        setCodePreview(null);
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to complete request.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoCandidate = async () => {
    clearFeedback();
    setLoading(true);
    try {
      const res = await authApi.demoCandidate();
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to launch demo session.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoRecruiter = async () => {
    clearFeedback();
    setLoading(true);
    try {
      const res = await authApi.demoRecruiter();
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to launch recruiter demo session.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setLoading(true);
    try {
      if (adminStatus && !adminStatus.hasAdmin) {
        const res = await authApi.adminSetup({
          name: name || 'Portal Administrator',
          email,
          password,
          passcode: adminPasscode || undefined,
        });
        onAuthenticated(res.user);
      } else {
        const res = await authApi.adminLogin({ email, password });
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Administrator authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FF] dark:bg-transparent text-[#172033] dark:text-[#F8FAFC] flex flex-col">
      {/* Top minimal bar */}
      <header className="w-full px-6 py-4 flex items-center justify-between border-b border-[#E7E9F4] dark:border-white/[0.08] bg-white/85 dark:bg-[#081426]/80 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#5145E5] to-[#7C3AED] dark:from-[#FF806F] dark:to-[#FFA18F] flex items-center justify-center text-white dark:text-[#050B18] shadow-sm dark:shadow-[0_8px_22px_-6px_rgba(255,128,111,0.5)]">
            <Briefcase className="w-5 h-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-[#172033] dark:text-white">
              CareerOrbit AI
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Personalized Job &amp; Internship Intelligence Platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#F7F8FF] dark:bg-slate-900 text-[#172033] dark:text-slate-200 border border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5] cursor-pointer"
            >
              Back to Overview
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              clearFeedback();
              setMode(mode === 'admin' ? 'login' : 'admin');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
              mode === 'admin'
                ? 'bg-[#5145E5] text-white border-[#5145E5]'
                : 'bg-white dark:bg-slate-900 text-[#172033] dark:text-slate-200 border-[#E7E9F4] dark:border-slate-700 hover:border-[#5145E5]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{mode === 'admin' ? 'Candidate Portal' : 'Admin Portal'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#64748B] hover:text-[#172033] dark:text-slate-300 cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#5145E5]" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Value Summary */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#06B6D4] uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Skill Vector + TF-IDF Cosine + CareerOrbit AI</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#172033] dark:text-white leading-tight">
              Accelerate your engineering career with precision matching.
            </h1>

            <p className="text-sm sm:text-base text-[#64748B] dark:text-slate-400 leading-relaxed">
              Every job and internship recommendation is ranked transparently from your real profile,
              verified skills, and resume semantics stored in our database.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 shadow-xs space-y-1">
                <div className="text-xs font-bold text-[#5145E5] dark:text-indigo-400">3-Signal AI Ranking</div>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Combines normalized skill overlap, TF-IDF cosine similarity, and role preferences.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 shadow-xs space-y-1">
                <div className="text-xs font-bold text-[#06B6D4] dark:text-teal-400">Full Lifecycle Tracking</div>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Track status history, interview countdowns, AI resume reviews, and admin updates.
                </p>
              </div>
            </div>
          </div>

          {/* Right Auth Card */}
          <div className="lg:col-span-6">
            <div className="bg-white dark:bg-[#0F1629] border border-[#E7E9F4] dark:border-slate-800 rounded-2xl shadow-lg p-6 sm:p-8 space-y-5">
              {mode !== 'admin' ? (
                <>
                  {/* Mode Tabs */}
                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setMode('login');
                      }}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        mode === 'login'
                          ? 'bg-white dark:bg-slate-800 text-[#5145E5] dark:text-white shadow-xs'
                          : 'text-[#64748B] hover:text-[#172033] dark:hover:text-white'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setMode('register');
                      }}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        mode === 'register'
                          ? 'bg-white dark:bg-slate-800 text-[#5145E5] dark:text-white shadow-xs'
                          : 'text-[#64748B] hover:text-[#172033] dark:hover:text-white'
                      }`}
                    >
                      Candidate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setMode('recruiter-register');
                      }}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        mode === 'recruiter-register'
                          ? 'bg-white dark:bg-slate-800 text-[#5145E5] dark:text-white shadow-xs'
                          : 'text-[#64748B] hover:text-[#172033] dark:hover:text-white'
                      }`}
                    >
                      Recruiter
                    </button>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {infoMsg && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                      <div className="flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{infoMsg}</span>
                      </div>
                      {codePreview && (
                        <div className="font-mono text-xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-700">
                          Verification Code: <strong>{codePreview}</strong>
                        </div>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleCandidateSubmit} className="space-y-4">
                    {(mode === 'register' || mode === 'recruiter-register') && (
                      <div>
                        <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                          Full Name
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                          <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Aarav Sharma"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                        />
                      </div>
                    </div>

                    {mode === 'reset' && (
                      <div>
                        <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                          6-Digit Verification Code
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                          <input
                            type="text"
                            required
                            value={resetCode}
                            onChange={(e) => setResetCode(e.target.value)}
                            placeholder="Enter 6-digit code"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm font-mono bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                      </div>
                    )}

                    {mode !== 'forgot' && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-semibold text-[#172033] dark:text-slate-300">
                            {mode === 'reset' ? 'New Password' : 'Password'}
                          </label>
                          {mode === 'login' && (
                            <button
                              type="button"
                              onClick={() => {
                                clearFeedback();
                                setMode('forgot');
                              }}
                              className="text-xs font-medium text-[#5145E5] dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                      </div>
                    )}

                    {mode === 'register' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            Target Role / Headline
                          </label>
                          <input
                            type="text"
                            value={headline}
                            onChange={(e) => setHeadline(e.target.value)}
                            placeholder="Full Stack / AI Intern"
                            className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            City / Location
                          </label>
                          <div className="relative">
                            <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
                            <input
                              type="text"
                              value={location}
                              onChange={(e) => setLocation(e.target.value)}
                              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                            />
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            Initial Skills (comma separated)
                          </label>
                          <input
                            type="text"
                            value={skillsInput}
                            onChange={(e) => setSkillsInput(e.target.value)}
                            placeholder="React, Python, SQL, Node.js"
                            className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                      </div>
                    )}

                    {mode === 'recruiter-register' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            Company Name *
                          </label>
                          <input
                            type="text"
                            required
                            value={companyName}
                            onChange={(e) => setCompanyName(e.target.value)}
                            placeholder="e.g., Acme Cloud Labs"
                            className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            Industry
                          </label>
                          <input
                            type="text"
                            value={companyIndustry}
                            onChange={(e) => setCompanyIndustry(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            Headquarters
                          </label>
                          <input
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            Your Role / Title
                          </label>
                          <input
                            type="text"
                            value={recruiterTitle}
                            onChange={(e) => setRecruiterTitle(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                            Company Website (optional)
                          </label>
                          <input
                            type="url"
                            value={companyWebsite}
                            onChange={(e) => setCompanyWebsite(e.target.value)}
                            placeholder="https://company.com"
                            className="w-full px-3 py-2 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#5145E5] hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <span>
                            {mode === 'login'
                              ? 'Sign In to Portal'
                              : mode === 'register'
                              ? 'Create Candidate Account'
                              : mode === 'recruiter-register'
                              ? 'Register Company & Recruiter'
                              : mode === 'forgot'
                              ? 'Send Reset Code'
                              : 'Update Password'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    {(mode === 'forgot' || mode === 'reset') && (
                      <button
                        type="button"
                        onClick={() => {
                          clearFeedback();
                          setMode('login');
                        }}
                        className="w-full text-xs font-semibold text-[#64748B] hover:text-[#172033] dark:hover:text-white cursor-pointer"
                      >
                        Back to Sign In
                      </button>
                    )}
                  </form>

                  {/* Quick Demo Workspaces */}
                  <div className="pt-4 border-t border-[#E7E9F4] dark:border-slate-800 space-y-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleDemoCandidate}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#F7F8FF] hover:bg-indigo-50/70 dark:bg-slate-900 dark:hover:bg-slate-800 text-[#172033] dark:text-slate-200 border border-[#E7E9F4] dark:border-slate-700 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-[#06B6D4]" />
                      <span>Demo Candidate Workspace (Kushagra Aggarwal)</span>
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleDemoRecruiter}
                      className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-[#F7F8FF] dark:bg-slate-900 dark:hover:bg-slate-800 text-[#5145E5] dark:text-indigo-300 border border-[#E7E9F4] dark:border-slate-700 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Building2 className="w-4 h-4 text-[#5145E5]" />
                      <span>Demo Recruiter Workspace (Razorpay)</span>
                    </button>
                  </div>
                </>
              ) : (
                /* Admin Authentication / First-Run Setup */
                <div className="space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-[#E7E9F4] dark:border-slate-800">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-[#5145E5] dark:text-indigo-400">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-[#172033] dark:text-white">
                        {adminStatus && !adminStatus.hasAdmin
                          ? 'First-Run Admin Setup'
                          : 'Administrator Sign In'}
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {adminStatus && !adminStatus.hasAdmin
                          ? 'Register the primary portal administrator account.'
                          : 'Manage jobs, internships, companies, candidates, and reports.'}
                      </p>
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleAdminSubmit} className="space-y-4">
                    {adminStatus && !adminStatus.hasAdmin && (
                      <div>
                        <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                          Administrator Name
                        </label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Portal Administrator"
                          className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                        Admin Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@careerorbit.ai"
                        className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                      />
                    </div>

                    {adminStatus && !adminStatus.hasAdmin && adminStatus.hasEnvPasscode && (
                      <div>
                        <label className="block text-xs font-semibold text-[#172033] dark:text-slate-300 mb-1.5">
                          Server Setup Passcode (ADMIN_PASSCODE)
                        </label>
                        <input
                          type="password"
                          required
                          value={adminPasscode}
                          onChange={(e) => setAdminPasscode(e.target.value)}
                          placeholder="Enter configured ADMIN_PASSCODE"
                          className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white focus:outline-none focus:border-[#5145E5]"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#5145E5] hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <span>
                          {adminStatus && !adminStatus.hasAdmin
                            ? 'Initialize Admin Account'
                            : 'Sign In as Administrator'}
                        </span>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

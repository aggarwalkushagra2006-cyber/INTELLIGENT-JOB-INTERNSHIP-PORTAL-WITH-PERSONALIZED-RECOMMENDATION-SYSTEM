import React, { useState, useEffect } from 'react';
import {
  Map as MapIcon,
  CheckCircle2,
  Circle,
  Sparkles,
  Loader2,
  Trash2,
  Clock,
  FolderGit2,
  Plus,
} from 'lucide-react';
import type {
  CandidateProfile,
  CareerRoadmap,
  DashboardStats,
  RecommendationBreakdown,
} from '../types';
import { intelligenceApi } from '../services/api';
import { Ambient3DScene } from './Ambient3DScene';
import { CircularScoreRing } from './CircularScoreRing';

interface CareerRoadmapViewProps {
  onProfileSynced?: (payload: {
    profile: CandidateProfile;
    recommendations?: RecommendationBreakdown[];
    stats: DashboardStats;
  }) => void;
  onNotify?: (toast: { type: 'success' | 'error' | 'info'; title: string; message?: string }) => void;
}

export const CareerRoadmapView: React.FC<CareerRoadmapViewProps> = ({
  onProfileSynced,
  onNotify,
}) => {
  const [tracks, setTracks] = useState<string[]>([]);
  const [roadmaps, setRoadmaps] = useState<CareerRoadmap[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedTrack, setSelectedTrack] = useState('Full Stack Engineer');
  const [customRole, setCustomRole] = useState('');
  const [syncToProfile, setSyncToProfile] = useState(true);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    intelligenceApi
      .listRoadmaps()
      .then((res) => {
        setTracks(res.tracks);
        setRoadmaps(res.roadmaps);
        if (res.roadmaps.length > 0) setActiveId(res.roadmaps[0].id);
        if (res.tracks.length > 0) setSelectedTrack(res.tracks[0]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeRoadmap = roadmaps.find((r) => r.id === activeId) || roadmaps[0] || null;

  const handleCreate = async (useGemini: boolean) => {
    const role = (customRole.trim() || selectedTrack).trim();
    if (!role) return;
    setError(null);
    setCreating(true);
    try {
      const res = await intelligenceApi.createRoadmap({ targetRole: role, useGemini });
      setRoadmaps((prev) => [res.roadmap, ...prev]);
      setActiveId(res.roadmap.id);
      setCustomRole('');
      onNotify?.({
        type: 'success',
        title: 'Career Roadmap Generated',
        message: `${role} (${res.roadmap.readinessScore}% initial readiness from your profile).`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate roadmap.';
      setError(msg);
      onNotify?.({ type: 'error', title: 'Generation Failed', message: msg });
    } finally {
      setCreating(false);
    }
  };

  const handleToggleSkill = async (skillName: string, nextCompleted: boolean) => {
    if (!activeRoadmap) return;
    try {
      const res = await intelligenceApi.toggleRoadmapSkill(activeRoadmap.id, {
        skillName,
        completed: nextCompleted,
        syncToProfile: nextCompleted && syncToProfile,
      });
      setRoadmaps((prev) => prev.map((r) => (r.id === res.roadmap.id ? res.roadmap : r)));
      if (nextCompleted && syncToProfile && res.profile && onProfileSynced) {
        onProfileSynced({
          profile: res.profile,
          recommendations: res.recommendations,
          stats: res.stats,
        });
      }
    } catch (err) {
      onNotify?.({
        type: 'error',
        title: 'Update Failed',
        message: err instanceof Error ? err.message : 'Could not update skill.',
      });
    }
  };

  const handleDelete = async (id: string) => {
    await intelligenceApi.deleteRoadmap(id);
    const next = roadmaps.filter((r) => r.id !== id);
    setRoadmaps(next);
    setActiveId(next[0]?.id || null);
  };

  return (
    <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E7E9F4] dark:border-slate-800 bg-gradient-to-br from-white via-[#F7F8FF] to-[#EEF2FF] dark:from-[#0F1629] dark:via-[#121B38] dark:to-[#0F172A] p-6 sm:p-7 shadow-sm">
        <Ambient3DScene variant="recommendation" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5145E5] dark:text-indigo-300">
              <MapIcon className="w-4 h-4 text-[#06B6D4]" />
              <span>AI Career Roadmap</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172033] dark:text-white tracking-tight">
              Personalized Learning Path &amp; Readiness Tracker
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-300 max-w-2xl">
              Select a target career track to map Beginner, Intermediate, and Advanced milestones. Skills
              already in your profile are auto-checked and persisted to SQLite.
            </p>
          </div>
          {activeRoadmap && (
            <div className="glass-surface rounded-2xl px-4 py-3 flex items-center gap-3 self-start lg:self-auto">
              <CircularScoreRing score={activeRoadmap.readinessScore} size="sm" />
              <div className="text-xs">
                <div className="font-bold text-[#172033] dark:text-white">Career Readiness</div>
                <div className="text-[#64748B] tabular-nums">
                  {activeRoadmap.completedSkills}/{activeRoadmap.totalSkills} skills mastered
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Builder Bar */}
      <div className="saas-card rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4 space-y-1">
            <label className="text-xs font-bold text-[#172033] dark:text-white">
              Select Career Track
            </label>
            <select
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            >
              {tracks.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4 space-y-1">
            <label className="text-xs font-bold text-[#172033] dark:text-white">
              Or Custom Role (optional)
            </label>
            <input
              type="text"
              value={customRole}
              onChange={(e) => setCustomRole(e.target.value)}
              placeholder="e.g., Platform Engineer, GenAI Developer"
              className="w-full px-3 py-2.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            />
          </div>
          <div className="md:col-span-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={creating}
              onClick={() => handleCreate(false)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#5145E5] to-[#7C3AED] disabled:opacity-60 cursor-pointer"
            >
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Generate Track</span>
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => handleCreate(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border border-[#5145E5] text-[#5145E5] dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>CareerOrbit AI</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E7E9F4] dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {roadmaps.map((rm) => (
              <div
                key={rm.id}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  activeRoadmap?.id === rm.id
                    ? 'bg-[#5145E5] text-white border-[#5145E5]'
                    : 'bg-[#F7F8FF] dark:bg-slate-900 text-[#172033] dark:text-slate-200 border-[#E7E9F4] dark:border-slate-700'
                }`}
              >
                <button type="button" onClick={() => setActiveId(rm.id)} className="cursor-pointer">
                  {rm.targetRole} ({rm.readinessScore}%)
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(rm.id)}
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label="Delete roadmap"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#64748B] cursor-pointer">
            <input
              type="checkbox"
              checked={syncToProfile}
              onChange={(e) => setSyncToProfile(e.target.checked)}
              className="rounded accent-[#5145E5]"
            />
            <span>Sync checked skills to Profile &amp; AI matches</span>
          </label>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Active Roadmap Stages */}
      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#0F172A] border border-[#E7E9F4] dark:border-slate-800 animate-pulse" />
      ) : !activeRoadmap ? (
        <div className="saas-card rounded-2xl p-12 text-center space-y-3">
          <MapIcon className="w-10 h-10 text-[#5145E5] mx-auto opacity-80" />
          <h3 className="text-base font-bold text-[#172033] dark:text-white">
            Build Your First Career Roadmap
          </h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            Choose a career track above and click <strong>Generate Track</strong> to map out Beginner,
            Intermediate, and Advanced skills matched against your profile.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {activeRoadmap.stages.map((stage) => {
            const doneCount = stage.skills.filter((s) => s.completed).length;
            const pct = stage.skills.length ? Math.round((doneCount / stage.skills.length) * 100) : 0;
            const badgeColor =
              stage.level === 'Beginner'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                : stage.level === 'Intermediate'
                ? 'bg-indigo-50 text-[#5145E5] border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800'
                : 'bg-cyan-50 text-[#06B6D4] border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800';

            return (
              <div key={stage.level} className="saas-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${badgeColor}`}>
                        {stage.level}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#64748B] tabular-nums">
                        {stage.durationWeeks}w · {doneCount}/{stage.skills.length}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-[#172033] dark:text-white">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                      {stage.goal}
                    </p>
                    <div className="h-2 rounded-full bg-[#E7E9F4] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#5145E5] to-[#06B6D4] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {stage.skills.map((sk) => (
                      <button
                        key={sk.name}
                        type="button"
                        onClick={() => handleToggleSkill(sk.name, !sk.completed)}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                          sk.completed
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/80'
                            : 'bg-[#F7F8FF] dark:bg-slate-900 border-[#E7E9F4] dark:border-slate-800 hover:border-[#5145E5]'
                        }`}
                      >
                        {sk.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-bold ${
                                sk.completed
                                  ? 'text-emerald-800 dark:text-emerald-200'
                                  : 'text-[#172033] dark:text-white'
                              }`}
                            >
                              {sk.name}
                            </span>
                            <span className="text-[10px] text-[#64748B] inline-flex items-center gap-0.5 shrink-0 tabular-nums">
                              <Clock className="w-2.5 h-2.5" />
                              {sk.estimatedHours}h
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug">
                            {sk.description}
                          </div>
                          <div className="text-[10px] text-[#5145E5] dark:text-indigo-300 font-medium">
                            {sk.resourceHint}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl soft-neu-inset text-xs space-y-1">
                  <div className="font-bold text-[#172033] dark:text-white flex items-center gap-1.5">
                    <FolderGit2 className="w-3.5 h-3.5 text-[#7C3AED]" />
                    <span>Milestone Project</span>
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-300">
                    {stage.milestoneProject}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

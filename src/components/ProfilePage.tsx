import React, { useState, useId } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Linkedin,
  Github,
  GraduationCap,
  Briefcase,
  FolderGit2,
  Sparkles,
  Save,
  Plus,
  Trash2,
  Camera,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { CandidateProfile, EducationEntry, ProfileExperience, ProfileProject } from '../types';

interface ProfilePageProps {
  profile: CandidateProfile;
  onSaveProfile: (updatedProfile: CandidateProfile) => Promise<void> | void;
  onUploadResume: (filename: string, resumeText: string) => Promise<void> | void;
  onViewRecommendations: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  profile,
  onSaveProfile,
  onUploadResume,
  onViewRecommendations,
}) => {
  const [formData, setFormData] = useState<CandidateProfile>({ ...profile });
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [newSkill, setNewSkill] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newInterest, setNewInterest] = useState('');
  const [resumeDraftText, setResumeDraftText] = useState(profile.resumeText || '');
  const [resumeFilename, setResumeFilename] = useState(profile.resumeFilename || '');

  const avatarInputId = useId();
  const resumeInputId = useId();

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please upload a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('Profile photo must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData((prev) => ({ ...prev, avatarUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResumeFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResumeFilename(file.name);
    if (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setResumeDraftText(reader.result);
        }
      };
      reader.readAsText(file);
    } else if (!resumeDraftText) {
      setResumeDraftText(
        `${formData.name}\n${formData.headline}\nSkills: ${formData.skills.join(', ')}\nEducation: ${formData.education}`
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      await onSaveProfile({
        ...formData,
        resumeFilename: resumeFilename || formData.resumeFilename,
        resumeText: resumeDraftText || formData.resumeText,
      });
      setSaveMessage('Profile saved & AI recommendations recomputed.');
      setTimeout(() => setSaveMessage(null), 3500);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncResumeOnly = async () => {
    setSaving(true);
    setErrorMessage(null);
    try {
      await onUploadResume(resumeFilename || 'Candidate_Resume.pdf', resumeDraftText);
      setSaveMessage('Resume stored & TF-IDF match vectors updated.');
      setTimeout(() => setSaveMessage(null), 3500);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload resume.');
    } finally {
      setSaving(false);
    }
  };

  const addSkill = () => {
    const clean = newSkill.trim();
    if (!clean || formData.skills.includes(clean)) return;
    setFormData((prev) => ({ ...prev, skills: [...prev.skills, clean] }));
    setNewSkill('');
  };

  const addListTag = (field: 'preferredRoles' | 'preferredLocations' | 'careerInterests', val: string, clear: () => void) => {
    const clean = val.trim();
    if (!clean) return;
    const existing = formData[field] || [];
    if (existing.includes(clean)) return;
    setFormData((prev) => ({ ...prev, [field]: [...existing, clean] }));
    clear();
  };

  const addEducation = () => {
    const next: EducationEntry = {
      institution: '',
      degree: '',
      fieldOfStudy: '',
      graduationYear: '2026',
      score: '',
    };
    setFormData((prev) => ({
      ...prev,
      educationList: [...(prev.educationList || []), next],
    }));
  };

  const addExperience = () => {
    const next: ProfileExperience = { company: '', role: '', duration: '', description: '' };
    setFormData((prev) => ({
      ...prev,
      experience: [...(prev.experience || []), next],
    }));
  };

  const addProject = () => {
    const next: ProfileProject = { title: '', techStack: '', description: '' };
    setFormData((prev) => ({
      ...prev,
      projects: [...(prev.projects || []), next],
    }));
  };

  return (
    <form onSubmit={handleSave} className="w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="saas-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-indigo-50 dark:bg-indigo-950/60 border border-[#E7E9F4] dark:border-slate-700 flex items-center justify-center">
              {formData.avatarUrl ? (
                <img src={formData.avatarUrl} alt={formData.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xl font-extrabold text-[#5145E5]">
                  {formData.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <label
              htmlFor={avatarInputId}
              className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-[#5145E5] text-white flex items-center justify-center shadow-sm cursor-pointer hover:bg-indigo-700"
              title="Upload photo"
            >
              <Camera className="w-3.5 h-3.5" />
            </label>
            <input id={avatarInputId} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#172033] dark:text-white">{formData.name}</h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              {formData.headline || 'Complete your profile for higher AI match accuracy'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onViewRecommendations}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#06B6D4] bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>View AI Matches</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#5145E5] hover:bg-indigo-700 disabled:opacity-60 flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      </div>

      {saveMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{saveMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Basic Details & Links */}
      <div className="saas-card rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
          <User className="w-4 h-4 text-[#5145E5]" />
          <span>Personal Details &amp; Career Preferences</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Email</label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="email"
                disabled
                value={formData.email}
                className="w-full pl-8 pr-3 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#64748B]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Phone</label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full pl-8 pr-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Professional Headline</label>
            <input
              type="text"
              value={formData.headline}
              onChange={(e) => setFormData({ ...formData, headline: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Current City</label>
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={formData.location || ''}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full pl-8 pr-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Experience (Years)</label>
            <input
              type="number"
              min={0}
              max={30}
              step={0.5}
              value={formData.experienceYears}
              onChange={(e) => setFormData({ ...formData, experienceYears: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Preferred Opportunity Type</label>
            <select
              value={formData.preferredType}
              onChange={(e) => setFormData({ ...formData, preferredType: e.target.value as 'all' | 'job' | 'internship' })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            >
              <option value="all">Both Jobs &amp; Internships</option>
              <option value="job">Full-Time Jobs Only</option>
              <option value="internship">Internships Only</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Expected Salary / Stipend</label>
            <input
              type="text"
              value={formData.expectedSalary || ''}
              onChange={(e) => setFormData({ ...formData, expectedSalary: e.target.value })}
              placeholder="e.g. ₹14 LPA / ₹45k/mo"
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">LinkedIn URL</label>
            <div className="relative">
              <Linkedin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={formData.linkedinUrl || ''}
                onChange={(e) => setFormData({ ...formData, linkedinUrl: e.target.value })}
                className="w-full pl-8 pr-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">GitHub URL</label>
            <div className="relative">
              <Github className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={formData.githubUrl || ''}
                onChange={(e) => setFormData({ ...formData, githubUrl: e.target.value })}
                className="w-full pl-8 pr-3 py-2 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
              />
            </div>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#64748B] mb-1">Career Objective</label>
            <textarea
              rows={2}
              value={formData.careerObjective || ''}
              onChange={(e) => setFormData({ ...formData, careerObjective: e.target.value })}
              className="w-full p-3 rounded-xl text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Skills, Preferred Roles, Locations, Interests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="saas-card rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#172033] dark:text-white">Technical Skills</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
              placeholder="Add skill (e.g. Docker, TypeScript)"
              className="flex-1 px-3 py-2 rounded-xl text-xs sm:text-sm bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
            />
            <button
              type="button"
              onClick={addSkill}
              className="px-4 py-2 rounded-xl bg-[#5145E5] text-white text-xs font-bold cursor-pointer"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {formData.skills.map((sk) => (
              <span
                key={sk}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200"
              >
                {sk}
                <button
                  type="button"
                  onClick={() => setFormData((p) => ({ ...p, skills: p.skills.filter((s) => s !== sk) }))}
                  className="text-[#64748B] hover:text-rose-600 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="saas-card rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#172033] dark:text-white">
            Preferred Roles, Locations &amp; Career Interests
          </h2>

          {/* Preferred Roles */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder="Preferred role (e.g. Frontend Developer)"
                className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => addListTag('preferredRoles', newRole, () => setNewRole(''))}
                className="px-3 py-1.5 rounded-xl bg-[#06B6D4] text-white text-xs font-bold cursor-pointer"
              >
                +Role
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(formData.preferredRoles || []).map((r) => (
                <span key={r} className="text-xs px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-[#5145E5] dark:text-indigo-300 font-semibold flex items-center gap-1">
                  {r}
                  <button type="button" onClick={() => setFormData((p) => ({ ...p, preferredRoles: (p.preferredRoles || []).filter((x) => x !== r) }))}>×</button>
                </span>
              ))}
            </div>
          </div>

          {/* Preferred Locations */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Preferred location (e.g. Remote, Bengaluru)"
                className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => addListTag('preferredLocations', newLocation, () => setNewLocation(''))}
                className="px-3 py-1.5 rounded-xl bg-[#06B6D4] text-white text-xs font-bold cursor-pointer"
              >
                +Location
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(formData.preferredLocations || []).map((loc) => (
                <span key={loc} className="text-xs px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-[#06B6D4] dark:text-teal-300 font-semibold flex items-center gap-1">
                  {loc}
                  <button type="button" onClick={() => setFormData((p) => ({ ...p, preferredLocations: (p.preferredLocations || []).filter((x) => x !== loc) }))}>×</button>
                </span>
              ))}
            </div>
          </div>

          {/* Career Interests */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={newInterest}
                onChange={(e) => setNewInterest(e.target.value)}
                placeholder="Career interest (e.g. Fintech, AI Systems)"
                className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => addListTag('careerInterests', newInterest, () => setNewInterest(''))}
                className="px-3 py-1.5 rounded-xl bg-[#5145E5] text-white text-xs font-bold cursor-pointer"
              >
                +Interest
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(formData.careerInterests || []).map((ci) => (
                <span key={ci} className="text-xs px-2.5 py-1 rounded-lg bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-slate-200 flex items-center gap-1">
                  {ci}
                  <button type="button" onClick={() => setFormData((p) => ({ ...p, careerInterests: (p.careerInterests || []).filter((x) => x !== ci) }))}>×</button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Resume Upload & Text Indexing */}
      <div className="saas-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#5145E5]" />
              <span>Resume Document &amp; Semantic Index</span>
            </h2>
            <p className="text-xs text-[#64748B]">
              Uploaded resume text feeds both the TF-IDF Recommendation Engine and CareerOrbit AI Resume Analyzer.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor={resumeInputId}
              className="px-3.5 py-2 rounded-xl bg-[#F7F8FF] dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700 text-xs font-bold text-[#172033] dark:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#5145E5]" />
              <span>{resumeFilename ? `File: ${resumeFilename}` : 'Upload Resume File'}</span>
            </label>
            <input id={resumeInputId} type="file" accept=".pdf,.doc,.docx,.txt,.md" onChange={handleResumeFileSelect} className="hidden" />
            <button
              type="button"
              onClick={handleSyncResumeOnly}
              className="px-3.5 py-2 rounded-xl bg-[#06B6D4] text-white text-xs font-bold cursor-pointer"
            >
              Sync Resume Now
            </button>
          </div>
        </div>

        <textarea
          rows={5}
          value={resumeDraftText}
          onChange={(e) => setResumeDraftText(e.target.value)}
          placeholder="Paste or edit your extracted resume text for semantic TF-IDF matching..."
          className="w-full p-3.5 rounded-xl text-xs font-mono bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-700 text-[#172033] dark:text-white"
        />
      </div>

      {/* Education Details */}
      <div className="saas-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#06B6D4]" />
            <span>Education History</span>
          </h2>
          <button
            type="button"
            onClick={addEducation}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#5145E5] bg-indigo-50 dark:bg-indigo-950/50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Education</span>
          </button>
        </div>

        <div className="space-y-3">
          {(formData.educationList || []).map((edu, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
              <input
                type="text"
                placeholder="Institution"
                value={edu.institution}
                onChange={(e) => {
                  const list = [...(formData.educationList || [])];
                  list[idx] = { ...list[idx], institution: e.target.value };
                  setFormData({ ...formData, educationList: list });
                }}
                className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Degree (e.g. B.Tech)"
                value={edu.degree}
                onChange={(e) => {
                  const list = [...(formData.educationList || [])];
                  list[idx] = { ...list[idx], degree: e.target.value };
                  setFormData({ ...formData, educationList: list });
                }}
                className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Field of Study"
                value={edu.fieldOfStudy || ''}
                onChange={(e) => {
                  const list = [...(formData.educationList || [])];
                  list[idx] = { ...list[idx], fieldOfStudy: e.target.value };
                  setFormData({ ...formData, educationList: list });
                }}
                className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
              />
              <input
                type="text"
                placeholder="Year / CGPA"
                value={`${edu.graduationYear}${edu.score ? ` · ${edu.score}` : ''}`}
                onChange={(e) => {
                  const [yr, sc] = e.target.value.split('·').map((s) => s.trim());
                  const list = [...(formData.educationList || [])];
                  list[idx] = { ...list[idx], graduationYear: yr || '', score: sc || '' };
                  setFormData({ ...formData, educationList: list });
                }}
                className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() =>
                  setFormData((p) => ({
                    ...p,
                    educationList: (p.educationList || []).filter((_, i) => i !== idx),
                  }))
                }
                className="text-rose-600 hover:bg-rose-50 p-2 rounded-lg justify-self-end cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Experience & Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="saas-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#5145E5]" />
              <span>Experience</span>
            </h2>
            <button
              type="button"
              onClick={addExperience}
              className="text-xs font-bold text-[#5145E5] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          {(formData.experience || []).map((exp, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Role"
                  value={exp.role}
                  onChange={(e) => {
                    const list = [...(formData.experience || [])];
                    list[idx] = { ...list[idx], role: e.target.value };
                    setFormData({ ...formData, experience: list });
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
                />
                <input
                  type="text"
                  placeholder="Company"
                  value={exp.company}
                  onChange={(e) => {
                    const list = [...(formData.experience || [])];
                    list[idx] = { ...list[idx], company: e.target.value };
                    setFormData({ ...formData, experience: list });
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
                />
                <input
                  type="text"
                  placeholder="Duration"
                  value={exp.duration}
                  onChange={(e) => {
                    const list = [...(formData.experience || [])];
                    list[idx] = { ...list[idx], duration: e.target.value };
                    setFormData({ ...formData, experience: list });
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Impact & key deliverables..."
                value={exp.description}
                onChange={(e) => {
                  const list = [...(formData.experience || [])];
                  list[idx] = { ...list[idx], description: e.target.value };
                  setFormData({ ...formData, experience: list });
                }}
                className="w-full p-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
              />
            </div>
          ))}
        </div>

        <div className="saas-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-[#06B6D4]" />
              <span>Projects</span>
            </h2>
            <button
              type="button"
              onClick={addProject}
              className="text-xs font-bold text-[#06B6D4] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          {(formData.projects || []).map((proj, idx) => (
            <div key={idx} className="p-3.5 rounded-xl bg-[#F7F8FF] dark:bg-slate-900 border border-[#E7E9F4] dark:border-slate-800 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Project Title"
                  value={proj.title}
                  onChange={(e) => {
                    const list = [...(formData.projects || [])];
                    list[idx] = { ...list[idx], title: e.target.value };
                    setFormData({ ...formData, projects: list });
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
                />
                <input
                  type="text"
                  placeholder="Tech Stack"
                  value={proj.techStack}
                  onChange={(e) => {
                    const list = [...(formData.projects || [])];
                    list[idx] = { ...list[idx], techStack: e.target.value };
                    setFormData({ ...formData, projects: list });
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Project summary..."
                value={proj.description}
                onChange={(e) => {
                  const list = [...(formData.projects || [])];
                  list[idx] = { ...list[idx], description: e.target.value };
                  setFormData({ ...formData, projects: list });
                }}
                className="w-full p-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-[#E7E9F4] dark:border-slate-700"
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};

import React, { useState } from 'react';
import { X, Sparkles, Printer, Plus, Trash2, CheckCircle, FileText } from 'lucide-react';
import { ResumeData, CandidateProfile } from '../types';

interface ResumeBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateProfile: CandidateProfile;
  onSyncSkillsWithProfile: (skills: string[]) => void;
}

export const ResumeBuilderModal: React.FC<ResumeBuilderModalProps> = ({
  isOpen,
  onClose,
  candidateProfile,
  onSyncSkillsWithProfile,
}) => {
  const [resumeData, setResumeData] = useState<ResumeData>({
    fullName: candidateProfile.name || 'Kushagra Aggarwal',
    email: candidateProfile.email || 'kushagra.tech@example.com',
    phone: candidateProfile.phone || '+91 98765 43210',
    github: 'github.com/kushagra-cyber',
    linkedin: 'linkedin.com/in/kushagra-aggarwal',
    portfolio: 'kushagra-portfolio.dev',
    summary: 'Pre-final year Computer Science student skilled in full-stack engineering, React, TypeScript, and applied Machine Learning models. Proven track record building high-performance web systems and AI recommendation engines.',
    education: [
      {
        institution: 'Indian Institute of Technology / Tech Institute',
        degree: 'B.Tech in Computer Science & Engineering',
        year: '2023 - 2027',
        score: 'CGPA: 8.9 / 10',
      },
    ],
    experience: [
      {
        company: 'Campus Placement & Tech Cell',
        role: 'Technical Lead & Full Stack Developer',
        duration: 'Aug 2024 - Present',
        highlights: [
          'Engineered a centralized student internship placement portal handling 2,500+ active applicant records.',
          'Integrated automated resume keyword analysis and skill affinity vector matching.',
          'Maintained sub-200ms API response latency on PostgreSQL database queries.',
        ],
      },
    ],
    projects: [
      {
        title: 'Job/Internship Portal with AI Recommendation System',
        techStack: 'React, TypeScript, Tailwind CSS, Gemini AI, Vector Matching',
        description: 'Architected a production-grade career platform with deep navy gradient aesthetics, transparent Indian INR stipend listings, and real-time skill gap analysis.',
      },
      {
        title: 'Distributed Transaction Processing Gateway',
        techStack: 'Node.js, Redis, Docker, PostgreSQL',
        description: 'Simulated high-concurrency payment ledger managing idempotent event transactions with dead-letter queue recovery.',
      },
    ],
    skills: [...candidateProfile.skills],
  });

  const [activeSkillInput, setActiveSkillInput] = useState('');
  const [syncedSuccess, setSyncedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleAddSkill = () => {
    if (!activeSkillInput.trim()) return;
    const trimmed = activeSkillInput.trim();
    if (!resumeData.skills.includes(trimmed)) {
      setResumeData({
        ...resumeData,
        skills: [...resumeData.skills, trimmed],
      });
    }
    setActiveSkillInput('');
  };

  const handleRemoveSkill = (skill: string) => {
    setResumeData({
      ...resumeData,
      skills: resumeData.skills.filter((s) => s !== skill),
    });
  };

  const handleSyncToPortal = () => {
    onSyncSkillsWithProfile(resumeData.skills);
    setSyncedSuccess(true);
    setTimeout(() => setSyncedSuccess(false), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-slate-700 rounded-3xl shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50/70 dark:bg-blue-600/20 border border-[#E2E8F0] dark:border-blue-500/40 flex items-center justify-center text-[#4F46E5] dark:text-blue-400 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
                ATS-Optimized Resume Builder
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50/70 text-[#4F46E5] dark:bg-blue-950 dark:text-cyan-300 border border-[#E2E8F0] dark:border-blue-500/30 font-medium">
                  Live Preview
                </span>
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Custom-tailor your credentials and sync competencies directly with the AI recommendation engine.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSyncToPortal}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
                syncedSuccess
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#4F46E5] hover:bg-blue-700 text-white'
              }`}
            >
              {syncedSuccess ? <CheckCircle className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{syncedSuccess ? 'Synced to AI Engine!' : 'Sync Skills to AI Match'}</span>
            </button>

            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-indigo-50/70 hover:bg-blue-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#4F46E5] dark:text-slate-200 border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Print or export as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#4F46E5] dark:text-cyan-400" />
              <span>Print / PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#64748B] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors ml-2 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body: Split view (Editor on left, Live ATS Preview on right) */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] dark:divide-slate-800">
          
          {/* Left Column: Form Fields */}
          <div className="lg:col-span-6 p-6 space-y-6 bg-white dark:bg-transparent">
            <div className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
              Personal & Contact Information
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#64748B] dark:text-slate-400 mb-1">Full Name</label>
                <input
                  type="text"
                  value={resumeData.fullName}
                  onChange={(e) => setResumeData({ ...resumeData, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <div>
                <label className="block text-[#64748B] dark:text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  value={resumeData.email}
                  onChange={(e) => setResumeData({ ...resumeData, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <div>
                <label className="block text-[#64748B] dark:text-slate-400 mb-1">Phone</label>
                <input
                  type="text"
                  value={resumeData.phone}
                  onChange={(e) => setResumeData({ ...resumeData, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <div>
                <label className="block text-[#64748B] dark:text-slate-400 mb-1">GitHub / Portfolio</label>
                <input
                  type="text"
                  value={resumeData.github}
                  onChange={(e) => setResumeData({ ...resumeData, github: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Professional Executive Summary</label>
              <textarea
                rows={3}
                value={resumeData.summary}
                onChange={(e) => setResumeData({ ...resumeData, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-xs text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            {/* Technical Skills Editor */}
            <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#4F46E5]">
                  Key Technical Competencies
                </label>
                <span className="text-[11px] text-[#64748B]">
                  {resumeData.skills.length} skills added
                </span>
              </div>

              <div className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  placeholder="Add skill (e.g. Next.js, AWS, PyTorch)"
                  value={activeSkillInput}
                  onChange={(e) => setActiveSkillInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-xs text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="px-3 py-1.5 rounded-xl bg-[#4F46E5] hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-xl bg-[#F8FAFC] dark:bg-slate-950/70 border border-[#E2E8F0] dark:border-slate-800">
                {resumeData.skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50/70 text-[#4F46E5] border border-[#E2E8F0] text-xs font-medium"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      className="hover:text-red-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Featured Projects Highlight */}
            <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
                Key Capstone Project
              </div>
              <div className="space-y-2 text-xs">
                <input
                  type="text"
                  value={resumeData.projects[0]?.title || ''}
                  onChange={(e) => {
                    const updated = [...resumeData.projects];
                    updated[0].title = e.target.value;
                    setResumeData({ ...resumeData, projects: updated });
                  }}
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
                  placeholder="Project Title"
                />
                <input
                  type="text"
                  value={resumeData.projects[0]?.techStack || ''}
                  onChange={(e) => {
                    const updated = [...resumeData.projects];
                    updated[0].techStack = e.target.value;
                    setResumeData({ ...resumeData, projects: updated });
                  }}
                  className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 text-[#1E293B] dark:text-white focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-blue-500/15"
                  placeholder="Tech Stack Used"
                />
              </div>
            </div>

          </div>

          {/* Right Column: Live ATS-Formatted Document Sheet */}
          <div className="lg:col-span-6 p-6 bg-[#F8FAFC] dark:bg-slate-950 flex flex-col justify-start">
            <div className="text-xs text-[#64748B] dark:text-slate-400 uppercase tracking-wider font-semibold mb-3 flex items-center justify-between">
              <span>Standard ATS-Engineered Sheet</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">Pass Rate: 98%</span>
            </div>

            {/* Resume Sheet container */}
            <div 
              id="printable-resume" 
              className="bg-white text-slate-900 p-8 rounded-xl shadow-xl text-left font-sans text-xs leading-relaxed max-w-full"
            >
              {/* Header */}
              <div className="text-center pb-4 border-b border-slate-300">
                <h1 className="text-xl font-bold tracking-tight text-slate-950 uppercase mb-1">
                  {resumeData.fullName}
                </h1>
                <div className="text-[11px] text-slate-600 flex flex-wrap items-center justify-center gap-2">
                  <span>{resumeData.email}</span>
                  <span>·</span>
                  <span>{resumeData.phone}</span>
                  <span>·</span>
                  <span>{resumeData.github}</span>
                </div>
              </div>

              {/* Summary */}
              <div className="py-3 border-b border-slate-200">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1">
                  Professional Summary
                </h2>
                <p className="text-[11px] text-slate-700 leading-normal">
                  {resumeData.summary}
                </p>
              </div>

              {/* Technical Skills */}
              <div className="py-3 border-b border-slate-200">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1.5">
                  Technical Core Competencies
                </h2>
                <div className="text-[11px] text-slate-800 leading-normal">
                  <span className="font-semibold text-slate-900">Core Proficiencies: </span>
                  {resumeData.skills.join(', ')}
                </div>
              </div>

              {/* Experience */}
              <div className="py-3 border-b border-slate-200">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-2">
                  Relevant Experience
                </h2>
                {resumeData.experience.map((exp, idx) => (
                  <div key={idx} className="mb-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-950">{exp.role}</span>
                      <span className="text-slate-500 font-mono text-[10px]">{exp.duration}</span>
                    </div>
                    <div className="text-[10px] font-semibold text-slate-700 mb-1">{exp.company}</div>
                    <ul className="list-disc list-inside text-[10px] text-slate-700 space-y-0.5">
                      {exp.highlights.map((h, hIdx) => (
                        <li key={hIdx}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Projects */}
              <div className="py-3 border-b border-slate-200">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1.5">
                  Key Technical Projects
                </h2>
                {resumeData.projects.map((proj, idx) => (
                  <div key={idx} className="mb-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-950">{proj.title}</span>
                      <span className="text-slate-600 text-[10px] font-mono">{proj.techStack}</span>
                    </div>
                    <p className="text-[10px] text-slate-700 mt-0.5">{proj.description}</p>
                  </div>
                ))}
              </div>

              {/* Education */}
              <div className="pt-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-1">
                  Education & Credentials
                </h2>
                {resumeData.education.map((edu, idx) => (
                  <div key={idx} className="flex items-center justify-between text-[11px]">
                    <div>
                      <span className="font-bold text-slate-950">{edu.degree}</span>
                      <span className="text-slate-600 block text-[10px]">{edu.institution}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 font-mono text-[10px]">{edu.year}</span>
                      <span className="text-emerald-700 font-semibold block text-[10px]">{edu.score}</span>
                    </div>
                  </div>
                ))}
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
};

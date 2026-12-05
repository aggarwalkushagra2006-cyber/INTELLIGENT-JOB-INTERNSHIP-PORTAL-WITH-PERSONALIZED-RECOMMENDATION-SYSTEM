# CareerOrbit AI — Career Intelligence & Recruitment Platform

Full-stack AI-powered Job & Internship Portal built with **React 19, TypeScript, Vite, Tailwind CSS v4, Express, SQLite (`sql.js`), Recharts, and `@google/genai`**.

## Key Capabilities

- **Candidate Portal**: Dashboard with career progress, personalized insights, recent activity feed, live upcoming interview countdowns, Jobs & Internships search, Saved Opportunities, ATS Resume Builder, Profile & Skills Readiness, and AI Copilot chat.
- **Explainable AI Recommendation Engine**: Backend 3-signal hybrid scorer combining Skill Vector Overlap (45%), TF-IDF Semantic Cosine Similarity (35%), and Preference Alignment (20%).
- **AI Resume Intelligence**: Upload `.txt`/`.md` resumes or paste text for weighted ATS compatibility scoring, section analysis, matched/missing keywords, job-description matching, saved history, and optional live Gemini deep review.
- **AI Mock Interview Studio**: Technical, HR, and Mixed practice sessions with role-based questions, hints, rubric evaluation, optional live Gemini generation/evaluation, and persistent session history.
- **AI Career Roadmap**: Target role selection with Beginner, Intermediate, and Advanced stages, milestone projects, estimated hours, skill completion tracking, and direct profile sync.
- **Smart Skill Gap Analysis**: Benchmark profile skills against all roles, a category, or a specific listing with Recharts readiness charts, prioritized missing skills, estimated match lift, and one-click Add to Profile.
- **Advanced Application Tracking**: Visual 5-step progress timeline, status audit history, Recharts pipeline analytics, interview scheduling, and persistent follow-up reminders.
- **Smart Job Alerts**: Saved search alert rules with live matching role counts, expandable previews, manual alert scan, upcoming deadline tracker, and persisted notification preferences.
- **Salary & Stipend Insights**: Real-time compensation aggregations from active portal listings by category, location, work mode, and experience level.
- **Recruiter & Company Portal**: Dedicated role-based workspace with company registration, company profile management, job/internship posting with duplicate warnings, applicant management, candidate profile inspection (scoped to applicants of that company), status updates, and direct interview scheduling.
- **Verified Opportunity System & Admin Console**: Verified company badges (`BadgeCheck`), admin verification toggle, suspicious listing reports, duplicate opportunity detection, expiry sweep (`Check Expired`), and 30-day listing renewal.

## Running Locally (Windows 11 / macOS / Linux)

1. Install dependencies:
   ```bash
   npm install
   ```
2. (Optional) Copy `.env.example` to `.env` and configure:
   - `GEMINI_API_KEY` — enables live Gemini AI enhancements (without it, deterministic backend engines work fully and explicit Gemini calls return HTTP `503`).
   - `ADMIN_PASSCODE` — protects first-run administrator setup.
   - `APP_URL` — application base URL (defaults to `http://localhost:3000`).
3. Start the full-stack server on port `3000`:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Account Roles & Quick Demo Access

- **Candidate Demo**: Click **Demo Candidate Workspace** on the Sign In screen.
- **Recruiter Demo**: Click **Demo Recruiter Workspace (Razorpay)** on the Sign In screen, or register a new company under the **Recruiter** tab (new companies start pending admin verification).
- **Administrator**: Open **Admin Portal** from the Sign In header to complete first-run admin setup or sign in.

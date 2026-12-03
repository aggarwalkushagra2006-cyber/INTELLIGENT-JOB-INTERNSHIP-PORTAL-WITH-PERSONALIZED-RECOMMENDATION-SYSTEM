# CareerOrbit AI — Job & Internship Portal with Personalized Recommendation System

A full-stack SaaS Career & Internship Portal powered by Express, Vite + React + TypeScript, persistent SQLite (`sql.js`), a 3-signal AI Recommendation Engine, and server-side Gemini AI career intelligence.

---

## Running on Windows 11 in Visual Studio Code

### 1. Prerequisites
- **Node.js**: Version 20.x or higher (includes `npm`)

### 2. Install Dependencies
Open the project folder in VS Code's integrated terminal and run:
```bash
npm install
```

### 3. Configure Environment Variables (`.env`)
Copy `.env.example` to `.env` in the project root:
```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key_here
# Optional: set an admin setup passcode if you want to restrict first-run admin account creation
ADMIN_PASSCODE=
```
- The portal starts and runs completely without `GEMINI_API_KEY` (candidate auth, jobs, internships, 3-signal AI recommendations, applications, interviews, and admin management all work out of the box).
- Adding `GEMINI_API_KEY` activates the live **AI Copilot Chat**, **Resume Analyzer**, **JD Match Scorer**, and **AI Interview Prep** endpoints (`/api/ai/*`).

### 4. Start the Full-Stack Development Server
Run a single command to start both the Express API backend and the Vite React frontend on port `3000`:
```bash
npm run dev
```
Open in your browser:
```text
http://localhost:3000
```

### 5. Production Build & Start
```bash
npm run build
npm start
```

---

## Core Architecture & Features

1. **Authentication & Role-Based Access**
   - Candidate Registration, Sign In, Password Reset (`scrypt` password hashing + `HttpOnly` cookie & Bearer session tokens), and one-click Demo Candidate access.
   - First-Run Admin Setup & Admin Sign In (zero hardcoded admin passwords).
2. **Database-Backed Portal (`data/careerorbit.db`)**
   - Persistent SQLite database (`sql.js`) with 18 normalized tables covering users, sessions, password resets, profiles, skills, education, companies, separate jobs and internships, applications with audit history, saved bookmarks, recommendations, admins, reported opportunities, interviews, and notifications.
3. **3-Signal AI Recommendation Engine**
   - Computes and persists match scores using:
     `0.45 * Skill Vector Overlap + 0.35 * TF-IDF Semantic Cosine Similarity + 0.20 * User Preference Alignment`
   - Outputs match percentages, matched & missing skills, upskilling advice, and plain-language match explanations.
4. **Candidate Workspace**
   - Live database-driven Dashboard with charts, stats, recent opportunities, and Interview Countdown Timers.
   - Dedicated **Jobs** and **Internships** explorers with search, multi-filter, sort, Load More pagination, full Details view, Report Opportunity, and Resume Upload application modal.
   - **Interview Scheduler** with slot confirmation, rescheduling, `.ics` calendar export, and company/role-aware **Preparation Tips**.
   - **ATS Resume Builder**, **Profile Management** (with photo & resume text indexing), and **Light / Dark Theme** toggle (`#F8FAFC` default SaaS light mode).
5. **Admin Console**
   - Platform analytics charts, Jobs/Internships/Companies CRUD, Application status workflow updates, User management, and Reported Opportunity resolution.

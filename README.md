# JobHunt Radar

An automated job-hunting backend, multi-source fetcher, company intelligence dashboard, and Gmail-connected application tracker built with **Next.js 15 (App Router)**, **Firebase Firestore**, **Google Gmail API (read-only)**, and **Vercel Cron**.

## Key Features

- **Automated Multi-Source Job Fetchers** (`src/lib/fetchers/index.ts`)
  - Direct public ATS feeds for trustworthy company career pages (**Greenhouse**, **Lever**, **Ashby**) configured in `/settings`.
  - **LinkedIn & JobsDB** support via Gmail job-alert ingestion + manual URL/JD import (avoids anti-bot/ToS breakage).
  - Cross-source deduplication merging duplicate roles into one card and preferring direct company links.
- **Weighted Profile Matching & Red-Flag Detection** (`src/lib/matching.ts`)
  - Scores roles against your **skills (42%)**, **career path & keywords (25%)**, **experience (23%)**, and **education (10%)**.
  - Upload a resume or LinkedIn PDF export on `/profile` to extract skills and automatically re-score jobs.
  - Highlights JD red flags (*"fast-paced"*, *"wear many hats"*, *"salary commensurate"*) and **ghost-job risk** (60+ days old).
- **Salary Estimation & Company Intelligence** (`src/lib/intel.ts`)
  - Displays listed salary ranges or estimates undisclosed pay with confidence levels (`high` / `medium` / `low`).
  - Company dossiers cover country, industry, fame score, working culture, environment, toxic manager signals, benefits/wellbeing, OT culture, pros/cons, and quick links to Glassdoor/Reddit/Google.
  - Optional **Gemini AI enrichment** (`GEMINI_API_KEY`) upgrades cached company intel & salary estimates on demand.
- **Gmail Sync & Auto-Pipeline** (`src/lib/gmail/`)
  - Connects via Google OAuth 2.0 with **read-only** `gmail.readonly` scope.
  - Tokens are encrypted with **AES-256-GCM** before saving to Firestore.
  - Automatically captures and classifies: `applied`, `assessment`, `interview`, `offer`, `rejected`, `update`, and `job_alert`.
  - Matches emails to tracked applications and advances the Kanban board (`/pipeline`) automatically, while keeping a full timeline log.
- **Zero-Config Preview Mode**
  - Runs immediately with realistic seed data (`.data/store.json` locally) before Firebase or Google OAuth credentials are added.

## Architecture

```text
vercel.json (Cron)
  ├── GET /api/cron/fetch-jobs   (daily)         → Greenhouse / Lever / Ashby fetchers → dedupe → score → Firestore
  └── GET /api/cron/sync-gmail   (every 2 hours) → Gmail API (readonly) → classifier → auto-update Pipeline

UI Pages (App Router)
  ├── /              Job Matches Feed (ranked, filtered, manual import, run fetcher)
  ├── /jobs/[id]     Job Detail, Match Breakdown, Salary Estimate & Company Intel
  ├── /pipeline      Kanban Application Tracker (with Gmail timeline drawer)
  ├── /gmail         Gmail Sync Center (OAuth, manual sync, interactive classifier tester)
  ├── /profile       Profile, Education, LinkedIn URL & Resume Upload
  └── /settings      Keywords, Industries, Salary Floor, Company Watchlist & Fetch Logs
```

## Deploy to Vercel

1. Import this GitHub repository in [Vercel](https://vercel.com/new).
2. Add the environment variables from `.env.example`:
   - `NEXT_PUBLIC_APP_URL` — your Vercel domain (e.g. `https://jobhunt-radar.vercel.app`)
   - `CRON_SECRET` — random secret string (Vercel Cron sends it automatically)
   - `TOKEN_ENCRYPTION_KEY` — 32+ char secret for encrypting Gmail tokens
3. Deploy! Vercel automatically schedules the cron jobs defined in `vercel.json`.

## Connect Firebase Firestore (Cloud Storage)

1. Create a Firebase project and enable **Cloud Firestore** in native mode.
2. Go to **Project Settings → Service Accounts → Generate new private key**.
3. Copy these values into Vercel Environment Variables:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY` *(keep the `\n` newlines)*

Collections created automatically: `meta/profile`, `meta/settings`, `jobs`, `applications`, `captured_emails`, `fetch_logs`, `integrations/gmail`.

## Connect Gmail (Read-Only Application Tracking)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create/select a project.
2. Enable the **Gmail API**.
3. Configure the **OAuth consent screen** (External → Testing → add your Gmail address as a Test User).
4. Create **Credentials → OAuth 2.0 Client ID (Web application)**:
   - Authorized redirect URI:
     - Local: `http://localhost:3000/api/auth/gmail/callback`
     - Production: `https://YOUR-VERCEL-DOMAIN/api/auth/gmail/callback`
5. Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` to Vercel env vars.
6. Visit `/gmail` and click **Connect Gmail Account**.

## Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

Visit `http://localhost:3000`.

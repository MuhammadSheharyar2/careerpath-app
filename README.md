# CareerPath — Smart Career Guidance & University Recommendation System

CareerPath helps intermediate students in Pakistan (FSc, ICS, I.Com, A-Levels) choose a career and a university.
It combines **academic marks, a career assessment, skills, parent preferences, budget, merit and location** into
recommendations that are **explained step by step** — every percentage comes from a documented formula
(see [the methodology page](src/pages/legal.jsx) at `/methodology`).

HCI semester project · Web app + Android app from one React codebase · Supabase backend.

## Features

| Module | What it does |
|---|---|
| Landing & auth | Landing page; student / parent registration (confirm password, strength meter, student profile details); login with role tabs; Google sign-in; forgot / reset password; protected, role-based routes |
| Student dashboard | Next step, academic %, assessment status, saved universities, skill readiness, profile completion, top careers, recent activity, quick actions |
| Academic records | Matric / Intermediate by group (Pre-Med, Pre-Eng, ICS, I.Com…), subject-wise marks, automatic percentages, validation (obtained ≤ total), DMC scanning (free OCR on-device or optional AI) with review before saving |
| Career assessment | 13 questions (interests, subjects, problem solving, environment, personality, ambitions, specialisation), progress bar, previous/next, answer review, submit confirmation, auto-save |
| Recommendations | Score breakdown per factor, matching answers, key-subject strengths, areas to improve, admission eligibility shown **separately** from suitability |
| Career comparison | 2–3 careers side by side: education, subjects, skills, job roles, scope |
| Parent module | Parent account, secure child linking (private code, attempt limit, regenerate, unlink), plain-language questionnaire (fields, budget, city, hostel, max fee), parent dashboard |
| Universities | Alias-aware search (FAST = FAST-NUCES = NUCES = full name), filters (city, public/private, degree, fee, merit, hostel, field), scored recommendations (program, merit, budget, city, hostel), save/shortlist, sample-data labels |
| Skill gap & progress | Roadmap skills per career, learning topics, free resources, Not started / In progress / Completed tracking, readiness score |
| Admin | Statistics & progress funnel, users & roles, universities (incl. aliases, verified/sample status), careers, assessment questions |
| Extras | CV & skills, old test results, free timed mock tests, 8 interface languages |

## Technology

React 18 + Vite 5 · React Router 6 · plain CSS design system (`src/styles.css`) · lucide-react icons ·
Supabase (PostgreSQL, Auth, Row Level Security) · Capacitor 8 (Android, target SDK 36) · Vercel · GitHub Actions · Vitest.

## Project structure

```
src/
  App.jsx              routes, route guards (Private / PublicOnly / roles), lazy loading
  main.jsx             providers, Android back button, status bar, keyboard, offline banner
  components/ui.jsx    design-system components: app shell, nav, buttons, fields, toasts, dialogs, states
  lib/auth.jsx         session, profile, parent's linked children, password recovery
  lib/data.js          all Supabase reads/writes (one place)
  lib/recommend.js     scoring: careers, admission, universities, skill gap (pure functions, unit-tested)
  lib/search.js        normalised university search with aliases
  lib/scan*.js         DMC / CV OCR
  pages/               landing, auth, dashboard, student, careers, universities, skills, account, admin, extras, legal
supabase/              schema.sql, seed.sql, migration-002…009 (run in order)
android/               native Android project (Capacitor)
assets/                icon + splash sources (npm run android:assets)
tests/                 Vitest unit tests
api/scan.js            optional Vercel function for AI scanning (needs ANTHROPIC_API_KEY)
```

## Local development

```powershell
npm install
copy .env.example .env      # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev                 # http://localhost:5173
npm test                    # unit tests
npm run build               # production build into dist/
```

## Environment variables

| Name | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env`, Vercel, GitHub secret | Project URL |
| `VITE_SUPABASE_ANON_KEY` | `.env`, Vercel, GitHub secret | Publishable/anon key — public by design, data is protected by RLS |
| `VITE_SITE_URL` | `.env.production` | Live site URL, used for email links from the Android app |
| `ANTHROPIC_API_KEY` | Vercel only (optional) | AI scanning. Without it the free on-device OCR is used |

Never put the Supabase **service-role** key in the frontend, `.env.production` or GitHub.

## Supabase setup

1. Create a project at supabase.com (or reuse the existing one).
2. SQL Editor → run, in order: `supabase/schema.sql`, `supabase/seed.sql`, `supabase/migration-002-cv-tests-mock.sql`,
   `supabase/migration-003-more-universities.sql`, `supabase/migration-004-v3.sql`,
   `supabase/migration-005-marks-integrity.sql`, `supabase/migration-006-marks-check-per-level.sql`,
   `supabase/migration-007-parent-questionnaire-parents-only.sql`, `supabase/migration-008-cv-details.sql`, `supabase/migration-009-university-photos.sql`.
   All scripts are idempotent and only add tables/columns/policies — they never delete user data.
3. Authentication → URL Configuration: Site URL = your Vercel URL; add redirect URLs
   `https://<your-app>.vercel.app/**`, `http://localhost:5173/**` and `com.careerpath.app://login-callback`.
4. Make yourself admin once (SQL Editor): `update profiles set role = 'admin', onboarded = true where email = 'you@example.com';`
   New users can never become admin by themselves (enforced by trigger + RLS).

### Security model (RLS)
Students read/write only their own rows; a parent reads a student's data only through `parent_links`
(created by `link_child()` with a 5-wrong-attempts-per-hour limit); catalog tables (careers, universities,
questions) are readable by signed-in users and writable only by admins; roles and link codes are protected by
the `protect_profile` trigger.

## Deployment (Vercel, automatic from GitHub)

The repository is connected to Vercel: every push to `main` builds (`npm run build` → `dist/`) and deploys.
If a build fails, Vercel keeps the previous production deployment live. Pull requests / other branches get
preview deployments. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel → Settings → Environment Variables.

## Android

The Android project is in `android/` (package `com.careerpath.app`, min SDK 24, target SDK 36).

**APK from GitHub (no local SDK needed):** Actions → *Build Android APK* → Run workflow → download the
`CareerPath-apk` artifact. Pushing a tag like `v3.0.0` also attaches the APK to a GitHub Release.

**Local build** (Android Studio / SDK + JDK 21 installed):
```powershell
npm run build
npx cap sync android
cd android; .\gradlew.bat assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```
Open in Android Studio with `npx cap open android`. Regenerate icons/splash from `assets/` with `npm run android:assets`.

**Signed release APK:** create a keystore (`keytool -genkey -v -keystore careerpath.jks -alias careerpath -keyalg RSA -keysize 2048 -validity 10000`),
then either create `android/keystore.properties` (storeFile, storePassword, keyAlias, keyPassword — git-ignored) and run
`gradlew.bat assembleRelease`, or add GitHub secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` and the workflow builds `CareerPath-release.apk`.

**Install the APK:** copy it to the phone, open it, allow "Install unknown apps" for your file manager.

## Testing the DMC scanner

`npm test` runs the parser/validation tests. With `npm run dev`, open the browser console and run
`(await import('/tests/ocr-benchmark.js')).runBenchmark()` to scan the 13 synthetic DMCs in `tests/fixtures/dmc`.
`/tests/mock-app.html?role=student` runs the app against an in-browser fake database (dev only).

## Limitations

- University fees and merit are **sample data** unless an admin marks a university *Verified*; always check official websites.
- Admission eligibility is an estimate from listed merit; entry tests and yearly merit lists decide real admission.
- The free OCR works best on flat, well-lit photos. Blurry photos are rejected or every mark is flagged; scanned marks are never saved without the student's confirmation. Urdu text and true perspective correction are not supported; the optional AI scanner needs a paid Anthropic API key (per-scan cost, a few PKR per image).
- Career catalogue covers 9 careers in 4 fields; admins can add more.

More setup detail (Google sign-in, screenshots): [GUIDE.md](GUIDE.md). Work log: [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md).

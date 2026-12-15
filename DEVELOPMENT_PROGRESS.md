# Development progress — CareerPath v3

Short log so work can continue in a new session without re-auditing.

## Decisions
- Base = original project (`careerpath-app` repo, tag v2.1). Reference project (Next.js, AI-driven) used only for ideas: readiness score, roadmap, dashboard layout. No code copied.
- Stack kept: React + Vite + Supabase + Capacitor + Vercel. Capacitor upgraded 6 → 8 (target SDK 36). Node 22+ required.
- Scoring is deterministic and documented (`src/lib/recommend.js`, `/methodology`). Removed v2's artificial "4 points between careers" spacing.
- Assessment questions moved to table `assessment_questions` (built-in list is the fallback). Answers are tagged with a field or career slug, so admin edits don't break scoring.
- `android/` is now committed (icons, splash, deep link, signing config) instead of being generated in CI.
- University data stays labelled "Sample data" until an admin verifies it.

## Done (v3)
Design system + responsive shell · landing · auth (confirm pw, reset flow) · student & parent dashboards · assessment review/confirm · explainable recommendations · compare 2–3 · alias search + uni scoring · skill gap & progress · admin careers/questions/users/universities · secure linking (attempt limit, regenerate, unlink) · migration-004 · Vitest (23 tests) · Android project + CI APK.

## Files touched
`src/components/ui.jsx`, `src/styles.css`, `src/App.jsx`, `src/main.jsx`, `src/lib/{auth,data,recommend,search}.js*`, all `src/pages/*`, `supabase/migration-004-v3.sql`, `tests/*`, `android/`, `assets/`, `.github/workflows/android-apk.yml`, `vercel.json`, `README.md`.

## Pending / needs the owner
- ~~Run migration-004~~ — applied 2026-12-15 via SQL editor; verified 13 questions, 44 universities with aliases, 9 roadmaps, existing 21 profiles untouched. Auth redirect URLs already include the Vercel, localhost and app deep-link URLs.
- Signed-in end-to-end test with test student and parent accounts (owner creates them; passwords kept outside the repo).
- Supabase Auth redirect URLs must include `https://careerpath-app-six.vercel.app/**` (for /reset-password).
- Release keystore + GitHub secrets for a signed release APK.

## Build status
`npm run build` ✔ · `npm test` ✔ (23/23) · Android debug APK built by GitHub Actions.

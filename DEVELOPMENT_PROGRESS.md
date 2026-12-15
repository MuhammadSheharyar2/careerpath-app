# Development progress — CareerPath v4 (DMC scanner + redesign)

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
v4: `src/components/{DmcScanner,art}.jsx`, `src/lib/{marks,dmcParse,imageProc,scan,scanParse}.js`, `api/scan.js`, `src/pages/{student,dashboard,landing,careers,universities}.jsx`, `src/components/ui.jsx`, `src/styles.css`, `supabase/migration-005-marks-integrity.sql`, `tests/{dmc.test.js,ocr-benchmark.js,mock-app.html,mock-backend.js,scanner-harness.jsx,fixtures/dmc}`, `scripts/make-dmc-fixtures.py`.

## Pending / needs the owner
- ~~Run migration-004~~ — applied 2026-12-15 via SQL editor; verified 13 questions, 44 universities with aliases, 9 roadmaps, existing 21 profiles untouched. Auth redirect URLs already include the Vercel, localhost and app deep-link URLs.
- Signed-in end-to-end test with test student and parent accounts (owner creates them; passwords kept outside the repo).
- Release keystore + GitHub secrets for a signed release APK.

## v4 — DMC scanner fix + premium redesign (2026-12-15)

### Scanner: issues and root causes
| Problem | Root cause | Fix |
|---|---|---|
| Wrong marks filled in silently | Old parser took "the highest number ≤ max" on a line, so a Part-I mark, code or year could become the obtained mark | `src/lib/dmcParse.js`: rebuilds table rows from word boxes, only reads numbers right of the subject name, uses the Max/Total header columns, never substitutes another number |
| Blurry/dark/tilted photos read badly | Tesseract got the raw photo; no preprocessing | `src/lib/imageProc.js` + `scan.js`: grayscale, contrast stretch, sharpen, adaptive threshold (Bradley), deskew (±10°), sideways/180° detection, safe paper crop; 3 variants OCR'd and the best kept |
| Bad photos gave confident garbage | No quality check | Blur score (Laplacian variance), dark/glare/uneven light/low contrast/low resolution warnings; too blurry → stop and ask for a new photo; blurry → every row marked "Check" |
| Fake certainty | OCR confidence ignored | Real Tesseract word confidence per row (High/Medium/Low) or "Not scored" |
| Bad marks saved | No review step; % counted missing marks as 0 and included invalid rows | `DmcScanner.jsx` review screen (original image, editable rows, add/remove, per-row status, explicit confirmation); `marks.js` validation; % from valid confirmed rows only; printed DMC totals kept separate |
| DB accepted impossible marks | No server-side check | `migration-005`: trigger rejects obtained > total, negative, total ≤ 0, missing, duplicates, level total ≠ subject sum |
| Applying a DMC kept old subjects | Merge instead of replace | DMC now replaces that level's marks and re-detects the group |
| AI reader | `ANTHROPIC_API_KEY` not set in Vercel (503) | Left off (paid). `api/scan.js` prompt/schema now forbid guessing digits and mark impossible rows illegible |

### Supabase
- `migration-005-marks-integrity.sql` applied 2026-12-15 (`update 5 (marks integrity) installed`). Adds `academic_records.dmc_details jsonb` and trigger `academic_marks_check` (BEFORE INSERT/UPDATE). Non-destructive: no rows changed.
- Trigger verified on a temp copy of the table: valid row accepted; 110/100, negative, total 0, missing mark, duplicate subject, total mismatch all rejected.
- Note: 3 existing (legacy) rows have `matric_obtained` ≠ sum of matric subjects. They are untouched; the trigger only checks rows when they are next saved, and the app recomputes totals on save.

### Redesign
Premium layer in `styles.css` (navy/royal blue/purple/teal gradients, glass bars, navy sidebar, card lift, page and scroll-reveal animations, reduced-motion respected). New `src/components/art.jsx` (inline SVG illustrations, field covers, university monograms — no unverified logos, CountUp, BarChart). Rewritten landing page and student/parent dashboards; career and university cards restyled.

### Tests
- `npm test`: 40/40 (17 new in `tests/dmc.test.js`).
- OCR benchmark (`tests/ocr-benchmark.js`, 13 synthetic watermarked DMCs from `scripts/make-dmc-fixtures.py`): **0 silent errors** — every wrong read is flagged; clear, rotated, tilted, glare, SSC, dark images read fully; very blurry rejected.
- Browser: scanner flow (preview → scan → review → fix 110/100 → confirm → apply → save) and all signed-in pages run against `tests/mock-app.html` (in-browser fake Supabase, dev only, never deployed); mobile 375px no overflow.

### First real DMC (BISE Peshawar SSC 2021, multi-part 9th/10th layout) — 2026-12-15
First run: 1 of 8 subjects, level read as Inter, 18 s (nothing wrong was marked OK). Root causes: parser assumed one max column (took 75, a part, as the total); "Pakistan" in the board heading read as a subject; "Intermediate" in the board's name and "ics" in "Physics" read as HSSC; grand total "1090-A1" not parsed; variant scoring then preferred an almost empty read.
Fixes: multi-part rule (obtained parts after the total column must add up to the obtained total), "In Words" column used as an independent check, heading lines ignored, board name ignored for level, grade-suffixed grand total, whole-table check (both printed grand totals must equal the row sums), "Certified that" name and enrollment no.
After: 8/8 subjects correct, Matric detected, 1090/1100 = 99.09%, 6 s. The photo is kept locally in `tests/fixtures/private/` (git-ignored, personal data). Synthetic benchmark: still 0 silent errors, 4 images improved.

### Remaining
- Test with more real DMC photos from other boards (one real Peshawar SSC tested so far).
- No true 4-corner perspective correction (deskew + crop only).
- Urdu text not read. PDFs need the paid AI reader.
- Real signed-in test with the owner's test accounts.

## Build status
`npm run build` ✔ · `npm test` ✔ (40/40) · no lint script configured · Android debug APK built by GitHub Actions.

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

## v5 — DMC scan → Academic Records sync + dark purple design (2026-12-15)

### Sync: root cause
Scanned marks were only an in-memory draft of the records form. Nothing was stored until the student pressed the page's "Save & Continue", which required every subject of the group, then navigated away. Also: subjects the parser did not recognise were dropped, an unclear exam level silently fell back to Matric, a rescan never asked before replacing saved marks, and on reload `rowsForGroup` reset a subject's total to the template total (Biology showed 146/100).

### Fixes
- Scanner "Save to my Matric/Intermediate record" saves that level straight to `academic_records` (same table, no new tables): `<level>_obtained/_total`, that level's subjects, `dmc_details[level]`. The other level's subjects and totals are kept as they are.
- Level unclear → no level selected, save disabled until the student picks one. Summary bar: subjects found, exam level and its source, rows to check.
- Already-saved level → "Replace your saved … marks?" dialog; Cancel writes nothing.
- Unknown subject rows are kept, flagged, and can be renamed with a subject list (datalist).
- Records page: "transferred … and saved" banner with View marks, Saved / Unsaved changes pill, invalid rows highlighted and excluded ("Not counted until corrected"), unobtained marks shown.
- Reload keeps each saved subject's own total; DMC-confirmed levels show only the DMC's subjects.
- `migration-006-marks-check-per-level.sql` (applied 2026-12-15, `update 6 … installed`): the level-total check runs only for a level whose subjects/total changed, so 3 legacy rows with old mismatched Matric totals can still save Inter. Per-subject checks unchanged.

### Tests run (mock backend + real fixtures)
1 real SSC DMC → Matric 1090/1100, 8 subjects, 99.1%, saved · 2 Inter DMC → Inter 868/1100, Matric unchanged · 3 banner text + saved state · 4 obtained > total excluded (CS 110/100 → 493/600, 82.17%, save blocked) · 5 live recalculation (Physics 150/250/146) · 6 unobtained shown · 7 reload keeps marks and totals · 8 rescan asks, Cancel = 0 writes, Replace = no duplicates · 9 Inter never overwrites Matric · 10 dashboard / universities / careers use the saved 78.9%. Unclear-level fixture (14) needs a manual choice. Vitest 41/41.

### Dark purple design
- `src/styles.css` v5 layer: #09090D / #15131B / #8B2BE2 / #A855F7 / #D946EF / #FFFFFF / #B8B4C2; no blue or cyan (checked with a computed-colour scan of every student, parent and admin page and the auth pages; only the official Google logo keeps its colours).
- Landing rebuilt from the reference: nav with scroll-aware highlight + mobile menu, hero, student illustration (SVG, no photo) with clickable badges, 5-feature strip, 3 steps, Ready CTA, careers/universities/about sections. No invented statistics ("50K+ students" left out; "50+ universities" corrected to 40+ — the database has 44).
- `tests/mock-backend.js` gained a dev-only admin user (`?role=admin`).

## v6 — parent-only questionnaire + CV builder (2026-12-15)
- **Parent questionnaire:** route `/parent-questionnaire` is `parent` only (`App.jsx`, `denied` message for students); removed from the student menu, profile list, dashboard step (now "Filled by your parent") and careers hint. `migration-007` (applied): insert/update on `parent_responses` only by a linked parent (`is_linked_parent_of`) with `filled_by = auth.uid()`; students keep read access (their recommendations use it). Verified on the real DB in a rolled-back transaction: student write rejected (0 rows), linked parent accepted, unlinked parent rejected and sees 0 rows.
- **CV builder:** `src/lib/cvParse.js` turns OCR text into blocks (personal, summary, education, experience, projects, skills, languages, certifications, achievements, interests); never invents data, reports `missing`/`uncertain`. `CvProfile` (`extras.jsx`): blocks editable, flags per block, confirm tick before save, "Replace your saved CV?" before overwriting, same file cached in sessionStorage (no second OCR), preview + Download PDF (browser print, no new dependency). `migration-008` (applied): `cv_profiles.details jsonb` (additive). Old columns still filled (education text, skills, interests, achievements) so scoring is unchanged.
- Tests: `tests/cv.test.js` (synthetic CV + count-only check of the owner's private sample, skipped when absent). Owner sample read on-device in ~6 s: all 9 present blocks filled, certifications reported missing, skills flagged (heading not readable). Private sample kept in `tests/fixtures/private/` (git-ignored).
- Not done: there was no preview/PDF before — added. AI reader (`/api/scan`) still off; with it on, only the old four CV fields are filled from AI output.

## v7 — PDF / Word uploads for DMC and CV, board details (2026-12-15)
- `src/lib/docRead.js` (new): file type from the file's bytes (PDF, DOCX, DOC, JPG, PNG, WebP; HEIC/empty/damaged/renamed files rejected with a message, 15 MB max); `.docx` via a small ZIP reader + `DecompressionStream` (tolerates bare `&`, damaged dash/bullet chars); `.doc` via a minimal OLE + Word piece-table reader (fallback: plain text runs); PDF via `pdfjs-dist` (lazy chunk) — text layer with word positions, or page render (~2600 px, white margins trimmed) → existing OCR. Tables → positioned words (`rowsToWords`) so the existing DMC parser keeps subject↔marks rows.
- `scan.js`: `readDmc` handles PDF (first 4 pages, best page wins) and Word; `scanDocument` (CV/tests) handles PDF/Word (`rawText` + `rawLayout`). AI reader still used first only when configured.
- `dmcParse.readDetails`: board recognised from the board line (KP, Punjab, Sindh, Balochistan, AJK, GB boards, FBISE, AKU-EB, Karachi boards), father's name, group; "Part I & II" = full certificate. Scanner review shows Father's name and Group.
- `cvParse.js`: Europass headings/sub-labels, headings wrapped over two lines, "Role – Company" + "City | dates", `•` lists, name fallback, unfilled templates detected (`template: true`, nothing filled). CV page accepts PDF/Word and picks the better reading order.
- Test documents: `tests/fixtures/docs/` (synthetic, made by `scripts/make-doc-fixtures.ps1` with Edge + Word). Private (git-ignored): owner's real SSC DMC as scanned PDF, Europass template, Pakistani ATS CV template.
- Results: synthetic HSSC DMC as text PDF, multi-page PDF (table on p.2), scanned PDF, .docx, .doc → 7/7 subjects and 868/1100 each. Owner's real SSC DMC as scanned PDF → Matric, 8/8 subjects, 1090/1100, plus 2 junk rows flagged (no marks, must be removed). Europass-style CV (PDF/.docx/.doc) and the Pakistani ATS .docx → all present blocks correct. Empty Europass template → refused. Word DMC → Academic Records: Inter saved 868/1100, Matric unchanged, asked before replacing. Vitest 56/56.
- Board samples: official board sites publish no specimen DMCs (searched BISE Peshawar/Lahore/Rawalpindi/Multan/Mardan/Bahawalpur, FBISE); only third-party uploads of real students' DMCs exist — not used (privacy). FBISE "certificate template" PDF could not be opened from this browser. So no real multi-board DMCs were tested except the owner's BISE Peshawar SSC.
- Limits: Urdu text not read (English OCR only); filled Europass PDFs from the official generator untested (only a synthetic one); scanned PDFs take ~10–40 s on a laptop.

## v8 — CV & Skills fixes, questionnaire fixes, no confidence badges (2026-12-15)
- **CV & Skills root cause:** the old keyword matcher (`scanParse.parseCvText`) used substring matching, so "academic" gave "Cad", "excellent" gave "Excel", "healthcare" gave "Health", and the CV page fell back to that list when no Skills section was found → imaginary skills. Fixed: whole-word `hasKeyword`; skills only from the CV's Skills section(s); if there is none, only known tools written verbatim in the CV, flagged "Please check". Skills split into **Technical** / **Soft** (`isSoftSkill`), deduped (case-insensitive), languages removed from skills. Stored: `cv_profiles.skills` = all, `details.soft_skills` = soft (old single-list CVs are split on load). Date-only lines ("2018 – 2020") were discarded as noise → second education entries were lost; fixed. Tested: photo CV, 2-page PDF, Europass PDF/.docx/.doc, Pakistani ATS .docx, empty template.
- **Questionnaire root cause:** question card component was declared inside the page render → remounted on every keystroke → text/number inputs lost focus after each character. Moved to module level. Also: unsaved answers kept as a per-child draft (sessionStorage) and restored; saved values not in the current lists still shown; inline validation with scroll to the problem; "Update answers" / "No changes to save"; ref guard → one save per click burst (3 rapid clicks = 1 write). Access rules unchanged (route parent-only + RLS from migration-007).
- **Academic Records:** "Read quality" column, confidence labels/numbers and colour legend removed from the DMC review. Status chips (OK / Check / Missing / Invalid), row messages and photo-quality warnings kept.

## v9 — university campus photos (2026-12-15)
- Tasks 1–4 of this prompt were already done in v5 (scan→records sync), v7/v8 (CV & Skills), v8 (questionnaire, confidence badges); re-verified: Intermediate DMC scan fills the manual marks rows (7 subjects, 868/1100, unobtained 232), saves, dashboard shows 78.9%, revisit shows the same values.
- `migration-009-university-photos.sql`: `universities.image_url / image_credit / image_source` + photos for 19 of 44 universities. **Not yet applied** — the Supabase dashboard session had expired (401) when this was written.
- Photo selection: exact Wikipedia article per university → its JPG photos (Wikimedia Commons, free licences only: CC BY/BY-SA/PD) → kept only if the file name/description names that university (and the right city for multi-campus universities) → every chosen photo checked by eye. Logos, maps, people and fair-use images excluded. No photo → placeholder (e.g. FAST Peshawar: only an Islamabad-campus photo exists, so none is used). Thumbnails: 960 px stored, 500 px used on cards via srcset (Wikimedia only serves standard widths; 800 px fails).
- UI: `CampusPhoto` (art.jsx) — lazy loading, srcset, rounded, hover zoom, credit overlay, falls back to a placeholder if missing or failing. Card header photo + details hero with "Photo: author, licence · source & licence" link. Admin → Universities can set photo URL / credit / source (only sent once update 9 is installed).

## v10 — campus photos stored in the app + APK (2026-12-15)
- Root cause of missing university photos: (1) hot-linked Wikimedia thumbnails fail when the size is not cached or Wikimedia is slow/blocked (seen on this network: uncached sizes timed out/errored; Commons unreachable); (2) 25/44 universities had no photo, incl. the most recommended (NUST, COMSATS, UET Peshawar, FAST Peshawar, UoP).
- Fix: 20 verified, freely licensed photos saved at 960 px in `public/campus/` (credits in `public/campus/CREDITS.md` and the DB) → served by Vercel and bundled into the APK; `migration-010` (applied: 20 local, 0 remote) points rows at them. Shimmer + fade-in, placeholder on error, photo thumbnails in the dashboard list. AKU photo could not be fetched (placeholder).
- APK: built by the existing GitHub Actions workflow (debug; no release keystore). Run #41 for b1509ec succeeded, artifact `CareerPath-apk` (13.7 MB) containing `CareerPath-debug.apk` (`android/app/build/outputs/apk/debug/app-debug.apk` in CI). No local Android SDK on this PC; not tested on a device.

## v11 — more campus photos + DMC scanner accuracy (2026-12-15)
- Photos: 7 more verified, freely licensed photos (Wikidata image property, other Wikipedia editions and Openverse; each checked by eye — Flickr results were people/events/a bird and were rejected): Ayub MC, PMC, FAST Peshawar, Sukkur IBA, AIMC, University of Peshawar, AKU; KMC replaced with a 960 px version. 27/44 universities now have a photo (`migration-011`). Still none: AM College, KGMC, Shifa, Riphah, CUST, CECOS, ITU, PUCIT, SZABIST, LSE, IoBM, Hailey, NUST, UET Peshawar, COMSATS, IMSciences, IBA (no free photo found that shows the right campus).
- Scanner root cause (measured with `tests/ocr-benchmark.js`): blurry and low-resolution photos failed because the cleaned-up image was only read in Tesseract's sparse-text layout (psm 11); in block layout (psm 6) the same image reads correctly (`tests/ocr-lab.js` comparison). Added that attempt; early stop now requires the subjects to add up to the printed total (otherwise a clean but incomplete read stopped the search — seen on the perspective fixture). Unrecognised rows stay flagged even when the table adds up; unrecognised rows without a total are dropped only when the recognised subjects already equal the printed total.
- Benchmark before → after: blurry 0/7 → 7/7 correct (flagged for confirmation); low-res 4 ok + 2 flagOk + 1 flagWrong → 6 ok + 1 flagOk; all other fixtures unchanged (perfect); smudged row still flagged; very blurry still refused; SILENT errors 0. Owner's BISE Peshawar SSC: photo and scanned PDF both 8/8, 1090/1100, junk rows gone.

# CareerPath – Smart Career Guidance System

Android + web app built from the CareerPath Figma prototype (HCI, CS3014).

- **Frontend:** React + Vite (`src/`)
- **Backend:** Supabase – Postgres database, login (email + Google), roles and security rules (`supabase/`)
- **Android:** Capacitor, APK built by GitHub Actions (`.github/workflows/android-apk.yml`)
- **Website hosting:** Vercel

**Roles:** Student, Parent, Admin.

## Quick start
```
npm install
cp .env.example .env     # then fill in your Supabase URL + anon key
npm run dev              # http://localhost:5173
```

👉 **Full setup (Supabase, Google login, GitHub, Vercel, APK): see [GUIDE.md](GUIDE.md).**

## Screens
Welcome · Login · Registration (+ Google) · Choose role · Home · Academic Record · Student Assessment · Parent Questionnaire · Confirmation · Career Recommendations · Career Details · Career Comparison · University Suggestions (search + filters) · University Details · Saved Universities · Profile · Settings · Admin Overview · Admin Users · Admin Universities · Empty / Error / Loading states.

University fees and merit values in `supabase/seed.sql` are sample data.

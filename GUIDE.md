# CareerPath – Complete Step-by-Step Guide

Follow the parts **in order**. Each part says what you need to do and where to click.

| Part | What you will do | Time |
|---|---|---|
| 1 | Install the tools | 15 min |
| 2 | Create the Supabase backend (database + login) | 10 min |
| 3 | Run the app on your computer | 5 min |
| 4 | Turn on the Google login button | 15 min |
| 5 | Make yourself the admin | 2 min |
| 6 | Push the code to GitHub | 5 min |
| 7 | Put the website online with Vercel | 5 min |
| 8 | Build the Android APK with GitHub Actions | 10 min |
| 9 | Share the APK | 2 min |
| 10 | Make changes later | – |

---

## What is inside this project

```
careerpath-app/
├── src/                     ← the app (React)
│   ├── pages/               ← all screens (login, home, assessment, careers, universities, admin…)
│   ├── components/ui.jsx    ← buttons, cards, icons (same design as the Figma file)
│   └── lib/                 ← Supabase connection, login, database calls, recommendation logic
├── supabase/
│   ├── schema.sql           ← BACKEND: tables, roles, security rules
│   └── seed.sql             ← starter data: 9 careers + 11 universities
├── .github/workflows/
│   └── android-apk.yml      ← builds the APK on GitHub
├── scripts/patch-android.mjs← lets Google login return to the Android app
├── capacitor.config.json    ← Android app settings (name, id)
├── vercel.json              ← website hosting settings
└── .env.example             ← template for your secret keys
```

**Roles in the app**

| Role | How they get it | What they can do |
|---|---|---|
| **Student** | Chooses "Student" when registering | Academic record, assessment, parent questionnaire, career recommendations, compare careers, search & save universities |
| **Parent** | Chooses "Parent" when registering | Links to their child with the child's 6-letter code, fills the parent questionnaire, sees the child's marks and results |
| **Admin** | Only you can give it (Part 5) | Admin panel: user counts, change anyone's role, add / edit / delete universities |

Everyone can register with email + password **or** with the **Continue with Google** button.

---

## Part 1 – Install the tools

1. **Node.js** – go to https://nodejs.org, download the **LTS** version, install it (click Next on every screen).
2. **Git** – go to https://git-scm.com/download/win, install with the default options.
3. **VS Code** (code editor) – https://code.visualstudio.com, install it.
4. Create free accounts:
   - **GitHub** – https://github.com/signup
   - **Supabase** – https://supabase.com → *Start your project* → *Continue with GitHub*
   - **Vercel** – https://vercel.com/signup → *Continue with GitHub*
5. Check the install: open **Command Prompt** and type:
   ```
   node -v
   git --version
   ```
   Both should print a version number.

---

## Part 2 – Create the Supabase backend

Supabase is your backend: it stores all data and handles login. Because it is online, the APK works on **any phone with internet**.

1. Go to https://supabase.com/dashboard → **New project**.
   - Name: `careerpath`
   - Database password: click *Generate* and **save it somewhere**
   - Region: **Singapore** or **Mumbai** (closest to Pakistan)
   - Click **Create new project** and wait ~2 minutes.
2. In the left menu click **SQL Editor** → **New query**.
   - Open `supabase/schema.sql` in VS Code, copy **everything**, paste it into Supabase, click **Run**. You should see *Success. No rows returned*.
   - Click **New query** again, paste everything from `supabase/seed.sql`, click **Run**.
   - Check: left menu **Table Editor** → you should see tables like `careers` (9 rows) and `universities` (11 rows).
3. Get your keys: click **Connect** at the top of the dashboard (or **Project Settings → API Keys**). Copy:
   - **Project URL** – looks like `https://abcdxyz.supabase.co`
   - **anon public** key (or **publishable** key – either works)
4. **For easy testing, turn off email confirmation:** left menu **Authentication → Sign In / Providers → Email** → switch **Confirm email** OFF → Save.
   (Turn it back on later if you want users to verify their email.)

> ⚠ Never share the **service_role / secret** key. The app only needs the **anon/publishable** key.

---

## Part 3 – Run the app on your computer

1. Unzip `careerpath-app.zip` (for example to `Desktop\careerpath-app`).
2. Open VS Code → **File → Open Folder** → choose `careerpath-app`.
3. In VS Code open the terminal: **Terminal → New Terminal**.
4. Create your `.env` file: copy `.env.example`, rename the copy to `.env`, and fill it in:
   ```
   VITE_SUPABASE_URL=https://abcdxyz.supabase.co
   VITE_SUPABASE_ANON_KEY=paste-your-anon-key-here
   VITE_SITE_URL=https://your-app.vercel.app
   ```
   (Leave `VITE_SITE_URL` as it is for now – you will update it in Part 7.)
5. In the terminal run:
   ```
   npm install
   npm run dev
   ```
6. Open **http://localhost:5173** in Chrome. Press **F12 → device toolbar** (phone icon) to see it at phone size.
7. Test it: **Get Started** → register as a Student → fill Academic Record → take the Assessment → see Career Recommendations → open Universities.

To stop the app press **Ctrl + C** in the terminal. Run `npm run dev` again to restart it.

---

## Part 4 – Turn on the Google login button

The Google button is already in the app. You only need to connect it to Google.

### 4a. Create Google keys
1. Go to https://console.cloud.google.com and log in with your Gmail.
2. Top bar → project dropdown → **New Project** → name `CareerPath` → **Create** → select it.
3. Left menu **APIs & Services → OAuth consent screen** (may be called **Google Auth Platform → Branding**):
   - App name: `CareerPath`, User support email: your email
   - Audience / User type: **External**
   - Developer contact: your email → **Save / Create**
   - Under **Audience**, click **Publish app** (so anyone can log in). If you keep it in *Testing*, add every tester's Gmail under **Test users**.
4. Left menu **Clients** (or **Credentials → Create credentials → OAuth client ID**):
   - Application type: **Web application**, name `CareerPath Web`
   - **Authorized redirect URIs** → **Add URI** → paste:
     ```
     https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback
     ```
     (Copy the exact address from Supabase: **Authentication → Sign In / Providers → Google** shows it as *Callback URL*.)
   - Click **Create** and copy the **Client ID** and **Client secret**.

### 4b. Connect Google to Supabase
1. Supabase → **Authentication → Sign In / Providers → Google** → switch **ON**.
2. Paste the **Client ID** and **Client Secret** → **Save**.
3. Supabase → **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173` for now (change to your Vercel address in Part 7)
   - **Redirect URLs** → **Add URL**, add all three:
     ```
     http://localhost:5173/**
     https://your-app.vercel.app/**
     com.careerpath.app://login-callback
     ```
     (The last one lets Google send people back into the Android app.)
4. Test: on http://localhost:5173 click **Continue with Google**. New Google users see a **"How will you use CareerPath?"** screen where they choose Student or Parent.

---

## Part 5 – Make yourself the admin

Nobody can make themselves admin from the app (this is on purpose, for security).

1. Register in the app with your own email (or Google).
2. Supabase → **SQL Editor** → **New query** → paste (use **your** email) → **Run**:
   ```sql
   update public.profiles
   set role = 'admin', onboarded = true
   where email = 'your-email@gmail.com';
   ```
3. Log out and log in again. You now see the **Admin** panel: Overview, Users, Universities.
   From **Users** you can change any account to student / parent / admin.

**Testing parents:** register a second account as **Parent**, then in the student account open **Profile** and copy the 6-letter code. In the parent account, enter that code on Home → **Link Child**.

---

## Part 6 – Push the code to GitHub

1. GitHub → top-right **+** → **New repository** → name `careerpath-app` → **Create repository** (do NOT add a README).
2. In the VS Code terminal (inside the project folder), run these one by one:
   ```
   git init
   git add .
   git commit -m "CareerPath first version"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/careerpath-app.git
   git push -u origin main
   ```
   If Git asks who you are, run first:
   ```
   git config --global user.name "Your Name"
   git config --global user.email "your-email@gmail.com"
   ```
   A browser window may open asking you to sign in to GitHub – allow it.
3. Refresh the GitHub page – your files are there. Your `.env` file is **not** uploaded (it is in `.gitignore`), so your keys stay private.

---

## Part 7 – Put the website online with Vercel

1. https://vercel.com/new → **Import** next to `careerpath-app`.
2. Framework Preset: **Vite** (auto-detected). Build command `npm run build`, output `dist` (defaults).
3. Open **Environment Variables** and add (same values as your `.env`):
   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | your Project URL |
   | `VITE_SUPABASE_ANON_KEY` | your anon key |
   | `VITE_SITE_URL` | leave empty for now |
4. Click **Deploy**. After ~1 minute you get an address like `https://careerpath-app.vercel.app`.
5. Now update everything with that address:
   - Vercel → your project → **Settings → Environment Variables** → set `VITE_SITE_URL` = `https://careerpath-app.vercel.app` → then **Deployments → ⋯ → Redeploy**.
   - Supabase → **Authentication → URL Configuration**: set **Site URL** to your Vercel address, and make sure `https://careerpath-app.vercel.app/**` is in **Redirect URLs**.
   - Your `.env` file: update `VITE_SITE_URL` too.
6. Open the Vercel address on your phone – the app works there too.

From now on **every `git push` updates the website automatically.**

---

## Part 8 – Build the Android APK with GitHub Actions

The file `.github/workflows/android-apk.yml` builds the APK on GitHub's computers – you don't need Android Studio.

1. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**. Add three secrets:
   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | your Project URL |
   | `VITE_SUPABASE_ANON_KEY` | your anon key |
   | `VITE_SITE_URL` | your Vercel address |
2. Go to the **Actions** tab. If asked, click **I understand my workflows, go ahead and enable them**.
3. Click **Build Android APK** (left side) → **Run workflow** → **Run workflow**.
4. Wait 5–8 minutes until the run shows a green ✔ (refresh the page).
5. Click the finished run → scroll down to **Artifacts** → click **CareerPath-apk** to download a zip.
6. Unzip it → you get **`CareerPath.apk`**.

The workflow also runs automatically after every push to `main`, so a fresh APK is always waiting in the newest run.

### Optional: a permanent download link (GitHub Release)
```
git tag v1.0
git push origin v1.0
```
After the build finishes, the repo's **Releases** page (right side of the repo home page) shows **v1.0** with `CareerPath.apk` attached. Share that page's link – anyone can download from it (repo must be **public** for people without a GitHub account). For the next version use `v1.1`, `v1.2`, …

---

## Part 9 – Share and install the APK

1. Send `CareerPath.apk` by WhatsApp, Google Drive, email, or share the GitHub Release link.
2. On the Android phone: open the file → Android asks to **allow installing unknown apps** → **Settings → Allow from this source** → back → **Install**.
3. If **Play Protect** warns: tap **More details → Install anyway** (it warns because the app is not from the Play Store).
4. Open CareerPath → register or **Continue with Google** → works anywhere with internet, because all data is in Supabase.

> The APK is a *debug* build: perfect for class demos and sharing with testers. Publishing on the Play Store needs a signed *release* build and a Google Play developer account ($25) – ask me when you need that.

---

## Part 10 – Making changes later

1. Run the app (`npm run dev`), note what you want changed, and tell me.
2. I update the files; you replace them in your folder.
3. Upload the change:
   ```
   git add .
   git commit -m "Describe the change"
   git push
   ```
4. Automatically: **Vercel** updates the website in ~1 minute, and **GitHub Actions** builds a new APK (download it from the newest run in the Actions tab).

---

## Part 11 – Turn on AI reading of DMC photos (optional)

The **Scan DMC Photo** button on the Academic Record screen works in two ways:

| Mode | When | Quality | Cost |
|---|---|---|---|
| **AI (Claude Opus 5.5)** | when `ANTHROPIC_API_KEY` is set in Vercel | Best: reads tables, totals, split marks, phone photos | about 1–2 US cents per scan |
| **Basic text reading** (Tesseract.js, on the phone/browser) | automatically, when no key is set | Good on clear, straight photos; check numbers | free |

To turn on AI reading:
1. Go to https://console.anthropic.com → sign in → **Billing** → add a payment method and some credit (e.g. $5).
2. **API Keys** → **Create Key** → name it `careerpath` → copy it (it is shown only once).
3. Vercel → your project → **Settings → Environment Variables** → add `ANTHROPIC_API_KEY` = the key (Production) → **Save**.
4. **Deployments → ⋯ → Redeploy.**

The key stays on Vercel's server (`api/read-dmc.js`); it is never inside the website code or the APK. Only signed-in users can use the scanner.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| App shows **"Connect Supabase first"** | `.env` is missing or wrong. Check the names and restart `npm run dev`. |
| **"Account not ready"** after login | `schema.sql` was not run (or failed). Run it again in SQL Editor, then register a new account. |
| Register says **"Check your email"** | Email confirmation is on. Open the email link, or turn it off (Part 2, step 4). |
| Google login: **"redirect_uri_mismatch"** | The redirect URI in Google Cloud must be exactly Supabase's Callback URL (Part 4a, step 4). |
| Google login: **"Access blocked / app not verified"** | Publish the consent screen, or add the user as a Test user (Part 4a, step 3). |
| Google login returns to the wrong page | Add the address to Supabase **Redirect URLs** (Part 4b, step 3). |
| Google login in the APK stays in the browser | Make sure `com.careerpath.app://login-callback` is in Supabase Redirect URLs, and rebuild the APK. |
| Website works but APK shows "Connect Supabase first" | The three GitHub **Secrets** are missing (Part 8, step 1). Add them and run the workflow again. |
| Actions build is red ✖ | Open the run, click the red step and read the error. Most often a missing secret – or send me the error text. |
| Vercel page shows 404 on refresh | `vercel.json` must be in the project root (it already is) – redeploy. |
| Can't install the APK | Allow "Install unknown apps" for the app you opened it with (WhatsApp, Files, Chrome). |

---

## Notes

- **University fees and merit are sample data.** As admin, open **Universities** in the admin panel to correct them or add more.
- Careers can be changed in Supabase → **Table Editor → careers**. A university's *programs* must use the same names as the careers' *program* column (e.g. `BS Computer Science`) so recommendations and filters match.
- How the match % is calculated (see `src/lib/recommend.js`): **35%** marks in the career's key subjects, **45%** assessment answers, **20%** parent's preferred fields.

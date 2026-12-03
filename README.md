# NotCooked — Complete Beginner Setup & Deployment Guide

Welcome! This guide walks you through **every single step** to get **NotCooked** running on your computer and deployed live on the internet — even if you have never built or deployed a web app before.

---

## What You Need (All Free Tiers Work)

1. **Node.js (v18 or newer)** installed on your computer: [nodejs.org](https://nodejs.org/) (download the **LTS** version).
2. **A code editor** (recommended: [Visual Studio Code](https://code.visualstudio.com/)).
3. **A Supabase account** (database, login, and file storage): [supabase.com](https://supabase.com/).
4. **A Brevo account** (sends 6-digit verification OTP emails): [brevo.com](https://www.brevo.com/).
5. **A GitHub account** (stores your code for deployment): [github.com](https://github.com/).
6. **A Vercel account** (hosts your live website for free): [vercel.com](https://vercel.com/).

---

## Step 1: Unzip and Open the Project

1. Extract `notcooked-fullstack.zip` on your computer.
2. Open **Visual Studio Code**, click **File -> Open Folder...**, and select the `notcooked` folder (the one containing `package.json`).
3. Open the built-in terminal in VS Code by pressing `` Ctrl + ` `` (or **Terminal -> New Terminal** in the top menu).

---

## Step 2: Create Your Supabase Project & Copy Your Keys

1. Go to [supabase.com](https://supabase.com/) and sign in.
2. Click **New Project**:
   - **Name**: `notcooked`
   - **Database Password**: Choose a strong password and save it somewhere safe.
   - **Region**: Pick the region closest to your college (e.g., `South Asia (Mumbai)`).
   - Click **Create new project** and wait ~2 minutes for it to finish setting up.
3. Once ready, in the left sidebar click **Project Settings** (gear icon at the bottom) -> **API**.
4. Keep this page open or copy these 3 values:
   - **Project URL** (looks like `https://abcdefghijk.supabase.co`)
   - **`anon` `public` key** (a long string under *Project API keys*)
   - **`service_role` `secret` key** (click *Reveal* to copy it — **NEVER share this key publicly or put it in frontend code**)

---

## Step 3: Set Up the Database Tables & File Storage

In your Supabase Dashboard, click **SQL Editor** in the left sidebar, then **+ New query**. You will run **3 SQL files** from your `notcooked/supabase/migrations/` folder in exact order:

### 3A. Run `001_schema_and_rls.sql`
1. In VS Code, open `supabase/migrations/001_schema_and_rls.sql`.
2. Select all (`Ctrl+A` / `Cmd+A`) and copy (`Ctrl+C` / `Cmd+C`).
3. Paste into the Supabase SQL Editor and click **Run** (bottom-right).
4. You should see **"Success. No rows returned"**. This creates all 16 tables, security rules (RLS), and atomic functions.

### 3B. Run `002_storage_buckets.sql`
1. Click **+ New query** in Supabase SQL Editor.
2. Copy everything from `supabase/migrations/002_storage_buckets.sql`, paste it, and click **Run**.
3. This creates the storage folders for bug report screenshots, CR notification avatars, and meme images.

### 3C. Run `003_seed_example.sql` (Optional Starter Classes)
1. Click **+ New query** in Supabase SQL Editor.
2. Open `supabase/migrations/003_seed_example.sql` in VS Code. You can edit the starter class names (`S1DSB`, `S2DSB`, `S1CSA`) or keep them as-is (you can also add/edit classes later inside the Admin Dashboard).
3. Copy, paste into Supabase SQL Editor, and click **Run**.

---

## Step 4: Set Up Brevo SMTP for 6-Digit Email OTPs

Students verify their `@mace.ac.in` email using a **6-digit code** (no confirmation link clicking). Here is how to connect Brevo to Supabase:

### 4A. Get Your Brevo SMTP Details
1. Log in to [brevo.com](https://www.brevo.com/).
2. First, make sure you have a verified **Sender** email:
   - Go to **Senders, Domains & Dedicated IPs -> Senders -> Add a sender**.
   - Enter a sender name (e.g., `NotCooked`) and your email address, then verify it via the email Brevo sends you.
3. Next, click your profile name (top-right) -> **SMTP & API**.
4. Click the **SMTP** tab. You will see:
   - **SMTP Server**: `smtp-relay.brevo.com`
   - **Port**: `587`
   - **Login**: Your Brevo login email (shown on screen)
5. Click **Generate a new SMTP key**, name it `NotCooked`, and **copy the key immediately**.

### 4B. Connect Brevo to Supabase Auth
1. Go back to your **Supabase Dashboard** -> **Project Settings** -> **Authentication** -> scroll to **SMTP Settings**.
2. Turn ON **Enable Custom SMTP** and fill in:
   - **Sender email**: Your verified Brevo sender email
   - **Sender name**: `NotCooked`
   - **Host**: `smtp-relay.brevo.com`
   - **Port number**: `587`
   - **Username**: Your Brevo SMTP Login
   - **Password**: The Brevo SMTP key you just generated
3. Click **Save**.

### 4C. Switch Supabase Email Template to 6-Digit OTP
1. In Supabase Dashboard, go to **Authentication** (left sidebar) -> **Email Templates**.
2. Click **Confirm signup**.
3. Replace the message body with:
   ```html
   <h2>Verify your NotCooked account</h2>
   <p>Enter this 6-digit verification code to complete your registration:</p>
   <h1 style="letter-spacing: 6px; font-family: monospace;">{{ .Token }}</h1>
   <p>This code expires in a few minutes. Do not share it with anyone.</p>
   ```
   *(Using `{{ .Token }}` sends a 6-digit numeric OTP instead of a confirmation link!)*
4. Click **Save**.
5. Go to **Authentication -> Providers -> Email**:
   - Make sure **Confirm email** is **ON**.
   - Under **Email OTP Expiration**, set it to `600` seconds (10 minutes) or `300` seconds (5 minutes).
   - Click **Save**.

---

## Step 5: Configure Environment Variables (`.env.local`)

1. In VS Code, copy `.env.example` and rename the copy to `.env.local` (in the root `notcooked/` folder).
   *(In terminal: `cp .env.example .env.local`)*
2. Open `.env.local` and fill in your real values:

```env
# From Step 2 (Supabase Project Settings -> API)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=paste-your-anon-public-key-here
SUPABASE_SERVICE_ROLE_KEY=paste-your-service-role-secret-key-here

# College Email Rules
NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN=mace.ac.in
NEXT_PUBLIC_ADMISSION_PATTERN=^[a-z0-9]{4,20}$

# Your Instagram DM link for "Contact Admin"
NEXT_PUBLIC_ADMIN_INSTAGRAM_URL=https://ig.me/m/YOUR_INSTAGRAM_USERNAME

# Local URL (change to your Vercel URL when deployed)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Step 6: Install Dependencies & Run Locally

In the VS Code terminal (inside the `notcooked/` folder):

1. Install packages (takes ~1–2 minutes):
   ```bash
   npm install
   ```
2. Start the app:
   ```bash
   npm run dev
   ```
3. Open your browser and visit [http://localhost:3000](http://localhost:3000).

---

## Step 7: Create Your Super Admin Account

For security, nobody can make themselves an Admin from the signup page. You promote your own account once via Supabase:

1. On [http://localhost:3000/signup](http://localhost:3000/signup), sign up using your `@mace.ac.in` email, select any class, enter a roll number (e.g. `1`), and click **Send OTP**.
2. Check your inbox for the 6-digit code, enter it, and click **Verify & Create Account**.
3. Open **Supabase Dashboard -> SQL Editor -> + New query** and run (replace with your email):
   ```sql
   UPDATE public.profiles
   SET role = 'admin', account_status = 'active'
   WHERE email = 'your-email@mace.ac.in';
   ```
4. Refresh [http://localhost:3000](http://localhost:3000). You will now see the **Administration** section in the left sidebar!

---

## Step 8: Configure Your Platform in Admin Dashboard

Once logged in as Admin, you can manage everything from the UI:
1. **Classes & Subjects** (`/admin/classes`): Create your college classes (e.g., `S1DSB`, `S2DSB`) and add subjects for each class.
2. **Appoint CRs** (`/admin/students`): Select a class, click **Manage** on a student, and click **Grant CR Access**.
3. **CR Notification Avatars** (`/admin/settings`): Upload a transparent PNG for any CR so it gently floats beside students' notification bells when unread.
4. **Meme Status ("How Cooked Are You?")** (`/admin/settings`): Upload meme images, set pending count ranges (e.g., `0–1`, `2`, `3–5`, `6+`), and adjust the automatic reveal threshold (default: `3+` pending due within `48` hours).
5. **Contact Admin URL** (`/admin/settings`): Update your Instagram DM URL anytime without editing code.

---

## Step 9: Deploy Live to Vercel (Free Hosting)

1. Create a new repository on [github.com](https://github.com/) (e.g. `notcooked`) and push your `notcooked/` folder to it:
   ```bash
   git init
   git add .
   git commit -m "Initial NotCooked app"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/notcooked.git
   git push -u origin main
   ```
2. Go to [vercel.com](https://vercel.com/), sign in with GitHub, and click **Add New... -> Project**.
3. Select your `notcooked` repository and click **Import**.
4. Expand **Environment Variables** and add every variable from your `.env.local` file (changing `NEXT_PUBLIC_APP_URL` to your Vercel URL once created, e.g. `https://notcooked.vercel.app`).
5. Click **Deploy** and wait ~2 minutes.
6. Finally, in **Supabase Dashboard -> Authentication -> URL Configuration**, set **Site URL** to your live Vercel URL (e.g. `https://notcooked.vercel.app`).

---

## Troubleshooting

- **OTP email doesn't arrive**: Check your spam folder, verify your Sender email is confirmed in Brevo, and double-check the Brevo SMTP host (`smtp-relay.brevo.com`), port (`587`), username, and SMTP key in Supabase.
- **Email shows a confirmation link instead of a 6-digit code**: Make sure Supabase -> **Authentication -> Email Templates -> Confirm signup** uses `{{ .Token }}` instead of `{{ .ConfirmationURL }}`.
- **"Roll number already registered in this class"**: Roll numbers must be unique positive numbers (`1`–`999`) within each class.
- **Admin pages redirect to `/`**: Make sure you ran the `UPDATE public.profiles SET role = 'admin'` SQL command with your exact lowercase `@mace.ac.in` email.

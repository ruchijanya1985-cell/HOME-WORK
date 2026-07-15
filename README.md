# EduQuest Homework Portal

A elegant, full-stack student homework and assignment portal designed specifically for class 11-12 students and teachers. Features an **AI-Powered Practice and Homework Question Generator** using the Gemini API.

This project is fully self-contained and runs purely client-side against your Supabase project (database, authentication, and file storage) using CDN dependencies, with a serverless Express backend for the secure AI generation endpoint.

---

## 🛠️ Supabase Setup & Configuration

Follow these steps to connect and initialize your database, authentication, and storage:

### 1. Create a Supabase Project
1. Sign in to [Supabase](https://supabase.com).
2. Click **New Project** and select/create an organization.
3. Choose a project name (e.g., `EduQuest`), set a secure database password, choose your region, and click **Create new project**.

### 2. Run Database Schema (`schema.sql`)
1. In your Supabase Dashboard, click on the **SQL Editor** tab in the left sidebar (it looks like a terminal prompt `>_`).
2. Click **New query** (or **New blank query**).
3. Open the `schema.sql` file in this repository, copy its entire contents, and paste it into the editor.
4. Click **Run** (or press `Cmd + Enter` / `Ctrl + Enter`).
5. Verify that the tables (`profiles`, `assignments`, `submissions`, `questions`) and the auth trigger are successfully created.

### 3. Configure Email Authentication
1. Go to **Authentication** > **Providers** in the left sidebar.
2. Select **Email** and ensure it is **Enabled**.
3. Under Email auth settings, make sure **Confirm email** is toggled **OFF** (for testing/easy signups) or configure it as needed for production.

### 4. Create the First Admin (Teacher) User
There are two ways to register users:
- **In-App Signup**: When registering inside the application, select **Teacher (Admin)** or **Student (Class 11/12)**. The database trigger will automatically populate their role in the `profiles` table.
- **Manual Role Change (if needed)**:
  1. Have your teacher sign up inside the app or in **Authentication** > **Users**.
  2. Go to **Table Editor** > `profiles` in the Supabase Dashboard.
  3. Double-click the `role` field for your teacher's row and change it from `'student'` to `'admin'`.

### 5. Create Storage Bucket for Homework Uploads
1. Go to **Storage** in the left sidebar.
2. Click **New Bucket**.
3. Name the bucket exactly **`homework`**.
4. Set the bucket to **Public** (so links can be shared/displayed easily).
5. Click **Create bucket**.
6. Go to **Policies** under Storage in the sidebar, click **New Policy**, and allow:
   - `SELECT` (Public read) for everyone.
   - `INSERT` (Authenticated uploads) for logged-in users.
   - `DELETE` (Owner deletion) if desired.
   *(Note: The SQL statements at the bottom of `schema.sql` also contain these storage queries for convenience!)*

### 6. Update Configuration File
1. Open `supabase-config.js` in the project root.
2. Replace `SUPABASE_URL` and `SUPABASE_ANON_KEY` with your project keys found in:
   **Project Settings > API** (copy the URL and the `anon` / `public` key).

---

## ⚠️ Free-Tier Auto-Pause Warning

> [!WARNING]
> **Free-Tier Project Auto-Pausing**: Supabase projects on the free tier will **automatically pause** after **7 days of inactivity**. When paused:
> - The database and APIs will return errors (e.g., `500` or `Failed to fetch`).
> - You must log into the [Supabase Dashboard](https://supabase.com/dashboard) and click **Restore Project** (manual unpausing) to resume operations. No data is lost during pausing.

---

## 🤖 AI Question Generation Server Setup (Gemini)

The AI question generator reads previous year question papers or notes in PDF format and generates structured questions using Google's **Gemini 3.5 Flash** model. 

To run this backend securely:
1. Ensure `GEMINI_API_KEY` is set in your environment or in a `.env` file (see `.env.example`).
2. Run the Express backend using:
   ```bash
   npm run dev
   ```
3. The server handles requests to `/api/generate-questions` securely without exposing your API key to the frontend.

## 📁 Project Structure

- `index.html` - The beautiful, single-file frontend containing the HTML structure, responsive Tailwind CSS layouts, and interactive single-page JS logic with full offline/sandbox fallback capabilities.
- `supabase-config.js` - Global configuration helper for connecting to Supabase.
- `schema.sql` - Complete PostgreSQL database structure, trigger rules, and row-level security (RLS) policies.
- `server.ts` - Production-ready full-stack Node server serving the static page and proxying Gemini AI generation requests.
- `api/generate-questions.js` - Vercel serverless function equivalent of the question generation API (ideal for exporting).

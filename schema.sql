-- ==========================================
-- EduQuest Homework Portal - Database Schema
-- ==========================================
-- This file defines the database tables, triggers, and Row Level Security (RLS) policies.
-- Run this in your Supabase SQL Editor.

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES TABLE
-- Stores user profile data linked to auth.users
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  role text not null check (role in ('student', 'admin')),
  class text, -- e.g., '11', '12'
  section text, -- e.g., 'A', 'B'
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on profiles
alter table public.profiles enable row level security;

-- 2. ASSIGNMENTS TABLE
-- Stores assignments created by admins
create table public.assignments (
  id uuid default gen_random_uuid() primary key,
  subject text not null,
  class text not null,
  section text not null,
  deadline timestamp with time zone not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on assignments
alter table public.assignments enable row level security;

-- 3. SUBMISSIONS TABLE
-- Stores student homework file uploads and grading status
create table public.submissions (
  id uuid default gen_random_uuid() primary key,
  assignment_id uuid references public.assignments(id) on delete cascade not null,
  student_id uuid references public.profiles(id) on delete cascade not null,
  file_url text not null, -- Stores Supabase Storage URL
  status text not null check (status in ('pending', 'checked', 'graded')) default 'pending',
  remarks text,
  submitted_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(assignment_id, student_id) -- One submission per student per assignment
);

-- Enable RLS on submissions
alter table public.submissions enable row level security;

-- 4. QUESTIONS TABLE
-- Stores saved practice and homework questions (AI-generated or Admin-created)
create table public.questions (
  id uuid default gen_random_uuid() primary key,
  assignment_id uuid references public.assignments(id) on delete cascade not null,
  question_text text not null,
  type text not null check (type in ('practice', 'homework')),
  created_by text not null check (created_by in ('ai', 'admin')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS on questions
alter table public.questions enable row level security;


-- ========================================================
-- AUTOMATIC PROFILE CREATION TRIGGER ON SIGNUP
-- ========================================================
-- Automatically inserts a record into public.profiles when a user registers
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, role, class, section)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'student'),
    new.raw_user_meta_data->>'class',
    new.raw_user_meta_data->>'section'
  );
  return new;
end;
$$ language plpgsql security definer;

-- Trigger definition
create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- ========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ========================================================

-- Helper function to check if the current user is an admin
create or replace function public.is_admin()
returns boolean as $$
begin
  return exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
end;
$$ language plpgsql security definer;


-- --- PROFILES POLICIES ---

-- Admins can view all profiles
create policy "Admins can view all profiles"
  on public.profiles for select
  using (public.is_admin());

-- Students can view their own profile
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- Users can update their own profile
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Admins can update any profile
create policy "Admins can update any profile"
  on public.profiles for update
  using (public.is_admin());


-- --- ASSIGNMENTS POLICIES ---

-- Admins have full access to assignments
create policy "Admins have full access to assignments"
  on public.assignments for all
  using (public.is_admin());

-- Students can view assignments for their specific class and section
create policy "Students can view their class assignments"
  on public.assignments for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid()
        and role = 'student'
        and class = public.assignments.class
        and section = public.assignments.section
    )
  );


-- --- QUESTIONS POLICIES ---

-- Admins have full access to questions
create policy "Admins have full access to questions"
  on public.questions for all
  using (public.is_admin());

-- Students can view questions for assignments they can view
create policy "Students can view assignment questions"
  on public.questions for select
  using (
    exists (
      select 1 from public.assignments a
      join public.profiles p on p.id = auth.uid()
      where a.id = public.questions.assignment_id
        and p.role = 'student'
        and a.class = p.class
        and a.section = p.section
    )
  );


-- --- SUBMISSIONS POLICIES ---

-- Admins have full access to submissions (to view, grade, write remarks)
create policy "Admins have full access to submissions"
  on public.submissions for all
  using (public.is_admin());

-- Students can view their own submissions
create policy "Students can view their own submissions"
  on public.submissions for select
  using (auth.uid() = student_id);

-- Students can insert their own submissions
create policy "Students can insert their own submissions"
  on public.submissions for insert
  with check (
    auth.uid() = student_id 
    and exists (
      -- Check if they are a student and assignment class/section matches theirs
      select 1 from public.assignments a
      join public.profiles p on p.id = auth.uid()
      where a.id = public.submissions.assignment_id
        and p.role = 'student'
        and a.class = p.class
        and a.section = p.section
    )
  );

-- Students can update their own submissions (e.g., resubmitting a file or fixing it)
create policy "Students can update their own submissions"
  on public.submissions for update
  using (auth.uid() = student_id);


-- ========================================================
-- STORAGE BUCKETS SETUP
-- ========================================================
-- To store assignment files or homework submissions.
-- Run these helper scripts in Supabase to create the storage bucket.
-- (Note: You can also create the 'homework' bucket in the Supabase Dashboard)

-- insert into storage.buckets (id, name, public) values ('homework', 'homework', true);

-- -- Storage Policies:
-- create policy "Allow public read access to homework" on storage.objects for select using (bucket_id = 'homework');
-- create policy "Allow authenticated uploads to homework" on storage.objects for insert with check (bucket_id = 'homework' and auth.role() = 'authenticated');
-- create policy "Allow owners to delete from homework" on storage.objects for delete using (bucket_id = 'homework' and auth.uid() = owner);

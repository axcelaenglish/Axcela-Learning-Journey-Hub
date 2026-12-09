-- ========================================================
-- Axcela Learning Journey Hub - Supabase Database Schema
-- Run this script in Supabase: Project -> SQL Editor -> New Query -> Run
-- ========================================================

-- 1. Table for tracking Report QC & Send Status across all coordinators
CREATE TABLE IF NOT EXISTS public.lj_reports_status (
  report_id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT,
  checkpoint TEXT NOT NULL,
  qc_status TEXT NOT NULL DEFAULT 'Ready for QC',
  send_status TEXT NOT NULL DEFAULT 'Not Sent',
  qc_by TEXT,
  qc_at TIMESTAMPTZ,
  email_sent_by TEXT,
  email_sent_at TIMESTAMPTZ,
  email_sent_channel TEXT,
  zalo_sent_by TEXT,
  zalo_sent_at TIMESTAMPTZ,
  custom_recipient_to TEXT,
  custom_recipient_cc TEXT,
  custom_strengths TEXT,
  custom_improvements TEXT,
  qc_note TEXT,
  updated_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Table for Staff Assignments (Teacher & Coach Directory from DBeaver)
CREATE TABLE IF NOT EXISTS public.lj_staff_assignments (
  student_id TEXT PRIMARY KEY,
  student_name TEXT,
  class_label TEXT,
  teachers JSONB DEFAULT '[]'::jsonb,
  coaches JSONB DEFAULT '[]'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Table for Audit Logs (Trace who did what and when)
CREATE TABLE IF NOT EXISTS public.lj_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  report_id TEXT,
  student_id TEXT,
  action TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Enable Row Level Security (RLS) and allow public read/write for team coordinators with publishable key
ALTER TABLE public.lj_reports_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lj_staff_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lj_audit_logs ENABLE ROW LEVEL SECURITY;

-- Allow read/write for all users of the portal with the publishable key
DROP POLICY IF EXISTS "Allow full access to lj_reports_status" ON public.lj_reports_status;
CREATE POLICY "Allow full access to lj_reports_status" ON public.lj_reports_status
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access to lj_staff_assignments" ON public.lj_staff_assignments;
CREATE POLICY "Allow full access to lj_staff_assignments" ON public.lj_staff_assignments
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access to lj_audit_logs" ON public.lj_audit_logs;
CREATE POLICY "Allow full access to lj_audit_logs" ON public.lj_audit_logs
  FOR ALL USING (true) WITH CHECK (true);

-- 5. Enable Realtime Publications for instant sync across all computers
ALTER PUBLICATION supabase_realtime ADD TABLE public.lj_reports_status;
ALTER PUBLICATION supabase_realtime ADD TABLE public.lj_staff_assignments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.lj_audit_logs;


-- 4. Table for Team Members & Roles (Admin Thảo Võ & Coordinators)
CREATE TABLE IF NOT EXISTS public.lj_team_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'coordinator',
  pin TEXT NOT NULL DEFAULT '1234',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.lj_team_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access to lj_team_members" ON public.lj_team_members;
CREATE POLICY "Allow full access to lj_team_members" ON public.lj_team_members FOR ALL USING (true) WITH CHECK (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.lj_team_members;

-- Seed initial team with Thảo Võ as Admin
INSERT INTO public.lj_team_members (id, name, email, role, pin, is_active)
VALUES 
  ('member_thao', 'Thảo Võ', 'thaovo@axcelavietnam.com', 'admin', '2026', true),
  ('member_thang', 'Thắng NT', 'thang.nt@axcelavietnam.com', 'coordinator', '1234', true),
  ('member_nhi', 'Nhi NT', 'nhi.nt@axcelavietnam.com', 'coordinator', '1234', true),
  ('member_quyen', 'Quyên NM', 'quyen.nm@axcelavietnam.com', 'coordinator', '1234', true),
  ('member_hang', 'Hằng NT', 'hang.nt@axcelavietnam.com', 'coordinator', '1234', true)
ON CONFLICT (id) DO NOTHING;

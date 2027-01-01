-- =============================================================================
-- AttendIt: Student-First Attendance Management Platform
-- Initial PostgreSQL Schema, Row Level Security & Private Storage Policies
--
-- Security Model:
-- - Strictly student-owned. NO institutional admin or faculty roles.
-- - Every row is scoped to auth.uid() via PostgreSQL Row Level Security (RLS).
-- - Attendance audit events are append-only (UPDATE/DELETE blocked by trigger).
-- - Evidence documents are stored in a private bucket under <user_id>/<file>.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Student Profiles
-- -----------------------------------------------------------------------------
create table if not exists public.student_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  university_name text not null default '',
  course text not null default '',
  branch text not null default '',
  semester_label text not null default 'Semester 1',
  section text not null default '',
  academic_year text not null default '',
  default_target_pct numeric(5,2) not null default 75.00 check (default_target_pct > 0 and default_target_pct <= 100),
  leave_policy text not null default 'exclude' check (leave_policy in ('exclude', 'count_absent', 'count_present')),
  onboarding_completed boolean not null default false,
  theme_preference text not null default 'system' check (theme_preference in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. Semesters
-- -----------------------------------------------------------------------------
create table if not exists public.semesters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  academic_year text not null default '',
  start_date date not null,
  end_date date not null,
  target_attendance_pct numeric(5,2) not null default 75.00 check (target_attendance_pct > 0 and target_attendance_pct <= 100),
  leave_policy text not null default 'exclude' check (leave_policy in ('exclude', 'count_absent', 'count_present')),
  alternating_anchor_date date not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- -----------------------------------------------------------------------------
-- 3. Subjects
-- -----------------------------------------------------------------------------
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  code text not null default '',
  name text not null,
  short_name text not null default '',
  faculty_name text not null default '',
  room text not null default '',
  kind text not null default 'lecture' check (kind in ('lecture', 'lab', 'tutorial', 'seminar')),
  color text not null default '#0F766E',
  credits numeric(3,1) not null default 3.0,
  target_attendance_pct numeric(5,2) not null default 75.00 check (target_attendance_pct > 0 and target_attendance_pct <= 100),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 4. Timetable Slots (Recurring Schedule Rules)
-- -----------------------------------------------------------------------------
create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0=Sun .. 6=Sat
  start_time text not null, -- HH:MM (24h)
  end_time text not null,   -- HH:MM (24h)
  room text not null default '',
  faculty_name text not null default '',
  session_type text not null default 'lecture' check (session_type in ('lecture', 'lab', 'tutorial', 'seminar')),
  week_pattern text not null default 'every' check (week_pattern in ('every', 'week_a', 'week_b')),
  lab_group text,
  effective_from date,
  effective_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. Academic Calendar Events
-- -----------------------------------------------------------------------------
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  title text not null,
  event_type text not null check (event_type in ('working_day', 'holiday', 'semester_break', 'exam', 'vacation', 'special_working_day')),
  start_date date not null,
  end_date date not null,
  follow_weekday smallint check (follow_weekday between 0 and 6),
  notes text not null default '',
  source text not null default 'manual' check (source in ('manual', 'parsed_verified')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- -----------------------------------------------------------------------------
-- 6. Schedule Overrides (Extra / Cancelled / Rescheduled / One-Off)
-- -----------------------------------------------------------------------------
create table if not exists public.schedule_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  override_type text not null check (override_type in ('extra', 'cancelled', 'rescheduled')),
  original_slot_id uuid references public.timetable_slots (id) on delete set null,
  original_date date,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  date date not null,
  start_time text not null,
  end_time text not null,
  room text not null default '',
  session_type text not null default 'lecture' check (session_type in ('lecture', 'lab', 'tutorial', 'seminar')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 7. Attendance Records (Snapshot-Preserving)
-- -----------------------------------------------------------------------------
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  session_key text not null, -- Deterministic key per scheduled/extra occurrence
  subject_id uuid not null references public.subjects (id) on delete restrict,
  subject_name_snapshot text not null,
  date date not null,
  start_time text not null,
  end_time text not null,
  session_type text not null default 'lecture' check (session_type in ('lecture', 'lab', 'tutorial', 'seminar')),
  status text not null check (status in ('present', 'absent', 'leave', 'cancelled', 'unrecorded')),
  notes text not null default '',
  leave_record_id uuid,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, session_key)
);

-- -----------------------------------------------------------------------------
-- 8. Tamper-Evident Append-Only Audit Events (SHA-256 Hash-Chained)
-- -----------------------------------------------------------------------------
create table if not exists public.attendance_audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  sequence_number bigint not null,
  entity_type text not null check (entity_type in ('attendance', 'leave', 'evidence', 'discrepancy', 'schedule')),
  entity_id text not null,
  action text not null check (action in ('created', 'updated', 'attached', 'removed', 'verified')),
  previous_value jsonb,
  new_value jsonb not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  prev_hash text not null,
  event_hash text not null,
  unique (user_id, sequence_number)
);

create or replace function public.prevent_audit_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'attendance_audit_events is append-only; UPDATE and DELETE are forbidden.';
end;
$$;

drop trigger if exists trg_audit_immutable on public.attendance_audit_events;
create trigger trg_audit_immutable
  before update or delete on public.attendance_audit_events
  for each row execute function public.prevent_audit_mutation();

-- -----------------------------------------------------------------------------
-- 9. Leave Records
-- -----------------------------------------------------------------------------
create table if not exists public.leave_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  leave_code text not null, -- Human-friendly unique ID (e.g., LV-2027-001)
  start_date date not null,
  end_date date not null,
  subject_ids uuid[] not null default '{}',
  category text not null default 'medical' check (category in ('medical', 'academic', 'personal', 'family', 'duty', 'other')),
  reason text not null,
  notes text not null default '',
  approval_status text not null default 'pending' check (approval_status in ('not_required', 'draft', 'submitted', 'pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- -----------------------------------------------------------------------------
-- 10. Evidence Locker Documents
-- -----------------------------------------------------------------------------
create table if not exists public.evidence_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid references public.semesters (id) on delete set null,
  title text not null,
  category text not null check (category in ('medical', 'leave_application', 'notice', 'portal_screenshot', 'attendance_sheet', 'timetable', 'calendar', 'other')),
  document_date date not null default current_date,
  subject_id uuid references public.subjects (id) on delete set null,
  leave_record_id uuid references public.leave_records (id) on delete set null,
  discrepancy_id uuid,
  file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null default 0,
  storage_path text not null,
  sha256_checksum text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 11. Institutional Discrepancy Tracker
-- -----------------------------------------------------------------------------
create table if not exists public.institutional_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  reported_on date not null default current_date,
  source_label text not null default 'College Portal',
  institution_conducted integer,
  institution_attended integer,
  institution_percentage numeric(5,2) not null check (institution_percentage >= 0 and institution_percentage <= 100),
  disputed_dates date[] not null default '{}',
  explanation text not null default '',
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved', 'documented')),
  evidence_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 12. Notification Preferences
-- -----------------------------------------------------------------------------
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  upcoming_class_enabled boolean not null default true,
  upcoming_minutes_before integer not null default 10,
  post_class_punch_enabled boolean not null default true,
  unrecorded_daily_enabled boolean not null default true,
  unrecorded_reminder_time text not null default '19:00',
  shortage_warning_enabled boolean not null default true,
  low_risk_alert_enabled boolean not null default true,
  leave_reminder_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Indexes
-- -----------------------------------------------------------------------------
create index if not exists idx_semesters_user on public.semesters (user_id);
create index if not exists idx_subjects_user_sem on public.subjects (user_id, semester_id);
create index if not exists idx_timetable_user_sem on public.timetable_slots (user_id, semester_id, weekday);
create index if not exists idx_calendar_user_dates on public.calendar_events (user_id, semester_id, start_date, end_date);
create index if not exists idx_attendance_user_date on public.attendance_records (user_id, semester_id, date);
create index if not exists idx_attendance_subject on public.attendance_records (user_id, subject_id);
create index if not exists idx_audit_user_seq on public.attendance_audit_events (user_id, sequence_number);
create index if not exists idx_leaves_user_dates on public.leave_records (user_id, start_date, end_date);
create index if not exists idx_evidence_user_cat on public.evidence_documents (user_id, category, document_date);
create index if not exists idx_discrepancy_user_sub on public.institutional_reports (user_id, subject_id);

-- -----------------------------------------------------------------------------
-- Row Level Security (Strict per-student isolation)
-- -----------------------------------------------------------------------------
alter table public.student_profiles enable row level security;
alter table public.semesters enable row level security;
alter table public.subjects enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.calendar_events enable row level security;
alter table public.schedule_overrides enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_audit_events enable row level security;
alter table public.leave_records enable row level security;
alter table public.evidence_documents enable row level security;
alter table public.institutional_reports enable row level security;
alter table public.notification_preferences enable row level security;

create policy "own_profile" on public.student_profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "own_semesters" on public.semesters
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_subjects" on public.subjects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_timetable_slots" on public.timetable_slots
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_calendar_events" on public.calendar_events
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_schedule_overrides" on public.schedule_overrides
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_attendance_records" on public.attendance_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "read_own_audit" on public.attendance_audit_events
  for select using (auth.uid() = user_id);

create policy "insert_own_audit" on public.attendance_audit_events
  for insert with check (auth.uid() = user_id);

create policy "own_leave_records" on public.leave_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_evidence_documents" on public.evidence_documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_institutional_reports" on public.institutional_reports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own_notification_preferences" on public.notification_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- Private Storage Bucket: evidence-locker
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'evidence-locker',
  'evidence-locker',
  false,
  15728640, -- 15 MB per file
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'text/plain', 'text/csv', 'text/calendar']
)
on conflict (id) do nothing;

create policy "evidence_select_own" on storage.objects
  for select using (
    bucket_id = 'evidence-locker'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "evidence_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'evidence-locker'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "evidence_delete_own" on storage.objects
  for delete using (
    bucket_id = 'evidence-locker'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

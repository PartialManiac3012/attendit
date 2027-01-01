# AttendIt — Supabase Backend Setup

AttendIt is designed **local-first with optional Supabase cloud sync**:
- Without environment variables, the app runs immediately using persistent local storage so students can evaluate or keep records privately on-device.
- When Supabase credentials are supplied, authentication, PostgreSQL persistence, Row Level Security (RLS), and private `evidence-locker` cloud storage activate automatically.

## 1. Create a Supabase Project
Create a project in the Supabase Dashboard.

## 2. Apply the Schema & RLS Policies
Run `supabase/migrations/001_initial_schema.sql` in the SQL Editor or via CLI:

```bash
supabase db push
```

This creates:
- All 12 student-owned tables with strict `auth.uid() = user_id` Row Level Security.
- An immutable append-only trigger on `attendance_audit_events`.
- The private `evidence-locker` storage bucket scoped to `<user_id>/*`.

## 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your project values:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

## 4. Deploy Edge Functions (Optional)
```bash
supabase functions deploy parse-document
supabase functions deploy delete-account
```

Optionally configure `OCR_API_URL` and `OCR_API_KEY` secrets to enable server-side OCR inside `parse-document`.

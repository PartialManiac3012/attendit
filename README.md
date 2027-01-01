# AttendIt — Student-First Attendance Management Platform

An independent, student-owned cross-platform attendance ledger built with **React Native + Expo SDK + TypeScript + Expo Router + React Native Web** and backed by **Supabase** (PostgreSQL, Auth, Storage, RLS, Edge Functions) with persistent **Local-First mode** out of the box.

There is **no** college admin dashboard, **no** faculty dashboard, **no** institutional login, and **no** college integration required.

## Quick Start

```bash
npm install
npm run web      # Browser (React Native Web)
npm run android  # Android
npm run ios      # iOS (macOS / Expo Go)
```

Verify types and core domain math:

```bash
npx tsc --noEmit
node tests/run-domain-tests.cjs
```

## Architecture

- **`src/domain/`** — Pure, UI-independent TypeScript business logic shared identically across web, Android, and iOS:
  - `attendance.ts` — Accurate attendance calculations excluding cancelled classes & holidays, configurable leave policy (`exclude`, `count_absent`, `count_present`), explainable risk prediction engine, **"Can I Take a Leave?"** simulator, and GitHub-style heatmap generator.
  - `schedule.ts` — Schedule expansion supporting alternating weeks (Week A/B), rotating lab groups, special working days, holidays, exams, breaks, and extra/cancelled/rescheduled overrides without rewriting historical records.
  - `crypto.ts` — Cross-platform pure-JS SHA-256 hash chaining and live integrity verification for the append-only audit ledger.
  - `discrepancy.ts` — Neutral side-by-side comparison between self-recorded attendance and institution-reported records.
  - `parser.ts` — Academic calendar & timetable extraction helper (file uploads + editable OCR text) with mandatory manual verification.
  - `exports.ts` — Printable HTML/PDF report builder, summary & history CSV exports, and full JSON backup/restore.
  - `widget.ts` — Shared JSON snapshot contract (`attendit.widget.snapshot.v1`) for future native Android AppWidget and iOS WidgetKit extensions.
- **`src/store/AppContext.tsx`** — Persistent workspace state (AsyncStorage) with optional live Supabase auth/sync hooks.
- **`src/components/`** — Reusable editorial UI primitives, `react-native-svg` charts (`AttendanceRing`, `TrendLineChart`, `SubjectBarChart`, `AttendanceHeatmap`), and quick-punch timetable rows.
- **`app/`** — Expo Router screens with adaptive desktop sidebar rail / mobile bottom tabs:
  - `/(tabs)/` — Main Dashboard
  - `/(tabs)/schedule` — Academic Calendar & Advanced Timetable Manager
  - `/(tabs)/analytics` — Analytics, Risk Prediction & Heatmap
  - `/(tabs)/simulator` — Advanced Attendance Simulator & "Can I Take a Leave?"
  - `/(tabs)/records` — Leave Manager, Evidence Locker, Discrepancy Tracker & Audit History
  - `/subject/[id]` — Subject-Wise Detailed Analytics & Revision Ledger
  - `/onboarding` — 4-Step Student Onboarding Wizard
  - `/settings` — Theme, Policy, Smart Notifications, Widget Preview, Exports & Account Deletion
  - `/login` — Local-First / Supabase Student Auth
- **`supabase/`** — Complete SQL migration with strict per-student RLS policies, private `evidence-locker` storage bucket, append-only audit trigger, and Edge Functions (`parse-document`, `delete-account`).

## Optional Supabase Cloud Sync

Copy `.env.example` to `.env` and populate your project keys:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

Then follow [supabase/README.md](supabase/README.md) to apply `001_initial_schema.sql` and deploy Edge Functions.

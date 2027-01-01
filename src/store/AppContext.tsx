import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';

import { buildDemoWorkspace, buildEmptyWorkspace } from '../data/seed';
import { getSupabaseClient, isSupabaseConfigured } from '../data/supabaseClient';
import {
  buildHeatmapData,
  calculateAllStats,
} from '../domain/attendance';
import {
  computeAuditEventHash,
  GENESIS_HASH,
  verifyAuditChain,
  type AuditChainVerification,
} from '../domain/crypto';
import { todayIso, uuidV4 } from '../domain/date';
import { compareDiscrepancies } from '../domain/discrepancy';
import { buildWidgetSnapshot, WIDGET_SNAPSHOT_STORAGE_KEY } from '../domain/widget';
import type {
  AttendanceAuditEvent,
  AttendanceRecord,
  AttendanceStatus,
  CalendarEvent,
  DiscrepancyComparison,
  DiscrepancyStatus,
  EvidenceDocument,
  HeatmapDay,
  InstitutionalReport,
  LeaveApprovalStatus,
  LeavePolicy,
  LeaveRecord,
  NotificationPreferences,
  OverallStats,
  ScheduleOverride,
  ScheduledSession,
  Semester,
  StudentProfile,
  Subject,
  SubjectStats,
  ThemePreference,
  TimetableSlot,
  WidgetSnapshot,
  WorkspaceState,
} from '../domain/types';
import { DARK_COLORS, LIGHT_COLORS, SUBJECT_PALETTE, type ThemeColors } from '../theme/tokens';

const LEGACY_COLOR_MAP: Record<string, string> = {
  '#0F766E': '#FAFAFA',
  '#2563EB': '#D4D4D8',
  '#7C3AED': '#A1A1AA',
  '#C2410C': '#71717A',
  '#0369A1': '#52525B',
  '#BE123C': '#E4E4E7',
  '#4F46E5': '#B4B4BC',
  '#15803D': '#8E8E98',
};

const STORAGE_KEY = 'attendit.workspace.v1';

interface AppContextValue {
  hydrated: boolean;
  state: WorkspaceState;
  activeSemester: Semester | null;
  themeMode: 'light' | 'dark';
  colors: ThemeColors;
  overall: OverallStats;
  subjectStats: SubjectStats[];
  schedule: ScheduledSession[];
  heatmap: HeatmapDay[];
  auditVerification: AuditChainVerification;
  discrepancies: DiscrepancyComparison[];
  widgetSnapshot: WidgetSnapshot | null;
  supabaseReady: boolean;

  // Auth / workspace lifecycle
  signInLocal: (email: string, fullName?: string) => void;
  signInSupabase: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpSupabase: (email: string, password: string, fullName: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  loadDemoData: () => void;
  startFreshWorkspace: () => void;
  importWorkspaceBackup: (rawJson: string) => { ok: boolean; error?: string };
  deleteAccountAndData: () => Promise<void>;

  // Profile / settings
  updateProfile: (patch: Partial<StudentProfile>) => void;
  completeOnboarding: (payload: {
    profile: Omit<StudentProfile, 'id' | 'createdAt' | 'updatedAt' | 'onboardingCompleted'>;
    semester: { name: string; academicYear: string; startDate: string; endDate: string; targetAttendancePct: number; leavePolicy: LeavePolicy };
    subjects?: Array<Omit<Subject, 'id' | 'userId' | 'semesterId' | 'createdAt' | 'updatedAt' | 'archived'>>;
    calendarEvents?: Array<Omit<CalendarEvent, 'id' | 'userId' | 'semesterId' | 'createdAt' | 'updatedAt'>>;
    timetableDrafts?: Array<{
      subjectName: string;
      subjectCode: string;
      facultyName: string;
      weekday: number;
      startTime: string;
      endTime: string;
      room: string;
      sessionType: TimetableSlot['sessionType'];
    }>;
  }) => void;
  updateThemePreference: (pref: ThemePreference) => void;
  updateSemesterPolicy: (patch: Partial<Pick<Semester, 'targetAttendancePct' | 'leavePolicy' | 'startDate' | 'endDate' | 'name' | 'academicYear'>>) => void;
  updateNotificationPreferences: (patch: Partial<NotificationPreferences>) => void;

  // Subjects & Schedule
  addSubject: (sub: Omit<Subject, 'id' | 'userId' | 'semesterId' | 'createdAt' | 'updatedAt' | 'archived'>) => Subject | null;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id' | 'userId' | 'semesterId' | 'createdAt' | 'updatedAt'>) => void;
  deleteTimetableSlot: (id: string) => void;
  bulkAddCalendarEvents: (events: Array<Omit<CalendarEvent, 'id' | 'userId' | 'semesterId' | 'createdAt' | 'updatedAt'>>) => void;
  addCalendarEvent: (event: Omit<CalendarEvent, 'id' | 'userId' | 'semesterId' | 'createdAt' | 'updatedAt'>) => void;
  deleteCalendarEvent: (id: string) => void;
  addScheduleOverride: (override: Omit<ScheduleOverride, 'id' | 'userId' | 'semesterId' | 'createdAt'>) => void;
  deleteScheduleOverride: (id: string) => void;

  // Attendance & Audit
  punchAttendance: (
    session: Pick<ScheduledSession, 'sessionKey' | 'subjectId' | 'subjectName' | 'date' | 'startTime' | 'endTime' | 'sessionType'>,
    status: AttendanceStatus,
    options?: { notes?: string; reason?: string; leaveRecordId?: string }
  ) => void;
  editAttendanceRecord: (recordId: string, status: AttendanceStatus, notes: string, reason: string) => void;

  // Leaves & Evidence
  addLeaveRecord: (leave: Omit<LeaveRecord, 'id' | 'userId' | 'semesterId' | 'leaveCode' | 'createdAt' | 'updatedAt' | 'submittedAt'>) => LeaveRecord | null;
  updateLeaveStatus: (id: string, approvalStatus: LeaveApprovalStatus) => void;
  deleteLeaveRecord: (id: string) => void;
  addEvidenceDocument: (doc: Omit<EvidenceDocument, 'id' | 'userId' | 'semesterId' | 'storagePath' | 'createdAt'>) => EvidenceDocument;
  deleteEvidenceDocument: (id: string) => void;

  // Discrepancies
  addInstitutionalReport: (report: Omit<InstitutionalReport, 'id' | 'userId' | 'semesterId' | 'createdAt' | 'updatedAt'>) => void;
  updateInstitutionalReportStatus: (id: string, status: DiscrepancyStatus) => void;
  deleteInstitutionalReport: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_OVERALL: OverallStats = {
  totalScheduledToDate: 0,
  conducted: 0,
  attended: 0,
  absent: 0,
  leaves: 0,
  cancelled: 0,
  unrecorded: 0,
  percentage: null,
  targetPct: 75,
  safeAbsences: 0,
  classesNeededToRecover: 0,
  semesterProgressPct: 0,
  elapsedDays: 0,
  totalSemesterDays: 1,
  subjectsAtRisk: 0,
};

function appendAudit(
  prevState: WorkspaceState,
  payload: Pick<
    AttendanceAuditEvent,
    'entityType' | 'entityId' | 'action' | 'previousValue' | 'newValue' | 'reason'
  >
): AttendanceAuditEvent {
  const userId = prevState.profile?.id ?? 'local-student';
  const sorted = [...prevState.auditEvents].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const last = sorted[sorted.length - 1];
  const base = {
    id: uuidV4(),
    userId,
    sequenceNumber: last ? last.sequenceNumber + 1 : 1,
    entityType: payload.entityType,
    entityId: payload.entityId,
    action: payload.action,
    previousValue: payload.previousValue,
    newValue: payload.newValue,
    reason: payload.reason,
    createdAt: new Date().toISOString(),
    prevHash: last ? last.eventHash : GENESIS_HASH,
  };
  return { ...base, eventHash: computeAuditEventHash(base) };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<WorkspaceState>(() =>
    buildDemoWorkspace(isSupabaseConfigured ? 'supabase' : 'local')
  );

  // Hydrate persisted workspace on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && active) {
          const parsed = JSON.parse(raw) as WorkspaceState;
          if (parsed && Array.isArray(parsed.semesters)) {
            const normalizedSubjects = Array.isArray(parsed.subjects)
              ? parsed.subjects.map((sub, idx) => ({
                  ...sub,
                  color: LEGACY_COLOR_MAP[sub.color] ?? sub.color ?? SUBJECT_PALETTE[idx % SUBJECT_PALETTE.length],
                }))
              : parsed.subjects;
            setState({
              ...parsed,
              subjects: normalizedSubjects,
              mode: isSupabaseConfigured ? 'supabase' : 'local',
            });
          }
        }
      } catch {
        // Fallback to demo state if storage is unreadable
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace on change
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {
      // Ignore quota errors gracefully
    });
  }, [state, hydrated]);

  const activeSemester = useMemo(
    () => state.semesters.find((s) => s.id === state.activeSemesterId) ?? state.semesters[0] ?? null,
    [state.semesters, state.activeSemesterId]
  );

  const computed = useMemo(() => {
    if (!activeSemester) {
      return {
        overall: EMPTY_OVERALL,
        bySubject: [] as SubjectStats[],
        schedule: [] as ScheduledSession[],
        heatmap: [] as HeatmapDay[],
      };
    }
    const today = todayIso();
    const res = calculateAllStats(
      activeSemester,
      state.subjects,
      state.timetableSlots,
      state.calendarEvents,
      state.scheduleOverrides,
      state.attendanceRecords,
      today
    );
    const heatmap = buildHeatmapData(
      activeSemester,
      state.subjects,
      state.timetableSlots,
      state.calendarEvents,
      state.scheduleOverrides,
      state.attendanceRecords,
      today
    );
    return { ...res, heatmap };
  }, [
    activeSemester,
    state.subjects,
    state.timetableSlots,
    state.calendarEvents,
    state.scheduleOverrides,
    state.attendanceRecords,
  ]);

  const auditVerification = useMemo(
    () => verifyAuditChain(state.auditEvents),
    [state.auditEvents]
  );

  const discrepancies = useMemo(
    () => compareDiscrepancies(state.institutionalReports, computed.bySubject),
    [state.institutionalReports, computed.bySubject]
  );

  const widgetSnapshot = useMemo(() => {
    if (!activeSemester) return null;
    return buildWidgetSnapshot(
      activeSemester,
      computed.overall,
      computed.bySubject,
      state.subjects,
      state.timetableSlots,
      state.calendarEvents,
      state.scheduleOverrides,
      state.attendanceRecords
    );
  }, [
    activeSemester,
    computed.overall,
    computed.bySubject,
    state.subjects,
    state.timetableSlots,
    state.calendarEvents,
    state.scheduleOverrides,
    state.attendanceRecords,
  ]);

  // Persist widget snapshot contract for future Android AppWidget / iOS WidgetKit bridge
  useEffect(() => {
    if (!hydrated || !widgetSnapshot) return;
    AsyncStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, JSON.stringify(widgetSnapshot)).catch(() => {});
  }, [widgetSnapshot, hydrated]);

  const pref = state.profile?.themePreference ?? 'dark';
  const themeMode: 'light' | 'dark' =
    pref === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : pref;
  const colors = themeMode === 'dark' ? DARK_COLORS : LIGHT_COLORS;

  // --- Auth & lifecycle ---
  const signInLocal = useCallback((email: string, fullName?: string) => {
    setState((prev) => {
      if (prev.profile) {
        return {
          ...prev,
          profile: {
            ...prev.profile,
            email: email.trim() || prev.profile.email,
            fullName: fullName?.trim() || prev.profile.fullName,
            updatedAt: new Date().toISOString(),
          },
        };
      }
      const now = new Date().toISOString();
      return {
        ...prev,
        profile: {
          id: uuidV4(),
          email: email.trim() || 'student@local.app',
          fullName: fullName?.trim() || 'Student',
          universityName: '',
          course: '',
          branch: '',
          semesterLabel: 'Semester 1',
          section: '',
          academicYear: `${new Date().getFullYear()}–${String(new Date().getFullYear() + 1).slice(2)}`,
          defaultTargetPct: 75,
          leavePolicy: 'exclude',
          onboardingCompleted: false,
          themePreference: 'dark',
          createdAt: now,
          updatedAt: now,
        },
      };
    });
  }, []);

  const signInSupabase = useCallback(async (email: string, password: string) => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false, error: 'Supabase environment variables are not configured.' };
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.user) return { ok: false, error: error?.message ?? 'Sign-in failed.' };
    signInLocal(data.user.email ?? email, data.user.user_metadata?.full_name);
    return { ok: true };
  }, [signInLocal]);

  const signUpSupabase = useCallback(async (email: string, password: string, fullName: string) => {
    const sb = getSupabaseClient();
    if (!sb) return { ok: false, error: 'Supabase environment variables are not configured.' };
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) return { ok: false, error: error.message };
    if (data.user) {
      signInLocal(data.user.email ?? email, fullName);
    }
    return { ok: true };
  }, [signInLocal]);

  const signOut = useCallback(async () => {
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    setState(buildEmptyWorkspace(isSupabaseConfigured ? 'supabase' : 'local'));
  }, []);

  const loadDemoData = useCallback(() => {
    setState(buildDemoWorkspace(isSupabaseConfigured ? 'supabase' : 'local'));
  }, []);

  const startFreshWorkspace = useCallback(() => {
    setState(buildEmptyWorkspace(isSupabaseConfigured ? 'supabase' : 'local'));
  }, []);

  const importWorkspaceBackup = useCallback((rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson);
      const next: WorkspaceState = parsed.data ?? parsed;
      if (!next || !Array.isArray(next.semesters) || !Array.isArray(next.subjects)) {
        return { ok: false, error: 'Backup file format is invalid.' };
      }
      setState({ ...next, mode: isSupabaseConfigured ? 'supabase' : 'local' });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  }, []);

  const deleteAccountAndData = useCallback(async () => {
    const sb = getSupabaseClient();
    if (sb) {
      await sb.functions.invoke('delete-account').catch(() => {});
      await sb.auth.signOut().catch(() => {});
    }
    await AsyncStorage.multiRemove([STORAGE_KEY, WIDGET_SNAPSHOT_STORAGE_KEY]).catch(() => {});
    setState(buildEmptyWorkspace(isSupabaseConfigured ? 'supabase' : 'local'));
  }, []);

  // --- Profile & onboarding ---
  const updateProfile = useCallback((patch: Partial<StudentProfile>) => {
    setState((prev) => {
      if (!prev.profile) return prev;
      return {
        ...prev,
        profile: { ...prev.profile, ...patch, updatedAt: new Date().toISOString() },
      };
    });
  }, []);

  const updateThemePreference = useCallback((prefNext: ThemePreference) => {
    setState((prev) => {
      if (!prev.profile) return prev;
      return {
        ...prev,
        profile: { ...prev.profile, themePreference: prefNext, updatedAt: new Date().toISOString() },
      };
    });
  }, []);

  const completeOnboarding = useCallback<AppContextValue['completeOnboarding']>((payload) => {
    const now = new Date().toISOString();
    const userId = uuidV4();
    const semId = uuidV4();
    const colorsList = SUBJECT_PALETTE;

    setState((prev) => {
      const profile: StudentProfile = {
        ...payload.profile,
        id: prev.profile?.id ?? userId,
        onboardingCompleted: true,
        createdAt: prev.profile?.createdAt ?? now,
        updatedAt: now,
      };
      const semester: Semester = {
        id: semId,
        userId: profile.id,
        name: payload.semester.name,
        academicYear: payload.semester.academicYear,
        startDate: payload.semester.startDate,
        endDate: payload.semester.endDate,
        targetAttendancePct: payload.semester.targetAttendancePct,
        leavePolicy: payload.semester.leavePolicy,
        alternatingAnchorDate: payload.semester.startDate,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };

      const subjects: Subject[] = (payload.subjects ?? []).map((s, idx) => ({
        ...s,
        id: uuidV4(),
        userId: profile.id,
        semesterId: semId,
        color: s.color || colorsList[idx % colorsList.length],
        archived: false,
        createdAt: now,
        updatedAt: now,
      }));

      const subjectByName = new Map(subjects.map((s) => [s.name.toLowerCase(), s]));
      const timetableSlots: TimetableSlot[] = [];

      for (const draft of payload.timetableDrafts ?? []) {
        let sub = subjectByName.get(draft.subjectName.toLowerCase());
        if (!sub) {
          sub = {
            id: uuidV4(),
            userId: profile.id,
            semesterId: semId,
            code: draft.subjectCode || `SUB${subjects.length + 1}`,
            name: draft.subjectName,
            shortName: draft.subjectName.slice(0, 6).toUpperCase(),
            facultyName: draft.facultyName,
            room: draft.room,
            kind: draft.sessionType,
            color: colorsList[subjects.length % colorsList.length],
            credits: 3,
            targetAttendancePct: payload.semester.targetAttendancePct,
            archived: false,
            createdAt: now,
            updatedAt: now,
          };
          subjects.push(sub);
          subjectByName.set(sub.name.toLowerCase(), sub);
        }
        timetableSlots.push({
          id: uuidV4(),
          userId: profile.id,
          semesterId: semId,
          subjectId: sub.id,
          weekday: draft.weekday,
          startTime: draft.startTime,
          endTime: draft.endTime,
          room: draft.room,
          facultyName: draft.facultyName,
          sessionType: draft.sessionType,
          weekPattern: 'every',
          createdAt: now,
          updatedAt: now,
        });
      }

      const calendarEvents: CalendarEvent[] = (payload.calendarEvents ?? []).map((e) => ({
        ...e,
        id: uuidV4(),
        userId: profile.id,
        semesterId: semId,
        createdAt: now,
        updatedAt: now,
      }));

      return {
        ...prev,
        profile,
        semesters: [semester],
        activeSemesterId: semId,
        subjects,
        timetableSlots,
        calendarEvents,
        scheduleOverrides: [],
        attendanceRecords: [],
        auditEvents: [],
        leaveRecords: [],
        evidenceDocuments: [],
        institutionalReports: [],
      };
    });
  }, []);

  const updateSemesterPolicy = useCallback<AppContextValue['updateSemesterPolicy']>((patch) => {
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((s) =>
        s.id === prev.activeSemesterId
          ? { ...s, ...patch, updatedAt: new Date().toISOString() }
          : s
      ),
    }));
  }, []);

  const updateNotificationPreferences = useCallback((patch: Partial<NotificationPreferences>) => {
    setState((prev) => ({
      ...prev,
      notificationPreferences: {
        ...prev.notificationPreferences,
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    }));
  }, []);

  // --- Subjects & Schedule ---
  const addSubject = useCallback<AppContextValue['addSubject']>(
    (sub) => {
      if (!activeSemester) return null;
      const now = new Date().toISOString();
      const created: Subject = {
        ...sub,
        id: uuidV4(),
        userId: state.profile?.id ?? 'local-student',
        semesterId: activeSemester.id,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, subjects: [...prev.subjects, created] }));
      return created;
    },
    [activeSemester, state.profile?.id]
  );

  const updateSubject = useCallback((id: string, patch: Partial<Subject>) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id === id ? { ...s, ...patch, updatedAt: new Date().toISOString() } : s
      ),
    }));
  }, []);

  const deleteSubject = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
      timetableSlots: prev.timetableSlots.filter((sl) => sl.subjectId !== id),
    }));
  }, []);

  const addTimetableSlot = useCallback<AppContextValue['addTimetableSlot']>((slot) => {
    setState((prev) => {
      const semId = prev.activeSemesterId;
      if (!semId) return prev;
      const now = new Date().toISOString();
      const created: TimetableSlot = {
        ...slot,
        id: uuidV4(),
        userId: prev.profile?.id ?? 'local-student',
        semesterId: semId,
        createdAt: now,
        updatedAt: now,
      };
      const ev = appendAudit(prev, {
        entityType: 'schedule',
        entityId: created.id,
        action: 'created',
        previousValue: null,
        newValue: { weekday: created.weekday, startTime: created.startTime, endTime: created.endTime, weekPattern: created.weekPattern },
        reason: 'Added recurring timetable slot (past records untouched)',
      });
      return {
        ...prev,
        timetableSlots: [...prev.timetableSlots, created],
        auditEvents: [...prev.auditEvents, ev],
      };
    });
  }, []);

  const deleteTimetableSlot = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.timetableSlots.find((s) => s.id === id);
      if (!target) return prev;
      const ev = appendAudit(prev, {
        entityType: 'schedule',
        entityId: id,
        action: 'removed',
        previousValue: { weekday: target.weekday, startTime: target.startTime, subjectId: target.subjectId },
        newValue: { removed: true },
        reason: 'Removed future timetable slot (historical attendance preserved)',
      });
      return {
        ...prev,
        timetableSlots: prev.timetableSlots.filter((s) => s.id !== id),
        auditEvents: [...prev.auditEvents, ev],
      };
    });
  }, []);

  const addCalendarEvent = useCallback<AppContextValue['addCalendarEvent']>((event) => {
    setState((prev) => {
      const semId = prev.activeSemesterId;
      if (!semId) return prev;
      const now = new Date().toISOString();
      const created: CalendarEvent = {
        ...event,
        id: uuidV4(),
        userId: prev.profile?.id ?? 'local-student',
        semesterId: semId,
        createdAt: now,
        updatedAt: now,
      };
      return { ...prev, calendarEvents: [...prev.calendarEvents, created] };
    });
  }, []);

  const bulkAddCalendarEvents = useCallback<AppContextValue['bulkAddCalendarEvents']>((events) => {
    setState((prev) => {
      const semId = prev.activeSemesterId;
      if (!semId) return prev;
      const now = new Date().toISOString();
      const added: CalendarEvent[] = events.map((e) => ({
        ...e,
        id: uuidV4(),
        userId: prev.profile?.id ?? 'local-student',
        semesterId: semId,
        createdAt: now,
        updatedAt: now,
      }));
      return { ...prev, calendarEvents: [...prev.calendarEvents, ...added] };
    });
  }, []);

  const deleteCalendarEvent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
    }));
  }, []);

  const addScheduleOverride = useCallback<AppContextValue['addScheduleOverride']>((override) => {
    setState((prev) => {
      const semId = prev.activeSemesterId;
      if (!semId) return prev;
      const created: ScheduleOverride = {
        ...override,
        id: uuidV4(),
        userId: prev.profile?.id ?? 'local-student',
        semesterId: semId,
        createdAt: new Date().toISOString(),
      };
      return { ...prev, scheduleOverrides: [...prev.scheduleOverrides, created] };
    });
  }, []);

  const deleteScheduleOverride = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      scheduleOverrides: prev.scheduleOverrides.filter((o) => o.id !== id),
    }));
  }, []);

  // --- Attendance punching (append-only hash-chained audit trail) ---
  const punchAttendance = useCallback<AppContextValue['punchAttendance']>(
    (session, status, options) => {
      setState((prev) => {
        const semId = prev.activeSemesterId;
        if (!semId) return prev;
        const now = new Date().toISOString();
        const existing = prev.attendanceRecords.find((r) => r.sessionKey === session.sessionKey);

        if (existing) {
          const updated: AttendanceRecord = {
            ...existing,
            status,
            notes: options?.notes ?? existing.notes,
            leaveRecordId: options?.leaveRecordId ?? existing.leaveRecordId,
            revision: existing.revision + 1,
            updatedAt: now,
          };
          const ev = appendAudit(prev, {
            entityType: 'attendance',
            entityId: existing.id,
            action: 'updated',
            previousValue: { status: existing.status, notes: existing.notes, revision: existing.revision },
            newValue: { status: updated.status, notes: updated.notes, revision: updated.revision },
            reason: options?.reason ?? 'Manual attendance status correction',
          });
          return {
            ...prev,
            attendanceRecords: prev.attendanceRecords.map((r) =>
              r.id === existing.id ? updated : r
            ),
            auditEvents: [...prev.auditEvents, ev],
          };
        }

        const created: AttendanceRecord = {
          id: uuidV4(),
          userId: prev.profile?.id ?? 'local-student',
          semesterId: semId,
          sessionKey: session.sessionKey,
          subjectId: session.subjectId,
          subjectNameSnapshot: session.subjectName,
          date: session.date,
          startTime: session.startTime,
          endTime: session.endTime,
          sessionType: session.sessionType,
          status,
          notes: options?.notes ?? '',
          leaveRecordId: options?.leaveRecordId,
          revision: 1,
          createdAt: now,
          updatedAt: now,
        };
        const ev = appendAudit(prev, {
          entityType: 'attendance',
          entityId: created.id,
          action: 'created',
          previousValue: null,
          newValue: {
            subject: created.subjectNameSnapshot,
            date: created.date,
            startTime: created.startTime,
            status: created.status,
          },
          reason: options?.reason ?? 'Quick attendance punch',
        });
        return {
          ...prev,
          attendanceRecords: [...prev.attendanceRecords, created],
          auditEvents: [...prev.auditEvents, ev],
        };
      });
    },
    []
  );

  const editAttendanceRecord = useCallback<AppContextValue['editAttendanceRecord']>(
    (recordId, status, notes, reason) => {
      setState((prev) => {
        const existing = prev.attendanceRecords.find((r) => r.id === recordId);
        if (!existing) return prev;
        const now = new Date().toISOString();
        const updated: AttendanceRecord = {
          ...existing,
          status,
          notes,
          revision: existing.revision + 1,
          updatedAt: now,
        };
        const ev = appendAudit(prev, {
          entityType: 'attendance',
          entityId: existing.id,
          action: 'updated',
          previousValue: { status: existing.status, notes: existing.notes, revision: existing.revision },
          newValue: { status: updated.status, notes: updated.notes, revision: updated.revision },
          reason: reason.trim() || 'Manual record correction',
        });
        return {
          ...prev,
          attendanceRecords: prev.attendanceRecords.map((r) => (r.id === recordId ? updated : r)),
          auditEvents: [...prev.auditEvents, ev],
        };
      });
    },
    []
  );

  // --- Leaves & Evidence ---
  const addLeaveRecord = useCallback<AppContextValue['addLeaveRecord']>(
    (leave) => {
      if (!activeSemester) return null;
      const now = new Date().toISOString();
      const seqNum = state.leaveRecords.length + 1;
      const leaveCode = `LV-${new Date().getFullYear()}-${String(seqNum).padStart(3, '0')}`;
      const created: LeaveRecord = {
        ...leave,
        id: uuidV4(),
        userId: state.profile?.id ?? 'local-student',
        semesterId: activeSemester.id,
        leaveCode,
        submittedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => {
        const ev = appendAudit(prev, {
          entityType: 'leave',
          entityId: created.id,
          action: 'created',
          previousValue: null,
          newValue: { leaveCode, startDate: created.startDate, endDate: created.endDate, category: created.category },
          reason: created.reason,
        });
        return {
          ...prev,
          leaveRecords: [created, ...prev.leaveRecords],
          auditEvents: [...prev.auditEvents, ev],
        };
      });
      return created;
    },
    [activeSemester, state.leaveRecords.length, state.profile?.id]
  );

  const updateLeaveStatus = useCallback((id: string, approvalStatus: LeaveApprovalStatus) => {
    setState((prev) => ({
      ...prev,
      leaveRecords: prev.leaveRecords.map((l) =>
        l.id === id ? { ...l, approvalStatus, updatedAt: new Date().toISOString() } : l
      ),
    }));
  }, []);

  const deleteLeaveRecord = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      leaveRecords: prev.leaveRecords.filter((l) => l.id !== id),
    }));
  }, []);

  const addEvidenceDocument = useCallback<AppContextValue['addEvidenceDocument']>(
    (doc) => {
      const userId = state.profile?.id ?? 'local-student';
      const created: EvidenceDocument = {
        ...doc,
        id: uuidV4(),
        userId,
        semesterId: activeSemester?.id,
        storagePath: `${userId}/${doc.fileName}`,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => {
        const ev = appendAudit(prev, {
          entityType: 'evidence',
          entityId: created.id,
          action: 'attached',
          previousValue: null,
          newValue: { title: created.title, category: created.category, fileName: created.fileName, checksum: created.sha256Checksum.slice(0, 16) },
          reason: 'Added supporting evidence to private locker',
        });
        return {
          ...prev,
          evidenceDocuments: [created, ...prev.evidenceDocuments],
          auditEvents: [...prev.auditEvents, ev],
        };
      });
      return created;
    },
    [activeSemester?.id, state.profile?.id]
  );

  const deleteEvidenceDocument = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      evidenceDocuments: prev.evidenceDocuments.filter((d) => d.id !== id),
    }));
  }, []);

  // --- Discrepancies ---
  const addInstitutionalReport = useCallback<AppContextValue['addInstitutionalReport']>((report) => {
    setState((prev) => {
      const semId = prev.activeSemesterId;
      if (!semId) return prev;
      const now = new Date().toISOString();
      const created: InstitutionalReport = {
        ...report,
        id: uuidV4(),
        userId: prev.profile?.id ?? 'local-student',
        semesterId: semId,
        createdAt: now,
        updatedAt: now,
      };
      const ev = appendAudit(prev, {
        entityType: 'discrepancy',
        entityId: created.id,
        action: 'created',
        previousValue: null,
        newValue: {
          sourceLabel: created.sourceLabel,
          institutionPercentage: created.institutionPercentage,
          disputedDates: created.disputedDates,
        },
        reason: 'Logged institution-reported attendance for comparison',
      });
      return {
        ...prev,
        institutionalReports: [created, ...prev.institutionalReports],
        auditEvents: [...prev.auditEvents, ev],
      };
    });
  }, []);

  const updateInstitutionalReportStatus = useCallback((id: string, status: DiscrepancyStatus) => {
    setState((prev) => ({
      ...prev,
      institutionalReports: prev.institutionalReports.map((r) =>
        r.id === id ? { ...r, status, updatedAt: new Date().toISOString() } : r
      ),
    }));
  }, []);

  const deleteInstitutionalReport = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      institutionalReports: prev.institutionalReports.filter((r) => r.id !== id),
    }));
  }, []);

  const value: AppContextValue = {
    hydrated,
    state,
    activeSemester,
    themeMode,
    colors,
    overall: computed.overall,
    subjectStats: computed.bySubject,
    schedule: computed.schedule,
    heatmap: computed.heatmap,
    auditVerification,
    discrepancies,
    widgetSnapshot,
    supabaseReady: isSupabaseConfigured,
    signInLocal,
    signInSupabase,
    signUpSupabase,
    signOut,
    loadDemoData,
    startFreshWorkspace,
    importWorkspaceBackup,
    deleteAccountAndData,
    updateProfile,
    completeOnboarding,
    updateThemePreference,
    updateSemesterPolicy,
    updateNotificationPreferences,
    addSubject,
    updateSubject,
    deleteSubject,
    addTimetableSlot,
    deleteTimetableSlot,
    bulkAddCalendarEvents,
    addCalendarEvent,
    deleteCalendarEvent,
    addScheduleOverride,
    deleteScheduleOverride,
    punchAttendance,
    editAttendanceRecord,
    addLeaveRecord,
    updateLeaveStatus,
    deleteLeaveRecord,
    addEvidenceDocument,
    deleteEvidenceDocument,
    addInstitutionalReport,
    updateInstitutionalReportStatus,
    deleteInstitutionalReport,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

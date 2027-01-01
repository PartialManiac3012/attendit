export type AttendanceStatus = 'present' | 'absent' | 'leave' | 'cancelled' | 'unrecorded';

export type LeavePolicy = 'exclude' | 'count_absent' | 'count_present';

export type SessionType = 'lecture' | 'lab' | 'tutorial' | 'seminar';

export type WeekPattern = 'every' | 'week_a' | 'week_b';

export type CalendarEventType =
  | 'working_day'
  | 'holiday'
  | 'semester_break'
  | 'exam'
  | 'vacation'
  | 'special_working_day';

export type ScheduleOverrideType = 'extra' | 'cancelled' | 'rescheduled';

export type LeaveCategory = 'medical' | 'academic' | 'personal' | 'family' | 'duty' | 'other';

export type LeaveApprovalStatus =
  | 'not_required'
  | 'draft'
  | 'submitted'
  | 'pending'
  | 'approved'
  | 'rejected';

export type EvidenceCategory =
  | 'medical'
  | 'leave_application'
  | 'notice'
  | 'portal_screenshot'
  | 'attendance_sheet'
  | 'timetable'
  | 'calendar'
  | 'other';

export type DiscrepancyStatus = 'open' | 'under_review' | 'resolved' | 'documented';

export type RiskLevel = 'safe' | 'watch' | 'high' | 'critical';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface StudentProfile {
  id: string;
  email: string;
  fullName: string;
  universityName: string;
  course: string;
  branch: string;
  semesterLabel: string;
  section: string;
  academicYear: string;
  defaultTargetPct: number;
  leavePolicy: LeavePolicy;
  onboardingCompleted: boolean;
  themePreference: ThemePreference;
  createdAt: string;
  updatedAt: string;
}

export interface Semester {
  id: string;
  userId: string;
  name: string;
  academicYear: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  targetAttendancePct: number;
  leavePolicy: LeavePolicy;
  alternatingAnchorDate: string; // YYYY-MM-DD Monday of Week A
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  userId: string;
  semesterId: string;
  code: string;
  name: string;
  shortName: string;
  facultyName: string;
  room: string;
  kind: SessionType;
  color: string;
  credits: number;
  targetAttendancePct: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TimetableSlot {
  id: string;
  userId: string;
  semesterId: string;
  subjectId: string;
  weekday: number; // 0=Sun .. 6=Sat
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  room: string;
  facultyName: string;
  sessionType: SessionType;
  weekPattern: WeekPattern;
  labGroup?: string;
  effectiveFrom?: string;
  effectiveUntil?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  userId: string;
  semesterId: string;
  title: string;
  eventType: CalendarEventType;
  startDate: string;
  endDate: string;
  followWeekday?: number; // For special_working_day following another weekday's schedule
  notes: string;
  source: 'manual' | 'parsed_verified';
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleOverride {
  id: string;
  userId: string;
  semesterId: string;
  overrideType: ScheduleOverrideType;
  originalSlotId?: string;
  originalDate?: string;
  subjectId: string;
  date: string;
  startTime: string;
  endTime: string;
  room: string;
  sessionType: SessionType;
  notes: string;
  createdAt: string;
}

export interface ScheduledSession {
  sessionKey: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  subjectColor: string;
  facultyName: string;
  room: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  weekPattern: WeekPattern;
  labGroup?: string;
  source: 'timetable' | 'special_day' | 'extra' | 'rescheduled';
  isCancelledByOverride: boolean;
  slotId?: string;
  overrideId?: string;
  notes?: string;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  semesterId: string;
  sessionKey: string;
  subjectId: string;
  subjectNameSnapshot: string;
  date: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  status: AttendanceStatus;
  notes: string;
  leaveRecordId?: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceAuditEvent {
  id: string;
  userId: string;
  sequenceNumber: number;
  entityType: 'attendance' | 'leave' | 'evidence' | 'discrepancy' | 'schedule';
  entityId: string;
  action: 'created' | 'updated' | 'attached' | 'removed' | 'verified';
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown>;
  reason: string;
  createdAt: string;
  prevHash: string;
  eventHash: string;
}

export interface LeaveRecord {
  id: string;
  userId: string;
  semesterId: string;
  leaveCode: string;
  startDate: string;
  endDate: string;
  subjectIds: string[];
  category: LeaveCategory;
  reason: string;
  notes: string;
  approvalStatus: LeaveApprovalStatus;
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceDocument {
  id: string;
  userId: string;
  semesterId?: string;
  title: string;
  category: EvidenceCategory;
  documentDate: string;
  subjectId?: string;
  leaveRecordId?: string;
  discrepancyId?: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  storagePath: string;
  localDataUrl?: string; // Used in local-first mode for real preview/download
  sha256Checksum: string;
  notes: string;
  createdAt: string;
}

export interface InstitutionalReport {
  id: string;
  userId: string;
  semesterId: string;
  subjectId: string;
  reportedOn: string;
  sourceLabel: string;
  institutionConducted?: number;
  institutionAttended?: number;
  institutionPercentage: number;
  disputedDates: string[];
  explanation: string;
  status: DiscrepancyStatus;
  evidenceIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPreferences {
  userId: string;
  upcomingClassEnabled: boolean;
  upcomingMinutesBefore: number;
  postClassPunchEnabled: boolean;
  unrecordedDailyEnabled: boolean;
  unrecordedReminderTime: string;
  shortageWarningEnabled: boolean;
  lowRiskAlertEnabled: boolean;
  leaveReminderEnabled: boolean;
  updatedAt: string;
}

export interface SubjectStats {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  subjectColor: string;
  kind: SessionType;
  targetPct: number;
  totalScheduledToDate: number;
  conducted: number;
  attended: number;
  absent: number;
  leaves: number;
  cancelled: number;
  unrecorded: number;
  percentage: number | null; // null if 0 conducted
  safeAbsences: number;
  classesNeededToRecover: number;
  upcomingScheduled: number;
  recentPercentage: number | null;
  projectedEndPct: number | null;
  riskLevel: RiskLevel;
  riskReasons: string[];
  deltaFromTarget: number;
}

export interface OverallStats {
  totalScheduledToDate: number;
  conducted: number;
  attended: number;
  absent: number;
  leaves: number;
  cancelled: number;
  unrecorded: number;
  percentage: number | null;
  targetPct: number;
  safeAbsences: number;
  classesNeededToRecover: number;
  semesterProgressPct: number;
  elapsedDays: number;
  totalSemesterDays: number;
  subjectsAtRisk: number;
}

export type HeatmapDayKind =
  | 'present'
  | 'absent'
  | 'leave'
  | 'mixed'
  | 'holiday'
  | 'exam'
  | 'cancelled'
  | 'unrecorded'
  | 'no_class';

export interface HeatmapDay {
  date: string;
  kind: HeatmapDayKind;
  present: number;
  absent: number;
  leave: number;
  cancelled: number;
  unrecorded: number;
  totalScheduled: number;
  eventTitle?: string;
}

export interface DiscrepancyComparison {
  report: InstitutionalReport;
  subjectName: string;
  subjectCode: string;
  personalConducted: number;
  personalAttended: number;
  personalPercentage: number | null;
  percentageDiff: number | null; // personal - institution
  conductedDiff: number | null;
  attendedDiff: number | null;
  hasMismatch: boolean;
}

export interface WidgetSnapshot {
  generatedAt: string;
  overallPercentage: number | null;
  targetPct: number;
  safeAbsences: number;
  selectedSubject: {
    id: string;
    name: string;
    code: string;
    percentage: number | null;
    color: string;
  } | null;
  nextClass: {
    sessionKey: string;
    subjectName: string;
    startTime: string;
    endTime: string;
    room: string;
    date: string;
  } | null;
  unrecordedTodayCount: number;
  deepLinks: {
    dashboard: string;
    quickPunch: string;
  };
}

export interface WorkspaceState {
  profile: StudentProfile | null;
  semesters: Semester[];
  activeSemesterId: string | null;
  subjects: Subject[];
  timetableSlots: TimetableSlot[];
  calendarEvents: CalendarEvent[];
  scheduleOverrides: ScheduleOverride[];
  attendanceRecords: AttendanceRecord[];
  auditEvents: AttendanceAuditEvent[];
  leaveRecords: LeaveRecord[];
  evidenceDocuments: EvidenceDocument[];
  institutionalReports: InstitutionalReport[];
  notificationPreferences: NotificationPreferences;
  mode: 'local' | 'supabase';
}

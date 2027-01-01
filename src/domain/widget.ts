// Native mobile home-screen widget snapshot builder & shared storage contract.
// Android AppWidget (Glance / RemoteViews) and iOS WidgetKit extensions consume this JSON snapshot
// via App Groups / SharedPreferences in native releases without altering business logic.

import { todayIso } from './date';
import { getSessionsForDate } from './schedule';
import type {
  AttendanceRecord,
  CalendarEvent,
  OverallStats,
  ScheduleOverride,
  Semester,
  Subject,
  SubjectStats,
  TimetableSlot,
  WidgetSnapshot,
} from './types';

export const WIDGET_SNAPSHOT_STORAGE_KEY = 'attendit.widget.snapshot.v1';

export function buildWidgetSnapshot(
  semester: Semester,
  overall: OverallStats,
  bySubject: SubjectStats[],
  subjects: Subject[],
  slots: TimetableSlot[],
  calendarEvents: CalendarEvent[],
  overrides: ScheduleOverride[],
  attendanceRecords: AttendanceRecord[],
  selectedSubjectId?: string
): WidgetSnapshot {
  const today = todayIso();
  const todaySessions = getSessionsForDate(
    today,
    semester,
    subjects,
    slots,
    calendarEvents,
    overrides
  ).filter((s) => !s.isCancelledByOverride);

  const recKeys = new Set(attendanceRecords.map((r) => r.sessionKey));
  const nowHHMM = `${String(new Date().getHours()).padStart(2, '0')}:${String(
    new Date().getMinutes()
  ).padStart(2, '0')}`;

  const next =
    todaySessions.find((s) => s.endTime >= nowHHMM) ?? todaySessions[0] ?? null;
  const unrecordedTodayCount = todaySessions.filter((s) => !recKeys.has(s.sessionKey)).length;

  const chosen =
    bySubject.find((s) => s.subjectId === selectedSubjectId) ??
    [...bySubject].sort((a, b) => (a.percentage ?? 100) - (b.percentage ?? 100))[0] ??
    null;

  return {
    generatedAt: new Date().toISOString(),
    overallPercentage: overall.percentage,
    targetPct: overall.targetPct,
    safeAbsences: overall.safeAbsences,
    selectedSubject: chosen
      ? {
          id: chosen.subjectId,
          name: chosen.subjectName,
          code: chosen.subjectCode,
          percentage: chosen.percentage,
          color: chosen.subjectColor,
        }
      : null,
    nextClass: next
      ? {
          sessionKey: next.sessionKey,
          subjectName: next.subjectName,
          startTime: next.startTime,
          endTime: next.endTime,
          room: next.room,
          date: next.date,
        }
      : null,
    unrecordedTodayCount,
    deepLinks: {
      dashboard: 'attendit:///',
      quickPunch: 'attendit:///?action=quick-punch',
    },
  };
}

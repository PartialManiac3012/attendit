// Schedule generation engine.
// Converts timetable slots + academic calendar + overrides into expected sessions
// without ever assuming classes were attended or rewriting past attendance snapshots.

import { enumerateDates, getWeekday, isAlternatingWeekB } from './date';
import type {
  CalendarEvent,
  ScheduleOverride,
  ScheduledSession,
  Semester,
  Subject,
  TimetableSlot,
} from './types';

export function getCalendarEventForDate(
  dateIso: string,
  events: CalendarEvent[]
): CalendarEvent | undefined {
  // Precedence: special_working_day > exam > holiday > semester_break > vacation > working_day
  const matching = events.filter((e) => e.startDate <= dateIso && dateIso <= e.endDate);
  if (matching.length === 0) return undefined;
  const priority: Record<CalendarEvent['eventType'], number> = {
    special_working_day: 6,
    exam: 5,
    holiday: 4,
    semester_break: 3,
    vacation: 2,
    working_day: 1,
  };
  return matching.sort((a, b) => priority[b.eventType] - priority[a.eventType])[0];
}

export function isNonInstructionalEvent(ev?: CalendarEvent): boolean {
  if (!ev) return false;
  return (
    ev.eventType === 'holiday' ||
    ev.eventType === 'semester_break' ||
    ev.eventType === 'vacation' ||
    ev.eventType === 'exam'
  );
}

export function buildSessionKey(date: string, startTime: string, subjectId: string, suffix = ''): string {
  const cleanTime = startTime.replace(':', '');
  return `${date}_${cleanTime}_${subjectId}${suffix ? `_${suffix}` : ''}`;
}

export function getSessionsForDate(
  dateIso: string,
  semester: Semester,
  subjects: Subject[],
  slots: TimetableSlot[],
  calendarEvents: CalendarEvent[],
  overrides: ScheduleOverride[]
): ScheduledSession[] {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const calEvent = getCalendarEventForDate(dateIso, calendarEvents);
  const isBlockedDay = isNonInstructionalEvent(calEvent);
  const isSpecial = calEvent?.eventType === 'special_working_day';
  const effectiveWeekday =
    isSpecial && typeof calEvent?.followWeekday === 'number'
      ? calEvent.followWeekday
      : getWeekday(dateIso);
  const isWeekB = isAlternatingWeekB(dateIso, semester.alternatingAnchorDate);

  const sessions: ScheduledSession[] = [];

  // Map cancelled or rescheduled original slots for this date
  const cancelledSlotKeys = new Set<string>();
  const dayOverrides = overrides.filter((o) => o.date === dateIso);
  for (const ov of overrides) {
    if (
      (ov.overrideType === 'cancelled' || ov.overrideType === 'rescheduled') &&
      ov.originalSlotId &&
      (ov.originalDate === dateIso || (!ov.originalDate && ov.date === dateIso))
    ) {
      cancelledSlotKeys.add(ov.originalSlotId);
    }
  }

  // Regular timetable slots (skipped on holidays/breaks/exams unless special working day)
  if (!isBlockedDay) {
    for (const slot of slots) {
      if (slot.weekday !== effectiveWeekday) continue;
      if (slot.effectiveFrom && dateIso < slot.effectiveFrom) continue;
      if (slot.effectiveUntil && dateIso > slot.effectiveUntil) continue;
      if (slot.weekPattern === 'week_a' && isWeekB) continue;
      if (slot.weekPattern === 'week_b' && !isWeekB) continue;

      const sub = subjectMap.get(slot.subjectId);
      if (!sub || sub.archived) continue;

      const isCancelled = cancelledSlotKeys.has(slot.id);
      sessions.push({
        sessionKey: buildSessionKey(dateIso, slot.startTime, slot.subjectId, slot.id.slice(-4)),
        subjectId: sub.id,
        subjectName: sub.name,
        subjectCode: sub.code,
        subjectColor: sub.color,
        facultyName: slot.facultyName || sub.facultyName,
        room: slot.room || sub.room,
        date: dateIso,
        startTime: slot.startTime,
        endTime: slot.endTime,
        sessionType: slot.sessionType,
        weekPattern: slot.weekPattern,
        labGroup: slot.labGroup,
        source: isSpecial ? 'special_day' : 'timetable',
        isCancelledByOverride: isCancelled,
        slotId: slot.id,
      });
    }
  }

  // Add extra or rescheduled-into-this-date classes
  for (const ov of dayOverrides) {
    if (ov.overrideType === 'extra' || ov.overrideType === 'rescheduled') {
      const sub = subjectMap.get(ov.subjectId);
      if (!sub) continue;
      sessions.push({
        sessionKey: buildSessionKey(dateIso, ov.startTime, ov.subjectId, ov.id.slice(-4)),
        subjectId: sub.id,
        subjectName: sub.name,
        subjectCode: sub.code,
        subjectColor: sub.color,
        facultyName: sub.facultyName,
        room: ov.room || sub.room,
        date: dateIso,
        startTime: ov.startTime,
        endTime: ov.endTime,
        sessionType: ov.sessionType,
        weekPattern: 'every',
        source: ov.overrideType === 'extra' ? 'extra' : 'rescheduled',
        isCancelledByOverride: false,
        overrideId: ov.id,
        notes: ov.notes,
      });
    }
  }

  return sessions.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function generateSemesterSchedule(
  semester: Semester,
  subjects: Subject[],
  slots: TimetableSlot[],
  calendarEvents: CalendarEvent[],
  overrides: ScheduleOverride[],
  rangeStart?: string,
  rangeEnd?: string
): ScheduledSession[] {
  const start = rangeStart && rangeStart > semester.startDate ? rangeStart : semester.startDate;
  const end = rangeEnd && rangeEnd < semester.endDate ? rangeEnd : semester.endDate;
  const dates = enumerateDates(start, end);
  const all: ScheduledSession[] = [];
  for (const d of dates) {
    const daySessions = getSessionsForDate(d, semester, subjects, slots, calendarEvents, overrides);
    all.push(...daySessions);
  }
  return all;
}

// Pure attendance calculations, risk prediction engine, simulator, and heatmap builder.

import { addDays, diffDays, enumerateDates, todayIso } from './date';
import {
  generateSemesterSchedule,
  getCalendarEventForDate,
  getSessionsForDate,
} from './schedule';
import type {
  AttendanceRecord,
  AttendanceStatus,
  CalendarEvent,
  HeatmapDay,
  LeavePolicy,
  OverallStats,
  RiskLevel,
  ScheduleOverride,
  ScheduledSession,
  Semester,
  Subject,
  SubjectStats,
  TimetableSlot,
} from './types';

export function roundPct(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Computes how many consecutive future classes a student can safely skip
 * while remaining at or above targetPct.
 */
export function calculateSafeAbsences(
  attended: number,
  conducted: number,
  targetPct: number
): number {
  if (conducted === 0 || targetPct <= 0) return 0;
  if (targetPct >= 100) return attended === conducted ? 0 : 0;
  const maxTotal = Math.floor((attended * 100) / targetPct);
  return Math.max(0, maxTotal - conducted);
}

/**
 * Computes how many consecutive future classes must be attended to recover
 * to at least targetPct.
 */
export function calculateRecoveryClasses(
  attended: number,
  conducted: number,
  targetPct: number
): number {
  if (targetPct <= 0) return 0;
  if (conducted === 0) return 0;
  const current = (attended / conducted) * 100;
  if (current >= targetPct) return 0;
  if (targetPct >= 100) return Infinity;
  const r = targetPct / 100;
  const needed = Math.ceil((r * conducted - attended) / (1 - r));
  return Math.max(0, needed);
}

export function resolveEffectiveAttendance(
  attendedCount: number,
  absentCount: number,
  leaveCount: number,
  policy: LeavePolicy
): { attended: number; conducted: number } {
  if (policy === 'count_absent') {
    return {
      attended: attendedCount,
      conducted: attendedCount + absentCount + leaveCount,
    };
  }
  if (policy === 'count_present') {
    return {
      attended: attendedCount + leaveCount,
      conducted: attendedCount + absentCount + leaveCount,
    };
  }
  // 'exclude': excused leaves neither help nor penalize the percentage denominator
  return {
    attended: attendedCount,
    conducted: attendedCount + absentCount,
  };
}

export interface PredictRiskInput {
  percentage: number | null;
  targetPct: number;
  attended: number;
  conducted: number;
  upcomingScheduled: number;
  recentPercentage: number | null;
  safeAbsences: number;
  classesNeededToRecover: number;
}

export function predictSubjectRisk(input: PredictRiskInput): {
  projectedEndPct: number | null;
  riskLevel: RiskLevel;
  riskReasons: string[];
} {
  const {
    percentage,
    targetPct,
    attended,
    conducted,
    upcomingScheduled,
    recentPercentage,
    safeAbsences,
    classesNeededToRecover,
  } = input;

  if (percentage === null || conducted === 0) {
    return {
      projectedEndPct: null,
      riskLevel: 'safe',
      riskReasons: ['No conducted classes recorded yet for this subject.'],
    };
  }

  // Blend historical overall rate with recent 14-day rate for realistic projection
  const historicalRate = attended / conducted;
  const effectiveRate =
    recentPercentage !== null
      ? historicalRate * 0.65 + (recentPercentage / 100) * 0.35
      : historicalRate;

  const projectedAdditionalAttended = Math.round(upcomingScheduled * effectiveRate);
  const projectedTotalConducted = conducted + upcomingScheduled;
  const projectedEndPct =
    projectedTotalConducted > 0
      ? roundPct(((attended + projectedAdditionalAttended) / projectedTotalConducted) * 100)
      : percentage;

  const reasons: string[] = [];
  let riskLevel: RiskLevel = 'safe';

  if (percentage < targetPct - 8 || (classesNeededToRecover > upcomingScheduled && upcomingScheduled > 0)) {
    riskLevel = 'critical';
    if (classesNeededToRecover > upcomingScheduled && upcomingScheduled > 0) {
      reasons.push(
        `Needs ${classesNeededToRecover} consecutive classes to reach ${targetPct}%, but only ${upcomingScheduled} scheduled classes remain.`
      );
    } else {
      reasons.push(
        `Currently ${roundPct(targetPct - percentage)}% below the ${targetPct}% target (${classesNeededToRecover} consecutive classes required).`
      );
    }
  } else if (percentage < targetPct) {
    riskLevel = 'high';
    reasons.push(
      `Below the ${targetPct}% threshold by ${roundPct(targetPct - percentage)}%. Attend the next ${classesNeededToRecover} consecutive classes to recover.`
    );
  } else if (safeAbsences <= 1 || projectedEndPct < targetPct) {
    riskLevel = 'watch';
    if (safeAbsences === 0) {
      reasons.push(`Right at the boundary of ${targetPct}%. Missing the next class will drop below target.`);
    } else if (safeAbsences === 1) {
      reasons.push(`Only 1 safe absence left before dropping below ${targetPct}%.`);
    }
    if (projectedEndPct < targetPct) {
      reasons.push(
        `At your recent attendance pace (${roundPct(effectiveRate * 100)}%), projected end-of-semester attendance is ${projectedEndPct}%.`
      );
    }
  } else {
    riskLevel = 'safe';
    reasons.push(
      `On track at ${percentage}% with ${safeAbsences} safe absence${safeAbsences === 1 ? '' : 's'} remaining above ${targetPct}%.`
    );
  }

  if (recentPercentage !== null && Math.abs(recentPercentage - percentage) >= 6) {
    const dir = recentPercentage < percentage ? 'lower' : 'higher';
    reasons.push(
      `Recent 14-day pace (${recentPercentage}%) is ${dir} than your semester average (${percentage}%).`
    );
  }

  return { projectedEndPct, riskLevel, riskReasons: reasons };
}

export function calculateSubjectStats(
  subject: Subject,
  semester: Semester,
  scheduledSessions: ScheduledSession[],
  attendanceRecords: AttendanceRecord[],
  asOfDate = todayIso()
): SubjectStats {
  const targetPct = subject.targetAttendancePct || semester.targetAttendancePct;
  const recordByKey = new Map(attendanceRecords.map((r) => [r.sessionKey, r]));
  const subSessions = scheduledSessions.filter((s) => s.subjectId === subject.id);

  // Track which record IDs were attached to scheduled sessions so standalone historic
  // records are never silently dropped even if the future timetable changed.
  const matchedSessionKeys = new Set<string>();
  let totalScheduledToDate = 0;
  let upcomingScheduled = 0;
  let rawPresent = 0;
  let rawAbsent = 0;
  let rawLeave = 0;
  let cancelled = 0;
  let unrecorded = 0;

  const recentCutoff = addDays(asOfDate, -14);
  let recentPresent = 0;
  let recentAbsent = 0;
  let recentLeave = 0;

  for (const s of subSessions) {
    const rec = recordByKey.get(s.sessionKey);
    if (rec) matchedSessionKeys.add(rec.sessionKey);

    if (s.date > asOfDate) {
      if (!s.isCancelledByOverride && rec?.status !== 'cancelled') {
        upcomingScheduled++;
      }
      continue;
    }

    totalScheduledToDate++;
    const status: AttendanceStatus = s.isCancelledByOverride
      ? 'cancelled'
      : rec?.status ?? 'unrecorded';

    if (status === 'present') {
      rawPresent++;
      if (s.date >= recentCutoff) recentPresent++;
    } else if (status === 'absent') {
      rawAbsent++;
      if (s.date >= recentCutoff) recentAbsent++;
    } else if (status === 'leave') {
      rawLeave++;
      if (s.date >= recentCutoff) recentLeave++;
    } else if (status === 'cancelled') {
      cancelled++;
    } else {
      unrecorded++;
    }
  }

  // Include preserved historical records whose original timetable slot was modified/removed
  for (const rec of attendanceRecords) {
    if (rec.subjectId !== subject.id || matchedSessionKeys.has(rec.sessionKey)) continue;
    if (rec.date > asOfDate) continue;
    totalScheduledToDate++;
    if (rec.status === 'present') {
      rawPresent++;
      if (rec.date >= recentCutoff) recentPresent++;
    } else if (rec.status === 'absent') {
      rawAbsent++;
      if (rec.date >= recentCutoff) recentAbsent++;
    } else if (rec.status === 'leave') {
      rawLeave++;
      if (rec.date >= recentCutoff) recentLeave++;
    } else if (rec.status === 'cancelled') {
      cancelled++;
    } else {
      unrecorded++;
    }
  }

  const eff = resolveEffectiveAttendance(rawPresent, rawAbsent, rawLeave, semester.leavePolicy);
  const recentEff = resolveEffectiveAttendance(
    recentPresent,
    recentAbsent,
    recentLeave,
    semester.leavePolicy
  );

  const percentage = eff.conducted > 0 ? roundPct((eff.attended / eff.conducted) * 100) : null;
  const recentPercentage =
    recentEff.conducted > 0 ? roundPct((recentEff.attended / recentEff.conducted) * 100) : null;
  const safeAbsences = calculateSafeAbsences(eff.attended, eff.conducted, targetPct);
  const classesNeededToRecover = calculateRecoveryClasses(eff.attended, eff.conducted, targetPct);

  const risk = predictSubjectRisk({
    percentage,
    targetPct,
    attended: eff.attended,
    conducted: eff.conducted,
    upcomingScheduled,
    recentPercentage,
    safeAbsences,
    classesNeededToRecover,
  });

  return {
    subjectId: subject.id,
    subjectName: subject.name,
    subjectCode: subject.code,
    subjectColor: subject.color,
    kind: subject.kind,
    targetPct,
    totalScheduledToDate,
    conducted: eff.conducted,
    attended: eff.attended,
    absent: rawAbsent,
    leaves: rawLeave,
    cancelled,
    unrecorded,
    percentage,
    safeAbsences,
    classesNeededToRecover,
    upcomingScheduled,
    recentPercentage,
    projectedEndPct: risk.projectedEndPct,
    riskLevel: risk.riskLevel,
    riskReasons: risk.riskReasons,
    deltaFromTarget: percentage !== null ? roundPct(percentage - targetPct) : 0,
  };
}

export function calculateAllStats(
  semester: Semester,
  subjects: Subject[],
  slots: TimetableSlot[],
  calendarEvents: CalendarEvent[],
  overrides: ScheduleOverride[],
  attendanceRecords: AttendanceRecord[],
  asOfDate = todayIso()
): {
  overall: OverallStats;
  bySubject: SubjectStats[];
  schedule: ScheduledSession[];
} {
  const activeSubjects = subjects.filter((s) => s.semesterId === semester.id && !s.archived);
  const semRecords = attendanceRecords.filter((r) => r.semesterId === semester.id);
  const semEvents = calendarEvents.filter((e) => e.semesterId === semester.id);
  const semOverrides = overrides.filter((o) => o.semesterId === semester.id);
  const semSlots = slots.filter((s) => s.semesterId === semester.id);

  const schedule = generateSemesterSchedule(
    semester,
    activeSubjects,
    semSlots,
    semEvents,
    semOverrides
  );

  const bySubject = activeSubjects.map((sub) =>
    calculateSubjectStats(sub, semester, schedule, semRecords, asOfDate)
  );

  const conducted = bySubject.reduce((sum, s) => sum + s.conducted, 0);
  const attended = bySubject.reduce((sum, s) => sum + s.attended, 0);
  const absent = bySubject.reduce((sum, s) => sum + s.absent, 0);
  const leaves = bySubject.reduce((sum, s) => sum + s.leaves, 0);
  const cancelled = bySubject.reduce((sum, s) => sum + s.cancelled, 0);
  const unrecorded = bySubject.reduce((sum, s) => sum + s.unrecorded, 0);
  const totalScheduledToDate = bySubject.reduce((sum, s) => sum + s.totalScheduledToDate, 0);
  const percentage = conducted > 0 ? roundPct((attended / conducted) * 100) : null;
  const targetPct = semester.targetAttendancePct;
  const safeAbsences = calculateSafeAbsences(attended, conducted, targetPct);
  const classesNeededToRecover = calculateRecoveryClasses(attended, conducted, targetPct);

  const totalSemesterDays = Math.max(1, diffDays(semester.startDate, semester.endDate) + 1);
  const rawElapsed = diffDays(semester.startDate, asOfDate) + 1;
  const elapsedDays = Math.min(totalSemesterDays, Math.max(0, rawElapsed));
  const semesterProgressPct = roundPct((elapsedDays / totalSemesterDays) * 100);
  const subjectsAtRisk = bySubject.filter(
    (s) => s.riskLevel === 'watch' || s.riskLevel === 'high' || s.riskLevel === 'critical'
  ).length;

  return {
    overall: {
      totalScheduledToDate,
      conducted,
      attended,
      absent,
      leaves,
      cancelled,
      unrecorded,
      percentage,
      targetPct,
      safeAbsences,
      classesNeededToRecover,
      semesterProgressPct,
      elapsedDays,
      totalSemesterDays,
      subjectsAtRisk,
    },
    bySubject,
    schedule,
  };
}

export function buildAttendanceTrend(
  records: AttendanceRecord[],
  policy: LeavePolicy,
  bucket: 'daily' | 'weekly' | 'monthly' = 'weekly',
  subjectId?: string
): { label: string; percentage: number; attended: number; conducted: number; date: string }[] {
  const filtered = records
    .filter((r) => (!subjectId || r.subjectId === subjectId) && r.status !== 'cancelled' && r.status !== 'unrecorded')
    .sort((a, b) => a.date.localeCompare(b.date));

  const groups = new Map<string, { present: number; absent: number; leave: number; date: string }>();

  for (const r of filtered) {
    let key = r.date;
    if (bucket === 'weekly') {
      const d = new Date(`${r.date}T00:00:00`);
      const day = d.getDay();
      const diff = day === 0 ? -6 : 1 - day;
      d.setDate(d.getDate() + diff);
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    } else if (bucket === 'monthly') {
      key = r.date.slice(0, 7);
    }

    const g = groups.get(key) ?? { present: 0, absent: 0, leave: 0, date: key };
    if (r.status === 'present') g.present++;
    else if (r.status === 'absent') g.absent++;
    else if (r.status === 'leave') g.leave++;
    groups.set(key, g);
  }

  let cumPresent = 0;
  let cumAbsent = 0;
  let cumLeave = 0;
  const out: { label: string; percentage: number; attended: number; conducted: number; date: string }[] = [];

  for (const [key, g] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    cumPresent += g.present;
    cumAbsent += g.absent;
    cumLeave += g.leave;
    const eff = resolveEffectiveAttendance(cumPresent, cumAbsent, cumLeave, policy);
    if (eff.conducted === 0) continue;
    const label =
      bucket === 'monthly'
        ? key.slice(2)
        : key.slice(5);
    out.push({
      label,
      percentage: roundPct((eff.attended / eff.conducted) * 100),
      attended: eff.attended,
      conducted: eff.conducted,
      date: key,
    });
  }

  return out;
}

export function buildHeatmapData(
  semester: Semester,
  subjects: Subject[],
  slots: TimetableSlot[],
  calendarEvents: CalendarEvent[],
  overrides: ScheduleOverride[],
  attendanceRecords: AttendanceRecord[],
  asOfDate = todayIso()
): HeatmapDay[] {
  const dates = enumerateDates(semester.startDate, semester.endDate);
  const recordByKey = new Map(attendanceRecords.map((r) => [r.sessionKey, r]));
  const semEvents = calendarEvents.filter((e) => e.semesterId === semester.id);

  return dates.map((date) => {
    const calEvent = getCalendarEventForDate(date, semEvents);
    const sessions = getSessionsForDate(date, semester, subjects, slots, semEvents, overrides);

    let present = 0;
    let absent = 0;
    let leave = 0;
    let cancelled = 0;
    let unrecorded = 0;

    for (const s of sessions) {
      const rec = recordByKey.get(s.sessionKey);
      const status = s.isCancelledByOverride ? 'cancelled' : rec?.status ?? 'unrecorded';
      if (status === 'present') present++;
      else if (status === 'absent') absent++;
      else if (status === 'leave') leave++;
      else if (status === 'cancelled') cancelled++;
      else unrecorded++;
    }

    let kind: HeatmapDay['kind'] = 'no_class';
    if (calEvent?.eventType === 'exam') kind = 'exam';
    else if (
      calEvent?.eventType === 'holiday' ||
      calEvent?.eventType === 'semester_break' ||
      calEvent?.eventType === 'vacation'
    ) {
      kind = 'holiday';
    } else if (sessions.length === 0) {
      kind = 'no_class';
    } else if (present > 0 && absent === 0 && leave === 0) {
      kind = 'present';
    } else if (absent > 0 && present === 0 && leave === 0) {
      kind = 'absent';
    } else if (leave > 0 && present === 0 && absent === 0) {
      kind = 'leave';
    } else if (present > 0 || absent > 0 || leave > 0) {
      kind = 'mixed';
    } else if (cancelled > 0 && unrecorded === 0) {
      kind = 'cancelled';
    } else if (date <= asOfDate) {
      kind = 'unrecorded';
    } else {
      kind = 'no_class';
    }

    return {
      date,
      kind,
      present,
      absent,
      leave,
      cancelled,
      unrecorded,
      totalScheduled: sessions.length,
      eventTitle: calEvent?.title,
    };
  });
}

export interface LeaveImpactItem {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  subjectColor: string;
  classesAffected: number;
  currentPct: number | null;
  projectedPct: number;
  deltaPct: number;
  targetPct: number;
  safeAfterLeave: boolean;
  recoveryNeededAfter: number;
}

export function simulateCanITakeLeave(
  dates: string[],
  semester: Semester,
  subjects: Subject[],
  slots: TimetableSlot[],
  calendarEvents: CalendarEvent[],
  overrides: ScheduleOverride[],
  subjectStats: SubjectStats[],
  customTargetPct?: number
): {
  totalClassesMissed: number;
  safeOverall: boolean;
  items: LeaveImpactItem[];
} {
  const counts = new Map<string, number>();
  for (const d of dates) {
    const daySessions = getSessionsForDate(
      d,
      semester,
      subjects,
      slots,
      calendarEvents,
      overrides
    ).filter((s) => !s.isCancelledByOverride);
    for (const s of daySessions) {
      counts.set(s.subjectId, (counts.get(s.subjectId) ?? 0) + 1);
    }
  }

  const items: LeaveImpactItem[] = [];
  let totalClassesMissed = 0;

  for (const st of subjectStats) {
    const missed = counts.get(st.subjectId) ?? 0;
    if (missed === 0) continue;
    totalClassesMissed += missed;
    const target = customTargetPct ?? st.targetPct;
    const newConducted = st.conducted + missed;
    const projectedPct = newConducted > 0 ? roundPct((st.attended / newConducted) * 100) : 0;
    const deltaPct = st.percentage !== null ? roundPct(projectedPct - st.percentage) : 0;
    items.push({
      subjectId: st.subjectId,
      subjectName: st.subjectName,
      subjectCode: st.subjectCode,
      subjectColor: st.subjectColor,
      classesAffected: missed,
      currentPct: st.percentage,
      projectedPct,
      deltaPct,
      targetPct: target,
      safeAfterLeave: projectedPct >= target,
      recoveryNeededAfter: calculateRecoveryClasses(st.attended, newConducted, target),
    });
  }

  return {
    totalClassesMissed,
    safeOverall: items.every((i) => i.safeAfterLeave),
    items,
  };
}

// Realistic initial student workspace so every chart, heatmap, risk alert, discrepancy tracker,
// simulator, and tamper-evident audit chain works immediately on first open.
// Students can also start with a clean empty workspace from onboarding or Settings.

import { computeAuditEventHash, GENESIS_HASH, sha256Hex } from '../domain/crypto';
import { addDays, diffDays, getWeekday, todayIso, uuidV4 } from '../domain/date';
import { generateSemesterSchedule } from '../domain/schedule';
import type {
  AttendanceAuditEvent,
  AttendanceRecord,
  CalendarEvent,
  EvidenceDocument,
  InstitutionalReport,
  LeaveRecord,
  ScheduleOverride,
  Semester,
  StudentProfile,
  Subject,
  TimetableSlot,
  WorkspaceState,
} from '../domain/types';

export function buildEmptyWorkspace(mode: 'local' | 'supabase' = 'local'): WorkspaceState {
  const userId = 'local-student';
  return {
    profile: null,
    semesters: [],
    activeSemesterId: null,
    subjects: [],
    timetableSlots: [],
    calendarEvents: [],
    scheduleOverrides: [],
    attendanceRecords: [],
    auditEvents: [],
    leaveRecords: [],
    evidenceDocuments: [],
    institutionalReports: [],
    notificationPreferences: {
      userId,
      upcomingClassEnabled: true,
      upcomingMinutesBefore: 10,
      postClassPunchEnabled: true,
      unrecordedDailyEnabled: true,
      unrecordedReminderTime: '19:00',
      shortageWarningEnabled: true,
      lowRiskAlertEnabled: true,
      leaveReminderEnabled: true,
      updatedAt: new Date().toISOString(),
    },
    mode,
  };
}

export function buildDemoWorkspace(mode: 'local' | 'supabase' = 'local'): WorkspaceState {
  const now = new Date().toISOString();
  const today = todayIso();
  const userId = 'student-demo-001';
  const semId = 'sem-spring-2027';

  // Anchor semester relative to today so history, active week, heatmap, and simulator always look alive
  const semStart = addDays(today, -49);
  const semEnd = addDays(today, 63);
  const anchorMon = addDays(semStart, -(getWeekday(semStart) === 0 ? 6 : getWeekday(semStart) - 1));

  const profile: StudentProfile = {
    id: userId,
    email: 'ananya.sharma@student.local',
    fullName: 'Ananya Sharma',
    universityName: 'National Institute of Technology',
    course: 'B.Tech',
    branch: 'Computer Science & Engineering',
    semesterLabel: 'Semester 6',
    section: 'Section A',
    academicYear: '2026–27',
    defaultTargetPct: 75,
    leavePolicy: 'exclude',
    onboardingCompleted: true,
    themePreference: 'dark',
    createdAt: semStart,
    updatedAt: now,
  };

  const semester: Semester = {
    id: semId,
    userId,
    name: 'Semester 6 · Spring 2027',
    academicYear: '2026–27',
    startDate: semStart,
    endDate: semEnd,
    targetAttendancePct: 75,
    leavePolicy: 'exclude',
    alternatingAnchorDate: anchorMon,
    isActive: true,
    createdAt: semStart,
    updatedAt: now,
  };

  const subjects: Subject[] = [
    {
      id: 'sub-os',
      userId,
      semesterId: semId,
      code: 'CS301',
      name: 'Operating Systems',
      shortName: 'OS',
      facultyName: 'Dr. A. Verma',
      room: 'B-204',
      kind: 'lecture',
      color: '#FAFAFA',
      credits: 4,
      targetAttendancePct: 75,
      archived: false,
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'sub-dbms',
      userId,
      semesterId: semId,
      code: 'CS302',
      name: 'Database Systems',
      shortName: 'DBMS',
      facultyName: 'Prof. R. Nair',
      room: 'B-204',
      kind: 'lecture',
      color: '#D4D4D8',
      credits: 4,
      targetAttendancePct: 75,
      archived: false,
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'sub-cn',
      userId,
      semesterId: semId,
      code: 'CS303',
      name: 'Computer Networks',
      shortName: 'CN',
      facultyName: 'Prof. S. Kulkarni',
      room: 'C-102',
      kind: 'lecture',
      color: '#A1A1AA',
      credits: 3,
      targetAttendancePct: 75,
      archived: false,
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'sub-toc',
      userId,
      semesterId: semId,
      code: 'CS304',
      name: 'Theory of Computation',
      shortName: 'TOC',
      facultyName: 'Dr. M. Rao',
      room: 'C-108',
      kind: 'lecture',
      color: '#71717A',
      credits: 3,
      targetAttendancePct: 75,
      archived: false,
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'sub-oslab',
      userId,
      semesterId: semId,
      code: 'CS305L',
      name: 'Systems & Networks Lab',
      shortName: 'OS Lab',
      facultyName: 'Prof. S. Kulkarni',
      room: 'Lab-3',
      kind: 'lab',
      color: '#52525B',
      credits: 2,
      targetAttendancePct: 80,
      archived: false,
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'sub-se',
      userId,
      semesterId: semId,
      code: 'CS306',
      name: 'Software Engineering',
      shortName: 'SE',
      facultyName: 'Dr. K. Iyer',
      room: 'A-301',
      kind: 'lecture',
      color: '#E4E4E7',
      credits: 3,
      targetAttendancePct: 75,
      archived: false,
      createdAt: semStart,
      updatedAt: now,
    },
  ];

  const makeSlot = (
    id: string,
    subjectId: string,
    weekday: number,
    startTime: string,
    endTime: string,
    room: string,
    facultyName: string,
    sessionType: TimetableSlot['sessionType'] = 'lecture',
    weekPattern: TimetableSlot['weekPattern'] = 'every',
    labGroup?: string
  ): TimetableSlot => ({
    id,
    userId,
    semesterId: semId,
    subjectId,
    weekday,
    startTime,
    endTime,
    room,
    facultyName,
    sessionType,
    weekPattern,
    labGroup,
    createdAt: semStart,
    updatedAt: now,
  });

  const timetableSlots: TimetableSlot[] = [
    // Mon
    makeSlot('sl-m1', 'sub-os', 1, '09:00', '10:00', 'B-204', 'Dr. A. Verma'),
    makeSlot('sl-m2', 'sub-dbms', 1, '10:15', '11:15', 'B-204', 'Prof. R. Nair'),
    makeSlot('sl-m3', 'sub-toc', 1, '11:30', '12:30', 'C-108', 'Dr. M. Rao'),
    makeSlot('sl-m4', 'sub-se', 1, '14:00', '15:00', 'A-301', 'Dr. K. Iyer'),
    // Tue
    makeSlot('sl-t1', 'sub-cn', 2, '09:00', '10:00', 'C-102', 'Prof. S. Kulkarni'),
    makeSlot('sl-t2', 'sub-os', 2, '10:15', '11:15', 'B-204', 'Dr. A. Verma'),
    makeSlot('sl-t3', 'sub-oslab', 2, '14:00', '16:00', 'Lab-3', 'Prof. S. Kulkarni', 'lab', 'week_a', 'Batch A'),
    makeSlot('sl-t4', 'sub-dbms', 2, '14:00', '15:00', 'B-204', 'Prof. R. Nair', 'tutorial', 'week_b'),
    // Wed
    makeSlot('sl-w1', 'sub-dbms', 3, '09:00', '10:00', 'B-204', 'Prof. R. Nair'),
    makeSlot('sl-w2', 'sub-toc', 3, '10:15', '11:15', 'C-108', 'Dr. M. Rao'),
    makeSlot('sl-w3', 'sub-cn', 3, '11:30', '12:30', 'C-102', 'Prof. S. Kulkarni'),
    // Thu
    makeSlot('sl-th1', 'sub-se', 4, '09:00', '10:00', 'A-301', 'Dr. K. Iyer'),
    makeSlot('sl-th2', 'sub-os', 4, '10:15', '11:15', 'B-204', 'Dr. A. Verma'),
    makeSlot('sl-th3', 'sub-oslab', 4, '14:00', '16:00', 'Lab-3', 'Prof. S. Kulkarni', 'lab', 'week_b', 'Batch A'),
    // Fri
    makeSlot('sl-f1', 'sub-toc', 5, '09:00', '10:00', 'C-108', 'Dr. M. Rao'),
    makeSlot('sl-f2', 'sub-dbms', 5, '10:15', '11:15', 'B-204', 'Prof. R. Nair'),
    makeSlot('sl-f3', 'sub-cn', 5, '11:30', '12:30', 'C-102', 'Prof. S. Kulkarni'),
    makeSlot('sl-f4', 'sub-se', 5, '14:00', '15:00', 'A-301', 'Dr. K. Iyer'),
  ];

  const calendarEvents: CalendarEvent[] = [
    {
      id: 'ev-hol-1',
      userId,
      semesterId: semId,
      title: 'Foundation Day Holiday',
      eventType: 'holiday',
      startDate: addDays(today, -28),
      endDate: addDays(today, -28),
      notes: 'Institute closed.',
      source: 'parsed_verified',
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'ev-exam-1',
      userId,
      semesterId: semId,
      title: 'Mid-Semester Examinations',
      eventType: 'exam',
      startDate: addDays(today, 22),
      endDate: addDays(today, 26),
      notes: 'No regular lectures scheduled.',
      source: 'parsed_verified',
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'ev-break-1',
      userId,
      semesterId: semId,
      title: 'Mid-Semester Break',
      eventType: 'semester_break',
      startDate: addDays(today, 35),
      endDate: addDays(today, 39),
      notes: 'Academic calendar break.',
      source: 'parsed_verified',
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'ev-hol-2',
      userId,
      semesterId: semId,
      title: 'Spring Festival Holiday',
      eventType: 'holiday',
      startDate: addDays(today, 11),
      endDate: addDays(today, 11),
      notes: 'Verified from PDF calendar.',
      source: 'parsed_verified',
      createdAt: semStart,
      updatedAt: now,
    },
    {
      id: 'ev-sp-1',
      userId,
      semesterId: semId,
      title: 'Special Working Saturday (Follows Wednesday)',
      eventType: 'special_working_day',
      startDate: addDays(today, 15),
      endDate: addDays(today, 15),
      followWeekday: 3,
      notes: 'Compensatory timetable day.',
      source: 'manual',
      createdAt: semStart,
      updatedAt: now,
    },
  ];

  const scheduleOverrides: ScheduleOverride[] = [
    {
      id: 'ov-extra-1',
      userId,
      semesterId: semId,
      overrideType: 'extra',
      subjectId: 'sub-toc',
      date: addDays(today, 2),
      startTime: '16:00',
      endTime: '17:00',
      room: 'C-108',
      sessionType: 'tutorial',
      notes: 'Extra problem-solving session on Pumping Lemma',
      createdAt: now,
    },
  ];

  const leaveId1 = 'leave-001';
  const leaveStart = addDays(today, -17);
  const leaveEnd = addDays(today, -16);

  const leaveRecords: LeaveRecord[] = [
    {
      id: leaveId1,
      userId,
      semesterId: semId,
      leaveCode: 'LV-2027-001',
      startDate: leaveStart,
      endDate: leaveEnd,
      subjectIds: ['sub-os', 'sub-dbms', 'sub-toc', 'sub-cn'],
      category: 'medical',
      reason: 'Viral fever — doctor advised two days of rest',
      notes: 'Submitted printed prescription & portal request copy.',
      approvalStatus: 'approved',
      submittedAt: `${leaveStart}T09:15:00.000Z`,
      createdAt: `${leaveStart}T09:15:00.000Z`,
      updatedAt: now,
    },
  ];

  const evidenceDocuments: EvidenceDocument[] = [
    {
      id: 'doc-001',
      userId,
      semesterId: semId,
      title: 'Medical Prescription & Rest Note',
      category: 'medical',
      documentDate: leaveStart,
      leaveRecordId: leaveId1,
      fileName: 'medical-certificate-jan.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 284910,
      storagePath: `${userId}/medical-certificate-jan.pdf`,
      sha256Checksum: sha256Hex('medical-certificate-jan-sample'),
      notes: 'Covers 2-day medical leave.',
      createdAt: `${leaveStart}T09:20:00.000Z`,
    },
    {
      id: 'doc-002',
      userId,
      semesterId: semId,
      title: 'TOC Attendance Portal Screenshot',
      category: 'portal_screenshot',
      documentDate: addDays(today, -3),
      subjectId: 'sub-toc',
      fileName: 'portal-toc-snapshot.png',
      mimeType: 'image/png',
      fileSizeBytes: 412540,
      storagePath: `${userId}/portal-toc-snapshot.png`,
      sha256Checksum: sha256Hex('portal-toc-snapshot-sample'),
      notes: 'Portal shows 64.3% vs my logged attendance.',
      createdAt: addDays(today, -3),
    },
  ];

  // Generate realistic past attendance records with subject-specific attendance profiles:
  // - OS: strong (~86%)
  // - DBMS: strong (~83%)
  // - CN: borderline (~76% watch)
  // - TOC: low/critical (~68% risk alert!)
  // - OS Lab: strong (~88%)
  // - SE: moderate (~79%)
  const allSessions = generateSemesterSchedule(
    semester,
    subjects,
    timetableSlots,
    calendarEvents,
    scheduleOverrides,
    semStart,
    today
  );

  const attendanceRecords: AttendanceRecord[] = [];
  const auditEvents: AttendanceAuditEvent[] = [];
  let prevHash = GENESIS_HASH;
  let seq = 1;

  for (let i = 0; i < allSessions.length; i++) {
    const s = allSessions[i];
    // Leave today's sessions unrecorded so quick-punching on Dashboard is immediately actionable
    if (s.date === today) continue;

    let status: AttendanceRecord['status'] = 'present';
    const seed = (diffDays(semStart, s.date) * 13 + i * 7 + s.subjectCode.charCodeAt(4)) % 100;

    if (s.date >= leaveStart && s.date <= leaveEnd) {
      status = 'leave';
    } else if (seed % 23 === 0) {
      status = 'cancelled';
    } else if (s.subjectId === 'sub-toc') {
      // Deliberately below 75% to showcase risk engine & recovery calculator
      status = seed < 67 ? 'present' : 'absent';
    } else if (s.subjectId === 'sub-cn') {
      // Borderline watch level near 75%
      status = seed < 76 ? 'present' : 'absent';
    } else if (s.subjectId === 'sub-se') {
      status = seed < 80 ? 'present' : 'absent';
    } else if (s.subjectId === 'sub-dbms') {
      status = seed < 84 ? 'present' : 'absent';
    } else if (s.subjectId === 'sub-oslab') {
      status = seed < 88 ? 'present' : 'absent';
    } else {
      status = seed < 87 ? 'present' : 'absent';
    }

    const recId = `att-${s.sessionKey}`;
    const createdAt = `${s.date}T${s.endTime}:00.000Z`;
    const record: AttendanceRecord = {
      id: recId,
      userId,
      semesterId: semId,
      sessionKey: s.sessionKey,
      subjectId: s.subjectId,
      subjectNameSnapshot: s.subjectName,
      date: s.date,
      startTime: s.startTime,
      endTime: s.endTime,
      sessionType: s.sessionType,
      status,
      notes: status === 'leave' ? 'Linked to LV-2027-001 (medical)' : status === 'cancelled' ? 'Faculty cancelled session' : '',
      leaveRecordId: status === 'leave' ? leaveId1 : undefined,
      revision: 1,
      createdAt,
      updatedAt: createdAt,
    };
    attendanceRecords.push(record);

    // Build hash-chained audit events for recent 18 records to keep initial seed fast & clean
    if (allSessions.length - i <= 22) {
      const evBase = {
        id: uuidV4(),
        userId,
        sequenceNumber: seq++,
        entityType: 'attendance' as const,
        entityId: recId,
        action: 'created' as const,
        previousValue: null,
        newValue: {
          subject: s.subjectName,
          date: s.date,
          startTime: s.startTime,
          status,
        },
        reason: 'Initial attendance punch',
        createdAt,
        prevHash,
      };
      const eventHash = computeAuditEventHash(evBase);
      auditEvents.push({ ...evBase, eventHash });
      prevHash = eventHash;
    }
  }

  // Add one demonstration edit event preserving previous value
  const sampleEditable = attendanceRecords.find((r) => r.subjectId === 'sub-os' && r.status === 'present');
  if (sampleEditable) {
    sampleEditable.revision = 2;
    sampleEditable.notes = 'Corrected from Absent after checking notebook signature.';
    const evBase = {
      id: uuidV4(),
      userId,
      sequenceNumber: seq++,
      entityType: 'attendance' as const,
      entityId: sampleEditable.id,
      action: 'updated' as const,
      previousValue: { status: 'absent', notes: '' },
      newValue: { status: 'present', notes: sampleEditable.notes },
      reason: 'Cross-checked dated lecture notes',
      createdAt: now,
      prevHash,
    };
    const eventHash = computeAuditEventHash(evBase);
    auditEvents.push({ ...evBase, eventHash });
  }

  const institutionalReports: InstitutionalReport[] = [
    {
      id: 'disc-001',
      userId,
      semesterId: semId,
      subjectId: 'sub-toc',
      reportedOn: addDays(today, -3),
      sourceLabel: 'College Attendance Portal',
      institutionConducted: 16,
      institutionAttended: 10,
      institutionPercentage: 62.5,
      disputedDates: [addDays(today, -11)],
      explanation: 'Portal marked absent on a date where lecture notes and lab entry show attendance.',
      status: 'open',
      evidenceIds: ['doc-002'],
      createdAt: addDays(today, -3),
      updatedAt: now,
    },
  ];

  return {
    profile,
    semesters: [semester],
    activeSemesterId: semId,
    subjects,
    timetableSlots,
    calendarEvents,
    scheduleOverrides,
    attendanceRecords,
    auditEvents,
    leaveRecords,
    evidenceDocuments,
    institutionalReports,
    notificationPreferences: {
      userId,
      upcomingClassEnabled: true,
      upcomingMinutesBefore: 10,
      postClassPunchEnabled: true,
      unrecordedDailyEnabled: true,
      unrecordedReminderTime: '19:00',
      shortageWarningEnabled: true,
      lowRiskAlertEnabled: true,
      leaveReminderEnabled: true,
      updatedAt: now,
    },
    mode,
  };
}

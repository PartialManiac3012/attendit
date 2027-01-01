// Runs domain unit tests by compiling TypeScript modules with the local TypeScript compiler to CJS
// so Node can execute them identically without touching Expo Metro config.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const assert = require('node:assert/strict');

const cache = new Map();
const root = path.resolve(__dirname, '..');

function loadTs(filePath) {
  let resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved) && fs.existsSync(`${resolved}.ts`)) {
    resolved = `${resolved}.ts`;
  }
  if (cache.has(resolved)) return cache.get(resolved).exports;

  const source = fs.readFileSync(resolved, 'utf8');
  const transpiled = ts.transpileModule(source, {
    fileName: resolved,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  cache.set(resolved, mod);

  const localRequire = (spec) => {
    if (spec.startsWith('.')) {
      return loadTs(path.resolve(path.dirname(resolved), spec));
    }
    return require(spec);
  };

  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', transpiled.outputText);
  fn(localRequire, mod, mod.exports, resolved, path.dirname(resolved));
  return mod.exports;
}

const attendance = loadTs(path.join(root, 'src/domain/attendance.ts'));
const crypto = loadTs(path.join(root, 'src/domain/crypto.ts'));
const discrepancy = loadTs(path.join(root, 'src/domain/discrepancy.ts'));
const parser = loadTs(path.join(root, 'src/domain/parser.ts'));
const schedule = loadTs(path.join(root, 'src/domain/schedule.ts'));
const exportsMod = loadTs(path.join(root, 'src/domain/exports.ts'));
const seed = loadTs(path.join(root, 'src/data/seed.ts'));

const tests = [
  ['sha256Hex matches standard NIST vector', () => {
    assert.equal(crypto.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  }],
  ['safe absences & recovery calculations are exact', () => {
    assert.equal(attendance.calculateSafeAbsences(18, 20, 75), 4);
    assert.equal(attendance.calculateRecoveryClasses(18, 20, 75), 0);
    assert.equal(attendance.calculateSafeAbsences(10, 16, 75), 0);
    assert.equal(attendance.calculateRecoveryClasses(10, 16, 75), 8);
    assert.equal(attendance.calculateSafeAbsences(0, 0, 75), 0);
    assert.equal(attendance.calculateRecoveryClasses(0, 0, 75), 0);
  }],
  ['leave policy modes compute accurate effective totals', () => {
    assert.deepEqual(attendance.resolveEffectiveAttendance(10, 2, 3, 'exclude'), { attended: 10, conducted: 12 });
    assert.deepEqual(attendance.resolveEffectiveAttendance(10, 2, 3, 'count_absent'), { attended: 10, conducted: 15 });
    assert.deepEqual(attendance.resolveEffectiveAttendance(10, 2, 3, 'count_present'), { attended: 13, conducted: 15 });
  }],
  ['SHA-256 hash chain verifies valid logs and detects tampering', () => {
    const b1 = {
      id: 'e1', userId: 'u1', sequenceNumber: 1, entityType: 'attendance', entityId: 'a1',
      action: 'created', previousValue: null, newValue: { status: 'present' },
      reason: 'Initial', createdAt: '2027-01-01T10:00:00Z', prevHash: crypto.GENESIS_HASH,
    };
    const e1 = { ...b1, eventHash: crypto.computeAuditEventHash(b1) };
    const b2 = {
      id: 'e2', userId: 'u1', sequenceNumber: 2, entityType: 'attendance', entityId: 'a1',
      action: 'updated', previousValue: { status: 'present' }, newValue: { status: 'absent' },
      reason: 'Fix', createdAt: '2027-01-01T11:00:00Z', prevHash: e1.eventHash,
    };
    const e2 = { ...b2, eventHash: crypto.computeAuditEventHash(b2) };
    assert.equal(crypto.verifyAuditChain([e1, e2]).valid, true);
    const bad = crypto.verifyAuditChain([{ ...e1, newValue: { status: 'absent' } }, e2]);
    assert.equal(bad.valid, false);
    assert.equal(bad.brokenAtSequence, 1);
  }],
  ['calendar & timetable parsers extract verifiable drafts', () => {
    const cal = parser.parseAcademicCalendarText('2027-01-26 Republic Day - Holiday\n2027-02-15 to 2027-02-19 Mid-Semester Examination');
    assert.equal(cal.length, 2);
    assert.equal(cal[0].eventType, 'holiday');
    assert.equal(cal[1].eventType, 'exam');
    assert.equal(cal[1].endDate, '2027-02-19');

    const tt = parser.parseTimetableText('Mon | 09:00-10:00 | Operating Systems (CS301) | B-204 | Dr. Verma\nTue | 14:00-16:00 | OS Lab (CS305L) | Lab-3 | Prof. Rao');
    assert.equal(tt.length, 2);
    assert.equal(tt[0].weekday, 1);
    assert.equal(tt[1].sessionType, 'lab');
  }],
  ['alternating Week A/B schedule excludes holidays and handles special days', () => {
    const ws = seed.buildDemoWorkspace('local');
    const sem = ws.semesters[0];
    const holidayEvent = ws.calendarEvents.find((e) => e.eventType === 'holiday');
    const holidaySessions = schedule.getSessionsForDate(holidayEvent.startDate, sem, ws.subjects, ws.timetableSlots, ws.calendarEvents, ws.scheduleOverrides);
    assert.equal(holidaySessions.length, 0);

    const specialEvent = ws.calendarEvents.find((e) => e.eventType === 'special_working_day');
    const specialSessions = schedule.getSessionsForDate(specialEvent.startDate, sem, ws.subjects, ws.timetableSlots, ws.calendarEvents, ws.scheduleOverrides);
    assert.ok(specialSessions.length > 0);
  }],
  ['demo workspace stats, discrepancy comparator, simulator, heatmap & PDF export work end-to-end', () => {
    const ws = seed.buildDemoWorkspace('local');
    assert.equal(crypto.verifyAuditChain(ws.auditEvents).valid, true);
    const sem = ws.semesters[0];
    const stats = attendance.calculateAllStats(sem, ws.subjects, ws.timetableSlots, ws.calendarEvents, ws.scheduleOverrides, ws.attendanceRecords);
    assert.ok(stats.overall.conducted > 0);
    assert.equal(stats.bySubject.length, 6);

    const heatmap = attendance.buildHeatmapData(sem, ws.subjects, ws.timetableSlots, ws.calendarEvents, ws.scheduleOverrides, ws.attendanceRecords);
    assert.ok(heatmap.length > 80);

    const disc = discrepancy.compareDiscrepancies(ws.institutionalReports, stats.bySubject);
    assert.equal(disc.length, 1);
    assert.equal(disc[0].subjectCode, 'CS304');

    const html = exportsMod.buildPdfReportHtml(ws, stats.overall, stats.bySubject);
    assert.ok(html.includes('Personal Attendance Record'));
    assert.ok(html.includes('Audit Ledger Integrity'));
    assert.ok(html.includes('cannot independently prove physical classroom attendance'));

    const csv = exportsMod.buildSummaryCsv(stats.bySubject);
    assert.ok(csv.includes('CS301'));
  }],
];

let passed = 0;
for (const [name, fn] of tests) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}
console.log(`\n${passed}/${tests.length} domain test suites passed.`);

// Cross-platform exports: CSV, JSON backup, and printable HTML/PDF report builder.

import { verifyAuditChain } from './crypto';
import { compareDiscrepancies } from './discrepancy';
import { formatDisplayDate } from './date';
import type {
  AttendanceRecord,
  OverallStats,
  SubjectStats,
  WorkspaceState,
} from './types';

function csvEscape(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAttendanceCsv(
  records: AttendanceRecord[],
  dateFrom?: string,
  dateTo?: string
): string {
  const filtered = records
    .filter((r) => (!dateFrom || r.date >= dateFrom) && (!dateTo || r.date <= dateTo))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

  const header = [
    'Date',
    'Start Time',
    'End Time',
    'Subject',
    'Type',
    'Status',
    'Revision',
    'Notes',
    'Created At',
    'Updated At',
  ].join(',');

  const rows = filtered.map((r) =>
    [
      csvEscape(r.date),
      csvEscape(r.startTime),
      csvEscape(r.endTime),
      csvEscape(r.subjectNameSnapshot),
      csvEscape(r.sessionType),
      csvEscape(r.status),
      csvEscape(r.revision),
      csvEscape(r.notes),
      csvEscape(r.createdAt),
      csvEscape(r.updatedAt),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export function buildSummaryCsv(bySubject: SubjectStats[]): string {
  const header = [
    'Code',
    'Subject',
    'Type',
    'Conducted',
    'Attended',
    'Absent',
    'Leaves',
    'Cancelled',
    'Unrecorded',
    'Percentage',
    'Target %',
    'Safe Absences',
    'Classes Needed',
    'Risk Level',
  ].join(',');

  const rows = bySubject.map((s) =>
    [
      csvEscape(s.subjectCode),
      csvEscape(s.subjectName),
      csvEscape(s.kind),
      csvEscape(s.conducted),
      csvEscape(s.attended),
      csvEscape(s.absent),
      csvEscape(s.leaves),
      csvEscape(s.cancelled),
      csvEscape(s.unrecorded),
      csvEscape(s.percentage ?? ''),
      csvEscape(s.targetPct),
      csvEscape(s.safeAbsences),
      csvEscape(s.classesNeededToRecover),
      csvEscape(s.riskLevel),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export function buildBackupJson(state: WorkspaceState): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      app: 'AttendIt Student-Owned Attendance Ledger',
      data: state,
    },
    null,
    2
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPdfReportHtml(
  state: WorkspaceState,
  overall: OverallStats,
  bySubject: SubjectStats[],
  dateFrom?: string,
  dateTo?: string
): string {
  const profile = state.profile;
  const semester = state.semesters.find((s) => s.id === state.activeSemesterId);
  const auditCheck = verifyAuditChain(state.auditEvents);
  const discrepancies = compareDiscrepancies(state.institutionalReports, bySubject);
  const filteredRecords = state.attendanceRecords
    .filter((r) => (!dateFrom || r.date >= dateFrom) && (!dateTo || r.date <= dateTo))
    .sort((a, b) => b.date.localeCompare(a.date));

  const subjectRows = bySubject
    .map(
      (s) => `
      <tr>
        <td><strong>${escapeHtml(s.subjectCode)}</strong> ${escapeHtml(s.subjectName)}</td>
        <td>${s.conducted}</td>
        <td>${s.attended}</td>
        <td>${s.absent}</td>
        <td>${s.leaves}</td>
        <td class="${(s.percentage ?? 100) < s.targetPct ? 'warn' : 'ok'}">${s.percentage !== null ? `${s.percentage}%` : '—'}</td>
        <td>${s.targetPct}%</td>
        <td>${s.safeAbsences > 0 ? `${s.safeAbsences} safe skip` : s.classesNeededToRecover > 0 ? `Need ${s.classesNeededToRecover}` : 'Boundary'}</td>
      </tr>`
    )
    .join('');

  const leaveRows = state.leaveRecords
    .map(
      (l) => `
      <tr>
        <td>${escapeHtml(l.leaveCode)}</td>
        <td>${escapeHtml(l.startDate)}${l.endDate !== l.startDate ? ` to ${escapeHtml(l.endDate)}` : ''}</td>
        <td>${escapeHtml(l.category)}</td>
        <td>${escapeHtml(l.reason)}</td>
        <td>${escapeHtml(l.approvalStatus)}</td>
      </tr>`
    )
    .join('');

  const discrepancyRows = discrepancies
    .map(
      (d) => `
      <tr>
        <td>${escapeHtml(d.subjectCode)} ${escapeHtml(d.subjectName)}</td>
        <td>${d.personalPercentage !== null ? `${d.personalPercentage}%` : '—'} (${d.personalAttended}/${d.personalConducted})</td>
        <td>${d.report.institutionPercentage}% ${d.report.institutionConducted ? `(${d.report.institutionAttended ?? '?'}/${d.report.institutionConducted})` : ''}</td>
        <td class="${d.hasMismatch ? 'warn' : 'ok'}">${d.percentageDiff !== null ? `${d.percentageDiff > 0 ? '+' : ''}${d.percentageDiff}%` : '—'}</td>
        <td>${escapeHtml(d.report.disputedDates.join(', ') || '—')}</td>
        <td>${escapeHtml(d.report.status)}</td>
      </tr>`
    )
    .join('');

  const evidenceRows = state.evidenceDocuments
    .map(
      (e) => `
      <tr>
        <td>${escapeHtml(e.documentDate)}</td>
        <td>${escapeHtml(e.title)}</td>
        <td>${escapeHtml(e.category)}</td>
        <td>${escapeHtml(e.fileName)}</td>
        <td class="mono">${escapeHtml(e.sha256Checksum.slice(0, 12))}…</td>
      </tr>`
    )
    .join('');

  const historyRows = filteredRecords
    .slice(0, 60)
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.date)}</td>
        <td>${escapeHtml(r.startTime)}</td>
        <td>${escapeHtml(r.subjectNameSnapshot)}</td>
        <td>${escapeHtml(r.status.toUpperCase())}</td>
        <td>v${r.revision}</td>
        <td>${escapeHtml(r.notes || '')}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>AttendIt Personal Attendance Report</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; padding: 32px; line-height: 1.45; }
  h1 { font-size: 22px; margin: 0 0 4px; letter-spacing: -0.02em; }
  h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.06em; color: #4B5563; border-bottom: 1px solid #E5E7EB; padding-bottom: 6px; margin: 24px 0 10px; }
  .meta { color: #4B5563; font-size: 12px; margin-bottom: 18px; }
  .kpis { display: flex; gap: 12px; margin: 14px 0 20px; }
  .kpi { flex: 1; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px; }
  .kpi .label { font-size: 11px; color: #6B7280; text-transform: uppercase; }
  .kpi .val { font-size: 22px; font-weight: 700; color: #09090B; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid #E4E4E7; }
  th { background: #F4F4F5; font-weight: 600; color: #27272A; }
  .warn { color: #52525B; font-weight: 700; text-decoration: underline; }
  .ok { color: #09090B; font-weight: 600; }
  .mono { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 11px; }
  .notice { margin-top: 24px; padding: 10px 12px; background: #F3F4F6; border-radius: 6px; font-size: 11px; color: #4B5563; }
</style>
</head>
<body>
  <h1>Personal Attendance Record</h1>
  <div class="meta">
    <strong>${escapeHtml(profile?.fullName || 'Student')}</strong> &bull;
    ${escapeHtml(profile?.universityName || '')} &bull;
    ${escapeHtml(profile?.course || '')} ${escapeHtml(profile?.branch || '')} &bull;
    ${escapeHtml(semester?.name || '')} (${escapeHtml(semester?.academicYear || '')})<br/>
    Generated ${escapeHtml(formatDisplayDate(new Date().toISOString().slice(0, 10)))}
    ${dateFrom || dateTo ? ` &bull; Range: ${escapeHtml(dateFrom || 'Start')} to ${escapeHtml(dateTo || 'End')}` : ''}
  </div>

  <div class="kpis">
    <div class="kpi"><div class="label">Overall</div><div class="val">${overall.percentage !== null ? `${overall.percentage}%` : '—'}</div></div>
    <div class="kpi"><div class="label">Conducted</div><div class="val">${overall.conducted}</div></div>
    <div class="kpi"><div class="label">Attended</div><div class="val">${overall.attended}</div></div>
    <div class="kpi"><div class="label">Missed</div><div class="val">${overall.absent}</div></div>
    <div class="kpi"><div class="label">Safe Skips</div><div class="val">${overall.safeAbsences}</div></div>
  </div>

  <h2>Subject-Wise Attendance</h2>
  <table>
    <thead><tr><th>Subject</th><th>Conducted</th><th>Attended</th><th>Absent</th><th>Leave</th><th>%</th><th>Target</th><th>Buffer / Recovery</th></tr></thead>
    <tbody>${subjectRows || '<tr><td colspan="8">No subjects recorded.</td></tr>'}</tbody>
  </table>

  <h2>Leave Records</h2>
  <table>
    <thead><tr><th>Leave ID</th><th>Dates</th><th>Category</th><th>Reason</th><th>Status</th></tr></thead>
    <tbody>${leaveRows || '<tr><td colspan="5">No leave records logged.</td></tr>'}</tbody>
  </table>

  <h2>Self vs. Institution Discrepancies</h2>
  <table>
    <thead><tr><th>Subject</th><th>Personal Record</th><th>Institution Report</th><th>Difference</th><th>Disputed Dates</th><th>Status</th></tr></thead>
    <tbody>${discrepancyRows || '<tr><td colspan="6">No institutional reports logged.</td></tr>'}</tbody>
  </table>

  <h2>Supporting Evidence Index</h2>
  <table>
    <thead><tr><th>Date</th><th>Title</th><th>Category</th><th>File</th><th>SHA-256</th></tr></thead>
    <tbody>${evidenceRows || '<tr><td colspan="5">No evidence documents attached.</td></tr>'}</tbody>
  </table>

  <h2>Recent Attendance History (Latest ${Math.min(60, filteredRecords.length)} of ${filteredRecords.length})</h2>
  <table>
    <thead><tr><th>Date</th><th>Time</th><th>Subject</th><th>Status</th><th>Rev</th><th>Notes</th></tr></thead>
    <tbody>${historyRows || '<tr><td colspan="6">No attendance entries in range.</td></tr>'}</tbody>
  </table>

  <div class="notice">
    <strong>Audit Ledger Integrity:</strong> ${escapeHtml(auditCheck.message)}<br/>
    <strong>Important Disclaimer:</strong> This is a student-owned personal record generated in AttendIt.
    Hash-chained append-only audit logs help detect unnoticed modifications inside the application,
    but cannot independently prove physical classroom attendance. Institutional reports are displayed
    side-by-side without assuming either record is automatically authoritative.
  </div>
</body>
</html>`;
}

// Pure discrepancy comparator: side-by-side self vs. institution-reported attendance.
// Never assumes either source is automatically correct.

import { roundPct } from './attendance';
import type { DiscrepancyComparison, InstitutionalReport, SubjectStats } from './types';

export function compareDiscrepancies(
  reports: InstitutionalReport[],
  subjectStats: SubjectStats[]
): DiscrepancyComparison[] {
  const statsMap = new Map(subjectStats.map((s) => [s.subjectId, s]));

  return reports
    .map((report) => {
      const st = statsMap.get(report.subjectId);
      const personalConducted = st?.conducted ?? 0;
      const personalAttended = st?.attended ?? 0;
      const personalPercentage = st?.percentage ?? null;

      const percentageDiff =
        personalPercentage !== null
          ? roundPct(personalPercentage - report.institutionPercentage)
          : null;
      const conductedDiff =
        typeof report.institutionConducted === 'number'
          ? personalConducted - report.institutionConducted
          : null;
      const attendedDiff =
        typeof report.institutionAttended === 'number'
          ? personalAttended - report.institutionAttended
          : null;

      const hasMismatch =
        (percentageDiff !== null && Math.abs(percentageDiff) >= 0.5) ||
        (conductedDiff !== null && conductedDiff !== 0) ||
        (attendedDiff !== null && attendedDiff !== 0);

      return {
        report,
        subjectName: st?.subjectName ?? 'Unknown Subject',
        subjectCode: st?.subjectCode ?? '',
        personalConducted,
        personalAttended,
        personalPercentage,
        percentageDiff,
        conductedDiff,
        attendedDiff,
        hasMismatch,
      };
    })
    .sort((a, b) => b.report.reportedOn.localeCompare(a.report.reportedOn));
}

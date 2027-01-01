// Client-side academic calendar & timetable extraction helper.
// Parses OCR text, CSV, or plain text into draft items requiring student verification.

import { WEEKDAY_SHORT } from './date';
import type { CalendarEventType, SessionType } from './types';

export interface ParsedCalendarDraft {
  title: string;
  eventType: CalendarEventType;
  startDate: string;
  endDate: string;
  notes: string;
}

export interface ParsedTimetableDraft {
  subjectName: string;
  subjectCode: string;
  facultyName: string;
  weekday: number;
  startTime: string;
  endTime: string;
  room: string;
  sessionType: SessionType;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

function inferEventType(line: string): CalendarEventType {
  const lower = line.toLowerCase();
  if (lower.includes('special working') || lower.includes('saturday working') || lower.includes('makeup')) {
    return 'special_working_day';
  }
  if (lower.includes('exam') || lower.includes('mid-sem') || lower.includes('midsem') || lower.includes('end-sem') || lower.includes('quiz')) {
    return 'exam';
  }
  if (lower.includes('semester break') || lower.includes('mid break')) return 'semester_break';
  if (lower.includes('vacation')) return 'vacation';
  if (lower.includes('holiday') || lower.includes('diwali') || lower.includes('christmas') || lower.includes('eid') || lower.includes('independence') || lower.includes('republic') || lower.includes('new year')) {
    return 'holiday';
  }
  return 'working_day';
}

function normalizeDateToken(token: string, defaultYear: number): string | null {
  const trimmed = token.trim();
  // YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }
  // "15 Jan 2027" or "Jan 15"
  const textMatch1 = trimmed.match(/^(\d{1,2})\s+([A-Za-z]{3,9})(?:\s+(\d{4}))?$/);
  if (textMatch1 && MONTH_MAP[textMatch1[2].toLowerCase()]) {
    const yr = textMatch1[3] ?? String(defaultYear);
    return `${yr}-${MONTH_MAP[textMatch1[2].toLowerCase()]}-${textMatch1[1].padStart(2, '0')}`;
  }
  const textMatch2 = trimmed.match(/^([A-Za-z]{3,9})\s+(\d{1,2})(?:,?\s+(\d{4}))?$/);
  if (textMatch2 && MONTH_MAP[textMatch2[1].toLowerCase()]) {
    const yr = textMatch2[3] ?? String(defaultYear);
    return `${yr}-${MONTH_MAP[textMatch2[1].toLowerCase()]}-${textMatch2[2].padStart(2, '0')}`;
  }
  return null;
}

export function parseAcademicCalendarText(
  rawText: string,
  defaultYear = new Date().getFullYear()
): ParsedCalendarDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  const drafts: ParsedCalendarDraft[] = [];
  const datePattern =
    /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?)/gi;

  for (const line of lines) {
    const matches = line.match(datePattern);
    if (!matches || matches.length === 0) continue;
    const start = normalizeDateToken(matches[0], defaultYear);
    const end = matches[1] ? normalizeDateToken(matches[1], defaultYear) : start;
    if (!start) continue;

    let title = line;
    for (const m of matches) {
      title = title.replace(m, '');
    }
    title = title.replace(/\b(to|from|on|–|-|:|\|)\b/gi, ' ').replace(/\s{2,}/g, ' ').trim();
    if (title.startsWith('-') || title.startsWith(':')) title = title.slice(1).trim();
    if (!title) title = 'Academic Event';

    drafts.push({
      title,
      eventType: inferEventType(line),
      startDate: start,
      endDate: end && end >= start ? end : start,
      notes: 'Extracted draft — verify before saving.',
    });
  }

  return drafts;
}

function parseWeekday(token: string): number | null {
  const low = token.trim().toLowerCase();
  const map: Record<string, number> = {
    sun: 0, sunday: 0,
    mon: 1, monday: 1,
    tue: 2, tues: 2, tuesday: 2,
    wed: 3, wednesday: 3,
    thu: 4, thur: 4, thurs: 4, thursday: 4,
    fri: 5, friday: 5,
    sat: 6, saturday: 6,
  };
  for (const [k, v] of Object.entries(map)) {
    if (low === k || low.startsWith(k)) return v;
  }
  return null;
}

function normalizeTime(token: string): string {
  const m = token.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i);
  if (!m) return '09:00';
  let h = Number(m[1]);
  const min = m[2];
  const mer = m[3]?.toLowerCase();
  if (mer === 'pm' && h < 12) h += 12;
  if (mer === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
}

export function parseTimetableText(rawText: string): ParsedTimetableDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);

  const drafts: ParsedTimetableDraft[] = [];

  for (const line of lines) {
    // Support CSV or pipe-delimited: Day, Start-End, Subject, Room, Faculty
    const parts = line.split(/[|,;\t]/).map((p) => p.trim()).filter(Boolean);
    const dayMatch = line.match(/\b(Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun)(?:day)?\b/i);
    const timeMatch = line.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*(?:-|–|to)\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
    if (!dayMatch || !timeMatch) continue;

    const weekday = parseWeekday(dayMatch[1]);
    if (weekday === null) continue;

    const startTime = normalizeTime(timeMatch[1]);
    const endTime = normalizeTime(timeMatch[2]);

    const codeMatch = line.match(/\b([A-Z]{2,5}[-\s]?\d{3,4}[A-Z]?)\b/);
    const roomMatch = line.match(/\b(?:Room|Rm|Lab|Hall|LH)?\s*([A-Z]-?\d{2,4})\b/i);

    let subjectName =
      parts.length >= 3
        ? parts[2]
        : line
            .replace(dayMatch[0], '')
            .replace(timeMatch[0], '')
            .replace(codeMatch?.[0] ?? '', '')
            .replace(/\|/g, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim();

    if (!subjectName || subjectName.length < 2) {
      subjectName = codeMatch?.[1] ?? `${WEEKDAY_SHORT[weekday]} Class`;
    }

    const facultyName = parts.length >= 5 ? parts[4] : '';
    const room = parts.length >= 4 ? parts[3] : roomMatch?.[1] ?? '';
    const lower = line.toLowerCase();
    const sessionType: SessionType = lower.includes('lab') || lower.includes('practical')
      ? 'lab'
      : lower.includes('tut')
        ? 'tutorial'
        : lower.includes('seminar')
          ? 'seminar'
          : 'lecture';

    drafts.push({
      subjectName: subjectName.replace(/^[,\-:\s]+/, '').trim(),
      subjectCode: codeMatch?.[1]?.replace(/\s+/g, '') ?? '',
      facultyName,
      weekday,
      startTime,
      endTime,
      room,
      sessionType,
    });
  }

  return drafts;
}

export const SAMPLE_CALENDAR_PASTE = `2027-01-26 Republic Day - Holiday
2027-02-15 to 2027-02-19 Mid-Semester Examination
2027-03-04 Holi - Holiday
2027-03-13 Special Working Day (Follows Wednesday)
2027-03-22 to 2027-03-26 Semester Break
2027-04-14 Ambedkar Jayanti - Holiday`;

export const SAMPLE_TIMETABLE_PASTE = `Mon | 09:00-10:00 | Operating Systems (CS301) | B-204 | Dr. A. Verma
Mon | 10:15-11:15 | Database Systems (CS302) | B-204 | Prof. R. Nair
Tue | 14:00-16:00 | Computer Networks Lab (CS305L) | Lab-3 | Prof. S. Kulkarni
Wed | 11:30-12:30 | Theory of Computation (CS304) | C-108 | Dr. M. Rao`;

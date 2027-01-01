import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, CheckCircle2, Upload } from 'lucide-react-native';

import { ScreenShell } from '../src/components/ScreenShell';
import {
  Badge,
  Button,
  Card,
  InputField,
  SectionTitle,
  SegmentedTabs,
} from '../src/components/ui';
import { pickUserDocument } from '../src/data/platform';
import { WEEKDAY_SHORT, addDays, todayIso } from '../src/domain/date';
import {
  SAMPLE_CALENDAR_PASTE,
  SAMPLE_TIMETABLE_PASTE,
  parseAcademicCalendarText,
  parseTimetableText,
  type ParsedCalendarDraft,
  type ParsedTimetableDraft,
} from '../src/domain/parser';
import type { LeavePolicy } from '../src/domain/types';
import { useApp } from '../src/store/AppContext';

export default function OnboardingScreen() {
  const { colors, completeOnboarding, loadDemoData } = useApp();
  const router = useRouter();
  const today = todayIso();

  const [step, setStep] = useState<'profile' | 'calendar' | 'timetable' | 'review'>('profile');

  // Step 1: Student & semester details
  const [fullName, setFullName] = useState('');
  const [universityName, setUniversityName] = useState('');
  const [course, setCourse] = useState('B.Tech');
  const [branch, setBranch] = useState('');
  const [semesterLabel, setSemesterLabel] = useState('Semester 6');
  const [section, setSection] = useState('A');
  const [academicYear, setAcademicYear] = useState('2026–27');
  const [startDate, setStartDate] = useState(addDays(today, -14));
  const [endDate, setEndDate] = useState(addDays(today, 90));
  const [targetPct, setTargetPct] = useState('75');
  const [leavePolicy, setLeavePolicy] = useState<LeavePolicy>('exclude');

  // Step 2: Calendar extraction
  const [calText, setCalText] = useState(SAMPLE_CALENDAR_PASTE);
  const [calDrafts, setCalDrafts] = useState<ParsedCalendarDraft[]>(() =>
    parseAcademicCalendarText(SAMPLE_CALENDAR_PASTE)
  );

  // Step 3: Timetable extraction
  const [ttText, setTtText] = useState(SAMPLE_TIMETABLE_PASTE);
  const [ttDrafts, setTtDrafts] = useState<ParsedTimetableDraft[]>(() =>
    parseTimetableText(SAMPLE_TIMETABLE_PASTE)
  );

  const handleUploadCalendar = async () => {
    const picked = await pickUserDocument();
    if (picked?.textContent) {
      setCalText(picked.textContent);
      setCalDrafts(parseAcademicCalendarText(picked.textContent));
    }
  };

  const handleUploadTimetable = async () => {
    const picked = await pickUserDocument();
    if (picked?.textContent) {
      setTtText(picked.textContent);
      setTtDrafts(parseTimetableText(picked.textContent));
    }
  };

  const handleFinish = () => {
    completeOnboarding({
      profile: {
        email: 'student@personal.local',
        fullName: fullName.trim() || 'Student',
        universityName: universityName.trim(),
        course: course.trim(),
        branch: branch.trim(),
        semesterLabel: semesterLabel.trim(),
        section: section.trim(),
        academicYear: academicYear.trim(),
        defaultTargetPct: Math.min(99, Math.max(1, Number(targetPct) || 75)),
        leavePolicy,
        themePreference: 'dark',
      },
      semester: {
        name: `${semesterLabel.trim() || 'Semester'} · ${academicYear.trim()}`,
        academicYear: academicYear.trim(),
        startDate,
        endDate,
        targetAttendancePct: Math.min(99, Math.max(1, Number(targetPct) || 75)),
        leavePolicy,
      },
      calendarEvents: calDrafts.map((c) => ({ ...c, source: 'parsed_verified' as const })),
      timetableDrafts: ttDrafts,
    });
    router.replace('/' as never);
  };

  return (
    <ScreenShell
      title="Student Onboarding"
      subtitle="Set up your personal attendance workspace — no college login or integration required"
      right={
        <Button
          size="sm"
          variant="secondary"
          label="Back"
          icon={<ArrowLeft size={14} color={colors.text} />}
          onPress={() => router.back()}
        />
      }
    >
      <SegmentedTabs
        value={step}
        onChange={setStep}
        options={[
          { value: 'profile', label: '1. Profile & Dates' },
          { value: 'calendar', label: '2. Academic Calendar' },
          { value: 'timetable', label: '3. Class Timetable' },
          { value: 'review', label: '4. Review & Launch' },
        ]}
      />

      {step === 'profile' ? (
        <Card>
          <SectionTitle title="Academic Profile" subtitle="Stored strictly in your personal workspace" />
          <InputField label="Student Name" value={fullName} onChangeText={setFullName} placeholder="Your full name" />
          <InputField label="University / College Name" value={universityName} onChangeText={setUniversityName} placeholder="e.g., NIT Surathkal" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <InputField label="Course" value={course} onChangeText={setCourse} placeholder="B.Tech" />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Branch" value={branch} onChangeText={setBranch} placeholder="CSE" />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <InputField label="Semester" value={semesterLabel} onChangeText={setSemesterLabel} />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Section" value={section} onChangeText={setSection} />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Academic Year" value={academicYear} onChangeText={setAcademicYear} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <InputField label="Semester Start (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} />
            </View>
            <View style={{ flex: 1 }}>
              <InputField label="Semester End (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} />
            </View>
          </View>
          <InputField label="Minimum Required Attendance %" value={targetPct} onChangeText={setTargetPct} keyboardType="numeric" />
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
            Leave Counting Policy
          </Text>
          <SegmentedTabs
            value={leavePolicy}
            onChange={setLeavePolicy}
            options={[
              { value: 'exclude', label: 'Exclude Excused Leaves' },
              { value: 'count_absent', label: 'Count as Absent' },
              { value: 'count_present', label: 'Count as Present' },
            ]}
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Button label="Next: Academic Calendar" onPress={() => setStep('calendar')} />
            <Button
              label="Use Demo Workspace"
              variant="secondary"
              onPress={() => {
                loadDemoData();
                router.replace('/' as never);
              }}
            />
          </View>
        </Card>
      ) : null}

      {step === 'calendar' ? (
        <Card>
          <SectionTitle
            title="Upload & Verify Academic Calendar"
            subtitle="Accepts PDF, JPG, PNG, CSV, TXT, or pasted OCR text"
            right={
              <Button
                size="sm"
                variant="secondary"
                label="Upload File"
                icon={<Upload size={14} color={colors.text} />}
                onPress={handleUploadCalendar}
              />
            }
          />
          <InputField label="OCR / Calendar Text (editable)" value={calText} onChangeText={setCalText} multiline />
          <Button
            size="sm"
            variant="secondary"
            label="Re-Parse Calendar Text"
            onPress={() => setCalDrafts(parseAcademicCalendarText(calText))}
          />
          <View style={{ gap: 8, marginTop: 14 }}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text }}>
              Extracted Events ({calDrafts.length}) — verify before saving
            </Text>
            {calDrafts.map((ev, i) => (
              <View key={i} style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgSubtle }}>
                <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text }}>{ev.title}</Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  {ev.startDate}
                  {ev.endDate !== ev.startDate ? ` → ${ev.endDate}` : ''} · {ev.eventType.replace(/_/g, ' ')}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Button variant="secondary" label="Back" onPress={() => setStep('profile')} />
            <Button label="Next: Class Timetable" onPress={() => setStep('timetable')} />
          </View>
        </Card>
      ) : null}

      {step === 'timetable' ? (
        <Card>
          <SectionTitle
            title="Upload & Verify Class Timetable"
            subtitle="Supports subjects, faculty, rooms, labs, and timings"
            right={
              <Button
                size="sm"
                variant="secondary"
                label="Upload File"
                icon={<Upload size={14} color={colors.text} />}
                onPress={handleUploadTimetable}
              />
            }
          />
          <InputField label="OCR / Timetable Text (editable)" value={ttText} onChangeText={setTtText} multiline />
          <Button
            size="sm"
            variant="secondary"
            label="Re-Parse Timetable Text"
            onPress={() => setTtDrafts(parseTimetableText(ttText))}
          />
          <View style={{ gap: 8, marginTop: 14 }}>
            <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text }}>
              Extracted Slots ({ttDrafts.length})
            </Text>
            {ttDrafts.map((sl, i) => (
              <View key={i} style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgSubtle }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <Badge label={WEEKDAY_SHORT[sl.weekday]} tone="info" />
                  <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text }}>{sl.subjectName}</Text>
                </View>
                <Text style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                  {sl.startTime}–{sl.endTime} · {sl.sessionType.toUpperCase()}
                  {sl.room ? ` · ${sl.room}` : ''}
                  {sl.facultyName ? ` · ${sl.facultyName}` : ''}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Button variant="secondary" label="Back" onPress={() => setStep('calendar')} />
            <Button label="Next: Review" onPress={() => setStep('review')} />
          </View>
        </Card>
      ) : null}

      {step === 'review' ? (
        <Card>
          <SectionTitle title="Ready to Generate Your Personal Schedule" />
          <View style={{ gap: 8, marginBottom: 16 }}>
            <Text style={{ fontSize: 13.5, color: colors.textSecondary }}>
              Student: <Text style={{ fontWeight: '700', color: colors.text }}>{fullName || 'Student'}</Text>
            </Text>
            <Text style={{ fontSize: 13.5, color: colors.textSecondary }}>
              Semester: <Text style={{ fontWeight: '700', color: colors.text }}>{semesterLabel} ({startDate} → {endDate})</Text>
            </Text>
            <Text style={{ fontSize: 13.5, color: colors.textSecondary }}>
              Calendar events verified: <Text style={{ fontWeight: '700', color: colors.text }}>{calDrafts.length}</Text>
            </Text>
            <Text style={{ fontSize: 13.5, color: colors.textSecondary }}>
              Timetable slots verified: <Text style={{ fontWeight: '700', color: colors.text }}>{ttDrafts.length}</Text>
            </Text>
            <Text style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 4 }}>
              No scheduled class will ever be automatically marked present — you remain in full control of every punch.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button variant="secondary" label="Back" onPress={() => setStep('timetable')} />
            <Button
              label="Create My Workspace"
              icon={<CheckCircle2 size={15} color={colors.primaryText} />}
              onPress={handleFinish}
            />
          </View>
        </Card>
      ) : null}
    </ScreenShell>
  );
}

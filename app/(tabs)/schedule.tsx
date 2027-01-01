import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react-native';

import { PunchRow } from '../../src/components/PunchRow';
import { ScreenShell } from '../../src/components/ScreenShell';
import {
  AppModal,
  Badge,
  Button,
  Card,
  InputField,
  SectionTitle,
  SegmentedTabs,
} from '../../src/components/ui';
import { pickUserDocument } from '../../src/data/platform';
import {
  MONTH_SHORT,
  WEEKDAY_SHORT,
  formatDisplayDate,
  formatTime12h,
  getMonthGridDates,
  isAlternatingWeekB,
  todayIso,
} from '../../src/domain/date';
import {
  SAMPLE_CALENDAR_PASTE,
  parseAcademicCalendarText,
  type ParsedCalendarDraft,
} from '../../src/domain/parser';
import { getCalendarEventForDate, getSessionsForDate } from '../../src/domain/schedule';
import type { CalendarEventType, SessionType, WeekPattern } from '../../src/domain/types';
import { SUBJECT_PALETTE } from '../../src/theme/tokens';
import { useApp } from '../../src/store/AppContext';

export default function ScheduleScreen() {
  const {
    state,
    activeSemester,
    colors,
    punchAttendance,
    addCalendarEvent,
    bulkAddCalendarEvents,
    deleteCalendarEvent,
    addSubject,
    addTimetableSlot,
    deleteTimetableSlot,
    addScheduleOverride,
  } = useApp();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  const [tab, setTab] = useState<'calendar' | 'timetable' | 'subjects'>('calendar');
  const today = todayIso();
  const [selectedDate, setSelectedDate] = useState(today);
  const [cursorYear, setCursorYear] = useState(() => Number(today.slice(0, 4)));
  const [cursorMonth, setCursorMonth] = useState(() => Number(today.slice(5, 7)) - 1);

  // Modals
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Forms
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState<CalendarEventType>('holiday');
  const [evStart, setEvStart] = useState(selectedDate);
  const [evEnd, setEvEnd] = useState(selectedDate);
  const [evFollowWd, setEvFollowWd] = useState('1');
  const [evNotes, setEvNotes] = useState('');

  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subFaculty, setSubFaculty] = useState('');
  const [subRoom, setSubRoom] = useState('');
  const [subTarget, setSubTarget] = useState('75');
  const [subKind, setSubKind] = useState<SessionType>('lecture');

  const [slotSubjectId, setSlotSubjectId] = useState(state.subjects[0]?.id ?? '');
  const [slotWeekday, setSlotWeekday] = useState(1);
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('10:00');
  const [slotRoom, setSlotRoom] = useState('');
  const [slotPattern, setSlotPattern] = useState<WeekPattern>('every');
  const [slotType, setSlotType] = useState<SessionType>('lecture');
  const [slotLabGroup, setSlotLabGroup] = useState('');

  const [ovSubjectId, setOvSubjectId] = useState(state.subjects[0]?.id ?? '');
  const [ovDate, setOvDate] = useState(selectedDate);
  const [ovStart, setOvStart] = useState('16:00');
  const [ovEnd, setOvEnd] = useState('17:00');
  const [ovRoom, setOvRoom] = useState('');
  const [ovType, setOvType] = useState<'extra' | 'cancelled' | 'rescheduled'>('extra');
  const [ovNotes, setOvNotes] = useState('');

  // Parser state
  const [pasteText, setPasteText] = useState(SAMPLE_CALENDAR_PASTE);
  const [parsedDrafts, setParsedDrafts] = useState<ParsedCalendarDraft[]>([]);

  const recordByKey = useMemo(
    () => new Map(state.attendanceRecords.map((r) => [r.sessionKey, r])),
    [state.attendanceRecords]
  );

  const monthCells = useMemo(
    () => getMonthGridDates(cursorYear, cursorMonth),
    [cursorYear, cursorMonth]
  );

  const selectedDaySessions = useMemo(() => {
    if (!activeSemester) return [];
    return getSessionsForDate(
      selectedDate,
      activeSemester,
      state.subjects,
      state.timetableSlots,
      state.calendarEvents,
      state.scheduleOverrides
    );
  }, [activeSemester, selectedDate, state.subjects, state.timetableSlots, state.calendarEvents, state.scheduleOverrides]);

  const selectedCalEvent = useMemo(
    () => getCalendarEventForDate(selectedDate, state.calendarEvents),
    [selectedDate, state.calendarEvents]
  );

  const stepMonth = (delta: number) => {
    const d = new Date(cursorYear, cursorMonth + delta, 1);
    setCursorYear(d.getFullYear());
    setCursorMonth(d.getMonth());
  };

  const handleParseFile = async () => {
    const picked = await pickUserDocument();
    if (picked?.textContent) {
      setPasteText(picked.textContent);
      setParsedDrafts(parseAcademicCalendarText(picked.textContent, cursorYear));
    }
  };

  const handleSaveCalendarEvent = () => {
    if (!evTitle.trim()) return;
    addCalendarEvent({
      title: evTitle.trim(),
      eventType: evType,
      startDate: evStart,
      endDate: evEnd >= evStart ? evEnd : evStart,
      followWeekday: evType === 'special_working_day' ? Number(evFollowWd) : undefined,
      notes: evNotes.trim(),
      source: 'manual',
    });
    setEvTitle('');
    setEvNotes('');
    setEventModalOpen(false);
  };

  const handleSaveSubject = () => {
    if (!subName.trim()) return;
    const created = addSubject({
      name: subName.trim(),
      code: subCode.trim() || `SUB${state.subjects.length + 1}`,
      shortName: subName.trim().slice(0, 6).toUpperCase(),
      facultyName: subFaculty.trim(),
      room: subRoom.trim(),
      kind: subKind,
      color: SUBJECT_PALETTE[state.subjects.length % SUBJECT_PALETTE.length],
      credits: 3,
      targetAttendancePct: Math.min(100, Math.max(1, Number(subTarget) || 75)),
    });
    if (created && !slotSubjectId) setSlotSubjectId(created.id);
    setSubName('');
    setSubCode('');
    setSubFaculty('');
    setSubRoom('');
    setSubjectModalOpen(false);
  };

  const handleSaveSlot = () => {
    const subId = slotSubjectId || state.subjects[0]?.id;
    if (!subId) return;
    const sub = state.subjects.find((s) => s.id === subId);
    addTimetableSlot({
      subjectId: subId,
      weekday: slotWeekday,
      startTime: slotStart,
      endTime: slotEnd,
      room: slotRoom.trim() || sub?.room || '',
      facultyName: sub?.facultyName || '',
      sessionType: slotType,
      weekPattern: slotPattern,
      labGroup: slotLabGroup.trim() || undefined,
    });
    setSlotModalOpen(false);
  };

  const handleSaveOverride = () => {
    const subId = ovSubjectId || state.subjects[0]?.id;
    if (!subId) return;
    addScheduleOverride({
      overrideType: ovType,
      subjectId: subId,
      date: ovDate,
      startTime: ovStart,
      endTime: ovEnd,
      room: ovRoom.trim(),
      sessionType: 'lecture',
      notes: ovNotes.trim(),
    });
    setOvNotes('');
    setOverrideModalOpen(false);
  };

  const eventColor = (t: CalendarEventType) => {
    if (t === 'holiday' || t === 'semester_break' || t === 'vacation') return colors.leave;
    if (t === 'exam') return colors.text;
    if (t === 'special_working_day') return colors.textSecondary;
    return colors.present;
  };

  return (
    <ScreenShell
      title="Academic Calendar & Timetable"
      subtitle="Manage working days, holidays, alternating weeks, lab groups, and class overrides"
      right={
        <>
          <Button
            size="sm"
            variant="secondary"
            label="Import Calendar"
            icon={<Upload size={14} color={colors.text} />}
            onPress={() => {
              setParsedDrafts(parseAcademicCalendarText(pasteText, cursorYear));
              setImportModalOpen(true);
            }}
          />
          <Button
            size="sm"
            label={tab === 'timetable' ? 'Add Slot' : tab === 'subjects' ? 'Add Subject' : 'Add Event'}
            icon={<Plus size={14} color={colors.primaryText} />}
            onPress={() => {
              if (tab === 'timetable') setSlotModalOpen(true);
              else if (tab === 'subjects') setSubjectModalOpen(true);
              else {
                setEvStart(selectedDate);
                setEvEnd(selectedDate);
                setEventModalOpen(true);
              }
            }}
          />
        </>
      }
    >
      <SegmentedTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'calendar', label: 'Interactive Calendar' },
          { value: 'timetable', label: 'Weekly Timetable (A/B)' },
          { value: 'subjects', label: `Subjects (${state.subjects.length})` },
        ]}
      />

      {tab === 'calendar' ? (
        <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}>
          <Card style={{ flex: isWide ? 1.2 : undefined, width: '100%' }}>
            <View style={styles.monthBar}>
              <Pressable onPress={() => stepMonth(-1)} style={[styles.navArrow, { borderColor: colors.border }]}>
                <ChevronLeft size={16} color={colors.text} />
              </Pressable>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {MONTH_SHORT[cursorMonth]} {cursorYear}
              </Text>
              <Pressable onPress={() => stepMonth(1)} style={[styles.navArrow, { borderColor: colors.border }]}>
                <ChevronRight size={16} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.weekHeaderRow}>
              {WEEKDAY_SHORT.map((d) => (
                <Text key={d} style={[styles.weekHeaderText, { color: colors.textMuted }]}>
                  {d}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {monthCells.map((dateIso, i) => {
                if (!dateIso) {
                  return <View key={`e-${i}`} style={styles.dayCellEmpty} />;
                }
                const ev = getCalendarEventForDate(dateIso, state.calendarEvents);
                const selected = dateIso === selectedDate;
                const isToday = dateIso === today;
                const dayRecs = state.attendanceRecords.filter((r) => r.date === dateIso);
                const hasAbsent = dayRecs.some((r) => r.status === 'absent');
                const hasPresent = dayRecs.some((r) => r.status === 'present');
                const hasLeave = dayRecs.some((r) => r.status === 'leave');

                return (
                  <Pressable
                    key={dateIso}
                    onPress={() => setSelectedDate(dateIso)}
                    style={[
                      styles.dayCell,
                      {
                        borderColor: selected ? colors.primary : isToday ? colors.borderStrong : colors.border,
                        backgroundColor: selected
                          ? colors.primarySoft
                          : ev
                            ? colors.bgSubtle
                            : colors.surface,
                        borderWidth: selected ? 2 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: selected || isToday ? '800' : '500',
                        color: selected ? colors.primary : colors.text,
                      }}
                    >
                      {Number(dateIso.slice(8))}
                    </Text>
                    <View style={styles.dotRow}>
                      {ev ? <View style={[styles.miniDot, { backgroundColor: eventColor(ev.eventType) }]} /> : null}
                      {hasPresent ? <View style={[styles.miniDot, { backgroundColor: colors.present }]} /> : null}
                      {hasAbsent ? <View style={[styles.miniDot, { backgroundColor: colors.absent }]} /> : null}
                      {hasLeave ? <View style={[styles.miniDot, { backgroundColor: colors.leave }]} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Day Inspector */}
          <Card style={{ flex: isWide ? 1 : undefined, width: '100%' }}>
            <SectionTitle
              title={formatDisplayDate(selectedDate)}
              subtitle={
                activeSemester
                  ? `Cycle: ${isAlternatingWeekB(selectedDate, activeSemester.alternatingAnchorDate) ? 'Week B' : 'Week A'}`
                  : undefined
              }
              right={
                <Button
                  size="sm"
                  variant="secondary"
                  label="Extra Class"
                  onPress={() => {
                    setOvDate(selectedDate);
                    setOvType('extra');
                    setOverrideModalOpen(true);
                  }}
                />
              }
            />

            {selectedCalEvent ? (
              <View
                style={[
                  styles.calEventBanner,
                  { backgroundColor: colors.bgSubtle, borderColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Badge label={selectedCalEvent.eventType.replace(/_/g, ' ').toUpperCase()} tone="info" />
                  <Text style={{ fontWeight: '700', fontSize: 14, color: colors.text, marginTop: 4 }}>
                    {selectedCalEvent.title}
                  </Text>
                  {selectedCalEvent.notes ? (
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                      {selectedCalEvent.notes}
                    </Text>
                  ) : null}
                </View>
                <Pressable onPress={() => deleteCalendarEvent(selectedCalEvent.id)} style={{ padding: 6 }}>
                  <Trash2 size={15} color={colors.textMuted} />
                </Pressable>
              </View>
            ) : null}

            <View style={{ gap: 8, marginTop: 8 }}>
              {selectedDaySessions.length === 0 ? (
                <Text style={{ color: colors.textMuted, fontSize: 13, paddingVertical: 12 }}>
                  No regular classes scheduled on this day.
                </Text>
              ) : (
                selectedDaySessions.map((session) => (
                  <PunchRow
                    key={session.sessionKey}
                    session={session}
                    record={recordByKey.get(session.sessionKey)}
                    onPunch={(status) => punchAttendance(session, status)}
                    onOpenSubject={() => router.push(`/subject/${session.subjectId}` as never)}
                  />
                ))
              )}
            </View>
          </Card>
        </View>
      ) : null}

      {tab === 'timetable' ? (
        <View style={{ gap: 12 }}>
          <Card padding={12}>
            <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>
              Editing recurring timetable slots only affects future generated schedules. All
              previously punched attendance records preserve their original subject & timing snapshot.
            </Text>
          </Card>
          {[1, 2, 3, 4, 5, 6].map((wd) => {
            const slots = state.timetableSlots
              .filter((s) => s.weekday === wd)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <Card key={wd} padding={14}>
                <SectionTitle
                  title={WEEKDAY_SHORT[wd] === 'Sat' ? 'Saturday' : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd]}
                  right={<Badge label={`${slots.length} slot${slots.length === 1 ? '' : 's'}`} tone="neutral" />}
                />
                {slots.length === 0 ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>No slots configured.</Text>
                ) : (
                  <View style={{ gap: 8 }}>
                    {slots.map((sl) => {
                      const sub = state.subjects.find((s) => s.id === sl.subjectId);
                      return (
                        <View
                          key={sl.id}
                          style={[
                            styles.slotItem,
                            { borderColor: colors.border, backgroundColor: colors.bgSubtle },
                          ]}
                        >
                          <View style={{ width: 4, height: 32, borderRadius: 4, backgroundColor: sub?.color ?? colors.primary }} />
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <Text style={{ fontWeight: '700', color: colors.text, fontSize: 13.5 }}>
                                {sub?.name ?? 'Unknown'}
                              </Text>
                              {sl.weekPattern !== 'every' ? (
                                <Badge label={sl.weekPattern === 'week_a' ? 'WEEK A' : 'WEEK B'} tone="info" />
                              ) : null}
                              {sl.labGroup ? <Badge label={sl.labGroup} tone="neutral" /> : null}
                            </View>
                            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                              {formatTime12h(sl.startTime)} – {formatTime12h(sl.endTime)} · {sl.sessionType.toUpperCase()}
                              {sl.room ? ` · ${sl.room}` : ''}
                            </Text>
                          </View>
                          <Pressable onPress={() => deleteTimetableSlot(sl.id)} style={{ padding: 6 }}>
                            <Trash2 size={15} color={colors.textMuted} />
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                )}
              </Card>
            );
          })}
        </View>
      ) : null}

      {tab === 'subjects' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {state.subjects.map((sub) => (
            <Pressable
              key={sub.id}
              onPress={() => router.push(`/subject/${sub.id}` as never)}
              style={{ flexBasis: isWide ? '31.5%' : '100%', flexGrow: 1 }}
            >
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 10, height: 34, borderRadius: 5, backgroundColor: sub.color }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', fontSize: 14.5, color: colors.text }}>
                      {sub.name}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      {sub.code} · {sub.kind.toUpperCase()} · Target {sub.targetAttendancePct}%
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 10 }}>
                  {sub.facultyName || 'Faculty not set'} · {sub.room || 'Room not set'}
                </Text>
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Add Calendar Event Modal */}
      <AppModal visible={eventModalOpen} title="Add Academic Calendar Event" onClose={() => setEventModalOpen(false)}>
        <InputField label="Event Title" value={evTitle} onChangeText={setEvTitle} placeholder="e.g., Independence Day Holiday" />
        <SegmentedTabs
          value={evType}
          onChange={setEvType}
          options={[
            { value: 'holiday', label: 'Holiday' },
            { value: 'exam', label: 'Exam' },
            { value: 'semester_break', label: 'Break' },
            { value: 'special_working_day', label: 'Special Day' },
          ]}
        />
        <View style={{ height: 12 }} />
        <InputField label="Start Date (YYYY-MM-DD)" value={evStart} onChangeText={setEvStart} />
        <InputField label="End Date (YYYY-MM-DD)" value={evEnd} onChangeText={setEvEnd} />
        {evType === 'special_working_day' ? (
          <InputField label="Follows Weekday (1=Mon .. 6=Sat)" value={evFollowWd} onChangeText={setEvFollowWd} keyboardType="numeric" />
        ) : null}
        <InputField label="Notes" value={evNotes} onChangeText={setEvNotes} placeholder="Optional reference note" />
        <Button label="Save Calendar Event" onPress={handleSaveCalendarEvent} />
      </AppModal>

      {/* Add Subject Modal */}
      <AppModal visible={subjectModalOpen} title="Add Subject" onClose={() => setSubjectModalOpen(false)}>
        <InputField label="Subject Name" value={subName} onChangeText={setSubName} placeholder="e.g., Machine Learning" />
        <InputField label="Subject Code" value={subCode} onChangeText={setSubCode} placeholder="e.g., CS401" />
        <InputField label="Faculty Name (Optional)" value={subFaculty} onChangeText={setSubFaculty} />
        <InputField label="Default Classroom / Lab" value={subRoom} onChangeText={setSubRoom} />
        <InputField label="Required Attendance %" value={subTarget} onChangeText={setSubTarget} keyboardType="numeric" />
        <SegmentedTabs
          value={subKind}
          onChange={setSubKind}
          options={[
            { value: 'lecture', label: 'Lecture' },
            { value: 'lab', label: 'Lab' },
            { value: 'tutorial', label: 'Tutorial' },
            { value: 'seminar', label: 'Seminar' },
          ]}
        />
        <View style={{ height: 14 }} />
        <Button label="Create Subject" onPress={handleSaveSubject} />
      </AppModal>

      {/* Add Timetable Slot Modal */}
      <AppModal visible={slotModalOpen} title="Add Timetable Slot" onClose={() => setSlotModalOpen(false)}>
        <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
          Subject
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {state.subjects.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => setSlotSubjectId(s.id)}
              style={[
                styles.chipSelect,
                {
                  borderColor: slotSubjectId === s.id ? colors.primary : colors.border,
                  backgroundColor: slotSubjectId === s.id ? colors.primarySoft : colors.bgSubtle,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: slotSubjectId === s.id ? colors.primary : colors.textSecondary }}>
                {s.code}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
          Weekday
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {[1, 2, 3, 4, 5, 6].map((wd) => (
            <Pressable
              key={wd}
              onPress={() => setSlotWeekday(wd)}
              style={[
                styles.chipSelect,
                {
                  borderColor: slotWeekday === wd ? colors.primary : colors.border,
                  backgroundColor: slotWeekday === wd ? colors.primarySoft : colors.bgSubtle,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: slotWeekday === wd ? colors.primary : colors.textSecondary }}>
                {WEEKDAY_SHORT[wd]}
              </Text>
            </Pressable>
          ))}
        </View>
        <InputField label="Start Time (24h HH:MM)" value={slotStart} onChangeText={setSlotStart} />
        <InputField label="End Time (24h HH:MM)" value={slotEnd} onChangeText={setSlotEnd} />
        <InputField label="Room / Lab" value={slotRoom} onChangeText={setSlotRoom} />
        <InputField label="Rotating Lab Group (Optional)" value={slotLabGroup} onChangeText={setSlotLabGroup} placeholder="e.g., Batch A" />
        <SegmentedTabs
          value={slotPattern}
          onChange={setSlotPattern}
          options={[
            { value: 'every', label: 'Every Week' },
            { value: 'week_a', label: 'Week A' },
            { value: 'week_b', label: 'Week B' },
          ]}
        />
        <View style={{ height: 10 }} />
        <SegmentedTabs
          value={slotType}
          onChange={setSlotType}
          options={[
            { value: 'lecture', label: 'Lecture' },
            { value: 'lab', label: 'Lab' },
            { value: 'tutorial', label: 'Tutorial' },
          ]}
        />
        <View style={{ height: 14 }} />
        <Button label="Save Timetable Slot" onPress={handleSaveSlot} />
      </AppModal>

      {/* Extra / Override Class Modal */}
      <AppModal visible={overrideModalOpen} title="Add Extra / Rescheduled Class" onClose={() => setOverrideModalOpen(false)}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {state.subjects.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => setOvSubjectId(s.id)}
              style={[
                styles.chipSelect,
                {
                  borderColor: ovSubjectId === s.id ? colors.primary : colors.border,
                  backgroundColor: ovSubjectId === s.id ? colors.primarySoft : colors.bgSubtle,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: ovSubjectId === s.id ? colors.primary : colors.textSecondary }}>
                {s.code}
              </Text>
            </Pressable>
          ))}
        </View>
        <SegmentedTabs
          value={ovType}
          onChange={setOvType}
          options={[
            { value: 'extra', label: 'Extra Class' },
            { value: 'rescheduled', label: 'Rescheduled' },
          ]}
        />
        <View style={{ height: 10 }} />
        <InputField label="Date (YYYY-MM-DD)" value={ovDate} onChangeText={setOvDate} />
        <InputField label="Start Time (HH:MM)" value={ovStart} onChangeText={setOvStart} />
        <InputField label="End Time (HH:MM)" value={ovEnd} onChangeText={setOvEnd} />
        <InputField label="Room" value={ovRoom} onChangeText={setOvRoom} />
        <InputField label="Notes" value={ovNotes} onChangeText={setOvNotes} />
        <Button label="Add Override Session" onPress={handleSaveOverride} />
      </AppModal>

      {/* Calendar Import & Verification Modal */}
      <AppModal visible={importModalOpen} title="Import & Verify Academic Calendar" onClose={() => setImportModalOpen(false)}>
        <Text style={{ fontSize: 12.5, color: colors.textMuted, marginBottom: 10 }}>
          Upload a calendar file (PDF/CSV/TXT/ICS) or paste extracted OCR text. Always review the
          detected dates before saving.
        </Text>
        <Button label="Choose Document File" variant="secondary" icon={<Upload size={14} color={colors.text} />} onPress={handleParseFile} />
        <View style={{ height: 12 }} />
        <InputField label="Extracted Calendar Text" value={pasteText} onChangeText={setPasteText} multiline />
        <Button
          label="Parse Draft Events"
          variant="secondary"
          onPress={() => setParsedDrafts(parseAcademicCalendarText(pasteText, cursorYear))}
        />
        <View style={{ height: 14 }} />
        {parsedDrafts.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              Detected Drafts ({parsedDrafts.length})
            </Text>
            {parsedDrafts.map((d, idx) => (
              <View
                key={`${d.startDate}-${idx}`}
                style={{ padding: 10, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgSubtle }}
              >
                <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text }}>{d.title}</Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  {d.startDate}
                  {d.endDate !== d.startDate ? ` → ${d.endDate}` : ''} · {d.eventType.replace(/_/g, ' ')}
                </Text>
              </View>
            ))}
            <Button
              label={`Verify & Import ${parsedDrafts.length} Events`}
              onPress={() => {
                bulkAddCalendarEvents(
                  parsedDrafts.map((d) => ({ ...d, source: 'parsed_verified' }))
                );
                setImportModalOpen(false);
              }}
            />
          </View>
        ) : null}
      </AppModal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navArrow: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeaderRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekHeaderText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellEmpty: {
    width: '14.285%',
    aspectRatio: 1.1,
    padding: 2,
  },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1.05,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 2.5,
    height: 6,
  },
  miniDot: {
    width: 5,
    height: 5,
    borderRadius: 999,
  },
  calEventBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  slotItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  chipSelect: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
});

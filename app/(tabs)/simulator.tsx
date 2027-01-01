import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { CheckCircle2, Minus, Plus, ShieldAlert } from 'lucide-react-native';

import { ScreenShell } from '../../src/components/ScreenShell';
import {
  Badge,
  Card,
  InputField,
  ProgressBar,
  SectionTitle,
} from '../../src/components/ui';
import {
  calculateRecoveryClasses,
  calculateSafeAbsences,
  roundPct,
  simulateCanITakeLeave,
} from '../../src/domain/attendance';
import { addDays, formatDisplayDate, formatShortDate, todayIso } from '../../src/domain/date';
import { useApp } from '../../src/store/AppContext';
import { RADIUS } from '../../src/theme/tokens';

const PRESET_THRESHOLDS = [75, 80, 85, 90];

export default function SimulatorScreen() {
  const { state, activeSemester, subjectStats, colors } = useApp();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;
  const today = todayIso();

  const [targetPct, setTargetPct] = useState(activeSemester?.targetAttendancePct ?? 75);
  const [customTargetText, setCustomTargetText] = useState(String(activeSemester?.targetAttendancePct ?? 75));
  const [selectedDate, setSelectedDate] = useState(addDays(today, 1));
  const [multiDays, setMultiDays] = useState(1);
  const [consecSkips, setConsecSkips] = useState(2);

  const upcomingDateChips = useMemo(() => {
    return Array.from({ length: 10 }, (_, idx) => addDays(today, idx + 1));
  }, [today]);

  const leaveDates = useMemo(() => {
    return Array.from({ length: Math.max(1, multiDays) }, (_, idx) => addDays(selectedDate, idx));
  }, [selectedDate, multiDays]);

  const leaveImpact = useMemo(() => {
    if (!activeSemester) {
      return { totalClassesMissed: 0, safeOverall: true, items: [] };
    }
    return simulateCanITakeLeave(
      leaveDates,
      activeSemester,
      state.subjects,
      state.timetableSlots,
      state.calendarEvents,
      state.scheduleOverrides,
      subjectStats,
      targetPct
    );
  }, [
    activeSemester,
    leaveDates,
    state.subjects,
    state.timetableSlots,
    state.calendarEvents,
    state.scheduleOverrides,
    subjectStats,
    targetPct,
  ]);

  const handleSetTarget = (pct: number) => {
    const clamped = Math.min(99, Math.max(1, pct));
    setTargetPct(clamped);
    setCustomTargetText(String(clamped));
  };

  return (
    <ScreenShell
      title="Attendance Simulator"
      subtitle='Test "Can I Take a Leave?", consecutive absences, and custom attendance thresholds in real time'
    >
      {/* Threshold Bar */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <View>
            <Text style={{ fontWeight: '700', fontSize: 14.5, color: colors.text }}>
              Target Attendance Threshold
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>
              Updates every simulation immediately
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {PRESET_THRESHOLDS.map((p) => (
              <Pressable
                key={p}
                onPress={() => handleSetTarget(p)}
                style={[
                  styles.presetBtn,
                  {
                    borderColor: targetPct === p ? colors.primary : colors.border,
                    backgroundColor: targetPct === p ? colors.primary : colors.bgSubtle,
                  },
                ]}
              >
                <Text
                  style={{
                    fontWeight: '700',
                    fontSize: 13,
                    color: targetPct === p ? colors.primaryText : colors.textSecondary,
                  }}
                >
                  {p}%
                </Text>
              </Pressable>
            ))}
            <View style={{ width: 92 }}>
              <InputField
                label="Custom %"
                value={customTargetText}
                onChangeText={(txt) => {
                  setCustomTargetText(txt);
                  const n = Number(txt);
                  if (!Number.isNaN(n) && n >= 1 && n <= 99) setTargetPct(n);
                }}
                keyboardType="numeric"
                style={{ paddingVertical: 6, marginBottom: 0 }}
              />
            </View>
          </View>
        </View>
      </Card>

      {/* "Can I Take a Leave?" */}
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 16, alignItems: 'flex-start' }}>
        <Card style={{ flex: isWide ? 1.25 : undefined, width: '100%' }}>
          <SectionTitle
            title="Can I Take a Leave?"
            subtitle="Pick an upcoming start date and duration to preview impact on every scheduled subject"
          />

          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
            Select Date
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
            {upcomingDateChips.map((d) => {
              const active = d === selectedDate;
              return (
                <Pressable
                  key={d}
                  onPress={() => setSelectedDate(d)}
                  style={[
                    styles.dateChip,
                    {
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primarySoft : colors.bgSubtle,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.primary : colors.textSecondary }}>
                    {formatShortDate(d)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <View>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                Leave Length: {multiDays} day{multiDays === 1 ? '' : 's'}
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                {formatDisplayDate(selectedDate)}
                {multiDays > 1 ? ` through ${formatShortDate(addDays(selectedDate, multiDays - 1))}` : ''}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => setMultiDays((n) => Math.max(1, n - 1))}
                style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
              >
                <Minus size={16} color={colors.text} />
              </Pressable>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text, width: 24, textAlign: 'center' }}>
                {multiDays}
              </Text>
              <Pressable
                onPress={() => setMultiDays((n) => Math.min(10, n + 1))}
                style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
              >
                <Plus size={16} color={colors.text} />
              </Pressable>
            </View>
          </View>

          {/* Verdict Banner */}
          <View
            style={[
              styles.verdictBanner,
              {
                backgroundColor:
                  leaveImpact.totalClassesMissed === 0
                    ? colors.bgSubtle
                    : leaveImpact.safeOverall
                      ? colors.presentSoft
                      : colors.absentSoft,
                borderColor: colors.border,
              },
            ]}
          >
            {leaveImpact.safeOverall ? (
              <CheckCircle2 size={20} color={colors.present} />
            ) : (
              <ShieldAlert size={20} color={colors.absent} />
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>
                {leaveImpact.totalClassesMissed === 0
                  ? 'No classes scheduled on selected date(s)'
                  : leaveImpact.safeOverall
                    ? `Yes — all affected subjects stay ≥ ${targetPct}%`
                    : `Caution — at least one subject drops below ${targetPct}%`}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                {leaveImpact.totalClassesMissed} scheduled class
                {leaveImpact.totalClassesMissed === 1 ? '' : 'es'} would be missed across{' '}
                {leaveImpact.items.length} subject{leaveImpact.items.length === 1 ? '' : 's'}.
              </Text>
            </View>
          </View>

          <View style={{ gap: 10, marginTop: 14 }}>
            {leaveImpact.items.map((item) => (
              <View
                key={item.subjectId}
                style={[styles.impactRow, { borderColor: colors.border, backgroundColor: colors.surface }]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: item.subjectColor }} />
                    <Text style={{ fontWeight: '700', color: colors.text, fontSize: 13.5 }}>
                      {item.subjectName}
                    </Text>
                    <Badge label={`-${item.classesAffected} cls`} tone="neutral" />
                  </View>
                  <Badge
                    label={item.safeAfterLeave ? 'SAFE' : 'DROPS BELOW'}
                    tone={item.safeAfterLeave ? 'present' : 'absent'}
                  />
                </View>
                <ProgressBar
                  value={item.projectedPct}
                  target={targetPct}
                  color={item.safeAfterLeave ? colors.present : colors.absent}
                  height={7}
                />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                  <Text style={{ fontSize: 12, color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
                    {item.currentPct ?? 0}% → {item.projectedPct}% ({item.deltaPct > 0 ? '+' : ''}{item.deltaPct}%)
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: item.safeAfterLeave ? colors.present : colors.absent }}>
                    {item.safeAfterLeave
                      ? `Meets ${targetPct}% target`
                      : `Need ${item.recoveryNeededAfter} classes to recover`}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </Card>

        {/* Consecutive Absence Simulator */}
        <Card style={{ flex: isWide ? 1 : undefined, width: '100%' }}>
          <SectionTitle
            title="Consecutive Absence What-If"
            subtitle="See what happens if you miss N classes in a row per subject"
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>
              Consecutive classes missed
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => setConsecSkips((n) => Math.max(0, n - 1))}
                style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
              >
                <Minus size={16} color={colors.text} />
              </Pressable>
              <Text style={{ fontSize: 17, fontWeight: '800', color: colors.primary, width: 28, textAlign: 'center' }}>
                {consecSkips}
              </Text>
              <Pressable
                onPress={() => setConsecSkips((n) => Math.min(20, n + 1))}
                style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
              >
                <Plus size={16} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            {subjectStats.map((sub) => {
              const newConducted = sub.conducted + consecSkips;
              const afterPct = newConducted > 0 ? roundPct((sub.attended / newConducted) * 100) : 0;
              const safeNow = calculateSafeAbsences(sub.attended, sub.conducted, targetPct);
              const recoverNow = calculateRecoveryClasses(sub.attended, sub.conducted, targetPct);
              const recoverAfter = calculateRecoveryClasses(sub.attended, newConducted, targetPct);
              const ok = afterPct >= targetPct;

              return (
                <View
                  key={sub.subjectId}
                  style={[styles.impactRow, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontWeight: '700', fontSize: 13.5, color: colors.text }}>
                      {sub.subjectCode} · {sub.subjectName}
                    </Text>
                    <Text
                      style={{
                        fontWeight: '800',
                        fontSize: 13.5,
                        color: ok ? colors.present : colors.absent,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {afterPct}%
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 3 }}>
                    Now: {sub.percentage ?? 0}% ({safeNow > 0 ? `${safeNow} safe skips` : `need ${recoverNow} to reach ${targetPct}%`})
                    {' · '}
                    After -{consecSkips}: {ok ? `Still ≥ ${targetPct}%` : `need ${recoverAfter} consecutive`}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  presetBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  dateChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verdictBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  impactRow: {
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
});

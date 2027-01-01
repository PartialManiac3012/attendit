import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertTriangle, ChevronRight, ShieldCheck } from 'lucide-react-native';

import { AttendanceHeatmap, SubjectBarChart, TrendLineChart } from '../../src/components/Charts';
import { ScreenShell } from '../../src/components/ScreenShell';
import { Badge, Card, SectionTitle, SegmentedTabs } from '../../src/components/ui';
import { buildAttendanceTrend } from '../../src/domain/attendance';
import { formatDisplayDate } from '../../src/domain/date';
import type { HeatmapDay } from '../../src/domain/types';
import { useApp } from '../../src/store/AppContext';
import { RADIUS } from '../../src/theme/tokens';

export default function AnalyticsScreen() {
  const { state, activeSemester, overall, subjectStats, heatmap, colors } = useApp();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  const [bucket, setBucket] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);

  const trend = useMemo(
    () =>
      buildAttendanceTrend(
        state.attendanceRecords,
        activeSemester?.leavePolicy ?? 'exclude',
        bucket
      ),
    [state.attendanceRecords, activeSemester?.leavePolicy, bucket]
  );

  const selectedDayRecords = useMemo(() => {
    if (!selectedDay) return [];
    return state.attendanceRecords.filter((r) => r.date === selectedDay.date);
  }, [selectedDay, state.attendanceRecords]);

  return (
    <ScreenShell
      title="Analytics & Risk Intelligence"
      subtitle="Subject-wise trends, explainable shortage predictions, and consistency heatmap"
    >
      {/* Trend + Subject Breakdown */}
      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: 16 }}>
        <Card style={{ flex: 1.25 }}>
          <SectionTitle
            title="Attendance Trajectory"
            subtitle={`Target threshold: ${overall.targetPct}% (excludes cancelled & holidays)`}
            right={
              <SegmentedTabs
                value={bucket}
                onChange={setBucket}
                options={[
                  { value: 'daily', label: 'Daily' },
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'monthly', label: 'Monthly' },
                ]}
              />
            }
          />
          <TrendLineChart data={trend} targetPct={overall.targetPct} height={196} />
        </Card>

        <Card style={{ flex: 1 }}>
          <SectionTitle
            title="Subject Comparison"
            subtitle="Tap any bar for full subject page"
          />
          <SubjectBarChart
            subjects={subjectStats}
            onSelectSubject={(id) => router.push(`/subject/${id}` as never)}
          />
        </Card>
      </View>

      {/* GitHub-Style Heatmap */}
      <Card>
        <SectionTitle
          title="Semester Attendance Heatmap"
          subtitle="Select any day cell to inspect attendance statuses and calendar events"
        />
        <AttendanceHeatmap
          days={heatmap}
          selectedDate={selectedDay?.date}
          onSelectDate={(day) => setSelectedDay(day)}
        />
        {selectedDay ? (
          <View
            style={[
              styles.dayDetail,
              { backgroundColor: colors.bgSubtle, borderColor: colors.border },
            ]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ fontWeight: '700', fontSize: 13.5, color: colors.text }}>
                {formatDisplayDate(selectedDay.date)}
              </Text>
              <Badge label={selectedDay.kind.replace(/_/g, ' ').toUpperCase()} tone="info" />
            </View>
            {selectedDay.eventTitle ? (
              <Text style={{ fontSize: 12.5, color: colors.textSecondary, marginBottom: 6 }}>
                Calendar: {selectedDay.eventTitle}
              </Text>
            ) : null}
            <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: selectedDayRecords.length ? 8 : 0 }}>
              Present: {selectedDay.present} · Absent: {selectedDay.absent} · Leave: {selectedDay.leave} · Cancelled: {selectedDay.cancelled} · Unrecorded: {selectedDay.unrecorded}
            </Text>
            {selectedDayRecords.map((r) => (
              <View key={r.id} style={styles.dayRecRow}>
                <Text style={{ fontSize: 12.5, color: colors.text, fontWeight: '600', flex: 1 }}>
                  {r.subjectNameSnapshot} ({r.startTime})
                </Text>
                <Badge
                  label={r.status.toUpperCase()}
                  tone={
                    r.status === 'present'
                      ? 'present'
                      : r.status === 'absent'
                        ? 'absent'
                        : r.status === 'leave'
                          ? 'leave'
                          : 'neutral'
                  }
                />
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      {/* Explainable Attendance Risk Prediction Matrix */}
      <Card>
        <SectionTitle
          title="Attendance Risk Prediction"
          subtitle="Transparent rule-based forecast using your history, 14-day pace, and remaining scheduled classes"
        />
        <View style={{ gap: 10 }}>
          {subjectStats.map((sub) => {
            const tone =
              sub.riskLevel === 'critical'
                ? 'absent'
                : sub.riskLevel === 'high'
                  ? 'warning'
                  : sub.riskLevel === 'watch'
                    ? 'leave'
                    : 'present';
            return (
              <Pressable
                key={sub.subjectId}
                onPress={() => router.push(`/subject/${sub.subjectId}` as never)}
                style={[
                  styles.riskCard,
                  { borderColor: colors.border, backgroundColor: colors.bgSubtle },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  {sub.riskLevel === 'safe' ? (
                    <ShieldCheck size={16} color={colors.present} />
                  ) : (
                    <AlertTriangle
                      size={16}
                      color={
                        sub.riskLevel === 'critical'
                          ? colors.absent
                          : sub.riskLevel === 'high'
                            ? colors.warning
                            : colors.leave
                      }
                    />
                  )}
                  <Text style={{ fontWeight: '700', fontSize: 14, color: colors.text, flex: 1 }}>
                    {sub.subjectCode} · {sub.subjectName}
                  </Text>
                  <Badge label={sub.riskLevel.toUpperCase()} tone={tone} />
                  <ChevronRight size={16} color={colors.textMuted} />
                </View>

                <View style={styles.riskMetrics}>
                  <MetricPill label="Current" value={sub.percentage !== null ? `${sub.percentage}%` : '—'} />
                  <MetricPill label="Projected End" value={sub.projectedEndPct !== null ? `${sub.projectedEndPct}%` : '—'} />
                  <MetricPill label="Upcoming" value={`${sub.upcomingScheduled} cls`} />
                  <MetricPill
                    label={sub.classesNeededToRecover > 0 ? 'Need to Recover' : 'Safe Skips'}
                    value={sub.classesNeededToRecover > 0 ? `${sub.classesNeededToRecover}` : `${sub.safeAbsences}`}
                  />
                </View>

                {sub.riskReasons.map((reason, idx) => (
                  <Text key={idx} style={{ fontSize: 12.5, color: colors.textSecondary, marginTop: 4, lineHeight: 18 }}>
                    • {reason}
                  </Text>
                ))}
              </Pressable>
            );
          })}
        </View>
      </Card>
    </ScreenShell>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  const { colors } = useApp();
  return (
    <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={{ fontSize: 10.5, color: colors.textMuted, fontWeight: '600' }}>{label}</Text>
      <Text style={{ fontSize: 13.5, color: colors.text, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dayDetail: {
    marginTop: 14,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  dayRecRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  riskCard: {
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  riskMetrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 6,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    minWidth: 92,
  },
});

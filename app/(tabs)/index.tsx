import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  Clock,
  Settings,
  ShieldCheck,
} from 'lucide-react-native';

import { AttendanceRing, SubjectBarChart, TrendLineChart } from '../../src/components/Charts';
import { PunchRow } from '../../src/components/PunchRow';
import { ScreenShell } from '../../src/components/ScreenShell';
import { Badge, Button, Card, ProgressBar, SectionTitle } from '../../src/components/ui';
import { buildAttendanceTrend } from '../../src/domain/attendance';
import { addDays, formatDisplayDate, formatShortDate, formatTime12h, todayIso } from '../../src/domain/date';
import { useApp } from '../../src/store/AppContext';
import { RADIUS } from '../../src/theme/tokens';

export default function DashboardScreen() {
  const {
    state,
    activeSemester,
    overall,
    subjectStats,
    schedule,
    colors,
    punchAttendance,
    auditVerification,
    loadDemoData,
  } = useApp();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const today = todayIso();

  const recordByKey = useMemo(
    () => new Map(state.attendanceRecords.map((r) => [r.sessionKey, r])),
    [state.attendanceRecords]
  );

  const todaySessions = useMemo(
    () => schedule.filter((s) => s.date === today),
    [schedule, today]
  );

  const upcomingSessions = useMemo(() => {
    const end = addDays(today, 7);
    return schedule
      .filter((s) => s.date > today && s.date <= end && !s.isCancelledByOverride)
      .slice(0, 5);
  }, [schedule, today]);

  const riskAlerts = useMemo(
    () =>
      subjectStats.filter(
        (s) => s.riskLevel === 'critical' || s.riskLevel === 'high' || s.riskLevel === 'watch'
      ),
    [subjectStats]
  );

  const trendData = useMemo(
    () =>
      buildAttendanceTrend(
        state.attendanceRecords,
        activeSemester?.leavePolicy ?? 'exclude',
        'weekly'
      ),
    [state.attendanceRecords, activeSemester?.leavePolicy]
  );

  if (!activeSemester || !state.profile) {
    return (
      <ScreenShell
        title="Welcome to AttendIt"
        subtitle="Your independent, student-owned attendance companion."
      >
        <Card padding={24} style={{ gap: 14, alignItems: 'flex-start' }}>
          <Badge label="Student-Owned · Private" tone="present" />
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
            No semester set up yet
          </Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, lineHeight: 20 }}>
            Configure your academic calendar, timetable, and subjects to begin tracking attendance,
            predicting risk, and storing leave evidence privately.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Button label="Start Student Onboarding" onPress={() => router.push('/onboarding' as never)} />
            <Button label="Load Sample Semester" variant="secondary" onPress={loadDemoData} />
          </View>
        </Card>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell
      title={`Good day, ${state.profile.fullName.split(' ')[0]}`}
      subtitle={`${activeSemester.name} · ${formatDisplayDate(today)}`}
      right={
        <>
          <Button
            size="sm"
            variant="secondary"
            label="Can I Skip?"
            onPress={() => router.push('/simulator' as never)}
          />
          <Pressable
            onPress={() => router.push('/settings' as never)}
            style={[
              styles.iconBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            accessibilityLabel="Open settings"
          >
            <Settings size={17} color={colors.textSecondary} />
          </Pressable>
        </>
      }
    >
      {/* Hero Summary Row */}
      <View style={[styles.gridRow, { flexDirection: isWide ? 'row' : 'column' }]}>
        <Card style={{ flex: isWide ? 1.15 : undefined, flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <AttendanceRing percentage={overall.percentage} targetPct={overall.targetPct} size={118} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Badge
                label={
                  overall.percentage === null
                    ? 'Awaiting Entries'
                    : overall.percentage >= overall.targetPct
                      ? 'Above Target'
                      : 'Below Target'
                }
                tone={
                  overall.percentage === null
                    ? 'neutral'
                    : overall.percentage >= overall.targetPct
                      ? 'present'
                      : 'absent'
                }
              />
              <Badge
                label={auditVerification.valid ? 'Audit Verified' : 'Audit Check'}
                tone={auditVerification.valid ? 'info' : 'warning'}
              />
            </View>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
              {overall.attended} of {overall.conducted} conducted classes attended
            </Text>
            <Text style={{ fontSize: 12.5, color: colors.textMuted, lineHeight: 18 }}>
              {overall.classesNeededToRecover > 0
                ? `Attend the next ${overall.classesNeededToRecover} consecutive classes to recover to ${overall.targetPct}%.`
                : `You can safely miss up to ${overall.safeAbsences} upcoming class${overall.safeAbsences === 1 ? '' : 'es'} overall.`}
            </Text>
          </View>
        </Card>

        {/* KPI 2x2 Grid */}
        <View style={[styles.kpiGrid, { flex: isWide ? 1 : undefined }]}>
          <KpiTile label="Attended" value={String(overall.attended)} tone={colors.present} sub={`Out of ${overall.conducted}`} />
          <KpiTile label="Missed" value={String(overall.absent)} tone={colors.absent} sub={`${overall.unrecorded} unrecorded`} />
          <KpiTile label="Excused Leaves" value={String(overall.leaves)} tone={colors.leave} sub={`${overall.cancelled} cancelled`} />
          <KpiTile label="Safe Absences" value={String(overall.safeAbsences)} tone={colors.info} sub={`Target ${overall.targetPct}%`} />
        </View>
      </View>

      {/* Semester Progress */}
      <Card padding={14}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <CalendarCheck2 size={15} color={colors.primary} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
              Semester Progress
            </Text>
          </View>
          <Text style={{ fontSize: 12.5, color: colors.textMuted, fontVariant: ['tabular-nums'] }}>
            Day {overall.elapsedDays} of {overall.totalSemesterDays} · {overall.semesterProgressPct}%
          </Text>
        </View>
        <ProgressBar value={overall.semesterProgressPct} color={colors.primary} height={7} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            {formatShortDate(activeSemester.startDate)}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            Policy: Leaves {activeSemester.leavePolicy === 'exclude' ? 'excluded' : activeSemester.leavePolicy === 'count_absent' ? 'count absent' : 'count present'}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>
            {formatShortDate(activeSemester.endDate)}
          </Text>
        </View>
      </Card>

      {/* Today's Quick Punch + Risk Alerts */}
      <View style={[styles.gridRow, { flexDirection: isWide ? 'row' : 'column', alignItems: 'flex-start' }]}>
        <Card style={{ flex: isWide ? 1.35 : undefined, width: '100%' }}>
          <SectionTitle
            title="Today's Timetable"
            subtitle="Quick-punch attendance · P Present, A Absent, L Leave, C Cancelled"
            right={
              <Badge
                label={`${todaySessions.length} class${todaySessions.length === 1 ? '' : 'es'}`}
                tone="neutral"
              />
            }
          />
          {todaySessions.length === 0 ? (
            <View style={{ paddingVertical: 18, alignItems: 'center', gap: 6 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: '600', fontSize: 14 }}>
                No scheduled classes today
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>
                Add an extra class from Schedule if a makeup lecture is announced.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {todaySessions.map((session) => (
                <PunchRow
                  key={session.sessionKey}
                  session={session}
                  record={recordByKey.get(session.sessionKey)}
                  onPunch={(status) => punchAttendance(session, status)}
                  onOpenSubject={() => router.push(`/subject/${session.subjectId}` as never)}
                />
              ))}
            </View>
          )}
        </Card>

        <View style={{ flex: isWide ? 0.9 : undefined, width: '100%', gap: 16 }}>
          {/* Risk Alerts */}
          <Card>
            <SectionTitle
              title="Attendance Risk Alerts"
              subtitle="Explainable threshold watch"
              right={
                <Badge
                  label={`${riskAlerts.length} flagged`}
                  tone={riskAlerts.length > 0 ? 'warning' : 'present'}
                />
              }
            />
            {riskAlerts.length === 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 }}>
                <ShieldCheck size={18} color={colors.present} />
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  Every subject is comfortably above target.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {riskAlerts.map((sub) => (
                  <Pressable
                    key={sub.subjectId}
                    onPress={() => router.push(`/subject/${sub.subjectId}` as never)}
                    style={[
                      styles.alertItem,
                      {
                        backgroundColor:
                          sub.riskLevel === 'critical'
                            ? colors.absentSoft
                            : sub.riskLevel === 'high'
                              ? colors.warningSoft
                              : colors.leaveSoft,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AlertTriangle
                        size={15}
                        color={
                          sub.riskLevel === 'critical'
                            ? colors.absent
                            : sub.riskLevel === 'high'
                              ? colors.warning
                              : colors.leave
                        }
                      />
                      <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text, flex: 1 }}>
                        {sub.subjectName}
                      </Text>
                      <Text
                        style={{
                          fontWeight: '800',
                          fontSize: 13,
                          fontVariant: ['tabular-nums'],
                          color:
                            sub.riskLevel === 'critical' ? colors.absent : colors.warning,
                        }}
                      >
                        {sub.percentage}%
                      </Text>
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4, lineHeight: 17 }}>
                      {sub.riskReasons[0]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </Card>

          {/* Upcoming Classes */}
          <Card>
            <SectionTitle title="Upcoming Classes" subtitle="Next 7 days" />
            {upcomingSessions.length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>No upcoming sessions found.</Text>
            ) : (
              <View style={{ gap: 8 }}>
                {upcomingSessions.map((s) => (
                  <View
                    key={s.sessionKey}
                    style={[styles.upcomingRow, { borderBottomColor: colors.border }]}
                  >
                    <View style={[styles.dot, { backgroundColor: s.subjectColor }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                        {s.subjectName}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                        {formatShortDate(s.date)} · {formatTime12h(s.startTime)}
                        {s.room ? ` · ${s.room}` : ''}
                      </Text>
                    </View>
                    <Clock size={14} color={colors.textMuted} />
                  </View>
                ))}
              </View>
            )}
          </Card>
        </View>
      </View>

      {/* Subject-wise Breakdown + Trend Chart */}
      <View style={[styles.gridRow, { flexDirection: isWide ? 'row' : 'column', alignItems: 'flex-start' }]}>
        <Card style={{ flex: 1, width: '100%' }}>
          <SectionTitle
            title="Subject-Wise Attendance"
            subtitle="Tap any subject for detailed analytics & audit log"
            right={
              <Pressable
                onPress={() => router.push('/analytics' as never)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                  Full Analytics
                </Text>
                <ArrowRight size={14} color={colors.primary} />
              </Pressable>
            }
          />
          <SubjectBarChart
            subjects={subjectStats}
            onSelectSubject={(id) => router.push(`/subject/${id}` as never)}
          />
        </Card>

        <Card style={{ flex: 1, width: '100%' }}>
          <SectionTitle
            title="Cumulative Attendance Trend"
            subtitle="Weekly trajectory against your target line"
          />
          <TrendLineChart data={trendData} targetPct={overall.targetPct} />
        </Card>
      </View>
    </ScreenShell>
  );
}

function KpiTile({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: string;
}) {
  const { colors } = useApp();
  return (
    <Card padding={13} style={{ flexBasis: '48%', flexGrow: 1 }}>
      <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textMuted }}>{label}</Text>
      <Text
        style={{
          fontSize: 22,
          fontWeight: '800',
          color: tone,
          marginTop: 2,
          fontVariant: ['tabular-nums'],
        }}
      >
        {value}
      </Text>
      <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>{sub}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  gridRow: {
    gap: 16,
    width: '100%',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertItem: {
    padding: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
});

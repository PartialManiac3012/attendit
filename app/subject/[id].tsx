import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Edit3 } from 'lucide-react-native';

import { AttendanceRing, TrendLineChart } from '../../src/components/Charts';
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
import { buildAttendanceTrend } from '../../src/domain/attendance';
import { formatTime12h } from '../../src/domain/date';
import type { AttendanceRecord, AttendanceStatus } from '../../src/domain/types';
import { useApp } from '../../src/store/AppContext';
import { RADIUS } from '../../src/theme/tokens';

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { state, activeSemester, subjectStats, colors, editAttendanceRecord } = useApp();

  const subject = state.subjects.find((s) => s.id === id);
  const stats = subjectStats.find((s) => s.subjectId === id);

  const [bucket, setBucket] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [editing, setEditing] = useState<AttendanceRecord | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('present');
  const [editNotes, setEditNotes] = useState('');
  const [editReason, setEditReason] = useState('');

  const records = useMemo(
    () =>
      state.attendanceRecords
        .filter((r) => r.subjectId === id)
        .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime)),
    [state.attendanceRecords, id]
  );

  const trend = useMemo(
    () =>
      buildAttendanceTrend(
        state.attendanceRecords,
        activeSemester?.leavePolicy ?? 'exclude',
        bucket,
        id
      ),
    [state.attendanceRecords, activeSemester?.leavePolicy, bucket, id]
  );

  if (!subject || !stats) {
    return (
      <ScreenShell title="Subject not found">
        <Button label="Back to Dashboard" onPress={() => router.back()} />
      </ScreenShell>
    );
  }

  const openEdit = (rec: AttendanceRecord) => {
    setEditing(rec);
    setEditStatus(rec.status);
    setEditNotes(rec.notes);
    setEditReason('');
  };

  const handleSaveEdit = () => {
    if (!editing) return;
    editAttendanceRecord(editing.id, editStatus, editNotes, editReason || 'Manual correction');
    setEditing(null);
  };

  return (
    <ScreenShell
      title={subject.name}
      subtitle={`${subject.code} · ${subject.kind.toUpperCase()}${subject.facultyName ? ` · ${subject.facultyName}` : ''}${subject.room ? ` · ${subject.room}` : ''}`}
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
      {/* Hero */}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        <AttendanceRing percentage={stats.percentage} targetPct={stats.targetPct} size={114} />
        <View style={{ flex: 1, minWidth: 200, gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <Badge
              label={`RISK: ${stats.riskLevel.toUpperCase()}`}
              tone={
                stats.riskLevel === 'critical'
                  ? 'absent'
                  : stats.riskLevel === 'high'
                    ? 'warning'
                    : stats.riskLevel === 'watch'
                      ? 'leave'
                      : 'present'
              }
            />
            <Badge label={`Target ${stats.targetPct}%`} tone="neutral" />
          </View>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
            {stats.attended} attended of {stats.conducted} conducted ({stats.absent} missed, {stats.leaves} leave, {stats.cancelled} cancelled)
          </Text>
          {stats.riskReasons.map((r, i) => (
            <Text key={i} style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 }}>
              • {r}
            </Text>
          ))}
        </View>
      </Card>

      {/* KPI Strip */}
      <View style={styles.kpiRow}>
        <MiniStat label="Safe Absences" value={String(stats.safeAbsences)} tone={colors.present} />
        <MiniStat label="To Recover" value={String(stats.classesNeededToRecover)} tone={colors.absent} />
        <MiniStat label="Projected End" value={stats.projectedEndPct !== null ? `${stats.projectedEndPct}%` : '—'} tone={colors.info} />
        <MiniStat label="Remaining Classes" value={String(stats.upcomingScheduled)} tone={colors.text} />
      </View>

      {/* Trend Chart */}
      <Card>
        <SectionTitle
          title="Subject Attendance Trend"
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
        <TrendLineChart data={trend} targetPct={stats.targetPct} height={184} />
      </Card>

      {/* Session History Ledger */}
      <Card>
        <SectionTitle
          title="Recorded Sessions & Revisions"
          subtitle="Corrections never silently overwrite — every edit appends a hash-chained audit entry"
        />
        {records.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>No sessions recorded yet.</Text>
        ) : (
          <View style={{ gap: 8 }}>
            {records.map((rec) => (
              <View
                key={rec.id}
                style={[styles.recRow, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={{ fontWeight: '700', fontSize: 13, color: colors.text }}>
                      {rec.date}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      {formatTime12h(rec.startTime)} – {formatTime12h(rec.endTime)}
                    </Text>
                    <Badge
                      label={rec.status.toUpperCase()}
                      tone={
                        rec.status === 'present'
                          ? 'present'
                          : rec.status === 'absent'
                            ? 'absent'
                            : rec.status === 'leave'
                              ? 'leave'
                              : 'neutral'
                      }
                    />
                    <Badge label={`v${rec.revision}`} tone="neutral" />
                  </View>
                  {rec.notes ? (
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3 }}>
                      {rec.notes}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => openEdit(rec)}
                  style={[styles.editBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                >
                  <Edit3 size={14} color={colors.textSecondary} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                    Correct
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Card>

      <AppModal visible={Boolean(editing)} title="Correct Attendance Record" onClose={() => setEditing(null)}>
        <Text style={{ fontSize: 12.5, color: colors.textMuted, marginBottom: 10 }}>
          Original value ({editing?.status.toUpperCase()}, v{editing?.revision}) will be preserved in
          the append-only audit log.
        </Text>
        <SegmentedTabs
          value={editStatus}
          onChange={setEditStatus}
          options={[
            { value: 'present', label: 'Present' },
            { value: 'absent', label: 'Absent' },
            { value: 'leave', label: 'Leave' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <View style={{ height: 12 }} />
        <InputField label="Notes" value={editNotes} onChangeText={setEditNotes} multiline />
        <InputField
          label="Modification Reason (Audit Trail)"
          value={editReason}
          onChangeText={setEditReason}
          placeholder="e.g., Verified against dated class notes"
        />
        <Button label="Save Audited Correction" onPress={handleSaveEdit} />
      </AppModal>
    </ScreenShell>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  const { colors } = useApp();
  return (
    <Card padding={12} style={{ flex: 1, minWidth: 130 }}>
      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>{label}</Text>
      <Text style={{ fontSize: 20, fontWeight: '800', color: tone, marginTop: 2, fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  recRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
});

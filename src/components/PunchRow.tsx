import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatTime12h } from '../domain/date';
import type { AttendanceRecord, AttendanceStatus, ScheduledSession } from '../domain/types';
import { useApp } from '../store/AppContext';
import { RADIUS } from '../theme/tokens';

const STATUS_ACTIONS: { key: AttendanceStatus; short: string; label: string }[] = [
  { key: 'present', short: 'P', label: 'Present' },
  { key: 'absent', short: 'A', label: 'Absent' },
  { key: 'leave', short: 'L', label: 'Leave' },
  { key: 'cancelled', short: 'C', label: 'Cancelled' },
];

export function PunchRow({
  session,
  record,
  onPunch,
  onOpenSubject,
}: {
  session: ScheduledSession;
  record?: AttendanceRecord;
  onPunch: (status: AttendanceStatus) => void;
  onOpenSubject?: () => void;
}) {
  const { colors } = useApp();
  const current: AttendanceStatus = session.isCancelledByOverride
    ? 'cancelled'
    : record?.status ?? 'unrecorded';

  const statusTone = (key: AttendanceStatus, active: boolean) => {
    if (!active) return { bg: colors.bgSubtle, fg: colors.textSecondary, border: colors.border };
    switch (key) {
      case 'present':
        return { bg: colors.primary, fg: colors.primaryText, border: colors.primary };
      case 'absent':
        return { bg: colors.borderStrong, fg: colors.text, border: colors.textMuted };
      case 'leave':
        return { bg: colors.leave, fg: colors.primaryText, border: colors.leave };
      case 'cancelled':
        return { bg: colors.cancelled, fg: '#FAFAFA', border: colors.cancelled };
      default:
        return { bg: colors.bgSubtle, fg: colors.textMuted, border: colors.border };
    }
  };

  return (
    <View
      style={[
        styles.row,
        {
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: session.subjectColor }]} />
      <Pressable onPress={onOpenSubject} style={{ flex: 1, minWidth: 140 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Text style={[styles.subjectName, { color: colors.text }]} numberOfLines={1}>
            {session.subjectName}
          </Text>
          {session.sessionType !== 'lecture' ? (
            <View style={[styles.tag, { backgroundColor: colors.bgSubtle }]}>
              <Text style={[styles.tagText, { color: colors.textMuted }]}>
                {session.sessionType.toUpperCase()}
              </Text>
            </View>
          ) : null}
          {session.source === 'extra' ? (
            <View style={[styles.tag, { backgroundColor: colors.infoSoft }]}>
              <Text style={[styles.tagText, { color: colors.info }]}>EXTRA</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {formatTime12h(session.startTime)} – {formatTime12h(session.endTime)}
          {session.room ? ` · ${session.room}` : ''}
          {session.facultyName ? ` · ${session.facultyName}` : ''}
        </Text>
        {record && record.revision > 1 ? (
          <Text style={{ fontSize: 10.5, color: colors.textMuted, marginTop: 2 }}>
            Edited (v{record.revision}) · original preserved in audit trail
          </Text>
        ) : null}
      </Pressable>

      <View style={styles.actions}>
        {STATUS_ACTIONS.map((act) => {
          const active = current === act.key;
          const tone = statusTone(act.key, active);
          return (
            <Pressable
              key={act.key}
              accessibilityLabel={`Mark ${session.subjectName} ${act.label}`}
              onPress={() => onPunch(act.key)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: tone.bg,
                  borderColor: tone.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: tone.fg }]}>{act.short}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 12,
    flexWrap: 'wrap',
  },
  accentBar: {
    width: 4,
    alignSelf: 'stretch',
    minHeight: 34,
    borderRadius: RADIUS.full,
  },
  subjectName: {
    fontSize: 14,
    fontWeight: '600',
  },
  meta: {
    fontSize: 12,
    marginTop: 2,
  },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.sm + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
});

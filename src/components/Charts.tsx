import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { MONTH_SHORT, parseIsoDate } from '../domain/date';
import type { HeatmapDay, SubjectStats } from '../domain/types';
import { useApp } from '../store/AppContext';
import { RADIUS } from '../theme/tokens';

export function AttendanceRing({
  percentage,
  targetPct,
  size = 112,
  strokeWidth = 10,
}: {
  percentage: number | null;
  targetPct: number;
  size?: number;
  strokeWidth?: number;
}) {
  const { colors } = useApp();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = percentage ?? 0;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, pct)) / 100) * circumference;
  const ringColor =
    percentage === null
      ? colors.borderStrong
      : percentage < targetPct - 5
        ? colors.absent
        : percentage < targetPct
          ? colors.warning
          : colors.present;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.bgSubtle}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text
            style={{
              fontSize: size >= 110 ? 22 : 16,
              fontWeight: '800',
              color: colors.text,
              fontVariant: ['tabular-nums'],
              letterSpacing: -0.5,
            }}
          >
            {percentage !== null ? `${percentage}%` : '—'}
          </Text>
          <Text style={{ fontSize: 10.5, color: colors.textMuted, fontWeight: '600' }}>
            Target {targetPct}%
          </Text>
        </View>
      </View>
    </View>
  );
}

export function TrendLineChart({
  data,
  targetPct,
  height = 176,
}: {
  data: { label: string; percentage: number }[];
  targetPct: number;
  height?: number;
}) {
  const { colors } = useApp();
  const width = 520;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  if (data.length === 0) {
    return (
      <View style={{ height: 120, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>
          Punch attendance records to visualize your trend.
        </Text>
      </View>
    );
  }

  const minY = Math.max(0, Math.min(...data.map((d) => d.percentage), targetPct) - 10);
  const maxY = 100;
  const rangeY = Math.max(10, maxY - minY);

  const getX = (i: number) =>
    data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
  const getY = (val: number) => padT + innerH - ((val - minY) / rangeY) * innerH;

  const linePath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.percentage).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${getX(data.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
  const targetY = getY(targetPct);
  const yTicks = [minY, Math.round((minY + maxY) / 2), maxY];
  const labelStep = Math.max(1, Math.ceil(data.length / 6));

  return (
    <View style={{ width: '100%' }}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {yTicks.map((t) => (
          <React.Fragment key={t}>
            <Line
              x1={padL}
              y1={getY(t)}
              x2={width - padR}
              y2={getY(t)}
              stroke={colors.border}
              strokeWidth={1}
            />
            <SvgText
              x={padL - 6}
              y={getY(t) + 4}
              fontSize={10}
              fill={colors.textMuted}
              textAnchor="end"
            >
              {t}%
            </SvgText>
          </React.Fragment>
        ))}

        {/* Target reference line */}
        <Line
          x1={padL}
          y1={targetY}
          x2={width - padR}
          y2={targetY}
          stroke={colors.warning}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />

        {data.length > 1 ? (
          <Path d={areaPath} fill={colors.primarySoft} opacity={0.45} />
        ) : null}
        <Path
          d={linePath}
          stroke={colors.primary}
          strokeWidth={2.5}
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {data.map((d, i) => (
          <React.Fragment key={`${d.label}-${i}`}>
            <Circle
              cx={getX(i)}
              cy={getY(d.percentage)}
              r={3.5}
              fill={d.percentage < targetPct ? colors.absent : colors.primary}
              stroke={colors.surface}
              strokeWidth={1.5}
            />
            {i % labelStep === 0 || i === data.length - 1 ? (
              <SvgText
                x={getX(i)}
                y={height - 6}
                fontSize={10}
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {d.label}
              </SvgText>
            ) : null}
          </React.Fragment>
        ))}
      </Svg>
    </View>
  );
}

export function SubjectBarChart({
  subjects,
  onSelectSubject,
}: {
  subjects: SubjectStats[];
  onSelectSubject?: (subjectId: string) => void;
}) {
  const { colors } = useApp();
  if (subjects.length === 0) {
    return (
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>No subjects configured yet.</Text>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      {subjects.map((sub) => {
        const pct = sub.percentage ?? 0;
        const barColor =
          sub.percentage === null
            ? colors.borderStrong
            : sub.percentage < sub.targetPct - 5
              ? colors.absent
              : sub.percentage < sub.targetPct
                ? colors.warning
                : sub.subjectColor;

        return (
          <Pressable
            key={sub.subjectId}
            onPress={() => onSelectSubject?.(sub.subjectId)}
            style={({ pressed }) => ({ opacity: pressed ? 0.78 : 1 })}
          >
            <View style={styles.barHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={[styles.dot, { backgroundColor: sub.subjectColor }]} />
                <Text
                  numberOfLines={1}
                  style={{ color: colors.text, fontWeight: '600', fontSize: 13, flex: 1 }}
                >
                  {sub.subjectName}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{sub.subjectCode}</Text>
              </View>
              <Text
                style={{
                  color:
                    sub.percentage !== null && sub.percentage < sub.targetPct
                      ? colors.absent
                      : colors.text,
                  fontWeight: '700',
                  fontSize: 13,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {sub.percentage !== null ? `${sub.percentage}%` : '—'}
              </Text>
            </View>
            <View style={[styles.barTrack, { backgroundColor: colors.bgSubtle }]}>
              <View
                style={[
                  styles.barFill,
                  { width: `${Math.min(100, Math.max(0, pct))}%`, backgroundColor: barColor },
                ]}
              />
              <View
                style={[
                  styles.barTargetLine,
                  { left: `${sub.targetPct}%`, backgroundColor: colors.text },
                ]}
              />
            </View>
            <View style={styles.barMeta}>
              <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                {sub.attended}/{sub.conducted} attended
                {sub.leaves > 0 ? ` · ${sub.leaves} leave` : ''}
                {sub.cancelled > 0 ? ` · ${sub.cancelled} cancelled` : ''}
              </Text>
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '600',
                  color:
                    sub.classesNeededToRecover > 0
                      ? colors.absent
                      : sub.safeAbsences > 0
                        ? colors.present
                        : colors.warning,
                }}
              >
                {sub.classesNeededToRecover > 0
                  ? `Attend next ${sub.classesNeededToRecover}`
                  : sub.safeAbsences > 0
                    ? `${sub.safeAbsences} safe skip${sub.safeAbsences === 1 ? '' : 's'}`
                    : 'At threshold'}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AttendanceHeatmap({
  days,
  selectedDate,
  onSelectDate,
}: {
  days: HeatmapDay[];
  selectedDate?: string;
  onSelectDate: (day: HeatmapDay) => void;
}) {
  const { colors } = useApp();

  const weeks = useMemo(() => {
    if (days.length === 0) return [];
    const cols: (HeatmapDay | null)[][] = [];
    let currentCol: (HeatmapDay | null)[] = [];
    const firstWd = parseIsoDate(days[0].date).getDay();
    for (let i = 0; i < firstWd; i++) currentCol.push(null);

    for (const day of days) {
      currentCol.push(day);
      if (currentCol.length === 7) {
        cols.push(currentCol);
        currentCol = [];
      }
    }
    if (currentCol.length > 0) {
      while (currentCol.length < 7) currentCol.push(null);
      cols.push(currentCol);
    }
    return cols;
  }, [days]);

  const cellColor = (kind: HeatmapDay['kind']) => {
    switch (kind) {
      case 'present':
        return colors.present;
      case 'absent':
        return colors.borderStrong;
      case 'leave':
        return colors.leave;
      case 'mixed':
        return colors.textMuted;
      case 'holiday':
        return colors.cancelled;
      case 'exam':
        return colors.textSecondary;
      case 'cancelled':
        return colors.cancelledSoft;
      case 'unrecorded':
        return colors.bgSubtle;
      default:
        return colors.heatmapEmpty;
    }
  };

  const legend: { label: string; kind: HeatmapDay['kind'] }[] = [
    { label: 'Present', kind: 'present' },
    { label: 'Mixed', kind: 'mixed' },
    { label: 'Absent', kind: 'absent' },
    { label: 'Leave', kind: 'leave' },
    { label: 'Holiday', kind: 'holiday' },
    { label: 'Exam', kind: 'exam' },
    { label: 'Cancelled', kind: 'cancelled' },
    { label: 'Unrecorded', kind: 'unrecorded' },
  ];

  const cell = 15;
  const gap = 4;

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          {/* Month markers */}
          <View style={{ flexDirection: 'row', marginLeft: 28, marginBottom: 4 }}>
            {weeks.map((col, idx) => {
              const firstReal = col.find(Boolean);
              const prevFirst = idx > 0 ? weeks[idx - 1].find(Boolean) : null;
              const month = firstReal ? parseIsoDate(firstReal.date).getMonth() : -1;
              const prevMonth = prevFirst ? parseIsoDate(prevFirst.date).getMonth() : -1;
              const show = firstReal && month !== prevMonth;
              return (
                <View key={idx} style={{ width: cell + gap }}>
                  {show ? (
                    <Text style={{ fontSize: 10, color: colors.textMuted, width: 32 }}>
                      {MONTH_SHORT[month]}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {/* Weekday labels */}
            <View style={{ width: 24, marginRight: 4, justifyContent: 'space-between', paddingVertical: 1 }}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((l, i) => (
                <Text
                  key={i}
                  style={{ fontSize: 9.5, height: cell, lineHeight: cell, color: colors.textMuted, textAlign: 'right' }}
                >
                  {i % 2 === 1 ? l : ''}
                </Text>
              ))}
            </View>
            {/* Grid */}
            <View style={{ flexDirection: 'row', gap }}>
              {weeks.map((col, cIdx) => (
                <View key={cIdx} style={{ gap }}>
                  {col.map((day, rIdx) => {
                    if (!day) {
                      return <View key={rIdx} style={{ width: cell, height: cell }} />;
                    }
                    const isSelected = selectedDate === day.date;
                    return (
                      <Pressable
                        key={day.date}
                        onPress={() => onSelectDate(day)}
                        style={{
                          width: cell,
                          height: cell,
                          borderRadius: 3.5,
                          backgroundColor: cellColor(day.kind),
                          borderWidth: isSelected ? 2 : 0,
                          borderColor: colors.text,
                          opacity: day.kind === 'no_class' ? 0.55 : 0.92,
                        }}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.legendWrap}>
        {legend.map((item) => (
          <View key={item.kind} style={styles.legendItem}>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 2.5,
                backgroundColor: cellColor(item.kind),
              }}
            />
            <Text style={{ fontSize: 11, color: colors.textMuted }}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  barTrack: {
    height: 8,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    position: 'relative',
  },
  barFill: {
    height: 8,
    borderRadius: RADIUS.full,
  },
  barTargetLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    opacity: 0.4,
  },
  barMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  legendWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});

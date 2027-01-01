import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';

import { useApp } from '../store/AppContext';
import { RADIUS } from '../theme/tokens';

export function Card({
  children,
  style,
  padding = 16,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  padding?: number;
}) {
  const { colors } = useApp();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: RADIUS.lg,
          padding,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  const { colors } = useApp();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'present' | 'absent' | 'leave' | 'warning' | 'info';
}) {
  const { colors } = useApp();
  const palette = {
    neutral: { bg: colors.bgSubtle, fg: colors.textSecondary },
    present: { bg: colors.presentSoft, fg: colors.present },
    absent: { bg: colors.absentSoft, fg: colors.absent },
    leave: { bg: colors.leaveSoft, fg: colors.leave },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    info: { bg: colors.infoSoft, fg: colors.info },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  const { colors } = useApp();
  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'danger'
        ? colors.absentSoft
        : variant === 'secondary'
          ? colors.surface
          : 'transparent';
  const borderColor =
    variant === 'secondary'
      ? colors.borderStrong
      : variant === 'danger'
        ? colors.absent
        : 'transparent';
  const textColor =
    variant === 'primary'
      ? colors.primaryText
      : variant === 'danger'
        ? colors.absent
        : colors.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' || variant === 'danger' ? 1 : 0,
          paddingVertical: size === 'sm' ? 7 : 10,
          paddingHorizontal: size === 'sm' ? 11 : 16,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.buttonText,
          { color: textColor, fontSize: size === 'sm' ? 12.5 : 13.5 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function InputField({
  label,
  ...props
}: TextInputProps & { label: string }) {
  const { colors } = useApp();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textMuted}
        {...props}
        style={[
          styles.input,
          {
            backgroundColor: colors.bgSubtle,
            borderColor: colors.border,
            color: colors.text,
          },
          props.multiline ? { minHeight: 84, textAlignVertical: 'top' } : null,
          props.style,
        ]}
      />
    </View>
  );
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
}) {
  const { colors } = useApp();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[
        styles.segmentedWrap,
        { backgroundColor: colors.bgSubtle, borderColor: colors.border },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[
              styles.segmentedItem,
              active
                ? { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }
                : null,
            ]}
          >
            <Text
              style={[
                styles.segmentedText,
                { color: active ? colors.text : colors.textMuted, fontWeight: active ? '600' : '500' },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function AppModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useApp();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalSheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{title}</Text>
            <Pressable onPress={onClose} style={{ padding: 4 }}>
              <X size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 18 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function ProgressBar({
  value,
  target,
  color,
  height = 8,
}: {
  value: number;
  target?: number;
  color: string;
  height?: number;
}) {
  const { colors } = useApp();
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <View style={[styles.progressTrack, { backgroundColor: colors.bgSubtle, height }]}>
      <View style={[styles.progressFill, { width: `${clamped}%`, backgroundColor: color, height }]} />
      {typeof target === 'number' ? (
        <View
          style={[
            styles.targetMarker,
            { left: `${Math.max(0, Math.min(100, target))}%`, backgroundColor: colors.text },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12.5,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.md,
  },
  buttonText: {
    fontWeight: '600',
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'web' ? 10 : 9,
    fontSize: 14,
  },
  segmentedWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 3,
    gap: 4,
  },
  segmentedItem: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.sm + 2,
  },
  segmentedText: {
    fontSize: 12.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 12, 16, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '88%',
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  progressTrack: {
    width: '100%',
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    position: 'relative',
  },
  progressFill: {
    borderRadius: RADIUS.full,
  },
  targetMarker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    opacity: 0.45,
  },
});

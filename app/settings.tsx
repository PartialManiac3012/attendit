import React, { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  Download,
  FileSpreadsheet,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react-native';

import { ScreenShell } from '../src/components/ScreenShell';
import {
  Badge,
  Button,
  Card,
  InputField,
  SectionTitle,
  SegmentedTabs,
} from '../src/components/ui';
import {
  downloadTextFile,
  exportHtmlAsPdf,
  pickUserDocument,
  requestNotificationPermission,
  sendTestNotification,
} from '../src/data/platform';
import {
  buildAttendanceCsv,
  buildBackupJson,
  buildPdfReportHtml,
  buildSummaryCsv,
} from '../src/domain/exports';
import type { LeavePolicy, ThemePreference } from '../src/domain/types';
import { useApp } from '../src/store/AppContext';
import { RADIUS } from '../src/theme/tokens';

export default function SettingsScreen() {
  const {
    state,
    activeSemester,
    overall,
    subjectStats,
    widgetSnapshot,
    colors,
    supabaseReady,
    updateThemePreference,
    updateSemesterPolicy,
    updateNotificationPreferences,
    importWorkspaceBackup,
    loadDemoData,
    deleteAccountAndData,
  } = useApp();
  const router = useRouter();

  const [statusMessage, setStatusMessage] = useState('');
  const [dateFrom, setDateFrom] = useState(activeSemester?.startDate ?? '');
  const [dateTo, setDateTo] = useState(activeSemester?.endDate ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const prefs = state.notificationPreferences;

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setStatusMessage(res.platformMessage);
    if (res.granted) {
      await sendTestNotification(
        'AttendIt Reminders Active',
        'You will receive configurable class & shortage alerts.'
      );
    }
  };

  const handleExportPdf = async () => {
    const ok = await exportHtmlAsPdf(
      buildPdfReportHtml(state, overall, subjectStats, dateFrom || undefined, dateTo || undefined),
      'attendit-attendance-report.pdf'
    );
    setStatusMessage(ok ? 'Report opened for PDF print/download.' : 'Could not generate PDF report.');
  };

  const handleExportCsv = async (mode: 'history' | 'summary') => {
    const content =
      mode === 'history'
        ? buildAttendanceCsv(state.attendanceRecords, dateFrom || undefined, dateTo || undefined)
        : buildSummaryCsv(subjectStats);
    const name = mode === 'history' ? 'attendit-history.csv' : 'attendit-summary.csv';
    const ok = await downloadTextFile(name, content, 'text/csv;charset=utf-8');
    setStatusMessage(ok ? `Exported ${name}.` : 'CSV export failed.');
  };

  const handleExportBackup = async () => {
    const ok = await downloadTextFile(
      'attendit-backup.json',
      buildBackupJson(state),
      'application/json;charset=utf-8'
    );
    setStatusMessage(ok ? 'Full JSON backup downloaded.' : 'Backup export failed.');
  };

  const handleImportBackup = async () => {
    const picked = await pickUserDocument();
    if (!picked?.textContent) return;
    const res = importWorkspaceBackup(picked.textContent);
    setStatusMessage(res.ok ? 'Backup restored successfully.' : res.error ?? 'Import failed.');
  };

  return (
    <ScreenShell
      title="Settings, Exports & Privacy"
      subtitle="Configure attendance policies, reminders, exports, theme, and account ownership"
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
      {statusMessage ? (
        <Card padding={12}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>{statusMessage}</Text>
        </Card>
      ) : null}

      {/* Appearance & Backend Mode */}
      <Card>
        <SectionTitle
          title="Appearance & Storage Mode"
          right={<Badge label={supabaseReady ? 'SUPABASE CLOUD' : 'LOCAL-FIRST'} tone={supabaseReady ? 'present' : 'info'} />}
        />
        <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
          Theme
        </Text>
        <SegmentedTabs<ThemePreference>
          value={state.profile?.themePreference ?? 'system'}
          onChange={updateThemePreference}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 10 }}>
          {supabaseReady
            ? 'Connected to your configured Supabase project with strict row-level security.'
            : 'Running privately on-device with persistent storage. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to enable cloud sync.'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <Button size="sm" variant="secondary" label="Account / Cloud Login" onPress={() => router.push('/login' as never)} />
          <Button size="sm" variant="secondary" label="Run Onboarding Wizard" onPress={() => router.push('/onboarding' as never)} />
        </View>
      </Card>

      {/* Attendance Policy */}
      {activeSemester ? (
        <Card>
          <SectionTitle title="Attendance Policy" subtitle="Applies across Dashboard, Risk Engine, and Simulator" />
          <SegmentedTabs<LeavePolicy>
            value={activeSemester.leavePolicy}
            onChange={(val) => updateSemesterPolicy({ leavePolicy: val })}
            options={[
              { value: 'exclude', label: 'Exclude Excused Leaves' },
              { value: 'count_absent', label: 'Count Leave Absent' },
              { value: 'count_present', label: 'Count Leave Present' },
            ]}
          />
          <View style={{ height: 12 }} />
          <InputField
            label="Default Semester Target %"
            value={String(activeSemester.targetAttendancePct)}
            keyboardType="numeric"
            onChangeText={(txt) => {
              const n = Number(txt);
              if (!Number.isNaN(n) && n >= 1 && n <= 100) {
                updateSemesterPolicy({ targetAttendancePct: n });
              }
            }}
          />
        </Card>
      ) : null}

      {/* Professional PDF & CSV Exports */}
      <Card>
        <SectionTitle
          title="Professional PDF Reports & Exports"
          subtitle="Includes summary, subject-wise table, leave log, discrepancies, evidence index, and audit integrity"
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <InputField label="From Date" value={dateFrom} onChangeText={setDateFrom} />
          </View>
          <View style={{ flex: 1 }}>
            <InputField label="To Date" value={dateTo} onChangeText={setDateTo} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button label="Generate PDF Report" icon={<Download size={14} color={colors.primaryText} />} onPress={handleExportPdf} />
          <Button variant="secondary" label="Summary CSV" icon={<FileSpreadsheet size={14} color={colors.text} />} onPress={() => handleExportCsv('summary')} />
          <Button variant="secondary" label="History CSV" icon={<FileSpreadsheet size={14} color={colors.text} />} onPress={() => handleExportCsv('history')} />
          <Button variant="secondary" label="Full JSON Backup" onPress={handleExportBackup} />
          <Button variant="secondary" label="Restore Backup" icon={<Upload size={14} color={colors.text} />} onPress={handleImportBackup} />
        </View>
      </Card>

      {/* Smart Notifications */}
      <Card>
        <SectionTitle
          title="Smart Reminders & Notifications"
          subtitle="Native push via Expo Notifications · browser notifications on web"
          right={
            <Button
              size="sm"
              variant="secondary"
              label="Enable & Test"
              icon={<Bell size={14} color={colors.text} />}
              onPress={handleEnableNotifications}
            />
          }
        />
        <ToggleRow
          label="Upcoming class reminder"
          value={prefs.upcomingClassEnabled}
          onChange={(v) => updateNotificationPreferences({ upcomingClassEnabled: v })}
        />
        <ToggleRow
          label="Post-class attendance punch reminder"
          value={prefs.postClassPunchEnabled}
          onChange={(v) => updateNotificationPreferences({ postClassPunchEnabled: v })}
        />
        <ToggleRow
          label="Daily unrecorded attendance reminder"
          value={prefs.unrecordedDailyEnabled}
          onChange={(v) => updateNotificationPreferences({ unrecordedDailyEnabled: v })}
        />
        <ToggleRow
          label="Attendance shortage warnings"
          value={prefs.shortageWarningEnabled}
          onChange={(v) => updateNotificationPreferences({ shortageWarningEnabled: v })}
        />
        <ToggleRow
          label="Low attendance risk alerts"
          value={prefs.lowRiskAlertEnabled}
          onChange={(v) => updateNotificationPreferences({ lowRiskAlertEnabled: v })}
        />
        <ToggleRow
          label="Upcoming leave reminders"
          value={prefs.leaveReminderEnabled}
          onChange={(v) => updateNotificationPreferences({ leaveReminderEnabled: v })}
        />
      </Card>

      {/* Native Home-Screen Widget Architecture Preview */}
      <Card>
        <SectionTitle
          title="Mobile Home-Screen Widget Snapshot"
          subtitle="Shared JSON contract prepared for future Android AppWidget & iOS WidgetKit builds (not a native widget inside the browser)"
          right={<Smartphone size={18} color={colors.textMuted} />}
        />
        {widgetSnapshot ? (
          <View style={[styles.widgetPreview, { backgroundColor: colors.bgSubtle, borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.textMuted }}>OVERALL</Text>
              <Text style={{ fontSize: 24, fontWeight: '800', color: colors.primary, fontVariant: ['tabular-nums'] }}>
                {widgetSnapshot.overallPercentage !== null ? `${widgetSnapshot.overallPercentage}%` : '—'}
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                {widgetSnapshot.safeAbsences} safe skip{widgetSnapshot.safeAbsences === 1 ? '' : 's'}
              </Text>
            </View>
            <View style={{ flex: 1.4 }}>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.textMuted }}>NEXT CLASS</Text>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text, marginTop: 2 }}>
                {widgetSnapshot.nextClass?.subjectName ?? 'All clear today'}
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                {widgetSnapshot.nextClass
                  ? `${widgetSnapshot.nextClass.startTime} · ${widgetSnapshot.nextClass.room}`
                  : `${widgetSnapshot.unrecordedTodayCount} unrecorded`}
              </Text>
              {widgetSnapshot.selectedSubject ? (
                <Text style={{ fontSize: 11, color: colors.warning, marginTop: 4, fontWeight: '600' }}>
                  Watch: {widgetSnapshot.selectedSubject.code} ({widgetSnapshot.selectedSubject.percentage ?? 0}%)
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}
      </Card>

      {/* Privacy & Account Deletion */}
      <Card>
        <SectionTitle
          title="Data Ownership & Privacy"
          subtitle="You own every record. Reset to demo data or permanently delete your account and stored data."
        />
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            label="Reset to Sample Semester"
            onPress={() => {
              loadDemoData();
              setStatusMessage('Sample semester reloaded.');
            }}
          />
          {!confirmDelete ? (
            <Button
              variant="danger"
              label="Delete Account & All Data"
              icon={<Trash2 size={14} color={colors.absent} />}
              onPress={() => setConfirmDelete(true)}
            />
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                variant="danger"
                label="Confirm Permanent Delete"
                onPress={async () => {
                  await deleteAccountAndData();
                  setConfirmDelete(false);
                  router.replace('/onboarding' as never);
                }}
              />
              <Button variant="secondary" label="Cancel" onPress={() => setConfirmDelete(false)} />
            </View>
          )}
        </View>
      </Card>
    </ScreenShell>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (val: boolean) => void;
}) {
  const { colors } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
      }}
    >
      <Text style={{ fontSize: 13.5, color: colors.text }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary }} />
    </View>
  );
}

const styles = StyleSheet.create({
  widgetPreview: {
    flexDirection: 'row',
    gap: 14,
    padding: 14,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    maxWidth: 420,
  },
});

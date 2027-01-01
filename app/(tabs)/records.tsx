import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  FileText,
  Lock,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react-native';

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
import { downloadTextFile, pickUserDocument } from '../../src/data/platform';
import { formatBytes, todayIso } from '../../src/domain/date';
import type {
  DiscrepancyStatus,
  EvidenceCategory,
  LeaveApprovalStatus,
  LeaveCategory,
} from '../../src/domain/types';
import { useApp } from '../../src/store/AppContext';
import { RADIUS } from '../../src/theme/tokens';

export default function RecordsScreen() {
  const {
    state,
    colors,
    discrepancies,
    auditVerification,
    addLeaveRecord,
    updateLeaveStatus,
    deleteLeaveRecord,
    addEvidenceDocument,
    deleteEvidenceDocument,
    addInstitutionalReport,
    updateInstitutionalReportStatus,
    deleteInstitutionalReport,
  } = useApp();
  const { width } = useWindowDimensions();
  const isWide = width >= 880;

  const [section, setSection] = useState<'leaves' | 'evidence' | 'discrepancies' | 'audit'>('leaves');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | EvidenceCategory>('all');

  // Modals
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [discModalOpen, setDiscModalOpen] = useState(false);

  // Leave form
  const today = todayIso();
  const [lvStart, setLvStart] = useState(today);
  const [lvEnd, setLvEnd] = useState(today);
  const [lvCategory, setLvCategory] = useState<LeaveCategory>('medical');
  const [lvReason, setLvReason] = useState('');
  const [lvNotes, setLvNotes] = useState('');
  const [lvStatus, setLvStatus] = useState<LeaveApprovalStatus>('submitted');
  const [lvSubjects, setLvSubjects] = useState<string[]>([]);

  // Evidence form
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<EvidenceCategory>('medical');
  const [docDate, setDocDate] = useState(today);
  const [docSubjectId, setDocSubjectId] = useState<string>('');
  const [docLeaveId, setDocLeaveId] = useState<string>('');
  const [docNotes, setDocNotes] = useState('');

  // Discrepancy form
  const [discSubjectId, setDiscSubjectId] = useState(state.subjects[0]?.id ?? '');
  const [discSource, setDiscSource] = useState('College Attendance Portal');
  const [discPct, setDiscPct] = useState('');
  const [discConducted, setDiscConducted] = useState('');
  const [discAttended, setDiscAttended] = useState('');
  const [discDates, setDiscDates] = useState('');
  const [discExplanation, setDiscExplanation] = useState('');

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.evidenceDocuments.filter((doc) => {
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        doc.notes.toLowerCase().includes(q) ||
        doc.category.toLowerCase().includes(q)
      );
    });
  }, [state.evidenceDocuments, searchQuery, categoryFilter]);

  const sortedAudit = useMemo(
    () => [...state.auditEvents].sort((a, b) => b.sequenceNumber - a.sequenceNumber),
    [state.auditEvents]
  );

  const handleSaveLeave = () => {
    if (!lvReason.trim()) return;
    addLeaveRecord({
      startDate: lvStart,
      endDate: lvEnd >= lvStart ? lvEnd : lvStart,
      category: lvCategory,
      reason: lvReason.trim(),
      notes: lvNotes.trim(),
      approvalStatus: lvStatus,
      subjectIds: lvSubjects,
    });
    setLvReason('');
    setLvNotes('');
    setLvSubjects([]);
    setLeaveModalOpen(false);
  };

  const handleUploadEvidence = async () => {
    const picked = await pickUserDocument();
    if (!picked) return;
    addEvidenceDocument({
      title: docTitle.trim() || picked.fileName,
      category: docCategory,
      documentDate: docDate,
      subjectId: docSubjectId || undefined,
      leaveRecordId: docLeaveId || undefined,
      fileName: picked.fileName,
      mimeType: picked.mimeType,
      fileSizeBytes: picked.fileSizeBytes,
      localDataUrl: picked.localDataUrl,
      sha256Checksum: picked.checksum,
      notes: docNotes.trim(),
    });
    setDocTitle('');
    setDocNotes('');
    setDocModalOpen(false);
  };

  const handleSaveDiscrepancy = () => {
    const subId = discSubjectId || state.subjects[0]?.id;
    const pct = Number(discPct);
    if (!subId || Number.isNaN(pct)) return;
    addInstitutionalReport({
      subjectId: subId,
      reportedOn: today,
      sourceLabel: discSource.trim() || 'College Portal',
      institutionPercentage: Math.min(100, Math.max(0, pct)),
      institutionConducted: discConducted ? Number(discConducted) : undefined,
      institutionAttended: discAttended ? Number(discAttended) : undefined,
      disputedDates: discDates
        .split(',')
        .map((d) => d.trim())
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
      explanation: discExplanation.trim(),
      status: 'open',
      evidenceIds: [],
    });
    setDiscPct('');
    setDiscConducted('');
    setDiscAttended('');
    setDiscDates('');
    setDiscExplanation('');
    setDiscModalOpen(false);
  };

  const handleDownloadEvidence = async (doc: (typeof state.evidenceDocuments)[number]) => {
    if (Platform.OS === 'web' && doc.localDataUrl && typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = doc.localDataUrl;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    await downloadTextFile(
      `${doc.fileName}.meta.txt`,
      `Evidence Document: ${doc.title}\nFile: ${doc.fileName}\nCategory: ${doc.category}\nDate: ${doc.documentDate}\nSHA-256: ${doc.sha256Checksum}\nNotes: ${doc.notes}`
    );
  };

  return (
    <ScreenShell
      title="Records, Evidence & Integrity"
      subtitle="Leave documentation, private Evidence Locker, institutional discrepancy tracking, and tamper-evident audit ledger"
      right={
        <Button
          size="sm"
          label={
            section === 'leaves'
              ? 'Log Leave'
              : section === 'evidence'
                ? 'Upload Document'
                : section === 'discrepancies'
                  ? 'Log Portal Report'
                  : 'Verified'
          }
          disabled={section === 'audit'}
          icon={
            section === 'audit' ? (
              <ShieldCheck size={14} color={colors.primaryText} />
            ) : (
              <Plus size={14} color={colors.primaryText} />
            )
          }
          onPress={() => {
            if (section === 'leaves') setLeaveModalOpen(true);
            else if (section === 'evidence') setDocModalOpen(true);
            else if (section === 'discrepancies') setDiscModalOpen(true);
          }}
        />
      }
    >
      <SegmentedTabs
        value={section}
        onChange={setSection}
        options={[
          { value: 'leaves', label: `Leaves (${state.leaveRecords.length})` },
          { value: 'evidence', label: `Evidence Locker (${state.evidenceDocuments.length})` },
          { value: 'discrepancies', label: `Discrepancies (${state.institutionalReports.length})` },
          { value: 'audit', label: `Audit History (${state.auditEvents.length})` },
        ]}
      />

      {/* Leaves Section */}
      {section === 'leaves' ? (
        <View style={{ gap: 12 }}>
          {state.leaveRecords.length === 0 ? (
            <Card>
              <Text style={{ color: colors.textMuted, fontSize: 13.5 }}>
                No leave records yet. Tap “Log Leave” to document medical, academic, or personal leave with proof.
              </Text>
            </Card>
          ) : (
            state.leaveRecords.map((lv) => {
              const attached = state.evidenceDocuments.filter((d) => d.leaveRecordId === lv.id);
              const nextStatuses: LeaveApprovalStatus[] = ['submitted', 'pending', 'approved', 'rejected'];
              return (
                <Card key={lv.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Text style={{ fontWeight: '800', fontSize: 14, color: colors.text }}>{lv.leaveCode}</Text>
                        <Badge label={lv.category.toUpperCase()} tone="info" />
                        <Badge
                          label={lv.approvalStatus.toUpperCase()}
                          tone={lv.approvalStatus === 'approved' ? 'present' : lv.approvalStatus === 'rejected' ? 'absent' : 'leave'}
                        />
                      </View>
                      <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text, marginTop: 6 }}>
                        {lv.reason}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                        {lv.startDate}
                        {lv.endDate !== lv.startDate ? ` → ${lv.endDate}` : ''} · {attached.length} attachment{attached.length === 1 ? '' : 's'}
                      </Text>
                      {lv.notes ? (
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>{lv.notes}</Text>
                      ) : null}
                    </View>
                    <Pressable onPress={() => deleteLeaveRecord(lv.id)} style={{ padding: 6 }}>
                      <Trash2 size={15} color={colors.textMuted} />
                    </Pressable>
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                    {nextStatuses.map((st) => (
                      <Pressable
                        key={st}
                        onPress={() => updateLeaveStatus(lv.id, st)}
                        style={[
                          styles.miniChip,
                          {
                            borderColor: lv.approvalStatus === st ? colors.primary : colors.border,
                            backgroundColor: lv.approvalStatus === st ? colors.primarySoft : colors.bgSubtle,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '600', color: lv.approvalStatus === st ? colors.primary : colors.textSecondary }}>
                          {st.toUpperCase()}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </Card>
              );
            })
          )}
        </View>
      ) : null}

      {/* Evidence Locker Section */}
      {section === 'evidence' ? (
        <View style={{ gap: 12 }}>
          <Card padding={12}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Lock size={14} color={colors.primary} />
              <Text style={{ fontSize: 12.5, color: colors.textSecondary, flex: 1 }}>
                Private locker — files stay in your personal storage scope (`auth.uid()/*` in Supabase or local-only mode).
              </Text>
            </View>
            <InputField
              label="Search Evidence"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search title, filename, category, or notes..."
            />
            <SegmentedTabs
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'medical', label: 'Medical' },
                { value: 'leave_application', label: 'Leave App' },
                { value: 'portal_screenshot', label: 'Portal Shot' },
                { value: 'notice', label: 'Notice' },
                { value: 'attendance_sheet', label: 'Sheet' },
              ]}
            />
          </Card>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {filteredDocs.map((doc) => {
              const sub = state.subjects.find((s) => s.id === doc.subjectId);
              return (
                <Card key={doc.id} style={{ flexBasis: isWide ? '48.5%' : '100%', flexGrow: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                    <View style={[styles.docIcon, { backgroundColor: colors.infoSoft }]}>
                      <FileText size={18} color={colors.info} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', fontSize: 14, color: colors.text }}>{doc.title}</Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                        {doc.fileName} · {formatBytes(doc.fileSizeBytes)} · {doc.documentDate}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                        <Badge label={doc.category.replace(/_/g, ' ').toUpperCase()} tone="neutral" />
                        {sub ? <Badge label={sub.code} tone="info" /> : null}
                      </View>
                      <Text style={{ fontSize: 10.5, color: colors.textMuted, marginTop: 6, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
                        SHA-256: {doc.sha256Checksum.slice(0, 18)}…
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                    <Button size="sm" variant="secondary" label="Download / Export" onPress={() => handleDownloadEvidence(doc)} />
                    <Button size="sm" variant="danger" label="Remove" onPress={() => deleteEvidenceDocument(doc.id)} />
                  </View>
                </Card>
              );
            })}
            {filteredDocs.length === 0 ? (
              <Card style={{ width: '100%' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Search size={16} color={colors.textMuted} />
                  <Text style={{ color: colors.textMuted, fontSize: 13 }}>No matching documents found.</Text>
                </View>
              </Card>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Institutional Discrepancy Tracker */}
      {section === 'discrepancies' ? (
        <View style={{ gap: 12 }}>
          <Card padding={12}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Scale size={16} color={colors.warning} />
              <Text style={{ fontSize: 12.5, color: colors.textSecondary, flex: 1 }}>
                Self-recorded and institution-reported records are compared neutrally side-by-side.
                AttendIt never automatically assumes either record is correct.
              </Text>
            </View>
          </Card>

          {discrepancies.length === 0 ? (
            <Card>
              <Text style={{ color: colors.textMuted, fontSize: 13.5 }}>
                No institutional reports logged yet. Tap “Log Portal Report” to compare your record with college data.
              </Text>
            </Card>
          ) : (
            discrepancies.map((d) => {
              const statuses: DiscrepancyStatus[] = ['open', 'under_review', 'documented', 'resolved'];
              return (
                <Card key={d.report.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Text style={{ fontWeight: '800', fontSize: 14.5, color: colors.text }}>
                          {d.subjectCode} · {d.subjectName}
                        </Text>
                        <Badge
                          label={d.hasMismatch ? 'MISMATCH FOUND' : 'ALIGNED'}
                          tone={d.hasMismatch ? 'warning' : 'present'}
                        />
                        <Badge label={d.report.status.replace(/_/g, ' ').toUpperCase()} tone="info" />
                      </View>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                        Source: {d.report.sourceLabel} · Logged {d.report.reportedOn}
                      </Text>
                    </View>
                    <Pressable onPress={() => deleteInstitutionalReport(d.report.id)} style={{ padding: 6 }}>
                      <Trash2 size={15} color={colors.textMuted} />
                    </Pressable>
                  </View>

                  <View style={styles.compareGrid}>
                    <View style={[styles.compareCol, { backgroundColor: colors.presentSoft, borderColor: colors.border }]}>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.present }}>PERSONAL RECORD</Text>
                      <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }}>
                        {d.personalPercentage !== null ? `${d.personalPercentage}%` : '—'}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                        {d.personalAttended}/{d.personalConducted} attended
                      </Text>
                    </View>
                    <View style={[styles.compareCol, { backgroundColor: colors.bgSubtle, borderColor: colors.border }]}>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.textMuted }}>INSTITUTION REPORTED</Text>
                      <Text style={{ fontSize: 20, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] }}>
                        {d.report.institutionPercentage}%
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                        {typeof d.report.institutionConducted === 'number'
                          ? `${d.report.institutionAttended ?? '?'}/${d.report.institutionConducted} reported`
                          : 'Counts not supplied'}
                      </Text>
                    </View>
                    <View style={[styles.compareCol, { backgroundColor: d.hasMismatch ? colors.warningSoft : colors.bgSubtle, borderColor: colors.border }]}>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: d.hasMismatch ? colors.warning : colors.textMuted }}>DIFFERENCE</Text>
                      <Text style={{ fontSize: 20, fontWeight: '800', color: d.hasMismatch ? colors.warning : colors.text, fontVariant: ['tabular-nums'] }}>
                        {d.percentageDiff !== null ? `${d.percentageDiff > 0 ? '+' : ''}${d.percentageDiff}%` : '—'}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                        {d.report.disputedDates.length} disputed date{d.report.disputedDates.length === 1 ? '' : 's'}
                      </Text>
                    </View>
                  </View>

                  {d.report.disputedDates.length > 0 ? (
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 8 }}>
                      Disputed dates: {d.report.disputedDates.join(', ')}
                    </Text>
                  ) : null}
                  {d.report.explanation ? (
                    <Text style={{ fontSize: 12.5, color: colors.textSecondary, marginTop: 4, lineHeight: 18 }}>
                      Notes: {d.report.explanation}
                    </Text>
                  ) : null}

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {statuses.map((st) => (
                      <Pressable
                        key={st}
                        onPress={() => updateInstitutionalReportStatus(d.report.id, st)}
                        style={[
                          styles.miniChip,
                          {
                            borderColor: d.report.status === st ? colors.primary : colors.border,
                            backgroundColor: d.report.status === st ? colors.primarySoft : colors.bgSubtle,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '600', color: d.report.status === st ? colors.primary : colors.textSecondary }}>
                          {st.replace(/_/g, ' ').toUpperCase()}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </Card>
              );
            })
          )}
        </View>
      ) : null}

      {/* Tamper-Evident Audit History */}
      {section === 'audit' ? (
        <View style={{ gap: 12 }}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ShieldCheck size={22} color={auditVerification.valid ? colors.present : colors.absent} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', fontSize: 14.5, color: colors.text }}>
                  {auditVerification.valid ? 'SHA-256 Hash Chain Verified' : 'Chain Integrity Alert'}
                </Text>
                <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>
                  {auditVerification.message}
                </Text>
              </View>
            </View>
            <View style={{ marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: colors.bgSubtle }}>
              <Text style={{ fontSize: 11.5, color: colors.textMuted, lineHeight: 17 }}>
                Honest limitation: Append-only hash chaining detects unnoticed changes inside this
                application, preserving original entries and every edit reason. It cannot independently
                verify physical attendance inside a classroom.
              </Text>
            </View>
          </Card>

          <Card>
            <SectionTitle title="Chronological Event Ledger" subtitle="Newest first · never silently overwritten" />
            <View style={{ gap: 8 }}>
              {sortedAudit.slice(0, 50).map((ev) => (
                <View
                  key={ev.id}
                  style={[styles.auditRow, { borderColor: colors.border, backgroundColor: colors.bgSubtle }]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Badge label={`#${ev.sequenceNumber}`} tone="neutral" />
                    <Badge
                      label={ev.action.toUpperCase()}
                      tone={ev.action === 'updated' ? 'warning' : ev.action === 'removed' ? 'absent' : 'present'}
                    />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                      {ev.entityType.toUpperCase()}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: colors.textMuted, marginLeft: 'auto' }}>
                      {ev.createdAt.slice(0, 16).replace('T', ' ')}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12.5, color: colors.textSecondary, marginTop: 4 }}>
                    Reason: {ev.reason}
                  </Text>
                  {ev.previousValue ? (
                    <Text style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                      Before: {JSON.stringify(ev.previousValue)}
                    </Text>
                  ) : null}
                  <Text style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                    Value: {JSON.stringify(ev.newValue)}
                  </Text>
                  <Text
                    style={{
                      fontSize: 10.5,
                      color: colors.textMuted,
                      marginTop: 4,
                      fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
                    }}
                  >
                    hash: {ev.eventHash.slice(0, 22)}… ← prev: {ev.prevHash.slice(0, 12)}…
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        </View>
      ) : null}

      {/* Modals */}
      <AppModal visible={leaveModalOpen} title="Log Leave Record" onClose={() => setLeaveModalOpen(false)}>
        <InputField label="Start Date (YYYY-MM-DD)" value={lvStart} onChangeText={setLvStart} />
        <InputField label="End Date (YYYY-MM-DD)" value={lvEnd} onChangeText={setLvEnd} />
        <SegmentedTabs
          value={lvCategory}
          onChange={setLvCategory}
          options={[
            { value: 'medical', label: 'Medical' },
            { value: 'academic', label: 'Academic' },
            { value: 'family', label: 'Family' },
            { value: 'personal', label: 'Personal' },
          ]}
        />
        <View style={{ height: 10 }} />
        <InputField label="Reason" value={lvReason} onChangeText={setLvReason} placeholder="Brief description of leave" />
        <InputField label="Personal Notes" value={lvNotes} onChangeText={setLvNotes} multiline />
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
          Affected Subjects (optional)
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {state.subjects.map((s) => {
            const active = lvSubjects.includes(s.id);
            return (
              <Pressable
                key={s.id}
                onPress={() =>
                  setLvSubjects((prev) =>
                    active ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                  )
                }
                style={[
                  styles.miniChip,
                  {
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.bgSubtle,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: active ? colors.primary : colors.textSecondary }}>
                  {s.code}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <SegmentedTabs
          value={lvStatus}
          onChange={setLvStatus}
          options={[
            { value: 'draft', label: 'Draft' },
            { value: 'submitted', label: 'Submitted' },
            { value: 'approved', label: 'Approved' },
          ]}
        />
        <View style={{ height: 14 }} />
        <Button label="Save Leave Record" onPress={handleSaveLeave} />
      </AppModal>

      <AppModal visible={docModalOpen} title="Add Document to Evidence Locker" onClose={() => setDocModalOpen(false)}>
        <InputField label="Document Title" value={docTitle} onChangeText={setDocTitle} placeholder="e.g., Signed Medical Certificate" />
        <InputField label="Document Date (YYYY-MM-DD)" value={docDate} onChangeText={setDocDate} />
        <SegmentedTabs
          value={docCategory}
          onChange={setDocCategory}
          options={[
            { value: 'medical', label: 'Medical' },
            { value: 'leave_application', label: 'Leave App' },
            { value: 'portal_screenshot', label: 'Portal' },
            { value: 'notice', label: 'Notice' },
            { value: 'attendance_sheet', label: 'Sheet' },
          ]}
        />
        <View style={{ height: 10 }} />
        <InputField label="Notes" value={docNotes} onChangeText={setDocNotes} placeholder="Context for this document" />
        <Button
          label="Pick File & Store Securely"
          icon={<Upload size={14} color={colors.primaryText} />}
          onPress={handleUploadEvidence}
        />
        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 8 }}>
          Accepts PDF, JPG, PNG, CSV, TXT, and ICS. Generates a SHA-256 checksum automatically.
        </Text>
      </AppModal>

      <AppModal visible={discModalOpen} title="Log Institutional Attendance Report" onClose={() => setDiscModalOpen(false)}>
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>
          Subject
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {state.subjects.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => setDiscSubjectId(s.id)}
              style={[
                styles.miniChip,
                {
                  borderColor: discSubjectId === s.id ? colors.primary : colors.border,
                  backgroundColor: discSubjectId === s.id ? colors.primarySoft : colors.bgSubtle,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: discSubjectId === s.id ? colors.primary : colors.textSecondary }}>
                {s.code}
              </Text>
            </Pressable>
          ))}
        </View>
        <InputField label="Source Label" value={discSource} onChangeText={setDiscSource} />
        <InputField label="Institution-Reported %" value={discPct} onChangeText={setDiscPct} keyboardType="numeric" placeholder="e.g., 64.5" />
        <InputField label="Institution Conducted Count (optional)" value={discConducted} onChangeText={setDiscConducted} keyboardType="numeric" />
        <InputField label="Institution Attended Count (optional)" value={discAttended} onChangeText={setDiscAttended} keyboardType="numeric" />
        <InputField label="Disputed Dates (comma-separated YYYY-MM-DD)" value={discDates} onChangeText={setDiscDates} placeholder="2027-01-12, 2027-01-15" />
        <InputField label="Explanation / Notes" value={discExplanation} onChangeText={setDiscExplanation} multiline />
        <Button label="Save Comparison Report" onPress={handleSaveDiscrepancy} />
      </AppModal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  miniChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm + 2,
    borderWidth: 1,
  },
  docIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  compareCol: {
    flex: 1,
    minWidth: 130,
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  auditRow: {
    padding: 11,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
});

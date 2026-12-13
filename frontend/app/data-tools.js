import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import AppShell from '../ui/AppShell';
import { ChartPanel } from '../ui/SpendingCharts';
import { Button, PageHeading } from '../ui/primitives';
import { ledgerRequest } from '../ui/financeData';
import { colors } from '../ui/theme';
import { downloadFile, pickFile } from '../ui/localFiles';
import StatementFiles from '../ui/StatementFiles';

const labels = {
  expenses: 'Expenses', salaries: 'Income', saving_goals: 'Saving goals',
  budgets: 'Budgets', saving_contributions: 'Saving contributions',
};

export default function DataTools() {
  const { width } = useWindowDimensions();
  const [job, setJob] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const web = Platform.OS === 'web';

  async function run(task) {
    setBusy(true);
    setNotice(null);
    try { await task(); } catch (error) {
      setNotice({ error: true, text: error.message });
    } finally { setBusy(false); }
  }

  const chooseBackup = () => run(async () => {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    setJob(null);
    if (file.size > 9_000_000) throw new Error('Choose a backup file under 9 MB.');
    let backup;
    try { backup = JSON.parse((await file.text()).replace(/^\uFEFF/, '')); }
    catch { throw new Error('The selected file is not valid JSON.'); }
    const preview = await ledgerRequest('/data/restore', { method: 'POST', data: { backup } });
    setJob({ backup, preview, name: file.name });
  });

  const apply = () => run(async () => {
    const result = await ledgerRequest('/data/restore', { method: 'POST', data: { backup: job.backup, commit: true } });
    setJob(null);
    setNotice({ text: `Restored ${result.restored} records. Existing records were kept.` });
  });

  const exportBackup = () => run(async () => {
    const backup = await ledgerRequest('/data/backup');
    downloadFile(JSON.stringify(backup, null, 2), 'financeapp-backup.json', 'application/json');
  });

  const count = job ? Object.values(job.preview.tables).reduce((sum, item) => sum + item.new, 0) : 0;

  return (
    <AppShell>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.page, width >= 960 && styles.desktop]}>
          <PageHeading title="Data tools" description="Bring in transactions or save a local copy of your records." />
          {!web && <Text style={styles.notice}>Open FinanceApp in a browser to choose and download these files.</Text>}
          <StatementFiles web={web} />
          <ChartPanel title="Local backup" detail="Save expenses, income, budgets, goals and contributions. Restoring adds missing records and keeps existing entries.">
            <View style={styles.actions}>
              <Button label="Download backup" icon="download" onPress={exportBackup} disabled={!web || busy} />
              <Button label="Choose backup to preview" icon="upload" variant="secondary" onPress={chooseBackup} disabled={!web || busy} />
            </View>
          </ChartPanel>
          {notice && <Text accessibilityLiveRegion="polite" style={[styles.notice, notice.error && styles.error]}>{notice.text}</Text>}
          {job && (
            <ChartPanel title="Restore preview" detail={job.name}>
              <View style={styles.preview}>
                {Object.entries(job.preview.tables).map(([table, counts]) => (
                  <View key={table} style={styles.row}>
                    <Text style={styles.name}>{labels[table]}</Text>
                    <Text style={styles.meta}>{counts.new} to restore · {counts.existing} already present</Text>
                  </View>
                ))}
              </View>
              <View style={styles.actions}>
                <Button label="Restore missing records" onPress={apply} disabled={busy || !count} />
                <Button label="Cancel preview" variant="secondary" onPress={() => setJob(null)} disabled={busy} />
              </View>
            </ChartPanel>
          )}
        </View>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scroll: { alignItems: 'center' },
  page: { width: '100%', maxWidth: 1120, padding: 16, paddingTop: 24, paddingBottom: 40, gap: 12 },
  desktop: { paddingHorizontal: 34, paddingTop: 30 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  preview: { gap: 8, marginTop: 13 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center', minHeight: 42,
    justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 7 },
  name: { fontWeight: '700', color: colors.ink, fontSize: 14 },
  meta: { fontSize: 13, color: colors.muted },
  notice: { padding: 12, borderRadius: 9, backgroundColor: colors.greenSoft, color: colors.ink },
  error: { color: colors.clay },
});

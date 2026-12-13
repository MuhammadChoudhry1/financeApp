import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Field, SelectField } from './Form';
import { ChartPanel } from './SpendingCharts';
import { Button } from './primitives';
import { ledgerRequest } from './financeData';
import { downloadFile, pickFile } from './localFiles';
import { colors, displayDate, money } from './theme';

const initialSettings = { date_order: 'dmy', year: '', currency: '', rate: '' };
const currencyOptions = [
  { value: '', label: 'Detect from PDF' },
  ...['USD', 'GBP', 'EUR', 'CAD', 'AUD', 'NZD', 'CHF'].map((code) => ({ value: code, label: code })),
];
const dateOptions = [
  { value: 'dmy', label: 'Day / month / year' },
  { value: 'mdy', label: 'Month / day / year' },
];
const pageSize = 16;

function sendStatement(file, settings, review, commit = false) {
  const data = new FormData();
  data.append('statement', file);
  for (const [key, value] of Object.entries(settings)) data.append(key, value);
  if (review) data.append('review', JSON.stringify(review));
  if (commit) data.append('commit', 'true');
  return ledgerRequest('/data/import-statement', { method: 'POST', data });
}

export default function StatementFiles({ web }) {
  const [file, setFile] = useState(null);
  const [settings, setSettings] = useState(initialSettings);
  const [preview, setPreview] = useState(null);
  const [notice, setNotice] = useState(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [excluded, setExcluded] = useState([]);
  const [categories, setCategories] = useState({});
  const [page, setPage] = useState(0);

  async function run(task) {
    setBusy(true);
    setNotice(null);
    try { await task(); } catch (error) {
      setNotice({ error: true, text: error.message });
    } finally { setBusy(false); }
  }

  const clearPreview = () => {
    setPreview(null);
    setExcluded([]);
    setCategories({});
    setPage(0);
  };

  const change = (key) => (value) => {
    setSettings((previous) => ({ ...previous, [key]: value }));
    setNotice(null);
    clearPreview();
  };

  async function inspect(selected) {
    clearPreview();
    const report = await sendStatement(selected, settings);
    setPreview(report);
    if (report.needs_currency || report.needs_rate) {
      setOptionsOpen(true);
      if (report.needs_rate) setSettings((previous) => ({ ...previous, currency: report.currency }));
    }
  }

  const openStatement = () => run(async () => {
    const selected = await pickFile('.pdf,application/pdf');
    if (!selected) return;
    if (selected.size > 10_000_000) throw new Error('Choose a PDF under 10 MB.');
    setFile(selected);
    await inspect(selected);
  });

  const downloadPdf = () => run(async () => {
    const pdf = await ledgerRequest('/data/transactions.pdf', { responseType: 'blob' });
    downloadFile(pdf, 'financeapp-transactions.pdf', 'application/pdf');
  });

  const importPdf = () => run(async () => {
    const result = await sendStatement(file, settings, { excluded, categories }, true);
    clearPreview();
    setFile(null);
    setNotice({ text: `Imported ${result.imported} transactions. Skipped ${result.duplicates} duplicates.` });
  });

  const rows = preview?.rows ?? [];
  const pages = Math.ceil(rows.length / pageSize);
  const ready = rows.filter((row) => !row.duplicate && !excluded.includes(row.id)).length;

  return (
    <>
      <ChartPanel title="Transaction PDFs" detail="Download your transactions or upload an original bank statement with selectable text.">
        <View style={styles.actions}>
          <Button label="Choose bank statement PDF" icon="upload" onPress={openStatement} disabled={!web || busy} />
          <Button label="Download transactions PDF" icon="download" variant="secondary" onPress={downloadPdf} disabled={!web || busy} />
          <Button label={optionsOpen ? 'Hide statement options' : 'Statement options'} variant="plain"
            onPress={() => setOptionsOpen((previous) => !previous)} disabled={!web || busy} />
        </View>
        {optionsOpen && (
          <View style={styles.options} pointerEvents={busy ? 'none' : 'auto'}>
            <View style={styles.option}>
              <SelectField label="Statement date format" options={dateOptions} value={settings.date_order} onChange={change('date_order')} />
            </View>
            <View style={styles.option}>
              <Field label="Year if missing from dates" placeholder="e.g. 2026" maxLength={4}
                value={settings.year} onChangeText={change('year')} keyboardType="numeric" />
            </View>
            <View style={styles.option}>
              <SelectField label="Statement currency" options={currencyOptions} value={settings.currency} onChange={change('currency')} />
            </View>
            {settings.currency && settings.currency !== 'USD' && (
              <View style={styles.option}>
                <Field label={`USD per 1 ${settings.currency}`} placeholder="Conversion rate"
                  value={settings.rate} onChangeText={change('rate')} keyboardType="decimal-pad" />
              </View>
            )}
          </View>
        )}
        {file && (
          <View style={styles.actions}>
            <Text style={styles.muted}>{file.name}</Text>
            <Button label="Preview selected PDF" variant="secondary" onPress={() => run(() => inspect(file))} disabled={busy} />
            <Button label="Clear selection" variant="plain" onPress={() => { setFile(null); clearPreview(); setNotice(null); }} disabled={busy} />
          </View>
        )}
        {busy && <Text accessibilityLiveRegion="polite" style={styles.muted}>Processing PDF…</Text>}
        {notice && <Text accessibilityLiveRegion="polite" style={[styles.notice, notice.error && styles.error]}>{notice.text}</Text>}
        {preview?.needs_currency && (
          <Text accessibilityLiveRegion="polite" style={styles.notice}>Choose the statement currency, then preview the PDF again.</Text>
        )}
        {preview?.needs_rate && (
          <Text accessibilityLiveRegion="polite" style={styles.notice}>
            This ledger uses USD. Enter the USD value of 1 {preview.currency}, then preview the converted amounts.
          </Text>
        )}
      </ChartPanel>
      {rows.length > 0 && (
        <ChartPanel title="Bank statement preview" detail="Check the dates and amounts. Set categories or exclude individual rows before importing.">
          <Text style={styles.notice}>{ready} to import · {preview.duplicates} duplicates · {preview.invalid} unreadable rows</Text>
          {preview.currency !== 'USD' && (
            <Text style={styles.muted}>Original amounts are in {preview.currency}. The USD amounts use the rate you entered.</Text>
          )}
          {preview.errors.map((item, index) => <Text key={index} style={styles.error}>Page {item.page}. {item.message}</Text>)}
          {rows.slice(page * pageSize, (page + 1) * pageSize).map((row) => {
            const skip = excluded.includes(row.id);
            return (
              <View key={row.id} style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.name}>{row.description}</Text>
                  <Text style={styles.muted}>{displayDate(row.date)} · {row.type === 'income' ? 'Money in' : 'Money out'}</Text>
                  <Text style={styles.name}>{money(row.amount)}</Text>
                  {preview.currency !== 'USD' && <Text style={styles.muted}>{preview.currency} {row.source_amount}</Text>}
                </View>
                {!row.duplicate && !skip && row.type === 'expense' && (
                  <View style={styles.category}>
                    <SelectField label={`Category for row ${row.id}`} value={categories[row.id] ?? row.category}
                      options={preview.categories.map((label) => ({ label, value: label }))}
                      onChange={(category) => setCategories((previous) => ({ ...previous, [row.id]: category }))} />
                  </View>
                )}
                {row.duplicate ? <Text style={styles.muted}>Duplicate</Text> : (
                  <Button label={skip ? `Include row ${row.id}` : `Exclude row ${row.id}`} variant="plain" disabled={busy}
                    onPress={() => setExcluded((previous) => skip ? previous.filter((id) => id !== row.id) : [...previous, row.id])} />
                )}
              </View>
            );
          })}
          {pages > 1 && (
            <View style={styles.actions}>
              <Button label="Previous rows" variant="secondary" disabled={page === 0} onPress={() => setPage(page - 1)} />
              <Text style={styles.muted}>Page {page + 1} of {pages}</Text>
              <Button label="Next rows" variant="secondary" disabled={page === pages - 1} onPress={() => setPage(page + 1)} />
            </View>
          )}
          <View style={styles.actions}>
            <Button label="Import reviewed transactions" onPress={importPdf} disabled={busy || ready === 0} />
            <Button label="Cancel statement preview" variant="secondary" onPress={clearPreview} disabled={busy} />
          </View>
        </ChartPanel>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  option: { flexGrow: 1, flexBasis: 180, minWidth: 130 },
  notice: { backgroundColor: colors.greenSoft, padding: 10, borderRadius: 8, marginVertical: 8, color: colors.ink },
  error: { color: colors.clay, marginVertical: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingVertical: 9,
    borderBottomWidth: 1, borderColor: colors.line },
  rowText: { flexGrow: 1, flexBasis: 165, minWidth: 0, gap: 3 },
  name: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13 },
  category: { minWidth: 135, flexBasis: 150, flexGrow: 1 },
});

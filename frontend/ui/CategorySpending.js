import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SelectField } from './Form';
import { ChartPanel } from './SpendingCharts';
import { EmptyState, IconTile } from './primitives';
import { colors, displayFont, displayMonth, expenseIcon, money } from './theme';

export default function CategorySpending({ summary, records, style }) {
  const [period, setPeriod] = useState(null);
  const months = [...new Set(records.map(({ month }) => month))].sort().reverse();
  const selected = period === 'all' || months.includes(period) ? period : months[0] ?? 'all';
  const entries = selected === 'all'
    ? Object.entries(summary)
    : records.filter(({ month }) => month === selected).map(({ category, total }) => [category, total]);
  const categories = entries
    .map(([name, amount]) => ({ name, amount: Number(amount) }))
    .filter(({ amount }) => Number.isFinite(amount))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  const total = categories.reduce((sum, item) => sum + item.amount, 0);
  const peak = categories.reduce((max, item) => Math.max(max, Math.abs(item.amount)), 0);
  const options = [
    ...months.map((month) => ({ label: displayMonth(month), value: month })),
    { label: 'All recorded expenses', value: 'all' },
  ];

  return (
    <ChartPanel title="Category spending" style={style}>
      {categories.length || months.length ? (
        <>
          <View style={styles.controls}>
            <View style={styles.total}>
              <Text style={styles.label}>Net spending</Text>
              <Text style={styles.totalAmount}>{money(total)}</Text>
            </View>
            <View style={styles.picker}>
              <SelectField label="Spending period" value={selected} onChange={setPeriod} options={options} />
            </View>
          </View>
          <View style={styles.rows}>
            {categories.map(({ name, amount }) => (
              <View key={name} style={styles.row}>
                <IconTile icon={expenseIcon(name)} tone={amount < 0 ? 'clay' : 'green'} />
                <View style={styles.rowContent}>
                  <View style={styles.rowHeading}>
                    <Text style={styles.category}>{name}</Text>
                    <Text style={styles.amount}>{money(amount)}</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[
                      styles.bar,
                      { width: `${peak ? Math.abs(amount) / peak * 100 : 0}%`,
                        backgroundColor: amount < 0 ? colors.clay : colors.green },
                    ]} />
                  </View>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : <EmptyState icon="pie-chart" title="No category spending yet" detail="Your expenses will appear here by category." />}
    </ChartPanel>
  );
}

const styles = StyleSheet.create({
  controls: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end',
    justifyContent: 'space-between', gap: 12, marginTop: 14, marginBottom: 5,
  },
  total: { flexGrow: 1, gap: 4 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  totalAmount: { color: colors.ink, fontFamily: displayFont, fontSize: 27, letterSpacing: -0.45 },
  picker: { minWidth: 165, maxWidth: '100%' },
  rows: { marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: 1, borderColor: colors.line },
  rowContent: { flex: 1, minWidth: 0, gap: 7 },
  rowHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 3 },
  category: { color: colors.ink, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  amount: { color: colors.ink, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'], marginLeft: 'auto' },
  track: { height: 6, borderRadius: 4, backgroundColor: colors.greenSoft, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 4 },
});

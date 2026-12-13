import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChartPanel } from '../../../ui/SpendingCharts';
import { Button, EmptyState, LoadingState } from '../../../ui/primitives';
import { colors, displayFont, displayMonth, money } from '../../../ui/theme';

function Amount({ label, value, featured }) {
  return (
    <View style={[styles.metric, featured && styles.featured]}>
      <Text style={[styles.label, featured && styles.featuredLabel]}>{label}</Text>
      <Text style={[styles.value, featured && styles.featuredValue]}>{money(value)}</Text>
    </View>
  );
}

function MonthlyRecord({ record, current }) {
  const count = record.income_count + record.expense_count;
  return (
    <View style={styles.month}>
      <View style={styles.monthHeading}>
        <Text style={styles.monthTitle}>{displayMonth(record.month)}{current ? ' so far' : ''}</Text>
        <Text style={styles.meta}>{count ? `${count} ${count === 1 ? 'transaction' : 'transactions'}` : 'No recorded transactions'}</Text>
      </View>
      {count > 0 && (
        <View style={styles.actuals}>
          <Amount label="Income" value={record.income} />
          <Amount label="Expenses" value={record.expenses} />
          <Amount label="Net cash flow" value={record.net} />
        </View>
      )}
    </View>
  );
}

export default function ForecastCard({ data, error, loading, onRefresh }) {
  const [showHistory, setShowHistory] = useState(false);
  if (loading || error || !data) {
    return (
      <ChartPanel title="Cash flow forecast">
        {loading ? <LoadingState label="Calculating your forecast…" /> : (
          <EmptyState icon="alert-circle" title="Could not load the forecast" action="Try again" onAction={onRefresh} />
        )}
      </ChartPanel>
    );
  }

  const shortHistory = data.months_used < data.months_required;
  const count = data.history.reduce((sum, month) => sum + month.income_count + month.expense_count, 0);
  return (
    <ChartPanel
      title={`${displayMonth(data.target_month)} cash flow forecast`}
      detail="Calculated from your recorded income and expenses."
    >
      {shortHistory ? (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>More recorded history needed</Text>
          <Text style={styles.meta}>
            The forecast needs activity in {data.months_required} completed months. You have {data.months_used}.
          </Text>
        </View>
      ) : (
        <View style={styles.projection}>
          <View style={styles.metrics}>
            <Amount label="Estimated net cash flow" value={data.estimated_net} featured />
            <Amount label="Estimated income" value={data.estimated_income} />
            <Amount label="Estimated expenses" value={data.estimated_expenses} />
          </View>
          {data.estimated_net === null && (
            <Text style={styles.meta}>A net estimate needs both income and expense records in the months used.</Text>
          )}
        </View>
      )}

      <View style={styles.method}>
        <Text style={styles.noticeTitle}>How it’s calculated</Text>
        <Text style={styles.meta}>
          Net cash flow is estimated income minus estimated expenses. Each estimate uses the median (middle value) of the recorded monthly totals.
        </Text>
        <Text style={styles.meta}>
          Available history: {data.months_used} of the last {data.history.length} completed months, with {count.toLocaleString('en-US')} recorded {count === 1 ? 'transaction' : 'transactions'}.
        </Text>
        <Text style={styles.meta}>
          Months without transactions are skipped. Within a month used, a missing income or expense total counts as $0. The current month and saving goals are excluded.
        </Text>
        {data.backtest && (
          <Text style={styles.meta}>
            Historical check · Applying the same calculation to earlier months gave an average difference of {money(data.backtest.average_error)} across {data.backtest.months_checked} {data.backtest.months_checked === 1 ? 'month' : 'months'}.
          </Text>
        )}
      </View>

      <MonthlyRecord record={data.current_month} current />
      <View style={styles.historyAction}>
        <Button label={showHistory ? 'Hide monthly records' : 'Show monthly records'}
          variant="secondary" icon={showHistory ? 'chevron-up' : 'chevron-down'}
          onPress={() => setShowHistory((shown) => !shown)} />
      </View>
      {showHistory && [...data.history].reverse().map((month) => (
        <MonthlyRecord key={month.month} record={month} />
      ))}
    </ChartPanel>
  );
}

const styles = StyleSheet.create({
  projection: { marginTop: 16, gap: 9 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexGrow: 1, minWidth: 118, padding: 10, gap: 5, backgroundColor: colors.canvas, borderRadius: 9 },
  featured: { backgroundColor: colors.forest, minWidth: 179 },
  label: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  value: { fontSize: 17, color: colors.ink, fontWeight: '700', fontVariant: ['tabular-nums'] },
  featuredLabel: { color: '#D2E7D4' },
  featuredValue: { color: '#F4F9EA', fontSize: 26, fontFamily: displayFont },
  notice: { backgroundColor: colors.goldSoft, padding: 12, marginTop: 16, borderRadius: 10, gap: 4 },
  noticeTitle: { fontSize: 14, color: colors.ink, fontWeight: '700' },
  meta: { fontSize: 13, lineHeight: 20, color: colors.muted },
  method: { marginTop: 16, gap: 4 },
  month: { gap: 8, paddingTop: 12, marginTop: 12, borderTopWidth: 1, borderColor: colors.line },
  monthHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  monthTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  actuals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  historyAction: { marginTop: 12, alignSelf: 'flex-start' },
});

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SelectField } from './Form';
import { ChartPanel } from './SpendingCharts';
import { EmptyState, LoadingState } from './primitives';
import { ledgerRequest } from './financeData';
import { colors, displayMonth, money } from './theme';

function signedMoney(value) {
  return Number(value) > 0 ? '+' + money(value) : money(value);
}

function recorded(month) {
  return month.income_count + month.expense_count > 0;
}

export default function MonthlyReview({ revision }) {
  const [month, setMonth] = useState('');
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    ledgerRequest('/monthly-review', { params: month ? { month } : undefined })
      .then((data) => { if (active) setReview(data); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [month, revision, attempt]);

  const comparable = review && recorded(review.actual) && recorded(review.previous);
  const differentCategories = review?.categories.filter((item) => Number(item.change) !== 0) ?? [];

  return (
    <ChartPanel title="Monthly review" detail="Compare completed months and see which categories changed.">
      {review && (
        <View style={styles.picker}>
          <SelectField label="Review month" value={month || review.month} onChange={setMonth}
            options={review.available.map((value) => ({ value, label: displayMonth(value) }))} />
        </View>
      )}
      {loading ? <LoadingState label="Loading monthly review…" /> : error ? (
        <EmptyState icon="alert-circle" title="Could not load the monthly review" detail={error}
          action="Try again" onAction={() => setAttempt((value) => value + 1)} />
      ) : review && (
        <View style={styles.section}>
          <Text style={styles.caption}>Compared with {displayMonth(review.previous.month)}</Text>
          <View style={styles.metrics}>
            {[
              ['Income', 'income'], ['Expenses', 'expenses'], ['Net cash flow', 'net'],
            ].map(([label, key]) => {
              const change = Number(review.actual[key]) - Number(review.previous[key]);
              return (
                <View key={key} style={styles.metric}>
                  <Text style={styles.caption}>{label}</Text>
                  <Text style={styles.amount}>{money(review.actual[key])}</Text>
                  <Text style={styles.caption}>{comparable ? `${signedMoney(change)} vs prior month` : 'No month-to-month comparison'}</Text>
                </View>
              );
            })}
          </View>
          {!recorded(review.actual) && <Text style={styles.caption}>No transactions recorded in the selected month.</Text>}
          {differentCategories.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.heading}>Spending changes by category</Text>
              {differentCategories.map((item) => (
                <View key={item.category} style={styles.category}>
                  <Text style={styles.categoryName}>{item.category}</Text>
                  <Text style={styles.caption}>{money(item.previous)} → {money(item.amount)}</Text>
                  <Text style={[styles.change, Number(item.change) > 0 && styles.increase]}>{signedMoney(item.change)}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.replay}>
            <Text style={styles.heading}>Forecast replay</Text>
            {review.forecast !== null && recorded(review.actual) ? (
              <>
                <Text style={styles.caption}>
                  Using only earlier months, the formula estimates {money(review.forecast)} in net cash flow.
                  Recorded net cash flow was {money(review.actual.net)}.
                </Text>
                <Text style={styles.heading}>
                  Difference {signedMoney(Number(review.actual.net) - Number(review.forecast))}
                </Text>
              </>
            ) : <Text style={styles.caption}>More recorded history is needed to compare this month with a forecast.</Text>}
          </View>
        </View>
      )}
    </ChartPanel>
  );
}

const styles = StyleSheet.create({
  picker: { marginTop: 12, width: '100%', maxWidth: 238 },
  section: { marginTop: 12, gap: 8 },
  caption: { fontSize: 13, lineHeight: 19, color: colors.muted },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { minWidth: 130, flexGrow: 1, padding: 11, gap: 4, backgroundColor: colors.canvas, borderRadius: 9 },
  amount: { fontSize: 20, fontWeight: '700', color: colors.ink },
  heading: { fontSize: 14, fontWeight: '700', color: colors.ink },
  category: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10,
    paddingVertical: 7, borderBottomWidth: 1, borderColor: colors.line },
  categoryName: { flexGrow: 1, color: colors.ink, fontSize: 14, fontWeight: '600' },
  change: { minWidth: 72, textAlign: 'right', fontSize: 13, fontWeight: '700', color: colors.green },
  increase: { color: colors.clay },
  replay: { marginTop: 8, padding: 12, backgroundColor: colors.greenSoft, borderRadius: 9, gap: 5 },
});

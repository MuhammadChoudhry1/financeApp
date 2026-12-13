import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Feather } from '@expo/vector-icons';
import AppShell from '../ui/AppShell';
import { Button, EmptyState, IconTile, LoadingState, PageHeading } from '../ui/primitives';
import { CategoryBreakdown, ChartPanel, recentMonths, SpendingTrend } from '../ui/SpendingCharts';
import { API, readExpenseReport, readTransactions } from '../ui/financeData';
import { colors, displayDate, displayFont, expenseIcon, money, surface } from '../ui/theme';

const metrics = [
  { key: 'account_balance', title: 'Account balance', icon: 'layers' },
  { key: 'total_income', title: 'Total income', icon: 'arrow-down-left', tone: 'green' },
  { key: 'total_expenses', title: 'Total expenses', icon: 'arrow-up-right', tone: 'clay' },
  { key: 'total_savings', title: 'Total saved', icon: 'flag', tone: 'gold' },
];

function BalanceCards({ totals, wide, twoColumns }) {
  return (
    <View style={styles.metrics}>
      {metrics.map(({ key, title, icon, tone }, index) => {
        const featured = index === 0;
        return (
          <View key={key} style={[
            styles.metric, wide && styles.metricWide, !wide && twoColumns && styles.metricHalf,
            featured && styles.featured, featured && wide && styles.featuredWide,
          ]}>
            {featured ? (
              <>
                <View pointerEvents="none" style={styles.circleLarge} />
                <View pointerEvents="none" style={styles.circleSmall} />
                <View style={styles.featuredIcon}><Feather name={icon} size={19} color={colors.lime} /></View>
              </>
            ) : <IconTile icon={icon} tone={tone} />}
            <Text style={[styles.metricLabel, featured && styles.featuredLabel]}>{title}</Text>
            <Text style={[styles.metricValue, featured && styles.featuredValue]}>{money(totals[key])}</Text>
          </View>
        );
      })}
    </View>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(false);
      try {
        const token = await AsyncStorage.getItem('token');
        if (!active) return;
        if (!token) {
          router.replace('/login');
          return;
        }
        const { data: totals } = await axios.get(`${API}/account_balance`, { headers: { 'x-access-token': token } });
        const expenses = await readTransactions(token, 'expenses');
        const summary = await readExpenseReport(token, 'summary', {});
        const monthly = await readExpenseReport(token, 'monthly', []);
        if (active) setDashboard({ totals, expenses: expenses.slice(0, 6), summary, months: recentMonths(monthly) });
      } catch (requestError) {
        if (!active) return;
        if ([401, 403].includes(requestError.response?.status)) router.replace('/login');
        else setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [reload, router]));

  const wide = width >= 1100;
  const split = width >= 1060 || (width >= 760 && width < 960);
  const addExpense = () => router.navigate('/expensetracking?add=1');
  const today = new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <AppShell>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.page, width >= 960 && styles.pageDesktop]}>
          <PageHeading title="Overview" description="Your balances, spending and latest activity.">
            {width >= 440 && (
              <View style={styles.date}>
                <Feather name="calendar" size={15} color={colors.muted} />
                <Text style={styles.dateText}>{today}</Text>
              </View>
            )}
            <Button label="Add expense" icon="plus" onPress={addExpense} />
          </PageHeading>

          {loading ? <LoadingState label="Loading your overview…" /> : error ? (
            <View style={styles.recent}>
              <EmptyState icon="alert-circle" title="Could not load your overview" detail="Check your connection and try again."
                action="Try again" onAction={() => setReload((value) => value + 1)} />
            </View>
          ) : dashboard && (
            <>
              <BalanceCards totals={dashboard.totals} wide={wide} twoColumns={width >= 350} />
              <View style={[styles.charts, split && styles.chartsSplit]}>
                <ChartPanel title="Spending trend" detail="Six months ending with your latest expense"
                  style={split && styles.trend}>
                  <SpendingTrend months={dashboard.months} />
                </ChartPanel>
                <ChartPanel title="By category" detail="All recorded expenses" style={split && styles.categories}>
                  <CategoryBreakdown summary={dashboard.summary} />
                </ChartPanel>
              </View>
              <View style={styles.recent}>
                <View style={styles.recentHeader}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>Recent expenses</Text>
                  <Button label="View expenses" variant="plain" icon="arrow-right" onPress={() => router.navigate('/expensetracking')} />
                </View>
                {dashboard.expenses.length ? dashboard.expenses.map((expense) => (
                  <View key={expense.id} style={styles.expenseRow}>
                    <IconTile icon={expenseIcon(expense.category)} />
                    <View style={styles.expenseText}>
                      <Text style={styles.expenseTitle}>{expense.description}</Text>
                      <Text style={styles.expenseMeta}>
                        {[expense.category, displayDate(expense.date)].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <Text style={styles.expenseAmount}>{money(expense.amount)}</Text>
                  </View>
                )) : (
                  <EmptyState icon="credit-card" title="No recent expenses" detail="Your newest expenses will appear here." />
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scroll: { alignItems: 'center' },
  page: { width: '100%', maxWidth: 1420, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 42 },
  pageDesktop: { paddingHorizontal: 34, paddingTop: 30 },
  date: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 44, ...surface, borderRadius: 10 },
  dateText: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { ...surface, flexBasis: '100%', minWidth: 0, padding: 16, minHeight: 128, overflow: 'hidden' },
  metricHalf: { flexBasis: '46%', flexGrow: 1 },
  metricWide: { flexBasis: 0, flexGrow: 1 },
  featured: { backgroundColor: colors.forest, borderColor: colors.forest },
  featuredWide: { flexGrow: 1.25 },
  featuredIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#355443' },
  circleLarge: { position: 'absolute', width: 206, height: 206, borderRadius: 103, borderWidth: 1, borderColor: '#50725B', right: -101, top: -86 },
  circleSmall: { position: 'absolute', width: 155, height: 155, borderRadius: 78, borderWidth: 1, borderColor: '#50725B', right: -75, top: -61 },
  metricLabel: { color: colors.muted, fontSize: 13, fontWeight: '600', marginTop: 11 },
  metricValue: { color: colors.ink, fontFamily: displayFont, fontSize: 28, lineHeight: 34, letterSpacing: -0.9, marginTop: 2 },
  featuredLabel: { color: '#D2E7D4' },
  featuredValue: { color: '#F4F9EA' },
  charts: { gap: 14, marginTop: 16 },
  chartsSplit: { flexDirection: 'row' },
  trend: { flex: 1.8 },
  categories: { flex: 1 },
  recent: { ...surface, marginTop: 16, paddingHorizontal: 16, paddingTop: 9, paddingBottom: 5 },
  recentHeader: { gap: 3, flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  expenseRow: { flexDirection: 'row', alignItems: 'center', minHeight: 65, gap: 11, borderTopWidth: 1, borderColor: colors.line, paddingVertical: 9 },
  expenseText: { flex: 1, minWidth: 0, gap: 3 },
  expenseTitle: { fontSize: 14, color: colors.ink, fontWeight: '700' },
  expenseMeta: { fontSize: 12, color: colors.muted },
  expenseAmount: { color: colors.ink, fontSize: 14, fontWeight: '700' },
});

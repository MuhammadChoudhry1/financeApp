import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppShell from '../ui/AppShell';
import CategorySpending from '../ui/CategorySpending';
import ForecastCard from './components/Charts/ForecastCard';
import MonthlyReview from '../ui/MonthlyReview';
import { Button, EmptyState, LoadingState, PageHeading } from '../ui/primitives';
import { ChartPanel, recentMonths, SpendingTrend } from '../ui/SpendingCharts';
import { API, readExpenseReport } from '../ui/financeData';

export default function Graphs() {
  const { width } = useWindowDimensions();
  const [report, setReport] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [reportError, setReportError] = useState(false);
  const [forecastError, setForecastError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const refresh = () => setReload((previous) => previous + 1);

  useFocusEffect(useCallback(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setForecastLoading(true);
      setReportError(false);
      setForecastError(false);
      const token = await AsyncStorage.getItem('token').catch(() => null);

      try {
        if (!token) throw new Error('No session');
        const summary = await readExpenseReport(token, 'summary', {});
        const monthly = await readExpenseReport(token, 'monthly', []);
        const byCategory = await readExpenseReport(token, 'monthly-category', []);
        if (active) setReport({ summary, months: recentMonths(monthly), byCategory });
      } catch {
        if (active) setReportError(true);
      } finally {
        if (active) setLoading(false);
      }

      try {
        if (!token) throw new Error('No session');
        if (!active) return;
        const { data } = await axios.get(`${API}/cash-flow-forecast`, { headers: { 'x-access-token': token } });
        if (active) setForecast(data);
      } catch {
        if (active) setForecastError(true);
      } finally {
        if (active) setForecastLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [reload]));

  const split = width >= 1060 || (width >= 760 && width < 960);
  return (
    <AppShell>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.page, width >= 960 && styles.desktop]}>
          <PageHeading title="Analytics" description="Explore your spending patterns and next month’s forecast.">
            <Button label="Refresh" icon="refresh-cw" variant="secondary" onPress={refresh} disabled={loading || forecastLoading} />
          </PageHeading>
          <View style={styles.panels}>
            {loading ? <LoadingState label="Loading spending reports…" /> : reportError ? (
              <ChartPanel title="Spending reports">
                <EmptyState icon="alert-circle" title="Could not load spending reports" action="Try again" onAction={refresh} />
              </ChartPanel>
            ) : report && (
              <View style={[styles.panels, split && styles.split]}>
                <ChartPanel title="Monthly spending" detail="Six months ending with your latest expense" style={split && styles.chart}>
                  <SpendingTrend months={report.months} />
                </ChartPanel>
                <CategorySpending summary={report.summary} records={report.byCategory} style={split && styles.chart} />
              </View>
            )}
            <ForecastCard data={forecast} error={forecastError} loading={forecastLoading} onRefresh={refresh} />
            {!loading && !forecastLoading && <MonthlyReview revision={reload} />}
          </View>
        </View>
      </ScrollView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  scroll: { alignItems: 'center' },
  page: { width: '100%', maxWidth: 1420, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 42 },
  desktop: { paddingHorizontal: 34, paddingTop: 30 },
  panels: { gap: 14 },
  split: { flexDirection: 'row' },
  chart: { flex: 1 },
});

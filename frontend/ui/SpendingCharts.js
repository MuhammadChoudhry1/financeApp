import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { EmptyState } from './primitives';
import { colors, money, surface } from './theme';

const palette = ['#2F7253', '#83A66B', '#D6A965', '#B97159', '#658C90', '#8191B6', '#AAA272'];
const compactMoney = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1,
});

export function ChartPanel({ title, detail, children, style }) {
  return (
    <View style={[styles.panel, style]}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
      {children}
    </View>
  );
}

export function recentMonths(items) {
  const totals = Object.fromEntries(items.map(({ month, amount }) => [month, Number(amount)]));
  const latest = Object.keys(totals).sort().pop();
  if (!latest) return [];
  const [year, month] = latest.split('-').map(Number);
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(year, month - 6 + index, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return {
      month: key,
      label: date.toLocaleDateString('en-US', { month: 'short' }),
      amount: totals[key] || 0,
    };
  });
}

export function SpendingTrend({ months }) {
  if (!months.length) {
    return <EmptyState icon="bar-chart-2" title="No spending trends yet" detail="Your expenses will appear here by month." />;
  }

  const values = months.map(({ amount }) => amount);
  const peak = Math.max(0, ...values);
  const floor = Math.min(0, ...values);
  const span = Math.max(1, peak - floor);
  const magnitude = 10 ** Math.floor(Math.log10(span / 4));
  const step = Math.ceil(span / 4 / magnitude) * magnitude;
  const high = !peak && !floor ? step : Math.ceil(peak / step) * step;
  const low = Math.floor(floor / step) * step;
  const scale = high - low || step;
  const ticks = Array.from({ length: Math.round(scale / step) + 1 }, (_, i) => high - i * step);
  const chartHeight = 150;

  return (
    <View accessibilityRole="image" accessibilityLabel={months.map(({ label, amount }) => `${label} ${money(amount)}`).join(', ')} style={styles.trend}>
      <View style={styles.plot}>
        {ticks.map((tick, index) => (
          <View key={tick} style={[styles.gridLine, { top: Math.min(chartHeight, index / (ticks.length - 1) * chartHeight) }]}>
            <Text style={styles.tick}>{compactMoney.format(tick)}</Text>
            <View style={styles.guide} />
          </View>
        ))}
        <View style={styles.columns}>
          {months.map(({ month, label, amount }, index) => {
            const bottom = (Math.min(amount, 0) - low) / scale * chartHeight;
            const height = Math.abs(amount) / scale * chartHeight;

            return (
              <View key={month} style={styles.column}>
                <View style={styles.columnTrack}>
                  <View style={[
                    styles.bar, { bottom, height, backgroundColor: index === months.length - 1 ? colors.green : '#91B79B' },
                  ]} />
                </View>
                <Text style={styles.monthLabel}>{label}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export function CategoryBreakdown({ summary }) {
  const categories = Object.entries(summary)
    .map(([name, amount]) => ({ name, amount: Number(amount) }))
    .filter(({ amount }) => Number.isFinite(amount) && amount !== 0)
    .sort((a, b) => b.amount - a.amount);
  const positives = categories.filter(({ amount }) => amount > 0);
  const positiveTotal = positives.reduce((sum, item) => sum + item.amount, 0);
  const total = categories.reduce((sum, item) => sum + item.amount, 0);
  const radius = 51;
  const perimeter = 2 * Math.PI * radius;
  let offset = 0;

  if (!categories.length) {
    return <EmptyState icon="pie-chart" title="No categories yet" detail="Add an expense to see where you spend." />;
  }

  return (
    <View style={styles.breakdown}>
      {positiveTotal > 0 && (
        <View style={styles.ring}>
          <Svg width={126} height={126} viewBox="0 0 126 126" rotation={-90} origin="63, 63">
            <Circle cx={63} cy={63} r={radius} fill="none" stroke={colors.greenSoft} strokeWidth={13} />
            {positives.map(({ name, amount }, index) => {
              const arc = amount / positiveTotal * perimeter;
              const dashOffset = -offset;
              offset += arc;
              return (
                <Circle
                  key={name} cx={63} cy={63} r={radius} fill="none"
                  stroke={palette[index % palette.length]} strokeWidth={13}
                  strokeDasharray={positives.length === 1 ? undefined : [arc, perimeter - arc]}
                  strokeDashoffset={dashOffset}
                />
              );
            })}
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={styles.ringAmount}>{compactMoney.format(total)}</Text>
            <Text style={styles.ringLabel}>Total</Text>
          </View>
        </View>
      )}
      <View style={styles.legend}>
        {categories.map(({ name, amount }, index) => (
          <View key={name} style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: amount > 0 ? palette[index % palette.length] : colors.line }]} />
            <Text style={styles.legendLabel}>{name}</Text>
            <Text style={styles.legendAmount}>{money(amount)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { ...surface, padding: 21, minWidth: 0 },
  title: { color: colors.ink, fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  detail: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  trend: { marginTop: 26, paddingBottom: 1 },
  plot: { height: 179 },
  gridLine: { position: 'absolute', left: 0, right: 0 },
  tick: { position: 'absolute', top: -7, width: 46, fontSize: 11, color: colors.muted },
  guide: { marginLeft: 46, borderTopWidth: 1, borderColor: colors.line },
  columns: { flexDirection: 'row', marginLeft: 46, height: 179 },
  column: { flex: 1, minWidth: 0, alignItems: 'center' },
  columnTrack: { width: '100%', height: 150, alignItems: 'center' },
  bar: { position: 'absolute', width: '64%', maxWidth: 47, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  monthLabel: { marginTop: 9, fontSize: 11, color: colors.muted },
  breakdown: { alignItems: 'center', gap: 13, marginTop: 14 },
  ring: { width: 126, height: 126, justifyContent: 'center', alignItems: 'center' },
  ringCenter: { position: 'absolute', alignItems: 'center', paddingHorizontal: 8 },
  ringAmount: { color: colors.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.7 },
  ringLabel: { marginTop: 2, color: colors.muted, fontSize: 11 },
  legend: { alignSelf: 'stretch', gap: 3 },
  legendRow: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 23 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { flex: 1, color: colors.muted, fontSize: 13 },
  legendAmount: { color: colors.ink, fontSize: 13, fontWeight: '600' },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RecordActions } from '../../../ui/Records';
import { IconTile } from '../../../ui/primitives';
import { colors, expenseIcon, money, surface } from '../../../ui/theme';

export default function BudgetItem({ item, onDelete, onEdit }) {
  const used = Number(item.used_amount);
  const limit = Number(item.monthly_limit);
  const available = limit - used;
  const percent = Number.isFinite(used) && limit > 0 ? Math.max(0, Math.round(used / limit * 100)) : 0;
  const over = Boolean(item.exceeded) || available < 0;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <IconTile icon={expenseIcon(item.category)} tone={over ? 'clay' : 'green'} />
        <View style={styles.text}>
          <Text style={styles.title}>{item.category}</Text>
          <Text style={styles.detail}>{money(item.used_amount)} used of {money(item.monthly_limit)}</Text>
        </View>
        <RecordActions title={item.category} onDelete={onDelete} onEdit={onEdit} />
      </View>
      <View accessibilityRole="progressbar" accessibilityValue={{ text: `${percent}% used` }} style={styles.track}>
        <View style={[styles.progress, { width: `${Math.min(percent, 100)}%`, backgroundColor: over ? colors.clay : colors.green }]} />
      </View>
      <View style={styles.footer}>
        <Text style={[styles.detail, over && styles.over]}>
          {over ? `Over budget by ${money(Math.abs(available))}` : `${money(available)} left this month`}
        </Text>
        <Text style={styles.detail}>{percent}% used</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...surface, borderRadius: 13, padding: 14, gap: 11 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  text: { flex: 1, minWidth: 0, gap: 4 },
  title: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.greenSoft, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: 4 },
  footer: { flexDirection: 'row', gap: 6, justifyContent: 'space-between', flexWrap: 'wrap' },
  over: { color: colors.clay, fontWeight: '700' },
});

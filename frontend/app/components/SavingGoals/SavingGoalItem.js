import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RecordRow } from '../../../ui/Records';
import { Button } from '../../../ui/primitives';
import { colors, displayDate, money } from '../../../ui/theme';

const labels = { save: 'Save', ongoing: 'Ongoing', completed: 'Completed' };

export default function SavingGoalItem({ item, onDelete, onEdit, onContribute }) {
  const saved = Number(item.contributed ?? 0);
  const target = Number(item.amount);
  const progress = target > 0 ? Math.min(100, Math.round(saved / target * 100)) : 0;

  return (
    <RecordRow title={item.description} detail={[item.category, displayDate(item.date)].filter(Boolean).join(' · ')}
      icon="flag" tone="gold" amount={item.amount} status={labels[item.status] ?? item.status}
      onDelete={onDelete} onEdit={onEdit}
      deleteDetail={saved > 0 ? `Deleting ${item.description} also removes its contributions.` : undefined}
      footer={(
        <View style={styles.footer}>
          <View style={styles.progressCopy}>
            <Text style={styles.amount}>{money(saved)} saved of {money(target)}</Text>
            <Text style={styles.meta}>{money(Math.max(0, target - saved))} remaining</Text>
          </View>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progress }} style={styles.track}>
            <View style={[styles.fill, { width: `${progress}%` }]} />
          </View>
          <View style={styles.action}>
            <Button label="Manage contributions" icon="plus" variant="secondary" onPress={onContribute} />
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: 13, paddingBottom: 12, gap: 8 },
  progressCopy: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 5 },
  amount: { fontWeight: '700', fontSize: 13, color: colors.ink },
  meta: { fontSize: 13, color: colors.muted },
  track: { height: 7, borderRadius: 4, backgroundColor: colors.greenSoft, overflow: 'hidden' },
  fill: { height: 7, backgroundColor: colors.green },
  action: { alignSelf: 'flex-start' },
});

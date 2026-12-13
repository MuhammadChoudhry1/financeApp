import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Field, FormDialog } from './Form';
import { Button, LoadingState } from './primitives';
import { ledgerRequest } from './financeData';
import { colors, displayDate, money } from './theme';

export default function ContributionDialog({ goal, onClose, onChange }) {
  const [rows, setRows] = useState(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const path = `/saving_goals/${goal.id}/contributions`;
  let total = 0;
  const history = [...(rows ?? [])].reverse().map((row) => {
    total += Math.round(Number(row.amount) * 100);
    return { ...row, savedSoFar: total / 100 };
  }).reverse();

  const load = useCallback(async () => {
    try {
      setRows(await ledgerRequest(path));
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [path]);

  useEffect(() => { load(); }, [load]);

  async function add() {
    setError('');
    try {
      await ledgerRequest(path, { method: 'POST', data: { amount: amount.trim() } });
      setAmount('');
      await load();
      await onChange();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function confirmDelete(id) {
    Alert.alert('Remove this contribution?', 'The amount will be removed from this goal’s progress.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        setDeleting(id);
        setError('');
        try {
          await ledgerRequest(`${path}/${id}`, { method: 'DELETE' });
          await load();
          await onChange();
        } catch (requestError) {
          setError(requestError.message);
        } finally {
          setDeleting(null);
        }
      } },
    ]);
  }

  return (
    <FormDialog title="Saving contributions" onClose={onClose} onSubmit={add}
      submitLabel="Add contribution" submitDisabled={!amount.trim() || Boolean(deleting)}>
      <Text style={styles.goal}>{goal.description}</Text>
      <Field label="Contribution amount ($)" placeholder="0.00" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
      {!rows && !error && <LoadingState label="Loading contributions…" />}
      {rows?.length === 0 && <Text style={styles.meta}>No contributions recorded yet.</Text>}
      {history.map((row) => (
        <View style={styles.entry} key={row.id}>
          <View>
            <Text style={styles.amount}>{money(row.amount)}</Text>
            <Text style={styles.meta}>{displayDate(row.date)} · {money(row.savedSoFar)} saved so far</Text>
          </View>
          <Button label={`Remove contribution of ${money(row.amount)}`} icon="trash-2" iconOnly variant="danger"
            disabled={Boolean(deleting)} onPress={() => confirmDelete(row.id)} />
        </View>
      ))}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  goal: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 13 },
  amount: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  error: { color: colors.clay, fontSize: 14 },
  entry: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    paddingTop: 8, borderTopWidth: 1, borderColor: colors.line },
});

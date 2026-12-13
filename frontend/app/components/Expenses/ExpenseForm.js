import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Field, FormDialog, SelectField } from '../../../ui/Form';
import { ledgerRequest } from '../../../ui/financeData';
import { Button } from '../../../ui/primitives';
import { colors } from '../../../ui/theme';

export default function ExpenseForm({ title, values, onChange, onSubmit, onCancel, categories }) {
  const [result, setResult] = useState(null);
  const description = values.description.trim();
  const needsCategory = !values.category;

  useEffect(() => {
    if (!needsCategory || description.length < 3) return;

    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const suggestion = await ledgerRequest('/expenses/category-suggestion', {
          method: 'POST', data: { description }, signal: controller.signal,
        });
        if (active) setResult({ ...suggestion, description });
      } catch {
        if (active) setResult(null);
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [description, needsCategory]);

  const suggestion = needsCategory && result?.description === description ? result : null;
  const label = categories.includes(suggestion?.category) ? suggestion.category : null;

  return (
    <FormDialog title={title} onSubmit={onSubmit} onClose={onCancel}>
      <Field label="Description" placeholder="e.g. Weekly groceries" value={values.description}
        onChangeText={(description) => onChange({ ...values, description })} maxLength={255} />
      <Field label="Amount ($)" placeholder="0.00" value={String(values.amount ?? '')}
        onChangeText={(amount) => onChange({ ...values, amount })} keyboardType="decimal-pad" />
      <SelectField label="Category" value={values.category}
        onChange={(category) => onChange({ ...values, category })} placeholder="Select a category"
        options={categories.map((category) => ({ label: category, value: category }))} />
      {label ? (
        <View accessibilityLiveRegion="polite" style={styles.suggestion}>
          <Text style={styles.title}>Suggested category</Text>
          <Button label={`Use ${label}`} icon="check" variant="secondary"
            onPress={() => onChange({ ...values, category: label })} />
        </View>
      ) : suggestion?.reason === 'insufficient_history' ? (
        <Text accessibilityLiveRegion="polite" style={styles.detail}>
          Category suggestions start after {suggestion.minimum_examples} saved expenses.
        </Text>
      ) : null}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  suggestion: {
    backgroundColor: colors.greenSoft, padding: 10, borderRadius: 9, gap: 8,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
  },
  title: { fontSize: 13, fontWeight: '700', color: colors.ink },
  detail: { fontSize: 12, lineHeight: 17, color: colors.muted },
});

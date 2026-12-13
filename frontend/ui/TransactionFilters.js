import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Field, SelectField } from './Form';
import { Button } from './primitives';
import { colors, surface } from './theme';

export const emptyFilters = { search: '', category: '', from: '', to: '', min: '', max: '' };

function validDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function filterError({ from, to, min, max }) {
  if (!validDate(from) || !validDate(to)) return 'Use YYYY-MM-DD for the dates.';
  if (from && to && from > to) return 'The end date must be on or after the start date.';
  if ((min && !/^-?\d+\.?\d{0,2}$/.test(min)) || (max && !/^-?\d+\.?\d{0,2}$/.test(max))) {
    return 'Enter amounts with up to two decimal places.';
  }
  if (min && max && Number(min) > Number(max)) return 'The maximum amount must be at least the minimum.';
  return '';
}

export function matchesTransaction(record, filters) {
  const day = String(record.date ?? '').slice(0, 10);
  const search = filters.search.trim().toLowerCase();
  const label = `${record.description ?? record.name ?? ''} ${record.category ?? ''}`.toLowerCase();
  return label.includes(search)
    && (!filters.category || record.category === filters.category)
    && (!filters.from || day >= filters.from)
    && (!filters.to || day <= filters.to)
    && (!filters.min || Number(record.amount) >= Number(filters.min))
    && (!filters.max || Number(record.amount) <= Number(filters.max));
}

export default function TransactionFilters({ values, onChange, categories, error, count, total }) {
  const [expanded, setExpanded] = useState(false);
  const update = (key) => (value) => onChange({ ...values, [key]: value });
  const hasFilters = Object.values(values).some(Boolean);
  return (
    <View style={styles.panel}>
      <View style={styles.top}>
        <View style={styles.search}>
          <Field label="Search transactions" placeholder="Search by name or description" value={values.search} onChangeText={update('search')} />
        </View>
        <Button label={expanded ? 'Hide filters' : 'Filters'} icon="filter" variant="secondary"
          onPress={() => setExpanded(!expanded)} />
      </View>
      {expanded && (
        <View style={styles.grid}>
          {categories && (
            <View style={styles.cell}>
              <SelectField label="Category filter" value={values.category} onChange={update('category')}
                options={[{ label: 'All categories', value: '' }, ...categories.map((category) => ({ label: category, value: category }))]} />
            </View>
          )}
          {[
            ['From date', 'from', 'YYYY-MM-DD'], ['To date', 'to', 'YYYY-MM-DD'],
            ['Minimum amount', 'min', '0.00'], ['Maximum amount', 'max', '0.00'],
          ].map(([label, key, placeholder]) => (
            <View style={styles.cell} key={key}>
              <Field label={label} placeholder={placeholder} value={values[key]}
                keyboardType={key === 'min' || key === 'max' ? 'decimal-pad' : 'default'} onChangeText={update(key)} />
            </View>
          ))}
        </View>
      )}
      <View style={styles.summary}>
        <Text accessibilityLiveRegion="polite" style={[styles.meta, error && styles.error]}>{error || `${count} of ${total} transactions`}</Text>
        {hasFilters && <Button label="Clear search and filters" variant="plain" onPress={() => onChange(emptyFilters)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { ...surface, padding: 12, marginBottom: 10, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  search: { flex: 1, minWidth: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { flexGrow: 1, flexBasis: 125 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  meta: { color: colors.muted, fontSize: 13 },
  error: { color: colors.clay },
});

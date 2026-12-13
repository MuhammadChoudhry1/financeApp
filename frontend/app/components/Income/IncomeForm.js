import React from 'react';
import { Field, FormDialog } from '../../../ui/Form';

export default function IncomeForm({ title, values, onChange, onSubmit, onCancel }) {
  return (
    <FormDialog title={title} onSubmit={onSubmit} onClose={onCancel}>
      <Field label="Name" placeholder="e.g. Salary" value={values.name}
        onChangeText={(name) => onChange({ ...values, name })} />
      <Field label="Amount ($)" placeholder="0.00" value={String(values.amount ?? '')}
        onChangeText={(amount) => onChange({ ...values, amount })} keyboardType="decimal-pad" />
    </FormDialog>
  );
}

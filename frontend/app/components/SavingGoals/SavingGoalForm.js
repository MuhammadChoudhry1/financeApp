import React from 'react';
import { Field, FormDialog, SelectField } from '../../../ui/Form';

const statuses = [
  { label: 'Save', value: 'save' },
  { label: 'Ongoing', value: 'ongoing' },
  { label: 'Completed', value: 'completed' },
];

export default function SavingGoalForm({ title, values, onChange, onSubmit, onCancel }) {
  return (
    <FormDialog title={title} onSubmit={onSubmit} onClose={onCancel}>
      <Field label="Description" placeholder="e.g. Emergency fund" value={values.description}
        onChangeText={(description) => onChange({ ...values, description })} />
      <Field label="Amount ($)" placeholder="0.00" value={String(values.amount ?? '')}
        onChangeText={(amount) => onChange({ ...values, amount })} keyboardType="decimal-pad" />
      <Field label="Category" placeholder="e.g. Personal" value={values.category}
        onChangeText={(category) => onChange({ ...values, category })} />
      <SelectField label="Status" value={values.status}
        onChange={(status) => onChange({ ...values, status })} options={statuses} />
    </FormDialog>
  );
}

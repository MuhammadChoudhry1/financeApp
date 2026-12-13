import React from 'react';
import { Field, FormDialog, SelectField } from '../../../ui/Form';

export default function BudgetForm({ title, values, categories, onChange, onSubmit, onCancel }) {
  return (
    <FormDialog title={title} onSubmit={onSubmit} onClose={onCancel}>
      <SelectField label="Category" value={values.category}
        onChange={(category) => onChange({ ...values, category })} placeholder="Select a category"
        options={categories.map((category) => ({ label: category, value: category }))} />
      <Field label="Monthly limit ($)" placeholder="0.00" value={String(values.monthly_limit ?? '')}
        onChangeText={(monthly_limit) => onChange({ ...values, monthly_limit })} keyboardType="decimal-pad" />
    </FormDialog>
  );
}

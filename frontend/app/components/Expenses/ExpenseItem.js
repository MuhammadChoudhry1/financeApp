import React from 'react';
import { RecordRow } from '../../../ui/Records';
import { displayDate, expenseIcon } from '../../../ui/theme';

export default function ExpenseItem({ item, onDelete, onEdit }) {
  return (
    <RecordRow title={item.description} detail={[item.category, displayDate(item.date)].filter(Boolean).join(' · ')}
      icon={expenseIcon(item.category)} amount={item.amount} onDelete={onDelete} onEdit={onEdit} />
  );
}

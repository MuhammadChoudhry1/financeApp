import React from 'react';
import { RecordRow } from '../../../ui/Records';
import { displayDate } from '../../../ui/theme';

export default function IncomeItem({ item, onDelete, onEdit }) {
  return (
    <RecordRow title={item.name} detail={displayDate(item.date)}
      icon="trending-up" amount={item.amount} onDelete={onDelete} onEdit={onEdit} />
  );
}

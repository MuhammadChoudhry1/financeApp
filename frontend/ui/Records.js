import React, { useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import AppShell from './AppShell';
import { Button, EmptyState, IconTile, LoadingState, PageHeading } from './primitives';
import { colors, money, surface } from './theme';
import TransactionFilters, { emptyFilters, filterError, matchesTransaction } from './TransactionFilters';

export function RecordsPage({ title, description, action, onAdd, records, renderItem, empty, loading, failed, onRetry, filterBy, children }) {
  const { width } = useWindowDimensions();
  const [filters, setFilters] = useState(emptyFilters);
  const error = filterBy ? filterError(filters) : '';
  const visible = !filterBy ? records : error ? [] : records.filter((record) => matchesTransaction(record, filters));
  const categories = filterBy === 'category' ? [...new Set(records.map((row) => row.category).filter(Boolean))].sort() : null;
  return (
    <AppShell>
      <View style={[styles.page, width >= 960 && styles.pageDesktop]}>
        <PageHeading title={title} description={description}>
          <Button label={action} icon="plus" onPress={onAdd} />
        </PageHeading>
        {loading ? <LoadingState label={`Loading ${title.toLowerCase()}…`} /> : failed ? (
          <View style={styles.panel}>
            <EmptyState icon="alert-circle" title={`Could not load ${title.toLowerCase()}`} action="Try again" onAction={onRetry} />
          </View>
        ) : (
          <FlatList
            data={visible}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderItem}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            ItemSeparatorComponent={RowSeparator}
            ListHeaderComponent={filterBy && (records.length > 0 || Object.values(filters).some(Boolean)) ? (
              <TransactionFilters values={filters} onChange={setFilters} categories={categories}
                error={error} count={visible.length} total={records.length} />
            ) : null}
            ListEmptyComponent={(
              <View style={styles.panel}>
                {error || records.length ? <EmptyState icon="search" title="No matching transactions" />
                  : <EmptyState {...empty} action={action} onAction={onAdd} />}
              </View>
            )}
          />
        )}
      </View>
      {children}
    </AppShell>
  );
}

function RowSeparator() {
  return <View style={styles.separator} />;
}

export function RecordActions({ title, onEdit, onDelete, deleteDetail }) {
  const confirmDelete = () => Alert.alert('Delete entry?', deleteDetail || title, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onDelete },
  ]);

  return (
    <View style={styles.actions}>
      <Button label={`Edit ${title}`} icon="edit-2" iconOnly variant="secondary" onPress={onEdit} />
      <Button label={`Delete ${title}`} icon="trash-2" iconOnly variant="danger" onPress={confirmDelete} />
    </View>
  );
}

export function RecordRow({ title, detail, icon, tone, amount, status, onEdit, onDelete, footer, deleteDetail }) {
  return (
    <View style={styles.card}>
      <View style={styles.record}>
        <View style={styles.recordMain}>
          <IconTile icon={icon} tone={tone} />
          <View style={styles.recordText}>
            <Text style={styles.recordTitle}>{title}</Text>
            {detail && <Text style={styles.recordDetail}>{detail}</Text>}
          </View>
        </View>
        <View style={styles.recordRight}>
          {status && <Text style={styles.status}>{status}</Text>}
          <Text style={styles.amount}>{money(amount)}</Text>
          <RecordActions title={title} onEdit={onEdit} onDelete={onDelete} deleteDetail={deleteDetail} />
        </View>
      </View>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 1420, flex: 1, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 24 },
  pageDesktop: { paddingHorizontal: 34, paddingTop: 30 },
  list: { flex: 1 },
  listContent: { paddingBottom: 30 },
  panel: { ...surface },
  separator: { height: 8 },
  card: { ...surface, borderRadius: 13 },
  record: {
    minHeight: 72, paddingHorizontal: 13, paddingVertical: 9,
    justifyContent: 'space-between', alignItems: 'center', gap: 8, flexDirection: 'row', flexWrap: 'wrap',
  },
  recordMain: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 165, gap: 10 },
  recordText: { flex: 1, minWidth: 0, gap: 4 },
  recordTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  recordDetail: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  recordRight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 9, marginLeft: 'auto' },
  amount: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  status: {
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
    color: colors.green, backgroundColor: colors.greenSoft, fontSize: 12, fontWeight: '700',
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});

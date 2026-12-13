import React, { useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Button } from './primitives';
import { colors, displayFont, surface } from './theme';

export function Field({ label, style, ...props }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, focused && styles.focused, style]}
        {...props}
      />
    </View>
  );
}

export function SelectField({ label, value, onChange, options, placeholder }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.select}>
        <Picker accessibilityLabel={label} selectedValue={value} onValueChange={onChange} style={styles.picker}
          mode="dropdown">
          {placeholder && <Picker.Item label={placeholder} value="" />}
          {options.map(({ label, value }) => <Picker.Item key={value} label={label} value={value} />)}
        </Picker>
      </View>
    </View>
  );
}

export function FormDialog({ title, children, onClose, onSubmit, submitLabel = 'Save', submitDisabled = false }) {
  const [saving, setSaving] = useState(false);
  const close = () => { if (!saving) onClose(); };

  async function submit() {
    if (saving) return;
    setSaving(true);
    try {
      await onSubmit();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.overlayContent}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <View style={styles.dialogHeader}>
              <Text accessibilityRole="header" style={styles.dialogTitle}>{title}</Text>
              <Button label="Close" icon="x" variant="plain" iconOnly onPress={close} disabled={saving} />
            </View>
            {children}
            <View style={styles.dialogActions}>
              <Button label="Cancel" variant="secondary" onPress={close} disabled={saving} />
              <Button label={saving ? 'Saving…' : submitLabel} onPress={submit} disabled={saving || submitDisabled} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink },
  input: {
    backgroundColor: '#FAFBF7', borderColor: '#CAD3C7', borderWidth: 1, borderRadius: 9,
    minHeight: 46, paddingVertical: 10, paddingHorizontal: 12, color: colors.ink, fontSize: 15,
  },
  focused: { borderColor: colors.green },
  select: { backgroundColor: '#FAFBF7', borderColor: '#CAD3C7', borderWidth: 1, borderRadius: 9 },
  picker: {
    minHeight: 46, width: '100%', color: colors.ink,
    ...Platform.select({ web: { borderWidth: 0, backgroundColor: 'transparent', fontSize: 15, paddingHorizontal: 10 } }),
  },
  overlay: { flex: 1, backgroundColor: 'rgba(13, 31, 23, 0.60)' },
  overlayContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  dialog: { ...surface, width: '100%', maxWidth: 470, padding: 21, gap: 14 },
  dialogHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dialogTitle: { fontFamily: displayFont, fontSize: 29, color: colors.ink, letterSpacing: -0.7 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 },
});

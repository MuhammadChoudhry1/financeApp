import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, displayFont } from './theme';

const buttonColors = {
  primary: { backgroundColor: colors.forest, borderColor: colors.forest, color: '#FFF' },
  secondary: { backgroundColor: colors.surface, borderColor: colors.line, color: colors.ink },
  plain: { backgroundColor: 'transparent', borderColor: 'transparent', color: colors.green },
  danger: { backgroundColor: colors.claySoft, borderColor: colors.claySoft, color: colors.clay },
};

export function Button({ label, icon, onPress, variant = 'primary', iconOnly = false, disabled, style }) {
  const [focused, setFocused] = useState(false);
  const { backgroundColor, borderColor, color } = buttonColors[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ hovered, pressed }) => [
        styles.button,
        { backgroundColor, borderColor },
        style,
        iconOnly && styles.iconButton,
        (hovered || pressed) && styles.hovered,
        focused && styles.focused,
        disabled && styles.disabled,
      ]}
    >
      {icon && <Feather name={icon} size={16} color={color} />}
      {!iconOnly && <Text style={[styles.buttonText, { color }]}>{label}</Text>}
    </Pressable>
  );
}

export function IconTile({ icon, tone = 'green' }) {
  const tint = {
    green: [colors.greenSoft, colors.green],
    clay: [colors.claySoft, colors.clay],
    gold: [colors.goldSoft, colors.gold],
  }[tone];

  return (
    <View style={[styles.iconTile, { backgroundColor: tint[0] }]}>
      <Feather name={icon} size={18} color={tint[1]} />
    </View>
  );
}

export function PageHeading({ title, description, children }) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text accessibilityRole="header" style={styles.pageTitle}>{title}</Text>
        {description && <Text style={styles.description}>{description}</Text>}
      </View>
      {children && <View style={styles.headingActions}>{children}</View>}
    </View>
  );
}

export function EmptyState({ icon = 'inbox', title, detail, action, onAction }) {
  return (
    <View style={styles.empty}>
      <IconTile icon={icon} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {detail && <Text style={styles.emptyDetail}>{detail}</Text>}
      {action && <Button label={action} variant="secondary" onPress={onAction} />}
    </View>
  );
}

export function LoadingState({ label = 'Loading…' }) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.loading}>
      <ActivityIndicator color={colors.green} />
      <Text style={styles.emptyDetail}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  iconButton: { width: 44, paddingHorizontal: 0 },
  buttonText: { fontSize: 13, fontWeight: '700' },
  focused: { borderColor: '#758A5D', borderWidth: 2 },
  hovered: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  iconTile: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  heading: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
    alignItems: 'center', columnGap: 20, rowGap: 14, marginBottom: 26,
  },
  headingCopy: { flexGrow: 1, flexShrink: 1 },
  pageTitle: {
    fontFamily: displayFont, fontSize: 43, lineHeight: 52,
    letterSpacing: -1.6, color: colors.ink,
  },
  description: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 5 },
  headingActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  empty: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 16, gap: 10 },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  emptyDetail: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  loading: { alignItems: 'center', justifyContent: 'center', columnGap: 12, flexDirection: 'row', padding: 30 },
});

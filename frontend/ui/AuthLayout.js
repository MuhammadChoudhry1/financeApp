import React from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Brand } from './AppShell';
import { Button } from './primitives';
import { colors, displayFont } from './theme';

export default function AuthLayout({ title, description, children, back, backLabel = 'Back' }) {
  const { width } = useWindowDimensions();
  const desktop = width >= 850;
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={[styles.layout, desktop && styles.desktop]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.brandPanel, desktop && styles.brandPanelDesktop]}>
          <Brand />
          {desktop && (
            <>
              <View pointerEvents="none" style={styles.art}>
                <View style={styles.largeRing} />
                <View style={styles.middleRing} />
                <View style={styles.innerRing} />
              </View>
              <View style={styles.brandCopy}>
                <Text style={styles.brandTitle}>Your personal finances</Text>
                <Text style={styles.brandDescription}>Track your income, set monthly budgets and manage your saving goals.</Text>
              </View>
            </>
          )}
        </View>
        <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
          <View style={styles.form}>
            {back && <Button label={backLabel} icon="arrow-left" variant="plain" style={styles.back} onPress={() => router.navigate(back)} />}
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {description && <Text style={styles.description}>{description}</Text>}
            <View style={styles.fields}>{children}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.deep },
  layout: { flex: 1, backgroundColor: colors.canvas },
  desktop: { flexDirection: 'row' },
  brandPanel: { backgroundColor: colors.deep, paddingHorizontal: 16, paddingVertical: 14, overflow: 'hidden' },
  brandPanelDesktop: { width: '43%', maxWidth: 655, paddingHorizontal: 44, paddingVertical: 39, justifyContent: 'space-between' },
  brandCopy: { gap: 18, marginBottom: '18%', zIndex: 1 },
  brandTitle: { fontFamily: displayFont, color: '#F5FAED', fontSize: 64, lineHeight: 65, letterSpacing: -3, maxWidth: 500 },
  brandDescription: { color: '#D0E0D0', fontSize: 16, lineHeight: 25, maxWidth: 270 },
  art: { position: 'absolute', width: 580, height: 580, top: -126, right: -240, alignItems: 'center', justifyContent: 'center' },
  largeRing: { position: 'absolute', width: 555, height: 555, borderRadius: 278, borderColor: '#385442', borderWidth: 1 },
  middleRing: { position: 'absolute', width: 440, height: 440, borderRadius: 220, borderColor: '#4A694F', borderWidth: 1 },
  innerRing: { position: 'absolute', width: 322, height: 322, borderRadius: 161, borderColor: '#6C885C', borderWidth: 1 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 24 },
  form: { width: '100%', maxWidth: 425, paddingVertical: 10 },
  back: { alignSelf: 'flex-start', marginLeft: -13, marginBottom: 8 },
  title: { fontFamily: displayFont, color: colors.ink, fontSize: 43, lineHeight: 50, letterSpacing: -1.5 },
  description: { fontSize: 15, lineHeight: 22, color: colors.muted, marginTop: 7 },
  fields: { marginTop: 23, gap: 12 },
});

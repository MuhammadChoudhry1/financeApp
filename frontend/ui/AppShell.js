import React, { useState } from 'react';
import { Alert, Pressable, SafeAreaView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Button } from './primitives';
import { colors } from './theme';

const pages = [
  { path: '/homepage', label: 'Overview', icon: 'grid' },
  { path: '/expensetracking', label: 'Expenses', icon: 'credit-card' },
  { path: '/incomeDocumentation', label: 'Income', icon: 'trending-up' },
  { path: '/saving_goals', label: 'Saving goals', mobileLabel: 'Goals', icon: 'flag' },
  { path: '/budget', label: 'Budgets', icon: 'pie-chart' },
  { path: '/graphs', label: 'Analytics', icon: 'bar-chart-2' },
  { path: '/data-tools', label: 'Data tools', mobileLabel: 'Data', icon: 'database' },
];

export function Brand() {
  return (
    <View style={styles.brand}>
      <View style={styles.brandMark}><Feather name="activity" size={22} color={colors.deep} /></View>
      <Text style={styles.brandName}>FinanceApp</Text>
    </View>
  );
}

export default function AppShell({ children }) {
  const { width } = useWindowDimensions();
  const desktop = width >= 960;
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const token = await AsyncStorage.getItem('token');
      await AsyncStorage.removeItem('token');
      if (token) {
        await axios.post('http://localhost:5000/api/v1.0/logout', null, {
          headers: { 'x-access-token': token },
          timeout: 3000,
        }).catch(() => {});
      }
      router.replace('/');
    } catch {
      Alert.alert('Could not log out', 'Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }

  const links = pages.map(({ path, label, mobileLabel, icon }) => {
    const selected = pathname === path;
    return (
      <Pressable
        key={path}
        accessibilityRole="link"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={() => { if (!selected) router.navigate(path); }}
        style={({ hovered, focused, pressed }) => [
          styles.link,
          !desktop && styles.compactLink,
          (selected || hovered || focused || pressed) && styles.linkActive,
        ]}
      >
        <Feather name={icon} size={17} color={selected ? colors.lime : '#AEC2B2'} />
        <Text style={[styles.linkLabel, !desktop && styles.compactLabel, selected && styles.linkLabelActive]}>
          {desktop ? label : mobileLabel ?? label}
        </Text>
      </Pressable>
    );
  });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.layout, desktop && styles.desktopLayout]}>
        {desktop ? (
          <View style={styles.sidebar}>
            <Brand />
            <View style={styles.links}>{links}</View>
            <View style={styles.sidebarFooter}>
              <Pressable
                accessibilityRole="button"
                disabled={loggingOut}
                onPress={logout}
                style={({ hovered, focused, pressed }) => [
                  styles.link, (hovered || focused || pressed) && styles.linkActive,
                ]}
              >
                <Feather name="log-out" size={17} color="#AEC2B2" />
                <Text style={styles.linkLabel}>{loggingOut ? 'Logging out…' : 'Log out'}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.mobileHeader}>
            <Brand />
            <Button label="Log out" icon="log-out" iconOnly onPress={logout} variant="secondary" disabled={loggingOut} />
          </View>
        )}
        <View style={styles.content}>{children}</View>
        {!desktop && <View style={styles.mobileLinks}>{links}</View>}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.deep },
  layout: { flex: 1 },
  desktopLayout: { flexDirection: 'row' },
  sidebar: { width: 224, backgroundColor: colors.deep, paddingHorizontal: 16, paddingVertical: 26 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 7 },
  brandMark: { width: 39, height: 39, borderRadius: 12, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  brandName: { color: '#F5FAED', fontSize: 19, fontWeight: '800', letterSpacing: -0.6 },
  links: { marginTop: 40, gap: 5 },
  link: { minHeight: 45, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, gap: 11, borderRadius: 10 },
  linkActive: { backgroundColor: '#284335' },
  linkLabel: { color: '#D7E2D8', fontSize: 14, fontWeight: '600' },
  linkLabelActive: { color: '#F5FAED', fontWeight: '700' },
  sidebarFooter: { marginTop: 'auto', borderTopColor: '#32483B', borderTopWidth: 1, paddingTop: 13 },
  mobileHeader: { backgroundColor: colors.deep, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 9 },
  mobileLinks: { width: '100%', maxWidth: 600, alignSelf: 'center', flexDirection: 'row', gap: 3, paddingHorizontal: 5, paddingVertical: 5 },
  compactLink: { minHeight: 48, paddingHorizontal: 0, gap: 4, flex: 1, flexDirection: 'column', justifyContent: 'center' },
  compactLabel: { fontSize: 10, textAlign: 'center' },
  content: { flex: 1, minWidth: 0, minHeight: 0, backgroundColor: colors.canvas },
});

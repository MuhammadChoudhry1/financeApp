import { Platform } from 'react-native';

export const colors = {
  canvas: '#F6F7F1',
  surface: '#FFFFFF',
  line: '#E1E6DB',
  ink: '#1B2921',
  muted: '#566359',
  forest: '#18372A',
  deep: '#14291F',
  green: '#286449',
  greenSoft: '#E8F1E6',
  lime: '#DAEF9E',
  clay: '#984A36',
  claySoft: '#FAECE6',
  gold: '#806023',
  goldSoft: '#F7F0DE',
};

export const displayFont = Platform.select({ web: 'Georgia, serif', ios: 'Georgia', android: 'serif' });
export const surface = {
  backgroundColor: colors.surface,
  borderColor: colors.line,
  borderWidth: 1,
  borderRadius: 18,
};

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const monthAndYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function displayMonth(value) {
  return monthAndYear.format(new Date(`${value}-01T00:00:00Z`));
}

export function money(value) {
  return value != null && value !== '' && Number.isFinite(Number(value))
    ? dollars.format(Number(value))
    : '—';
}

export function displayDate(value) {
  const [year, month, day] = String(value ?? '').slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return '';
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

const categoryIcons = {
  Food: 'coffee',
  Groceries: 'shopping-bag',
  Dining: 'coffee',
  Transport: 'truck',
  Entertainment: 'film',
  Utilities: 'zap',
  Investments: 'trending-up',
};

export const expenseIcon = (category) => categoryIcons[category] || 'credit-card';

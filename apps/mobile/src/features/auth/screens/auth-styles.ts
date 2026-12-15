import { StyleSheet } from 'react-native';
import { color, spacing, type, weight } from '../../../ui/tokens';

/**
 * Auth screens in the house style (#43). Values come from `src/ui/tokens.ts`,
 * which is copied from screens that already ship, so this is consistency work
 * rather than a new look. No colours are introduced beyond the two text tints
 * the app already uses.
 */
export const authStyles = StyleSheet.create({
  screen: { flex: 1, padding: spacing.xl, gap: spacing.md },
  heading: { fontSize: type.heading, fontWeight: weight.bold, color: color.text },
  body: { fontSize: type.body, color: color.muted },
  // A visible edge so a field reads as a field. This is the one addition
  // beyond the values copied from the other screens: react-native-web draws
  // TextInput with no border, so without it the fields look like labels.
  // It uses the existing muted colour, and one line removes it.
  input: { fontSize: type.body, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: color.muted },
  button: { paddingVertical: spacing.md, alignItems: 'center' },
  buttonLabel: { fontSize: type.title, fontWeight: weight.semibold, color: color.text },
  link: { paddingVertical: spacing.sm, alignItems: 'center' },
  linkLabel: { fontSize: type.body, color: color.muted },
  error: { fontSize: type.body, color: color.text, fontWeight: weight.semibold },
  row: { gap: spacing.xs },
});

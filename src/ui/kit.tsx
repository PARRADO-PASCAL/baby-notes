import type { ReactNode } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import sources from '../content/sources.json';
import { t } from '../i18n';

export const colors = {
  ink: '#22303c',
  soft: '#5f7080',
  paper: '#f6f3ee',
  card: '#ffffff',
  main: '#2f6f8f',
  mainSoft: '#dcebf2',
  alert: '#b3362f',
  line: '#e2ddd3',
  warm: '#fbe9dc',
  warmInk: '#8a4b25',
};

/**
 * Shows a failure instead of letting it pass unnoticed. A cancelled Google screen is silent,
 * unless the caller gives `onCancel`: Google also reports a refused app as a cancellation.
 */
export function attempt(task: () => Promise<unknown>, onCancel?: () => void) {
  task().catch((error: Error & { code?: string }) => {
    if (error.code !== 'E_CANCELLED') Alert.alert('baby-notes', t('common.error', { message: error.message }));
    else onCancel?.();
  });
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children, soft }: { children: ReactNode; soft?: boolean }) {
  return <Text style={[styles.body, soft && styles.soft]}>{children}</Text>;
}

export function Card({ children, warm }: { children: ReactNode; warm?: boolean }) {
  return <View style={[styles.card, warm && styles.warmCard]}>{children}</View>;
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function Button(props: { label: string; onPress: () => void; quiet?: boolean; selected?: boolean; danger?: boolean }) {
  const filled = props.selected ?? !props.quiet;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected }}
      onPress={props.onPress}
      style={[styles.button, !filled && styles.quiet, props.danger && styles.danger]}
    >
      <Text style={[styles.buttonText, !filled && !props.danger && styles.quietText]}>{props.label}</Text>
    </Pressable>
  );
}

/** Small round delete control with a confirmation, so a stray tap cannot remove an entry. */
export function DeleteButton({ onConfirm }: { onConfirm: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.delete')}
      hitSlop={6}
      onPress={() =>
        Alert.alert(t('common.confirmDelete'), undefined, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.delete'), style: 'destructive', onPress: onConfirm },
        ])
      }
      style={styles.delete}
    >
      <Text style={styles.deleteMark}>×</Text>
    </Pressable>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function Choice<T extends string | number>(props: { options: [T, string][]; value: T | null; onChange: (value: T) => void }) {
  return (
    <Row>
      {props.options.map(([value, label]) => (
        <Button key={value} label={label} selected={props.value === value} onPress={() => props.onChange(value)} />
      ))}
    </Row>
  );
}

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} {...input} />
    </View>
  );
}

export function Source({ id }: { id: string }) {
  const source = (sources as Record<string, { publisher: string; url: string }>)[id];
  if (!source) return null;
  return (
    <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(source.url)}>
      {t('common.source', { name: source.publisher })}
    </Text>
  );
}

export const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700', color: colors.ink, marginTop: 8 },
  body: { fontSize: 16, lineHeight: 22, color: colors.ink },
  soft: { color: colors.soft, fontSize: 14 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.line },
  warmCard: { backgroundColor: colors.warm, borderColor: colors.warm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { backgroundColor: colors.main, borderRadius: 12, minHeight: 48, justifyContent: 'center', paddingVertical: 11, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.main },
  quiet: { backgroundColor: colors.mainSoft, borderColor: colors.mainSoft },
  danger: { backgroundColor: colors.alert, borderColor: colors.alert },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 15, textAlign: 'center' },
  quietText: { color: colors.main },
  delete: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mainSoft },
  deleteMark: { color: colors.main, fontSize: 22, lineHeight: 24, fontWeight: '600' },
  stat: { flex: 1, minWidth: 90, gap: 2 },
  statValue: { fontSize: 18, fontWeight: '700', color: colors.warmInk },
  statLabel: { fontSize: 12, color: colors.warmInk },
  field: { gap: 4 },
  label: { color: colors.soft, fontSize: 13 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12, minHeight: 48, fontSize: 16, color: colors.ink, backgroundColor: '#fff' },
  link: { color: colors.main, textDecorationLine: 'underline', fontSize: 13 },
});

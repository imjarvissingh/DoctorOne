import { colors, EMERGENCY_TEL_URL, spacing, type Messages } from '@doctorone/contracts';
import type { ReactNode } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

/** Static line at the top of every screen. It works offline and assesses nothing. */
export function Emergency({ t }: { t: Messages }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.emergencyLine}
      onPress={() => void Linking.openURL(EMERGENCY_TEL_URL)}
      style={styles.emergency}
    >
      <Text style={styles.emergencyText}>{t.emergencyLine}</Text>
    </Pressable>
  );
}

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export const Title = ({ children }: { children: ReactNode }) => (
  <Text accessibilityRole="header" style={styles.title}>
    {children}
  </Text>
);
export const Heading = ({ children }: { children: ReactNode }) => (
  <Text accessibilityRole="header" style={styles.heading}>
    {children}
  </Text>
);
export const Body = ({ children }: { children: ReactNode }) => (
  <Text style={styles.body}>{children}</Text>
);
export const Muted = ({ children }: { children: ReactNode }) => (
  <Text style={styles.muted}>{children}</Text>
);
export const Notice = ({ children }: { children: ReactNode }) => (
  <Text accessibilityLiveRegion="polite" style={styles.notice}>
    {children}
  </Text>
);
export const Card = ({ children }: { children: ReactNode }) => (
  <View style={styles.card}>{children}</View>
);

export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, secondary && styles.secondary, disabled && styles.disabled]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} {...props} />
    </View>
  );
}

export function Check({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.check}
    >
      <Text style={styles.body}>
        {value ? '☑' : '☐'} {label}
      </Text>
    </Pressable>
  );
}

/** Wrapping chips. `values` holds the chosen codes; `multiple` allows more than one. */
export function Choice({
  label,
  options,
  values,
  onChange,
  multiple = false,
}: {
  label: string;
  options: { value: string; label: string }[];
  values: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
}) {
  return (
    <View style={styles.field} accessibilityRole={multiple ? undefined : 'radiogroup'}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((option) => {
          const on = values.includes(option.value);
          const next = on
            ? values.filter((v) => v !== option.value)
            : multiple
              ? [...values, option.value]
              : [option.value];
          return (
            <Pressable
              key={option.value}
              accessibilityRole={multiple ? 'checkbox' : 'radio'}
              accessibilityState={{ checked: on }}
              onPress={() => onChange(next)}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={on ? styles.chipOnText : styles.body}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.sm + spacing.xs },
  emergency: { backgroundColor: colors.emergency, padding: spacing.md, alignItems: 'center' },
  emergencyText: { color: colors.onEmergency, fontWeight: '700', fontSize: 16 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  heading: { fontSize: 19, fontWeight: '700', color: colors.text },
  body: { fontSize: 16, color: colors.text },
  muted: { fontSize: 14, color: colors.muted },
  notice: {
    fontSize: 15,
    color: colors.onNotice,
    backgroundColor: colors.notice,
    padding: spacing.sm,
    borderRadius: 6,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.md,
    gap: spacing.xs,
  },
  field: { gap: spacing.xs },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    padding: spacing.sm + spacing.xs,
    fontSize: 16,
    color: colors.text,
    minHeight: 48,
  },
  check: { minHeight: 48, justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipOnText: { fontSize: 16, color: colors.onPrimary },
  button: {
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 6,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondary: { backgroundColor: colors.background },
  disabled: { opacity: 0.6 },
  buttonText: { color: colors.onPrimary, fontSize: 16, fontWeight: '600' },
  secondaryText: { color: colors.primary },
});

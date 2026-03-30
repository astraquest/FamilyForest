import type { PropsWithChildren, ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { C, FONTS } from "../theme";

export function Screen({ children }: PropsWithChildren) {
  return (
    <LinearGradient colors={[C.bgDeep, C.bgMid, C.bgDeep]} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll}>{children}</ScrollView>
    </LinearGradient>
  );
}

export function GlassCard({ children, style }: PropsWithChildren<{ style?: object }>) {
  return (
    <BlurView intensity={22} tint="dark" style={[styles.card, style]}>
      {children}
    </BlurView>
  );
}

export function Button({
  label,
  onPress,
  secondary,
  icon,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  icon?: string;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.button, secondary ? styles.buttonSecondary : styles.buttonPrimary]}>
      <Text style={styles.buttonText}>
        {icon ? `${icon} ` : ""}
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  multiline,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        multiline={multiline}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.mutedLight}
        style={[styles.input, multiline && styles.textarea]}
      />
    </View>
  );
}

export function SectionTitle({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Pill({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  const content = (
    <View style={[styles.pill, active && styles.pillActive]}>
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </View>
  );

  return onPress ? <Pressable onPress={onPress}>{content}</Pressable> : content;
}

export function Stat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function AppModal({
  visible,
  title,
  onClose,
  children,
}: PropsWithChildren<{ visible: boolean; title: string; onClose: () => void }>) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <GlassCard style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Pressable onPress={onClose}>
              <Text style={styles.close}>Close</Text>
            </Pressable>
          </View>
          {children}
        </GlassCard>
      </View>
    </Modal>
  );
}

export function ListRow({
  title,
  description,
  right,
  onPress,
}: {
  title: string;
  description?: string;
  right?: ReactNode;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {description ? <Text style={styles.rowDescription}>{description}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    padding: 20,
    gap: 18,
    paddingBottom: 60,
  },
  card: {
    backgroundColor: "rgba(22,42,58,0.88)",
    borderWidth: 1,
    borderColor: "rgba(61,191,176,0.18)",
    borderRadius: 24,
    padding: 18,
    overflow: "hidden",
    gap: 12,
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    alignItems: "center",
  },
  buttonPrimary: {
    backgroundColor: C.coral,
  },
  buttonSecondary: {
    backgroundColor: C.bgSurface,
  },
  buttonText: {
    color: C.white,
    fontFamily: FONTS.ui,
    fontWeight: "700",
  },
  label: {
    color: C.creamMuted,
    fontFamily: FONTS.ui,
    fontSize: 13,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.cream,
    fontFamily: FONTS.ui,
  },
  textarea: {
    minHeight: 120,
    textAlignVertical: "top",
  },
  eyebrow: {
    color: C.sand,
    letterSpacing: 1,
    textTransform: "uppercase",
    fontSize: 12,
    fontFamily: FONTS.ui,
  },
  title: {
    color: C.cream,
    fontSize: 30,
    lineHeight: 36,
    fontFamily: FONTS.display,
    fontWeight: "700",
  },
  subtitle: {
    color: C.creamMuted,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: FONTS.body,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  pillActive: {
    backgroundColor: C.teal,
  },
  pillText: {
    color: C.creamMuted,
    fontFamily: FONTS.ui,
    fontSize: 13,
    fontWeight: "600",
  },
  pillTextActive: {
    color: C.white,
  },
  stat: {
    flex: 1,
    gap: 4,
  },
  statValue: {
    color: C.sand,
    fontFamily: FONTS.display,
    fontSize: 24,
    fontWeight: "700",
  },
  statLabel: {
    color: C.creamMuted,
    fontFamily: FONTS.ui,
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(5,10,12,0.6)",
    padding: 16,
  },
  modalSheet: {
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: {
    color: C.cream,
    fontFamily: FONTS.display,
    fontSize: 22,
  },
  close: {
    color: C.sand,
    fontFamily: FONTS.ui,
    fontWeight: "700",
  },
  row: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  rowTitle: {
    color: C.cream,
    fontFamily: FONTS.ui,
    fontSize: 16,
    fontWeight: "600",
  },
  rowDescription: {
    color: C.creamMuted,
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 20,
  },
});

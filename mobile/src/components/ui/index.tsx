import type { PropsWithChildren, ReactNode } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { ArrowLeft, Globe2, Lock, Users, X } from "lucide-react-native";
import type { Privacy } from "../../domain/types";
import { resolveApiUrl } from "../../api/client";
import { color, font } from "../../theme/tokens";

export function Card({
  children,
  selected = false,
  onPress,
  style,
}: PropsWithChildren<{
  selected?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}>) {
  const cardStyle = [
    styles.card,
    selected ? styles.cardSelected : undefined,
    style,
  ];
  if (onPress) {
    return (
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        style={({ pressed }) => [cardStyle, pressed && { opacity: 0.9 }]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={cardStyle}>{children}</View>;
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.primaryBtnWrap,
        disabled && { opacity: 0.45 },
        pressed && !disabled && { transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      <LinearGradient
        colors={[color.teal, color.tealLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.primaryBtnGrad}
      >
        {icon}
        <Text style={styles.primaryBtnText}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export function GhostButton({
  label,
  onPress,
  disabled,
  icon,
  style,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.ghostBtn,
        disabled && { opacity: 0.45 },
        pressed && !disabled && { opacity: 0.85 },
        style,
      ]}
    >
      {icon}
      <Text style={styles.ghostBtnText}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  tone = "default",
  onPress,
}: {
  label: string;
  active?: boolean;
  tone?: "default" | "warning" | "coral";
  onPress?: () => void;
}) {
  const chipStyle = [
    styles.chip,
    active
      ? styles.chipActive
      : tone === "coral"
        ? styles.chipCoral
        : tone === "warning"
          ? styles.chipWarning
          : styles.chipDefault,
  ];
  const textStyle = [
    styles.chipText,
    active
      ? { color: color.cream }
      : tone === "coral"
        ? { color: "#FFD5C9" }
        : tone === "warning"
          ? { color: color.sand }
          : { color: "#C8D8E0" },
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: Boolean(active) }}
        style={chipStyle}
      >
        <Text style={textStyle}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={chipStyle}>
      <Text style={textStyle}>{label}</Text>
    </View>
  );
}

export function Label({ children }: PropsWithChildren) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Field({
  label,
  value,
  onChangeText,
  multiline,
  placeholder,
  keyboardType,
  maxLength,
  editable = true,
  textContentType,
}: {
  label: string;
  value: string;
  onChangeText?: (val: string) => void;
  multiline?: boolean;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  editable?: boolean;
  textContentType?: "oneTimeCode" | "telephoneNumber" | "emailAddress" | "name" | "none";
}) {
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.fieldHeader}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {maxLength ? (
          <Text style={styles.fieldCounter}>
            {value.length}/{maxLength}
          </Text>
        ) : null}
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        maxLength={maxLength}
        editable={editable}
        keyboardType={keyboardType}
        textContentType={textContentType}
        placeholder={placeholder}
        placeholderTextColor={color.mutedLight}
        textAlignVertical={multiline ? "top" : "center"}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          !editable && { opacity: 0.65 },
        ]}
      />
    </View>
  );
}

export function Toggle({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.toggleTitle}>{label}</Text>
        {description ? <Text style={styles.toggleDesc}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={(next) => {
          void Haptics.selectionAsync();
          onValueChange(next);
        }}
        trackColor={{ false: color.surface, true: color.teal }}
        thumbColor={color.cream}
        accessibilityLabel={label}
      />
    </View>
  );
}

export function AvatarOrb({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const dim = size === "sm" ? 40 : size === "lg" ? 80 : 48;
  const fontSize = size === "sm" ? 14 : size === "lg" ? 26 : 17;

  if (photoUrl) {
    return (
      <Image
        source={{ uri: resolveApiUrl(photoUrl) }}
        accessibilityLabel={name}
        style={{
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          borderWidth: 2,
          borderColor: color.tealLight,
        }}
      />
    );
  }

  const initials =
    name
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "FF";

  return (
    <LinearGradient
      colors={[color.sand, color.tealLight, color.tealDark]}
      start={{ x: 0.1, y: 0.1 }}
      end={{ x: 0.9, y: 0.9 }}
      style={{
        width: dim,
        height: dim,
        borderRadius: dim / 2,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(61,191,176,0.5)",
      }}
    >
      <Text
        style={{
          fontFamily: font.display,
          fontSize,
          color: "#132633",
        }}
      >
        {initials}
      </Text>
    </LinearGradient>
  );
}

export function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = Math.min(100, Math.max(0, (step / total) * 100));
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.fieldHeader}>
        <Text style={styles.fieldLabel}>
          Step {step} of {total}
        </Text>
        <Text style={styles.fieldCounter}>{Math.round(pct)}%</Text>
      </View>
      <View style={styles.progressTrack}>
        <LinearGradient
          colors={[color.teal, color.tealLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.progressFill, { width: `${pct}%` }]}
        />
      </View>
    </View>
  );
}

export function PrivacyPicker({
  value,
  onChange,
}: {
  value: Privacy;
  onChange: (next: Privacy) => void;
}) {
  const options: Array<{ id: Privacy; label: string; desc: string; icon: typeof Lock }> = [
    { id: "private", label: "Private", desc: "Just me", icon: Lock },
    { id: "family", label: "Family", desc: "Owner & members", icon: Users },
    { id: "public", label: "Public", desc: "Public tree page", icon: Globe2 },
  ];

  return (
    <View style={styles.privacyRow}>
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.id;
        return (
          <Pressable
            key={opt.id}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(opt.id);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={[styles.privacyTile, active && styles.privacyTileActive]}
          >
            <Icon size={16} color={active ? color.cream : color.mutedLight} />
            <Text style={[styles.privacyTitle, active && { color: color.cream }]}>
              {opt.label}
            </Text>
            <Text style={styles.privacyDesc}>{opt.desc}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Waveform({ active }: { active: boolean }) {
  const heights = [12, 26, 38, 20, 32, 40, 18, 30, 36, 16, 28, 22];
  return (
    <View style={styles.waveformRow}>
      {heights.map((h, i) => (
        <View
          key={i}
          style={{
            width: 5,
            height: active ? h : Math.max(8, Math.round(h * 0.35)),
            borderRadius: 99,
            backgroundColor: active ? color.tealLight : color.muted,
          }}
        />
      ))}
    </View>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.errorBanner} accessibilityRole="alert">
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.errorRetry}>
          <Text style={styles.errorRetryText}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * PRD v2.0 §3 — Glass Sheet: blur 28, bg rgba(22,42,58,.92), border rgba(61,191,176,.18),
 * radius 28 top, grabber 36x4, top-left close/back button.
 */
export function GlassSheet({
  open,
  title,
  showBack,
  onBack,
  onClose,
  children,
}: PropsWithChildren<{
  open: boolean;
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  onClose: () => void;
}>) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheetContainer}>
          <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.sheetInner}>
            <View style={styles.grabber} />
            <View style={styles.sheetHeader}>
              <Pressable
                onPress={showBack && onBack ? onBack : onClose}
                accessibilityRole="button"
                accessibilityLabel={showBack ? `Back from ${title}` : `Close ${title}`}
                style={styles.sheetIconBtn}
              >
                {showBack ? (
                  <ArrowLeft size={20} color={color.cream} />
                ) : (
                  <X size={20} color={color.cream} />
                )}
              </Pressable>
              <Text style={styles.sheetTitle}>{title}</Text>
            </View>
            <ScrollView
              contentContainerStyle={styles.sheetBody}
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.panel,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: color.surface,
    padding: 16,
  },
  cardSelected: {
    backgroundColor: color.selectedFill,
    borderColor: color.tealLight,
  },
  primaryBtnWrap: {
    borderRadius: 14,
    overflow: "hidden",
    minHeight: 48,
  },
  primaryBtnGrad: {
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: font.uiBold,
    fontSize: 15,
    color: "#132633",
  },
  ghostBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: color.ghostFill,
    borderWidth: 1.5,
    borderColor: color.ghostBorder,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ghostBtnText: {
    fontFamily: font.uiSemi,
    fontSize: 14,
    color: color.sand,
  },
  chip: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: color.teal,
    borderColor: color.tealLight,
  },
  chipDefault: {
    backgroundColor: "rgba(45, 79, 100, 0.75)",
    borderColor: color.surface,
  },
  chipWarning: {
    backgroundColor: "rgba(233, 196, 106, 0.15)",
    borderColor: "rgba(233, 196, 106, 0.45)",
  },
  chipCoral: {
    backgroundColor: "rgba(231, 111, 81, 0.22)",
    borderColor: "rgba(231, 111, 81, 0.55)",
  },
  chipText: {
    fontFamily: font.uiSemi,
    fontSize: 12,
  },
  label: {
    fontFamily: font.uiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    color: color.sand,
  },
  fieldHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fieldLabel: {
    fontFamily: font.uiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    color: color.mutedLight,
  },
  fieldCounter: {
    fontFamily: font.uiMedium,
    fontSize: 11,
    color: color.mutedLight,
  },
  input: {
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    color: color.cream,
    fontFamily: font.ui,
    fontSize: 15,
  },
  inputMultiline: {
    minHeight: 124,
    fontFamily: font.story,
    fontSize: 17,
    lineHeight: 26,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 10,
  },
  toggleTitle: {
    fontFamily: font.uiSemi,
    fontSize: 14,
    color: color.cream,
  },
  toggleDesc: {
    fontFamily: font.ui,
    fontSize: 12,
    color: color.mutedLight,
  },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: color.surface,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 99,
  },
  privacyRow: {
    flexDirection: "row",
    gap: 8,
  },
  privacyTile: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: color.surface,
    backgroundColor: color.bg,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  privacyTileActive: {
    backgroundColor: color.selectedFill,
    borderColor: color.tealLight,
  },
  privacyTitle: {
    fontFamily: font.uiSemi,
    fontSize: 12,
    color: color.mutedLight,
  },
  privacyDesc: {
    fontFamily: font.ui,
    fontSize: 10,
    color: color.mutedLight,
    textAlign: "center",
  },
  waveformRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(231, 111, 81, 0.55)",
    backgroundColor: "rgba(231, 111, 81, 0.18)",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorText: {
    flex: 1,
    fontFamily: font.uiMedium,
    fontSize: 13,
    color: "#FFD8CE",
  },
  errorRetry: {
    borderRadius: 10,
    backgroundColor: "rgba(231, 111, 81, 0.35)",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  errorRetryText: {
    fontFamily: font.uiBold,
    fontSize: 12,
    color: color.white,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },
  sheetContainer: {
    maxHeight: "88%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: color.sheetBorder,
    backgroundColor: color.sheetBg,
  },
  sheetInner: {
    paddingTop: 10,
    paddingBottom: 28,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.28)",
    alignSelf: "center",
    marginBottom: 10,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  sheetIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  sheetTitle: {
    fontFamily: font.display,
    fontSize: 22,
    color: color.cream,
  },
  sheetBody: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 14,
  },
});

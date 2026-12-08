import { useEffect } from "react";
import { Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import ConfettiCannon from "react-native-confetti-cannon";
import { useReducedMotion } from "react-native-reanimated";
import { Award, Sparkles } from "lucide-react-native";
import { useUiStore } from "../../stores/ui";
import { color, font } from "../../theme/tokens";

const { width } = Dimensions.get("window");

/**
 * PRD v2.0 §7 — Celebration queue: one overlay at a time, confetti + haptic,
 * auto-dismisses after 3.5s, respects Reduce Motion.
 */
export function CelebrationOverlay() {
  const current = useUiStore((s) => s.celebrationQueue[0] ?? null);
  const dismiss = useUiStore((s) => s.dismissCelebration);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!current) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const timer = setTimeout(dismiss, 3500);
    return () => clearTimeout(timer);
  }, [current, dismiss]);

  if (!current) return null;

  return (
    <View style={styles.root} pointerEvents="box-none">
      {!reduceMotion ? (
        <ConfettiCannon
          count={45}
          origin={{ x: width / 2, y: -20 }}
          fadeOut
          autoStart
          colors={[color.sand, color.tealLight, color.orange, color.cream]}
        />
      ) : null}

      <Pressable
        onPress={dismiss}
        accessibilityRole="button"
        accessibilityLabel={`${current.title}. ${current.subtitle}. Tap to dismiss.`}
        style={styles.banner}
      >
        <View style={styles.iconCircle}>
          {current.kind === "badge" ? (
            <Award size={22} color={color.sand} />
          ) : (
            <Sparkles size={22} color={color.sand} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>
            {current.kind === "badge" ? "Achievement" : "Milestone"}
          </Text>
          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.subtitle}>{current.subtitle}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
    paddingBottom: 92,
    paddingHorizontal: 16,
    zIndex: 100,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(233, 196, 106, 0.7)",
    backgroundColor: "#1B3A4B",
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(233, 196, 106, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: {
    fontFamily: font.uiBold,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: color.sand,
  },
  title: {
    fontFamily: font.display,
    fontSize: 18,
    color: color.cream,
    marginTop: 2,
  },
  subtitle: {
    fontFamily: font.ui,
    fontSize: 12,
    color: "#C8D8E0",
    marginTop: 2,
  },
});

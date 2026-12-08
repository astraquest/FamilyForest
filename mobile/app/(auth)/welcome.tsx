import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Sprout } from "lucide-react-native";
import { GhostButton, PrimaryButton } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function WelcomeScreen() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.09, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [pulse, reduceMotion]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.inner}>
        <View style={styles.orbWrap}>
          <Animated.View style={[styles.orbHalo, orbStyle]} />
          <LinearGradient
            colors={[color.cream, color.sand, color.teal]}
            style={styles.orbCore}
          >
            <Sprout size={32} color={color.bg} />
          </LinearGradient>
        </View>

        <View style={styles.copy}>
          <Text style={styles.tagline}>Cryogenics for stories</Text>
          <Text style={styles.title}>Family Forest</Text>
          <Text style={styles.subtitle}>
            Capture the life stories of someone you love as a living tree that grows with every memory.
          </Text>
        </View>

        <View style={styles.actions}>
          <PrimaryButton
            label="Plant your first tree"
            onPress={() => router.push("/(auth)/phone")}
          />
          <GhostButton label="Sign in" onPress={() => router.push("/(auth)/phone")} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: color.bg,
  },
  inner: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 32,
  },
  orbWrap: {
    width: 128,
    height: 128,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
  },
  orbHalo: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(42, 157, 143, 0.22)",
  },
  orbCore: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    alignItems: "center",
    gap: 10,
  },
  tagline: {
    fontFamily: font.uiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: color.sand,
  },
  title: {
    fontFamily: font.display,
    fontSize: 40,
    color: color.cream,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: font.story,
    fontSize: 18,
    lineHeight: 27,
    color: "#C8D8E0",
    textAlign: "center",
  },
  actions: {
    gap: 12,
  },
});

import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckCircle2 } from "lucide-react-native";
import { useMe } from "../src/api/hooks";
import { Card, GhostButton, Label, PrimaryButton } from "../src/components/ui";
import { color, font } from "../src/theme/tokens";

export default function CaptureDoneScreen() {
  const router = useRouter();
  const { data: me } = useMe();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.inner}>
        <Card style={styles.card}>
          <View style={styles.circle}>
            <CheckCircle2 size={36} color={color.tealLight} />
          </View>
          <Label>Tree watered</Label>
          <Text style={styles.title}>Your story is growing the tree</Text>
          <Text style={styles.desc}>
            Current streak: {Math.max(1, me?.streak.current ?? 1)} day(s). We place your story on the right branch automatically.
          </Text>
          <View style={{ width: "100%", gap: 10, paddingTop: 6 }}>
            <PrimaryButton label="See the tree" onPress={() => router.replace("/(tabs)")} />
            <GhostButton
              label="Answer another question"
              onPress={() => router.replace("/capture")}
            />
          </View>
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  inner: { flex: 1, justifyContent: "center", paddingHorizontal: 20 },
  card: { alignItems: "center", gap: 12, paddingVertical: 28 },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(42,157,143,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontFamily: font.display, fontSize: 26, color: color.cream, textAlign: "center" },
  desc: {
    fontFamily: font.story,
    fontSize: 16,
    lineHeight: 24,
    color: "#C8D8E0",
    textAlign: "center",
  },
});

import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check } from "lucide-react-native";
import { useOnboardingStore } from "../../src/stores/onboarding";
import { Card, Label, PrimaryButton, ProgressBar } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

const OPTIONS = [
  {
    id: "autobiography",
    title: "Myself",
    desc: "Preserve your own voice, stories, and lessons for those who come after.",
  },
  {
    id: "biography",
    title: "Someone I love",
    desc: "Capture a parent, grandparent, or elder before their stories fade.",
  },
  {
    id: "family_forest",
    title: "My family",
    desc: "Gather shared memories together with relatives contributing branches.",
  },
] as const;

export default function WhoForScreen() {
  const router = useRouter();
  const mode = useOnboardingStore((s) => s.mode);
  const setMode = useOnboardingStore((s) => s.setMode);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <ProgressBar step={1} total={5} />

        <Card style={{ gap: 16 }}>
          <View style={{ gap: 4 }}>
            <Label>Who is this tree for?</Label>
            <Text style={styles.heading}>Choose your tree mode</Text>
          </View>

          <View style={{ gap: 10 }}>
            {OPTIONS.map((opt) => (
              <Card
                key={opt.id}
                selected={mode === opt.id}
                onPress={() => setMode(opt.id)}
                style={styles.optionRow}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.optionTitle}>{opt.title}</Text>
                  <Text style={styles.optionDesc}>{opt.desc}</Text>
                </View>
                {mode === opt.id ? (
                  <View style={styles.check}>
                    <Check size={16} color={color.cream} />
                  </View>
                ) : null}
              </Card>
            ))}
          </View>

          <PrimaryButton
            label="Continue"
            onPress={() => router.push("/(onboarding)/about")}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 20, gap: 20 },
  heading: { fontFamily: font.display, fontSize: 26, color: color.cream },
  optionRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  optionTitle: { fontFamily: font.display, fontSize: 18, color: color.cream },
  optionDesc: { fontFamily: font.ui, fontSize: 12, color: "#C8D8E0", lineHeight: 18 },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: color.teal,
    alignItems: "center",
    justifyContent: "center",
  },
});

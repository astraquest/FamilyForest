import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useOnboardingStore } from "../../src/stores/onboarding";
import { useUiStore } from "../../src/stores/ui";
import { TreeCanvas } from "../../src/components/tree/TreeCanvas";
import { Card, Label, PrimaryButton, ProgressBar } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function SproutScreen() {
  const router = useRouter();
  const subjectName = useOnboardingStore((s) => s.subject_name);
  const species = useOnboardingStore((s) => s.species);
  const reset = useOnboardingStore((s) => s.reset);
  const setOnboardingActive = useUiStore((s) => s.setOnboardingActive);

  const handleEnter = () => {
    setOnboardingActive(false);
    reset();
    router.replace("/(tabs)");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.inner}>
        <ProgressBar step={5} total={5} />

        <Card style={styles.card}>
          <Label>Sprout stage reached</Label>
          <Text style={styles.heading}>{subjectName || "Your"}&apos;s Tree has sprouted!</Text>
          <TreeCanvas species={species} storyCount={1} compact interactive={false} />
          <Text style={styles.desc}>
            Every story you preserve waters this tree, unlocks badges, and feeds a grounded avatar future generations can speak with.
          </Text>
          <PrimaryButton label="Enter your forest" onPress={handleEnter} style={{ width: "100%" }} />
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  inner: { flex: 1, justifyContent: "center", paddingHorizontal: 20, gap: 20 },
  card: { alignItems: "center", gap: 16, paddingVertical: 24 },
  heading: {
    fontFamily: font.display,
    fontSize: 28,
    color: color.cream,
    textAlign: "center",
  },
  desc: {
    fontFamily: font.story,
    fontSize: 16,
    lineHeight: 24,
    color: "#C8D8E0",
    textAlign: "center",
  },
});

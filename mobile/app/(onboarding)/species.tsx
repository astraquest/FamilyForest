import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { SPECIES_CATALOG } from "../../src/domain/species";
import { useOnboardingStore } from "../../src/stores/onboarding";
import { TreeCanvas } from "../../src/components/tree/TreeCanvas";
import { Card, Label, PrimaryButton, ProgressBar } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function SpeciesScreen() {
  const router = useRouter();
  const species = useOnboardingStore((s) => s.species);
  const subjectName = useOnboardingStore((s) => s.subject_name);
  const setSpecies = useOnboardingStore((s) => s.setSpecies);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <ProgressBar step={3} total={5} />

        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Card style={{ gap: 16 }}>
          <View style={{ gap: 4 }}>
            <Label>Species</Label>
            <Text style={styles.heading}>Pick {subjectName || "their"}&apos;s tree</Text>
          </View>

          <TreeCanvas species={species} storyCount={18} compact interactive={false} />

          <View style={styles.grid}>
            {SPECIES_CATALOG.map((item) => (
              <Card
                key={item.id}
                selected={species === item.id}
                onPress={() => setSpecies(item.id)}
                style={styles.speciesCard}
              >
                <View style={styles.speciesHead}>
                  <View style={[styles.dot, { backgroundColor: item.canopyColor }]} />
                  <Text style={styles.speciesName}>{item.name}</Text>
                </View>
                <Text style={styles.speciesDesc}>{item.descriptor}</Text>
              </Card>
            ))}
          </View>

          <PrimaryButton
            label="Continue to first seed"
            onPress={() => router.push("/(onboarding)/first-seed")}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 20, gap: 16 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  heading: { fontFamily: font.display, fontSize: 26, color: color.cream },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  speciesCard: { width: "48%", padding: 12, gap: 6 },
  speciesHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  speciesName: { fontFamily: font.display, fontSize: 15, color: color.cream, flexShrink: 1 },
  speciesDesc: { fontFamily: font.ui, fontSize: 11, color: "#C8D8E0", lineHeight: 15 },
});

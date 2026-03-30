import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { Button, GlassCard, Pill, Screen, SectionTitle } from "../../../src/components/ui";
import { useUIStore } from "../../../src/stores/uiStore";
import { speciesOptions } from "../../../src/theme";

export default function OnboardingSpecies() {
  const onboarding = useUIStore((state) => state.onboarding);
  const updateOnboarding = useUIStore((state) => state.updateOnboarding);

  return (
    <Screen>
      <GlassCard style={{ marginTop: 42 }}>
        <SectionTitle eyebrow="Step 3" title="Choose a species." subtitle="Pick the tree that best fits the life you are preserving. The first three species are visually richest today, but the full v1.3 list is available for data parity." />
        <ScrollView style={{ maxHeight: 340 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {speciesOptions.map((item) => (
              <Pill key={item} label={item.replace(/_/g, " ")} active={onboarding.treeSpecies === item} onPress={() => updateOnboarding({ treeSpecies: item })} />
            ))}
          </View>
        </ScrollView>
        <Button label="Next" onPress={() => router.push("/(auth)/onboarding/step-4-payment")} />
      </GlassCard>
    </Screen>
  );
}

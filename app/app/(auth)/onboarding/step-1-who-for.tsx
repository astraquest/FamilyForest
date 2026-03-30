import { router } from "expo-router";
import { Button, GlassCard, Pill, Screen, SectionTitle } from "../../../src/components/ui";
import { useUIStore } from "../../../src/stores/uiStore";

const options = [
  { value: "myself", label: "Myself" },
  { value: "someone_i_love", label: "Someone I Love" },
  { value: "my_family", label: "My Family" },
] as const;

export default function OnboardingWhoFor() {
  const onboarding = useUIStore((state) => state.onboarding);
  const updateOnboarding = useUIStore((state) => state.updateOnboarding);

  return (
    <Screen>
      <GlassCard style={{ marginTop: 42 }}>
        <SectionTitle eyebrow="Onboarding" title="Who is this tree for?" subtitle="Choose the storytelling mode before you describe the person at the center of the tree." />
        {options.map((option) => (
          <Pill
            key={option.value}
            label={option.label}
            active={onboarding.whoFor === option.value}
            onPress={() => updateOnboarding({ whoFor: option.value })}
          />
        ))}
        <Button label="Next" onPress={() => router.push("/(auth)/onboarding/step-2-about-person")} />
      </GlassCard>
    </Screen>
  );
}

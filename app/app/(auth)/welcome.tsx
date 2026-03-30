import { router } from "expo-router";
import { Button, GlassCard, Screen, SectionTitle } from "../../src/components/ui";

export default function WelcomeScreen() {
  return (
    <Screen>
      <GlassCard style={{ marginTop: 90 }}>
        <SectionTitle
          eyebrow="Family Forest"
          title="Every family has a story."
          subtitle="Capture a life in their own words, watch the tree grow, and carry memory into a form people can return to."
        />
        <Button label="Plant Your First Tree" onPress={() => router.push("/(auth)/register")} />
        <Button label="Use Demo Account" secondary onPress={() => router.push("/(auth)/register?mode=login&demo=1")} />
      </GlassCard>
    </Screen>
  );
}

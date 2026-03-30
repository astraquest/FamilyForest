import { router } from "expo-router";
import { Button, GlassCard, Screen, SectionTitle } from "../../../src/components/ui";

export default function StoryDoneScreen() {
  return (
    <Screen>
      <GlassCard style={{ marginTop: 90 }}>
        <SectionTitle
          eyebrow="Saved"
          title="The tree has been watered."
          subtitle="Your story is in the pipeline. It will move from pending to processing to complete before it enters search and avatar chat."
        />
        <Button label="Back to Home" onPress={() => router.replace("/(tabs)/home")} />
        <Button label="Open Archive" secondary onPress={() => router.replace("/(tabs)/archive")} />
      </GlassCard>
    </Screen>
  );
}

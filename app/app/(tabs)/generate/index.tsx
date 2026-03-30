import { useState } from "react";
import { Alert, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { useAuthStore } from "../../../src/stores/authStore";
import { Button, GlassCard, Pill, Screen, SectionTitle } from "../../../src/components/ui";

const chapters = ["Childhood", "Career", "Faith", "Community", "Hobbies", "Legacy", "Family", "Wisdom"] as const;

function makeUuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export default function GenerateScreen() {
  const params = useLocalSearchParams<{ treeId?: string }>();
  const treeId = params.treeId ?? useAuthStore((state) => state.currentTreeId);
  const [type, setType] = useState<"audio" | "video">("audio");
  const [chapter, setChapter] = useState<(typeof chapters)[number]>("Legacy");
  const [length, setLength] = useState<"short" | "medium" | "long">("short");
  const [privacy, setPrivacy] = useState<"private" | "family" | "public">("private");
  const [status, setStatus] = useState("Idle");

  async function generate() {
    try {
      if (!treeId) return;
      setStatus("Queued");
      const result = await apiRequest<{ job_id: string; media_id: string }>("/api/generate", {
        method: "POST",
        body: JSON.stringify({
          treeId,
          type,
          chapter,
          length,
          privacy,
          idempotency_key: makeUuid(),
        }),
      });

      let done = false;
      while (!done) {
        const job = await apiRequest<any>(`/api/generate/${result.job_id}/status`);
        setStatus(job.status);
        if (job.status === "completed") {
          done = true;
          router.replace({
            pathname: "/(tabs)/player/[mediaId]",
            params: { mediaId: result.media_id, treeId },
          });
        } else if (job.status === "failed") {
          done = true;
          Alert.alert("Generation failed", "Please retry the demo job.");
        } else {
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
      }
    } catch (error) {
      Alert.alert("Could not generate media", error instanceof Error ? error.message : "Please try again.");
    }
  }

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow="Generate" title="Mocked media generation" subtitle="Monthly limits and polling are real. The worker resolves to curated demo assets so the prototype always finishes." />
        <Pill label={`Format: ${type}`} active onPress={() => setType((current) => (current === "audio" ? "video" : "audio"))} />
        <Pill label={`Length: ${length}`} active onPress={() => setLength((current) => (current === "short" ? "medium" : current === "medium" ? "long" : "short"))} />
        <Pill label={`Privacy: ${privacy}`} active onPress={() => setPrivacy((current) => (current === "private" ? "family" : current === "family" ? "public" : "private"))} />
        {chapters.map((item) => (
          <Pill key={item} label={item} active={chapter === item} onPress={() => setChapter(item)} />
        ))}
        <Text style={{ color: "#E9C46A" }}>Status: {status}</Text>
        <Button label="Create media" onPress={generate} />
      </GlassCard>
    </Screen>
  );
}

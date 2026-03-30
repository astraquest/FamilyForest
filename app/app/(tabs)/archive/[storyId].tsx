import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { useAuthStore } from "../../../src/stores/authStore";
import { Button, Field, GlassCard, Screen, SectionTitle } from "../../../src/components/ui";

export default function StoryDetailScreen() {
  const params = useLocalSearchParams<{ storyId: string }>();
  const treeId = useAuthStore((state) => state.currentTreeId);
  const [story, setStory] = useState<any | null>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    async function load() {
      if (!treeId || !params.storyId) return;
      const result = await apiRequest<any>(`/api/trees/${treeId}/stories/${params.storyId}`);
      setStory(result);
      setDraft(result.content_text ?? "");
    }

    void load();
  }, [params.storyId, treeId]);

  async function save() {
    if (!treeId || !story) return;

    try {
      const updated = await apiRequest<any>(`/api/trees/${treeId}/stories/${story.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          content_text: draft,
          version: story.version,
        }),
      });

      setStory(updated);
      setDraft(updated.content_text ?? "");
    } catch (error) {
      Alert.alert("Could not save story", error instanceof Error ? error.message : "Version conflict.");
    }
  }

  if (!story) {
    return (
      <Screen>
        <GlassCard>
          <SectionTitle title="Loading story…" />
        </GlassCard>
      </Screen>
    );
  }

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow={story.archive_category ?? "Story"} title={story.title ?? "Untitled memory"} subtitle={`Status: ${story.processing_status}`} />
      </GlassCard>
      <GlassCard>
        <Field label="Story text" multiline value={draft} onChangeText={setDraft} />
        <Button label="Save changes" onPress={save} />
      </GlassCard>
    </Screen>
  );
}

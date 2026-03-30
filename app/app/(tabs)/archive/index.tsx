import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { useAuthStore } from "../../../src/stores/authStore";
import { archiveCategories } from "../../../src/theme";
import { Button, GlassCard, Pill, Screen, SectionTitle } from "../../../src/components/ui";
import { StoryCard } from "../../../src/components/StoryCard";

export default function ArchiveScreen() {
  const treeId = useAuthStore((state) => state.currentTreeId);
  const [stories, setStories] = useState<any[]>([]);
  const [media, setMedia] = useState<any[]>([]);
  const [filter, setFilter] = useState<(typeof archiveCategories)[number]>("All");

  const load = useCallback(async () => {
    if (!treeId) return;
    const [nextStories, nextMedia] = await Promise.all([
      apiRequest<any[]>(
        `/api/trees/${treeId}/stories${filter === "All" ? "" : `?category=${encodeURIComponent(filter)}`}`,
      ),
      apiRequest<any[]>(`/api/trees/${treeId}/media`),
    ]);

    setStories(nextStories);
    setMedia(nextMedia);
  }, [filter, treeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow="Archive" title="Stories and generated media" subtitle="Complete stories display normally. Pending or processing stories stay visible with their current status so the demo never hides the pipeline." />
        <Button label="Create Audiobook or Video" onPress={() => router.push("/(tabs)/generate")} />
      </GlassCard>

      <GlassCard>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {archiveCategories.map((category) => (
            <Pill key={category} label={category} active={filter === category} onPress={() => setFilter(category)} />
          ))}
        </View>
      </GlassCard>

      {stories.map((story) => (
        <StoryCard
          key={story.id}
          title={story.title ?? "Untitled memory"}
          content={story.content_text ?? "No text yet."}
          category={story.archive_category}
          status={story.processing_status}
          onPress={() =>
            router.push({
              pathname: "/(tabs)/archive/[storyId]",
              params: { storyId: story.id },
            })
          }
        />
      ))}

      <GlassCard>
        <SectionTitle eyebrow="Media Shelf" title="Generated assets" />
        {media.length ? (
          media.map((item) => (
            <Button
              key={item.id}
              label={`${item.type.toUpperCase()} · ${item.status} · ${item.title}`}
              secondary
              onPress={() =>
                router.push({
                  pathname: "/(tabs)/player/[mediaId]",
                  params: { mediaId: item.id, treeId },
                })
              }
            />
          ))
        ) : (
          <Text style={{ color: "#C8B89A" }}>No media yet.</Text>
        )}
      </GlassCard>
    </Screen>
  );
}

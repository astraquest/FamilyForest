import { useEffect, useState } from "react";
import { Linking, Text } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { Button, GlassCard, Screen, SectionTitle } from "../../../src/components/ui";

export default function PlayerScreen() {
  const params = useLocalSearchParams<{ mediaId: string; treeId?: string }>();
  const [media, setMedia] = useState<any | null>(null);

  useEffect(() => {
    async function load() {
      if (!params.treeId) return;
      const items = await apiRequest<any[]>(`/api/trees/${params.treeId}/media`);
      setMedia(items.find((item) => item.id === params.mediaId) ?? null);
    }

    void load();
  }, [params.mediaId, params.treeId]);

  if (!media) {
    return (
      <Screen>
        <GlassCard>
          <SectionTitle title="Loading player…" />
        </GlassCard>
      </Screen>
    );
  }

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow={media.type === "audio" ? "Audiobook" : "Video"} title={media.title} subtitle={`Chapter: ${media.chapter} · Duration: ${media.duration ?? "Queued"}`} />
        <Text style={{ color: "#C8B89A" }}>Privacy: {media.privacy}</Text>
        <Button label="Open media file" onPress={() => media.file_url && Linking.openURL(media.file_url)} />
      </GlassCard>
    </Screen>
  );
}

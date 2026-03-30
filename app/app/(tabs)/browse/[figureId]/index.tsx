import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { apiRequest } from "../../../../src/lib/api";
import { Button, GlassCard, Screen, SectionTitle } from "../../../../src/components/ui";

export default function FigureDetailScreen() {
  const params = useLocalSearchParams<{ figureId: string }>();
  const [tree, setTree] = useState<any | null>(null);
  const [media, setMedia] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      const [nextTree, nextMedia] = await Promise.all([
        apiRequest<any>(`/api/trees/${params.figureId}`),
        apiRequest<any[]>(`/api/trees/${params.figureId}/media?privacy=public`),
      ]);
      setTree(nextTree);
      setMedia(nextMedia);
    }

    void load();
  }, [params.figureId]);

  if (!tree) {
    return (
      <Screen>
        <GlassCard>
          <SectionTitle title="Loading figure…" />
        </GlassCard>
      </Screen>
    );
  }

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow="Public Tree" title={tree.subject_name} subtitle={tree.figure_bio} />
        <Text style={{ color: "#E9C46A" }}>{tree.figure_role}</Text>
      </GlassCard>

      <GlassCard>
        <View style={{ gap: 12 }}>
          <Button label="Chat" onPress={() => router.push({ pathname: "/(tabs)/chat", params: { treeId: tree.id, name: tree.subject_name } })} />
          <Button label="Voice Chat" secondary onPress={() => router.push({ pathname: "/(tabs)/chat", params: { treeId: tree.id, name: tree.subject_name } })} />
          <Button label="Generate" secondary onPress={() => router.push({ pathname: "/(tabs)/browse/[figureId]/generate", params: { figureId: tree.id } })} />
          <Button label="Player" secondary onPress={() => router.push({ pathname: "/(tabs)/browse/[figureId]/player", params: { figureId: tree.id } })} />
        </View>
      </GlassCard>

      <GlassCard>
        <SectionTitle eyebrow="Media Shelf" title="Published media" />
        {media.map((item) => (
          <Button
            key={item.id}
            label={`${item.type.toUpperCase()} · ${item.title}`}
            secondary
            onPress={() =>
              router.push({
                pathname: "/(tabs)/player/[mediaId]",
                params: { mediaId: item.id, treeId: tree.id },
              })
            }
          />
        ))}
      </GlassCard>
    </Screen>
  );
}

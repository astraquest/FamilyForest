import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { apiRequest } from "../../../src/lib/api";
import { useAuthStore } from "../../../src/stores/authStore";
import { TreeCanvas } from "../../../src/components/TreeCanvas";
import { Button, GlassCard, Screen, SectionTitle, Stat } from "../../../src/components/ui";
import { C, getTreeStage } from "../../../src/theme";

export default function HomeScreen() {
  const currentTreeId = useAuthStore((state) => state.currentTreeId);
  const setCurrentTreeId = useAuthStore((state) => state.setCurrentTreeId);
  const [tree, setTree] = useState<any | null>(null);
  const [streak, setStreak] = useState<any | null>(null);
  const [prompt, setPrompt] = useState<any | null>(null);

  const load = useCallback(async () => {
    const trees = await apiRequest<any[]>("/api/trees");
    const selected = trees.find((item) => item.id === currentTreeId) ?? trees.find((item) => !item.is_public) ?? trees[0];
    if (!selected) return;

    setCurrentTreeId(selected.id);
    setTree(selected);

    const [nextStreak, nextPrompt] = await Promise.all([
      apiRequest<any>(`/api/trees/${selected.id}/streak`),
      apiRequest<any>(`/api/trees/${selected.id}/prompt/today`),
    ]);

    setStreak(nextStreak);
    setPrompt(nextPrompt);
  }, [currentTreeId, setCurrentTreeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!tree) {
    return (
      <Screen>
        <Text style={{ color: C.cream }}>Loading your tree…</Text>
      </Screen>
    );
  }

  const stage = getTreeStage(tree.story_count);

  return (
    <Screen>
      <GlassCard>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <SectionTitle eyebrow="My Tree" title={tree.subject_name} subtitle={`${tree.tree_species} · ${stage.label}`} />
          <Button label="Invite" secondary onPress={() => router.push("/(tabs)/invite")} />
        </View>
      </GlassCard>

      <GlassCard>
        <TreeCanvas storyCount={tree.story_count} species={tree.tree_species} />
      </GlassCard>

      <GlassCard>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Stat label="Stories" value={tree.story_count} />
          <Stat label="Streak" value={streak?.current_streak_days ?? 0} />
          <Stat label="Family" value={1} />
        </View>
        <Text style={{ color: C.creamMuted }}>
          The tree grows only from complete stories. New stories pass through the prototype worker pipeline before they feed chat and archive.
        </Text>
        {prompt ? (
          <Text style={{ color: C.sand, fontSize: 16 }}>
            Today’s prompt: {prompt.question_text}
          </Text>
        ) : null}
        <Button
          label="Chat Avatar"
          onPress={() =>
            router.push({
              pathname: "/(tabs)/chat",
              params: { treeId: tree.id, name: tree.subject_name },
            })
          }
        />
        <Button
          label="Add Story"
          secondary
          onPress={() =>
            router.push({
              pathname: "/(tabs)/capture",
              params: { treeId: tree.id, questionTag: prompt?.archive_category ?? "Family" },
            })
          }
        />
      </GlassCard>
    </Screen>
  );
}

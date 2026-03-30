import { useCallback, useState } from "react";
import { Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { GlassCard, Screen, SectionTitle } from "../../../src/components/ui";

export default function BrowseScreen() {
  const [trees, setTrees] = useState<any[]>([]);

  useFocusEffect(
    useCallback(() => {
      void apiRequest<any[]>("/api/trees/featured").then(setTrees);
    }, []),
  );

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow="Browse" title="Featured public figures" subtitle="This investor build ships with six seeded public trees to show the browse and avatar surfaces without requiring live user creation every time." />
      </GlassCard>

      {trees.map((tree) => (
        <GlassCard key={tree.id}>
          <Text style={{ color: "#FDF6E3", fontSize: 24, fontFamily: "serif" }}>{tree.subject_name}</Text>
          <Text style={{ color: "#E9C46A" }}>{tree.figure_role}</Text>
          <Text style={{ color: "#C8B89A" }}>{tree.figure_bio}</Text>
          <Text style={{ color: "#7AAABB" }} onPress={() => router.push({ pathname: "/(tabs)/browse/[figureId]", params: { figureId: tree.id } })}>
            Open tree
          </Text>
        </GlassCard>
      ))}
    </Screen>
  );
}

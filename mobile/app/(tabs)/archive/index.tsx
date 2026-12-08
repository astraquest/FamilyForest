import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Film, Headphones, Sparkles } from "lucide-react-native";
import { resolveApiUrl } from "../../../src/api/client";
import { useMe } from "../../../src/api/hooks";
import { CATEGORIES } from "../../../src/domain/types";
import { useUiStore } from "../../../src/stores/ui";
import { Card, Chip, Label, PrimaryButton } from "../../../src/components/ui";
import { color, font } from "../../../src/theme/tokens";

function relativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ArchiveScreen() {
  const router = useRouter();
  const { data: me, isFetching, refetch } = useMe();
  const activeCategory = useUiStore((s) => s.archiveFilter);
  const setActiveCategory = useUiStore((s) => s.setArchiveFilter);

  if (!me) return null;

  const filtered =
    activeCategory === "All"
      ? me.stories
      : me.stories.filter((s) => s.category === activeCategory);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={() => void refetch()}
            tintColor={color.tealLight}
          />
        }
      >
        <View style={{ gap: 4 }}>
          <Text style={styles.title}>Archive</Text>
          <Text style={styles.sub}>
            Every story placed on its branch, ready to read, listen, or turn into chapters.
          </Text>
        </View>

        <PrimaryButton
          label="Create audiobook or video"
          onPress={() => router.push("/create")}
          icon={<Sparkles size={16} color="#132633" />}
        />

        {/* Category Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All" active={activeCategory === "All"} onPress={() => setActiveCategory("All")} />
          {CATEGORIES.map((cat) => (
            <Chip
              key={cat}
              label={cat}
              active={activeCategory === cat}
              onPress={() => setActiveCategory(cat)}
            />
          ))}
        </ScrollView>

        {/* Creations Shelf */}
        {me.creations.length > 0 ? (
          <Card style={{ gap: 10 }}>
            <Label>Your creations</Label>
            {me.creations.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/player/${item.id}`)}
                style={styles.creationRow}
              >
                <View style={styles.creationIcon}>
                  {item.type === "audio" ? (
                    <Headphones size={18} color={color.sand} />
                  ) : (
                    <Film size={18} color={color.sand} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.creationTitle}>{item.chapter}</Text>
                  <Text style={styles.creationMeta}>
                    {item.type} · {item.status} · {item.privacy}
                  </Text>
                </View>
              </Pressable>
            ))}
          </Card>
        ) : null}

        {/* Story list */}
        {filtered.length === 0 ? (
          <Card style={{ alignItems: "center", paddingVertical: 28, gap: 6 }}>
            <Text style={styles.emptyTitle}>No stories in {activeCategory} yet</Text>
            <Text style={styles.emptySub}>
              Add a memory from My Tree to start growing this chapter.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: 12 }}>
            {filtered.map((story) => (
              <Card
                key={story.id}
                onPress={() => router.push(`/(tabs)/archive/${story.id}`)}
                style={{ gap: 10 }}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {story.category ? <Chip label={story.category} active /> : null}
                    {story.status === "pending" || story.status === "processing" ? (
                      <Chip label="Processing" tone="warning" />
                    ) : story.status === "failed" ? (
                      <Chip label="Failed — retry" tone="coral" />
                    ) : null}
                  </View>
                  {story.photo_url ? (
                    <Image
                      source={{ uri: resolveApiUrl(story.photo_url) }}
                      style={styles.thumb}
                    />
                  ) : null}
                </View>

                <Text numberOfLines={2} style={styles.preview}>
                  {story.text}
                </Text>

                <View style={styles.rowBetween}>
                  <Text style={styles.meta}>{story.contributor_name}</Text>
                  <Text style={styles.meta}>{relativeDate(story.created_at)}</Text>
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 16, gap: 14, paddingBottom: 28 },
  title: { fontFamily: font.display, fontSize: 26, color: color.cream },
  sub: { fontFamily: font.ui, fontSize: 12, color: color.mutedLight },
  chips: { gap: 8, paddingVertical: 2 },
  creationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    padding: 12,
  },
  creationIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(42,157,143,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  creationTitle: { fontFamily: font.uiSemi, fontSize: 14, color: color.cream },
  creationMeta: {
    fontFamily: font.ui,
    fontSize: 12,
    color: color.mutedLight,
    textTransform: "capitalize",
  },
  emptyTitle: { fontFamily: font.display, fontSize: 19, color: color.cream },
  emptySub: { fontFamily: font.ui, fontSize: 13, color: color.mutedLight, textAlign: "center" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  thumb: { width: 42, height: 42, borderRadius: 10 },
  preview: { fontFamily: font.story, fontSize: 16, lineHeight: 24, color: color.cream },
  meta: { fontFamily: font.ui, fontSize: 12, color: color.mutedLight },
});

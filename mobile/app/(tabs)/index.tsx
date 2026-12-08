import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckCircle2, MessageCircle, Plus, Sparkles, UserPlus } from "lucide-react-native";
import { useMe } from "../../src/api/hooks";
import { getSpeciesInfo } from "../../src/domain/species";
import { getGrowthStage } from "../../src/domain/stage";
import type { Category } from "../../src/domain/types";
import { useUiStore } from "../../src/stores/ui";
import { TreeCanvas } from "../../src/components/tree/TreeCanvas";
import { Card, ErrorBanner, GhostButton, PrimaryButton } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

const SEGMENT_COLORS = [color.teal, color.sand, color.orange, color.tealLight, color.coral];

export default function HomeScreen() {
  const router = useRouter();
  const { data: me, isFetching, error, refetch } = useMe();
  const setArchiveFilter = useUiStore((s) => s.setArchiveFilter);

  if (error) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={{ padding: 20 }}>
          <ErrorBanner
            message={error instanceof Error ? error.message : "Could not load your tree."}
            onRetry={() => void refetch()}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!me?.tree) return null;

  const tree = me.tree;
  const speciesInfo = getSpeciesInfo(tree.species);
  const stage = getGrowthStage(tree.story_count);
  const activeMembers = me.members.filter((m) => !m.pending);
  const pendingStories = me.stories.filter(
    (s) => s.status === "pending" || s.status === "processing",
  ).length;

  const openCategory = (cat: Category) => {
    setArchiveFilter(cat);
    router.push("/(tabs)/archive");
  };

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
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{tree.subject_name}&apos;s Tree</Text>
            <Text style={styles.sub}>
              {speciesInfo.name} · <Text style={{ color: color.sand }}>{stage.label}</Text>
              {pendingStories > 0 ? (
                <Text style={{ color: color.tealLight }}> · Processing…</Text>
              ) : null}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/invite")}
            accessibilityRole="button"
            accessibilityLabel="Invite family members"
            style={styles.inviteBtn}
          >
            <UserPlus size={16} color={color.sand} />
            <Text style={styles.inviteText}>+ Invite</Text>
          </Pressable>
        </View>

        {/* Living Tree */}
        <Card style={{ alignItems: "center", paddingVertical: 18 }}>
          <TreeCanvas
            species={tree.species}
            storyCount={tree.story_count}
            isDry={me.streak.is_dry}
            interactive
            onSelectCategory={openCategory}
          />
        </Card>

        {/* Bottom Panel (rounded top) */}
        <View style={styles.panel}>
          {/* Stat tiles */}
          <View style={styles.statsRow}>
            <View style={styles.statTile}>
              <Text style={[styles.statVal, { color: color.sand }]}>{tree.story_count}</Text>
              <Text style={styles.statLbl}>STORIES</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={[styles.statVal, { color: color.tealLight }]}>{me.streak.current}</Text>
              <Text style={styles.statLbl}>STREAK</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={[styles.statVal, { color: color.cream }]}>{me.members.length}</Text>
              <Text style={styles.statLbl}>FAMILY</Text>
            </View>
          </View>

          {/* Dynamic Contribution Bar */}
          <View style={{ gap: 8 }}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionLabel}>FAMILY CONTRIBUTIONS</Text>
              <Text style={styles.sectionLabel}>{activeMembers.length} ACTIVE</Text>
            </View>
            <View style={styles.contribBar}>
              {activeMembers.map((member, idx) => (
                <View
                  key={member.id}
                  style={{
                    flex: Math.max(member.share_pct, activeMembers.length === 1 ? 100 : 6),
                    backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
                  }}
                />
              ))}
            </View>
            <View style={styles.legendRow}>
              {activeMembers.map((member, idx) => (
                <View key={member.id} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length] },
                    ]}
                  />
                  <Text style={styles.legendText}>
                    {member.name} ({member.share_pct}%)
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Daily Question / Watered Today */}
          {me.daily_question ? (
            me.daily_question.answered ? (
              <View style={styles.wateredCard}>
                <CheckCircle2 size={20} color={color.tealLight} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.wateredTitle}>WATERED TODAY</Text>
                  <Text style={styles.wateredDesc}>
                    Today&apos;s watering is complete. Add more stories anytime.
                  </Text>
                </View>
              </View>
            ) : (
              <Pressable
                onPress={() => router.push({ pathname: "/capture", params: { daily: "1" } })}
                style={styles.dailyCard}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Sparkles size={14} color={color.sand} />
                  <Text style={styles.dailyKicker}>
                    TODAY&apos;S QUESTION · {me.daily_question.category.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.dailyText}>“{me.daily_question.text}”</Text>
                <Text style={styles.dailyCta}>Tap to answer →</Text>
              </Pressable>
            )
          ) : null}

          {/* Primary Actions */}
          <View style={styles.actionsRow}>
            <PrimaryButton
              label="Add Story"
              onPress={() => router.push("/capture")}
              icon={<Plus size={16} color="#132633" />}
              style={{ flex: 1 }}
            />
            <GhostButton
              label="Chat Avatar"
              onPress={() => router.push("/chat")}
              icon={<MessageCircle size={16} color={color.sand} />}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 16, gap: 16, paddingBottom: 28 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { fontFamily: font.display, fontSize: 26, color: color.cream },
  sub: { fontFamily: font.uiSemi, fontSize: 12, color: color.mutedLight, marginTop: 2 },
  inviteBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  inviteText: { fontFamily: font.uiBold, fontSize: 12, color: color.sand },
  panel: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.surface,
    padding: 18,
    gap: 16,
  },
  statsRow: { flexDirection: "row", gap: 10 },
  statTile: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    padding: 12,
  },
  statVal: { fontFamily: font.display, fontSize: 24 },
  statLbl: {
    fontFamily: font.uiBold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: color.mutedLight,
    marginTop: 4,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between" },
  sectionLabel: {
    fontFamily: font.uiBold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: color.mutedLight,
  },
  contribBar: {
    height: 10,
    borderRadius: 99,
    overflow: "hidden",
    backgroundColor: color.bg,
    flexDirection: "row",
  },
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontFamily: font.ui, fontSize: 11, color: "#C8D8E0" },
  wateredCard: {
    borderRadius: 16,
    backgroundColor: "rgba(42,157,143,0.16)",
    borderWidth: 1,
    borderColor: "rgba(61,191,176,0.35)",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  wateredTitle: {
    fontFamily: font.uiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: color.tealLight,
  },
  wateredDesc: { fontFamily: font.ui, fontSize: 12, color: "#C8D8E0", marginTop: 2 },
  dailyCard: {
    borderRadius: 16,
    backgroundColor: "rgba(42,157,143,0.19)",
    borderWidth: 1,
    borderColor: "rgba(61,191,176,0.45)",
    padding: 14,
    gap: 6,
  },
  dailyKicker: {
    fontFamily: font.uiBold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: color.sand,
  },
  dailyText: { fontFamily: font.story, fontSize: 17, lineHeight: 25, color: color.cream },
  dailyCta: { fontFamily: font.uiSemi, fontSize: 12, color: color.tealLight },
  actionsRow: { flexDirection: "row", gap: 10 },
});

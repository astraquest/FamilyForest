import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAudioPlayer } from "expo-audio";
import { ArrowLeft, Pencil, Play, RotateCcw, Trash2 } from "lucide-react-native";
import { resolveApiUrl } from "../../../src/api/client";
import { useDeleteStory, useMe, useRetryStory, useUpdateStory } from "../../../src/api/hooks";
import {
  Card,
  Chip,
  ErrorBanner,
  Field,
  GhostButton,
  PrimaryButton,
} from "../../../src/components/ui";
import { color, font } from "../../../src/theme/tokens";

export default function StoryDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: me } = useMe();
  const updateStory = useUpdateStory();
  const retryStory = useRetryStory();
  const deleteStory = useDeleteStory();

  const story = me?.stories.find((s) => s.id === id) ?? null;
  const audioPlayer = useAudioPlayer(
    story?.audio_url ? { uri: resolveApiUrl(story.audio_url) } : null,
  );

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(story?.text ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!me?.tree || !story) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={{ padding: 20, gap: 16 }}>
          <GhostButton label="Back to Archive" onPress={() => router.back()} />
          <Text style={styles.empty}>Story not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const handleSaveEdit = async () => {
    setError(null);
    try {
      await updateStory.mutateAsync({
        treeId: me.tree!.id,
        storyId: story.id,
        text: draft,
        version: story.version,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save edit.");
    }
  };

  const handleDelete = async () => {
    setError(null);
    try {
      await deleteStory.mutateAsync({ treeId: me.tree!.id, storyId: story.id });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete story.");
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back to Archive</Text>
        </Pressable>

        <Card style={{ gap: 14 }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {story.category ? <Chip label={story.category} active /> : null}
              {story.status === "pending" || story.status === "processing" ? (
                <Chip label="Processing" tone="warning" />
              ) : story.status === "failed" ? (
                <Chip
                  label="Failed — retry"
                  tone="coral"
                  onPress={() =>
                    void retryStory.mutateAsync({ treeId: me.tree!.id, storyId: story.id })
                  }
                />
              ) : null}
            </View>
            <Text style={styles.meta}>{story.contributor_name}</Text>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          {story.photo_url ? (
            <Image
              source={{ uri: resolveApiUrl(story.photo_url) }}
              style={styles.photo}
              resizeMode="cover"
            />
          ) : null}

          {story.audio_url ? (
            <GhostButton
              label="Play voice recording"
              onPress={() => {
                audioPlayer.seekTo(0);
                audioPlayer.play();
              }}
              icon={<Play size={16} color={color.sand} />}
            />
          ) : null}

          {editing ? (
            <View style={{ gap: 12 }}>
              <Field
                label="Edit story"
                multiline
                maxLength={2000}
                value={draft}
                onChangeText={setDraft}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <PrimaryButton
                  label={updateStory.isPending ? "Saving..." : "Save"}
                  disabled={updateStory.isPending || !draft.trim()}
                  onPress={() => void handleSaveEdit()}
                  style={{ flex: 1 }}
                />
                <GhostButton
                  label="Cancel"
                  onPress={() => {
                    setEditing(false);
                    setError(null);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.storyText}>{story.text}</Text>
              <View style={styles.divider} />
              <View style={styles.actionRow}>
                <GhostButton
                  label="Edit"
                  onPress={() => {
                    setDraft(story.text);
                    setEditing(true);
                  }}
                  icon={<Pencil size={15} color={color.sand} />}
                />
                {story.status === "failed" ? (
                  <GhostButton
                    label="Retry"
                    onPress={() =>
                      void retryStory.mutateAsync({ treeId: me.tree!.id, storyId: story.id })
                    }
                    icon={<RotateCcw size={15} color={color.sand} />}
                  />
                ) : null}
                {!confirmDelete ? (
                  <Pressable onPress={() => setConfirmDelete(true)} style={styles.deleteBtn}>
                    <Trash2 size={16} color={color.coral} />
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                ) : (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Pressable onPress={() => void handleDelete()} style={styles.confirmDel}>
                      <Text style={{ fontFamily: font.uiBold, fontSize: 12, color: color.white }}>
                        Confirm
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => setConfirmDelete(false)} style={styles.cancelDel}>
                      <Text style={{ fontFamily: font.uiSemi, fontSize: 12, color: color.cream }}>
                        Cancel
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            </>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 16, gap: 14 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  empty: { fontFamily: font.display, fontSize: 20, color: color.cream },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  meta: { fontFamily: font.ui, fontSize: 12, color: color.mutedLight },
  photo: { width: "100%", height: 220, borderRadius: 14 },
  storyText: { fontFamily: font.story, fontSize: 18, lineHeight: 28, color: color.cream },
  divider: { height: 1, backgroundColor: "rgba(255,255,255,0.1)" },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
  },
  deleteBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  deleteText: { fontFamily: font.uiSemi, fontSize: 13, color: color.coral },
  confirmDel: {
    borderRadius: 10,
    backgroundColor: color.coral,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelDel: {
    borderRadius: 10,
    backgroundColor: color.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});

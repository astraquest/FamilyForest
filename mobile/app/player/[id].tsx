import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { ArrowLeft, Film, Headphones, Pause, Play, RotateCcw, RotateCw } from "lucide-react-native";
import { resolveApiUrl } from "../../src/api/client";
import { useMe, useUpdateCreationPrivacy } from "../../src/api/hooks";
import { Card, Chip, GhostButton, Label, PrivacyPicker } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function PlayerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: me } = useMe();
  const updatePrivacy = useUpdateCreationPrivacy();

  const creation = me?.creations.find((c) => c.id === id) ?? null;
  const player = useAudioPlayer(
    creation?.file_url ? { uri: resolveApiUrl(creation.file_url) } : null,
  );
  const status = useAudioPlayerStatus(player);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);

  if (!creation) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={{ padding: 20, gap: 14 }}>
          <GhostButton label="Back to Archive" onPress={() => router.back()} />
          <Text style={styles.title}>Creation not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const duration = status.duration || creation.duration_sec || 0;
  const currentTime = status.currentTime || 0;
  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const togglePlay = () => {
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  const seekBy = (delta: number) => {
    const next = Math.min(duration, Math.max(0, currentTime + delta));
    player.seekTo(next);
  };

  const cycleSpeed = () => {
    const next: 1 | 1.25 | 1.5 = speed === 1 ? 1.25 : speed === 1.25 ? 1.5 : 1;
    setSpeed(next);
    player.setPlaybackRate(next);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back to Archive</Text>
        </Pressable>

        <Card style={{ gap: 18 }}>
          {creation.type === "audio" ? (
            <View style={{ alignItems: "center", gap: 10 }}>
              <LinearGradient
                colors={[color.sand, color.teal, color.tabBg]}
                style={styles.coverArt}
              >
                <Headphones size={46} color={color.cream} />
              </LinearGradient>
              <Label>Audiobook · {creation.length}</Label>
              <Text style={styles.title}>{creation.chapter}</Text>
            </View>
          ) : (
            <View style={styles.videoFrame}>
              <View style={styles.rowBetween}>
                <Chip label={`Video · ${creation.length}`} active />
                <Film size={18} color={color.sand} />
              </View>
              <Text style={styles.title}>{creation.chapter}</Text>
              <Text style={styles.caption}>
                {creation.transcript?.slice(0, 180) || "Story film narration ready."}
              </Text>
            </View>
          )}

          {/* Real expo-audio playback controls */}
          <View style={styles.controlsBox}>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${pct}%` }]} />
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
              <Text style={styles.timeText}>{formatTime(duration)}</Text>
            </View>

            <View style={styles.buttonsRow}>
              <Pressable
                accessibilityLabel="Rewind 15 seconds"
                onPress={() => seekBy(-15)}
                style={styles.smallCtrl}
              >
                <RotateCcw size={16} color={color.cream} />
                <Text style={styles.ctrlLbl}>15s</Text>
              </Pressable>

              <Pressable
                accessibilityLabel={status.playing ? "Pause" : "Play"}
                onPress={togglePlay}
                style={styles.playCtrl}
              >
                {status.playing ? (
                  <Pause size={24} color="#132633" />
                ) : (
                  <Play size={24} color="#132633" />
                )}
              </Pressable>

              <Pressable
                accessibilityLabel="Forward 15 seconds"
                onPress={() => seekBy(15)}
                style={styles.smallCtrl}
              >
                <Text style={styles.ctrlLbl}>15s</Text>
                <RotateCw size={16} color={color.cream} />
              </Pressable>

              <Pressable
                accessibilityLabel="Change playback speed"
                onPress={cycleSpeed}
                style={styles.speedCtrl}
              >
                <Text style={styles.speedLbl}>{speed}×</Text>
              </Pressable>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={styles.sectionLbl}>PRIVACY SETTING</Text>
            <PrivacyPicker
              value={creation.privacy}
              onChange={(next) =>
                void updatePrivacy.mutateAsync({ creationId: creation.id, privacy: next })
              }
            />
          </View>

          {creation.transcript ? (
            <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)" }}>
              <Label>Chapter transcript</Label>
              <Text style={styles.transcript}>{creation.transcript}</Text>
            </View>
          ) : null}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  coverArt: {
    width: 148,
    height: 148,
    borderRadius: 74,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(233,196,106,0.65)",
  },
  title: { fontFamily: font.display, fontSize: 26, color: color.cream, textAlign: "center" },
  videoFrame: {
    borderRadius: 16,
    backgroundColor: color.tabBg,
    borderWidth: 1,
    borderColor: color.sheetBorder,
    padding: 18,
    gap: 12,
  },
  caption: { fontFamily: font.story, fontSize: 16, lineHeight: 24, color: color.cream },
  controlsBox: {
    borderRadius: 16,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    padding: 14,
    gap: 10,
  },
  barTrack: { height: 6, borderRadius: 99, backgroundColor: color.surface, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: color.tealLight },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  timeText: { fontFamily: font.uiSemi, fontSize: 11, color: color.mutedLight },
  buttonsRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, paddingTop: 4 },
  smallCtrl: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ctrlLbl: { fontFamily: font.uiSemi, fontSize: 12, color: color.cream },
  playCtrl: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: color.tealLight,
    alignItems: "center",
    justifyContent: "center",
  },
  speedCtrl: {
    minHeight: 44,
    minWidth: 52,
    borderRadius: 22,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.ghostBorder,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  speedLbl: { fontFamily: font.uiBold, fontSize: 12, color: color.sand },
  sectionLbl: { fontFamily: font.uiBold, fontSize: 11, letterSpacing: 0.9, color: color.mutedLight },
  transcript: { fontFamily: font.story, fontSize: 16, lineHeight: 25, color: "#C8D8E0" },
});

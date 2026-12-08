import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Crypto from "expo-crypto";
import { ArrowLeft, CheckCircle2, Film, Headphones, Play, Sparkles } from "lucide-react-native";
import { useGenerateCreation, useMe, useUpdateCreationPrivacy } from "../src/api/hooks";
import type { Privacy } from "../src/domain/types";
import {
  Card,
  Chip,
  ErrorBanner,
  GhostButton,
  Label,
  PrimaryButton,
  PrivacyPicker,
} from "../src/components/ui";
import { color, font } from "../src/theme/tokens";

const CHAPTERS = [
  "Full Life Story",
  "Early Childhood",
  "School Years",
  "Career Beginnings",
  "Marriage & Family",
  "Greatest Achievements",
  "Later Years & Wisdom",
  "Final Legacy",
] as const;

const LENGTHS = [
  { id: "short", label: "Short", desc: "~5 min · concise highlight chapter" },
  { id: "medium", label: "Medium", desc: "~15 min · rich narrative arc" },
  { id: "long", label: "Long", desc: "30+ min · deep archival chronicle" },
] as const;

export default function CreateScreen() {
  const router = useRouter();
  const { data: me } = useMe();
  const generateCreation = useGenerateCreation();
  const updatePrivacy = useUpdateCreationPrivacy();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [format, setFormat] = useState<"audio" | "video">("audio");
  const [chapter, setChapter] = useState<string>("Full Life Story");
  const [length, setLength] = useState<"short" | "medium" | "long">("short");
  const [privacy, setPrivacy] = useState<Privacy>("family");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const completedCount = useMemo(
    () => (me?.stories ?? []).filter((s) => s.status === "complete").length,
    [me?.stories],
  );

  const activeCreation = useMemo(
    () => (activeId ? me?.creations.find((c) => c.id === activeId) ?? null : null),
    [activeId, me?.creations],
  );

  if (!me?.tree) return null;

  const audioExhausted = me.usage.audio_used_this_month >= me.usage.audio_limit;
  const videoExhausted = me.usage.video_used_this_month >= me.usage.video_limit;
  const exhausted = format === "audio" ? audioExhausted : videoExhausted;

  const handleStart = async () => {
    setError(null);
    try {
      const res = await generateCreation.mutateAsync({
        treeId: me.tree!.id,
        type: format,
        chapter,
        length,
        privacy,
        idempotency_key: Crypto.randomUUID(),
      });
      setActiveId(res.creation.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start creation.");
    }
  };

  if (activeCreation) {
    const isFinished = activeCreation.status === "completed";
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <Card style={{ alignItems: "center", gap: 14, paddingVertical: 28 }}>
            {isFinished ? (
              <CheckCircle2 size={42} color={color.tealLight} />
            ) : (
              <ActivityIndicator size="large" color={color.sand} />
            )}
            <Label>
              {isFinished
                ? "Creation ready"
                : activeCreation.stage_label || "Gathering stories"}
            </Label>
            <Text style={styles.title}>{activeCreation.chapter}</Text>
            <Text style={styles.subCenter}>
              {isFinished
                ? `Your ${activeCreation.type === "audio" ? "audiobook" : "video"} is ready to play.`
                : `Weaving ${activeCreation.story_count_used ?? completedCount} completed stories…`}
            </Text>

            {isFinished ? (
              <View style={{ width: "100%", gap: 14, paddingTop: 8 }}>
                <PrivacyPicker
                  value={activeCreation.privacy}
                  onChange={(next) =>
                    void updatePrivacy.mutateAsync({ creationId: activeCreation.id, privacy: next })
                  }
                />
                <PrimaryButton
                  label="Play now"
                  onPress={() => router.replace(`/player/${activeCreation.id}`)}
                  icon={<Play size={16} color="#132633" />}
                />
                <GhostButton label="Done" onPress={() => router.replace("/(tabs)/archive")} />
              </View>
            ) : (
              <GhostButton label="Back to Archive" onPress={() => router.replace("/(tabs)/archive")} />
            )}
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              setError(null);
              if (step === 1) router.back();
              else setStep((s) => (s - 1) as 1 | 2 | 3);
            }}
            style={styles.backBtn}
          >
            <ArrowLeft size={18} color={color.mutedLight} />
            <Text style={styles.backText}>{step === 1 ? "Archive" : "Back"}</Text>
          </Pressable>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {[1, 2, 3, 4].map((n) => (
              <View
                key={n}
                style={[
                  styles.dot,
                  n === step
                    ? { width: 24, backgroundColor: color.tealLight }
                    : n < step
                      ? { width: 8, backgroundColor: color.sand }
                      : { width: 8, backgroundColor: color.surface },
                ]}
              />
            ))}
          </View>
        </View>

        {error ? <ErrorBanner message={error} /> : null}

        {step === 1 ? (
          <Card style={{ gap: 14 }}>
            <Label>Step 1 · Format</Label>
            <Text style={styles.title}>What would you like to create?</Text>
            <Card selected={format === "audio"} onPress={() => setFormat("audio")} style={{ gap: 8 }}>
              <View style={styles.topRow}>
                <Headphones size={22} color={color.tealLight} />
                <Chip
                  label={`${me.usage.audio_used_this_month}/${me.usage.audio_limit} used`}
                  tone={audioExhausted ? "coral" : "default"}
                />
              </View>
              <Text style={styles.cardTitle}>Audiobook</Text>
              <Text style={styles.sub}>Spoken narration woven from documented memories.</Text>
              {audioExhausted ? (
                <Text style={styles.resetText}>Resets on {me.usage.resets_on}</Text>
              ) : null}
            </Card>
            <Card selected={format === "video"} onPress={() => setFormat("video")} style={{ gap: 8 }}>
              <View style={styles.topRow}>
                <Film size={22} color={color.sand} />
                <Chip
                  label={`${me.usage.video_used_this_month}/${me.usage.video_limit} used`}
                  tone={videoExhausted ? "coral" : "default"}
                />
              </View>
              <Text style={styles.cardTitle}>Video</Text>
              <Text style={styles.sub}>Captioned story film combining photos and narration.</Text>
              {videoExhausted ? (
                <Text style={styles.resetText}>Resets on {me.usage.resets_on}</Text>
              ) : null}
            </Card>
            <PrimaryButton
              label={exhausted ? `Resets on ${me.usage.resets_on}` : "Choose chapter"}
              disabled={exhausted}
              onPress={() => setStep(2)}
            />
          </Card>
        ) : null}

        {step === 2 ? (
          <Card style={{ gap: 14 }}>
            <View style={styles.topRow}>
              <Label>Step 2 · Chapter</Label>
              <Chip label={`Using ${completedCount} completed stories`} active />
            </View>
            <Text style={styles.title}>Pick a life chapter</Text>
            <View style={{ gap: 8 }}>
              {CHAPTERS.map((ch) => (
                <Card key={ch} selected={chapter === ch} onPress={() => setChapter(ch)}>
                  <Text style={styles.cardTitle}>{ch}</Text>
                </Card>
              ))}
            </View>
            <PrimaryButton
              label="Choose length"
              disabled={completedCount === 0}
              onPress={() => setStep(3)}
            />
          </Card>
        ) : null}

        {step === 3 ? (
          <Card style={{ gap: 14 }}>
            <Label>Step 3 · Length</Label>
            <Text style={styles.title}>How long should it be?</Text>
            {LENGTHS.map((opt) => (
              <Card key={opt.id} selected={length === opt.id} onPress={() => setLength(opt.id)}>
                <Text style={styles.cardTitle}>{opt.label}</Text>
                <Text style={styles.sub}>{opt.desc}</Text>
              </Card>
            ))}
            <PrimaryButton label="Review & privacy" onPress={() => setStep(4)} />
          </Card>
        ) : null}

        {step === 4 ? (
          <Card style={{ gap: 14 }}>
            <Label>Step 4 · Review</Label>
            <Text style={styles.title}>Ready to create</Text>
            <View style={styles.summary}>
              <Text style={styles.sub}>
                Format: {format === "audio" ? "Audiobook" : "Video"}
              </Text>
              <Text style={styles.sub}>Chapter: {chapter}</Text>
              <Text style={styles.sub}>Length: {length}</Text>
              <Text style={[styles.sub, { color: color.sand }]}>
                Using {completedCount} completed stories
              </Text>
            </View>
            <PrivacyPicker value={privacy} onChange={setPrivacy} />
            <PrimaryButton
              label={generateCreation.isPending ? "Starting creation..." : "Create"}
              disabled={generateCreation.isPending}
              onPress={() => void handleStart()}
              icon={<Sparkles size={16} color="#132633" />}
            />
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  dot: { height: 8, borderRadius: 99 },
  title: { fontFamily: font.display, fontSize: 24, color: color.cream },
  cardTitle: { fontFamily: font.display, fontSize: 18, color: color.cream },
  sub: { fontFamily: font.ui, fontSize: 13, color: "#C8D8E0" },
  subCenter: { fontFamily: font.ui, fontSize: 13, color: "#C8D8E0", textAlign: "center" },
  resetText: { fontFamily: font.uiSemi, fontSize: 12, color: "#FFD5C9" },
  summary: {
    borderRadius: 14,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    padding: 14,
    gap: 6,
  },
});

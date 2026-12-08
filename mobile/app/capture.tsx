import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioRecorder,
} from "expo-audio";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Mic,
  Play,
  Square,
  Trash2,
} from "lucide-react-native";
import { uploadMediaUri, useCreateStory, useMe } from "../src/api/hooks";
import { FIXED_CAPTURE_CARDS } from "../src/domain/categories";
import {
  Card,
  Chip,
  ErrorBanner,
  Field,
  GhostButton,
  PrimaryButton,
  Waveform,
} from "../src/components/ui";
import { color, font } from "../src/theme/tokens";

export default function CaptureScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ daily?: string }>();
  const { data: me } = useMe();
  const createStory = useCreateStory();

  const dailyQuestion = me?.daily_question ?? null;
  const [useDaily, setUseDaily] = useState(
    params.daily === "1" && Boolean(dailyQuestion && !dailyQuestion.answered),
  );
  const [cardIdx, setCardIdx] = useState(0);
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [text, setText] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const previewPlayer = useAudioPlayer(audioUri ? { uri: audioUri } : null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  if (!me?.tree) return null;

  const activeCard = FIXED_CAPTURE_CARDS[cardIdx];
  const hasContent = text.trim().length > 0 || Boolean(audioUri);

  const toggleRecord = async () => {
    setError(null);
    if (recording) {
      await recorder.stop();
      setRecording(false);
      if (recorder.uri) setAudioUri(recorder.uri);
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError("Microphone permission is required for voice stories.");
      return;
    }
    setElapsedSec(0);
    await recorder.prepareToRecordAsync();
    recorder.record();
    setRecording(true);
  };

  const pickPhoto = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Photo library permission is required to attach a photo.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.9,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setPhotoUri(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!me.tree || !hasContent) return;
    setError(null);
    setSaving(true);
    try {
      let photoUrl: string | undefined;
      if (photoUri) {
        photoUrl = await uploadMediaUri(photoUri, "photo");
      }
      let audioUrl: string | undefined;
      if (audioUri) {
        audioUrl = await uploadMediaUri(audioUri, "voice", "audio/m4a");
      }

      await createStory.mutateAsync({
        treeId: me.tree.id,
        text: text.trim(),
        category: useDaily && dailyQuestion ? dailyQuestion.category : activeCard.tag,
        type: audioUrl ? "voice" : "text",
        photo_url: photoUrl,
        audio_url: audioUrl,
        prompt_id: useDaily && dailyQuestion ? dailyQuestion.id : null,
      });

      router.replace("/capture-done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save story.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back to My Tree</Text>
        </Pressable>

        {/* Prompt Card */}
        <Card style={{ gap: 12 }}>
          {useDaily && dailyQuestion ? (
            <>
              <View style={styles.rowBetween}>
                <Chip label={`Today · ${dailyQuestion.category}`} active />
                <Pressable onPress={() => setUseDaily(false)}>
                  <Text style={styles.linkText}>Browse cards</Text>
                </Pressable>
              </View>
              <Text style={styles.heading}>Today&apos;s watering question</Text>
              <Text style={styles.prompt}>“{dailyQuestion.text}”</Text>
            </>
          ) : (
            <>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {FIXED_CAPTURE_CARDS.map((c, idx) => (
                    <View
                      key={c.id}
                      style={[
                        styles.dot,
                        idx === cardIdx ? styles.dotActive : styles.dotIdle,
                      ]}
                    />
                  ))}
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    accessibilityLabel="Previous prompt card"
                    onPress={() =>
                      setCardIdx((i) => (i === 0 ? FIXED_CAPTURE_CARDS.length - 1 : i - 1))
                    }
                    style={styles.navCircle}
                  >
                    <ChevronLeft size={18} color={color.cream} />
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Next prompt card"
                    onPress={() => setCardIdx((i) => (i + 1) % FIXED_CAPTURE_CARDS.length)}
                    style={styles.navCircle}
                  >
                    <ChevronRight size={18} color={color.cream} />
                  </Pressable>
                </View>
              </View>
              <Text style={styles.heading}>{activeCard.title}</Text>
              <Text style={styles.prompt}>{activeCard.prompt}</Text>
            </>
          )}
        </Card>

        {/* Form Card */}
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Text" active={mode === "text"} onPress={() => setMode("text")} />
            <Chip label="Voice" active={mode === "voice"} onPress={() => setMode("voice")} />
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          {mode === "voice" ? (
            <View style={styles.voiceBox}>
              <Waveform active={recording} />
              <Text style={styles.timer}>
                {recording
                  ? `Recording · 00:${String(elapsedSec).padStart(2, "0")}`
                  : audioUri
                    ? "Voice clip ready"
                    : "Tap to record a voice story"}
              </Text>
              <PrimaryButton
                label={recording ? "Stop recording" : audioUri ? "Re-record" : "Record voice"}
                onPress={() => void toggleRecord()}
                icon={recording ? <Square size={16} color="#132633" /> : <Mic size={16} color="#132633" />}
                style={{ width: "100%" }}
              />
              {audioUri ? (
                <GhostButton
                  label="Preview recording"
                  onPress={() => {
                    previewPlayer.seekTo(0);
                    previewPlayer.play();
                  }}
                  icon={<Play size={16} color={color.sand} />}
                  style={{ width: "100%" }}
                />
              ) : null}
            </View>
          ) : null}

          <Field
            label={mode === "voice" ? "Written notes (optional)" : "Your memory"}
            multiline
            maxLength={2000}
            value={text}
            onChangeText={setText}
            placeholder="Write the memory in your own words…"
          />

          <View style={styles.rowBetween}>
            <GhostButton
              label={photoUri ? "Change photo" : "Add photo"}
              onPress={() => void pickPhoto()}
              icon={<ImagePlus size={16} color={color.sand} />}
            />
            {photoUri ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Image source={{ uri: photoUri }} style={styles.thumb} />
                <Pressable
                  accessibilityLabel="Remove attached photo"
                  onPress={() => setPhotoUri(null)}
                  style={styles.removePhoto}
                >
                  <Trash2 size={16} color={color.coral} />
                </Pressable>
              </View>
            ) : null}
          </View>

          <Text style={styles.branchNote}>
            We place your story on the right branch automatically.
          </Text>

          <PrimaryButton
            label={saving ? "Saving story..." : "Save story"}
            disabled={saving || !hasContent}
            onPress={() => void handleSave()}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  linkText: { fontFamily: font.uiSemi, fontSize: 12, color: color.mutedLight },
  dot: { height: 8, borderRadius: 99 },
  dotActive: { width: 24, backgroundColor: color.tealLight },
  dotIdle: { width: 8, backgroundColor: color.surface },
  navCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { fontFamily: font.display, fontSize: 22, color: color.cream },
  prompt: { fontFamily: font.story, fontSize: 17, lineHeight: 26, color: color.sand },
  voiceBox: {
    borderRadius: 16,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    padding: 16,
    alignItems: "center",
    gap: 12,
  },
  timer: { fontFamily: font.uiSemi, fontSize: 12, color: color.sand },
  thumb: { width: 46, height: 46, borderRadius: 10 },
  removePhoto: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(231,111,81,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  branchNote: { fontFamily: font.ui, fontSize: 12, color: color.mutedLight },
});

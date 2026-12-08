import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioRecorder,
} from "expo-audio";
import { ArrowLeft, Mic, Play, Sprout, Square } from "lucide-react-native";
import { uploadMediaUri, useCreateStory, useCreateTree } from "../../src/api/hooks";
import { useOnboardingStore } from "../../src/stores/onboarding";
import {
  Card,
  Chip,
  ErrorBanner,
  Field,
  GhostButton,
  Label,
  PrimaryButton,
  ProgressBar,
  Waveform,
} from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function FirstSeedScreen() {
  const router = useRouter();
  const draft = useOnboardingStore();
  const createTree = useCreateTree();
  const createStory = useCreateStory();

  const [seedMode, setSeedMode] = useState<"text" | "voice">("text");
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const previewPlayer = useAudioPlayer(recordedUri ? { uri: recordedUri } : null);

  const toggleRecord = async () => {
    setError(null);
    if (recording) {
      await recorder.stop();
      setRecording(false);
      if (recorder.uri) setRecordedUri(recorder.uri);
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError("Microphone permission is required for voice stories. Switch to Text anytime.");
      return;
    }
    await recorder.prepareToRecordAsync();
    recorder.record();
    setRecording(true);
  };

  const handlePlant = async () => {
    setError(null);
    if (seedMode === "text" && text.trim().length < 5) {
      setError("Write at least one sentence describing this person.");
      return;
    }
    if (seedMode === "voice" && !recordedUri && text.trim().length < 5) {
      setError("Record a voice note or write a sentence to plant your first seed.");
      return;
    }

    setSubmitting(true);
    try {
      const tree = await createTree.mutateAsync({
        subject_name: draft.subject_name,
        nickname: draft.nickname || undefined,
        dob: draft.dob || undefined,
        species: draft.species,
        mode: draft.mode,
        alive: draft.alive,
      });

      let audioUrl: string | undefined;
      if (recordedUri) {
        audioUrl = await uploadMediaUri(recordedUri, "voice", "audio/m4a");
      }

      await createStory.mutateAsync({
        treeId: tree.id,
        text: text.trim(),
        type: audioUrl ? "voice" : "text",
        audio_url: audioUrl,
      });

      router.replace("/(onboarding)/sprout");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not plant tree.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <ProgressBar step={4} total={5} />

        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Card style={{ gap: 16 }}>
          <View style={{ gap: 6 }}>
            <Label>First seed</Label>
            <Text style={styles.heading}>Plant the first memory</Text>
            <Text style={styles.prompt}>
              “In one sentence, describe {draft.subject_name || "them"} to someone who has never met them.”
            </Text>
          </View>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Chip label="Write" active={seedMode === "text"} onPress={() => setSeedMode("text")} />
            <Chip label="Voice" active={seedMode === "voice"} onPress={() => setSeedMode("voice")} />
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          {seedMode === "voice" ? (
            <View style={styles.voiceBox}>
              <Waveform active={recording} />
              <PrimaryButton
                label={
                  recording ? "Stop recording" : recordedUri ? "Re-record voice" : "Start recording"
                }
                onPress={() => void toggleRecord()}
                icon={recording ? <Square size={16} color="#132633" /> : <Mic size={16} color="#132633" />}
                style={{ width: "100%" }}
              />
              {recordedUri ? (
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
            label={seedMode === "voice" ? "Optional written note" : "Your sentence"}
            multiline
            maxLength={2000}
            value={text}
            onChangeText={setText}
            placeholder="He woke before dawn to tend the garden and always greeted every neighbour by name..."
          />

          <PrimaryButton
            label={submitting ? "Planting your seed..." : "Plant first seed"}
            disabled={submitting}
            onPress={() => void handlePlant()}
            icon={<Sprout size={16} color="#132633" />}
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 20, gap: 16 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  heading: { fontFamily: font.display, fontSize: 26, color: color.cream },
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
});

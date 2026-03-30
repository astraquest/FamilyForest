import { useMemo, useState } from "react";
import { Alert, Text } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, router } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { useAuthStore } from "../../../src/stores/authStore";
import { questionCards } from "../../../src/theme";
import { Button, Field, GlassCard, Pill, Screen, SectionTitle } from "../../../src/components/ui";

export default function CaptureScreen() {
  const params = useLocalSearchParams<{ treeId?: string; questionTag?: string }>();
  const currentTreeId = useAuthStore((state) => state.currentTreeId);
  const treeId = params.treeId ?? currentTreeId ?? "";
  const initialIndex = useMemo(
    () => Math.max(0, questionCards.findIndex((card) => card.tag === params.questionTag)),
    [params.questionTag],
  );
  const [cardIndex, setCardIndex] = useState(initialIndex);
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [content, setContent] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoLabel, setPhotoLabel] = useState<string | null>(null);
  const currentCard = questionCards[cardIndex];

  async function attachPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
    });

    if (!result.canceled) {
      setPhotoUri(result.assets[0]?.uri ?? null);
      setPhotoLabel(result.assets[0]?.fileName ?? "Attached photo");
    }
  }

  async function submitStory() {
    try {
      const storyText =
        mode === "voice"
          ? `Mock voice capture: ${content || `A spoken reflection about ${currentCard.title.toLowerCase()}.`}`
          : content;
      const form = new FormData();
      form.append("title", currentCard.title);
      form.append("content_text", storyText);
      form.append("content_type", mode);
      form.append("question_tag", currentCard.tag);
      if (photoUri) {
        form.append("photos", {
          uri: photoUri,
          name: photoLabel ?? "story-photo.jpg",
          type: "image/jpeg",
        } as any);
      }

      await apiRequest(`/api/trees/${treeId}/stories`, {
        method: "POST",
        body: form,
      });

      router.replace("/(tabs)/story-done");
    } catch (error) {
      Alert.alert("Could not save story", error instanceof Error ? error.message : "Please try again.");
    }
  }

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow="Capture" title={currentCard.title} subtitle="The system classifies the story automatically and only complete stories reach chat, search, and public views." />
        <Text style={{ color: currentCard.color, fontSize: 22 }}>{currentCard.icon}</Text>
        <Pill label={`Card ${cardIndex + 1} of ${questionCards.length}`} active />
        <Button label="Previous" secondary onPress={() => setCardIndex((value) => (value === 0 ? questionCards.length - 1 : value - 1))} />
        <Button label="Next" secondary onPress={() => setCardIndex((value) => (value + 1) % questionCards.length)} />
      </GlassCard>

      <GlassCard>
        <Button label={mode === "text" ? "Text mode" : "Voice mode"} secondary onPress={() => setMode((value) => (value === "text" ? "voice" : "text"))} />
        <Field
          label={mode === "text" ? "Write the memory" : "Voice capture note"}
          multiline
          value={content}
          onChangeText={setContent}
          placeholder={mode === "text" ? "Tell the story in their own words." : "Describe the voice clip or leave blank for the mock transcript."}
        />
        <Button label={photoLabel ? `Photo: ${photoLabel}` : "Attach Photo"} secondary onPress={attachPhoto} />
        <Button label={mode === "voice" ? "Save mock voice story" : "Save story"} onPress={submitStory} />
      </GlassCard>
    </Screen>
  );
}

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { useOnboardingStore } from "../../src/stores/onboarding";
import {
  Card,
  ErrorBanner,
  Field,
  Label,
  PrimaryButton,
  ProgressBar,
  Toggle,
} from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function AboutScreen() {
  const router = useRouter();
  const draft = useOnboardingStore();
  const [name, setName] = useState(draft.subject_name);
  const [nickname, setNickname] = useState(draft.nickname);
  const [dob, setDob] = useState(draft.dob);
  const [alive, setAlive] = useState(draft.alive);
  const [error, setError] = useState<string | null>(null);

  const handleNext = () => {
    if (name.trim().length < 2) {
      setError("Please enter their name (at least 2 characters).");
      return;
    }
    setError(null);
    draft.setAbout({
      subject_name: name.trim(),
      nickname: nickname.trim(),
      dob: dob.trim(),
      alive,
    });
    router.push("/(onboarding)/species");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <ProgressBar step={2} total={5} />

        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Card style={{ gap: 16 }}>
          <View style={{ gap: 4 }}>
            <Label>About them</Label>
            <Text style={styles.heading}>Who stands at the heart of this tree?</Text>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          <Field
            label="Full name (required)"
            value={name}
            onChangeText={setName}
            textContentType="name"
            placeholder="Babu Kamau"
          />
          <Field
            label="Nickname (optional)"
            value={nickname}
            onChangeText={setNickname}
            placeholder="Babu"
          />
          <Field
            label="Date of birth (optional)"
            value={dob}
            onChangeText={setDob}
            placeholder="YYYY-MM-DD"
          />
          <View style={styles.toggleBox}>
            <Toggle
              label="Still with us?"
              description="Shapes daily questions in present or remembered tense."
              value={alive}
              onValueChange={setAlive}
            />
          </View>

          <PrimaryButton label="Choose a species" onPress={handleNext} />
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
  toggleBox: {
    borderRadius: 14,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    paddingHorizontal: 14,
  },
});

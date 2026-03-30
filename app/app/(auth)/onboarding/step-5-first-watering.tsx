import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { useAuthStore } from "../../../src/stores/authStore";
import { useUIStore } from "../../../src/stores/uiStore";
import { Button, Field, GlassCard, Screen, SectionTitle } from "../../../src/components/ui";
import { API_URL } from "../../../src/lib/config";

type ProfileResponse = {
  id: string;
  phone?: string | null;
  email: string | null;
  full_name: string;
  avatar_url: string | null;
  avatar_uploaded_at: string | null;
  voice_sample_url?: string | null;
  currency?: string;
  country_code: string;
  timezone_offset: number;
  ai_visual_consent: boolean;
  subscription_status: string;
  subscription_plan?: string;
  is_demo_unlocked: boolean;
};

async function uploadAvatar(accessToken: string, avatarUri: string) {
  const form = new FormData();
  form.append("file", {
    uri: avatarUri,
    name: "avatar.jpg",
    type: "image/jpeg",
  } as any);

  const response = await fetch(`${API_URL}/api/profile/avatar`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: form,
  });

  const payload = await response.json();
  if (!response.ok || !payload.success) {
    throw new Error(payload.error?.message ?? "Avatar upload failed.");
  }

  return payload.data as ProfileResponse;
}

export default function OnboardingFirstWatering() {
  const onboarding = useUIStore((state) => state.onboarding);
  const updateOnboarding = useUIStore((state) => state.updateOnboarding);
  const resetOnboarding = useUIStore((state) => state.resetOnboarding);
  const [submitting, setSubmitting] = useState(false);

  async function finishOnboarding() {
    try {
      setSubmitting(true);

      const profile = await apiRequest<ProfileResponse>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: onboarding.accountFullName || useAuthStore.getState().user?.full_name,
          country_code: onboarding.countryCode,
          timezone_offset: Number(onboarding.timezoneOffset || 3),
          ai_visual_consent: onboarding.aiVisualConsent,
        }),
      });

      let nextProfile = profile;
      const accessToken = useAuthStore.getState().accessToken;
      if (onboarding.avatarUri && accessToken) {
        nextProfile = await uploadAvatar(accessToken, onboarding.avatarUri);
      }

      const tree = await apiRequest<any>("/api/trees", {
        method: "POST",
        body: JSON.stringify({
          subject_name: onboarding.subjectName,
          subject_nickname: onboarding.nickname || null,
          subject_birth_country: onboarding.birthCountry,
          subject_current_country: onboarding.currentCountry,
          subject_is_living: onboarding.isLiving,
          tree_mode: onboarding.whoFor === "myself" ? "autobiography" : onboarding.whoFor === "my_family" ? "family_forest" : "biography",
          tree_species: onboarding.treeSpecies,
          is_public: false,
        }),
      });

      await apiRequest(`/api/trees/${tree.id}/stories`, {
        method: "POST",
        body: JSON.stringify({
          title: "First watering",
          content_text:
            onboarding.firstMemory ||
            `This first memory marks the beginning of ${onboarding.subjectName}'s Family Forest.`,
          content_type: "text",
          question_tag: "Family",
        }),
      });

      useAuthStore.getState().setUser(nextProfile);
      useAuthStore.getState().setCurrentTreeId(tree.id);
      resetOnboarding();
      router.replace("/(tabs)/story-done");
    } catch (error) {
      Alert.alert("Could not finish onboarding", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <GlassCard style={{ marginTop: 28 }}>
        <SectionTitle
          eyebrow="Step 5"
          title="First watering"
          subtitle={`Give ${onboarding.subjectName || "this person"} one first memory so the tree can sprout immediately.`}
        />
        <Field
          label="First memory"
          multiline
          value={onboarding.firstMemory}
          onChangeText={(firstMemory) => updateOnboarding({ firstMemory })}
          placeholder="Tell us about a memory worth preserving."
        />
        <Button label={submitting ? "Planting..." : "Create my tree"} onPress={finishOnboarding} />
      </GlassCard>
    </Screen>
  );
}

import { useEffect, useState } from "react";
import { Alert, Text } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { apiRequest } from "../../src/lib/api";
import { useAuthStore } from "../../src/stores/authStore";
import { useUIStore } from "../../src/stores/uiStore";
import { Button, Field, GlassCard, Pill, Screen, SectionTitle } from "../../src/components/ui";
import { getDeviceId } from "../../src/lib/device";

type AuthResponse = {
  access_token: string;
  refresh_token: string;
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

export default function RegisterScreen() {
  const params = useLocalSearchParams<{ mode?: string; demo?: string }>();
  const [mode, setMode] = useState<"login" | "register">(params.mode === "login" ? "login" : "register");
  const [fullName, setFullName] = useState("Demo Owner");
  const [email, setEmail] = useState("demo@familyforest.app");
  const [password, setPassword] = useState("Demo123456");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (params.demo === "1") {
      setMode("login");
    }
  }, [params.demo]);

  async function loadTreesAndRoute() {
    const trees = await apiRequest<any[]>("/api/trees");
    const ownedTree = trees.find((tree) => !tree.is_public && !tree.is_featured) ?? trees[0];
    if (ownedTree) {
      useAuthStore.getState().setCurrentTreeId(ownedTree.id);
      router.replace("/(tabs)/home");
      return;
    }

    router.replace("/(auth)/onboarding/step-1-who-for");
  }

  async function onSubmit() {
    try {
      setSubmitting(true);
      const deviceId = await getDeviceId();
      const payload =
        mode === "login"
          ? await apiRequest<AuthResponse>("/api/auth/login-email", {
              method: "POST",
              body: JSON.stringify({ email, password, device_id: deviceId }),
            })
          : await apiRequest<AuthResponse>("/api/auth/register-email", {
              method: "POST",
              body: JSON.stringify({
                email,
                password,
                full_name: fullName,
                device_id: deviceId,
                country_code: "KE",
                timezone_offset: 3,
              }),
            });

      useAuthStore.getState().setSession({
        accessToken: payload.access_token,
        refreshToken: payload.refresh_token,
        user: {
          id: payload.id,
          phone: payload.phone ?? null,
          email: payload.email,
          full_name: payload.full_name,
          avatar_url: payload.avatar_url,
          avatar_uploaded_at: payload.avatar_uploaded_at,
          voice_sample_url: payload.voice_sample_url ?? null,
          currency: payload.currency ?? "KES",
          country_code: payload.country_code,
          timezone_offset: payload.timezone_offset,
          ai_visual_consent: payload.ai_visual_consent,
          subscription_status: payload.subscription_status,
          subscription_plan: payload.subscription_plan ?? "monthly",
          is_demo_unlocked: payload.is_demo_unlocked,
        },
      });
      useUIStore.getState().updateOnboarding({
        accountFullName: payload.full_name,
        countryCode: payload.country_code,
        timezoneOffset: String(payload.timezone_offset),
      });

      await loadTreesAndRoute();
    } catch (error) {
      Alert.alert("Auth failed", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <GlassCard style={{ marginTop: 48 }}>
        <SectionTitle
          eyebrow="Account"
          title={mode === "login" ? "Welcome back." : "Create your account."}
          subtitle="Email auth is live for the prototype. OTP stays out of the demo build."
        />
        <Text style={{ color: "#C8B89A" }}>Demo account: demo@familyforest.app / Demo123456</Text>
        <Text style={{ color: "#C8B89A" }}>Admin tester: admin@familyforest.app / Admin123456</Text>
        <Pill label={mode === "login" ? "Login mode" : "Register mode"} active />
        {mode === "register" ? <Field label="Full name" value={fullName} onChangeText={setFullName} /> : null}
        <Field label="Email" value={email} onChangeText={setEmail} />
        <Field label="Password" value={password} onChangeText={setPassword} />
        <Button label={submitting ? "Working…" : mode === "login" ? "Login" : "Register"} onPress={onSubmit} />
        <Button
          label={mode === "login" ? "Need an account?" : "Already have an account?"}
          secondary
          onPress={() => setMode((current) => (current === "login" ? "register" : "login"))}
        />
      </GlassCard>
    </Screen>
  );
}

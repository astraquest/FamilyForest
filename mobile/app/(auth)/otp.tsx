import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, KeyRound } from "lucide-react-native";
import { apiFetch } from "../../src/api/client";
import { useSessionStore } from "../../src/stores/session";
import {
  Card,
  ErrorBanner,
  Field,
  GhostButton,
  Label,
  PrimaryButton,
} from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function OtpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone: string; devCode?: string; cooldown?: string }>();
  const setTokens = useSessionStore((s) => s.setTokens);
  const ensureDeviceId = useSessionStore((s) => s.ensureDeviceId);

  const phone = params.phone ?? "";
  const [devCode, setDevCode] = useState(params.devCode ?? "");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(Number(params.cooldown ?? 30));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleVerify = async () => {
    setError(null);
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setLoading(true);
    try {
      const device = await ensureDeviceId();
      const res = await apiFetch<{ access: string; refresh?: string }>("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ phone, code: code.trim(), device }),
      });
      await setTokens(res.access, res.refresh ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ dev_code?: string; cooldown_sec: number }>(
        "/api/auth/send-otp",
        {
          method: "POST",
          body: JSON.stringify({ phone }),
        },
      );
      if (res.dev_code) setDevCode(res.dev_code);
      setCooldown(res.cooldown_sec ?? 30);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.inner}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Change phone number"
          style={styles.backBtn}
        >
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Change number</Text>
        </Pressable>

        <Card style={{ gap: 16 }}>
          <View style={{ gap: 6 }}>
            <Label>6-digit code</Label>
            <Text style={styles.heading}>Verify {phone}</Text>
            <Text style={styles.sub}>Enter the 6-digit SMS code sent to your phone.</Text>
          </View>

          {devCode ? (
            <View style={styles.devBox}>
              <Text style={styles.devText}>
                Preview SMS code: <Text style={styles.devCode}>{devCode}</Text>
              </Text>
              <Pressable onPress={() => setCode(devCode)} style={styles.fillBtn}>
                <Text style={styles.fillText}>Fill code</Text>
              </Pressable>
            </View>
          ) : null}

          {error ? <ErrorBanner message={error} /> : null}

          <Field
            label="Verification code"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            maxLength={6}
            placeholder="123456"
          />

          <PrimaryButton
            label={loading ? "Verifying..." : "Verify & continue"}
            disabled={loading || code.length !== 6}
            onPress={() => void handleVerify()}
            icon={<KeyRound size={16} color="#132633" />}
          />

          <GhostButton
            label={cooldown > 0 ? `Resend code (${cooldown}s)` : "Resend code"}
            disabled={cooldown > 0 || loading}
            onPress={() => void handleResend()}
          />
        </Card>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  inner: { flex: 1, justifyContent: "center", paddingHorizontal: 20, gap: 16 },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    alignSelf: "flex-start",
  },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  heading: { fontFamily: font.display, fontSize: 26, color: color.cream },
  sub: { fontFamily: font.ui, fontSize: 13, color: color.mutedLight },
  devBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(61,191,176,0.4)",
    backgroundColor: "rgba(42,157,143,0.16)",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  devText: { fontFamily: font.ui, fontSize: 12, color: color.cream },
  devCode: { fontFamily: font.uiBold, color: color.sand, letterSpacing: 1.5 },
  fillBtn: {
    borderRadius: 8,
    backgroundColor: "rgba(42,157,143,0.35)",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  fillText: { fontFamily: font.uiSemi, fontSize: 12, color: color.cream },
});

import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Phone } from "lucide-react-native";
import { apiFetch } from "../../src/api/client";
import { normalizePhone, validatePhone } from "../../src/domain/phone";
import { Card, ErrorBanner, Field, Label, PrimaryButton } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function PhoneScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState("+254");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async () => {
    setError(null);
    const validationErr = validatePhone(phone);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ phone: string; dev_code?: string; cooldown_sec: number }>(
        "/api/auth/send-otp",
        {
          method: "POST",
          body: JSON.stringify({ phone: normalizePhone(phone) }),
        },
      );
      router.push({
        pathname: "/(auth)/otp",
        params: {
          phone: res.phone,
          devCode: res.dev_code ?? "",
          cooldown: String(res.cooldown_sec ?? 30),
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code.");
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
          accessibilityLabel="Back to welcome"
          style={styles.backBtn}
        >
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Card style={{ gap: 16 }}>
          <View style={{ gap: 6 }}>
            <Label>Phone verification</Label>
            <Text style={styles.heading}>Enter your phone number</Text>
            <Text style={styles.sub}>
              Kenyan numbers like 0712345678 are automatically formatted to +254.
            </Text>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          <Field
            label="Phone number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            placeholder="+254712345678"
          />

          <PrimaryButton
            label={loading ? "Sending code..." : "Send verification code"}
            disabled={loading}
            onPress={() => void handleSendOtp()}
            icon={<Phone size={16} color="#132633" />}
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
  sub: { fontFamily: font.ui, fontSize: 13, color: color.mutedLight, lineHeight: 19 },
});

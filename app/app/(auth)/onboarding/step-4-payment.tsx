import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { Button, Field, GlassCard, Pill, Screen, SectionTitle } from "../../../src/components/ui";

function makeUuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    const value = char === "x" ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export default function OnboardingPayment() {
  const [method, setMethod] = useState<"mpesa" | "stripe">("mpesa");
  const [phone, setPhone] = useState("254700000000");
  const [loading, setLoading] = useState(false);

  async function continueToWatering() {
    try {
      setLoading(true);
      const idempotency_key = makeUuid();

      if (method === "mpesa") {
        await apiRequest("/api/payments/mpesa/initiate", {
          method: "POST",
          body: JSON.stringify({
            amount: 5000,
            currency: "KES",
            phone,
            planType: "tree_setup",
            idempotency_key,
          }),
        });
      } else {
        await apiRequest("/api/payments/stripe/intent", {
          method: "POST",
          body: JSON.stringify({
            amount: 5000,
            currency: "KES",
            planType: "tree_setup",
            idempotency_key,
          }),
        });
      }

      router.push("/(auth)/onboarding/step-5-first-watering");
    } catch (error) {
      Alert.alert("Payment setup failed", error instanceof Error ? error.message : "Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <GlassCard style={{ marginTop: 56 }}>
        <SectionTitle
          eyebrow="Step 4"
          title="Activate this tree."
          subtitle="The onboarding flow now talks to the payments API. Without live credentials, the server returns a mock-safe response so the end-to-end journey can still be tested."
        />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pill label="M-Pesa" active={method === "mpesa"} onPress={() => setMethod("mpesa")} />
          <Pill label="Card" active={method === "stripe"} onPress={() => setMethod("stripe")} />
        </View>
        <Text style={{ color: "#FDF6E3", fontSize: 28, fontFamily: "serif" }}>KSh 5,000</Text>
        <Text style={{ color: "#C8B89A" }}>Setup today. Monthly subscription and grace logic are handled server-side after activation.</Text>
        {method === "mpesa" ? (
          <Field label="M-Pesa phone" value={phone} onChangeText={setPhone} placeholder="2547..." />
        ) : (
          <Text style={{ color: "#C8B89A" }}>
            Card flow will use the Stripe intent route. Live confirmation is deferred until your publishable and secret keys are added.
          </Text>
        )}
        <Button label={loading ? "Connecting..." : "Continue to first watering"} onPress={continueToWatering} />
      </GlassCard>
    </Screen>
  );
}


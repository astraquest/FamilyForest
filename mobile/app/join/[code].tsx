import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../src/api/client";
import { ME_QUERY_KEY } from "../../src/api/hooks";
import { useSessionStore } from "../../src/stores/session";
import { useUiStore } from "../../src/stores/ui";
import { Card, ErrorBanner, GhostButton, Label, PrimaryButton } from "../../src/components/ui";
import { color, font } from "../../src/theme/tokens";

export default function JoinInviteScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { code } = useLocalSearchParams<{ code: string }>();
  const accessToken = useSessionStore((s) => s.accessToken);
  const showToast = useUiStore((s) => s.showToast);

  const [preview, setPreview] = useState<{
    tree_name: string;
    role: string;
    invited_by: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    void apiFetch<{ tree_name: string; role: string; invited_by: string }>(
      `/api/invites/${encodeURIComponent(code)}`,
    )
      .then(setPreview)
      .catch((err) => setError(err instanceof Error ? err.message : "Invite not found."))
      .finally(() => setLoading(false));
  }, [code]);

  const handleAccept = async () => {
    if (!code) return;
    if (!accessToken) {
      router.replace("/(auth)/phone");
      return;
    }
    setAccepting(true);
    setError(null);
    try {
      await apiFetch(`/api/invites/${encodeURIComponent(code)}/accept`, { method: "POST" });
      showToast("You joined the family tree!", "success");
      await qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept invite.");
    } finally {
      setAccepting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.inner}>
        {loading ? (
          <ActivityIndicator color={color.tealLight} size="large" />
        ) : (
          <Card selected style={{ gap: 16 }}>
            <Label>Family Invitation</Label>
            {error ? <ErrorBanner message={error} /> : null}
            {preview ? (
              <>
                <Text style={styles.title}>Join {preview.tree_name}&apos;s Tree</Text>
                <Text style={styles.desc}>
                  {preview.invited_by} invited you as a{" "}
                  <Text style={{ fontFamily: font.uiBold, textTransform: "capitalize" }}>
                    {preview.role}
                  </Text>
                  .
                </Text>
                <PrimaryButton
                  label={
                    !accessToken
                      ? "Sign in to accept"
                      : accepting
                        ? "Joining tree..."
                        : "Accept invitation"
                  }
                  disabled={accepting}
                  onPress={() => void handleAccept()}
                />
              </>
            ) : null}
            <GhostButton label="Return home" onPress={() => router.replace("/")} />
          </Card>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  inner: { flex: 1, justifyContent: "center", paddingHorizontal: 20 },
  title: { fontFamily: font.display, fontSize: 26, color: color.cream },
  desc: { fontFamily: font.ui, fontSize: 14, lineHeight: 21, color: "#C8D8E0" },
});

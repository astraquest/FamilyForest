import { useCallback, useState } from "react";
import { Alert, Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { apiRequest } from "../../../src/lib/api";
import { useAuthStore } from "../../../src/stores/authStore";
import { Button, Field, GlassCard, Pill, Screen, SectionTitle } from "../../../src/components/ui";

export default function InviteScreen() {
  const treeId = useAuthStore((state) => state.currentTreeId);
  const [value, setValue] = useState("");
  const [role, setRole] = useState<"contributor" | "viewer">("contributor");
  const [contributors, setContributors] = useState<any[]>([]);

  const load = useCallback(async () => {
    if (!treeId) return;
    const data = await apiRequest<any[]>(`/api/trees/${treeId}/contributors`);
    setContributors(data);
  }, [treeId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function invite() {
    try {
      if (!treeId) return;
      await apiRequest(`/api/trees/${treeId}/invite`, {
        method: "POST",
        body: JSON.stringify({
          phone_or_email: value,
          role,
        }),
      });
      setValue("");
      await load();
    } catch (error) {
      Alert.alert("Invite failed", error instanceof Error ? error.message : "Please try again.");
    }
  }

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow="Invite" title="Bring family into the tree." subtitle="Contributors can add stories. Viewers can read and listen." />
        <Field label="Phone or email" value={value} onChangeText={setValue} />
        <Pill label={role === "contributor" ? "Contributor" : "Viewer"} active onPress={() => setRole((current) => (current === "contributor" ? "viewer" : "contributor"))} />
        <Button label="Send invite" onPress={invite} />
      </GlassCard>

      <GlassCard>
        <SectionTitle eyebrow="Current people" title="Contributors" />
        {contributors.length ? contributors.map((person) => <Text key={person.id} style={{ color: "#C8B89A" }}>{`${person.phone_or_email} · ${person.role}`}</Text>) : <Text style={{ color: "#C8B89A" }}>No contributors yet.</Text>}
      </GlassCard>
    </Screen>
  );
}

import { useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Share2, Trash2, UserPlus } from "lucide-react-native";
import { useCreateInvite, useMe, useRemoveMember } from "../src/api/hooks";
import {
  AvatarOrb,
  Card,
  Chip,
  ErrorBanner,
  Field,
  Label,
  PrimaryButton,
} from "../src/components/ui";
import { color, font } from "../src/theme/tokens";

export default function InviteScreen() {
  const router = useRouter();
  const { data: me } = useMe();
  const createInvite = useCreateInvite();
  const removeMember = useRemoveMember();

  const [contact, setContact] = useState("");
  const [role, setRole] = useState<"contributor" | "viewer">("contributor");
  const [latestInvite, setLatestInvite] = useState<{
    code: string;
    deep_link: string;
    web_link: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!me?.tree) return null;

  const handleCreate = async () => {
    if (!me.tree || !contact.trim()) return;
    setError(null);
    try {
      const res = await createInvite.mutateAsync({
        treeId: me.tree.id,
        contact: contact.trim(),
        role,
      });
      setLatestInvite(res);
      setContact("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create invite.");
    }
  };

  const handleShare = async (link: string) => {
    await Share.share({
      title: `${me.tree?.subject_name}'s Tree`,
      message: `Join ${me.tree?.subject_name}'s Tree on Family Forest: ${link}`,
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <ArrowLeft size={18} color={color.mutedLight} />
          <Text style={styles.backText}>Back to My Tree</Text>
        </Pressable>

        <View style={{ gap: 4 }}>
          <Label>Family circle</Label>
          <Text style={styles.title}>Invite family to {me.tree.subject_name}&apos;s Tree</Text>
          <Text style={styles.sub}>
            Contributors can add stories and photos; Viewers can read, listen, and chat.
          </Text>
        </View>

        <Card style={{ gap: 14 }}>
          {error ? <ErrorBanner message={error} /> : null}
          <Field
            label="Phone number or email"
            value={contact}
            onChangeText={setContact}
            placeholder="+254712345678 or wanjiku@family.ke"
          />
          <View style={{ gap: 6 }}>
            <Text style={styles.roleLabel}>ROLE</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Chip
                label="Contributor"
                active={role === "contributor"}
                onPress={() => setRole("contributor")}
              />
              <Chip label="Viewer" active={role === "viewer"} onPress={() => setRole("viewer")} />
            </View>
          </View>
          <PrimaryButton
            label={createInvite.isPending ? "Creating invite..." : "Create invite link"}
            disabled={createInvite.isPending || !contact.trim()}
            onPress={() => void handleCreate()}
            icon={<UserPlus size={16} color="#132633" />}
          />
        </Card>

        {latestInvite ? (
          <Card selected style={{ gap: 12 }}>
            <Label>Invite ready · expires in 7 days</Label>
            <View style={styles.linkBox}>
              <Text style={styles.linkText}>{latestInvite.deep_link}</Text>
            </View>
            <PrimaryButton
              label="Send via WhatsApp / SMS"
              onPress={() => void handleShare(latestInvite.deep_link)}
              icon={<Share2 size={16} color="#132633" />}
            />
          </Card>
        ) : null}

        <Card style={{ gap: 12 }}>
          <Label>Members ({me.members.length})</Label>
          {me.members.map((member) => (
            <View key={member.id} style={styles.memberRow}>
              <AvatarOrb name={member.name} size="sm" />
              <View style={{ flex: 1 }}>
                <Text style={styles.memberName}>{member.name}</Text>
                <Text style={styles.memberSub}>
                  {member.role} · {member.pending ? "Invite pending" : `${member.share_pct}%`}
                </Text>
              </View>
              {member.pending ? (
                <Chip label="Pending" tone="warning" />
              ) : (
                <Chip label={`${member.share_pct}%`} active={member.role === "owner"} />
              )}
              {member.role !== "owner" ? (
                <Pressable
                  accessibilityLabel={`Remove ${member.name}`}
                  onPress={() =>
                    void removeMember.mutateAsync({ treeId: me.tree!.id, memberId: member.id })
                  }
                  style={styles.removeBtn}
                >
                  <Trash2 size={16} color={color.coral} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44 },
  backText: { fontFamily: font.uiSemi, fontSize: 13, color: color.mutedLight },
  title: { fontFamily: font.display, fontSize: 26, color: color.cream },
  sub: { fontFamily: font.ui, fontSize: 13, color: color.mutedLight },
  roleLabel: {
    fontFamily: font.uiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: color.mutedLight,
  },
  linkBox: {
    borderRadius: 12,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    padding: 12,
  },
  linkText: { fontFamily: font.uiMedium, fontSize: 12, color: color.cream },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  memberName: { fontFamily: font.uiSemi, fontSize: 14, color: color.cream },
  memberSub: {
    fontFamily: font.ui,
    fontSize: 12,
    color: color.mutedLight,
    textTransform: "capitalize",
  },
  removeBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "rgba(231,111,81,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
});

import { useState } from "react";
import { Image, Text } from "react-native";
import { apiRequest } from "../lib/api";
import { useAuthStore } from "../stores/authStore";
import { AppModal, Button, GlassCard, ListRow } from "./ui";

export function ProfilePanel() {
  const user = useAuthStore((state) => state.user);
  const [open, setOpen] = useState<null | "account" | "voice" | "subscription" | "notifications">(null);

  if (!user) return null;

  return (
    <>
      <GlassCard>
        {user.avatar_url ? <Image source={{ uri: user.avatar_url }} style={{ width: 88, height: 88, borderRadius: 24 }} /> : null}
        <Text style={{ color: "#FDF6E3", fontSize: 28, fontFamily: "serif" }}>{user.full_name}</Text>
        <Text style={{ color: "#C8B89A" }}>{user.email}</Text>
        <Text style={{ color: "#C8B89A" }}>
          {user.country_code} • UTC{user.timezone_offset >= 0 ? "+" : ""}
          {user.timezone_offset}
        </Text>
        <Text style={{ color: "#E9C46A" }}>
          Subscription: {user.subscription_status}
          {(user as any).subscription_plan ? ` • ${(user as any).subscription_plan}` : ""}
        </Text>
        {(user as any).currency ? <Text style={{ color: "#C8B89A" }}>Currency: {(user as any).currency}</Text> : null}
        <Text style={{ color: "#C8B89A" }}>
          AI visuals: {user.ai_visual_consent ? "Allowed for future image/video generation" : "Not yet allowed"}
        </Text>
      </GlassCard>
      <GlassCard>
        <ListRow title="Account" description="Refresh and review your stored profile details." onPress={() => setOpen("account")} />
        <ListRow title="Voice" description="Voice capture is mocked in this build." onPress={() => setOpen("voice")} />
        <ListRow title="Subscription" description="Pricing is visible, billing is still mocked." onPress={() => setOpen("subscription")} />
        <ListRow title="Notifications" description="Notification preferences remain presentation-only." onPress={() => setOpen("notifications")} />
      </GlassCard>
      <AppModal visible={open === "account"} title="Account" onClose={() => setOpen(null)}>
        <Text style={{ color: "#C8B89A", marginBottom: 16 }}>
          Profile image, country, timezone, and AI visual consent are now stored server-side.
        </Text>
        <Button
          label="Refresh Profile"
          onPress={async () => {
            const profile = await apiRequest<any>("/api/auth/me");
            useAuthStore.getState().setUser(profile);
            setOpen(null);
          }}
        />
      </AppModal>
      <AppModal visible={open === "voice"} title="Voice" onClose={() => setOpen(null)}>
        <Text style={{ color: "#C8B89A" }}>
          The app shows the voice journey, but recording, cloning, and TTS stay mocked for this build.
        </Text>
      </AppModal>
      <AppModal visible={open === "subscription"} title="Subscription" onClose={() => setOpen(null)}>
        <Text style={{ color: "#C8B89A" }}>
          Setup KES 5,000. Monthly KES 1,000. Production billing is deferred to the next phase.
        </Text>
      </AppModal>
      <AppModal visible={open === "notifications"} title="Notifications" onClose={() => setOpen(null)}>
        <Text style={{ color: "#C8B89A" }}>
          Daily watering nudges, stage celebrations, and weekly summaries can now be stored server-side when device registration is wired.
        </Text>
      </AppModal>
    </>
  );
}

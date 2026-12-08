import { useState } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioRecorder,
} from "expo-audio";
import {
  Award,
  Bell,
  ChevronRight,
  CreditCard,
  Download,
  LogOut,
  Mic,
  Play,
  Square,
  Trash2,
  Upload,
  User as UserIcon,
} from "lucide-react-native";
import { apiFetch, resolveApiUrl } from "../../api/client";
import { uploadMediaUri, useUpdateProfile } from "../../api/hooks";
import { BADGE_DEFINITIONS } from "../../domain/badges";
import type { Me, NotificationPrefs } from "../../domain/types";
import { useSessionStore } from "../../stores/session";
import { useUiStore } from "../../stores/ui";
import { color, font } from "../../theme/tokens";
import {
  AvatarOrb,
  Card,
  Chip,
  ErrorBanner,
  Field,
  GhostButton,
  GlassSheet,
  PrimaryButton,
  Toggle,
  Waveform,
} from "../ui";

type SheetView = "profile" | "details" | "voice" | "plan" | "notifications" | "achievements";

export function ProfileSheets({
  open,
  me,
  onClose,
}: {
  open: boolean;
  me: Me;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const clearSession = useSessionStore((s) => s.clearSession);
  const refreshToken = useSessionStore((s) => s.refreshToken);
  const showToast = useUiStore((s) => s.showToast);
  const updateProfile = useUpdateProfile();

  const [view, setView] = useState<SheetView>("profile");
  const [fullName, setFullName] = useState(me.user.full_name);
  const [email, setEmail] = useState(me.user.email ?? "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const voicePlayer = useAudioPlayer(
    me.user.voice_sample_url ? { uri: resolveApiUrl(me.user.voice_sample_url) } : null,
  );

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closeAll = () => {
    setView("profile");
    setConfirmDelete(false);
    setError(null);
    onClose();
  };

  const openSubView = (next: SheetView) => {
    setError(null);
    setConfirmDelete(false);
    if (next === "details") {
      setFullName(me.user.full_name);
      setEmail(me.user.email ?? "");
    }
    setView(next);
  };

  const handleSaveDetails = async () => {
    setError(null);
    try {
      await updateProfile.mutateAsync({
        full_name: fullName.trim(),
        email: email.trim() || null,
      });
      showToast("Profile details saved.", "success");
      setView("profile");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    }
  };

  const handlePickAvatar = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Photo library permission is required to choose an avatar.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (picked.canceled || !picked.assets[0]?.uri) return;

    setUploadingAvatar(true);
    try {
      const url = await uploadMediaUri(picked.assets[0].uri, "avatar");
      await updateProfile.mutateAsync({ avatar_url: url });
      showToast("Profile photo updated.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleToggleVoiceRecord = async () => {
    setError(null);
    if (recording) {
      try {
        await recorder.stop();
        setRecording(false);
        const uri = recorder.uri;
        if (!uri) return;
        setUploadingVoice(true);
        const url = await uploadMediaUri(uri, "voice_sample", "audio/m4a");
        await updateProfile.mutateAsync({ voice_sample_url: url });
        showToast("Voice sample saved.", "success");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save voice sample.");
      } finally {
        setUploadingVoice(false);
      }
      return;
    }

    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setError("Microphone permission is required to record your voice sample.");
      return;
    }
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch {
      setError("Could not start voice recording.");
    }
  };

  const handleTogglePref = async (key: keyof NotificationPrefs, next: boolean) => {
    setError(null);
    try {
      await updateProfile.mutateAsync({ notification_prefs: { [key]: next } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update notification preference.");
    }
  };

  const handleExportArchive = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<Record<string, unknown>>("/api/me/export", {
        method: "POST",
      });
      await Share.share({
        title: "Family Forest Archive Export",
        message: JSON.stringify(data, null, 2),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await apiFetch("/api/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refresh: refreshToken }),
      });
    } catch {
      // Clear local tokens regardless
    } finally {
      setBusy(false);
      closeAll();
      await clearSession();
      qc.clear();
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/me", { method: "DELETE" });
      closeAll();
      await clearSession();
      qc.clear();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete account.");
      setBusy(false);
    }
  };

  const sheetTitle: Record<SheetView, string> = {
    profile: "Profile",
    details: "My details",
    voice: "My voice",
    plan: "My plan",
    notifications: "Notifications",
    achievements: "Achievements",
  };

  return (
    <GlassSheet
      open={open}
      title={sheetTitle[view]}
      showBack={view !== "profile"}
      onBack={() => {
        setError(null);
        setView("profile");
      }}
      onClose={closeAll}
    >
      {error ? <ErrorBanner message={error} /> : null}

      {view === "profile" ? (
        <View style={{ gap: 14 }}>
          <View style={styles.profileHeader}>
            <AvatarOrb name={me.user.full_name} photoUrl={me.user.avatar_url} size="md" />
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{me.user.full_name}</Text>
              <Text style={styles.profileSub}>{me.user.email || me.user.phone}</Text>
            </View>
            <Chip label={me.entitlements.plan.toUpperCase()} active />
          </View>

          <View style={{ gap: 8 }}>
            {(
              [
                { id: "details", label: "My details", sub: "Photo, name, email & phone", icon: UserIcon },
                {
                  id: "voice",
                  label: "My voice",
                  sub: me.user.voice_sample_url ? "Voice sample saved" : "Record 30–60s sample",
                  icon: Mic,
                },
                { id: "plan", label: "My plan", sub: "Trial & subscription options", icon: CreditCard },
                { id: "notifications", label: "Notifications", sub: "Watering reminders & alerts", icon: Bell },
                {
                  id: "achievements",
                  label: `Achievements (${me.badges.length}/${BADGE_DEFINITIONS.length})`,
                  sub: "Badges earned across your tree",
                  icon: Award,
                },
              ] as const
            ).map((row) => {
              const Icon = row.icon;
              return (
                <Pressable
                  key={row.id}
                  onPress={() => openSubView(row.id)}
                  style={styles.menuRow}
                >
                  <View style={styles.menuIcon}>
                    <Icon size={18} color={color.tealLight} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.menuTitle}>{row.label}</Text>
                    <Text style={styles.menuSub}>{row.sub}</Text>
                  </View>
                  <ChevronRight size={18} color={color.mutedLight} />
                </Pressable>
              );
            })}
          </View>

          <View style={styles.divider} />

          <GhostButton
            label="Export my archive (JSON)"
            disabled={busy}
            onPress={() => void handleExportArchive()}
            icon={<Download size={16} color={color.sand} />}
          />
          <GhostButton
            label="Sign out"
            disabled={busy}
            onPress={() => void handleSignOut()}
            icon={<LogOut size={16} color={color.sand} />}
          />

          {!confirmDelete ? (
            <Pressable
              onPress={() => setConfirmDelete(true)}
              style={styles.deleteLinkBtn}
            >
              <Text style={styles.deleteLinkText}>Delete account</Text>
            </Pressable>
          ) : (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmText}>
                Permanently delete your account, tree, and all stored stories? This cannot be undone.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable
                  disabled={busy}
                  onPress={() => void handleDeleteAccount()}
                  style={[styles.confirmBtn, { backgroundColor: color.coral }]}
                >
                  <Text style={[styles.confirmBtnText, { color: color.white }]}>Confirm delete</Text>
                </Pressable>
                <Pressable
                  onPress={() => setConfirmDelete(false)}
                  style={[styles.confirmBtn, { backgroundColor: color.surface }]}
                >
                  <Text style={[styles.confirmBtnText, { color: color.cream }]}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      ) : null}

      {view === "details" ? (
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <AvatarOrb name={fullName || me.user.full_name} photoUrl={me.user.avatar_url} size="lg" />
            <GhostButton
              label={uploadingAvatar ? "Uploading..." : "Change photo"}
              disabled={uploadingAvatar}
              onPress={() => void handlePickAvatar()}
              icon={<Upload size={16} color={color.sand} />}
              style={{ flex: 1 }}
            />
          </View>
          <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Your name" />
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="name@example.com"
          />
          <Field label="Phone (read-only)" value={me.user.phone ?? ""} editable={false} />
          <PrimaryButton
            label={updateProfile.isPending ? "Saving..." : "Save details"}
            disabled={updateProfile.isPending || !fullName.trim()}
            onPress={() => void handleSaveDetails()}
          />
        </View>
      ) : null}

      {view === "voice" ? (
        <View style={{ gap: 14 }}>
          <View style={styles.consentBox}>
            <Text style={styles.consentText}>
              Your voice sample is biometric data stored strictly with your consent for future family audio narration. You can play or delete it at any time.
            </Text>
          </View>

          <Card style={{ alignItems: "center", gap: 14 }}>
            <Waveform active={recording} />
            <PrimaryButton
              label={
                recording
                  ? "Stop recording"
                  : uploadingVoice
                    ? "Saving sample..."
                    : "Record 30–60s sample"
              }
              disabled={uploadingVoice}
              onPress={() => void handleToggleVoiceRecord()}
              icon={recording ? <Square size={16} color="#132633" /> : <Mic size={16} color="#132633" />}
              style={{ width: "100%" }}
            />
          </Card>

          {me.user.voice_sample_url ? (
            <Card style={{ gap: 12 }}>
              <View style={styles.rowBetween}>
                <Text style={styles.savedVoiceLabel}>Saved voice sample</Text>
                <Pressable
                  onPress={() => void updateProfile.mutateAsync({ voice_sample_url: null })}
                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                >
                  <Trash2 size={14} color={color.coral} />
                  <Text style={{ fontFamily: font.uiSemi, fontSize: 12, color: color.coral }}>
                    Delete
                  </Text>
                </Pressable>
              </View>
              <GhostButton
                label="Play voice sample"
                onPress={() => {
                  voicePlayer.seekTo(0);
                  voicePlayer.play();
                }}
                icon={<Play size={16} color={color.sand} />}
              />
            </Card>
          ) : null}
        </View>
      ) : null}

      {view === "plan" ? (
        <View style={{ gap: 12 }}>
          <Card selected style={{ gap: 4 }}>
            <Text style={styles.kicker}>Current status</Text>
            <Text style={styles.planTitle}>{me.entitlements.plan} access</Text>
            <Text style={styles.planDesc}>
              Includes 1 audiobook and 1 video creation per month plus 50 grounded avatar messages daily.
            </Text>
          </Card>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <Card style={{ flex: 1, gap: 4 }}>
              <Text style={styles.menuSub}>MONTHLY</Text>
              <Text style={styles.planPrice}>KSh 1,000</Text>
              <Text style={styles.planDesc}>Flexible monthly preservation.</Text>
            </Card>
            <Card selected style={{ flex: 1, gap: 4 }}>
              <Text style={styles.kicker}>ANNUAL · -10%</Text>
              <Text style={styles.planPrice}>KSh 10,800</Text>
              <Text style={styles.planDesc}>Full year of family stories.</Text>
            </Card>
          </View>

          <Text style={styles.planNote}>
            Store billing unlocks once payments gating is enabled. Your archive remains safe and exportable anytime.
          </Text>
        </View>
      ) : null}

      {view === "notifications" ? (
        <Card>
          <Toggle
            label="Daily watering"
            description="Gentle 9AM reminder when today's daily question is ready."
            value={me.user.notification_prefs.daily_watering}
            onValueChange={(v) => void handleTogglePref("daily_watering", v)}
          />
          <View style={styles.divider} />
          <Toggle
            label="Streak warning"
            description="Alert before your tree's leaves begin to dry."
            value={me.user.notification_prefs.streak_warning}
            onValueChange={(v) => void handleTogglePref("streak_warning", v)}
          />
          <View style={styles.divider} />
          <Toggle
            label="Family activity"
            description="Know when invited relatives add a story or photo."
            value={me.user.notification_prefs.family_activity}
            onValueChange={(v) => void handleTogglePref("family_activity", v)}
          />
          <View style={styles.divider} />
          <Toggle
            label="Tree milestones"
            description="Celebrate growth stages and newly unlocked badges."
            value={me.user.notification_prefs.milestones}
            onValueChange={(v) => void handleTogglePref("milestones", v)}
          />
        </Card>
      ) : null}

      {view === "achievements" ? (
        <View style={styles.badgeGrid}>
          {BADGE_DEFINITIONS.map((badge) => {
            const earned = me.badges.includes(badge.id);
            return (
              <View
                key={badge.id}
                style={[styles.badgeCard, earned ? styles.badgeEarned : styles.badgeLocked]}
              >
                <View style={styles.rowBetween}>
                  <View
                    style={[
                      styles.badgeIcon,
                      { backgroundColor: earned ? "rgba(233,196,106,0.2)" : color.panel },
                    ]}
                  >
                    <Award size={18} color={earned ? color.sand : color.muted} />
                  </View>
                  <Text style={styles.badgeStatus}>{earned ? "EARNED" : "LOCKED"}</Text>
                </View>
                <Text style={[styles.badgeName, !earned && { color: color.mutedLight }]}>
                  {badge.name}
                </Text>
                <Text style={styles.badgeReq}>{badge.requirement}</Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </GlassSheet>
  );
}

const styles = StyleSheet.create({
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: 14,
  },
  profileName: {
    fontFamily: font.display,
    fontSize: 19,
    color: color.cream,
  },
  profileSub: {
    fontFamily: font.ui,
    fontSize: 12,
    color: color.mutedLight,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: 14,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(42,157,143,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  menuTitle: {
    fontFamily: font.uiSemi,
    fontSize: 14,
    color: color.cream,
  },
  menuSub: {
    fontFamily: font.ui,
    fontSize: 12,
    color: color.mutedLight,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  deleteLinkBtn: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteLinkText: {
    fontFamily: font.uiSemi,
    fontSize: 13,
    color: color.coral,
  },
  confirmBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(231,111,81,0.5)",
    backgroundColor: "rgba(231,111,81,0.16)",
    padding: 14,
    gap: 12,
  },
  confirmText: {
    fontFamily: font.ui,
    fontSize: 12,
    color: "#FFD8CE",
  },
  confirmBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: {
    fontFamily: font.uiBold,
    fontSize: 12,
  },
  consentBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: color.surface,
    backgroundColor: color.bg,
    padding: 12,
  },
  consentText: {
    fontFamily: font.ui,
    fontSize: 12,
    lineHeight: 18,
    color: "#C8D8E0",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  savedVoiceLabel: {
    fontFamily: font.uiBold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    color: color.tealLight,
  },
  kicker: {
    fontFamily: font.uiBold,
    fontSize: 10,
    letterSpacing: 0.9,
    textTransform: "uppercase",
    color: color.sand,
  },
  planTitle: {
    fontFamily: font.display,
    fontSize: 22,
    color: color.cream,
    textTransform: "capitalize",
  },
  planPrice: {
    fontFamily: font.display,
    fontSize: 20,
    color: color.cream,
  },
  planDesc: {
    fontFamily: font.ui,
    fontSize: 12,
    color: "#C8D8E0",
  },
  planNote: {
    fontFamily: font.ui,
    fontSize: 12,
    color: color.mutedLight,
  },
  badgeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  badgeCard: {
    width: "48%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  badgeEarned: {
    backgroundColor: "rgba(42,157,143,0.18)",
    borderColor: "rgba(233,196,106,0.65)",
  },
  badgeLocked: {
    backgroundColor: "rgba(26,48,64,0.75)",
    borderColor: color.surface,
    opacity: 0.7,
  },
  badgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeStatus: {
    fontFamily: font.uiBold,
    fontSize: 10,
    color: color.sand,
  },
  badgeName: {
    fontFamily: font.display,
    fontSize: 15,
    color: color.cream,
  },
  badgeReq: {
    fontFamily: font.ui,
    fontSize: 11,
    color: "#C8D8E0",
  },
});

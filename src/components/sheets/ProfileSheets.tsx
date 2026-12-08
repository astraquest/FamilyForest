import { useRef, useState } from "react";
import {
  Award,
  Bell,
  ChevronRight,
  CreditCard,
  Download,
  LogOut,
  Mic,
  Square,
  Trash2,
  Upload,
  User as UserIcon,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../api/client";
import { uploadMediaFile, useUpdateProfile } from "../../api/hooks";
import { BADGE_DEFINITIONS } from "../../domain/badges";
import type { Me, NotificationPrefs } from "../../domain/types";
import { useSessionStore } from "../../stores/session";
import { useUiStore } from "../../stores/ui";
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
  const showToast = useUiStore((s) => s.showToast);
  const updateProfile = useUpdateProfile();

  const [view, setView] = useState<SheetView>("profile");
  const [fullName, setFullName] = useState(me.user.full_name);
  const [email, setEmail] = useState(me.user.email ?? "");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Voice sheet state
  const [recording, setRecording] = useState(false);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Delete account confirmation
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function closeAll() {
    setView("profile");
    setConfirmDelete(false);
    setError(null);
    onClose();
  }

  function openSubView(next: SheetView) {
    setError(null);
    setConfirmDelete(false);
    if (next === "details") {
      setFullName(me.user.full_name);
      setEmail(me.user.email ?? "");
    }
    setView(next);
  }

  async function handleSaveDetails(e: React.FormEvent) {
    e.preventDefault();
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
  }

  async function handleAvatarUpload(file: File) {
    setError(null);
    setUploadingAvatar(true);
    try {
      const url = await uploadMediaFile(file, "avatar");
      await updateProfile.mutateAsync({ avatar_url: url });
      showToast("Profile photo updated.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function toggleVoiceRecord() {
    setError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        setUploadingVoice(true);
        try {
          const url = await uploadMediaFile(blob, "voice_sample");
          await updateProfile.mutateAsync({ voice_sample_url: url });
          showToast("Voice sample saved.", "success");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save voice sample.");
        } finally {
          setUploadingVoice(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError("Microphone access unavailable. You can upload an audio file instead.");
    }
  }

  async function handleVoiceFileUpload(file: File) {
    setError(null);
    setUploadingVoice(true);
    try {
      const url = await uploadMediaFile(file, "voice_sample");
      await updateProfile.mutateAsync({ voice_sample_url: url });
      showToast("Voice sample uploaded.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload voice sample.");
    } finally {
      setUploadingVoice(false);
    }
  }

  async function handleTogglePref(key: keyof NotificationPrefs, next: boolean) {
    setError(null);
    try {
      await updateProfile.mutateAsync({
        notification_prefs: { [key]: next },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update notification preference.");
    }
  }

  async function handleExportArchive() {
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<Record<string, unknown>>("/api/me/export", {
        method: "POST",
      });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `family-forest-archive-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Archive JSON downloaded.", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local session regardless
    } finally {
      setBusy(false);
      closeAll();
      clearSession();
      qc.clear();
    }
  }

  async function handleDeleteAccount() {
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/me", { method: "DELETE" });
      closeAll();
      clearSession();
      qc.clear();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete account.");
      setBusy(false);
    }
  }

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

      {/* Root Profile Sheet */}
      {view === "profile" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3.5 rounded-[18px] bg-white/[0.04] border border-white/10 p-4">
            <AvatarOrb name={me.user.full_name} photoUrl={me.user.avatar_url} size="md" />
            <div className="min-w-0 flex-1">
              <div className="font-display text-xl font-bold text-[#FDF6E3] truncate">
                {me.user.full_name}
              </div>
              <div className="text-xs text-[#7AAABB] truncate">
                {me.user.email || me.user.phone}
              </div>
            </div>
            <Chip label={me.entitlements.plan.toUpperCase()} active />
          </div>

          <div className="space-y-2">
            {(
              [
                { id: "details", label: "My details", sub: "Photo, name, email & phone", icon: UserIcon },
                {
                  id: "voice",
                  label: "My voice",
                  sub: me.user.voice_sample_url ? "Voice sample saved" : "Record or upload sample",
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
                <button
                  key={row.id}
                  type="button"
                  onClick={() => openSubView(row.id)}
                  className="w-full flex items-center justify-between gap-3 rounded-[16px] bg-white/[0.04] border border-white/10 px-4 py-3.5 text-left hover:border-[#3DBFB0]/50 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2A9D8F]/20 text-[#3DBFB0]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#FDF6E3]">{row.label}</div>
                      <div className="text-xs text-[#7AAABB]">{row.sub}</div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#7AAABB]" />
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <GhostButton
              label="Export my archive (JSON)"
              onClick={() => void handleExportArchive()}
              disabled={busy}
              icon={<Download className="h-4 w-4" />}
              className="w-full"
            />
            <GhostButton
              label="Sign out"
              onClick={() => void handleSignOut()}
              disabled={busy}
              icon={<LogOut className="h-4 w-4" />}
              className="w-full"
            />

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full min-h-[44px] rounded-[14px] text-xs font-semibold text-[#E76F51] hover:bg-[#E76F51]/10 transition cursor-pointer"
              >
                Delete account
              </button>
            ) : (
              <div className="rounded-[14px] border border-[#E76F51]/50 bg-[#E76F51]/15 p-3.5 space-y-3">
                <p className="text-xs text-[#FFD8CE]">
                  Permanently delete your account, tree, and all stored stories? This cannot be undone.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteAccount()}
                    className="flex-1 rounded-xl bg-[#E76F51] py-2.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 rounded-xl bg-[#2D4F64] py-2.5 text-xs font-semibold text-[#FDF6E3] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Sub-sheet: My details */}
      {view === "details" ? (
        <form onSubmit={handleSaveDetails} className="space-y-4">
          <div className="flex items-center gap-4">
            <AvatarOrb name={fullName || me.user.full_name} photoUrl={me.user.avatar_url} size="lg" />
            <label className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-4 py-2 text-xs font-semibold text-[#FDF6E3] hover:border-[#3DBFB0] cursor-pointer">
              <Upload className="h-4 w-4 text-[#E9C46A]" />
              <span>{uploadingAvatar ? "Uploading..." : "Change photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleAvatarUpload(file);
                }}
              />
            </label>
          </div>

          <Field label="Full name" value={fullName} onChange={setFullName} placeholder="Your name" />
          <Field
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="name@example.com"
          />
          <Field label="Phone (read-only)" value={me.user.phone ?? ""} readOnly />

          <PrimaryButton
            type="submit"
            label={updateProfile.isPending ? "Saving..." : "Save details"}
            disabled={updateProfile.isPending || !fullName.trim()}
            className="w-full"
          />
        </form>
      ) : null}

      {/* Sub-sheet: My voice */}
      {view === "voice" ? (
        <div className="space-y-4">
          <div className="rounded-[14px] bg-[#1A3040] border border-[#2D4F64] p-3.5 text-xs text-[#C8D8E0] leading-relaxed">
            Your voice sample is biometric data used strictly with your consent to narrate your family&apos;s audiobooks. You can listen to or delete it at any time.
          </div>

          <Card className="text-center space-y-4">
            <Waveform active={recording} />
            <div className="flex flex-col sm:flex-row gap-2.5">
              <PrimaryButton
                label={
                  recording
                    ? "Stop recording"
                    : uploadingVoice
                      ? "Saving..."
                      : "Record 10–30s sample"
                }
                disabled={uploadingVoice}
                onClick={() => void toggleVoiceRecord()}
                icon={recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                className="flex-1"
              />
              <label className="ff-btn-ghost inline-flex flex-1 items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#E9C46A] cursor-pointer">
                <Upload className="h-4 w-4" />
                <span>Upload audio</span>
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleVoiceFileUpload(file);
                  }}
                />
              </label>
            </div>
          </Card>

          {me.user.voice_sample_url ? (
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-[0.08em] text-[#3DBFB0]">
                  Saved voice sample
                </span>
                <button
                  type="button"
                  onClick={() => void updateProfile.mutateAsync({ voice_sample_url: null })}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#E76F51] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
              <audio controls src={me.user.voice_sample_url} className="w-full" />
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* Sub-sheet: My plan */}
      {view === "plan" ? (
        <div className="space-y-4">
          <Card selected className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
              Current status
            </div>
            <div className="font-display text-2xl font-bold text-[#FDF6E3] capitalize">
              {me.entitlements.plan} access
            </div>
            <p className="text-xs text-[#C8D8E0]">
              Includes 1 audiobook and 1 video creation per month plus 50 grounded avatar messages daily.
            </p>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Card className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
                Monthly
              </div>
              <div className="font-display text-2xl font-bold text-[#FDF6E3]">KSh 1,000</div>
              <p className="text-xs text-[#C8D8E0]">Flexible monthly preservation for your tree.</p>
            </Card>
            <Card selected className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                Annual · Best value
              </div>
              <div className="font-display text-2xl font-bold text-[#FDF6E3]">KSh 10,800</div>
              <p className="text-xs text-[#C8D8E0]">Save 10% across a full year of stories.</p>
            </Card>
          </div>

          <p className="text-xs text-[#7AAABB]">
            Paid billing activates once store subscriptions are enabled for this build. Your stories remain safe and exportable anytime.
          </p>
        </div>
      ) : null}

      {/* Sub-sheet: Notifications */}
      {view === "notifications" ? (
        <Card className="divide-y divide-white/10">
          <Toggle
            label="Daily watering"
            description="Gentle reminder when today's daily question is ready."
            checked={me.user.notification_prefs.daily_watering}
            onChange={(v) => void handleTogglePref("daily_watering", v)}
          />
          <Toggle
            label="Streak warning"
            description="Alert before your tree's leaves begin to dry."
            checked={me.user.notification_prefs.streak_warning}
            onChange={(v) => void handleTogglePref("streak_warning", v)}
          />
          <Toggle
            label="Family activity"
            description="Know when invited relatives add a story or photo."
            checked={me.user.notification_prefs.family_activity}
            onChange={(v) => void handleTogglePref("family_activity", v)}
          />
          <Toggle
            label="Milestones"
            description="Celebrate tree growth stages and newly unlocked badges."
            checked={me.user.notification_prefs.milestones}
            onChange={(v) => void handleTogglePref("milestones", v)}
          />
        </Card>
      ) : null}

      {/* Sub-sheet: Achievements */}
      {view === "achievements" ? (
        <div className="grid grid-cols-2 gap-3">
          {BADGE_DEFINITIONS.map((badge) => {
            const earned = me.badges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-[16px] border p-3.5 space-y-2 transition ${
                  earned
                    ? "bg-[#2A9D8F]/18 border-[#E9C46A]/60 text-[#FDF6E3]"
                    : "bg-[#1A3040]/70 border-[#2D4F64] text-[#7AAABB] opacity-65"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full ${
                      earned
                        ? "bg-[#E9C46A]/20 text-[#E9C46A]"
                        : "bg-[#253F52] text-[#5A8090]"
                    }`}
                  >
                    <Award className="h-5 w-5" />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.08em]">
                    {earned ? "Earned" : "Locked"}
                  </span>
                </div>
                <div className="font-display text-base font-bold leading-snug">{badge.name}</div>
                <p className="text-xs leading-snug opacity-85">{badge.requirement}</p>
              </div>
            );
          })}
        </div>
      ) : null}
    </GlassSheet>
  );
}

import { getSignedObjectUrl } from "./storage.js";

export type ProfileRow = {
  id: string;
  phone?: string | null;
  email?: string | null;
  full_name: string;
  avatar_url: string | null;
  avatar_storage_key?: string | null;
  voice_sample_url?: string | null;
  avatar_uploaded_at: string | null;
  currency?: string;
  country_code: string;
  timezone_offset: number;
  ai_visual_consent: boolean;
  subscription_status: string;
  subscription_plan?: string;
  subscription_expires_at?: string | null;
  grace_period_ends_at?: string | null;
  notification_prefs?: Record<string, boolean>;
  device_push_token?: string | null;
  device_platform?: "ios" | "android" | null;
  is_demo_unlocked: boolean;
  created_at: string;
  updated_at: string;
};

export async function serializeProfile(profile: ProfileRow) {
  const avatarUrl = profile.avatar_storage_key
    ? await getSignedObjectUrl(profile.avatar_storage_key)
    : profile.avatar_url;
  const voiceSampleUrl =
    profile.voice_sample_url && !profile.voice_sample_url.startsWith("http")
      ? await getSignedObjectUrl(profile.voice_sample_url)
      : profile.voice_sample_url ?? null;

  return {
    id: profile.id,
    phone: profile.phone ?? null,
    email: profile.email ?? null,
    full_name: profile.full_name,
    avatar_url: avatarUrl,
    voice_sample_url: voiceSampleUrl,
    currency: profile.currency ?? "KES",
    avatar_uploaded_at: profile.avatar_uploaded_at,
    country_code: profile.country_code,
    timezone_offset: Number(profile.timezone_offset),
    ai_visual_consent: profile.ai_visual_consent,
    subscription_status: profile.subscription_status,
    subscription_plan: profile.subscription_plan ?? "monthly",
    subscription_expires_at: profile.subscription_expires_at ?? null,
    grace_period_ends_at: profile.grace_period_ends_at ?? null,
    notification_prefs: profile.notification_prefs ?? {
      daily_watering: true,
      streak_warning: true,
      family_activity: true,
      milestones: false,
    },
    device_push_token: profile.device_push_token ?? null,
    device_platform: profile.device_platform ?? null,
    is_demo_unlocked: profile.is_demo_unlocked ?? false,
    created_at: profile.created_at,
    updated_at: profile.updated_at,
  };
}

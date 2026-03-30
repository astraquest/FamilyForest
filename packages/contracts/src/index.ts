import { z } from "zod";

export const archiveCategories = [
  "Childhood",
  "Career",
  "Faith",
  "Community",
  "Hobbies",
  "Legacy",
  "Family",
  "Wisdom",
] as const;

export const treeParts = [
  "roots",
  "trunk",
  "bark",
  "branches",
  "leaves",
  "flowers",
  "fruits",
  "crown",
] as const;

export const shadowTypes = ["broken_branch", "dry_leaves", "diseased_fruits", "scarred_bark"] as const;
export const treeSpecies = [
  "baobab",
  "acacia",
  "jacaranda",
  "mugumo",
  "sausage_tree",
  "flame_tree",
  "yellowwood",
  "marula",
  "olive",
  "sycamore_fig",
  "fever_tree",
  "podocarpus",
  "oak",
  "willow",
  "maple",
  "cedar",
  "pine",
  "cherry_blossom",
] as const;
export const storyStatuses = ["pending", "processing", "complete", "failed"] as const;
export const mediaStatuses = ["queued", "processing", "completed", "failed"] as const;
export const mediaPrivacy = ["private", "family", "public"] as const;
export const currencies = ["KES", "USD", "GBP", "EUR"] as const;
export const notificationPlatforms = ["ios", "android"] as const;
export const subscriptionPlans = ["monthly", "annual"] as const;
export const paymentMethods = ["mpesa", "stripe"] as const;
export const paymentTypes = ["tree_setup", "subscription", "additional_tree"] as const;
export const paymentStatuses = ["pending", "completed", "failed", "refunded"] as const;

export const responseEnvelope = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
    meta: z.record(z.string(), z.unknown()).optional(),
  });

export const errorEnvelope = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    field: z.string().optional(),
  }),
});

export const registerEmailSchema = z.object({
  email: z.email(),
  password: z
    .string()
    .min(10)
    .regex(/[A-Z]/, "Must include an uppercase letter.")
    .regex(/[a-z]/, "Must include a lowercase letter.")
    .regex(/[0-9]/, "Must include a number."),
  full_name: z.string().min(2),
  device_id: z.string().min(8),
  country_code: z.string().min(2).max(3).default("KE"),
  timezone_offset: z.number().int().min(-12).max(14).default(3),
});

export const sendOtpSchema = z.object({
  phone: z.string().min(8).max(20),
});

export const verifyOtpSchema = z.object({
  phone: z.string().min(8).max(20),
  otp: z.string().length(6),
  device_id: z.string().min(8),
});

export const loginEmailSchema = z.object({
  email: z.email(),
  password: z.string().min(10),
  device_id: z.string().min(8),
});

export const refreshSessionSchema = z.object({
  refresh_token: z.string().min(20),
  device_id: z.string().min(8),
});

export const requestPasswordResetSchema = z.object({
  email: z.email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20),
  password: z
    .string()
    .min(10)
    .regex(/[A-Z]/, "Must include an uppercase letter.")
    .regex(/[a-z]/, "Must include a lowercase letter.")
    .regex(/[0-9]/, "Must include a number."),
});

export const profileSchema = z.object({
  id: z.string().uuid(),
  phone: z.string().nullable().optional(),
  email: z.email().nullable().optional(),
  full_name: z.string(),
  avatar_url: z.string().url().nullable(),
  voice_sample_url: z.string().url().nullable().optional(),
  currency: z.enum(currencies),
  avatar_uploaded_at: z.string().nullable(),
  country_code: z.string(),
  timezone_offset: z.number().int(),
  ai_visual_consent: z.boolean(),
  subscription_status: z.enum(["trial", "active", "grace", "expired", "cancelled"]),
  subscription_plan: z.enum(subscriptionPlans),
  subscription_expires_at: z.string().nullable().optional(),
  grace_period_ends_at: z.string().nullable().optional(),
  notification_prefs: z
    .object({
      daily_watering: z.boolean(),
      streak_warning: z.boolean(),
      family_activity: z.boolean(),
      milestones: z.boolean(),
    })
    .optional(),
  device_push_token: z.string().nullable().optional(),
  device_platform: z.enum(notificationPlatforms).nullable().optional(),
  is_demo_unlocked: z.boolean().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const treeSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  subject_name: z.string(),
  subject_nickname: z.string().nullable(),
  subject_dob: z.string().nullable(),
  subject_birth_country: z.string().nullable(),
  subject_current_country: z.string().nullable(),
  subject_is_living: z.boolean(),
  tree_mode: z.enum(["autobiography", "biography", "family_forest"]),
  tree_species: z.enum(treeSpecies),
  story_count: z.number().int().nonnegative(),
  is_public: z.boolean(),
  avatar_activated: z.boolean().optional(),
  avatar_consent_given: z.boolean().optional(),
  is_featured: z.boolean(),
  figure_role: z.string().nullable(),
  figure_bio: z.string().nullable(),
  family_forest_id: z.string().uuid().nullable().optional(),
  version: z.number().int().positive(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const storySchema = z.object({
  id: z.string().uuid(),
  tree_id: z.string().uuid(),
  contributor_id: z.string().uuid(),
  title: z.string().nullable(),
  content_text: z.string().nullable(),
  content_type: z.enum(["text", "voice", "photo", "mixed"]),
  voice_url: z.string().url().nullable().optional(),
  photo_urls: z.array(z.string().url()).optional(),
  tree_part: z.enum(treeParts).nullable(),
  archive_category: z.enum(archiveCategories).nullable(),
  tags: z.array(z.string()).optional(),
  processing_status: z.enum(storyStatuses),
  is_shadow: z.boolean(),
  shadow_reason: z.string().nullable().optional(),
  shadow_type: z.enum(shadowTypes).nullable().optional(),
  is_approved: z.boolean(),
  memory_date: z.string().nullable(),
  embedding: z.array(z.number()).optional().nullable(),
  version: z.number().int().positive(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const generatedMediaSchema = z.object({
  id: z.string().uuid(),
  tree_id: z.string().uuid(),
  created_by: z.string().uuid(),
  type: z.enum(["audio", "video"]),
  title: z.string(),
  chapter: z.string(),
  length: z.enum(["short", "medium", "long"]),
  duration: z.string().nullable(),
  file_url: z.string().url().nullable(),
  thumbnail_url: z.string().url().nullable(),
  privacy: z.enum(mediaPrivacy),
  status: z.enum(mediaStatuses),
  job_id: z.string().nullable().optional(),
  created_at: z.string(),
});

export const todayPromptSchema = z.object({
  id: z.string().uuid(),
  question_text: z.string(),
  archive_category: z.enum(archiveCategories),
  created_at: z.string(),
});

export const updateTreeSchema = z.object({
  subject_name: z.string().min(2).optional(),
  subject_nickname: z.string().optional().nullable(),
  subject_dob: z.string().optional().nullable(),
  subject_birth_country: z.string().optional().nullable(),
  subject_current_country: z.string().optional().nullable(),
  subject_is_living: z.boolean().optional(),
  tree_species: z.enum(treeSpecies).optional(),
  is_public: z.boolean().optional(),
  avatar_activated: z.boolean().optional(),
  avatar_consent_given: z.boolean().optional(),
  version: z.number().int().positive(),
});

export const createTreeSchema = z.object({
  subject_name: z.string().min(2),
  subject_nickname: z.string().optional().nullable(),
  subject_dob: z.string().optional().nullable(),
  subject_birth_country: z.string().optional().nullable(),
  subject_current_country: z.string().optional().nullable(),
  subject_is_living: z.boolean().default(true),
  tree_mode: z.enum(["autobiography", "biography", "family_forest"]),
  tree_species: z.enum(treeSpecies),
  is_public: z.boolean().default(false),
});

export const createStorySchema = z.object({
  title: z.string().optional().nullable(),
  content_text: z.string().min(8).optional().nullable(),
  content_type: z.enum(["text", "voice", "photo", "mixed"]).default("text"),
  question_tag: z.enum(["Childhood", "Career", "Faith", "Family"]).optional(),
  memory_date: z.string().optional().nullable(),
  voice_url: z.string().url().optional().nullable(),
  photo_urls: z.array(z.string().url()).max(5).optional(),
});

export const updateStorySchema = z.object({
  title: z.string().optional().nullable(),
  content_text: z.string().min(8).optional().nullable(),
  photo_urls: z.array(z.string().url()).max(5).optional(),
  voice_url: z.string().url().optional().nullable(),
  version: z.number().int().positive(),
});

export const chatMessageSchema = z.object({
  treeId: z.string().uuid(),
  message: z.string().min(1),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .default([]),
});

export const generateRequestSchema = z.object({
  treeId: z.string().uuid(),
  type: z.enum(["audio", "video"]),
  chapter: z.enum(archiveCategories),
  length: z.enum(["short", "medium", "long"]),
  privacy: z.enum(mediaPrivacy),
  idempotency_key: z.string().uuid(),
});

export const updateMediaPrivacySchema = z.object({
  privacy: z.enum(mediaPrivacy),
});

export const inviteContributorSchema = z.object({
  phone_or_email: z.string().min(3),
  role: z.enum(["contributor", "viewer"]),
});

export const updateProfileSchema = z.object({
  full_name: z.string().min(2).optional(),
  currency: z.enum(currencies).optional(),
  country_code: z.string().min(2).max(3).optional(),
  timezone_offset: z.number().int().min(-12).max(14).optional(),
  ai_visual_consent: z.boolean().optional(),
});

export const updateNotificationPrefsSchema = z.object({
  daily_watering: z.boolean().optional(),
  streak_warning: z.boolean().optional(),
  family_activity: z.boolean().optional(),
  milestones: z.boolean().optional(),
});

export const updateDeviceTokenSchema = z.object({
  token: z.string().min(16),
  platform: z.enum(notificationPlatforms),
});

export const voiceSynthesisSchema = z.object({
  text: z.string().min(1).max(8000),
  voice_id: z.string().optional(),
});

export const paymentIntentSchema = z.object({
  amount: z.number().int().positive(),
  currency: z.enum(currencies),
  treeId: z.string().uuid().optional(),
  planType: z.enum(paymentTypes),
  idempotency_key: z.string().uuid(),
});

export const mpesaInitiateSchema = paymentIntentSchema.extend({
  phone: z.string().min(8).max(20),
});

export const paymentStatusSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  tree_id: z.string().uuid().nullable().optional(),
  amount: z.number().int().positive(),
  currency: z.enum(currencies),
  payment_method: z.enum(paymentMethods),
  payment_type: z.enum(paymentTypes),
  status: z.enum(paymentStatuses),
  external_reference: z.string().nullable().optional(),
  idempotency_key: z.string().nullable().optional(),
  created_at: z.string(),
});

export type ArchiveCategory = (typeof archiveCategories)[number];
export type TreePart = (typeof treeParts)[number];
export type TreeSpecies = (typeof treeSpecies)[number];
export type StoryStatus = (typeof storyStatuses)[number];
export type ShadowType = (typeof shadowTypes)[number];
export type Currency = (typeof currencies)[number];

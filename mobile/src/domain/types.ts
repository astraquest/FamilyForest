export const CATEGORIES = [
  "Childhood",
  "Career",
  "Faith",
  "Community",
  "Hobbies",
  "Legacy",
  "Family",
  "Wisdom",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type TreePart =
  | "roots"
  | "trunk"
  | "bark"
  | "branches"
  | "leaves"
  | "flowers"
  | "fruit"
  | "crown";

export type Status = "pending" | "processing" | "complete" | "failed";

export const SPECIES_LIST = [
  "mugumo",
  "baobab",
  "mvule",
  "nandi",
  "acacia",
  "croton",
  "olive",
  "fever",
  "bamboo",
  "coconut",
  "moringa",
  "mgunga",
] as const;

export type Species = (typeof SPECIES_LIST)[number];
export type TreeMode = "autobiography" | "biography" | "family_forest";
export type Privacy = "private" | "family" | "public";
export type MemberRole = "owner" | "contributor" | "viewer";

export interface NotificationPrefs {
  daily_watering: boolean;
  streak_warning: boolean;
  family_activity: boolean;
  milestones: boolean;
}

export interface User {
  id: string;
  phone: string | null;
  email: string | null;
  full_name: string;
  avatar_url?: string | null;
  voice_sample_url?: string | null;
  tz_offset: number;
  notification_prefs: NotificationPrefs;
}

export interface Tree {
  id: string;
  subject_name: string;
  nickname?: string | null;
  dob?: string | null;
  species: Species;
  mode: TreeMode;
  alive: boolean;
  story_count: number;
  chat_consent_given?: boolean;
}

export interface Story {
  id: string;
  text: string;
  category: Category | null;
  status: Status;
  version: number;
  created_at: string;
  contributor_name: string;
  contributor_id: string;
  photo_url?: string;
  audio_url?: string;
  content_type: "text" | "voice";
  prompt_id?: string | null;
}

export interface StreakState {
  current: number;
  longest: number;
  watered_today: boolean;
  missed_days: number;
  is_dry: boolean;
  consecutive_restore_days: number;
  last_watered_day: string | null;
}

export interface Member {
  id: string;
  name: string;
  contact: string;
  role: MemberRole;
  share_pct: number;
  pending: boolean;
  invite_code?: string;
}

export interface Creation {
  id: string;
  type: "audio" | "video";
  chapter: string;
  length: "short" | "medium" | "long";
  status: "queued" | "processing" | "completed" | "failed";
  stage_label?: string;
  file_url?: string;
  duration_sec?: number;
  transcript?: string;
  story_count_used?: number;
  privacy: Privacy;
  created_at: string;
}

export interface Entitlements {
  plan: "trial" | "monthly" | "annual" | "none";
  renews_at?: string;
  trial_ends_at?: string;
  grace_ends_at?: string;
  setup_paid: boolean;
}

export interface UsageLimits {
  audio_used_this_month: number;
  video_used_this_month: number;
  audio_limit: number;
  video_limit: number;
  resets_on: string;
  chat_messages_today: number;
  chat_daily_limit: number;
}

export type BadgeId =
  | "first_seed"
  | "faithful_waterer"
  | "river_flow"
  | "the_storyteller"
  | "elders_voice"
  | "forest_builder"
  | "voice_keeper"
  | "memory_keeper";

export interface CelebrationEvent {
  id: string;
  kind: "badge" | "stage" | "milestone";
  title: string;
  subtitle: string;
}

export interface DailyQuestion {
  id: string;
  category: Category;
  text: string;
  answered: boolean;
}

export interface Me {
  user: User;
  tree: Tree | null;
  stories: Story[];
  streak: StreakState;
  badges: BadgeId[];
  entitlements: Entitlements;
  members: Member[];
  creations: Creation[];
  usage: UsageLimits;
  daily_question: DailyQuestion | null;
}

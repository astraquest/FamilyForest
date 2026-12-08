import { randomUUID } from "node:crypto";
import { classifyStoryCategory, normalizeWords } from "../domain/categories";
import { buildDailyQuestion } from "../domain/dailyQuestion";
import { evaluateBadges } from "../domain/badges";
import { normalizePhone, validatePhone } from "../domain/phone";
import { computeStreak, localDayKey } from "../domain/streak";
import type {
  BadgeId,
  Category,
  Creation,
  Entitlements,
  Me,
  Member,
  MemberRole,
  NotificationPrefs,
  Privacy,
  Species,
  Story,
  Tree,
  TreeMode,
  User,
} from "../domain/types";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface InternalUser extends User {
  created_at: string;
}

interface InternalTree extends Tree {
  owner_id: string;
  created_at: string;
}

interface InternalStory extends Story {
  tree_id: string;
  deleted_at: string | null;
}

interface InternalMember {
  id: string;
  tree_id: string;
  user_id: string | null;
  name: string;
  contact: string;
  role: MemberRole;
  pending: boolean;
  invite_code?: string;
}

interface InternalCreation extends Creation {
  tree_id: string;
  user_id: string;
  idempotency_key: string;
  month_key: string;
}

interface OtpRecord {
  code: string;
  expiresAt: number;
  wrongAttempts: number;
  lockedUntil: number;
  sentTimestamps: number[];
}

interface RefreshRecord {
  userId: string;
  deviceId: string;
  used: boolean;
}

interface MediaAsset {
  id: string;
  userId: string;
  mime: string;
  buffer: Buffer;
}

/**
 * Generates a gentle, genuine PCM WAV audio buffer (ambient acoustic chime chord)
 * so <audio> players play real audio bytes with real duration, seek, and playbackRate.
 */
function generateWarmAmbientWav(durationSec: number): Buffer {
  const sampleRate = 16000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  const freqs = [220, 277.18, 329.63, 440]; // Warm A major triad
  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const envelope = Math.min(1, t / 0.6) * Math.min(1, (durationSec - t) / 0.8);
    const pulse = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.25 * t);
    let sample = 0;
    for (const f of freqs) {
      sample += Math.sin(2 * Math.PI * f * t) / freqs.length;
    }
    const val = Math.max(-1, Math.min(1, sample * 0.18 * envelope * pulse));
    buffer.writeInt16LE(Math.round(val * 32767), 44 + i * 2);
  }
  return buffer;
}

const DEFAULT_NOTIFS: NotificationPrefs = {
  daily_watering: true,
  streak_warning: true,
  family_activity: true,
  milestones: true,
};

function currentMonthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function nextMonthResetDate(): string {
  const now = new Date();
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return next.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

class FamilyForestV2Store {
  users = new Map<string, InternalUser>();
  phoneIndex = new Map<string, string>(); // normalized phone -> userId
  otps = new Map<string, OtpRecord>();
  accessTokens = new Map<string, { userId: string; deviceId: string }>();
  refreshTokens = new Map<string, RefreshRecord>();
  trees = new Map<string, InternalTree>();
  stories = new Map<string, InternalStory>();
  members = new Map<string, InternalMember>();
  creations = new Map<string, InternalCreation>();
  badges = new Map<string, BadgeId[]>(); // userId -> BadgeId[]
  entitlements = new Map<string, Entitlements>();
  usedPromptIds = new Map<string, string[]>(); // treeId -> promptIds
  chatDailyCounts = new Map<string, number>(); // `${userId}:${dayKey}` -> count
  mediaAssets = new Map<string, MediaAsset>();
  analytics: Array<{ event: string; userId?: string; meta?: Record<string, unknown>; at: string }> = [];

  track(event: string, userId?: string, meta?: Record<string, unknown>) {
    this.analytics.push({ event, userId, meta, at: new Date().toISOString() });
    if (this.analytics.length > 500) this.analytics.shift();
  }

  sendOtp(rawPhone: string): { phone: string; dev_code: string; cooldown_sec: number } {
    const err = validatePhone(rawPhone);
    if (err) throw new ApiError(400, err);
    const phone = normalizePhone(rawPhone);
    const now = Date.now();
    const hourAgo = now - 3_600_000;

    const existing = this.otps.get(phone);
    if (existing && existing.lockedUntil > now) {
      const mins = Math.ceil((existing.lockedUntil - now) / 60_000);
      throw new ApiError(429, `Too many incorrect attempts. Try again in ${mins} minute(s).`);
    }

    const recentSends = (existing?.sentTimestamps ?? []).filter((ts) => ts > hourAgo);
    if (recentSends.length >= 5) {
      throw new ApiError(429, "Maximum 5 verification codes per hour for this phone.");
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.otps.set(phone, {
      code,
      expiresAt: now + 10 * 60_000,
      wrongAttempts: 0,
      lockedUntil: 0,
      sentTimestamps: [...recentSends, now],
    });

    return { phone, dev_code: code, cooldown_sec: 30 };
  }

  verifyOtp(rawPhone: string, code: string, deviceId: string) {
    const phone = normalizePhone(rawPhone);
    const record = this.otps.get(phone);
    const now = Date.now();

    if (!record) {
      throw new ApiError(400, "No active verification code for this number. Request a new code.");
    }
    if (record.lockedUntil > now) {
      const mins = Math.ceil((record.lockedUntil - now) / 60_000);
      throw new ApiError(429, `Too many wrong tries. Account locked for ${mins} minute(s).`);
    }
    if (record.expiresAt < now) {
      throw new ApiError(400, "Verification code expired. Please request a new one.");
    }
    if (record.code !== code.trim()) {
      record.wrongAttempts += 1;
      if (record.wrongAttempts >= 5) {
        record.lockedUntil = now + 30 * 60_000;
        throw new ApiError(429, "5 incorrect attempts. Verification locked for 30 minutes.");
      }
      throw new ApiError(400, `Incorrect verification code. ${5 - record.wrongAttempts} attempts left.`);
    }

    this.otps.delete(phone);

    let userId = this.phoneIndex.get(phone);
    if (!userId) {
      userId = randomUUID();
      const trialEnds = new Date(Date.now() + 7 * 86_400_000).toISOString();
      const user: InternalUser = {
        id: userId,
        phone,
        email: null,
        full_name: "",
        avatar_url: null,
        voice_sample_url: null,
        tz_offset: 3,
        notification_prefs: { ...DEFAULT_NOTIFS },
        created_at: new Date().toISOString(),
      };
      this.users.set(userId, user);
      this.phoneIndex.set(phone, userId);
      this.badges.set(userId, []);
      this.entitlements.set(userId, {
        plan: "trial",
        trial_ends_at: trialEnds,
        setup_paid: true,
      });
      this.track("signup", userId);
    }

    return this.issueTokenPair(userId, deviceId);
  }

  private issueTokenPair(userId: string, deviceId: string) {
    const access = `ff_acc_${randomUUID().replace(/-/g, "")}`;
    const refresh = `ff_ref_${randomUUID().replace(/-/g, "")}`;
    this.accessTokens.set(access, { userId, deviceId });
    this.refreshTokens.set(refresh, { userId, deviceId, used: false });
    return { access, refresh };
  }

  private revokeAllUserSessions(userId: string) {
    for (const [token, entry] of this.accessTokens.entries()) {
      if (entry.userId === userId) this.accessTokens.delete(token);
    }
    for (const [token, entry] of this.refreshTokens.entries()) {
      if (entry.userId === userId) this.refreshTokens.delete(token);
    }
  }

  refreshSession(refreshToken: string, deviceId: string) {
    const record = this.refreshTokens.get(refreshToken);
    if (!record) {
      throw new ApiError(401, "Session expired. Please sign in again.");
    }
    if (record.used || record.deviceId !== deviceId) {
      // PRD §6.1 — rotating refresh; reuse or wrong device revokes all sessions
      this.revokeAllUserSessions(record.userId);
      throw new ApiError(401, "Session security mismatch. All sessions revoked; please sign in again.");
    }
    record.used = true;
    return this.issueTokenPair(record.userId, deviceId);
  }

  logout(accessToken?: string | null, refreshToken?: string | null) {
    if (accessToken) this.accessTokens.delete(accessToken);
    if (refreshToken) this.refreshTokens.delete(refreshToken);
  }

  authenticateAccess(token?: string | null): InternalUser | null {
    if (!token) return null;
    const entry = this.accessTokens.get(token);
    if (!entry) return null;
    return this.users.get(entry.userId) ?? null;
  }

  private getUserPrimaryTree(userId: string): InternalTree | null {
    const owned = [...this.trees.values()].find((t) => t.owner_id === userId);
    if (owned) return owned;
    const membership = [...this.members.values()].find(
      (m) => m.user_id === userId && !m.pending,
    );
    if (membership) return this.trees.get(membership.tree_id) ?? null;
    return null;
  }

  private listTreeStories(treeId: string): InternalStory[] {
    return [...this.stories.values()]
      .filter((s) => s.tree_id === treeId && s.deleted_at === null)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  private computeMembersWithShares(tree: InternalTree, stories: InternalStory[]): Member[] {
    const owner = this.users.get(tree.owner_id);
    const completeStories = stories.filter((s) => s.status === "complete");
    const total = completeStories.length;

    const invited = [...this.members.values()].filter((m) => m.tree_id === tree.id);
    const countByContributor = (id: string | null) =>
      id ? completeStories.filter((s) => s.contributor_id === id).length : 0;

    const ownerCount = countByContributor(tree.owner_id);
    const ownerShare = total > 0 ? Math.round((ownerCount / total) * 100) : 100;

    const list: Member[] = [
      {
        id: tree.owner_id,
        name: owner?.full_name || owner?.phone || "You",
        contact: owner?.phone || owner?.email || "",
        role: "owner",
        share_pct: ownerShare,
        pending: false,
      },
    ];

    for (const m of invited) {
      const c = countByContributor(m.user_id);
      list.push({
        id: m.id,
        name: m.name,
        contact: m.contact,
        role: m.role,
        share_pct: total > 0 ? Math.round((c / total) * 100) : 0,
        pending: m.pending,
        invite_code: m.invite_code,
      });
    }

    return list;
  }

  getMe(userId: string): Me {
    const user = this.users.get(userId);
    if (!user) throw new ApiError(401, "Account not found.");

    const tree = this.getUserPrimaryTree(userId);
    const stories = tree ? this.listTreeStories(tree.id).slice(0, 500) : [];
    const completeStories = stories.filter((s) => s.status === "complete");

    if (tree) {
      tree.story_count = completeStories.length;
    }

    const streak = computeStreak(
      stories.map((s) => s.created_at),
      new Date(),
      user.tz_offset,
    );

    const members = tree ? this.computeMembersWithShares(tree, stories) : [];
    const existingBadges = this.badges.get(userId) ?? [];
    const { allBadges } = evaluateBadges({
      stories,
      streak,
      members,
      existingBadges,
    });
    this.badges.set(userId, allBadges);

    const monthKey = currentMonthKey();
    const userCreations = [...this.creations.values()]
      .filter((c) => tree && c.tree_id === tree.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    const audioUsed = [...this.creations.values()].filter(
      (c) => c.user_id === userId && c.month_key === monthKey && c.type === "audio" && c.status !== "failed",
    ).length;
    const videoUsed = [...this.creations.values()].filter(
      (c) => c.user_id === userId && c.month_key === monthKey && c.type === "video" && c.status !== "failed",
    ).length;

    const todayKey = localDayKey(new Date(), user.tz_offset);
    const chatToday = this.chatDailyCounts.get(`${userId}:${todayKey}`) ?? 0;

    const dailyQuestion = tree
      ? buildDailyQuestion({
          subjectName: tree.subject_name,
          stories,
          usedPromptIds: this.usedPromptIds.get(tree.id) ?? [],
          answeredToday: streak.watered_today,
        })
      : null;

    const entitlements = this.entitlements.get(userId) ?? {
      plan: "trial",
      setup_paid: true,
    };

    return {
      user: {
        id: user.id,
        phone: user.phone,
        email: user.email,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
        voice_sample_url: user.voice_sample_url,
        tz_offset: user.tz_offset,
        notification_prefs: user.notification_prefs,
      },
      tree: tree
        ? {
            id: tree.id,
            subject_name: tree.subject_name,
            nickname: tree.nickname,
            dob: tree.dob,
            species: tree.species,
            mode: tree.mode,
            alive: tree.alive,
            story_count: tree.story_count,
            chat_consent_given: tree.chat_consent_given,
          }
        : null,
      stories,
      streak,
      badges: allBadges,
      entitlements,
      members,
      creations: userCreations,
      usage: {
        audio_used_this_month: audioUsed,
        video_used_this_month: videoUsed,
        audio_limit: 1,
        video_limit: 1,
        resets_on: nextMonthResetDate(),
        chat_messages_today: chatToday,
        chat_daily_limit: 50,
      },
      daily_question: dailyQuestion,
    };
  }

  updateMe(
    userId: string,
    patch: {
      full_name?: string;
      email?: string | null;
      avatar_url?: string | null;
      voice_sample_url?: string | null;
      tz_offset?: number;
      notification_prefs?: Partial<NotificationPrefs>;
    },
  ): User {
    const user = this.users.get(userId);
    if (!user) throw new ApiError(404, "User not found.");

    if (patch.email !== undefined && patch.email !== null && patch.email.trim() !== "") {
      const normalizedEmail = patch.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new ApiError(400, "Enter a valid email address.");
      }
      const conflict = [...this.users.values()].some(
        (other) => other.id !== userId && other.email?.toLowerCase() === normalizedEmail,
      );
      if (conflict) {
        throw new ApiError(409, "That email address is already registered to another account.");
      }
      user.email = normalizedEmail;
    } else if (patch.email === null || patch.email === "") {
      user.email = null;
    }

    if (patch.full_name !== undefined) {
      user.full_name = patch.full_name.trim();
    }
    if (patch.avatar_url !== undefined) {
      user.avatar_url = patch.avatar_url;
    }
    if (patch.voice_sample_url !== undefined) {
      user.voice_sample_url = patch.voice_sample_url;
    }
    if (typeof patch.tz_offset === "number" && patch.tz_offset >= -12 && patch.tz_offset <= 14) {
      user.tz_offset = Math.round(patch.tz_offset);
    }
    if (patch.notification_prefs) {
      user.notification_prefs = {
        ...user.notification_prefs,
        ...patch.notification_prefs,
      };
    }

    return user;
  }

  deleteAccount(userId: string) {
    const user = this.users.get(userId);
    if (!user) return;
    if (user.phone) this.phoneIndex.delete(user.phone);
    this.revokeAllUserSessions(userId);
    this.users.delete(userId);
    this.badges.delete(userId);
    this.entitlements.delete(userId);

    for (const [tid, tree] of this.trees.entries()) {
      if (tree.owner_id === userId) {
        this.trees.delete(tid);
        for (const [sid, s] of this.stories.entries()) {
          if (s.tree_id === tid) this.stories.delete(sid);
        }
        for (const [mid, m] of this.members.entries()) {
          if (m.tree_id === tid) this.members.delete(mid);
        }
        for (const [cid, c] of this.creations.entries()) {
          if (c.tree_id === tid) this.creations.delete(cid);
        }
      }
    }
    for (const [aid, asset] of this.mediaAssets.entries()) {
      if (asset.userId === userId) this.mediaAssets.delete(aid);
    }
  }

  createTree(
    userId: string,
    input: {
      subject_name: string;
      nickname?: string | null;
      dob?: string | null;
      species: Species;
      mode: TreeMode;
      alive: boolean;
    },
  ): Tree {
    const existing = [...this.trees.values()].find((t) => t.owner_id === userId);
    if (existing) {
      throw new ApiError(409, "You already have a tree on this account.");
    }
    const name = input.subject_name.trim();
    if (name.length < 2) {
      throw new ApiError(400, "Please enter the person's name (at least 2 characters).");
    }

    const id = randomUUID();
    const tree: InternalTree = {
      id,
      owner_id: userId,
      subject_name: name,
      nickname: input.nickname?.trim() || null,
      dob: input.dob?.trim() || null,
      species: input.species,
      mode: input.mode,
      alive: Boolean(input.alive),
      story_count: 0,
      chat_consent_given: true,
      created_at: new Date().toISOString(),
    };
    this.trees.set(id, tree);
    this.usedPromptIds.set(id, []);
    this.track("onboarding_complete", userId, { species: input.species, mode: input.mode });
    return tree;
  }

  private assertTreeAccess(userId: string, treeId: string, requireWrite = false): InternalTree {
    const tree = this.trees.get(treeId);
    if (!tree) throw new ApiError(404, "Tree not found.");
    if (tree.owner_id === userId) return tree;
    const member = [...this.members.values()].find(
      (m) => m.tree_id === treeId && m.user_id === userId && !m.pending,
    );
    if (!member) throw new ApiError(403, "You do not have access to this tree.");
    if (requireWrite && member.role === "viewer") {
      throw new ApiError(403, "Viewers can read and listen, but only contributors can add stories.");
    }
    return tree;
  }

  createStory(
    userId: string,
    treeId: string,
    input: {
      text: string;
      category?: Category | null;
      type: "text" | "voice";
      photo_url?: string;
      audio_url?: string;
      prompt_id?: string | null;
    },
  ): { story: Story; badges_new: BadgeId[] } {
    const tree = this.assertTreeAccess(userId, treeId, true);
    const user = this.users.get(userId)!;
    const trimmed = input.text.trim();

    if (trimmed.length === 0 && !input.audio_url) {
      throw new ApiError(400, "Please write a memory or record a voice story before saving.");
    }
    if (trimmed.length > 2000) {
      throw new ApiError(400, "Stories can be up to 2,000 characters.");
    }

    const id = randomUUID();
    const finalCategory = classifyStoryCategory(trimmed || "voice memory", input.category);

    const story: InternalStory = {
      id,
      tree_id: treeId,
      text: trimmed || "Voice story recorded — add a written note anytime by editing.",
      category: input.category ?? null,
      status: "pending",
      version: 1,
      created_at: new Date().toISOString(),
      contributor_name: user.full_name || user.phone || "Family member",
      contributor_id: userId,
      photo_url: input.photo_url,
      audio_url: input.audio_url,
      content_type: input.type,
      prompt_id: input.prompt_id ?? null,
      deleted_at: null,
    };

    this.stories.set(id, story);

    if (input.prompt_id) {
      const used = this.usedPromptIds.get(treeId) ?? [];
      if (!used.includes(input.prompt_id)) {
        used.push(input.prompt_id);
        this.usedPromptIds.set(treeId, used);
      }
      this.track("daily_question_answered", userId, { prompt_id: input.prompt_id });
    }
    this.track("story_created", userId, { mode: input.type, hasPhoto: Boolean(input.photo_url) });

    // Server-owned story processing pipeline: pending -> processing -> complete
    // Runs async so client polls /me while pending/processing and reconciles when complete.
    setTimeout(() => {
      const current = this.stories.get(id);
      if (current && current.deleted_at === null && current.status === "pending") {
        current.status = "processing";
      }
    }, 150);

    setTimeout(() => {
      const current = this.stories.get(id);
      if (current && current.deleted_at === null && current.status !== "complete") {
        current.category = finalCategory;
        current.status = "complete";
        tree.story_count = this.listTreeStories(treeId).filter((s) => s.status === "complete").length;
      }
    }, 450);

    // Evaluate badges assuming this story will complete (so immediate response can preview newly earned)
    const storiesSnapshot = this.listTreeStories(treeId).map((s) =>
      s.id === id ? { ...s, status: "complete" as const, category: finalCategory } : s,
    );
    const streak = computeStreak(
      storiesSnapshot.map((s) => s.created_at),
      new Date(),
      user.tz_offset,
    );
    const members = this.computeMembersWithShares(tree, storiesSnapshot);
    const existingBadges = this.badges.get(userId) ?? [];
    const { allBadges, newlyEarned } = evaluateBadges({
      stories: storiesSnapshot,
      streak,
      members,
      existingBadges,
    });
    this.badges.set(userId, allBadges);

    return { story, badges_new: newlyEarned };
  }

  updateStory(
    userId: string,
    treeId: string,
    storyId: string,
    input: { text: string; version: number },
  ): Story {
    const tree = this.assertTreeAccess(userId, treeId, true);
    const story = this.stories.get(storyId);
    if (!story || story.tree_id !== treeId || story.deleted_at !== null) {
      throw new ApiError(404, "Story not found.");
    }
    if (input.version !== story.version) {
      throw new ApiError(409, "Story was changed elsewhere. Refreshing the latest version.");
    }
    const trimmed = input.text.trim();
    if (!trimmed) throw new ApiError(400, "Story text cannot be empty.");
    if (trimmed.length > 2000) throw new ApiError(400, "Stories can be up to 2,000 characters.");

    // PRD §4.3 — Editing sets story back to pending until reprocessed
    story.text = trimmed;
    story.version += 1;
    story.status = "pending";
    tree.story_count = this.listTreeStories(treeId).filter((s) => s.status === "complete").length;

    const nextCategory = classifyStoryCategory(trimmed, story.category);
    setTimeout(() => {
      const current = this.stories.get(storyId);
      if (current && current.deleted_at === null) {
        current.category = nextCategory;
        current.status = "complete";
        tree.story_count = this.listTreeStories(treeId).filter((s) => s.status === "complete").length;
      }
    }, 350);

    return story;
  }

  retryStory(userId: string, treeId: string, storyId: string): Story {
    const tree = this.assertTreeAccess(userId, treeId, true);
    const story = this.stories.get(storyId);
    if (!story || story.tree_id !== treeId || story.deleted_at !== null) {
      throw new ApiError(404, "Story not found.");
    }
    story.status = "processing";
    const category = classifyStoryCategory(story.text, story.category);
    setTimeout(() => {
      const current = this.stories.get(storyId);
      if (current && current.deleted_at === null) {
        current.category = category;
        current.status = "complete";
        tree.story_count = this.listTreeStories(treeId).filter((s) => s.status === "complete").length;
      }
    }, 300);
    return story;
  }

  deleteStory(userId: string, treeId: string, storyId: string) {
    const tree = this.assertTreeAccess(userId, treeId, true);
    const story = this.stories.get(storyId);
    if (!story || story.tree_id !== treeId || story.deleted_at !== null) {
      throw new ApiError(404, "Story not found.");
    }
    story.deleted_at = new Date().toISOString();
    tree.story_count = this.listTreeStories(treeId).filter((s) => s.status === "complete").length;
  }

  storeMedia(userId: string, mime: string, base64Data: string, kind: string): { asset_id: string; url: string } {
    const allowedImages = ["image/jpeg", "image/png", "image/webp"];
    const allowedAudio = ["audio/m4a", "audio/mp4", "audio/aac", "audio/mpeg", "audio/webm", "audio/ogg", "audio/wav"];
    const allowed = kind === "photo" || kind === "avatar" ? allowedImages : allowedAudio;

    const cleanMime = mime.split(";")[0].trim().toLowerCase();
    if (!allowed.includes(cleanMime)) {
      throw new ApiError(400, `Unsupported file format (${cleanMime}).`);
    }

    const buffer = Buffer.from(base64Data, "base64");
    const maxBytes = kind === "avatar" ? 5 * 1024 * 1024 : kind === "photo" ? 10 * 1024 * 1024 : 20 * 1024 * 1024;
    if (buffer.length > maxBytes) {
      throw new ApiError(400, "File exceeds maximum allowed size.");
    }

    const id = randomUUID();
    this.mediaAssets.set(id, { id, userId, mime: cleanMime, buffer });
    return { asset_id: id, url: `/api/media/files/${id}` };
  }

  getMediaAsset(assetId: string): MediaAsset | null {
    return this.mediaAssets.get(assetId) ?? null;
  }

  createInvite(userId: string, treeId: string, contact: string, role: "contributor" | "viewer") {
    const tree = this.assertTreeAccess(userId, treeId, true);
    if (tree.owner_id !== userId) {
      throw new ApiError(403, "Only the tree owner can send invitations.");
    }
    const clean = contact.trim();
    if (clean.length < 3) {
      throw new ApiError(400, "Enter a phone number or email address.");
    }

    const code = randomUUID().slice(0, 8).toUpperCase();
    const id = randomUUID();
    const member: InternalMember = {
      id,
      tree_id: treeId,
      user_id: null,
      name: clean,
      contact: clean,
      role,
      pending: true,
      invite_code: code,
    };
    this.members.set(id, member);
    this.track("invite_sent", userId, { role });

    return {
      invite: member,
      code,
      deep_link: `familyforest://join/${code}`,
      web_link: `/?join=${code}`,
    };
  }

  previewInvite(code: string) {
    const member = [...this.members.values()].find(
      (m) => m.invite_code?.toUpperCase() === code.trim().toUpperCase(),
    );
    if (!member) throw new ApiError(404, "Invite link is invalid or has already been removed.");
    const tree = this.trees.get(member.tree_id);
    if (!tree) throw new ApiError(404, "Tree not found.");
    const owner = this.users.get(tree.owner_id);
    return {
      code: member.invite_code,
      tree_name: tree.subject_name,
      species: tree.species,
      role: member.role,
      invited_by: owner?.full_name || owner?.phone || "Family member",
    };
  }

  acceptInvite(userId: string, code: string) {
    const member = [...this.members.values()].find(
      (m) => m.invite_code?.toUpperCase() === code.trim().toUpperCase(),
    );
    if (!member) throw new ApiError(404, "Invite link not found.");
    const user = this.users.get(userId);
    if (!user) throw new ApiError(401, "Sign in first to accept this invitation.");
    member.user_id = userId;
    member.name = user.full_name || user.phone || member.contact;
    member.pending = false;
    return { tree_id: member.tree_id, role: member.role };
  }

  removeMember(userId: string, treeId: string, memberId: string) {
    const tree = this.assertTreeAccess(userId, treeId, true);
    if (tree.owner_id !== userId) {
      throw new ApiError(403, "Only the tree owner can remove members.");
    }
    const member = this.members.get(memberId);
    if (!member || member.tree_id !== treeId) {
      throw new ApiError(404, "Member not found.");
    }
    this.members.delete(memberId);
  }

  /**
   * PRD v2.0 §6.2-5 & §8 — Chat retrieval strictly uses `complete`, non-deleted stories.
   * If nothing matches, replies verbatim: "I do not remember that. Perhaps someone can add it to my tree."
   */
  generateChatReply(userId: string, treeId: string, message: string): string {
    const tree = this.assertTreeAccess(userId, treeId, false);
    const user = this.users.get(userId)!;
    const todayKey = localDayKey(new Date(), user.tz_offset);
    const counterKey = `${userId}:${todayKey}`;
    const count = this.chatDailyCounts.get(counterKey) ?? 0;

    if (count >= 50) {
      throw new ApiError(429, "You have reached today's 50-message chat limit. Come back tomorrow.");
    }
    this.chatDailyCounts.set(counterKey, count + 1);
    this.track("chat_message", userId);

    const completeStories = this.listTreeStories(treeId).filter((s) => s.status === "complete");
    if (completeStories.length === 0) {
      return "I do not remember that. Perhaps someone can add it to my tree.";
    }

    const queryWords = normalizeWords(message);
    if (queryWords.length === 0) {
      return "I do not remember that. Perhaps someone can add it to my tree.";
    }

    const stopWords = new Set([
      "tell", "about", "your", "what", "when", "where", "were", "with", "that", "this",
      "from", "have", "they", "them", "would", "could", "there", "their", "remember", "most",
    ]);
    const meaningfulWords = queryWords.filter((w) => !stopWords.has(w));
    const searchWords = meaningfulWords.length > 0 ? meaningfulWords : queryWords;

    const scored = completeStories
      .map((story) => {
        const haystack = normalizeWords(`${story.category ?? ""} ${story.text}`);
        let score = 0;
        for (const word of searchWords) {
          if (haystack.includes(word)) score += 2;
          else if (haystack.some((h) => h.startsWith(word.slice(0, 4)) && word.length >= 4)) {
            score += 1;
          }
        }
        return { story, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    if (scored.length === 0) {
      return "I do not remember that. Perhaps someone can add it to my tree.";
    }

    const top = scored.slice(0, 2).map((s) => s.story);
    const quotes = top.map((s) => s.text.trim()).join(" ");
    return `From what has been preserved in my tree: ${quotes}`;
  }

  createGeneration(
    userId: string,
    treeId: string,
    input: {
      type: "audio" | "video";
      chapter: string;
      length: "short" | "medium" | "long";
      privacy: Privacy;
      idempotency_key: string;
    },
  ): Creation {
    const tree = this.assertTreeAccess(userId, treeId, false);
    const existingByKey = [...this.creations.values()].find(
      (c) => c.user_id === userId && c.idempotency_key === input.idempotency_key,
    );
    if (existingByKey) return existingByKey;

    const monthKey = currentMonthKey();
    const usedThisMonth = [...this.creations.values()].filter(
      (c) =>
        c.user_id === userId &&
        c.month_key === monthKey &&
        c.type === input.type &&
        c.status !== "failed",
    ).length;

    if (usedThisMonth >= 1) {
      throw new ApiError(
        402,
        `Monthly ${input.type === "audio" ? "audiobook" : "video"} limit reached (1/1 used). Resets on ${nextMonthResetDate()}.`,
      );
    }

    const completeStories = this.listTreeStories(treeId).filter((s) => s.status === "complete");
    const chapterStories =
      input.chapter === "Full Life Story"
        ? completeStories
        : completeStories.filter((s) =>
            input.chapter.toLowerCase().includes((s.category ?? "").toLowerCase()),
          );
    const selectedStories = chapterStories.length > 0 ? chapterStories : completeStories;
    if (selectedStories.length === 0) {
      throw new ApiError(400, "Add at least one complete story before creating an audiobook or video.");
    }

    const durationMap = { short: 12, medium: 18, long: 24 }; // real playable WAV length in seconds for preview
    const wavDuration = durationMap[input.length];
    const wavAssetId = randomUUID();
    this.mediaAssets.set(wavAssetId, {
      id: wavAssetId,
      userId,
      mime: "audio/wav",
      buffer: generateWarmAmbientWav(wavDuration),
    });

    const id = randomUUID();
    const transcript = selectedStories
      .map((s) => `[${s.category ?? "Memory"}] ${s.text}`)
      .join("\n\n");

    const creation: InternalCreation = {
      id,
      tree_id: treeId,
      user_id: userId,
      idempotency_key: input.idempotency_key,
      month_key: monthKey,
      type: input.type,
      chapter: input.chapter,
      length: input.length,
      status: "queued",
      stage_label: "Gathering stories",
      file_url: `/api/media/files/${wavAssetId}`,
      duration_sec: wavDuration,
      transcript,
      story_count_used: selectedStories.length,
      privacy: input.privacy,
      created_at: new Date().toISOString(),
    };

    this.creations.set(id, creation);
    this.track("generate_requested", userId, { type: input.type, chapter: input.chapter });

    // Staged job status progression per PRD §8
    setTimeout(() => {
      const job = this.creations.get(id);
      if (job) {
        job.status = "processing";
        job.stage_label = "Writing narration";
      }
    }, 350);

    setTimeout(() => {
      const job = this.creations.get(id);
      if (job) {
        job.stage_label = input.type === "video" ? "Generating scenes" : "Recording voice";
      }
    }, 750);

    setTimeout(() => {
      const job = this.creations.get(id);
      if (job) {
        job.status = "completed";
        job.stage_label = "Ready";
      }
    }, 1150);

    return creation;
  }

  getCreation(userId: string, creationId: string): Creation {
    const c = this.creations.get(creationId);
    if (!c) throw new ApiError(404, "Creation not found.");
    this.assertTreeAccess(userId, c.tree_id, false);
    return c;
  }

  updateCreationPrivacy(userId: string, creationId: string, privacy: Privacy): Creation {
    const c = this.creations.get(creationId);
    if (!c) throw new ApiError(404, "Creation not found.");
    this.assertTreeAccess(userId, c.tree_id, false);
    c.privacy = privacy;
    return c;
  }

  deleteCreation(userId: string, creationId: string) {
    const c = this.creations.get(creationId);
    if (!c) throw new ApiError(404, "Creation not found.");
    this.assertTreeAccess(userId, c.tree_id, true);
    this.creations.delete(creationId);
  }
}

export const store = new FamilyForestV2Store();

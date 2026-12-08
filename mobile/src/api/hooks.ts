import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as FileSystem from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import { apiFetch } from "./client";
import { buildCelebrations } from "../domain/badges";
import type {
  BadgeId,
  Category,
  Creation,
  Me,
  NotificationPrefs,
  Privacy,
  Species,
  Story,
  Tree,
  TreeMode,
  User,
} from "../domain/types";
import { useSessionStore } from "../stores/session";
import { useUiStore } from "../stores/ui";

export const ME_QUERY_KEY = ["me"] as const;

/**
 * PRD v2.0 §6.3 & §7 — Root `me` query.
 * Polls every 2s while any story is pending/processing, 3s while any creation is active.
 */
export function useMe() {
  const token = useSessionStore((s) => s.accessToken);

  return useQuery<Me>({
    queryKey: ME_QUERY_KEY,
    queryFn: () => apiFetch<Me>("/api/me"),
    enabled: Boolean(token),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      const hasPendingStories = data.stories.some(
        (s) => s.status === "pending" || s.status === "processing",
      );
      if (hasPendingStories) return 2000;
      const hasActiveCreations = data.creations.some(
        (c) => c.status === "queued" || c.status === "processing",
      );
      if (hasActiveCreations) return 3000;
      return false;
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: {
      full_name?: string;
      email?: string | null;
      avatar_url?: string | null;
      voice_sample_url?: string | null;
      tz_offset?: number;
      notification_prefs?: Partial<NotificationPrefs>;
    }) =>
      apiFetch<User>("/api/me", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useCreateTree() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      subject_name: string;
      nickname?: string;
      dob?: string;
      species: Species;
      mode: TreeMode;
      alive: boolean;
    }) =>
      apiFetch<Tree>("/api/trees", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useCreateStory() {
  const qc = useQueryClient();
  const enqueueCelebrations = useUiStore((s) => s.enqueueCelebrations);

  return useMutation({
    mutationFn: (params: {
      treeId: string;
      text: string;
      category?: Category | null;
      type: "text" | "voice";
      photo_url?: string;
      audio_url?: string;
      prompt_id?: string | null;
    }) =>
      apiFetch<{ story: Story; badges_new: BadgeId[] }>(
        `/api/trees/${params.treeId}/stories`,
        {
          method: "POST",
          body: JSON.stringify({
            text: params.text,
            category: params.category ?? null,
            type: params.type,
            photo_url: params.photo_url,
            audio_url: params.audio_url,
            prompt_id: params.prompt_id ?? null,
          }),
        },
      ),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ME_QUERY_KEY });
      const prev = qc.getQueryData<Me>(ME_QUERY_KEY);
      if (prev) {
        const optimistic: Story = {
          id: `optimistic-${Date.now()}`,
          text: vars.text,
          category: vars.category ?? null,
          status: "pending",
          version: 1,
          created_at: new Date().toISOString(),
          contributor_name: prev.user.full_name || prev.user.phone || "You",
          contributor_id: prev.user.id,
          photo_url: vars.photo_url,
          audio_url: vars.audio_url,
          content_type: vars.type,
        };
        qc.setQueryData<Me>(ME_QUERY_KEY, {
          ...prev,
          stories: [optimistic, ...prev.stories],
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ME_QUERY_KEY, ctx.prev);
    },
    onSuccess: (data, _vars, ctx) => {
      const prevCount = ctx?.prev?.tree?.story_count ?? 0;
      const celebrations = buildCelebrations({
        previousStoryCount: prevCount,
        nextStoryCount: prevCount + 1,
        newlyEarnedBadges: data.badges_new ?? [],
      });
      if (celebrations.length > 0) {
        enqueueCelebrations(celebrations);
      }
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useUpdateStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { treeId: string; storyId: string; text: string; version: number }) =>
      apiFetch<Story>(`/api/trees/${params.treeId}/stories/${params.storyId}`, {
        method: "PATCH",
        body: JSON.stringify({ text: params.text, version: params.version }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useRetryStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { treeId: string; storyId: string }) =>
      apiFetch<Story>(`/api/trees/${params.treeId}/stories/${params.storyId}/retry`, {
        method: "POST",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useDeleteStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { treeId: string; storyId: string }) =>
      apiFetch<{ deleted: boolean }>(`/api/trees/${params.treeId}/stories/${params.storyId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useCreateInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { treeId: string; contact: string; role: "contributor" | "viewer" }) =>
      apiFetch<{ code: string; deep_link: string; web_link: string }>(
        `/api/trees/${params.treeId}/invites`,
        {
          method: "POST",
          body: JSON.stringify({ contact: params.contact, role: params.role }),
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useRemoveMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { treeId: string; memberId: string }) =>
      apiFetch<{ deleted: boolean }>(`/api/trees/${params.treeId}/members/${params.memberId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useGenerateCreation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      treeId: string;
      type: "audio" | "video";
      chapter: string;
      length: "short" | "medium" | "long";
      privacy: Privacy;
      idempotency_key: string;
    }) =>
      apiFetch<{ creation: Creation }>(`/api/trees/${params.treeId}/generate`, {
        method: "POST",
        body: JSON.stringify(params),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

export function useUpdateCreationPrivacy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (params: { creationId: string; privacy: Privacy }) =>
      apiFetch<Creation>(`/api/creations/${params.creationId}`, {
        method: "PATCH",
        body: JSON.stringify({ privacy: params.privacy }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}

/**
 * PRD v2.0 §2 — Compresses photos/avatars via expo-image-manipulator (max 1500px, quality 0.85)
 * before uploading base64 payload to `/api/media/upload`.
 */
export async function uploadMediaUri(
  uri: string,
  kind: "photo" | "voice" | "voice_sample" | "avatar",
  mime?: string,
): Promise<string> {
  let targetUri = uri;
  let targetMime =
    mime || (kind === "photo" || kind === "avatar" ? "image/jpeg" : "audio/m4a");

  if (kind === "photo" || kind === "avatar") {
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1500 } }],
      { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
    );
    targetUri = manipulated.uri;
    targetMime = "image/jpeg";
  }

  const base64 = await FileSystem.readAsStringAsync(targetUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const res = await apiFetch<{ asset_id: string; url: string }>("/api/media/upload", {
    method: "POST",
    body: JSON.stringify({
      kind,
      mime: targetMime,
      base64,
    }),
  });

  return res.url;
}

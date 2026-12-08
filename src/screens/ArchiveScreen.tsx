import { useState } from "react";
import {
  ArrowLeft,
  Film,
  Headphones,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useDeleteStory, useRetryStory, useUpdateStory } from "../api/hooks";
import { CATEGORIES, type Category, type Creation, type Me, type Story } from "../domain/types";
import {
  Card,
  Chip,
  ErrorBanner,
  Field,
  GhostButton,
  PrimaryButton,
} from "../components/ui";

function relativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function ArchiveScreen({
  me,
  activeCategory,
  onChangeCategory,
  onOpenCreate,
  onOpenPlayer,
}: {
  me: Me;
  activeCategory: "All" | Category;
  onChangeCategory: (next: "All" | Category) => void;
  onOpenCreate: () => void;
  onOpenPlayer: (creation: Creation) => void;
}) {
  const updateStory = useUpdateStory();
  const retryStory = useRetryStory();
  const deleteStory = useDeleteStory();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedStory: Story | null = selectedId
    ? me.stories.find((s) => s.id === selectedId) ?? null
    : null;

  const filteredStories =
    activeCategory === "All"
      ? me.stories
      : me.stories.filter((s) => s.category === activeCategory);

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!me.tree || !selectedStory) return;
    setError(null);
    try {
      await updateStory.mutateAsync({
        treeId: me.tree.id,
        storyId: selectedStory.id,
        text: editDraft,
        version: selectedStory.version,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save edit.");
    }
  }

  async function handleDelete() {
    if (!me.tree || !selectedStory) return;
    setError(null);
    try {
      await deleteStory.mutateAsync({ treeId: me.tree.id, storyId: selectedStory.id });
      setConfirmDelete(false);
      setSelectedId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete story.");
    }
  }

  if (selectedStory) {
    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-screen-enter">
        <button
          type="button"
          onClick={() => {
            setSelectedId(null);
            setEditing(false);
            setConfirmDelete(false);
            setError(null);
          }}
          className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Archive</span>
        </button>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {selectedStory.category ? <Chip label={selectedStory.category} active /> : null}
              {selectedStory.status === "pending" || selectedStory.status === "processing" ? (
                <Chip label="Processing" tone="warning" />
              ) : selectedStory.status === "failed" ? (
                <Chip
                  label="Failed — retry"
                  tone="coral"
                  onClick={() => {
                    if (me.tree) {
                      void retryStory.mutateAsync({
                        treeId: me.tree.id,
                        storyId: selectedStory.id,
                      });
                    }
                  }}
                />
              ) : null}
            </div>
            <span className="text-xs text-[#7AAABB]">
              {selectedStory.contributor_name} · {relativeDate(selectedStory.created_at)}
            </span>
          </div>

          {error ? <ErrorBanner message={error} /> : null}

          {selectedStory.photo_url ? (
            <img
              src={selectedStory.photo_url}
              alt="Memory attachment"
              className="w-full max-h-80 object-cover rounded-[14px] border border-[#2D4F64]"
            />
          ) : null}

          {selectedStory.audio_url ? (
            <div className="rounded-[14px] bg-[#1A3040] border border-[#2D4F64] p-3">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A] mb-2">
                Voice recording
              </div>
              <audio controls src={selectedStory.audio_url} className="w-full" />
            </div>
          ) : null}

          {editing ? (
            <form onSubmit={saveEdit} className="space-y-4">
              <Field
                label="Edit story"
                multiline
                maxLength={2000}
                value={editDraft}
                onChange={setEditDraft}
              />
              <div className="flex gap-3">
                <PrimaryButton
                  type="submit"
                  label={updateStory.isPending ? "Saving..." : "Save"}
                  disabled={updateStory.isPending || !editDraft.trim()}
                  className="flex-1"
                />
                <GhostButton
                  label="Cancel"
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                  className="flex-1"
                />
              </div>
            </form>
          ) : (
            <>
              <p className="font-story text-lg text-[#FDF6E3] whitespace-pre-wrap">
                {selectedStory.text}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
                <GhostButton
                  label="Edit"
                  icon={<Pencil className="h-4 w-4" />}
                  onClick={() => {
                    setEditDraft(selectedStory.text);
                    setEditing(true);
                    setError(null);
                  }}
                />
                {selectedStory.status === "failed" ? (
                  <GhostButton
                    label="Retry"
                    icon={<RotateCcw className="h-4 w-4" />}
                    onClick={() => {
                      if (me.tree) {
                        void retryStory.mutateAsync({
                          treeId: me.tree.id,
                          storyId: selectedStory.id,
                        });
                      }
                    }}
                  />
                ) : null}
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-[14px] px-3.5 text-xs font-semibold text-[#E76F51] hover:bg-[#E76F51]/15 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </button>
                ) : (
                  <div className="ml-auto flex items-center gap-2">
                    <span className="text-xs text-[#FFD8CE]">Delete this story?</span>
                    <button
                      type="button"
                      onClick={() => void handleDelete()}
                      className="rounded-xl bg-[#E76F51] px-3 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-xl bg-[#2D4F64] px-3 py-2 text-xs font-semibold text-[#FDF6E3] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-screen-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-bold text-[#FDF6E3]">Archive</h1>
          <p className="text-xs text-[#7AAABB] mt-0.5">
            Every story placed on its branch, ready to read, listen, or turn into chapters.
          </p>
        </div>
        <PrimaryButton
          label="Create audiobook or video"
          onClick={onOpenCreate}
          icon={<Sparkles className="h-4 w-4" />}
        />
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter stories by category">
        <Chip label="All" active={activeCategory === "All"} onClick={() => onChangeCategory("All")} />
        {CATEGORIES.map((category) => (
          <Chip
            key={category}
            label={category}
            active={activeCategory === category}
            onClick={() => onChangeCategory(category)}
          />
        ))}
      </div>

      {/* Your creations shelf */}
      {me.creations.length > 0 ? (
        <Card className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
            Your creations
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {me.creations.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenPlayer(item)}
                className="flex items-center justify-between gap-3 rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-4 py-3 text-left hover:border-[#3DBFB0] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2A9D8F]/20 text-[#E9C46A]">
                    {item.type === "audio" ? (
                      <Headphones className="h-4 w-4" />
                    ) : (
                      <Film className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#FDF6E3] truncate">
                      {item.chapter}
                    </div>
                    <div className="text-xs text-[#7AAABB] capitalize">
                      {item.type} · {item.status} · {item.privacy}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Story list */}
      {filteredStories.length === 0 ? (
        <Card className="text-center py-8 space-y-2">
          <div className="font-display text-xl font-bold text-[#FDF6E3]">
            No stories in {activeCategory} yet
          </div>
          <p className="text-sm text-[#7AAABB]">
            Capture a new memory from My Tree to start growing this chapter.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredStories.map((story) => (
            <Card
              key={story.id}
              onClick={() => setSelectedId(story.id)}
              className="flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {story.category ? <Chip label={story.category} active /> : null}
                  {story.status === "pending" || story.status === "processing" ? (
                    <Chip label="Processing" tone="warning" />
                  ) : story.status === "failed" ? (
                    <Chip label="Failed — retry" tone="coral" />
                  ) : null}
                </div>
                {story.photo_url ? (
                  <img
                    src={story.photo_url}
                    alt=""
                    className="h-10 w-10 rounded-lg object-cover border border-[#2D4F64] shrink-0"
                  />
                ) : null}
              </div>

              <p className="font-story text-base text-[#FDF6E3] line-clamp-2">{story.text}</p>

              <div className="flex items-center justify-between text-xs text-[#7AAABB]">
                <span>{story.contributor_name}</span>
                <span>{relativeDate(story.created_at)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

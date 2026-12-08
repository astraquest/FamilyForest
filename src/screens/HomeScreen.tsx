import { MessageCircle, Plus, RefreshCw, Sparkles, UserPlus, CheckCircle2 } from "lucide-react";
import { getSpeciesInfo } from "../domain/species";
import { getGrowthStage } from "../domain/stage";
import type { Category, DailyQuestion, Me } from "../domain/types";
import { TreeCanvas } from "../components/tree/TreeCanvas";
import { Card, GhostButton, PrimaryButton } from "../components/ui";

const SEGMENT_COLORS = ["#2A9D8F", "#E9C46A", "#F4A261", "#3DBFB0", "#E76F51"];

export function HomeScreen({
  me,
  refreshing,
  onRefresh,
  onSelectCategory,
  onOpenChat,
  onOpenCapture,
  onOpenInvite,
}: {
  me: Me;
  refreshing: boolean;
  onRefresh: () => void;
  onSelectCategory: (category: Category) => void;
  onOpenChat: () => void;
  onOpenCapture: (dailyQuestion?: DailyQuestion | null) => void;
  onOpenInvite: () => void;
}) {
  const tree = me.tree;
  if (!tree) return null;

  const speciesInfo = getSpeciesInfo(tree.species);
  const stage = getGrowthStage(tree.story_count);
  const activeMembers = me.members.filter((m) => !m.pending);
  const pendingStoriesCount = me.stories.filter(
    (s) => s.status === "pending" || s.status === "processing",
  ).length;

  return (
    <div className="space-y-5 animate-screen-enter">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] sm:text-3xl font-bold text-[#FDF6E3] leading-tight">
            {tree.subject_name}&apos;s Tree
          </h1>
          <p className="text-xs font-semibold text-[#7AAABB] mt-1">
            {speciesInfo.name} · <span className="text-[#E9C46A]">{stage.label}</span>
            {pendingStoriesCount > 0 ? (
              <span className="text-[#3DBFB0]"> · Processing {pendingStoriesCount} story…</span>
            ) : null}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh tree"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#253F52] border border-[#2D4F64] text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onOpenInvite}
            className="inline-flex h-11 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-[14px] bg-[#253F52] border border-[#2D4F64] px-3.5 text-xs font-bold text-[#E9C46A] hover:border-[#E9C46A]/60 cursor-pointer"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            <span>+ Invite</span>
          </button>
        </div>
      </div>

      {/* Main layout: Tree stage + Bottom/Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-6 flex flex-col items-center py-6">
          <TreeCanvas
            species={tree.species}
            storyCount={tree.story_count}
            isDry={me.streak.is_dry}
            interactive
            onSelectCategory={onSelectCategory}
          />
        </Card>

        {/* Bottom panel (rounded top) */}
        <section className="lg:col-span-6 rounded-t-[28px] rounded-b-[20px] bg-[#253F52] border border-[#2D4F64] p-5 space-y-5 shadow-xl shadow-black/25">
          {/* Stat tiles */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-3.5 py-3">
              <div className="font-display text-2xl font-bold text-[#E9C46A] leading-none">
                {tree.story_count}
              </div>
              <div className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
                Stories
              </div>
            </div>
            <div className="rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-3.5 py-3">
              <div className="font-display text-2xl font-bold text-[#3DBFB0] leading-none">
                {me.streak.current}
              </div>
              <div className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
                Streak
              </div>
            </div>
            <div className="rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-3.5 py-3">
              <div className="font-display text-2xl font-bold text-[#FDF6E3] leading-none">
                {me.members.length}
              </div>
              <div className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
                Family
              </div>
            </div>
          </div>

          {/* Contribution bar (computed dynamically from real member shares) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
              <span>Family contributions</span>
              <span>{activeMembers.length} active</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#1A3040]">
              {activeMembers.map((member, idx) => (
                <div
                  key={member.id}
                  title={`${member.name}: ${member.share_pct}%`}
                  style={{
                    width: `${Math.max(member.share_pct, activeMembers.length === 1 ? 100 : 4)}%`,
                    backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
                  }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#C8D8E0]">
              {activeMembers.map((member, idx) => (
                <span key={member.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length] }}
                  />
                  <span>
                    {member.name} ({member.share_pct}%)
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Daily Question card or Watered Today state */}
          {me.daily_question ? (
            me.daily_question.answered ? (
              <div className="rounded-[16px] bg-[#2A9D8F]/15 border border-[#3DBFB0]/35 p-4 flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 text-[#3DBFB0] shrink-0" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#3DBFB0]">
                    Watered today
                  </div>
                  <p className="text-xs text-[#C8D8E0] mt-0.5">
                    Today&apos;s watering is complete. You can still add more memories anytime.
                  </p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenCapture(me.daily_question)}
                className="w-full text-left rounded-[16px] bg-[#2A9D8F]/18 border border-[#3DBFB0]/40 p-4 space-y-1.5 hover:bg-[#2A9D8F]/25 transition cursor-pointer"
              >
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Today&apos;s question · {me.daily_question.category}</span>
                </div>
                <p className="font-story text-lg text-[#FDF6E3]">
                  “{me.daily_question.text}”
                </p>
                <div className="text-xs font-semibold text-[#3DBFB0]">Tap to answer →</div>
              </button>
            )
          ) : null}

          {/* Primary Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <PrimaryButton
              label="Add Story"
              onClick={() => onOpenCapture(null)}
              icon={<Plus className="h-4 w-4" />}
            />
            <GhostButton
              label="Chat Avatar"
              onClick={onOpenChat}
              icon={<MessageCircle className="h-4 w-4" />}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

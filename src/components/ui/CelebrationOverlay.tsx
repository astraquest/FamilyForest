import { useEffect } from "react";
import { Award, Sparkles } from "lucide-react";
import { useUiStore } from "../../stores/ui";

/**
 * PRD v2.0 §7 — Celebration queue: one overlay at a time, confetti visual, auto-dismisses after 3.5s.
 */
export function CelebrationOverlay() {
  const current = useUiStore((s) => s.celebrationQueue[0] ?? null);
  const dismiss = useUiStore((s) => s.dismissCelebration);

  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(dismiss, 3500);
    return () => window.clearTimeout(timer);
  }, [current, dismiss]);

  if (!current) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={dismiss}
      className="fixed inset-x-0 bottom-20 md:bottom-6 z-50 mx-auto max-w-md px-4 animate-screen-enter cursor-pointer"
    >
      <div className="rounded-[20px] border border-[#E9C46A]/70 bg-[#1B3A4B] shadow-2xl shadow-black/60 p-4 flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E9C46A]/20 text-[#E9C46A]">
          {current.kind === "badge" ? (
            <Award className="h-6 w-6" />
          ) : (
            <Sparkles className="h-6 w-6" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#E9C46A]">
            {current.kind === "badge" ? "Achievement" : "Milestone"}
          </div>
          <div className="font-display text-lg font-bold text-[#FDF6E3] leading-snug">
            {current.title}
          </div>
          <p className="text-xs text-[#C8D8E0] mt-0.5">{current.subtitle}</p>
        </div>
      </div>
    </div>
  );
}

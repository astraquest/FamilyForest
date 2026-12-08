import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Film,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Sparkles,
} from "lucide-react";
import { useGenerateCreation, useUpdateCreationPrivacy } from "../api/hooks";
import type { Creation, Me, Privacy } from "../domain/types";
import {
  Card,
  Chip,
  ErrorBanner,
  GhostButton,
  PrimaryButton,
  PrivacyPicker,
} from "../components/ui";

const CHAPTERS = [
  "Full Life Story",
  "Early Childhood",
  "School Years",
  "Career Beginnings",
  "Marriage & Family",
  "Greatest Achievements",
  "Later Years & Wisdom",
  "Final Legacy",
] as const;

const LENGTH_OPTIONS: Array<{ id: "short" | "medium" | "long"; label: string; desc: string }> = [
  { id: "short", label: "Short", desc: "~5 min · concise highlight chapter" },
  { id: "medium", label: "Medium", desc: "~15 min · rich narrative arc" },
  { id: "long", label: "Long", desc: "30+ min · deep archival chronicle" },
];

export function CreateScreen({
  me,
  onBack,
  onOpenPlayer,
}: {
  me: Me;
  onBack: () => void;
  onOpenPlayer: (creation: Creation) => void;
}) {
  const generateCreation = useGenerateCreation();
  const updatePrivacy = useUpdateCreationPrivacy();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [format, setFormat] = useState<"audio" | "video">("audio");
  const [chapter, setChapter] = useState<string>("Full Life Story");
  const [length, setLength] = useState<"short" | "medium" | "long">("short");
  const [privacy, setPrivacy] = useState<Privacy>("family");
  const [activeCreationId, setActiveCreationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const completedStoriesCount = useMemo(
    () => me.stories.filter((s) => s.status === "complete").length,
    [me.stories],
  );

  const activeCreation = useMemo(
    () =>
      activeCreationId
        ? me.creations.find((c) => c.id === activeCreationId) ?? null
        : null,
    [activeCreationId, me.creations],
  );

  const audioExhausted = me.usage.audio_used_this_month >= me.usage.audio_limit;
  const videoExhausted = me.usage.video_used_this_month >= me.usage.video_limit;
  const selectedFormatExhausted = format === "audio" ? audioExhausted : videoExhausted;

  async function handleStartCreate() {
    if (!me.tree) return;
    setError(null);
    try {
      const idempotencyKey = `${me.tree.id}-${format}-${chapter}-${length}-${Date.now()}`;
      const res = await generateCreation.mutateAsync({
        treeId: me.tree.id,
        type: format,
        chapter,
        length,
        privacy,
        idempotency_key: idempotencyKey,
      });
      setActiveCreationId(res.creation.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start creation.");
    }
  }

  // Generating / Done view
  if (activeCreation) {
    const isFinished = activeCreation.status === "completed";
    const isFailed = activeCreation.status === "failed";

    return (
      <div className="max-w-xl mx-auto space-y-5 py-4 animate-screen-enter">
        <Card className="text-center space-y-5 py-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#2A9D8F]/20 text-[#E9C46A]">
            {isFinished ? (
              <CheckCircle2 className="h-9 w-9 text-[#3DBFB0]" />
            ) : activeCreation.type === "audio" ? (
              <Headphones className="h-8 w-8 animate-pulse" />
            ) : (
              <Film className="h-8 w-8 animate-pulse" />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#E9C46A]">
              {isFinished
                ? "Creation ready"
                : isFailed
                  ? "Generation failed"
                  : activeCreation.stage_label || "Gathering stories"}
            </div>
            <h1 className="font-display text-3xl font-bold text-[#FDF6E3]">
              {activeCreation.chapter}
            </h1>
            <p className="text-sm text-[#C8D8E0]">
              {isFinished
                ? `Your ${activeCreation.type === "audio" ? "audiobook" : "video"} chapter is ready to play and share.`
                : isFailed
                  ? "We could not finish rendering this chapter. Please try again."
                  : `Weaving ${activeCreation.story_count_used ?? completedStoriesCount} completed story(ies) into your ${activeCreation.type === "audio" ? "audiobook" : "video"}…`}
            </p>
          </div>

          {!isFinished && !isFailed ? (
            <div className="max-w-xs mx-auto space-y-2 pt-2">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#1A3040]">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#2A9D8F] to-[#E9C46A] animate-pulse" />
              </div>
              <div className="flex justify-between text-[10px] uppercase tracking-[0.06em] text-[#7AAABB]">
                <span>Gathering</span>
                <span>Narration</span>
                <span>{activeCreation.type === "audio" ? "Voice" : "Scenes"}</span>
              </div>
            </div>
          ) : null}

          {isFinished ? (
            <div className="space-y-4 text-left pt-2">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
                Who can access this creation?
              </div>
              <PrivacyPicker
                value={activeCreation.privacy}
                onChange={(next) =>
                  void updatePrivacy.mutateAsync({ creationId: activeCreation.id, privacy: next })
                }
              />
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <PrimaryButton
                  label="Play now"
                  onClick={() => onOpenPlayer(activeCreation)}
                  icon={<Play className="h-4 w-4" />}
                  className="flex-1"
                />
                <GhostButton label="Done" onClick={onBack} className="flex-1" />
              </div>
            </div>
          ) : (
            <GhostButton label="Back to Archive" onClick={onBack} className="w-full" />
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-screen-enter">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setError(null);
            if (step === 1) {
              onBack();
            } else {
              setStep((s) => (s - 1) as 1 | 2 | 3);
            }
          }}
          className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{step === 1 ? "Back to Archive" : "Previous step"}</span>
        </button>

        {/* 4 Progress Dots */}
        <div className="flex items-center gap-2" aria-label={`Step ${step} of 4`}>
          {[1, 2, 3, 4].map((n) => (
            <span
              key={n}
              className={`h-2 rounded-full transition-all ${
                n === step ? "w-6 bg-[#3DBFB0]" : n < step ? "w-2 bg-[#E9C46A]" : "w-2 bg-[#2D4F64]"
              }`}
            />
          ))}
        </div>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {/* Step 1: Format */}
      {step === 1 ? (
        <Card className="space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
              Step 1 · Format
            </div>
            <h1 className="font-display text-[26px] font-bold text-[#FDF6E3] mt-1">
              What would you like to create?
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Card
              selected={format === "audio"}
              onClick={() => setFormat("audio")}
              className="space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <Headphones className="h-6 w-6 text-[#3DBFB0]" />
                <Chip
                  label={`${me.usage.audio_used_this_month}/${me.usage.audio_limit} used`}
                  tone={audioExhausted ? "coral" : "default"}
                />
              </div>
              <div className="font-display text-xl font-bold text-[#FDF6E3]">Audiobook</div>
              <p className="text-xs text-[#C8D8E0]">
                Warm spoken narration crafted directly from documented memories.
              </p>
              {audioExhausted ? (
                <p className="text-xs font-semibold text-[#FFD5C9]">
                  Resets on {me.usage.resets_on}
                </p>
              ) : null}
            </Card>

            <Card
              selected={format === "video"}
              onClick={() => setFormat("video")}
              className="space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <Film className="h-6 w-6 text-[#E9C46A]" />
                <Chip
                  label={`${me.usage.video_used_this_month}/${me.usage.video_limit} used`}
                  tone={videoExhausted ? "coral" : "default"}
                />
              </div>
              <div className="font-display text-xl font-bold text-[#FDF6E3]">Video</div>
              <p className="text-xs text-[#C8D8E0]">
                Captioned visual story film weaving photos and narration together.
              </p>
              {videoExhausted ? (
                <p className="text-xs font-semibold text-[#FFD5C9]">
                  Resets on {me.usage.resets_on}
                </p>
              ) : null}
            </Card>
          </div>

          <PrimaryButton
            label={
              selectedFormatExhausted
                ? `Limit reached · Resets on ${me.usage.resets_on}`
                : "Choose chapter"
            }
            disabled={selectedFormatExhausted}
            onClick={() => setStep(2)}
            className="w-full"
          />
        </Card>
      ) : null}

      {/* Step 2: Chapter */}
      {step === 2 ? (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                Step 2 · Chapter
              </div>
              <h1 className="font-display text-[26px] font-bold text-[#FDF6E3] mt-1">
                Pick a life chapter
              </h1>
            </div>
            <Chip label={`Using ${completedStoriesCount} completed stories`} active />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {CHAPTERS.map((item) => (
              <Card
                key={item}
                selected={chapter === item}
                onClick={() => setChapter(item)}
                className="py-3.5"
              >
                <div className="font-display text-base font-bold text-[#FDF6E3]">{item}</div>
              </Card>
            ))}
          </div>

          <PrimaryButton
            label="Choose length"
            disabled={completedStoriesCount === 0}
            onClick={() => setStep(3)}
            className="w-full"
          />
        </Card>
      ) : null}

      {/* Step 3: Length */}
      {step === 3 ? (
        <Card className="space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
              Step 3 · Length
            </div>
            <h1 className="font-display text-[26px] font-bold text-[#FDF6E3] mt-1">
              How long should it be?
            </h1>
          </div>

          <div className="space-y-2.5">
            {LENGTH_OPTIONS.map((opt) => (
              <Card
                key={opt.id}
                selected={length === opt.id}
                onClick={() => setLength(opt.id)}
                className="flex items-center justify-between"
              >
                <div>
                  <div className="font-display text-lg font-bold text-[#FDF6E3]">{opt.label}</div>
                  <p className="text-xs text-[#C8D8E0]">{opt.desc}</p>
                </div>
              </Card>
            ))}
          </div>

          <PrimaryButton label="Review & privacy" onClick={() => setStep(4)} className="w-full" />
        </Card>
      ) : null}

      {/* Step 4: Review */}
      {step === 4 ? (
        <Card className="space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
              Step 4 · Review
            </div>
            <h1 className="font-display text-[26px] font-bold text-[#FDF6E3] mt-1">
              Ready to create
            </h1>
          </div>

          <div className="rounded-[16px] bg-[#1A3040] border border-[#2D4F64] p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#7AAABB]">Format</span>
              <span className="font-semibold text-[#FDF6E3] capitalize">
                {format === "audio" ? "Audiobook" : "Video"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7AAABB]">Chapter</span>
              <span className="font-semibold text-[#FDF6E3]">{chapter}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7AAABB]">Length</span>
              <span className="font-semibold text-[#FDF6E3] capitalize">{length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#7AAABB]">Source material</span>
              <span className="font-semibold text-[#E9C46A]">
                {completedStoriesCount} completed story(ies)
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
              Privacy
            </div>
            <PrivacyPicker value={privacy} onChange={setPrivacy} />
          </div>

          <PrimaryButton
            label={generateCreation.isPending ? "Starting creation..." : "Create"}
            disabled={generateCreation.isPending}
            onClick={() => void handleStartCreate()}
            icon={<Sparkles className="h-4 w-4" />}
            className="w-full"
          />
        </Card>
      ) : null}
    </div>
  );
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function PlayerScreen({
  me,
  creationId,
  onBack,
}: {
  me: Me;
  creationId: string;
  onBack: () => void;
}) {
  const updatePrivacy = useUpdateCreationPrivacy();
  const creation = me.creations.find((c) => c.id === creationId) ?? null;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(creation?.duration_sec ?? 0);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.playbackRate = speed;
  }, [speed]);

  if (!creation) {
    return (
      <div className="max-w-xl mx-auto py-8">
        <Card className="space-y-4 text-center">
          <h1 className="font-display text-2xl font-bold text-[#FDF6E3]">Creation not found</h1>
          <GhostButton label="Back to Archive" onClick={onBack} />
        </Card>
      </div>
    );
  }

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }

  function seekBy(delta: number) {
    const el = audioRef.current;
    if (!el) return;
    const next = Math.min(el.duration || duration, Math.max(0, el.currentTime + delta));
    el.currentTime = next;
    setCurrentTime(next);
  }

  function cycleSpeed() {
    setSpeed((prev) => (prev === 1 ? 1.25 : prev === 1.25 ? 1.5 : 1));
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-screen-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Archive</span>
      </button>

      <Card className="space-y-6">
        {/* Visual Cover: Circular Art for Audio, Captioned Frame for Video */}
        {creation.type === "audio" ? (
          <div className="flex flex-col items-center text-center space-y-3 pt-2">
            <div
              className={`h-40 w-40 rounded-full flex items-center justify-center border-2 border-[#E9C46A]/60 shadow-2xl shadow-[#2A9D8F]/25 ${
                playing ? "animate-orb-pulse" : ""
              }`}
              style={{
                background:
                  "radial-gradient(circle at 35% 30%, #E9C46A 0%, #2A9D8F 50%, #173040 100%)",
              }}
            >
              <Headphones className="h-14 w-14 text-[#FDF6E3]" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#E9C46A]">
                Audiobook · {creation.length}
              </div>
              <h1 className="font-display text-3xl font-bold text-[#FDF6E3] mt-1">
                {creation.chapter}
              </h1>
            </div>
          </div>
        ) : (
          <div className="rounded-[18px] bg-gradient-to-br from-[#173040] via-[#1B3A4B] to-[#253F52] border border-[#3DBFB0]/35 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <Chip label={`Video · ${creation.length}`} active />
              <Film className="h-5 w-5 text-[#E9C46A]" />
            </div>
            <h1 className="font-display text-3xl font-bold text-[#FDF6E3]">{creation.chapter}</h1>
            <p className="font-story text-lg text-[#FDF6E3]/90 leading-relaxed border-l-2 border-[#E9C46A] pl-4">
              {creation.transcript
                ? creation.transcript.slice(0, 220)
                : "Story film narration ready for playback."}
            </p>
          </div>
        )}

        {/* Real Audio Element (zero speechSynthesis) */}
        {creation.file_url ? (
          <div className="space-y-4 rounded-[16px] bg-[#1A3040] border border-[#2D4F64] p-4">
            <audio
              ref={audioRef}
              src={creation.file_url}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || duration)}
              onEnded={() => setPlaying(false)}
              className="hidden"
            />

            {/* Seek bar */}
            <div className="space-y-1">
              <input
                type="range"
                aria-label="Playback position"
                min={0}
                max={Math.max(1, duration)}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = next;
                  setCurrentTime(next);
                }}
                className="w-full accent-[#3DBFB0] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-semibold text-[#7AAABB]">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Playback controls */}
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Rewind 15 seconds"
                onClick={() => seekBy(-15)}
                className="inline-flex h-11 items-center gap-1 rounded-full bg-[#253F52] border border-[#2D4F64] px-3.5 text-xs font-semibold text-[#FDF6E3] hover:border-[#3DBFB0] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>15s</span>
              </button>

              <button
                type="button"
                aria-label={playing ? "Pause playback" : "Start playback"}
                onClick={togglePlay}
                className="ff-btn-primary inline-flex h-14 w-14 items-center justify-center rounded-full text-[#132633] shadow-lg cursor-pointer"
              >
                {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-0.5" />}
              </button>

              <button
                type="button"
                aria-label="Forward 15 seconds"
                onClick={() => seekBy(15)}
                className="inline-flex h-11 items-center gap-1 rounded-full bg-[#253F52] border border-[#2D4F64] px-3.5 text-xs font-semibold text-[#FDF6E3] hover:border-[#3DBFB0] cursor-pointer"
              >
                <span>15s</span>
                <RotateCw className="h-4 w-4" />
              </button>

              <button
                type="button"
                aria-label="Change playback speed"
                onClick={cycleSpeed}
                className="inline-flex h-11 min-w-[54px] items-center justify-center rounded-full bg-[#253F52] border border-[#E9C46A]/40 px-3 text-xs font-bold text-[#E9C46A] cursor-pointer"
              >
                {speed}×
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-[16px] bg-[#1A3040] border border-[#2D4F64] p-4 text-center text-sm text-[#7AAABB]">
            Media is still rendering ({creation.stage_label || creation.status})…
          </div>
        )}

        {/* Live Privacy Control */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#7AAABB]">
            Privacy setting
          </div>
          <PrivacyPicker
            value={creation.privacy}
            onChange={(next) =>
              void updatePrivacy.mutateAsync({ creationId: creation.id, privacy: next })
            }
          />
        </div>

        {/* Chapter Transcript */}
        {creation.transcript ? (
          <div className="space-y-2 border-t border-white/10 pt-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
              Chapter transcript
            </div>
            <p className="font-story text-base text-[#C8D8E0] whitespace-pre-wrap leading-relaxed">
              {creation.transcript}
            </p>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

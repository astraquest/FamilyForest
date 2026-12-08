import { useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Mic,
  Square,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { uploadMediaFile, useCreateStory } from "../api/hooks";
import { FIXED_CAPTURE_CARDS } from "../domain/categories";
import type { DailyQuestion, Me } from "../domain/types";
import {
  Card,
  Chip,
  ErrorBanner,
  Field,
  GhostButton,
  PrimaryButton,
  Waveform,
} from "../components/ui";

export function CaptureScreen({
  me,
  dailyQuestion,
  onBack,
  onSeeTree,
}: {
  me: Me;
  dailyQuestion?: DailyQuestion | null;
  onBack: () => void;
  onSeeTree: () => void;
}) {
  const createStory = useCreateStory();
  const [cardIdx, setCardIdx] = useState(0);
  const [useDaily, setUseDaily] = useState(Boolean(dailyQuestion && !dailyQuestion.answered));
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [text, setText] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreview, setAudioPreview] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const activeCard = FIXED_CAPTURE_CARDS[cardIdx];
  const hasContent = text.trim().length > 0 || Boolean(audioBlob);

  async function toggleRecord() {
    setError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      if (timerRef.current) window.clearInterval(timerRef.current);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        setAudioBlob(blob);
        setAudioPreview(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = rec;
      rec.start();
      setElapsedSec(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
    } catch {
      setError("Microphone access is blocked in this browser. You can write the story in Text mode.");
    }
  }

  function resetForAnother() {
    setDone(false);
    setUseDaily(false);
    setText("");
    setPhotoFile(null);
    setPhotoPreview(null);
    setAudioBlob(null);
    setAudioPreview(null);
    setError(null);
    setCardIdx((i) => (i + 1) % FIXED_CAPTURE_CARDS.length);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!me.tree || !hasContent) return;
    setError(null);
    setSaving(true);
    try {
      let photoUrl: string | undefined;
      if (photoFile) {
        photoUrl = await uploadMediaFile(photoFile, "photo");
      }
      let audioUrl: string | undefined;
      if (audioBlob) {
        audioUrl = await uploadMediaFile(audioBlob, "voice");
      }

      await createStory.mutateAsync({
        treeId: me.tree.id,
        text: text.trim(),
        category: useDaily && dailyQuestion ? dailyQuestion.category : activeCard.tag,
        type: audioUrl ? "voice" : "text",
        photo_url: photoUrl,
        audio_url: audioUrl,
        prompt_id: useDaily && dailyQuestion ? dailyQuestion.id : null,
      });

      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save story.");
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <div className="max-w-lg mx-auto py-8 animate-screen-enter">
        <Card className="text-center space-y-5 py-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#2A9D8F]/20 text-[#3DBFB0]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#E9C46A]">
              Tree watered
            </div>
            <h1 className="font-display text-3xl font-bold text-[#FDF6E3]">
              Your story is growing the tree
            </h1>
            <p className="font-story text-base text-[#C8D8E0]">
              Current streak: {Math.max(1, me.streak.current)} day(s). We place your story on the right branch automatically.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <PrimaryButton label="See the tree" onClick={onSeeTree} className="flex-1" />
            <GhostButton label="Answer another question" onClick={resetForAnother} className="flex-1" />
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-screen-enter">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to My Tree</span>
      </button>

      {/* Prompt Card */}
      <Card className="space-y-4">
        {useDaily && dailyQuestion ? (
          <>
            <div className="flex items-center justify-between">
              <Chip label={`Today · ${dailyQuestion.category}`} active />
              <button
                type="button"
                onClick={() => setUseDaily(false)}
                className="text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
              >
                Browse prompt cards
              </button>
            </div>
            <h1 className="font-display text-2xl font-bold text-[#FDF6E3]">
              Today&apos;s watering question
            </h1>
            <p className="font-story text-lg text-[#E9C46A]">“{dailyQuestion.text}”</p>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {FIXED_CAPTURE_CARDS.map((c, idx) => (
                  <span
                    key={c.id}
                    className={`h-2 rounded-full transition-all ${
                      idx === cardIdx ? "w-6 bg-[#3DBFB0]" : "w-2 bg-[#2D4F64]"
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous prompt card"
                  onClick={() =>
                    setCardIdx((i) => (i === 0 ? FIXED_CAPTURE_CARDS.length - 1 : i - 1))
                  }
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1A3040] border border-[#2D4F64] text-[#FDF6E3] hover:border-[#3DBFB0] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next prompt card"
                  onClick={() => setCardIdx((i) => (i + 1) % FIXED_CAPTURE_CARDS.length)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1A3040] border border-[#2D4F64] text-[#FDF6E3] hover:border-[#3DBFB0] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <h1 className="font-display text-2xl font-bold text-[#FDF6E3]">{activeCard.title}</h1>
            <p className="font-story text-lg text-[#C8D8E0]">{activeCard.prompt}</p>
          </>
        )}
      </Card>

      {/* Capture Form */}
      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex gap-2">
            <Chip label="Text" active={mode === "text"} onClick={() => setMode("text")} />
            <Chip label="Voice" active={mode === "voice"} onClick={() => setMode("voice")} />
          </div>

          {error ? <ErrorBanner message={error} /> : null}

          {mode === "voice" ? (
            <div className="rounded-[16px] bg-[#1A3040] border border-[#2D4F64] p-4 space-y-3 text-center">
              <Waveform active={recording} />
              <div className="text-xs font-semibold text-[#E9C46A]">
                {recording
                  ? `Recording · 00:${String(elapsedSec).padStart(2, "0")}`
                  : audioPreview
                    ? "Voice clip ready"
                    : "Tap to record a voice story"}
              </div>
              <PrimaryButton
                label={
                  recording ? "Stop recording" : audioPreview ? "Re-record" : "Record voice"
                }
                onClick={() => void toggleRecord()}
                icon={recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              />
              {audioPreview ? <audio controls src={audioPreview} className="w-full mt-2" /> : null}
            </div>
          ) : null}

          <Field
            label={mode === "voice" ? "Written notes (optional)" : "Your memory"}
            multiline
            maxLength={2000}
            value={text}
            onChange={setText}
            placeholder="Write the memory in your own words…"
          />

          {/* Photo picker */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-4 py-2 text-xs font-semibold text-[#FDF6E3] hover:border-[#3DBFB0] cursor-pointer">
              <ImagePlus className="h-4 w-4 text-[#E9C46A]" />
              <span>{photoFile ? "Change photo" : "Add photo"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setPhotoFile(file);
                  setPhotoPreview(file ? URL.createObjectURL(file) : null);
                }}
              />
            </label>

            {photoPreview ? (
              <div className="flex items-center gap-2">
                <img
                  src={photoPreview}
                  alt="Attached memory preview"
                  className="h-12 w-12 rounded-xl object-cover border border-[#3DBFB0]/40"
                />
                <button
                  type="button"
                  aria-label="Remove attached photo"
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E76F51]/15 text-[#E76F51] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>

          <p className="text-xs text-[#7AAABB]">
            We place your story on the right branch automatically.
          </p>

          <PrimaryButton
            type="submit"
            label={saving ? "Saving story..." : "Save story"}
            disabled={saving || !hasContent}
            className="w-full"
          />
        </form>
      </Card>
    </div>
  );
}

import { useRef, useState } from "react";
import { ArrowLeft, Mic, Square, Sprout, Check } from "lucide-react";
import { uploadMediaFile, useCreateStory, useCreateTree } from "../api/hooks";
import { SPECIES_CATALOG } from "../domain/species";
import type { Species, TreeMode } from "../domain/types";
import { TreeCanvas } from "../components/tree/TreeCanvas";
import {
  Card,
  ErrorBanner,
  Field,
  GhostButton,
  PrimaryButton,
  ProgressBar,
  Toggle,
  Waveform,
} from "../components/ui";

export function OnboardingFlow({ onEnterForest }: { onEnterForest: () => void }) {
  const createTree = useCreateTree();
  const createStory = useCreateStory();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [mode, setMode] = useState<TreeMode>("biography");
  const [subjectName, setSubjectName] = useState("");
  const [nickname, setNickname] = useState("");
  const [dob, setDob] = useState("");
  const [alive, setAlive] = useState(true);
  const [species, setSpecies] = useState<Species>("baobab");

  const [seedMode, setSeedMode] = useState<"text" | "voice">("text");
  const [firstText, setFirstText] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggleRecording() {
    setError(null);
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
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
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setError("Microphone access unavailable in this browser. Switch to text to plant your first seed.");
    }
  }

  async function plantTreeAndFirstSeed(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (seedMode === "text" && firstText.trim().length < 5) {
      setError("Write at least one sentence describing this person.");
      return;
    }
    if (seedMode === "voice" && !recordedBlob && firstText.trim().length < 5) {
      setError("Record a voice note or write a sentence to plant the first seed.");
      return;
    }

    setSubmitting(true);
    try {
      const tree = await createTree.mutateAsync({
        subject_name: subjectName.trim(),
        nickname: nickname.trim() || undefined,
        dob: dob.trim() || undefined,
        species,
        mode,
        alive,
      });

      let audioUrl: string | undefined;
      if (recordedBlob) {
        audioUrl = await uploadMediaFile(recordedBlob, "voice");
      }

      await createStory.mutateAsync({
        treeId: tree.id,
        text: firstText.trim(),
        type: audioUrl ? "voice" : "text",
        audio_url: audioUrl,
      });

      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not plant tree.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-8 animate-screen-enter">
      <div className="w-full max-w-xl space-y-5">
        <ProgressBar step={step} total={5} />

        {step > 1 && step < 5 ? (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
            }}
            className="inline-flex h-11 items-center gap-1.5 text-xs font-semibold text-[#7AAABB] hover:text-[#FDF6E3] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        ) : null}

        {error ? <ErrorBanner message={error} /> : null}

        {step === 1 ? (
          <Card className="space-y-5">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                Who is this tree for?
              </div>
              <h1 className="font-display text-[26px] font-bold text-[#FDF6E3]">
                Choose your tree mode
              </h1>
            </div>

            <div className="space-y-3">
              {(
                [
                  {
                    id: "autobiography",
                    title: "Myself",
                    desc: "Preserve your own voice, stories, and lessons for those who come after.",
                  },
                  {
                    id: "biography",
                    title: "Someone I love",
                    desc: "Capture a parent, grandparent, or elder before their stories fade.",
                  },
                  {
                    id: "family_forest",
                    title: "My family",
                    desc: "Gather shared memories together with relatives contributing branches.",
                  },
                ] as const
              ).map((option) => (
                <Card
                  key={option.id}
                  selected={mode === option.id}
                  onClick={() => setMode(option.id)}
                  className="flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display text-lg font-bold text-[#FDF6E3]">
                      {option.title}
                    </div>
                    <p className="text-xs text-[#C8D8E0] mt-0.5">{option.desc}</p>
                  </div>
                  {mode === option.id ? (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2A9D8F] text-[#FDF6E3]">
                      <Check className="h-4 w-4" />
                    </span>
                  ) : null}
                </Card>
              ))}
            </div>

            <PrimaryButton label="Continue" onClick={() => setStep(2)} className="w-full" />
          </Card>
        ) : null}

        {step === 2 ? (
          <Card className="space-y-5">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                About them
              </div>
              <h1 className="font-display text-[26px] font-bold text-[#FDF6E3]">
                Who stands at the heart of this tree?
              </h1>
            </div>

            <div className="space-y-4">
              <Field
                label="Full name (required)"
                value={subjectName}
                onChange={setSubjectName}
                placeholder="Babu Kamau"
              />
              <Field
                label="Nickname (optional)"
                value={nickname}
                onChange={setNickname}
                placeholder="Babu"
              />
              <Field
                label="Date of birth (optional)"
                type="date"
                value={dob}
                onChange={setDob}
              />
              <div className="rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-4 py-1">
                <Toggle
                  label="Still with us?"
                  description="Helps shape daily questions in present or remembered tense."
                  checked={alive}
                  onChange={setAlive}
                />
              </div>
            </div>

            <PrimaryButton
              label="Choose a species"
              onClick={() => {
                if (subjectName.trim().length < 2) {
                  setError("Please enter their name (at least 2 characters).");
                  return;
                }
                setError(null);
                setStep(3);
              }}
              className="w-full"
            />
          </Card>
        ) : null}

        {step === 3 ? (
          <Card className="space-y-5">
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                Species
              </div>
              <h1 className="font-display text-[26px] font-bold text-[#FDF6E3]">
                Pick {subjectName}&apos;s tree
              </h1>
            </div>

            <div className="flex justify-center">
              <TreeCanvas species={species} storyCount={18} compact interactive={false} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
              {SPECIES_CATALOG.map((item) => (
                <Card
                  key={item.id}
                  selected={species === item.id}
                  onClick={() => setSpecies(item.id)}
                  className="p-3.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/30"
                      style={{ backgroundColor: item.canopyColor }}
                    />
                    <span className="font-display text-base font-bold text-[#FDF6E3]">
                      {item.name}
                    </span>
                  </div>
                  <p className="text-xs text-[#C8D8E0] mt-1">{item.descriptor}</p>
                </Card>
              ))}
            </div>

            <PrimaryButton label="Continue to first seed" onClick={() => setStep(4)} className="w-full" />
          </Card>
        ) : null}

        {step === 4 ? (
          <Card>
            <form onSubmit={plantTreeAndFirstSeed} className="space-y-5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                  First seed
                </div>
                <h1 className="font-display text-[26px] font-bold text-[#FDF6E3]">
                  Plant the first memory
                </h1>
                <p className="font-story text-lg text-[#E9C46A]">
                  “In one sentence, describe {subjectName} to someone who has never met them.”
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <GhostButton
                  label="Write"
                  onClick={() => setSeedMode("text")}
                  className={seedMode === "text" ? "bg-[#2A9D8F]/25 border-[#3DBFB0] text-[#FDF6E3]" : ""}
                />
                <GhostButton
                  label="Voice"
                  onClick={() => setSeedMode("voice")}
                  icon={<Mic className="h-4 w-4" />}
                  className={seedMode === "voice" ? "bg-[#2A9D8F]/25 border-[#3DBFB0] text-[#FDF6E3]" : ""}
                />
              </div>

              {seedMode === "voice" ? (
                <div className="rounded-[16px] bg-[#1A3040] border border-[#2D4F64] p-4 space-y-3 text-center">
                  <Waveform active={recording} />
                  <PrimaryButton
                    label={recording ? "Stop recording" : recordedUrl ? "Re-record voice" : "Start recording"}
                    onClick={() => void toggleRecording()}
                    icon={recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  />
                  {recordedUrl ? (
                    <audio controls src={recordedUrl} className="w-full mt-2" />
                  ) : null}
                </div>
              ) : null}

              <Field
                label={seedMode === "voice" ? "Optional written note" : "Your sentence"}
                multiline
                maxLength={2000}
                value={firstText}
                onChange={setFirstText}
                placeholder={`He woke before dawn to tend the garden and always greeted every neighbour by name...`}
              />

              <PrimaryButton
                type="submit"
                label={submitting ? "Planting your seed..." : "Plant first seed"}
                disabled={submitting}
                icon={<Sprout className="h-4 w-4" />}
                className="w-full"
              />
            </form>
          </Card>
        ) : null}

        {step === 5 ? (
          <Card className="text-center space-y-5 py-8">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E9C46A]">
              Sprout stage reached
            </div>
            <h1 className="font-display text-3xl font-bold text-[#FDF6E3]">
              {subjectName}&apos;s Tree has sprouted!
            </h1>
            <div className="flex justify-center">
              <TreeCanvas species={species} storyCount={1} compact interactive={false} />
            </div>
            <p className="font-story text-base text-[#C8D8E0] max-w-md mx-auto">
              Every story you preserve waters this tree, unlocks badges, and feeds a grounded avatar future generations can speak with.
            </p>
            <PrimaryButton label="Enter your forest" onClick={onEnterForest} className="w-full" />
          </Card>
        ) : null}
      </div>
    </main>
  );
}

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { streamTreeChat } from "../api/client";
import { ME_QUERY_KEY } from "../api/hooks";
import type { Me } from "../domain/types";
import {
  AvatarOrb,
  Card,
  Chip,
  ErrorBanner,
  PrimaryButton,
  Waveform,
} from "../components/ui";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}

export function ChatScreen({
  me,
  onBack,
  onOpenCreate,
}: {
  me: Me;
  onBack: () => void;
  onOpenCreate: () => void;
}) {
  const qc = useQueryClient();
  const tree = me.tree;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voice mode overlay state
  const [voiceMode, setVoiceMode] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceNoteUrl, setVoiceNoteUrl] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string>(
    "Tap the microphone to record a spoken question.",
  );
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!tree) return null;

  const starterChips = [
    `Tell me about ${tree.subject_name}'s childhood`,
    "What family memory stands out most?",
    "Share a lesson you want us to remember",
  ];

  const remaining = Math.max(0, me.usage.chat_daily_limit - me.usage.chat_messages_today);

  async function sendMessage(rawText: string) {
    if (!tree) return;
    const text = rawText.trim();
    if (!text || sending) return;

    setError(null);
    setInput("");
    setSending(true);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const history = messages.map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "", streaming: true },
    ]);

    try {
      await streamTreeChat(tree.id, { message: text, history }, (chunk) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)),
        );
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
      );
      void qc.invalidateQueries({ queryKey: ME_QUERY_KEY });
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
      setError(err instanceof Error ? err.message : "Could not reach avatar.");
    } finally {
      setSending(false);
    }
  }

  async function toggleVoiceRecording() {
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
        setVoiceNoteUrl(URL.createObjectURL(blob));
        setVoiceStatus(
          "Voice clip recorded. Type or refine your question below to send it to the grounded avatar.",
        );
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setVoiceStatus("Listening… tap stop when finished.");
    } catch {
      setVoiceStatus(
        "Microphone access is unavailable in this browser. Close Voice mode to type your question.",
      );
    }
  }

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-4 animate-screen-enter">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[#253F52] border border-[#2D4F64] px-4 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to My Tree"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1A3040] text-[#FDF6E3] hover:bg-[#2D4F64] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <AvatarOrb
            name={tree.subject_name}
            photoUrl={tree.mode === "autobiography" ? me.user.avatar_url : null}
            size="sm"
          />
          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold text-[#FDF6E3] truncate">
              {tree.subject_name}
            </h1>
            <p className="text-[11px] font-semibold text-[#E9C46A]">
              AI avatar · answers only from documented stories
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceMode(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-3 text-xs font-semibold text-[#FDF6E3] hover:border-[#3DBFB0] cursor-pointer"
          >
            <Volume2 className="h-4 w-4 text-[#3DBFB0]" />
            <span>Voice</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex h-10 items-center gap-1.5 rounded-[14px] bg-[#E9C46A]/15 border border-[#E9C46A]/40 px-3 text-xs font-semibold text-[#E9C46A] hover:bg-[#E9C46A]/25 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>Create</span>
          </button>
        </div>
      </div>

      {/* Daily limit bar */}
      <div className="flex items-center justify-between px-1 text-xs text-[#7AAABB]">
        <span>Grounded exclusively in {tree.story_count} completed story(ies)</span>
        <span>
          {me.usage.chat_messages_today}/{me.usage.chat_daily_limit} messages today ({remaining} left)
        </span>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {/* Conversation thread */}
      <Card className="min-h-[360px] max-h-[58vh] overflow-y-auto flex flex-col gap-4">
        {messages.length === 0 ? (
          <div className="my-auto py-8 text-center space-y-5">
            <div className="flex justify-center">
              <AvatarOrb name={tree.subject_name} size="lg" pulsing />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="font-display text-2xl font-bold text-[#FDF6E3]">
                Speak with {tree.subject_name}&apos;s stories
              </h2>
              <p className="font-story text-base text-[#C8D8E0]">
                Ask anything documented in this tree. If a detail was never recorded, the avatar will tell you honestly rather than invent an answer.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {starterChips.map((chip) => (
                <Chip key={chip} label={chip} onClick={() => void sendMessage(chip)} />
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-[18px] px-4 py-3 ${
                  msg.role === "user"
                    ? "bg-[#2A9D8F] text-[#FDF6E3] rounded-br-sm text-sm font-medium"
                    : "bg-[#1A3040] border border-[#2D4F64] text-[#FDF6E3] rounded-bl-sm font-story text-base"
                }`}
              >
                {msg.content ? (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                ) : msg.streaming ? (
                  <div className="flex items-center gap-1.5 py-1" aria-label="Avatar is typing">
                    <span className="h-2 w-2 rounded-full bg-[#3DBFB0] animate-bounce" />
                    <span
                      className="h-2 w-2 rounded-full bg-[#3DBFB0] animate-bounce"
                      style={{ animationDelay: "120ms" }}
                    />
                    <span
                      className="h-2 w-2 rounded-full bg-[#3DBFB0] animate-bounce"
                      style={{ animationDelay: "240ms" }}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </Card>

      {/* Input form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex items-center gap-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending || remaining === 0}
          placeholder={
            remaining === 0
              ? "Daily message limit reached"
              : `Ask ${tree.subject_name} a question…`
          }
          aria-label={`Ask ${tree.subject_name} a question`}
          className="flex-1 min-h-[48px] rounded-[14px] bg-[#1A3040] border border-[#2D4F64] px-4 py-3 text-sm text-[#FDF6E3] placeholder:text-[#7AAABB] focus:outline-none focus:border-[#3DBFB0]"
        />
        <PrimaryButton
          type="submit"
          label={sending ? "Sending" : "Send"}
          disabled={sending || !input.trim() || remaining === 0}
          icon={<Send className="h-4 w-4" />}
        />
      </form>

      {/* Voice Mode Overlay */}
      {voiceMode ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Voice chat mode"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="ff-glass-sheet w-full max-w-md rounded-[28px] p-6 text-center space-y-6">
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Close voice mode"
                onClick={() => {
                  if (recording) recorderRef.current?.stop();
                  setRecording(false);
                  setVoiceMode(false);
                }}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.08] text-[#FDF6E3] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#E9C46A]">
                Voice Mode
              </span>
              <span className="w-11" />
            </div>

            <div className="flex justify-center">
              <AvatarOrb name={tree.subject_name} size="lg" pulsing />
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#FDF6E3]">
                {tree.subject_name}
              </h2>
              <p className="text-xs text-[#E9C46A]">
                AI avatar · answers only from documented stories
              </p>
            </div>

            <Waveform active={recording} />

            <p className="text-sm text-[#C8D8E0]">{voiceStatus}</p>

            {voiceNoteUrl ? <audio controls src={voiceNoteUrl} className="w-full" /> : null}

            <PrimaryButton
              label={recording ? "Stop microphone" : "Start microphone"}
              onClick={() => void toggleVoiceRecording()}
              icon={recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              className="w-full"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

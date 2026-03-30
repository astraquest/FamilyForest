import { useEffect, useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { apiRequest } from "../../../src/lib/api";
import { getSocket } from "../../../src/lib/socket";
import { useAuthStore } from "../../../src/stores/authStore";
import { Button, GlassCard, Screen, SectionTitle } from "../../../src/components/ui";
import { C } from "../../../src/theme";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export default function ChatScreen() {
  const params = useLocalSearchParams<{ treeId?: string; name?: string }>();
  const treeId = params.treeId ?? useAuthStore((state) => state.currentTreeId) ?? "";
  const accessToken = useAuthStore((state) => state.accessToken);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: params.name ? `I am ${params.name}. Ask me from the memories we have preserved.` : "Ask the avatar something warm and specific.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [streaming, setStreaming] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    const socket = getSocket(accessToken);

    const onChunk = ({ text }: { text: string }) => {
      setMessages((current) => {
        const next = [...current];
        const last = next[next.length - 1];
        if (!last || last.role !== "assistant") {
          next.push({ role: "assistant", content: text });
          return next;
        }

        next[next.length - 1] = {
          ...last,
          content: `${last.content}${text}`,
        };
        return next;
      });
    };

    const onDone = () => setStreaming(false);
    const onError = ({ message }: { message: string }) => {
      setStreaming(false);
      Alert.alert("Chat error", message);
    };

    socket.on("chat:chunk", onChunk);
    socket.on("chat:done", onDone);
    socket.on("chat:error", onError);

    return () => {
      socket.off("chat:chunk", onChunk);
      socket.off("chat:done", onDone);
      socket.off("chat:error", onError);
    };
  }, [accessToken]);

  async function sendWithFallback() {
    const response = await apiRequest<{ reply: string }>(`/api/chat/${treeId}/message`, {
      method: "POST",
      body: JSON.stringify({ message: draft, history: messages.slice(-6) }),
    });

    setMessages((current) => [...current, { role: "assistant", content: response.reply }]);
    setStreaming(false);
  }

  async function send() {
    if (!draft.trim()) return;

    const nextUserMessage = draft;
    setMessages((current) => [...current, { role: "user", content: nextUserMessage }, { role: "assistant", content: "" }]);
    setDraft("");
    setStreaming(true);

    try {
      if (!accessToken) throw new Error("Missing token");
      const socket = getSocket(accessToken);
      socket.emit("chat:message", { treeId, message: nextUserMessage });
    } catch {
      await sendWithFallback();
    }
  }

  if (mode === "voice") {
    return (
      <Screen>
        <GlassCard>
          <SectionTitle eyebrow="Voice mode" title="Voice chat is mocked in this prototype." subtitle="The UI is present, but transcription, TTS, and voice cloning are intentionally deferred behind a controlled demo path." />
          <Button label="Back to text chat" onPress={() => setMode("text")} />
        </GlassCard>
      </Screen>
    );
  }

  return (
    <Screen>
      <GlassCard>
        <SectionTitle eyebrow="Avatar Chat" title={params.name ?? "Family avatar"} subtitle="Streaming uses Socket.io first, with HTTP fallback if the socket is unavailable." />
        <Button label="Switch to voice mode" secondary onPress={() => setMode("voice")} />
      </GlassCard>

      {messages.map((message, index) => (
        <GlassCard key={`${message.role}-${index}`}>
          <Text style={{ color: message.role === "assistant" ? C.sand : C.cream, fontWeight: "700" }}>
            {message.role === "assistant" ? "Avatar" : "You"}
          </Text>
          <Text style={{ color: C.creamMuted }}>{message.content || (streaming ? "…" : "")}</Text>
        </GlassCard>
      ))}

      <GlassCard>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Ask about childhood, work, family, faith, or legacy."
          placeholderTextColor={C.mutedLight}
          style={{
            backgroundColor: "rgba(255,255,255,0.06)",
            borderRadius: 16,
            padding: 14,
            color: C.cream,
          }}
        />
        <View style={{ height: 12 }} />
        <Button label={streaming ? "Streaming…" : "Send"} onPress={send} />
      </GlassCard>
    </Screen>
  );
}

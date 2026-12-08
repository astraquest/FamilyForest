import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from "expo-audio";
import { ArrowLeft, Mic, Send, Sparkles, Square, Volume2, X } from "lucide-react-native";
import { streamTreeChat } from "../src/api/client";
import { ME_QUERY_KEY, useMe } from "../src/api/hooks";
import {
  AvatarOrb,
  Chip,
  ErrorBanner,
  PrimaryButton,
  Waveform,
} from "../src/components/ui";
import { color, font } from "../src/theme/tokens";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}

export default function ChatScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me } = useMe();

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [voiceOpen, setVoiceOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("Tap the microphone to record a spoken question.");
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const scrollRef = useRef<ScrollView | null>(null);

  if (!me?.tree) return null;
  const tree = me.tree;
  const remaining = Math.max(0, me.usage.chat_daily_limit - me.usage.chat_messages_today);

  const starterChips = [
    `Tell me about ${tree.subject_name}'s childhood`,
    "What family memory stands out most?",
    "Share a lesson you want us to remember",
  ];

  const sendMessage = async (raw: string) => {
    const text = raw.trim();
    if (!text || sending) return;
    setError(null);
    setInput("");
    setSending(true);

    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", content: text };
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
  };

  const toggleVoice = async () => {
    if (recording) {
      await recorder.stop();
      setRecording(false);
      setVoiceStatus("Voice clip captured. Close voice mode to type or refine your question.");
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setVoiceStatus("Microphone permission is required for voice mode.");
      return;
    }
    await recorder.prepareToRecordAsync();
    recorder.record();
    setRecording(true);
    setVoiceStatus("Listening… tap stop when finished.");
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Header with always-visible AI disclosure (§8 & §11) */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityLabel="Back to My Tree"
            style={styles.iconBtn}
          >
            <ArrowLeft size={18} color={color.cream} />
          </Pressable>
          <AvatarOrb
            name={tree.subject_name}
            photoUrl={tree.mode === "autobiography" ? me.user.avatar_url : null}
            size="sm"
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {tree.subject_name}
            </Text>
            <Text style={styles.disclosure}>AI avatar · answers only from documented stories</Text>
          </View>
          <Pressable
            onPress={() => setVoiceOpen(true)}
            accessibilityLabel="Open voice mode"
            style={styles.headerBtn}
          >
            <Volume2 size={16} color={color.tealLight} />
          </Pressable>
          <Pressable
            onPress={() => router.push("/create")}
            accessibilityLabel="Create audiobook or video"
            style={styles.headerBtnGold}
          >
            <Sparkles size={16} color={color.sand} />
          </Pressable>
        </View>

        <View style={styles.metaBar}>
          <Text style={styles.metaText}>{tree.story_count} completed stories</Text>
          <Text style={styles.metaText}>
            {me.usage.chat_messages_today}/{me.usage.chat_daily_limit} today
          </Text>
        </View>

        {error ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
            <ErrorBanner message={error} />
          </View>
        ) : null}

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.thread}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <AvatarOrb name={tree.subject_name} size="lg" />
              <Text style={styles.emptyTitle}>Speak with {tree.subject_name}&apos;s stories</Text>
              <Text style={styles.emptySub}>
                If a detail was never documented, the avatar will tell you honestly rather than invent an answer.
              </Text>
              <View style={styles.starters}>
                {starterChips.map((chip) => (
                  <Chip key={chip} label={chip} onPress={() => void sendMessage(chip)} />
                ))}
              </View>
            </View>
          ) : (
            messages.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.bubbleWrap,
                  msg.role === "user" ? { alignItems: "flex-end" } : { alignItems: "flex-start" },
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    msg.role === "user" ? styles.bubbleUser : styles.bubbleAvatar,
                  ]}
                >
                  <Text
                    style={msg.role === "user" ? styles.userText : styles.avatarText}
                  >
                    {msg.content || (msg.streaming ? "…" : "")}
                  </Text>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {/* Composer */}
        <View style={styles.composer}>
          <TextInput
            value={input}
            onChangeText={setInput}
            editable={!sending && remaining > 0}
            placeholder={
              remaining === 0
                ? "Daily message limit reached"
                : `Ask ${tree.subject_name} a question…`
            }
            placeholderTextColor={color.mutedLight}
            style={styles.input}
            returnKeyType="send"
            onSubmitEditing={() => void sendMessage(input)}
          />
          <Pressable
            disabled={sending || !input.trim() || remaining === 0}
            onPress={() => void sendMessage(input)}
            accessibilityLabel="Send message"
            style={[
              styles.sendBtn,
              (sending || !input.trim() || remaining === 0) && { opacity: 0.45 },
            ]}
          >
            <Send size={18} color="#132633" />
          </Pressable>
        </View>

        {/* Voice Mode Modal */}
        <Modal visible={voiceOpen} transparent animationType="fade" onRequestClose={() => setVoiceOpen(false)}>
          <View style={styles.voiceBackdrop}>
            <View style={styles.voiceSheet}>
              <View style={styles.voiceTop}>
                <Pressable
                  onPress={() => {
                    if (recording) void recorder.stop();
                    setRecording(false);
                    setVoiceOpen(false);
                  }}
                  accessibilityLabel="Close voice mode"
                  style={styles.iconBtn}
                >
                  <X size={20} color={color.cream} />
                </Pressable>
                <Text style={styles.voiceLabel}>VOICE MODE</Text>
                <View style={{ width: 44 }} />
              </View>

              <AvatarOrb name={tree.subject_name} size="lg" />
              <Text style={styles.voiceName}>{tree.subject_name}</Text>
              <Text style={styles.disclosure}>AI avatar · answers only from documented stories</Text>
              <Waveform active={recording} />
              <Text style={styles.voiceStatus}>{voiceStatus}</Text>
              <PrimaryButton
                label={recording ? "Stop microphone" : "Start microphone"}
                onPress={() => void toggleVoice()}
                icon={recording ? <Square size={16} color="#132633" /> : <Mic size={16} color="#132633" />}
                style={{ width: "100%" }}
              />
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: color.panel,
    borderBottomWidth: 1,
    borderBottomColor: color.surface,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: color.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { fontFamily: font.display, fontSize: 18, color: color.cream },
  disclosure: { fontFamily: font.uiSemi, fontSize: 10, color: color.sand },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBtnGold: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: color.ghostFill,
    borderWidth: 1,
    borderColor: color.ghostBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  metaBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  metaText: { fontFamily: font.ui, fontSize: 11, color: color.mutedLight },
  thread: { padding: 16, gap: 12, flexGrow: 1 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 24 },
  emptyTitle: { fontFamily: font.display, fontSize: 22, color: color.cream, textAlign: "center" },
  emptySub: {
    fontFamily: font.story,
    fontSize: 16,
    lineHeight: 24,
    color: "#C8D8E0",
    textAlign: "center",
  },
  starters: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, paddingTop: 6 },
  bubbleWrap: { width: "100%" },
  bubble: { maxWidth: "84%", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11 },
  bubbleUser: { backgroundColor: color.teal, borderBottomRightRadius: 4 },
  bubbleAvatar: {
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.surface,
    borderBottomLeftRadius: 4,
  },
  userText: { fontFamily: font.uiMedium, fontSize: 14, color: color.cream },
  avatarText: { fontFamily: font.story, fontSize: 16, lineHeight: 24, color: color.cream },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: color.panel,
    borderTopWidth: 1,
    borderTopColor: color.surface,
  },
  input: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: color.bg,
    borderWidth: 1,
    borderColor: color.surface,
    paddingHorizontal: 14,
    color: color.cream,
    fontFamily: font.ui,
    fontSize: 14,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: color.tealLight,
    alignItems: "center",
    justifyContent: "center",
  },
  voiceBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    justifyContent: "center",
    padding: 20,
  },
  voiceSheet: {
    borderRadius: 28,
    backgroundColor: color.panel,
    borderWidth: 1,
    borderColor: color.sheetBorder,
    padding: 20,
    alignItems: "center",
    gap: 14,
  },
  voiceTop: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  voiceLabel: { fontFamily: font.uiBold, fontSize: 11, letterSpacing: 1, color: color.sand },
  voiceName: { fontFamily: font.display, fontSize: 24, color: color.cream },
  voiceStatus: { fontFamily: font.ui, fontSize: 13, color: "#C8D8E0", textAlign: "center" },
});

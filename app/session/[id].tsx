import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { Colors } from "@/constants/colors";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { VoiceRecorder } from "@/components/session/VoiceRecorder";
import { MessageBubble } from "@/components/session/MessageBubble";
import { ThinkingIndicator } from "@/components/session/ThinkingIndicator";
import { ActionPlan } from "@/components/session/ActionPlan";
import { useSession } from "@/hooks/useSession";
import { useVoice } from "@/hooks/useVoice";
import { useAuth } from "@/hooks/useAuth";
import { useSessionStore } from "@/store/sessionStore";
import { MAX_QUESTIONS } from "@/agents/thinkingAgent";
import { isGroqConfigured, transcribeAudio } from "@/services/groq";
import type { Message } from "@/types";

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuth();
  const session = useSessionStore((s) => s.active);
  const sessionApi = useSession();
  const [mode, setMode] = useState<"voice" | "chat">("voice");
  const [textDraft, setTextDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [planVisible, setPlanVisible] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [activeSpeakingId, setActiveSpeakingId] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const voice = useVoice({
    voiceSpeed: profile?.voiceSpeed ?? 1.0,
  });

  const loadAttempted = useRef(false);

  useEffect(() => {
    if (loadAttempted.current) return;
    loadAttempted.current = true;
    (async () => {
      if (typeof id === "string" && (!session || session.id !== id)) {
        const loaded = await sessionApi.loadById(id);
        if (loaded?.actionPlan) {
          setPlanVisible(true);
        }
      } else if (session?.actionPlan) {
        setPlanVisible(true);
      }
    })();
  }, [id, session, sessionApi]);

  useEffect(() => {
    if (!session) return;
    setTitleDraft(session.title);
  }, [session?.title, session]);

  useEffect(() => {
    if (scrollRef.current) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [session?.messages.length, sessionApi.isThinking]);

  const lastAssistant = useMemo(() => {
    const msgs = session?.messages ?? [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === "assistant") return msgs[i];
    }
    return null;
  }, [session?.messages]);

  useEffect(() => {
    if (mode !== "voice") return;
    if (!lastAssistant) return;
    if (sessionApi.isThinking) return;
    if (planVisible) return;
    const last = lastAssistant;
    voice.playTTS(last.content).catch(() => undefined);
    setActiveSpeakingId(last.id);
  }, [lastAssistant?.id, mode, sessionApi.isThinking, planVisible]);

  const userMessageCount = useMemo(
    () => (session?.messages.filter((m) => m.role === "user").length ?? 0),
    [session?.messages],
  );

  const handleSendText = useCallback(async () => {
    const text = textDraft.trim();
    if (!text) return;
    setTextDraft("");
    try {
      await sessionApi.sendUserMessage(text, profile?.aiPersonality);
    } catch (e) {
      Alert.alert("Couldn't send", (e as Error).message);
    }
  }, [textDraft, sessionApi, profile?.aiPersonality]);

  const handleToggleMic = useCallback(async () => {
    if (voice.isRecording) {
      const uri = await voice.stopRecording();
      if (!uri) {
        Alert.alert("No audio captured", "Try recording again — make sure you've granted microphone permission.");
        return;
      }
      if (!isGroqConfigured()) {
        Alert.alert(
          "Voice transcription needs a Groq key",
          "Add EXPO_PUBLIC_GROQ_API_KEY to your .env, restart the dev server, or switch to chat mode to type instead.",
        );
        return;
      }
      setTranscribing(true);
      try {
        if (typeof console !== "undefined") {
          console.log("[session] transcribing audio at:", uri);
        }
        const transcript = await transcribeAudio(uri);
        if (!transcript) {
          Alert.alert(
            "Didn't catch that",
            "I couldn't hear anything in that recording. Try again a little closer to the mic, or switch to chat to type.",
          );
          return;
        }
        await sessionApi.sendUserMessage(transcript, profile?.aiPersonality);
      } catch (e) {
        const err = e as Error & { status?: number; body?: unknown };
        if (typeof console !== "undefined") {
          console.warn("[session] transcribe error:", err.message, err.status, err.body);
        }
        Alert.alert(
          "Transcription failed",
          `${err.message}\n\nTap chat mode to type instead.`,
        );
      } finally {
        setTranscribing(false);
      }
    } else {
      await voice.stopTTS();
      await voice.startRecording();
    }
  }, [voice, sessionApi, profile?.aiPersonality]);

  const handleDoneThinking = useCallback(async () => {
    if (!session) return;
    setPlanLoading(true);
    try {
      await voice.stopTTS();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await sessionApi.endSessionWithPlan();
      setPlanVisible(true);
    } catch (e) {
      Alert.alert("Plan failed", (e as Error).message);
    } finally {
      setPlanLoading(false);
    }
  }, [session, sessionApi, voice]);

  const handleSavePlan = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    Alert.alert("Saved", "Your action plan is in your journal.");
    setPlanVisible(false);
    router.replace("/(tabs)/sessions");
  }, [router]);

  const handleSharePlan = useCallback(async () => {
    const plan = session?.actionPlan;
    if (!plan) return;
    const text =
      `${plan.title}\n\n${plan.summary}\n\nNext steps:\n${plan.actionSteps
        .map((s, i) => `${i + 1}. ${s.step} (${s.priority})`)
        .join("\n")}\n\nReview by ${plan.nextReview}.`;
    try {
      await Share.share({ message: text });
    } catch {
      // ignore
    }
  }, [session?.actionPlan]);

  const handleSpeakMessage = useCallback(
    async (msg: Message) => {
      if (activeSpeakingId === msg.id && voice.isPlayingTTS) {
        await voice.stopTTS();
        setActiveSpeakingId(null);
        return;
      }
      setActiveSpeakingId(msg.id);
      await voice.playTTS(msg.content);
    },
    [voice, activeSpeakingId],
  );

  const progress = Math.min(1, userMessageCount / MAX_QUESTIONS);

  if (!session) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background, alignItems: "center", justifyContent: "center" }}>
        <ThinkingIndicator label="Loading session" align="center" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={["top"]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 14,
          paddingVertical: 8,
          gap: 6,
          borderBottomWidth: 1,
          borderBottomColor: Colors.border,
        }}
      >
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ padding: 6 }}>
          <Ionicons name="chevron-back" size={26} color={Colors.text.primary} />
        </Pressable>
        <View style={{ flex: 1 }}>
          {editingTitle ? (
            <TextInput
              value={titleDraft}
              onChangeText={setTitleDraft}
              onSubmitEditing={async () => {
                setEditingTitle(false);
                if (titleDraft.trim()) {
                  await sessionApi.renameSession(titleDraft.trim());
                }
              }}
              onBlur={async () => {
                setEditingTitle(false);
                if (titleDraft.trim() && titleDraft.trim() !== session.title) {
                  await sessionApi.renameSession(titleDraft.trim());
                }
              }}
              autoFocus
              style={{
                color: Colors.text.primary,
                fontSize: 16,
                fontWeight: "700",
                backgroundColor: Colors.surface2,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 8,
              }}
            />
          ) : (
            <Pressable onPress={() => setEditingTitle(true)} hitSlop={6}>
              <Text
                style={{ color: Colors.text.primary, fontSize: 15, fontWeight: "700" }}
                numberOfLines={1}
              >
                {session.title}
              </Text>
              <Text style={{ color: Colors.text.muted, fontSize: 11, marginTop: 2 }}>
                Tap to rename
              </Text>
            </Pressable>
          )}
        </View>
        <Pressable
          onPress={() => Alert.alert("Saved", "Your session is auto-saved as you go.")}
          hitSlop={10}
          style={{ padding: 6 }}
        >
          <Ionicons name="bookmark" size={22} color={Colors.text.secondary} />
        </Pressable>
      </View>

      <View
        style={{
          flexDirection: "row",
          paddingHorizontal: 16,
          paddingVertical: 10,
          alignItems: "center",
          gap: 10,
        }}
      >
        <Badge
          label={`Question ${Math.min(userMessageCount + (sessionApi.isThinking ? 0 : 1), MAX_QUESTIONS)} of ~${MAX_QUESTIONS}`}
          tone="primary"
        />
        <View
          style={{
            flex: 1,
            height: 4,
            borderRadius: 2,
            backgroundColor: Colors.surface2,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              width: `${progress * 100}%`,
              height: "100%",
              backgroundColor: Colors.primary,
            }}
          />
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        {mode === "voice" ? (
          <VoiceMode
            assistant={lastAssistant}
            isThinking={sessionApi.isThinking}
            isRecording={voice.isRecording}
            isTranscribing={transcribing}
            level={voice.level}
            isPlayingTTS={voice.isPlayingTTS}
            permissionGranted={voice.permissionGranted}
            onToggleMic={handleToggleMic}
            onTypeInstead={() => setMode("chat")}
            onReplay={() => lastAssistant && voice.playTTS(lastAssistant.content)}
          />
        ) : (
          <ChatMode
            scrollRef={scrollRef}
            messages={session.messages}
            isThinking={sessionApi.isThinking}
            onSpeak={handleSpeakMessage}
            activeSpeakingId={voice.isPlayingTTS ? activeSpeakingId : null}
            draft={textDraft}
            onChangeDraft={setTextDraft}
            onSend={handleSendText}
          />
        )}

        <View
          style={{
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: Platform.OS === "ios" ? 14 : 12,
            borderTopWidth: 1,
            borderTopColor: Colors.border,
            backgroundColor: Colors.background,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: "row", gap: 10 }}>
            <ModeToggleButton
              icon="mic"
              label="Voice"
              active={mode === "voice"}
              onPress={() => setMode("voice")}
            />
            <ModeToggleButton
              icon="chatbubble-ellipses"
              label="Chat"
              active={mode === "chat"}
              onPress={() => setMode("chat")}
            />
          </View>
          {session?.category === "general" ? (
            <Button
              label="End chat"
              variant="secondary"
              size="lg"
              fullWidth
              disabled={userMessageCount === 0}
              onPress={() => router.replace("/(tabs)")}
              rightIcon={<Ionicons name="checkmark-circle" size={16} color={Colors.text.primary} />}
            />
          ) : (
            <Button
              label={planLoading ? "Building your plan…" : "I'm done thinking"}
              variant="gradient"
              size="lg"
              fullWidth
              loading={planLoading}
              disabled={userMessageCount === 0 || planLoading}
              onPress={handleDoneThinking}
              rightIcon={!planLoading ? <Ionicons name="sparkles" size={16} color="#fff" /> : undefined}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={planVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPlanVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "flex-end",
          }}
        >
          <View
            style={{
              backgroundColor: Colors.background,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              height: "92%",
              overflow: "hidden",
              borderTopWidth: 1,
              borderTopColor: Colors.border,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingTop: 14,
                paddingHorizontal: 18,
              }}
            >
              <View
                style={{
                  width: 42,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: Colors.border,
                  alignSelf: "center",
                  position: "absolute",
                  top: 8,
                  left: "50%",
                  marginLeft: -21,
                }}
              />
              <View />
              <Pressable onPress={() => setPlanVisible(false)} hitSlop={12}>
                <Ionicons name="close" size={22} color={Colors.text.secondary} />
              </Pressable>
            </View>
            {session.actionPlan ? (
              <ActionPlan
                plan={session.actionPlan}
                onSave={handleSavePlan}
                onShare={handleSharePlan}
              />
            ) : (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <ThinkingIndicator label="Building your action plan" align="center" />
              </View>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ModeToggleButton({
  icon,
  label,
  active,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={{ flex: 1 }}>
      <View
        style={{
          paddingVertical: 10,
          borderRadius: 12,
          backgroundColor: active ? Colors.withAlpha(Colors.primary, 0.22) : Colors.surface,
          borderWidth: 1,
          borderColor: active ? Colors.primary : Colors.border,
          alignItems: "center",
          flexDirection: "row",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <Ionicons name={icon} size={16} color={active ? Colors.text.primary : Colors.text.secondary} />
        <Text
          style={{
            color: active ? Colors.text.primary : Colors.text.secondary,
            fontWeight: "700",
            fontSize: 13,
          }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function VoiceMode(props: {
  assistant: Message | null;
  isThinking: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  level: number;
  isPlayingTTS: boolean;
  permissionGranted: boolean;
  onToggleMic: () => void;
  onTypeInstead: () => void;
  onReplay: () => void;
}) {
  const {
    assistant,
    isThinking,
    isRecording,
    isTranscribing,
    level,
    isPlayingTTS,
    onToggleMic,
    onTypeInstead,
    onReplay,
  } = props;
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.value = withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) });
  }, [opacity]);
  const aStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={[{ flex: 1, padding: 20, justifyContent: "space-between" }, aStyle]}>
      <View style={{ marginTop: 12 }}>
        {isThinking ? (
          <ThinkingIndicator />
        ) : assistant ? (
          <View
            style={{
              padding: 16,
              borderRadius: 18,
              backgroundColor: Colors.surface,
              borderWidth: 1,
              borderColor: Colors.border,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: Colors.text.muted, fontSize: 11, letterSpacing: 1.2, fontWeight: "700" }}>
                CLARITYAI {isPlayingTTS ? "· SPEAKING" : ""}
              </Text>
              <Pressable onPress={onReplay} hitSlop={8}>
                <Ionicons
                  name={isPlayingTTS ? "stop-circle" : "play-circle"}
                  size={22}
                  color={Colors.text.secondary}
                />
              </Pressable>
            </View>
            <Text style={{ color: Colors.text.primary, fontSize: 16, lineHeight: 23, marginTop: 8 }}>
              {assistant.content}
            </Text>
          </View>
        ) : (
          <Text style={{ color: Colors.text.secondary, fontSize: 14 }}>
            Loading your thinking partner…
          </Text>
        )}
      </View>

      <View style={{ alignItems: "center" }}>
        <VoiceRecorder
          isRecording={isRecording}
          level={level}
          onToggle={onToggleMic}
          disabled={isTranscribing}
          hint={
            isTranscribing
              ? "Transcribing what you said…"
              : isRecording
                ? "Tap to stop. Take your time."
                : "Tap to speak. Hold the thought as long as you need."
          }
        />
        <Pressable onPress={onTypeInstead} hitSlop={10} style={{ marginTop: 16 }}>
          <Text style={{ color: Colors.text.secondary, fontSize: 13 }}>
            Prefer to type? <Text style={{ color: Colors.primary, fontWeight: "700" }}>Switch to chat</Text>
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

function ChatMode({
  scrollRef,
  messages,
  isThinking,
  onSpeak,
  activeSpeakingId,
  draft,
  onChangeDraft,
  onSend,
}: {
  scrollRef: React.RefObject<ScrollView | null>;
  messages: Message[];
  isThinking: boolean;
  onSpeak: (m: Message) => void;
  activeSpeakingId: string | null;
  draft: string;
  onChangeDraft: (s: string) => void;
  onSend: () => void;
}) {
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((m) => (
          <MessageBubble
            key={m.id}
            message={m}
            onSpeak={m.role === "assistant" ? onSpeak : undefined}
            isSpeaking={activeSpeakingId === m.id}
          />
        ))}
        {isThinking ? (
          <View style={{ marginTop: 6 }}>
            <ThinkingIndicator />
          </View>
        ) : null}
      </ScrollView>

      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          paddingHorizontal: 16,
          paddingVertical: 8,
          gap: 10,
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: Colors.surface,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: Colors.border,
            paddingHorizontal: 14,
            paddingVertical: 8,
            minHeight: 44,
          }}
        >
          <TextInput
            value={draft}
            onChangeText={onChangeDraft}
            placeholder="Ask anything, or share what's on your mind"
            placeholderTextColor={Colors.text.muted}
            multiline
            style={{
              color: Colors.text.primary,
              fontSize: 15,
              maxHeight: 140,
            }}
            onSubmitEditing={onSend}
          />
        </View>
        <Pressable onPress={onSend} disabled={!draft.trim()} hitSlop={8}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: draft.trim() ? Colors.primary : Colors.surface2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

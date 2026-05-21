import { useCallback, useEffect, useRef, useState } from "react";
import { Audio } from "expo-av";
import { Platform } from "react-native";
import * as Haptics from "expo-haptics";
import { configureAudio, speak, stopSpeaking } from "@/services/elevenlabs";

export interface UseVoiceOptions {
  voiceSpeed?: number;
  onTranscribed?: (text: string) => void;
}

export interface UseVoiceState {
  isRecording: boolean;
  isPlayingTTS: boolean;
  level: number;
  permissionGranted: boolean;
  lastTranscript: string | null;
  error: string | null;
}

export function useVoice(options: UseVoiceOptions = {}) {
  const [state, setState] = useState<UseVoiceState>({
    isRecording: false,
    isPlayingTTS: false,
    level: 0,
    permissionGranted: false,
    lastTranscript: null,
    error: null,
  });
  const recordingRef = useRef<Audio.Recording | null>(null);
  const meterRaf = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const perm = await Audio.requestPermissionsAsync();
        if (mounted) {
          setState((s) => ({ ...s, permissionGranted: perm.status === "granted" }));
        }
        await configureAudio();
      } catch (e) {
        if (mounted) {
          setState((s) => ({ ...s, error: (e as Error).message }));
        }
      }
    })();
    return () => {
      mounted = false;
      void stopSpeaking();
      if (meterRaf.current) clearInterval(meterRaf.current);
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync().catch(() => undefined);
      }
    };
  }, []);

  const startRecording = useCallback(async () => {
    try {
      await stopSpeaking();
      if (!state.permissionGranted) {
        const perm = await Audio.requestPermissionsAsync();
        if (perm.status !== "granted") {
          setState((s) => ({ ...s, error: "Microphone permission denied." }));
          return;
        }
        setState((s) => ({ ...s, permissionGranted: true }));
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recording.setOnRecordingStatusUpdate((status) => {
        if (status.isRecording) {
          const metering = (status as { metering?: number }).metering;
          if (typeof metering === "number") {
            const norm = Math.max(0, Math.min(1, (metering + 60) / 60));
            setState((s) => ({ ...s, level: norm }));
          }
        }
      });
      recording.setProgressUpdateInterval(120);
      await recording.startAsync();
      recordingRef.current = recording;
      setState((s) => ({ ...s, isRecording: true, error: null, lastTranscript: null }));
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        // ignore
      }

      if (meterRaf.current) clearInterval(meterRaf.current);
      let t = 0;
      meterRaf.current = setInterval(() => {
        t += 0.16;
        setState((s) => ({
          ...s,
          level:
            s.level === 0
              ? 0.35 + Math.abs(Math.sin(t)) * 0.45
              : Math.max(0.2, Math.min(1, s.level * 0.7 + Math.random() * 0.4)),
        }));
      }, 160);
    } catch (e) {
      setState((s) => ({ ...s, error: (e as Error).message, isRecording: false }));
    }
  }, [state.permissionGranted]);

  const stopRecording = useCallback(async (): Promise<string | null> => {
    if (!recordingRef.current) return null;
    const rec = recordingRef.current;
    recordingRef.current = null;
    if (meterRaf.current) {
      clearInterval(meterRaf.current);
      meterRaf.current = null;
    }
    try {
      await rec.stopAndUnloadAsync();
    } catch {
      // ignore
    }
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
    } catch {
      // ignore
    }
    setState((s) => ({ ...s, isRecording: false, level: 0 }));
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // ignore
    }
    return rec.getURI();
  }, []);

  const setTranscript = useCallback(
    (text: string) => {
      setState((s) => ({ ...s, lastTranscript: text }));
      options.onTranscribed?.(text);
    },
    [options],
  );

  const playTTS = useCallback(
    async (text: string) => {
      await speak(text, {
        rate: options.voiceSpeed ?? 1.0,
        onStart: () => setState((s) => ({ ...s, isPlayingTTS: true })),
        onDone: () => setState((s) => ({ ...s, isPlayingTTS: false })),
        onError: () => setState((s) => ({ ...s, isPlayingTTS: false })),
      });
    },
    [options.voiceSpeed],
  );

  const stopTTS = useCallback(async () => {
    await stopSpeaking();
    setState((s) => ({ ...s, isPlayingTTS: false }));
  }, []);

  return {
    ...state,
    startRecording,
    stopRecording,
    setTranscript,
    playTTS,
    stopTTS,
    platform: Platform.OS,
  };
}

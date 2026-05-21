import { Audio } from "expo-av";
import * as Speech from "expo-speech";
import { Platform } from "react-native";

// expo-file-system/legacy has no web implementation and throws at module load
// if imported eagerly in a web bundle. We only need it on native platforms
// (for caching the ElevenLabs MP3 to disk before handing to expo-av).
// On web we play the audio directly from a blob URL via HTMLAudioElement.
type LegacyFS = typeof import("expo-file-system/legacy");
let FileSystem: LegacyFS | null = null;
if (Platform.OS !== "web") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  FileSystem = require("expo-file-system/legacy") as LegacyFS;
}

const ELEVENLABS_BASE = "https://api.elevenlabs.io/v1/text-to-speech";
const DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const DEFAULT_MODEL = "eleven_monolingual_v1";

export interface SpeakOptions {
  voiceId?: string;
  model?: string;
  stability?: number;
  similarityBoost?: number;
  rate?: number;
  onStart?: () => void;
  onDone?: () => void;
  onError?: (err: Error) => void;
}

let currentSound: Audio.Sound | null = null;
let currentWebAudio: HTMLAudioElement | null = null;
let currentWebBlobUrl: string | null = null;
let speaking = false;

function getApiKey(): string | null {
  const k = process.env.EXPO_PUBLIC_ELEVENLABS_API_KEY;
  if (!k || k.trim().length === 0) return null;
  return k.trim();
}

export function isElevenLabsConfigured(): boolean {
  return getApiKey() !== null;
}

export async function configureAudio(): Promise<void> {
  if (Platform.OS === "web") return; // setAudioModeAsync is a no-op on web; skip the call entirely
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  } catch {
    // best effort
  }
}

export function isSpeaking(): boolean {
  return speaking;
}

export async function stopSpeaking(): Promise<void> {
  speaking = false;
  try {
    Speech.stop();
  } catch {
    // ignore
  }
  if (currentSound) {
    try {
      await currentSound.stopAsync();
    } catch {
      // ignore
    }
    try {
      await currentSound.unloadAsync();
    } catch {
      // ignore
    }
    currentSound = null;
  }
  if (currentWebAudio) {
    try {
      currentWebAudio.pause();
      currentWebAudio.src = "";
    } catch {
      // ignore
    }
    currentWebAudio = null;
  }
  if (currentWebBlobUrl) {
    try {
      URL.revokeObjectURL(currentWebBlobUrl);
    } catch {
      // ignore
    }
    currentWebBlobUrl = null;
  }
}

async function fallbackToDeviceTTS(text: string, options: SpeakOptions): Promise<void> {
  return new Promise((resolve) => {
    speaking = true;
    options.onStart?.();
    Speech.speak(text, {
      rate: options.rate ?? 1.0,
      pitch: 1.0,
      onDone: () => {
        speaking = false;
        options.onDone?.();
        resolve();
      },
      onStopped: () => {
        speaking = false;
        options.onDone?.();
        resolve();
      },
      onError: (err) => {
        speaking = false;
        options.onError?.(err as Error);
        resolve();
      },
    });
  });
}

export async function speak(text: string, options: SpeakOptions = {}): Promise<void> {
  if (!text || text.trim().length === 0) return;
  await stopSpeaking();
  await configureAudio();

  const apiKey = getApiKey();
  if (!apiKey) {
    return fallbackToDeviceTTS(text, options);
  }

  const voiceId = options.voiceId ?? DEFAULT_VOICE_ID;
  const url = `${ELEVENLABS_BASE}/${voiceId}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: options.model ?? DEFAULT_MODEL,
        voice_settings: {
          stability: options.stability ?? 0.5,
          similarity_boost: options.similarityBoost ?? 0.75,
        },
      }),
    });

    if (!res.ok) {
      return fallbackToDeviceTTS(text, options);
    }

    if (Platform.OS === "web") {
      // Web path — HTMLAudioElement playing a blob URL. No filesystem needed.
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      currentWebBlobUrl = objectUrl;
      const audio = new Audio(objectUrl);
      audio.playbackRate = options.rate ?? 1.0;
      audio.volume = 1.0;
      currentWebAudio = audio;
      speaking = true;
      options.onStart?.();
      audio.onended = () => {
        speaking = false;
        options.onDone?.();
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore
        }
        if (currentWebBlobUrl === objectUrl) currentWebBlobUrl = null;
        if (currentWebAudio === audio) currentWebAudio = null;
      };
      audio.onerror = () => {
        speaking = false;
        options.onError?.(new Error("Web audio playback failed"));
      };
      await audio.play().catch((err) => {
        // Most common cause: browser autoplay policy. Caller can retry on user gesture.
        speaking = false;
        options.onError?.(err as Error);
      });
      return;
    }

    // Native path — cache the MP3 to disk, play with expo-av.
    if (!FileSystem) {
      // Defensive: should never happen on iOS/Android, but fall back gracefully.
      return fallbackToDeviceTTS(text, options);
    }
    const arrayBuf = await res.arrayBuffer();
    const base64 = arrayBufferToBase64(arrayBuf);
    const fileUri = `${FileSystem.cacheDirectory}pondr-${Date.now()}.mp3`;
    await FileSystem.writeAsStringAsync(fileUri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const { sound } = await Audio.Sound.createAsync(
      { uri: fileUri },
      { shouldPlay: true, rate: options.rate ?? 1.0, volume: 1.0 },
    );
    currentSound = sound;
    speaking = true;
    options.onStart?.();

    sound.setOnPlaybackStatusUpdate((status) => {
      if (!status.isLoaded) return;
      if (status.didJustFinish) {
        speaking = false;
        options.onDone?.();
        sound.unloadAsync().catch(() => undefined);
        FileSystem!.deleteAsync(fileUri, { idempotent: true }).catch(() => undefined);
        if (currentSound === sound) currentSound = null;
      }
    });
  } catch (err) {
    options.onError?.(err as Error);
    return fallbackToDeviceTTS(text, options);
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, Math.min(i + chunk, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  if (typeof globalThis.btoa === "function") {
    return globalThis.btoa(binary);
  }
  return manualBase64(bytes);
}

function manualBase64(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  let i = 0;
  while (i < bytes.length) {
    const b1 = bytes[i++] ?? 0;
    const b2 = bytes[i++];
    const b3 = bytes[i++];
    const triplet = (b1 << 16) | ((b2 ?? 0) << 8) | (b3 ?? 0);
    out += chars[(triplet >> 18) & 0x3f];
    out += chars[(triplet >> 12) & 0x3f];
    out += b2 === undefined ? "=" : chars[(triplet >> 6) & 0x3f];
    out += b3 === undefined ? "=" : chars[triplet & 0x3f];
  }
  return out;
}

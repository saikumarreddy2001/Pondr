import React, { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  cancelAnimation,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/constants/colors";

const BAR_COUNT = 24;

interface WaveBarProps {
  index: number;
  level: number;
  active: boolean;
}

function WaveBar({ index, level, active }: WaveBarProps) {
  const height = useSharedValue(8);

  useEffect(() => {
    if (active) {
      const base = 12;
      const target = base + Math.max(8, level * 60) * (0.5 + Math.abs(Math.sin(index * 0.7)));
      height.value = withTiming(target, {
        duration: 180,
        easing: Easing.inOut(Easing.quad),
      });
    } else {
      height.value = withTiming(6, { duration: 200 });
    }
  }, [active, level, index, height]);

  const aStyle = useAnimatedStyle(() => ({
    height: height.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: 3,
          borderRadius: 2,
          backgroundColor: active ? Colors.primary : Colors.border,
          opacity: active ? 0.9 : 0.5,
        },
        aStyle,
      ]}
    />
  );
}

export interface VoiceRecorderProps {
  isRecording: boolean;
  level: number;
  onToggle: () => void;
  disabled?: boolean;
  hint?: string;
}

export function VoiceRecorder({
  isRecording,
  level,
  onToggle,
  disabled,
  hint,
}: VoiceRecorderProps) {
  const pulse = useSharedValue(1);
  const ring = useSharedValue(0);

  useEffect(() => {
    if (isRecording) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 700, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
      ring.value = withRepeat(withTiming(1, { duration: 1400 }), -1, false);
    } else {
      cancelAnimation(pulse);
      cancelAnimation(ring);
      pulse.value = withTiming(1, { duration: 200 });
      ring.value = withTiming(0, { duration: 200 });
    }
  }, [isRecording, pulse, ring]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 1 - ring.value,
    transform: [{ scale: 1 + ring.value * 0.7 }],
  }));

  return (
    <View style={{ alignItems: "center", justifyContent: "center", gap: 24 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, height: 70 }}>
        {Array.from({ length: BAR_COUNT }, (_, i) => (
          <WaveBar key={i} index={i} level={level} active={isRecording} />
        ))}
      </View>

      <View style={{ alignItems: "center", justifyContent: "center" }}>
        <Animated.View
          style={[
            {
              position: "absolute",
              width: 110,
              height: 110,
              borderRadius: 60,
              borderWidth: 2,
              borderColor: Colors.primary,
            },
            ringStyle,
          ]}
          pointerEvents="none"
        />
        <Animated.View style={pulseStyle}>
          <Pressable onPress={onToggle} disabled={disabled} hitSlop={20}>
            <LinearGradient
              colors={Colors.gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 96,
                height: 96,
                borderRadius: 48,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: Colors.primary,
                shadowOpacity: 0.6,
                shadowRadius: 24,
                shadowOffset: { width: 0, height: 12 },
                elevation: 12,
                opacity: disabled ? 0.5 : 1,
              }}
            >
              <Ionicons
                name={isRecording ? "stop" : "mic"}
                size={36}
                color="#FFFFFF"
              />
            </LinearGradient>
          </Pressable>
        </Animated.View>
      </View>

      <Text
        style={{
          color: Colors.text.secondary,
          fontSize: 13,
          textAlign: "center",
          maxWidth: 280,
        }}
      >
        {hint ?? (isRecording ? "Tap to stop. Take your time." : "Tap to speak. Hold the thought as long as you need.")}
      </Text>
    </View>
  );
}

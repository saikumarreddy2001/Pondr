import React, { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { Message } from "@/types";
import { Colors } from "@/constants/colors";

export interface MessageBubbleProps {
  message: Message;
  onSpeak?: (message: Message) => void;
  isSpeaking?: boolean;
}

export function MessageBubble({ message, onSpeak, isSpeaking }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const fade = useSharedValue(0);
  const slide = useSharedValue(20);

  useEffect(() => {
    fade.value = withTiming(1, { duration: 280 });
    slide.value = withTiming(0, { duration: 320 });
  }, [fade, slide]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: slide.value }],
  }));

  if (isUser) {
    return (
      <Animated.View
        style={[
          {
            alignSelf: "flex-end",
            maxWidth: "82%",
            marginVertical: 6,
          },
          animStyle,
        ]}
      >
        <LinearGradient
          colors={Colors.gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 20,
            borderBottomRightRadius: 6,
          }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 15, lineHeight: 22, fontWeight: "500" }}>
            {message.content}
          </Text>
        </LinearGradient>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        {
          alignSelf: "flex-start",
          maxWidth: "88%",
          marginVertical: 6,
          flexDirection: "row",
          gap: 10,
          alignItems: "flex-end",
        },
        animStyle,
      ]}
    >
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: Colors.surface2,
          borderWidth: 1,
          borderColor: Colors.border,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <LinearGradient
          colors={Colors.gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#fff", fontSize: 12, fontWeight: "800" }}>C</Text>
        </LinearGradient>
      </View>
      <View
        style={{
          backgroundColor: Colors.surface,
          paddingVertical: 12,
          paddingHorizontal: 16,
          borderRadius: 20,
          borderBottomLeftRadius: 6,
          borderWidth: 1,
          borderColor: Colors.border,
          flexShrink: 1,
        }}
      >
        <Text style={{ color: Colors.text.primary, fontSize: 15, lineHeight: 22 }}>
          {message.content}
        </Text>
        {onSpeak ? (
          <Pressable
            onPress={() => onSpeak(message)}
            style={{
              marginTop: 8,
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingVertical: 4,
              paddingHorizontal: 8,
              borderRadius: 999,
              backgroundColor: Colors.surface2,
            }}
            hitSlop={6}
          >
            <Ionicons
              name={isSpeaking ? "stop" : "volume-medium"}
              size={14}
              color={Colors.text.secondary}
            />
            <Text style={{ color: Colors.text.secondary, fontSize: 11, fontWeight: "600" }}>
              {isSpeaking ? "Stop" : "Play"}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

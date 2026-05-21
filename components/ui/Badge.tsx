import React from "react";
import { Text, View, type ViewStyle } from "react-native";
import { Colors } from "@/constants/colors";

export type BadgeTone =
  | "primary"
  | "secondary"
  | "accent"
  | "success"
  | "danger"
  | "muted";

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  size?: "sm" | "md";
  style?: ViewStyle;
  prefix?: React.ReactNode;
}

const TONE_MAP: Record<BadgeTone, { bg: string; fg: string }> = {
  primary: { bg: Colors.withAlpha(Colors.primary, 0.18), fg: "#C4B5FD" },
  secondary: { bg: Colors.withAlpha(Colors.secondary, 0.18), fg: "#67E8F9" },
  accent: { bg: Colors.withAlpha(Colors.accent, 0.18), fg: "#FCD34D" },
  success: { bg: Colors.withAlpha(Colors.success, 0.18), fg: "#6EE7B7" },
  danger: { bg: Colors.withAlpha(Colors.danger, 0.18), fg: "#FCA5A5" },
  muted: { bg: Colors.surface2, fg: Colors.text.secondary },
};

export function Badge({ label, tone = "muted", size = "sm", style, prefix }: BadgeProps) {
  const tones = TONE_MAP[tone];
  return (
    <View
      style={[
        {
          backgroundColor: tones.bg,
          paddingVertical: size === "sm" ? 4 : 6,
          paddingHorizontal: size === "sm" ? 10 : 12,
          borderRadius: 999,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          alignSelf: "flex-start",
        },
        style,
      ]}
    >
      {prefix}
      <Text
        style={{
          color: tones.fg,
          fontSize: size === "sm" ? 11 : 13,
          fontWeight: "600",
          letterSpacing: 0.4,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

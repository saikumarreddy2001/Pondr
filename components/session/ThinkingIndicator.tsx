import React from "react";
import { Text, View } from "react-native";
import { Colors } from "@/constants/colors";
import { LoadingDots } from "@/components/ui/LoadingDots";

export interface ThinkingIndicatorProps {
  label?: string;
  align?: "left" | "center";
}

export function ThinkingIndicator({
  label = "Pondr is thinking",
  align = "left",
}: ThinkingIndicatorProps) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: align === "center" ? "center" : "flex-start",
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: Colors.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: Colors.border,
        alignSelf: align === "center" ? "center" : "flex-start",
      }}
    >
      <LoadingDots color={Colors.primary} />
      <Text style={{ color: Colors.text.secondary, fontSize: 13, fontWeight: "500" }}>
        {label}
      </Text>
    </View>
  );
}

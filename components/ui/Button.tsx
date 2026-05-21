import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Colors } from "@/constants/colors";

export type ButtonVariant = "gradient" | "solid" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

export interface ButtonProps {
  label: string;
  onPress?: (event: GestureResponderEvent) => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
  haptic?: boolean;
}

const SIZES: Record<ButtonSize, { paddingY: number; paddingX: number; font: number; radius: number }> = {
  sm: { paddingY: 8, paddingX: 14, font: 13, radius: 10 },
  md: { paddingY: 12, paddingX: 18, font: 15, radius: 12 },
  lg: { paddingY: 16, paddingX: 22, font: 16, radius: 14 },
  xl: { paddingY: 20, paddingX: 28, font: 17, radius: 18 },
};

export function Button({
  label,
  onPress,
  variant = "gradient",
  size = "lg",
  loading,
  disabled,
  leftIcon,
  rightIcon,
  fullWidth,
  style,
  haptic = true,
}: ButtonProps) {
  const dims = SIZES[size];

  const handlePress = (e: GestureResponderEvent) => {
    if (disabled || loading) return;
    if (haptic) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    onPress?.(e);
  };

  const baseStyle: ViewStyle = useMemo(
    () => ({
      paddingVertical: dims.paddingY,
      paddingHorizontal: dims.paddingX,
      borderRadius: dims.radius,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
      width: fullWidth ? "100%" : undefined,
      opacity: disabled ? 0.5 : 1,
    }),
    [dims, fullWidth, disabled],
  );

  const content = (
    <>
      {loading ? (
        <ActivityIndicator color={variant === "outline" || variant === "ghost" ? Colors.text.primary : "#fff"} />
      ) : (
        <>
          {leftIcon}
          <Text
            style={{
              color:
                variant === "outline" || variant === "ghost"
                  ? Colors.text.primary
                  : "#FFFFFF",
              fontWeight: "600",
              fontSize: dims.font,
              letterSpacing: 0.2,
            }}
          >
            {label}
          </Text>
          {rightIcon}
        </>
      )}
    </>
  );

  if (variant === "gradient") {
    return (
      <Pressable onPress={handlePress} disabled={disabled || loading} style={[{ borderRadius: dims.radius }, style]}>
        {({ pressed }) => (
          <LinearGradient
            colors={Colors.gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              baseStyle,
              {
                transform: [{ scale: pressed ? 0.98 : 1 }],
                shadowColor: Colors.primary,
                shadowOpacity: 0.35,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 6 },
                elevation: 6,
              },
            ]}
          >
            {content}
          </LinearGradient>
        )}
      </Pressable>
    );
  }

  const bg =
    variant === "solid"
      ? Colors.surface2
      : variant === "danger"
        ? Colors.danger
        : "transparent";
  const borderColor =
    variant === "outline" ? Colors.border : variant === "danger" ? Colors.danger : "transparent";
  const borderWidth = variant === "outline" ? 1 : 0;

  return (
    <Pressable onPress={handlePress} disabled={disabled || loading} style={[{ borderRadius: dims.radius }, style]}>
      {({ pressed }) => (
        <View
          style={[
            baseStyle,
            {
              backgroundColor: bg,
              borderColor,
              borderWidth,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            },
          ]}
        >
          {content}
        </View>
      )}
    </Pressable>
  );
}

import React from "react";
import { Pressable, View, type ViewProps, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Colors } from "@/constants/colors";

export interface CardProps extends ViewProps {
  variant?: "default" | "elevated" | "outlined" | "gradient";
  padding?: number;
  radius?: number;
  onPress?: () => void;
  gradient?: [string, string];
  glow?: boolean;
}

export function Card({
  variant = "default",
  padding = 18,
  radius = 18,
  style,
  onPress,
  gradient,
  glow,
  children,
  ...rest
}: CardProps) {
  const baseStyle: ViewStyle = {
    padding,
    borderRadius: radius,
    backgroundColor: variant === "elevated" ? Colors.surface2 : Colors.surface,
    borderWidth: variant === "outlined" ? 1 : 0,
    borderColor: Colors.border,
  };
  const glowStyle: ViewStyle | undefined = glow
    ? {
        shadowColor: Colors.primary,
        shadowOpacity: 0.25,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      }
    : undefined;

  if (variant === "gradient") {
    const colors = gradient ?? Colors.gradients.brand;
    const inner = (
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          {
            padding,
            borderRadius: radius,
          },
          glowStyle,
          style as ViewStyle,
        ]}
      >
        {children}
      </LinearGradient>
    );
    if (onPress) {
      return (
        <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}>
          {inner}
        </Pressable>
      );
    }
    return inner;
  }

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [baseStyle, glowStyle, { opacity: pressed ? 0.92 : 1 }, style]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[baseStyle, glowStyle, style]} {...rest}>
      {children}
    </View>
  );
}

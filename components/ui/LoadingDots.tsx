import React, { useEffect } from "react";
import { View, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
} from "react-native-reanimated";
import { Colors } from "@/constants/colors";

export interface LoadingDotsProps {
  color?: string;
  size?: number;
  gap?: number;
  style?: ViewStyle;
}

function Dot({ delay, color, size }: { delay: number; color: string; size: number }) {
  const offset = useSharedValue(0);

  useEffect(() => {
    offset.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-size, { duration: 360 }),
          withTiming(0, { duration: 360 }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, offset, size]);

  const aStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        aStyle,
      ]}
    />
  );
}

export function LoadingDots({
  color = Colors.text.primary,
  size = 6,
  gap = 8,
  style,
}: LoadingDotsProps) {
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap,
          height: size * 2.5,
        },
        style,
      ]}
    >
      <Dot delay={0} color={color} size={size} />
      <Dot delay={140} color={color} size={size} />
      <Dot delay={280} color={color} size={size} />
    </View>
  );
}

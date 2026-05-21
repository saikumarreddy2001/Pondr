import React, { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  withDelay,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

import { Colors } from "@/constants/colors";
import { Button } from "@/components/ui/Button";

function Orb({
  size,
  colors,
  delay,
  startX,
  startY,
  opacity = 0.6,
}: {
  size: number;
  colors: [string, string];
  delay: number;
  startX: number;
  startY: number;
  opacity?: number;
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    tx.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(30, { duration: 4200, easing: Easing.inOut(Easing.quad) }),
          withTiming(-20, { duration: 4500, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        true,
      ),
    );
    ty.value = withDelay(
      delay + 200,
      withRepeat(
        withSequence(
          withTiming(-25, { duration: 4500, easing: Easing.inOut(Easing.quad) }),
          withTiming(20, { duration: 4200, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        true,
      ),
    );
    scale.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 3500 }),
        withTiming(0.96, { duration: 3500 }),
      ),
      -1,
      true,
    );
  }, [tx, ty, scale, delay]);

  const aStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: startX,
          top: startY,
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity,
        },
        aStyle,
      ]}
      pointerEvents="none"
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ width: "100%", height: "100%", borderRadius: size / 2 }}
      />
    </Animated.View>
  );
}

function Particle({ index }: { index: number }) {
  const opacity = useSharedValue(0);
  const ty = useSharedValue(0);
  const tx = useSharedValue(0);
  const seed = (index * 37) % 100;
  const startX = (seed / 100) * 340 + 20;
  const startY = 200 + ((seed * 7) % 400);

  useEffect(() => {
    opacity.value = withDelay(
      index * 250,
      withRepeat(
        withSequence(
          withTiming(0.8, { duration: 1400 }),
          withTiming(0, { duration: 1600 }),
        ),
        -1,
        false,
      ),
    );
    ty.value = withDelay(
      index * 250,
      withRepeat(withTiming(-60, { duration: 3000 }), -1, false),
    );
    tx.value = withRepeat(
      withSequence(
        withTiming(8, { duration: 1500 }),
        withTiming(-8, { duration: 1500 }),
      ),
      -1,
      true,
    );
  }, [opacity, ty, tx, index]);

  const aStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: ty.value }, { translateX: tx.value }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: startX,
          top: startY,
          width: 3,
          height: 3,
          borderRadius: 2,
          backgroundColor: Colors.text.primary,
        },
        aStyle,
      ]}
    />
  );
}

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: Colors.background }}>
      <LinearGradient
        colors={["#0A0A0F", "#0F0A1A", "#0A0A0F"]}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <View style={{ position: "absolute", width: "100%", height: "100%" }} pointerEvents="none">
        <Orb size={280} colors={["#7C3AED", "#06B6D4"]} delay={0} startX={-60} startY={60} opacity={0.55} />
        <Orb size={220} colors={["#06B6D4", "#7C3AED"]} delay={800} startX={170} startY={140} opacity={0.4} />
        <Orb size={160} colors={["#F59E0B", "#EF4444"]} delay={1600} startX={250} startY={40} opacity={0.25} />
      </View>

      {Array.from({ length: 16 }, (_, i) => (
        <Particle key={i} index={i} />
      ))}

      <SafeAreaView style={{ flex: 1, paddingHorizontal: 24, justifyContent: "space-between" }}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 20, paddingTop: 60 }}>
          <View style={{ alignItems: "center" }}>
            <LinearGradient
              colors={Colors.gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 112,
                height: 112,
                borderRadius: 32,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: Colors.primary,
                shadowOpacity: 0.6,
                shadowRadius: 30,
                shadowOffset: { width: 0, height: 12 },
                elevation: 14,
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 56, fontWeight: "900", letterSpacing: -1 }}>
                P
              </Text>
            </LinearGradient>
            <Text
              style={{
                color: Colors.text.primary,
                fontSize: 36,
                fontWeight: "800",
                letterSpacing: -0.5,
                marginTop: 22,
              }}
            >
              Pondr
            </Text>
            <Text
              style={{
                color: Colors.text.secondary,
                fontSize: 15,
                marginTop: 8,
                letterSpacing: 0.2,
              }}
            >
              Think clearer. Decide better.
            </Text>
          </View>

          <View style={{ gap: 10, marginTop: 28, width: "100%" }}>
            <FeaturePill icon="🎤" label="Voice-first thinking" />
            <FeaturePill icon="🧠" label="AI finds your blind spots" />
            <FeaturePill icon="⚡" label="Clear, personalized action plans" />
          </View>
        </View>

        <View style={{ gap: 14, paddingBottom: 18 }}>
          <Button
            label="Get Started"
            size="xl"
            fullWidth
            onPress={() => router.push("/(auth)/signup")}
            rightIcon={<Ionicons name="arrow-forward" size={18} color="#FFFFFF" />}
          />
          <Pressable onPress={() => router.push("/(auth)/login")} hitSlop={10}>
            <Text style={{ color: Colors.text.secondary, textAlign: "center", fontSize: 14 }}>
              I have an account
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function FeaturePill({ icon, label }: { icon: string; label: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 16,
        backgroundColor: Colors.withAlpha("#FFFFFF", 0.04),
        borderWidth: 1,
        borderColor: Colors.withAlpha("#FFFFFF", 0.07),
      }}
    >
      <Text style={{ fontSize: 18 }}>{icon}</Text>
      <Text style={{ color: Colors.text.primary, fontSize: 14, fontWeight: "500" }}>{label}</Text>
    </View>
  );
}

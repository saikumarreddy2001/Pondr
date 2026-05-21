import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View, RefreshControl } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { Colors } from "@/constants/colors";
import { Badge } from "@/components/ui/Badge";
import { CategoryPicker } from "@/components/home/CategoryPicker";
import { SessionSummary } from "@/components/session/SessionSummary";
import { StatsCard } from "@/components/home/StatsCard";
import { useAuth } from "@/hooks/useAuth";
import { useInsights } from "@/hooks/useInsights";
import { useSession } from "@/hooks/useSession";
import type { CategoryId } from "@/constants/categories";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Still up";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function HomeScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { sessions, snapshot, weeklyCount, decisionsCount, refresh, ready } = useInsights();
  const { startSession } = useSession();
  const [category, setCategory] = useState<CategoryId>("general");
  const [refreshing, setRefreshing] = useState(false);
  const [starting, setStarting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const recent = useMemo(() => sessions.slice(0, 3), [sessions]);

  const pulse = useSharedValue(1);
  React.useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const handleStart = useCallback(async () => {
    if (!profile || starting) return;
    setStarting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    try {
      const session = await startSession({
        userId: profile.id,
        category,
        personality: profile.aiPersonality,
        userName: profile.fullName?.split(" ")[0],
      });
      router.push(`/session/${session.id}`);
    } finally {
      setStarting(false);
    }
  }, [profile, category, router, starting, startSession]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 8,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <View>
            <Text style={{ color: Colors.text.secondary, fontSize: 13, letterSpacing: 0.4 }}>
              {greeting()},
            </Text>
            <Text style={{ color: Colors.text.primary, fontSize: 26, fontWeight: "800", marginTop: 2 }}>
              {profile?.fullName?.split(" ")[0] ?? "Friend"} 👋
            </Text>
          </View>
          <Badge
            label={`🔥 ${snapshot?.streakDays ?? 0} day${snapshot?.streakDays === 1 ? "" : "s"}`}
            tone="accent"
            size="md"
          />
        </View>

        <Pressable onPress={handleStart} disabled={starting} style={{ marginHorizontal: 20, marginTop: 20, opacity: starting ? 0.7 : 1 }}>
          <LinearGradient
            colors={Colors.gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              padding: 22,
              borderRadius: 24,
              shadowColor: Colors.primary,
              shadowOpacity: 0.35,
              shadowRadius: 22,
              shadowOffset: { width: 0, height: 12 },
              elevation: 12,
            }}
          >
            <Text style={{ color: Colors.withAlpha("#FFFFFF", 0.85), fontSize: 12, letterSpacing: 1.5, fontWeight: "700" }}>
              NEW SESSION
            </Text>
            <Text
              style={{
                color: "#FFFFFF",
                fontSize: 26,
                fontWeight: "800",
                marginTop: 10,
                lineHeight: 32,
              }}
            >
              What's on your mind?
            </Text>
            <Text style={{ color: Colors.withAlpha("#FFFFFF", 0.85), fontSize: 14, marginTop: 6 }}>
              Ask anything, or talk through a decision and walk away with a plan.
            </Text>

            <View style={{ alignItems: "flex-end", marginTop: 14 }}>
              <Animated.View style={pulseStyle}>
                <View
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 36,
                    backgroundColor: "rgba(255,255,255,0.18)",
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.35)",
                  }}
                >
                  <Ionicons name="mic" size={32} color="#FFFFFF" />
                </View>
              </Animated.View>
            </View>
          </LinearGradient>
        </Pressable>

        <View style={{ marginTop: 24 }}>
          <Text
            style={{
              color: Colors.text.muted,
              fontSize: 11,
              letterSpacing: 1.4,
              fontWeight: "700",
              paddingHorizontal: 20,
              marginBottom: 10,
            }}
          >
            PRE-SELECT A CATEGORY
          </Text>
          <CategoryPicker value={category} onChange={setCategory} />
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 28 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <Text style={{ color: Colors.text.primary, fontSize: 17, fontWeight: "700" }}>
              Recent sessions
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/sessions")} hitSlop={8}>
              <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: "700" }}>See all</Text>
            </Pressable>
          </View>

          {!ready ? (
            <View style={{ paddingVertical: 30, alignItems: "center" }}>
              <Text style={{ color: Colors.text.muted }}>Loading…</Text>
            </View>
          ) : recent.length === 0 ? (
            <View
              style={{
                paddingVertical: 22,
                paddingHorizontal: 18,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: Colors.border,
                backgroundColor: Colors.surface,
                alignItems: "center",
              }}
            >
              <Text style={{ color: Colors.text.primary, fontWeight: "700", fontSize: 15 }}>
                Your first session is one tap away.
              </Text>
              <Text style={{ color: Colors.text.secondary, fontSize: 13, marginTop: 6, textAlign: "center" }}>
                Pick a category above, hit the mic, and start talking like you would to a friend.
              </Text>
            </View>
          ) : (
            recent.map((s) => (
              <SessionSummary
                key={s.id}
                session={s}
                onPress={(sess) => router.push(`/session/${sess.id}`)}
                compact
              />
            ))
          )}
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 22 }}>
          <StatsCard
            stats={[
              { label: "This week", value: weeklyCount, tone: "primary" },
              { label: "Decisions", value: decisionsCount, tone: "secondary" },
              { label: "Streak", value: snapshot?.streakDays ?? 0, tone: "accent" },
            ]}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

import React, { useMemo } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { format, parseISO } from "date-fns";

import { Colors } from "@/constants/colors";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/hooks/useAuth";
import { useInsights } from "@/hooks/useInsights";
import { PLAN_TIERS } from "@/constants/categories";
import type { AIPersonality } from "@/types";
import { clearAllLocalData } from "@/services/session";

const PERSONALITIES: { id: AIPersonality; label: string; icon: string }[] = [
  { id: "coach", label: "Coach", icon: "trophy" },
  { id: "friend", label: "Friend", icon: "heart" },
  { id: "analyst", label: "Analyst", icon: "stats-chart" },
];

const VOICE_SPEEDS = [0.85, 1.0, 1.15, 1.3];

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, email, signOut, updateProfile } = useAuth();
  const { sessions, decisionsCount } = useInsights();
  const [notifications, setNotifications] = React.useState(true);

  const initials = useMemo(() => {
    const name = profile?.fullName ?? "Friend";
    const parts = name.trim().split(" ");
    return ((parts[0]?.[0] ?? "C") + (parts[1]?.[0] ?? "")).toUpperCase();
  }, [profile?.fullName]);

  const memberSince = profile?.memberSince
    ? format(parseISO(profile.memberSince), "MMM yyyy")
    : "today";

  const pro = PLAN_TIERS.find((p) => p.id === "pro")!;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: "center", marginTop: 12 }}>
          <LinearGradient
            colors={Colors.gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 88,
              height: 88,
              borderRadius: 28,
              alignItems: "center",
              justifyContent: "center",
              shadowColor: Colors.primary,
              shadowOpacity: 0.4,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 8,
            }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 30, fontWeight: "900", letterSpacing: -0.5 }}>
              {initials}
            </Text>
          </LinearGradient>
          <Text style={{ color: Colors.text.primary, fontSize: 22, fontWeight: "800", marginTop: 14 }}>
            {profile?.fullName ?? "Friend"}
          </Text>
          <Text style={{ color: Colors.text.secondary, fontSize: 13, marginTop: 4 }}>
            {email ?? "Local mode"} · Member since {memberSince}
          </Text>
        </View>

        <Card variant="gradient" gradient={Colors.gradients.brand} style={{ marginTop: 24 }} padding={20}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 18 }}>
                Upgrade to {pro.name}
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 13, marginTop: 4 }}>
                ${pro.priceMonthly}/mo or ${pro.priceYearly}/year. Cancel anytime.
              </Text>
            </View>
            <Ionicons name="sparkles" size={26} color="#FFFFFF" />
          </View>
          <View style={{ gap: 6, marginTop: 14 }}>
            {pro.features.map((f) => (
              <View key={f} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="checkmark-circle" size={14} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontSize: 13 }}>{f}</Text>
              </View>
            ))}
          </View>
          <View style={{ marginTop: 14 }}>
            <Button
              label="Upgrade now"
              variant="solid"
              onPress={() => Alert.alert("Pondr Pro", "Connect RevenueCat to enable Pro purchases.")}
              fullWidth
            />
          </View>
        </Card>

        <Card variant="outlined" style={{ marginTop: 18 }} padding={14}>
          <View style={{ flexDirection: "row" }}>
            <Stat label="Sessions" value={profile?.totalSessions ?? sessions.length} />
            <Divider />
            <Stat label="Decisions" value={decisionsCount} />
            <Divider />
            <Stat label="Streak" value={profile?.streakCount ?? 0} />
          </View>
        </Card>

        <Section title="Preferences" />

        <Card variant="elevated" style={{ marginBottom: 12 }}>
          <Text style={settingTitle}>AI Personality</Text>
          <Text style={settingHint}>How should Pondr sound when it speaks to you?</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            {PERSONALITIES.map((p) => {
              const active = profile?.aiPersonality === p.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => updateProfile({ aiPersonality: p.id })}
                  style={{ flex: 1 }}
                >
                  <View
                    style={{
                      paddingVertical: 12,
                      borderRadius: 12,
                      backgroundColor: active ? Colors.withAlpha(Colors.primary, 0.2) : Colors.surface2,
                      borderWidth: 1,
                      borderColor: active ? Colors.primary : Colors.border,
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Ionicons
                      name={p.icon as React.ComponentProps<typeof Ionicons>["name"]}
                      size={16}
                      color={active ? Colors.primary : Colors.text.secondary}
                    />
                    <Text
                      style={{
                        color: active ? Colors.text.primary : Colors.text.secondary,
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {p.label}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card variant="elevated" style={{ marginBottom: 12 }}>
          <Text style={settingTitle}>Voice speed</Text>
          <Text style={settingHint}>How fast should Pondr's voice play?</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            {VOICE_SPEEDS.map((s) => {
              const active = Math.abs((profile?.voiceSpeed ?? 1.0) - s) < 0.01;
              return (
                <Pressable
                  key={s}
                  onPress={() => updateProfile({ voiceSpeed: s })}
                  style={{ flex: 1 }}
                >
                  <View
                    style={{
                      paddingVertical: 10,
                      borderRadius: 10,
                      backgroundColor: active ? Colors.withAlpha(Colors.secondary, 0.2) : Colors.surface2,
                      borderWidth: 1,
                      borderColor: active ? Colors.secondary : Colors.border,
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: active ? Colors.text.primary : Colors.text.secondary,
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {s.toFixed(2)}x
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Section title="Notifications" />
        <Card variant="elevated" style={{ marginBottom: 12 }}>
          <SettingRow
            icon="notifications"
            title="Daily thinking reminder"
            subtitle="A gentle nudge to think out loud once a day."
            right={
              <Switch
                value={notifications}
                onValueChange={setNotifications}
                trackColor={{ true: Colors.primary, false: Colors.surface2 }}
                thumbColor="#fff"
              />
            }
          />
        </Card>

        <Section title="Account" />
        <Card variant="elevated" style={{ marginBottom: 12 }}>
          <SettingRow icon="person" title="Edit profile" subtitle="Name, avatar, email" />
          <SettingRow icon="lock-closed" title="Change password" subtitle="Keep your space secure" />
          <SettingRow icon="cloud-download" title="Export data" subtitle="All sessions and action plans" lastItem />
        </Card>

        <Section title="Support" />
        <Card variant="elevated" style={{ marginBottom: 12 }}>
          <SettingRow icon="help-circle" title="FAQ" subtitle="Common questions" />
          <SettingRow icon="mail" title="Contact us" subtitle="We read everything" />
          <SettingRow icon="star" title="Rate the app" subtitle="Help others find Pondr" lastItem />
        </Card>

        <Button
          label="Sign out"
          variant="outline"
          onPress={async () => {
            await signOut();
            router.replace("/(auth)/welcome");
          }}
          fullWidth
          style={{ marginTop: 8 }}
        />

        <Pressable
          onPress={async () => {
            await clearAllLocalData();
            Alert.alert("Local data cleared", "Sessions and cache wiped on this device.");
          }}
          style={{ marginTop: 18, alignItems: "center" }}
          hitSlop={8}
        >
          <Text style={{ color: Colors.text.muted, fontSize: 12 }}>Clear local cache</Text>
        </Pressable>

        <View style={{ alignItems: "center", marginTop: 20 }}>
          <Badge label="Pondr v1.0.0" tone="muted" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title }: { title: string }) {
  return (
    <Text
      style={{
        color: Colors.text.muted,
        fontSize: 11,
        letterSpacing: 1.4,
        fontWeight: "700",
        marginTop: 22,
        marginBottom: 10,
      }}
    >
      {title.toUpperCase()}
    </Text>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ color: Colors.text.primary, fontSize: 20, fontWeight: "800" }}>{value}</Text>
      <Text style={{ color: Colors.text.secondary, fontSize: 11, marginTop: 4 }}>{label}</Text>
    </View>
  );
}

function Divider() {
  return <View style={{ width: 1, backgroundColor: Colors.border, marginVertical: 6 }} />;
}

function SettingRow({
  icon,
  title,
  subtitle,
  right,
  lastItem,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  subtitle: string;
  right?: React.ReactNode;
  lastItem?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 12,
        borderBottomWidth: lastItem ? 0 : 1,
        borderBottomColor: Colors.border,
        gap: 12,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          backgroundColor: Colors.surface2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={16} color={Colors.text.secondary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: Colors.text.primary, fontWeight: "600", fontSize: 14 }}>{title}</Text>
        <Text style={{ color: Colors.text.secondary, fontSize: 12 }}>{subtitle}</Text>
      </View>
      {right ?? <Ionicons name="chevron-forward" size={16} color={Colors.text.muted} />}
    </View>
  );
}

const settingTitle = {
  color: Colors.text.primary,
  fontWeight: "700" as const,
  fontSize: 15,
};
const settingHint = {
  color: Colors.text.secondary,
  fontSize: 12,
  marginTop: 4,
};

import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Colors } from "@/constants/colors";
import { CATEGORIES, type CategoryId } from "@/constants/categories";
import { loadAllSessions } from "@/services/session";
import { SessionSummary } from "@/components/session/SessionSummary";
import type { Session } from "@/types";
import { isWithinInterval, subDays } from "date-fns";

type Filter = "all" | "week" | CategoryId;

export default function SessionsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sessions, setSessions] = useState<Session[]>([]);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      (async () => {
        const all = await loadAllSessions();
        if (mounted) setSessions(all);
      })();
      return () => {
        mounted = false;
      };
    }, []),
  );

  const filtered = useMemo(() => {
    const now = new Date();
    return sessions.filter((s) => {
      if (filter === "week") {
        if (
          !isWithinInterval(new Date(s.createdAt), {
            start: subDays(now, 7),
            end: now,
          })
        ) {
          return false;
        }
      } else if (filter !== "all") {
        if (s.category !== filter) return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        if (s.title.toLowerCase().includes(q)) return true;
        return s.messages.some((m) => m.content.toLowerCase().includes(q));
      }
      return true;
    });
  }, [sessions, filter, query]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={["top"]}>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <Text style={{ color: Colors.text.primary, fontSize: 28, fontWeight: "800", letterSpacing: -0.4 }}>
          Sessions
        </Text>
        <Text style={{ color: Colors.text.secondary, fontSize: 13, marginTop: 4 }}>
          Replay any session and pick up where you left off.
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: Colors.surface,
            borderWidth: 1,
            borderColor: Colors.border,
            borderRadius: 14,
            paddingHorizontal: 14,
            marginTop: 16,
          }}
        >
          <Ionicons name="search" size={16} color={Colors.text.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by title or content"
            placeholderTextColor={Colors.text.muted}
            style={{
              flex: 1,
              color: Colors.text.primary,
              fontSize: 14,
              paddingVertical: 12,
            }}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={Colors.text.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingVertical: 14 }}
      >
        <FilterPill label="All" active={filter === "all"} onPress={() => setFilter("all")} />
        <FilterPill label="This week" active={filter === "week"} onPress={() => setFilter("week")} />
        {CATEGORIES.map((c) => (
          <FilterPill
            key={c.id}
            label={`${c.emoji} ${c.label}`}
            active={filter === c.id}
            onPress={() => setFilter(c.id)}
          />
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {filtered.length === 0 ? (
          <View style={{ paddingVertical: 60, alignItems: "center" }}>
            <Ionicons name="albums-outline" size={36} color={Colors.text.muted} />
            <Text style={{ color: Colors.text.primary, fontWeight: "700", marginTop: 12 }}>
              No sessions yet
            </Text>
            <Text style={{ color: Colors.text.secondary, marginTop: 6, textAlign: "center", fontSize: 13 }}>
              Once you start thinking with Pondr, your sessions will live here for replay.
            </Text>
          </View>
        ) : (
          filtered.map((s) => (
            <SessionSummary
              key={s.id}
              session={s}
              onPress={(sess) => router.push(`/session/${sess.id}`)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function FilterPill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={6}>
      <View
        style={{
          paddingVertical: 8,
          paddingHorizontal: 14,
          borderRadius: 999,
          backgroundColor: active ? Colors.withAlpha(Colors.primary, 0.25) : Colors.surface,
          borderWidth: 1,
          borderColor: active ? Colors.primary : Colors.border,
        }}
      >
        <Text
          style={{
            color: active ? "#FFFFFF" : Colors.text.secondary,
            fontWeight: "600",
            fontSize: 12,
          }}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

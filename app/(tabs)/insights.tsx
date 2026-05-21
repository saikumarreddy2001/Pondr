import React, { useCallback } from "react";
import { ScrollView, Text, View, RefreshControl } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, G } from "react-native-svg";
import { format, parseISO } from "date-fns";

import { Colors } from "@/constants/colors";
import { CATEGORY_MAP } from "@/constants/categories";
import { Card } from "@/components/ui/Card";
import { useInsights } from "@/hooks/useInsights";
import type { CategoryBreakdown, HeatmapDay } from "@/types";

export default function InsightsScreen() {
  const { snapshot, sessions, refresh, ready } = useInsights();

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl refreshing={!ready} onRefresh={refresh} tintColor={Colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                backgroundColor: Colors.withAlpha(Colors.primary, 0.2),
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="bulb" size={20} color={Colors.primary} />
            </View>
            <View>
              <Text style={{ color: Colors.text.primary, fontSize: 24, fontWeight: "800", letterSpacing: -0.3 }}>
                Your Thinking Patterns
              </Text>
              <Text style={{ color: Colors.text.secondary, fontSize: 12 }}>
                {sessions.length} session{sessions.length === 1 ? "" : "s"} analyzed
              </Text>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 24 }}>
          <SectionHeader title="Weekly activity" />
          <Card variant="elevated">
            <Heatmap days={snapshot?.heatmap ?? []} />
          </Card>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
          <SectionHeader title="Top categories" />
          <Card variant="elevated">
            {snapshot?.categoryBreakdown && snapshot.categoryBreakdown.length > 0 ? (
              <DonutChart data={snapshot.categoryBreakdown} />
            ) : (
              <Text style={{ color: Colors.text.secondary, textAlign: "center", paddingVertical: 18 }}>
                No category data yet — run a few sessions to see patterns.
              </Text>
            )}
          </Card>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
          <SectionHeader title="Insights for you" />
          <View style={{ gap: 12 }}>
            {(snapshot?.insightCards ?? []).map((c) => (
              <Card key={c.id} variant="outlined" style={{ borderColor: Colors.withAlpha(toneColor(c.tone), 0.6) }}>
                <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: Colors.withAlpha(toneColor(c.tone), 0.2),
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name={c.icon as React.ComponentProps<typeof Ionicons>["name"]}
                      size={18}
                      color={toneColor(c.tone)}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: Colors.text.primary, fontSize: 15, fontWeight: "700" }}>
                      {c.title}
                    </Text>
                    <Text style={{ color: Colors.text.secondary, fontSize: 13, marginTop: 4, lineHeight: 19 }}>
                      {c.body}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
          <SectionHeader title="This month, in one paragraph" />
          <Card variant="gradient" gradient={Colors.gradients.brand}>
            <Text style={{ color: "#FFFFFF", fontSize: 14, lineHeight: 21, fontWeight: "500" }}>
              {snapshot?.monthlySummary ?? "Gathering your monthly summary…"}
            </Text>
          </Card>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
          <SectionHeader title="Streak calendar" />
          <Card variant="elevated">
            <StreakCalendar days={(snapshot?.heatmap ?? []).slice(-28)} />
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <Text style={{ color: Colors.text.muted, fontSize: 11, letterSpacing: 1.4, fontWeight: "700", marginBottom: 10 }}>
      {title.toUpperCase()}
    </Text>
  );
}

function toneColor(tone: "primary" | "secondary" | "accent" | "success"): string {
  switch (tone) {
    case "secondary":
      return Colors.secondary;
    case "accent":
      return Colors.accent;
    case "success":
      return Colors.success;
    case "primary":
    default:
      return Colors.primary;
  }
}

function Heatmap({ days }: { days: HeatmapDay[] }) {
  const cols = 12;
  const rows = 7;
  const padded: HeatmapDay[] = [];
  const total = cols * rows;
  for (let i = 0; i < total - days.length; i++) {
    padded.push({ date: "", count: 0 });
  }
  const cells = [...padded, ...days];

  return (
    <View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
        {Array.from({ length: cols }, (_, col) => (
          <View key={col} style={{ flexDirection: "column", gap: 4 }}>
            {Array.from({ length: rows }, (_, row) => {
              const idx = col * rows + row;
              const cell = cells[idx] ?? { date: "", count: 0 };
              const intensity = Math.min(1, cell.count / 3);
              return (
                <View
                  key={row}
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 4,
                    backgroundColor:
                      cell.count === 0
                        ? Colors.surface2
                        : Colors.withAlpha(Colors.primary, 0.25 + intensity * 0.65),
                  }}
                />
              );
            })}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 14 }}>
        <Text style={{ color: Colors.text.muted, fontSize: 11 }}>Less</Text>
        {[0.2, 0.4, 0.6, 0.85].map((a, i) => (
          <View
            key={i}
            style={{
              width: 12,
              height: 12,
              borderRadius: 3,
              backgroundColor: Colors.withAlpha(Colors.primary, a),
            }}
          />
        ))}
        <Text style={{ color: Colors.text.muted, fontSize: 11 }}>More</Text>
      </View>
    </View>
  );
}

function DonutChart({ data }: { data: CategoryBreakdown[] }) {
  const size = 180;
  const radius = 70;
  const stroke = 22;
  const circumference = 2 * Math.PI * radius;
  const total = data.reduce((acc, d) => acc + d.count, 0) || 1;
  let offset = 0;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
      <Svg width={size} height={size}>
        <G rotation={-90} originX={size / 2} originY={size / 2}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={Colors.surface2}
            strokeWidth={stroke}
            fill="transparent"
          />
          {data.map((d) => {
            const meta = CATEGORY_MAP[d.category];
            const portion = d.count / total;
            const length = circumference * portion;
            const dasharray = `${length} ${circumference - length}`;
            const dashoffset = -offset;
            offset += length;
            return (
              <Circle
                key={d.category}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={meta.color}
                strokeWidth={stroke}
                strokeDasharray={dasharray}
                strokeDashoffset={dashoffset}
                fill="transparent"
                strokeLinecap="butt"
              />
            );
          })}
        </G>
      </Svg>
      <View style={{ flex: 1, gap: 8 }}>
        {data.slice(0, 5).map((d) => {
          const meta = CATEGORY_MAP[d.category];
          return (
            <View key={d.category} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  backgroundColor: meta.color,
                }}
              />
              <Text style={{ color: Colors.text.primary, fontSize: 13, flex: 1 }}>{meta.label}</Text>
              <Text style={{ color: Colors.text.secondary, fontSize: 12, fontWeight: "600" }}>
                {d.percent}%
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function StreakCalendar({ days }: { days: HeatmapDay[] }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
      {days.map((d, i) => {
        const isToday = d.date && d.date === format(new Date(), "yyyy-MM-dd");
        return (
          <View
            key={`${d.date}-${i}`}
            style={{
              width: 36,
              height: 44,
              borderRadius: 8,
              backgroundColor:
                d.count > 0 ? Colors.withAlpha(Colors.primary, 0.85) : Colors.surface2,
              borderWidth: isToday ? 2 : 0,
              borderColor: Colors.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: Colors.text.primary, fontSize: 11, fontWeight: "700" }}>
              {d.date ? format(parseISO(d.date), "d") : ""}
            </Text>
            <Text style={{ color: Colors.text.muted, fontSize: 9 }}>{d.count > 0 ? "✓" : "·"}</Text>
          </View>
        );
      })}
    </View>
  );
}

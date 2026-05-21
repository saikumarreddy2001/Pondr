import React from "react";
import { Text, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { Colors } from "@/constants/colors";

export interface StatItem {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "primary" | "secondary" | "accent" | "success";
}

export interface StatsCardProps {
  stats: StatItem[];
}

const TONE_MAP = {
  primary: Colors.primary,
  secondary: Colors.secondary,
  accent: Colors.accent,
  success: Colors.success,
};

export function StatsCard({ stats }: StatsCardProps) {
  return (
    <Card variant="outlined" padding={14}>
      <View style={{ flexDirection: "row" }}>
        {stats.map((s, i) => (
          <React.Fragment key={i}>
            <View style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}>
              <Text
                style={{
                  color: s.tone ? TONE_MAP[s.tone] : Colors.text.primary,
                  fontSize: 22,
                  fontWeight: "800",
                  letterSpacing: 0.5,
                }}
              >
                {s.value}
              </Text>
              <Text
                style={{
                  color: Colors.text.secondary,
                  fontSize: 11,
                  marginTop: 4,
                  textAlign: "center",
                  letterSpacing: 0.4,
                }}
              >
                {s.label}
              </Text>
              {s.hint ? (
                <Text style={{ color: Colors.text.muted, fontSize: 10, marginTop: 2 }}>
                  {s.hint}
                </Text>
              ) : null}
            </View>
            {i < stats.length - 1 ? (
              <View style={{ width: 1, backgroundColor: Colors.border, marginVertical: 6 }} />
            ) : null}
          </React.Fragment>
        ))}
      </View>
    </Card>
  );
}

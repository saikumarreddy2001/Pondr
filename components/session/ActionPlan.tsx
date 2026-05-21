import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { format, parseISO } from "date-fns";
import type { ActionPlan as ActionPlanType, Priority } from "@/types";
import { Colors } from "@/constants/colors";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export interface ActionPlanProps {
  plan: ActionPlanType;
  onSave?: () => void;
  onShare?: () => void;
}

const PRIORITY_TONE: Record<Priority, "danger" | "accent" | "muted"> = {
  high: "danger",
  medium: "accent",
  low: "muted",
};

function formatReview(iso: string): string {
  try {
    return format(parseISO(iso), "EEE, MMM d");
  } catch {
    return iso;
  }
}

export function ActionPlan({ plan, onSave, onShare }: ActionPlanProps) {
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 20, paddingBottom: 80 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: Colors.withAlpha(Colors.success, 0.18),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="checkmark" size={20} color={Colors.success} />
        </View>
        <Text style={{ color: Colors.text.secondary, fontSize: 12, letterSpacing: 1.5, fontWeight: "700" }}>
          YOUR ACTION PLAN
        </Text>
      </View>

      <Text
        style={{
          color: Colors.text.primary,
          fontSize: 24,
          fontWeight: "800",
          lineHeight: 30,
          marginBottom: 12,
        }}
      >
        {plan.title}
      </Text>
      <Text style={{ color: Colors.text.secondary, fontSize: 15, lineHeight: 22, marginBottom: 20 }}>
        {plan.summary}
      </Text>

      <Card variant="elevated" style={{ marginBottom: 14 }}>
        <Text style={sectionTitleStyle}>Key Insights</Text>
        <View style={{ gap: 10, marginTop: 10 }}>
          {plan.keyInsights.map((ins, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 10 }}>
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: Colors.primary,
                  marginTop: 8,
                }}
              />
              <Text style={{ color: Colors.text.primary, fontSize: 14, flex: 1, lineHeight: 20 }}>
                {ins}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {plan.blindSpots.length > 0 ? (
        <Card
          variant="outlined"
          style={{
            marginBottom: 14,
            borderColor: Colors.withAlpha(Colors.accent, 0.5),
            backgroundColor: Colors.withAlpha(Colors.accent, 0.06),
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="eye" size={16} color={Colors.accent} />
            <Text style={[sectionTitleStyle, { color: Colors.accent }]}>Blind Spots</Text>
          </View>
          <View style={{ gap: 14, marginTop: 12 }}>
            {plan.blindSpots.map((b, i) => (
              <View key={i}>
                <Text style={{ color: Colors.text.primary, fontWeight: "700", fontSize: 14 }}>
                  {b.item}
                </Text>
                <Text style={{ color: Colors.text.secondary, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
                  {b.explanation}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <Card variant="elevated" style={{ marginBottom: 14 }}>
        <Text style={sectionTitleStyle}>Action Steps</Text>
        <View style={{ gap: 14, marginTop: 12 }}>
          {plan.actionSteps.map((step, i) => (
            <View
              key={i}
              style={{
                padding: 14,
                borderRadius: 14,
                backgroundColor: Colors.background,
                borderWidth: 1,
                borderColor: Colors.border,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    backgroundColor: Colors.surface2,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: Colors.text.primary, fontWeight: "800", fontSize: 12 }}>
                    {i + 1}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Badge label={step.priority.toUpperCase()} tone={PRIORITY_TONE[step.priority]} />
                  <Badge label={step.timeframe} tone="muted" />
                </View>
              </View>
              <Text style={{ color: Colors.text.primary, fontSize: 15, fontWeight: "700", lineHeight: 20 }}>
                {step.step}
              </Text>
              {step.details ? (
                <Text style={{ color: Colors.text.secondary, fontSize: 13, marginTop: 6, lineHeight: 19 }}>
                  {step.details}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </Card>

      <Card variant="elevated" style={{ marginBottom: 14 }}>
        <Text style={sectionTitleStyle}>Success Metric</Text>
        <Text style={{ color: Colors.text.primary, fontSize: 14, lineHeight: 20, marginTop: 8 }}>
          {plan.successMetric}
        </Text>
      </Card>

      <Card variant="outlined" style={{ marginBottom: 20 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View>
            <Text style={{ color: Colors.text.muted, fontSize: 11, letterSpacing: 1.4, fontWeight: "700" }}>
              NEXT REVIEW
            </Text>
            <Text style={{ color: Colors.text.primary, fontSize: 16, fontWeight: "700", marginTop: 4 }}>
              {formatReview(plan.nextReview)}
            </Text>
          </View>
          <Ionicons name="calendar" size={22} color={Colors.text.secondary} />
        </View>
      </Card>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Button label="Save to Journal" onPress={onSave} variant="gradient" style={{ flex: 1 }} />
        <Button label="Share Plan" onPress={onShare} variant="outline" style={{ flex: 1 }} />
      </View>
    </ScrollView>
  );
}

const sectionTitleStyle = {
  color: Colors.text.primary,
  fontSize: 13,
  fontWeight: "700" as const,
  letterSpacing: 1.2,
  textTransform: "uppercase" as const,
};

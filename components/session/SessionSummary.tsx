import React from "react";
import { Text, View } from "react-native";
import { formatDistanceToNow, parseISO } from "date-fns";
import { Ionicons } from "@expo/vector-icons";
import { CATEGORY_MAP } from "@/constants/categories";
import { Colors } from "@/constants/colors";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { Session, SessionOutcome } from "@/types";

export interface SessionSummaryProps {
  session: Session;
  onPress?: (session: Session) => void;
  compact?: boolean;
}

const OUTCOME_LABEL: Record<SessionOutcome, string> = {
  resolved: "Resolved",
  in_progress: "In Progress",
  action_taken: "Action Taken",
};

const OUTCOME_TONE: Record<SessionOutcome, "success" | "primary" | "accent"> = {
  resolved: "success",
  in_progress: "primary",
  action_taken: "accent",
};

function outcomeFor(session: Session): SessionOutcome {
  if (session.actionPlan) return "resolved";
  if (session.status === "active") return "in_progress";
  return "action_taken";
}

function timeAgo(iso: string): string {
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true });
  } catch {
    return "recently";
  }
}

export function SessionSummary({ session, onPress, compact }: SessionSummaryProps) {
  const cat = CATEGORY_MAP[session.category];
  const outcome = outcomeFor(session);
  const firstStep = session.actionPlan?.actionSteps?.[0]?.step;

  return (
    <Card
      variant="elevated"
      padding={16}
      onPress={() => onPress?.(session)}
      style={{ marginBottom: 12 }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 18 }}>{cat.emoji}</Text>
          <Text
            style={{
              color: Colors.text.primary,
              fontSize: 15,
              fontWeight: "700",
              flexShrink: 1,
            }}
            numberOfLines={2}
          >
            {session.title}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.text.muted} />
      </View>

      <View style={{ flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <Badge label={cat.label} tone="primary" />
        <Badge label={OUTCOME_LABEL[outcome]} tone={OUTCOME_TONE[outcome]} />
        <Badge label={timeAgo(session.createdAt)} tone="muted" />
      </View>

      {!compact && firstStep ? (
        <View
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: Colors.border,
          }}
        >
          <Text style={{ color: Colors.text.muted, fontSize: 11, letterSpacing: 1.2, fontWeight: "700" }}>
            NEXT STEP
          </Text>
          <Text style={{ color: Colors.text.primary, fontSize: 13, marginTop: 4, lineHeight: 18 }} numberOfLines={2}>
            {firstStep}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

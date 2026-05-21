import { useCallback, useEffect, useState } from "react";
import { loadAllSessions } from "@/services/session";
import {
  buildInsightsSnapshot,
  decisionsMade,
  sessionsThisWeek,
} from "@/services/insights";
import type { InsightsSnapshot, Session } from "@/types";

export interface InsightsAggregate {
  ready: boolean;
  sessions: Session[];
  snapshot: InsightsSnapshot | null;
  weeklyCount: number;
  decisionsCount: number;
  refresh: () => Promise<void>;
}

export function useInsights(): InsightsAggregate {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [snapshot, setSnapshot] = useState<InsightsSnapshot | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const list = await loadAllSessions();
      setSessions(list);
      const snap = await buildInsightsSnapshot(list);
      setSnapshot(snap);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    ready,
    sessions,
    snapshot,
    weeklyCount: sessionsThisWeek(sessions),
    decisionsCount: decisionsMade(sessions),
    refresh,
  };
}

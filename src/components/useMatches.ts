"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { MatchesResponse } from "@/types/api";

interface MatchesState {
  data: MatchesResponse | null;
  error: string | null;
  loading: boolean;
}

/** Loads /api/matches; refetches when `refreshKey` changes or `reload` is called. */
export function useMatches(refreshKey: string): MatchesState & { reload: () => void } {
  const [state, setState] = useState<MatchesState>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<MatchesResponse>("veteran", "/api/matches")
      .then((data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setState((s) => ({ ...s, error: e instanceof Error ? e.message : "Could not load matches.", loading: false }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

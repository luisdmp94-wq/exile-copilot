import { useCallback, useEffect, useRef, useState } from "react";
import type { HealthResponse, MetaResponse } from "@shared/api.js";
import { api, getErrorMessage } from "@/lib/api";
import {
  hasRememberedCharacterInStorage,
  readMetaSnapshot,
  writeMetaSnapshot,
} from "@/lib/characterSnapshot";

export interface MetaState {
  health: HealthResponse | null;
  meta: MetaResponse | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** Carga /api/health y /api/meta al montar la app. */
export function useMeta(): MetaState {
  const [initialCached] = useState(() =>
    typeof window === "undefined" || !hasRememberedCharacterInStorage(window.localStorage)
      ? null
      : readMetaSnapshot(window.sessionStorage),
  );
  const [health, setHealth] = useState<HealthResponse | null>(initialCached?.health ?? null);
  const [meta, setMeta] = useState<MetaResponse | null>(initialCached?.meta ?? null);
  const [loading, setLoading] = useState(() => initialCached === null);
  const [error, setError] = useState<string | null>(null);
  const hasCachedRef = useRef(initialCached !== null);

  const runLoad = useCallback(async (silent: boolean) => {
    if (!silent) setLoading(true);
    setError(null);
    const [healthResult, metaResult] = await Promise.allSettled([
      api.health(),
      api.meta(),
    ]);
    const nextHealth = healthResult.status === "fulfilled" ? healthResult.value : null;
    const nextMeta = metaResult.status === "fulfilled" ? metaResult.value : null;
    if (nextHealth !== null) {
      setHealth((prev) =>
        prev !== null && JSON.stringify(prev) === JSON.stringify(nextHealth) ? prev : nextHealth,
      );
    }
    if (nextMeta !== null) {
      setMeta((prev) =>
        prev !== null && JSON.stringify(prev) === JSON.stringify(nextMeta) ? prev : nextMeta,
      );
    } else {
      setError(getErrorMessage(metaResult.status === "rejected" ? metaResult.reason : undefined));
    }
    if (healthResult.status === "rejected" && metaResult.status === "rejected") {
      setError(getErrorMessage(healthResult.reason));
    }
    if (
      nextHealth !== null &&
      nextMeta !== null &&
      typeof window !== "undefined" &&
      hasRememberedCharacterInStorage(window.localStorage)
    ) {
      hasCachedRef.current = true;
      writeMetaSnapshot(window.sessionStorage, { health: nextHealth, meta: nextMeta });
    }
    setLoading(false);
  }, []);

  const reload = useCallback(() => {
    void runLoad(false);
  }, [runLoad]);

  useEffect(() => {
    // Si ya había copia de sesión, se revalida en silencio sin esconder la versión.
    void Promise.resolve().then(() => runLoad(hasCachedRef.current));
  }, [runLoad]);

  return { health, meta, loading, error, reload };
}

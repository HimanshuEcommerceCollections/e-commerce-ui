"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Public storefront data kept for this tab, so a refresh or a return to the
 * page paints the last answer at once while the current one is fetched.
 * Never for anything about a shopper.
 */
const PREFIX = "ec-page:";
const MAX_AGE_MS = 10 * 60 * 1000;

export function readPageCache<T>(key: string): T | null {
  try {
    const hit = JSON.parse(sessionStorage.getItem(PREFIX + key) ?? "null") as { at: number; data: T } | null;
    return hit && Date.now() - hit.at < MAX_AGE_MS ? hit.data : null;
  } catch {
    return null;
  }
}

export function writePageCache(key: string, data: unknown) {
  try {
    sessionStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* storage blocked or full: the page just loads normally */
  }
}

interface PageData<T> {
  /** Undefined until the first answer (cached or live). */
  data: T | undefined;
  /** The request failed and there is nothing to show. */
  failed: boolean;
  retry: () => void;
}

/**
 * Loads `load()` after mount, showing the cached answer for `key` meanwhile.
 * A null key waits: the query isn't ready to run yet.
 */
export function usePageData<T>(key: string | null, load: () => Promise<T>): PageData<T> {
  const [state, setState] = useState<{ data?: T; failed: boolean }>({ failed: false });
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (key === null) return;
    let live = true;
    const cached = readPageCache<T>(key);
    setState({ data: cached ?? undefined, failed: false });
    loadRef
      .current()
      .then((data) => {
        writePageCache(key, data);
        if (live) setState({ data, failed: false });
      })
      .catch(() => live && setState((s) => ({ data: s.data, failed: s.data === undefined })));
    return () => {
      live = false;
    };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, data: state.data, retry };
}

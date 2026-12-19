import { useCallback, useEffect, useRef } from "react";

/** Tracked timeouts that are always cleared on unmount. */
export function useTimeouts() {
  const ids = useRef<Set<number>>(new Set());
  useEffect(() => {
    const set = ids.current;
    return () => {
      set.forEach((id) => window.clearTimeout(id));
      set.clear();
    };
  }, []);
  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      ids.current.delete(id);
      fn();
    }, ms);
    ids.current.add(id);
    return id;
  }, []);
  const cancel = useCallback((id: number) => {
    window.clearTimeout(id);
    ids.current.delete(id);
  }, []);
  const cancelAll = useCallback(() => {
    ids.current.forEach((id) => window.clearTimeout(id));
    ids.current.clear();
  }, []);
  return { later, cancel, cancelAll };
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

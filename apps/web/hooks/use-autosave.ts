"use client";

import { useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Debounced autosave. Re-runs `save` whenever `signature` changes (skip the
 * first render). `save` is read through a ref so the latest closure is always
 * used without resetting the debounce timer.
 */
export function useAutosave(
  signature: string,
  save: () => Promise<void>,
  delay = 800,
): SaveState {
  const [state, setState] = useState<SaveState>("idle");
  const first = useRef(true);
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setState("saving");
    const timer = setTimeout(() => {
      saveRef
        .current()
        .then(() => setState("saved"))
        .catch(() => setState("error"));
    }, delay);
    return () => clearTimeout(timer);
  }, [signature, delay]);

  return state;
}

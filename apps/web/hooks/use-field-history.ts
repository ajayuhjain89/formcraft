"use client";

import { useCallback, useState } from "react";
import type { BuilderField } from "~/lib/field-defaults";

type Updater = BuilderField[] | ((prev: BuilderField[]) => BuilderField[]);

interface HistoryState {
  past: BuilderField[][];
  present: BuilderField[];
  future: BuilderField[][];
}

/**
 * Undo/redo for the builder's field list.
 * - `commit` records a history entry (structural ops: add/delete/duplicate/reorder).
 * - `update` replaces the present without a history entry (continuous edits like
 *   typing a label) so undo doesn't fill up with one entry per keystroke.
 */
export function useFieldHistory(initial: BuilderField[]) {
  const [state, setState] = useState<HistoryState>({ past: [], present: initial, future: [] });

  const resolve = (updater: Updater, prev: BuilderField[]) =>
    typeof updater === "function" ? updater(prev) : updater;

  const commit = useCallback((updater: Updater) => {
    setState((s) => {
      const next = resolve(updater, s.present);
      if (next === s.present) return s;
      return { past: [...s.past, s.present].slice(-50), present: next, future: [] };
    });
  }, []);

  const update = useCallback((updater: Updater) => {
    setState((s) => ({ ...s, present: resolve(updater, s.present) }));
  }, []);

  const undo = useCallback(() => {
    setState((s) => {
      if (s.past.length === 0) return s;
      const previous = s.past[s.past.length - 1]!;
      return { past: s.past.slice(0, -1), present: previous, future: [s.present, ...s.future] };
    });
  }, []);

  const redo = useCallback(() => {
    setState((s) => {
      if (s.future.length === 0) return s;
      const next = s.future[0]!;
      return { past: [...s.past, s.present], present: next, future: s.future.slice(1) };
    });
  }, []);

  const reset = useCallback((next: BuilderField[]) => {
    setState({ past: [], present: next, future: [] });
  }, []);

  return {
    fields: state.present,
    commit,
    update,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}

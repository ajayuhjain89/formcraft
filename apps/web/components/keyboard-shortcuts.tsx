"use client";

import { useEffect, useState } from "react";
import { Keyboard } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";

/**
 * Global "?" shortcut overlay. A canonical list of every keyboard binding
 * the app exposes, opened by pressing `?` from anywhere outside a text
 * input. New bindings should be added here when they're introduced — this
 * is the discoverability surface.
 *
 * Listening for "?" rather than a Shift combination because the printable
 * character only fires once Shift+/ has resolved on the host layout. We
 * filter editable targets so a user typing "?" into a textbox isn't
 * interrupted by a modal.
 */

interface Shortcut {
  combo: string[];
  label: string;
  scope: string;
}

const SHORTCUTS: Shortcut[] = [
  { combo: ["?"], label: "Open this shortcut list", scope: "Global" },
  { combo: ["⌘", "K"], label: "Open command palette", scope: "Global" },
  { combo: ["Esc"], label: "Close any open dialog", scope: "Global" },
  { combo: ["⌘", "Z"], label: "Undo last field change", scope: "Builder" },
  { combo: ["⌘", "⇧", "Z"], label: "Redo last field change", scope: "Builder" },
  { combo: ["⌘", "D"], label: "Duplicate selected field", scope: "Builder" },
  { combo: ["⌫"], label: "Delete selected field", scope: "Builder" },
  { combo: ["Enter"], label: "Next question / submit", scope: "Form runner" },
];

export function KeyboardShortcuts() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't interrupt typing into form controls.
      const t = e.target as HTMLElement | null;
      const editable =
        !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (editable) return;
      // "?" only fires when the user actually hits the printable character
      // — keeps the binding correct across QWERTY / AZERTY / DVORAK.
      if (e.key === "?") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Group shortcuts by scope so reviewers see what's available in each
  // surface without scanning the whole list.
  const grouped = SHORTCUTS.reduce<Record<string, Shortcut[]>>((acc, s) => {
    (acc[s.scope] ??= []).push(s);
    return acc;
  }, {});

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="size-4" /> Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>Press ? anywhere to open this list.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {Object.entries(grouped).map(([scope, items]) => (
            <div key={scope} className="space-y-2">
              <p className="kicker">{scope}</p>
              <ul className="space-y-1.5">
                {items.map((s) => (
                  <li key={s.label} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-foreground">{s.label}</span>
                    <span className="flex items-center gap-1">
                      {s.combo.map((key, i) => (
                        <kbd
                          key={i}
                          className="border-rule text-muted-foreground bg-muted rounded border px-1.5 py-0.5 font-mono text-[11px] leading-none"
                        >
                          {key}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Settings2,
  Eye,
  Share2,
  Check,
  Loader2,
  CloudOff,
  Plus,
  Undo2,
  Redo2,
} from "lucide-react";
import { toast } from "sonner";

import type { FieldType } from "@repo/forms";
import type { RouterOutputs } from "@repo/trpc/client";
import { trpc } from "~/trpc/client";
import { useAutosave } from "~/hooks/use-autosave";
import { useFieldHistory } from "~/hooks/use-field-history";
import { useIsMobile } from "~/hooks/use-mobile";
import { newField, type BuilderField } from "~/lib/field-defaults";
import dynamic from "next/dynamic";
import { FieldList } from "~/components/builder/field-list";
import { FieldEditor } from "~/components/builder/field-editor";
import { SettingsSheet } from "~/components/builder/settings-sheet";
import { Crane } from "~/components/brand/crane";

// cmdk-based; client-only to keep cmdk out of the shared SSR chunk.
const FieldQuickAdd = dynamic(
  () => import("~/components/builder/field-quick-add").then((m) => ({ default: m.FieldQuickAdd })),
  { ssr: false },
);
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

type FormDetail = RouterOutputs["forms"]["getById"];
type FormSettings = FormDetail["settings"];

function toBuilderField(f: FormDetail["fields"][number]): BuilderField {
  return {
    id: f.id,
    type: f.type,
    label: f.label,
    description: f.description ?? null,
    placeholder: f.placeholder ?? null,
    required: f.required,
    position: f.position,
    pageIndex: f.pageIndex,
    config: f.config,
    conditionalLogic: f.conditionalLogic ?? null,
  };
}

/**
 * Stable JSON-string fingerprint used by the diff-only autosave path. We
 * canonicalize nested objects (config, conditionalLogic) by recursively
 * sorting keys before serializing — without that step, a `config` object
 * whose keys were inserted in a different order (e.g., received from the
 * server as `{maxLength, minLength}` vs. mutated locally as
 * `{minLength, maxLength}`) would produce different JSON and trip a false
 * diff on every keystroke. JSON.stringify preserves insertion order in
 * modern engines, so canonicalization is the only way to be safe.
 */
function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) sorted[key] = canonicalize(obj[key]);
    return sorted;
  }
  return value;
}

function serializeField(f: BuilderField): string {
  return JSON.stringify(
    canonicalize({
      id: f.id,
      type: f.type,
      label: f.label,
      description: f.description,
      placeholder: f.placeholder,
      required: f.required,
      position: f.position,
      pageIndex: f.pageIndex,
      config: f.config,
      conditionalLogic: f.conditionalLogic,
    }),
  );
}

function SaveStatus({ saving, error }: { saving: boolean; error: boolean }) {
  if (error)
    return (
      <span className="text-destructive flex items-center gap-1 text-xs">
        <CloudOff className="size-3.5" /> Couldn&apos;t save
      </span>
    );
  if (saving)
    return (
      <span className="text-muted-foreground flex items-center gap-1 text-xs">
        <Loader2 className="size-3.5 animate-spin" /> Saving…
      </span>
    );
  return (
    <span className="text-muted-foreground flex items-center gap-1 text-xs">
      <Check className="size-3.5" /> Saved
    </span>
  );
}

/**
 * Min viewport at which the three-pane builder is usable. Below this we ask
 * the creator to switch to desktop rather than try to render a UI that
 * works poorly on a phone. Builders for typeform-style tools are a
 * desktop-first workflow; v1 mobile is "preview your form" only.
 */
const BUILDER_MIN_WIDTH = 1024;

export function BuilderClient({ formId }: { formId: string }) {
  const { data: form, isPending, isError } = trpc.forms.getById.useQuery({ formId });
  const utils = trpc.useUtils();
  const isMobile = useIsMobile();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState<string | null>(null);
  const [theme, setTheme] = useState("default");
  const [settings, setSettings] = useState<FormSettings>({});
  const { fields, commit, update, undo, redo, reset, canUndo, canRedo } = useFieldHistory([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const initialized = useRef(false);
  // Snapshot of what the server last accepted, keyed by field id, so the
  // autosave can send a minimal diff instead of the whole array.
  const lastSavedFields = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (form && !initialized.current) {
      initialized.current = true;
      setTitle(form.title);
      setDescription(form.description);
      setTheme(form.theme);
      setSettings(form.settings);
      reset(form.fields.map(toBuilderField));
      setSelectedId(form.fields[0]?.id ?? null);
      // Snapshot what's on the server so subsequent saves can compute a diff
      // (only changed fields + deletions) rather than POST the entire array.
      // Keyed by field id; value is a stable serialization. We avoid storing
      // a deep clone because the diff only needs equality.
      lastSavedFields.current = new Map(
        form.fields.map((f) => [f.id, serializeField(toBuilderField(f))]),
      );
    }
  }, [form, reset]);

  const updateMut = trpc.forms.update.useMutation();
  const updateFieldsMut = trpc.forms.updateFields.useMutation();

  const metaState = useAutosave(JSON.stringify({ title, description, theme, settings }), async () => {
    await updateMut.mutateAsync({ formId, title, description, theme, settings });
  });
  const fieldsState = useAutosave(JSON.stringify(fields), async () => {
    // Diff against the last known-saved snapshot. Anything new / changed
    // goes in `upserts`; anything missing goes in `deletes`. A 50-field
    // form where the user typed one character now POSTs ~500 bytes
    // instead of ~50KB. After the server acknowledges, refresh the
    // snapshot so the next save diffs against current state.
    const positioned = fields.map((f, i) => ({ ...f, position: i }));
    const prev = lastSavedFields.current;
    const upserts = positioned.filter((f) => {
      const previous = prev.get(f.id);
      return !previous || previous !== serializeField(f);
    });
    const currentIds = new Set(positioned.map((f) => f.id));
    const deletes: string[] = [];
    for (const id of prev.keys()) {
      if (!currentIds.has(id)) deletes.push(id);
    }
    if (upserts.length === 0 && deletes.length === 0) return;
    await updateFieldsMut.mutateAsync({ formId, upserts, deletes });
    lastSavedFields.current = new Map(positioned.map((f) => [f.id, serializeField(f)]));
  });

  const saving = metaState === "saving" || fieldsState === "saving";
  const saveError = metaState === "error" || fieldsState === "error";

  // Guard against tab-close while the autosave is in flight or has failed.
  // Without this a fast typist could lose the trailing edit by hitting ⌘W
  // mid-debounce. We don't intercept normal navigation — only the
  // `beforeunload` browser dialog.
  useEffect(() => {
    if (!saving && !saveError) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Chromium ignores the string but requires `returnValue` to be set.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saving, saveError]);

  const addField = (type: FieldType) => {
    const field = newField(type, fields.length);
    commit((prev) => [...prev, field]);
    setSelectedId(field.id);
  };
  const moveField = (index: number, dir: -1 | 1) => {
    commit((prev) => {
      const j = index + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      const a = next[index]!;
      const b = next[j]!;
      next[index] = b;
      next[j] = a;
      return next.map((f, i) => ({ ...f, position: i }));
    });
  };
  const updateField = (updated: BuilderField) =>
    update((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
  const renameField = (id: string, label: string) =>
    update((prev) => prev.map((f) => (f.id === id ? { ...f, label } : f)));
  const deleteField = (id: string) => {
    const idx = fields.findIndex((f) => f.id === id);
    const remaining = fields.filter((f) => f.id !== id);
    commit(() => remaining.map((f, i) => ({ ...f, position: i })));
    setSelectedId((cur) => (cur === id ? (remaining[Math.min(idx, remaining.length - 1)]?.id ?? null) : cur));
  };
  const duplicateField = (id: string) => {
    const orig = fields.find((f) => f.id === id);
    if (!orig) return;
    const copyId = crypto.randomUUID();
    commit((prev) => {
      const idx = prev.findIndex((f) => f.id === id);
      if (idx < 0) return prev;
      const copy: BuilderField = {
        ...orig,
        id: copyId,
        config: structuredClone(orig.config),
        conditionalLogic: orig.conditionalLogic ? structuredClone(orig.conditionalLogic) : null,
      };
      return [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)].map((f, i) => ({
        ...f,
        position: i,
      }));
    });
    setSelectedId(copyId);
  };

  // Keyboard shortcuts: undo/redo, duplicate, delete.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const editable =
        !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        if (editable) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (selectedId) duplicateField(selectedId);
      } else if ((e.key === "Backspace" || e.key === "Delete") && !editable && selectedId) {
        e.preventDefault();
        deleteField(selectedId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, undo, redo, fields]);

  const applyVisibility = async (visibility: "PUBLIC" | "UNLISTED" | "UNPUBLISHED") => {
    try {
      await updateMut.mutateAsync({ formId, visibility });
      await utils.forms.getById.invalidate({ formId });
      toast.success(visibility === "UNPUBLISHED" ? "Moved back to draft" : "Your form is live");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update visibility");
    }
  };
  const applySlug = async (slug: string) => {
    try {
      await updateMut.mutateAsync({ formId, slug });
      await utils.forms.getById.invalidate({ formId });
      toast.success("Link updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update URL");
    }
  };
  const setPassword = async (password: string | null) => {
    try {
      await updateMut.mutateAsync({ formId, password });
      await utils.forms.getById.invalidate({ formId });
      toast.success(password ? "Password protection on" : "Password removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password");
    }
  };

  if (isError) {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center gap-3">
        <p className="text-muted-foreground">This form couldn&apos;t be loaded.</p>
        <Button asChild variant="outline">
          <Link href="/forms">Back to forms</Link>
        </Button>
      </div>
    );
  }

  if (isPending || !form) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  // Mobile fallback. The three-pane builder isn't usable below the desktop
  // breakpoint; rather than cram it into a phone we tell the creator to
  // come back on a larger screen. The link to /forms is the escape hatch
  // back to the dashboard.
  if (isMobile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <Crane className="text-brand size-10" />
        <div className="space-y-2">
          <h1 className="text-xl font-semibold tracking-tight">Open this builder on desktop</h1>
          <p className="text-muted-foreground max-w-sm text-sm">
            The Formcraft builder is designed for larger screens — give it a window at least{" "}
            {BUILDER_MIN_WIDTH}px wide. Filling out your form already works great on mobile.
          </p>
        </div>
        <Button asChild variant="outline" className="mt-2">
          <Link href="/forms">Back to your forms</Link>
        </Button>
      </div>
    );
  }

  const selected = fields.find((f) => f.id === selectedId) ?? null;

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <header className="border-rule flex flex-wrap items-center gap-2 border-b px-3 py-2.5 md:px-4">
        <Button asChild variant="ghost" size="icon" className="shrink-0">
          <Link href="/forms">
            <ArrowLeft className="size-4" />
          </Link>
        </Button>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          // 200 mirrors the server-side cap on `formsTable.title` — without
          // it the autosave would silently error after the user pasted a
          // long title, leaving them confused about what failed.
          maxLength={200}
          className="h-9 max-w-xs flex-1 border-transparent text-base font-medium shadow-none focus-visible:border-input"
          placeholder="Untitled form"
        />
        <div className="bg-muted/50 flex items-center rounded-lg">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={!canUndo}
            onClick={undo}
            title="Undo (⌘Z)"
            aria-label="Undo"
          >
            <Undo2 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={!canRedo}
            onClick={redo}
            title="Redo (⌘⇧Z)"
            aria-label="Redo"
          >
            <Redo2 className="size-4" />
          </Button>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <SaveStatus saving={saving} error={saveError} />
          <Select value={form.visibility} onValueChange={(v) => applyVisibility(v as never)}>
            <SelectTrigger size="sm" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UNPUBLISHED">Draft</SelectItem>
              <SelectItem value="UNLISTED">Unlisted</SelectItem>
              <SelectItem value="PUBLIC">Public</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(true)} title="Settings">
            <Settings2 className="size-4" />
          </Button>
          <Button asChild variant="ghost" size="icon">
            <a href={`/f/${form.slug}`} target="_blank" rel="noreferrer" title="Preview">
              <Eye className="size-4" />
            </a>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1">
            <Link href={`/forms/${formId}/share`}>
              <Share2 className="size-4" /> Share
            </Link>
          </Button>
        </div>
      </header>

      {/* Body */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_380px]">
        <div className="border-rule overflow-y-auto border-r p-4 md:p-8">
          <div className="mx-auto max-w-2xl space-y-4">
            {fields.length === 0 ? (
              <div className="border-rule flex flex-col items-center gap-4 rounded-lg border border-dashed p-16 text-center">
                <Crane className="text-brand/80 motif-float size-12" />
                <div className="space-y-1.5">
                  <p className="font-display text-2xl">A blank canvas</p>
                  <p className="text-muted-foreground text-sm">
                    Add your first question. Search a field type, or just start typing.
                  </p>
                </div>
                <FieldQuickAdd onAdd={addField} align="center" />
              </div>
            ) : (
              <>
                <FieldList
                  fields={fields}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onReorder={(ordered) => commit(ordered.map((f, i) => ({ ...f, position: i })))}
                  onMove={moveField}
                  onRename={renameField}
                  onDuplicate={duplicateField}
                />
                <FieldQuickAdd
                  onAdd={addField}
                  trigger={
                    <Button
                      variant="outline"
                      className="text-muted-foreground hover:text-foreground w-full gap-2 border-dashed"
                    >
                      <Plus className="size-4" /> Add field
                    </Button>
                  }
                />
              </>
            )}
          </div>
        </div>

        <aside className="bg-muted/20 overflow-y-auto p-4 md:p-6">
          {selected ? (
            <FieldEditor
              key={selected.id}
              field={selected}
              otherFields={fields.filter((f) => f.id !== selected.id)}
              multiPage={!!settings.multiPage}
              onChange={updateField}
              onDelete={() => deleteField(selected.id)}
            />
          ) : (
            <div className="text-muted-foreground flex h-full items-center justify-center text-center text-sm">
              Select a field to edit its settings.
            </div>
          )}
        </aside>
      </div>

      <SettingsSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        theme={theme}
        onThemeChange={setTheme}
        settings={settings}
        onSettingsChange={setSettings}
        slug={form.slug}
        onApplySlug={applySlug}
        hasPassword={form.hasPassword}
        onSetPassword={setPassword}
      />
    </div>
  );
}

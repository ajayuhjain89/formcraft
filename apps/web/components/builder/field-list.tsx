"use client";

import { Reorder, useDragControls } from "framer-motion";
import { GripVertical, ChevronUp, ChevronDown, Copy, Asterisk } from "lucide-react";
import { FIELD_TYPE_META } from "@repo/forms";
import type { BuilderField } from "~/lib/field-defaults";
import { FIELD_ICONS } from "~/lib/field-icons";
import { cn } from "~/lib/utils";
import { Button } from "~/components/ui/button";

function FieldRow({
  field,
  index,
  total,
  selected,
  onSelect,
  onMove,
  onRename,
  onDuplicate,
}: {
  field: BuilderField;
  index: number;
  total: number;
  selected: boolean;
  onSelect: () => void;
  onMove: (direction: -1 | 1) => void;
  onRename: (label: string) => void;
  onDuplicate: () => void;
}) {
  const controls = useDragControls();
  const meta = FIELD_TYPE_META[field.type];
  const Icon = FIELD_ICONS[field.type];

  return (
    <Reorder.Item
      value={field}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ scale: 1.02, boxShadow: "var(--shadow-lift)" }}
      transition={{ duration: 0.18 }}
      onClick={onSelect}
      className={cn(
        "group bg-card flex items-center gap-1 rounded-md border pr-1 transition-colors",
        selected
          ? "border-brand/60 bg-brand/[0.04]"
          : "border-rule hover:border-foreground/20 hover:bg-accent/40",
      )}
    >
      <button
        type="button"
        onPointerDown={(e) => controls.start(e)}
        onClick={(e) => e.stopPropagation()}
        className="text-muted-foreground/50 hover:text-foreground flex h-full cursor-grab touch-none items-center self-stretch rounded-l-md px-1.5 active:cursor-grabbing"
        aria-label="Drag to reorder"
        tabIndex={-1}
      >
        <GripVertical className="size-4" />
      </button>

      <span
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-md transition-colors",
          selected ? "bg-brand/10 text-brand" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-4" />
      </span>

      <div className="min-w-0 flex-1 py-2.5 pl-2">
        <input
          value={field.label}
          onChange={(e) => onRename(e.target.value)}
          onFocus={onSelect}
          onClick={(e) => e.stopPropagation()}
          placeholder="Untitled question"
          aria-label="Question label"
          className="w-full truncate bg-transparent text-sm font-medium outline-none placeholder:font-normal"
        />
        <p className="text-muted-foreground flex items-center gap-1 text-xs">
          {meta.label}
          {field.required && (
            <>
              <span aria-hidden>·</span>
              <Asterisk className="size-2.5" /> required
            </>
          )}
        </p>
      </div>

      <div className="flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 aria-[current=true]:opacity-100" aria-current={selected}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          aria-label="Duplicate field"
          title="Duplicate (⌘D)"
        >
          <Copy className="size-3.5" />
        </Button>
        <div className="flex flex-col">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-5"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              onMove(-1);
            }}
            aria-label="Move up"
          >
            <ChevronUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-5"
            disabled={index === total - 1}
            onClick={(e) => {
              e.stopPropagation();
              onMove(1);
            }}
            aria-label="Move down"
          >
            <ChevronDown className="size-3.5" />
          </Button>
        </div>
      </div>
    </Reorder.Item>
  );
}

export function FieldList({
  fields,
  selectedId,
  onSelect,
  onReorder,
  onMove,
  onRename,
  onDuplicate,
}: {
  fields: BuilderField[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (fields: BuilderField[]) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRename: (id: string, label: string) => void;
  onDuplicate: (id: string) => void;
}) {
  return (
    <Reorder.Group axis="y" values={fields} onReorder={onReorder} className="space-y-2.5">
      {fields.map((field, i) => (
        <FieldRow
          key={field.id}
          field={field}
          index={i}
          total={fields.length}
          selected={field.id === selectedId}
          onSelect={() => onSelect(field.id)}
          onMove={(dir) => onMove(i, dir)}
          onRename={(label) => onRename(field.id, label)}
          onDuplicate={() => onDuplicate(field.id)}
        />
      ))}
    </Reorder.Group>
  );
}

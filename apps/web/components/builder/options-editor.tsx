"use client";

import { Plus, X } from "lucide-react";
import type { FieldOption } from "@repo/forms";
import { makeOption } from "~/lib/field-defaults";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

export function OptionsEditor({
  options,
  onChange,
}: {
  options: FieldOption[];
  onChange: (options: FieldOption[]) => void;
}) {
  const setLabel = (id: string, label: string) =>
    onChange(options.map((o) => (o.id === id ? { ...o, label } : o)));
  const remove = (id: string) => onChange(options.filter((o) => o.id !== id));
  const add = () => onChange([...options, makeOption(`Option ${options.length + 1}`)]);

  return (
    <div className="space-y-2">
      <Label>Options</Label>
      <div className="space-y-2">
        {options.map((opt, i) => (
          <div key={opt.id} className="flex items-center gap-2">
            <span className="text-muted-foreground w-5 text-center text-xs tabular-nums">
              {i + 1}
            </span>
            <Input
              value={opt.label}
              onChange={(e) => setLabel(opt.id, e.target.value)}
              placeholder={`Option ${i + 1}`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0"
              onClick={() => remove(opt.id)}
              disabled={options.length <= 1}
            >
              <X className="size-4" />
            </Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={add} className="gap-1">
        <Plus className="size-4" /> Add option
      </Button>
    </div>
  );
}

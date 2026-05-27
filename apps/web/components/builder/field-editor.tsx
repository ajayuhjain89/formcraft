"use client";

import { Trash2 } from "lucide-react";
import { FIELD_TYPE_META, type FieldConfig } from "@repo/forms";
import type { BuilderField } from "~/lib/field-defaults";
import { FIELD_ICONS } from "~/lib/field-icons";
import { OptionsEditor } from "~/components/builder/options-editor";
import { LogicEditor } from "~/components/builder/logic-editor";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { Separator } from "~/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

const numOrUndef = (s: string) => (s === "" ? undefined : Number(s));
const hasPlaceholder = new Set(["SHORT_TEXT", "LONG_TEXT", "EMAIL", "NUMBER"]);

export function FieldEditor({
  field,
  otherFields,
  multiPage,
  onChange,
  onDelete,
}: {
  field: BuilderField;
  otherFields: BuilderField[];
  multiPage: boolean;
  onChange: (field: BuilderField) => void;
  onDelete: () => void;
}) {
  const meta = FIELD_TYPE_META[field.type];
  const Icon = FIELD_ICONS[field.type];
  const setConfig = (patch: Partial<FieldConfig>) =>
    onChange({ ...field, config: { ...field.config, ...patch } });

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Icon className="text-muted-foreground size-4" />
        <span className="text-sm font-medium">{meta.label}</span>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="f-label">Question</Label>
        <Input
          id="f-label"
          value={field.label}
          onChange={(e) => onChange({ ...field, label: e.target.value })}
          placeholder="Your question"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="f-desc">Description</Label>
        <Textarea
          id="f-desc"
          value={field.description ?? ""}
          onChange={(e) => onChange({ ...field, description: e.target.value || null })}
          placeholder="Optional helper text"
          rows={2}
        />
      </div>

      {hasPlaceholder.has(field.type) && (
        <div className="space-y-1.5">
          <Label htmlFor="f-ph">Placeholder</Label>
          <Input
            id="f-ph"
            value={field.placeholder ?? ""}
            onChange={(e) => onChange({ ...field, placeholder: e.target.value || null })}
          />
        </div>
      )}

      {/* Type-specific config */}
      {(field.type === "SINGLE_SELECT" ||
        field.type === "MULTI_SELECT" ||
        field.type === "DROPDOWN") && (
        <OptionsEditor
          options={field.config.options ?? []}
          onChange={(options) => setConfig({ options })}
        />
      )}

      {field.type === "MULTI_SELECT" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Min selections</Label>
            <Input
              type="number"
              min={0}
              value={field.config.minSelections ?? ""}
              onChange={(e) => setConfig({ minSelections: numOrUndef(e.target.value) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Max selections</Label>
            <Input
              type="number"
              min={1}
              value={field.config.maxSelections ?? ""}
              onChange={(e) => setConfig({ maxSelections: numOrUndef(e.target.value) })}
            />
          </div>
        </div>
      )}

      {(field.type === "SHORT_TEXT" || field.type === "LONG_TEXT") && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Min length</Label>
            <Input
              type="number"
              min={0}
              value={field.config.minLength ?? ""}
              onChange={(e) => setConfig({ minLength: numOrUndef(e.target.value) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Max length</Label>
            <Input
              type="number"
              min={1}
              value={field.config.maxLength ?? ""}
              onChange={(e) => setConfig({ maxLength: numOrUndef(e.target.value) })}
            />
          </div>
        </div>
      )}

      {field.type === "NUMBER" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Minimum</Label>
              <Input
                type="number"
                value={field.config.min ?? ""}
                onChange={(e) => setConfig({ min: numOrUndef(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Maximum</Label>
              <Input
                type="number"
                value={field.config.max ?? ""}
                onChange={(e) => setConfig({ max: numOrUndef(e.target.value) })}
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label>Whole numbers only</Label>
            <Switch
              checked={!!field.config.integer}
              onCheckedChange={(v) => setConfig({ integer: v })}
            />
          </div>
        </div>
      )}

      {field.type === "RATING" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Max rating</Label>
            <Input
              type="number"
              min={2}
              max={10}
              value={field.config.maxRating ?? 5}
              onChange={(e) => setConfig({ maxRating: numOrUndef(e.target.value) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Icon</Label>
            <Select
              value={field.config.ratingIcon ?? "star"}
              onValueChange={(v) => setConfig({ ratingIcon: v as "star" | "heart" | "thumb" })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="star">Stars</SelectItem>
                <SelectItem value="heart">Hearts</SelectItem>
                <SelectItem value="thumb">Thumbs</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {field.type === "DATE" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Earliest date</Label>
            <Input
              type="date"
              value={field.config.dateMin ?? ""}
              onChange={(e) => setConfig({ dateMin: e.target.value || undefined })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Latest date</Label>
            <Input
              type="date"
              value={field.config.dateMax ?? ""}
              onChange={(e) => setConfig({ dateMax: e.target.value || undefined })}
            />
          </div>
        </div>
      )}

      <Separator />

      <div className="flex items-center justify-between">
        <Label>Required</Label>
        <Switch
          checked={field.required}
          onCheckedChange={(v) => onChange({ ...field, required: v })}
        />
      </div>

      {multiPage && (
        <div className="space-y-1.5">
          <Label>Page</Label>
          <Input
            type="number"
            min={1}
            value={(field.pageIndex ?? 0) + 1}
            onChange={(e) =>
              onChange({ ...field, pageIndex: Math.max(0, (numOrUndef(e.target.value) ?? 1) - 1) })
            }
          />
        </div>
      )}

      <Separator />

      <LogicEditor
        value={field.conditionalLogic}
        otherFields={otherFields}
        onChange={(conditionalLogic) => onChange({ ...field, conditionalLogic })}
      />

      <Separator />

      <Button variant="ghost" className="text-destructive w-full gap-2" onClick={onDelete}>
        <Trash2 className="size-4" /> Delete field
      </Button>
    </div>
  );
}

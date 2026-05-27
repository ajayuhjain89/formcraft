"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  CHOICE_FIELD_TYPES,
  type ConditionalLogic,
  type ConditionOperator,
} from "@repo/forms";
import type { BuilderField } from "~/lib/field-defaults";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

const OPERATORS: { value: ConditionOperator; label: string; needsValue: boolean }[] = [
  { value: "EQUALS", label: "is equal to", needsValue: true },
  { value: "NOT_EQUALS", label: "is not equal to", needsValue: true },
  { value: "CONTAINS", label: "contains", needsValue: true },
  { value: "GREATER_THAN", label: "is greater than", needsValue: true },
  { value: "LESS_THAN", label: "is less than", needsValue: true },
  { value: "IS_EMPTY", label: "is empty", needsValue: false },
  { value: "IS_NOT_EMPTY", label: "is not empty", needsValue: false },
];

export function LogicEditor({
  value,
  otherFields,
  onChange,
}: {
  value: ConditionalLogic | null;
  otherFields: BuilderField[];
  onChange: (value: ConditionalLogic | null) => void;
}) {
  if (otherFields.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Add other fields before this one to enable conditional logic.
      </p>
    );
  }

  const enabled = !!value;
  const logic: ConditionalLogic = value ?? {
    action: "SHOW",
    match: "ALL",
    rules: [{ fieldId: otherFields[0]!.id, operator: "EQUALS", value: "" }],
  };

  const set = (next: ConditionalLogic) => onChange(next);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="cursor-pointer">Conditional logic</Label>
        <Switch checked={enabled} onCheckedChange={(on) => onChange(on ? logic : null)} />
      </div>

      {enabled && (
        <div className="bg-muted/40 space-y-3 rounded-lg border p-3">
          <div className="flex items-center gap-2 text-sm">
            <Select
              value={logic.action}
              onValueChange={(v) => set({ ...logic, action: v as "SHOW" | "HIDE" })}
            >
              <SelectTrigger className="h-8 w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SHOW">Show</SelectItem>
                <SelectItem value="HIDE">Hide</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-muted-foreground">this field when</span>
            <Select
              value={logic.match}
              onValueChange={(v) => set({ ...logic, match: v as "ALL" | "ANY" })}
            >
              <SelectTrigger className="h-8 w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">all</SelectItem>
                <SelectItem value="ANY">any</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-muted-foreground">match:</span>
          </div>

          {logic.rules.map((rule, idx) => {
            const refField = otherFields.find((f) => f.id === rule.fieldId);
            const operatorMeta = OPERATORS.find((o) => o.value === rule.operator);
            const isChoice = refField && CHOICE_FIELD_TYPES.has(refField.type);
            const updateRule = (patch: Partial<typeof rule>) =>
              set({
                ...logic,
                rules: logic.rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)),
              });
            return (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <Select value={rule.fieldId} onValueChange={(v) => updateRule({ fieldId: v })}>
                  <SelectTrigger className="h-8 min-w-32 flex-1">
                    <SelectValue placeholder="Field" />
                  </SelectTrigger>
                  <SelectContent>
                    {otherFields.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={rule.operator}
                  onValueChange={(v) => updateRule({ operator: v as ConditionOperator })}
                >
                  <SelectTrigger className="h-8 min-w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OPERATORS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {operatorMeta?.needsValue &&
                  (isChoice ? (
                    <Select
                      value={String(rule.value ?? "")}
                      onValueChange={(v) => updateRule({ value: v })}
                    >
                      <SelectTrigger className="h-8 min-w-28 flex-1">
                        <SelectValue placeholder="Value" />
                      </SelectTrigger>
                      <SelectContent>
                        {(refField?.config.options ?? []).map((o) => (
                          <SelectItem key={o.id} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      className="h-8 min-w-28 flex-1"
                      value={String(rule.value ?? "")}
                      onChange={(e) => updateRule({ value: e.target.value })}
                      placeholder="Value"
                    />
                  ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  disabled={logic.rules.length <= 1}
                  onClick={() =>
                    set({ ...logic, rules: logic.rules.filter((_, i) => i !== idx) })
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={() =>
              set({
                ...logic,
                rules: [
                  ...logic.rules,
                  { fieldId: otherFields[0]!.id, operator: "EQUALS", value: "" },
                ],
              })
            }
          >
            <Plus className="size-4" /> Add rule
          </Button>
        </div>
      )}
    </div>
  );
}

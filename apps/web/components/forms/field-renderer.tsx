"use client";

import { Star, Heart, ThumbsUp, Check } from "lucide-react";
import type { FormTheme } from "@repo/forms";
import type { RouterOutputs } from "@repo/trpc/client";
import { cn } from "~/lib/utils";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

type PublicField = RouterOutputs["public"]["getForm"]["fields"][number];

const RATING_ICONS = { star: Star, heart: Heart, thumb: ThumbsUp } as const;

const inputClass = "h-12 rounded-lg text-base";
const optionClass =
  "flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-base transition-all duration-150 active:scale-[0.99]";

export function FieldRenderer({
  field,
  value,
  onChange,
  theme,
}: {
  field: PublicField;
  value: unknown;
  onChange: (value: unknown) => void;
  theme: FormTheme;
}) {
  const primary = theme.colors.primary;
  const border = theme.colors.border;

  switch (field.type) {
    case "SHORT_TEXT":
      return (
        <Input
          className={inputClass}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder ?? ""}
          autoFocus
          style={{ borderColor: border }}
        />
      );
    case "EMAIL":
      return (
        <Input
          type="email"
          className={inputClass}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder ?? "name@example.com"}
          autoFocus
          style={{ borderColor: border }}
        />
      );
    case "LONG_TEXT":
      return (
        <Textarea
          className="rounded-lg text-base"
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder ?? ""}
          rows={4}
          autoFocus
          style={{ borderColor: border }}
        />
      );
    case "NUMBER":
      return (
        <Input
          type="number"
          className={inputClass}
          value={(value as number | string) ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          placeholder={field.placeholder ?? ""}
          min={field.config.min}
          max={field.config.max}
          step={field.config.integer ? 1 : "any"}
          autoFocus
          style={{ borderColor: border }}
        />
      );
    case "DATE":
      return (
        <Input
          type="date"
          className={inputClass}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
          min={field.config.dateMin}
          max={field.config.dateMax}
          style={{ borderColor: border }}
        />
      );
    case "DROPDOWN":
      return (
        <Select value={(value as string) ?? ""} onValueChange={onChange}>
          <SelectTrigger className="h-12 rounded-lg text-base" style={{ borderColor: border }}>
            <SelectValue placeholder="Select an option" />
          </SelectTrigger>
          <SelectContent>
            {(field.config.options ?? []).map((o) => (
              <SelectItem key={o.id} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "SINGLE_SELECT": {
      const selected = value as string | undefined;
      return (
        <div className="space-y-2.5">
          {(field.config.options ?? []).map((o) => {
            const active = selected === o.value;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => onChange(o.value)}
                className={cn(optionClass)}
                style={{
                  borderColor: active ? primary : border,
                  background: active ? `${primary}14` : "transparent",
                  boxShadow: active ? `0 0 0 1px ${primary}` : "none",
                }}
              >
                <span
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors"
                  style={{ borderColor: active ? primary : border }}
                >
                  {active && (
                    <span className="size-2.5 rounded-full" style={{ background: primary }} />
                  )}
                </span>
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
    case "MULTI_SELECT": {
      const selected = (value as string[]) ?? [];
      const toggle = (v: string) =>
        onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
      return (
        <div className="space-y-2.5">
          {(field.config.options ?? []).map((o) => {
            const active = selected.includes(o.value);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => toggle(o.value)}
                className={cn(optionClass)}
                style={{
                  borderColor: active ? primary : border,
                  background: active ? `${primary}14` : "transparent",
                  boxShadow: active ? `0 0 0 1px ${primary}` : "none",
                }}
              >
                <span
                  className="flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors"
                  style={{
                    borderColor: active ? primary : border,
                    background: active ? primary : "transparent",
                  }}
                >
                  {active && <Check className="size-3.5 text-white" strokeWidth={3} />}
                </span>
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
    case "CHECKBOX": {
      const checked = value === true;
      return (
        <button
          type="button"
          onClick={() => onChange(!checked)}
          className={cn(optionClass)}
          style={{
            borderColor: checked ? primary : border,
            background: checked ? `${primary}14` : "transparent",
            boxShadow: checked ? `0 0 0 1px ${primary}` : "none",
          }}
        >
          <span
            className="flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors"
            style={{
              borderColor: checked ? primary : border,
              background: checked ? primary : "transparent",
            }}
          >
            {checked && <Check className="size-3.5 text-white" strokeWidth={3} />}
          </span>
          {field.placeholder ?? "Yes, I agree"}
        </button>
      );
    }
    case "RATING": {
      const max = field.config.maxRating ?? 5;
      const Icon = RATING_ICONS[field.config.ratingIcon ?? "star"];
      const current = typeof value === "number" ? value : 0;
      return (
        <div className="flex gap-2">
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
            const filled = n <= current;
            return (
              <button
                key={n}
                type="button"
                onClick={() => onChange(n)}
                className="transition-transform duration-150 hover:scale-110 active:scale-95"
                aria-label={`Rate ${n} of ${max}`}
                aria-pressed={filled}
              >
                <Icon
                  className="size-9"
                  style={{ color: primary, fill: filled ? primary : "transparent" }}
                />
              </button>
            );
          })}
        </div>
      );
    }
    default:
      return null;
  }
}

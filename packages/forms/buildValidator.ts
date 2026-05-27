import { z } from "zod";
import type { FieldConfig } from "./config";
import type { FieldDefinition } from "./field";
import { isFieldVisible } from "./conditional";

function optionValues(config: FieldConfig): string[] {
  return (config.options ?? []).map((o) => o.value);
}

/** Build the Zod schema for a single field's answer value (before required/optional wrapping). */
function baseSchemaFor(field: FieldDefinition): z.ZodTypeAny {
  const c: FieldConfig = field.config ?? {};
  switch (field.type) {
    case "SHORT_TEXT":
    case "LONG_TEXT": {
      let s = z.string();
      if (c.minLength != null) s = s.min(c.minLength, `Must be at least ${c.minLength} characters`);
      if (c.maxLength != null) s = s.max(c.maxLength, `Must be at most ${c.maxLength} characters`);
      if (c.regex) {
        try {
          return s.regex(new RegExp(c.regex), "Invalid format");
        } catch {
          // ignore malformed creator-supplied pattern
        }
      }
      return s;
    }
    case "EMAIL":
      return z.email("Enter a valid email address");
    case "NUMBER": {
      let n = z.coerce.number();
      if (c.integer) n = n.int("Must be a whole number");
      if (c.min != null) n = n.min(c.min, `Must be ≥ ${c.min}`);
      if (c.max != null) n = n.max(c.max, `Must be ≤ ${c.max}`);
      return n;
    }
    case "RATING": {
      const maxRating = c.maxRating ?? 5;
      return z.coerce.number().int().min(1, "Select a rating").max(maxRating);
    }
    case "DATE":
      return z
        .string()
        .refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date")
        .refine((v) => {
          const t = Date.parse(v);
          if (c.dateMin && t < Date.parse(c.dateMin)) return false;
          if (c.dateMax && t > Date.parse(c.dateMax)) return false;
          return true;
        }, "Date is outside the allowed range");
    case "SINGLE_SELECT":
    case "DROPDOWN": {
      const values = optionValues(c);
      if (values.length === 0) return z.string();
      return z.string().refine((v) => values.includes(v), "Select a valid option");
    }
    case "MULTI_SELECT": {
      const values = optionValues(c);
      let arr = z.array(
        z.string().refine((v) => values.length === 0 || values.includes(v), "Invalid option"),
      );
      if (c.minSelections != null)
        arr = arr.min(c.minSelections, `Select at least ${c.minSelections}`);
      if (c.maxSelections != null)
        arr = arr.max(c.maxSelections, `Select at most ${c.maxSelections}`);
      return arr;
    }
    case "CHECKBOX":
      return z.coerce.boolean();
    default:
      return z.any();
  }
}

/** Wrap a field's base schema with required/optional semantics. */
export function buildFieldZod(field: FieldDefinition): z.ZodTypeAny {
  const base = baseSchemaFor(field);

  if (field.required) {
    switch (field.type) {
      case "CHECKBOX":
        return z.literal(true, { message: "This must be checked" });
      case "NUMBER":
      case "RATING":
        // a blank string must not coerce to 0 — force "no answer" so required fails
        return z.preprocess((v) => (v === "" || v === null ? undefined : v), base);
      case "MULTI_SELECT":
        return base instanceof z.ZodArray
          ? base.min(Math.max(1, field.config?.minSelections ?? 1), "Select at least one option")
          : base;
      case "SHORT_TEXT":
      case "LONG_TEXT":
        return base instanceof z.ZodString ? base.min(1, "This field is required") : base;
      default:
        // EMAIL / DATE / SINGLE_SELECT / DROPDOWN: an empty value already fails the base schema
        return base;
    }
  }

  // Optional: empty string / null / empty array means "no answer".
  if (field.type === "CHECKBOX") return base.optional();
  return z.preprocess(
    (v) => (v === "" || v === null || (Array.isArray(v) && v.length === 0) ? undefined : v),
    base.optional(),
  );
}

/**
 * Build a Zod object validating an entire submission. Fields hidden by
 * conditional logic (evaluated against `answers`) are not enforced. This is the
 * single validator used by the server (enforcement) AND the client (RHF).
 */
export function buildFormZod(
  fields: FieldDefinition[],
  answers: Record<string, unknown> = {},
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    if (!isFieldVisible(field.conditionalLogic, answers)) {
      shape[field.id] = z.any().optional();
      continue;
    }
    shape[field.id] = buildFieldZod(field);
  }
  return z.object(shape);
}

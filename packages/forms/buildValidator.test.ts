import { describe, expect, it } from "vitest";
import { buildFormZod } from "./buildValidator";
import type { FieldDefinition } from "./field";

/**
 * Tests for the single Zod source-of-truth used by the server (enforcement)
 * and the client (RHF). Exercises one type per branch in `baseSchemaFor` +
 * the required/optional wrappers + the conditional-visibility skip.
 *
 * Goal: lock in current behaviour so accidental regressions in submission
 * validation can't reach production. New field types added to FIELD_TYPES
 * should add a case here.
 */

const f = (over: Partial<FieldDefinition>): FieldDefinition => ({
  id: "field-1",
  type: "SHORT_TEXT",
  label: "Label",
  required: false,
  position: 0,
  pageIndex: 0,
  config: {},
  conditionalLogic: null,
  description: null,
  placeholder: null,
  ...over,
});

describe("buildFormZod — required behaviour", () => {
  it("rejects an empty string for a required SHORT_TEXT", () => {
    const schema = buildFormZod([f({ required: true })], {});
    const result = schema.safeParse({ "field-1": "" });
    expect(result.success).toBe(false);
  });

  it("accepts a non-empty string for a required SHORT_TEXT", () => {
    const schema = buildFormZod([f({ required: true })], {});
    const result = schema.safeParse({ "field-1": "answer" });
    expect(result.success).toBe(true);
  });

  it("treats a non-required field with empty string as no-answer", () => {
    const schema = buildFormZod([f({ required: false })], {});
    const result = schema.safeParse({ "field-1": "" });
    expect(result.success).toBe(true);
  });
});

describe("buildFormZod — type-specific validation", () => {
  it("EMAIL accepts a valid email and rejects garbage", () => {
    const schema = buildFormZod([f({ type: "EMAIL", required: true })], {});
    expect(schema.safeParse({ "field-1": "x@y.test" }).success).toBe(true);
    expect(schema.safeParse({ "field-1": "not-an-email" }).success).toBe(false);
  });

  it("NUMBER coerces strings and enforces min/max", () => {
    const schema = buildFormZod(
      [f({ type: "NUMBER", required: true, config: { min: 1, max: 10 } })],
      {},
    );
    expect(schema.safeParse({ "field-1": "5" }).success).toBe(true);
    expect(schema.safeParse({ "field-1": "0" }).success).toBe(false);
    expect(schema.safeParse({ "field-1": "11" }).success).toBe(false);
  });

  it("RATING enforces the configured maximum", () => {
    const schema = buildFormZod(
      [f({ type: "RATING", required: true, config: { maxRating: 5 } })],
      {},
    );
    expect(schema.safeParse({ "field-1": 3 }).success).toBe(true);
    expect(schema.safeParse({ "field-1": 6 }).success).toBe(false);
  });

  it("SINGLE_SELECT rejects values outside the configured options", () => {
    const schema = buildFormZod(
      [
        f({
          type: "SINGLE_SELECT",
          required: true,
          config: {
            options: [
              { id: "o1", label: "Red", value: "red" },
              { id: "o2", label: "Blue", value: "blue" },
            ],
          },
        }),
      ],
      {},
    );
    expect(schema.safeParse({ "field-1": "red" }).success).toBe(true);
    expect(schema.safeParse({ "field-1": "green" }).success).toBe(false);
  });

  it("MULTI_SELECT enforces min/max selection counts", () => {
    const schema = buildFormZod(
      [
        f({
          type: "MULTI_SELECT",
          required: false,
          config: {
            options: [
              { id: "o1", label: "A", value: "a" },
              { id: "o2", label: "B", value: "b" },
              { id: "o3", label: "C", value: "c" },
            ],
            minSelections: 2,
            maxSelections: 2,
          },
        }),
      ],
      {},
    );
    expect(schema.safeParse({ "field-1": ["a", "b"] }).success).toBe(true);
    expect(schema.safeParse({ "field-1": ["a"] }).success).toBe(false);
    expect(schema.safeParse({ "field-1": ["a", "b", "c"] }).success).toBe(false);
  });

  it("CHECKBOX must be true when required, any value when optional", () => {
    const required = buildFormZod([f({ type: "CHECKBOX", required: true })], {});
    expect(required.safeParse({ "field-1": true }).success).toBe(true);
    expect(required.safeParse({ "field-1": false }).success).toBe(false);
    const optional = buildFormZod([f({ type: "CHECKBOX", required: false })], {});
    expect(optional.safeParse({}).success).toBe(true);
  });
});

describe("buildFormZod — conditional visibility", () => {
  it("skips validation for fields hidden by conditional logic", () => {
    const fields: FieldDefinition[] = [
      f({ id: "trigger", type: "SHORT_TEXT", required: true }),
      f({
        id: "dependent",
        type: "SHORT_TEXT",
        required: true,
        conditionalLogic: {
          action: "SHOW",
          match: "ALL",
          // Only show when trigger equals "show".
          rules: [{ fieldId: "trigger", operator: "EQUALS", value: "show" }],
        },
      }),
    ];
    // trigger ≠ "show" → dependent is hidden → its required:true is not enforced.
    const schema = buildFormZod(fields, { trigger: "hide" });
    expect(schema.safeParse({ trigger: "hide" }).success).toBe(true);
  });

  it("enforces validation for fields visible per conditional logic", () => {
    const fields: FieldDefinition[] = [
      f({ id: "trigger", type: "SHORT_TEXT", required: true }),
      f({
        id: "dependent",
        type: "SHORT_TEXT",
        required: true,
        conditionalLogic: {
          action: "SHOW",
          match: "ALL",
          rules: [{ fieldId: "trigger", operator: "EQUALS", value: "show" }],
        },
      }),
    ];
    const schema = buildFormZod(fields, { trigger: "show" });
    expect(schema.safeParse({ trigger: "show", dependent: "ok" }).success).toBe(true);
    expect(schema.safeParse({ trigger: "show" }).success).toBe(false);
  });
});

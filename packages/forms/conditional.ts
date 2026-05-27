import { z } from "zod";

export const conditionOperatorSchema = z.enum([
  "EQUALS",
  "NOT_EQUALS",
  "CONTAINS",
  "GREATER_THAN",
  "LESS_THAN",
  "IS_EMPTY",
  "IS_NOT_EMPTY",
]);
export type ConditionOperator = z.infer<typeof conditionOperatorSchema>;

export const conditionRuleSchema = z.object({
  fieldId: z.string().min(1),
  operator: conditionOperatorSchema,
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
});
export type ConditionRule = z.infer<typeof conditionRuleSchema>;

export const conditionalLogicSchema = z.object({
  action: z.enum(["SHOW", "HIDE"]),
  match: z.enum(["ALL", "ANY"]).default("ALL"),
  rules: z.array(conditionRuleSchema).min(1),
});
export type ConditionalLogic = z.infer<typeof conditionalLogicSchema>;

function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function evaluateRule(rule: ConditionRule, answers: Record<string, unknown>): boolean {
  const actual = answers[rule.fieldId];
  const expected = rule.value;

  switch (rule.operator) {
    case "IS_EMPTY":
      return isEmpty(actual);
    case "IS_NOT_EMPTY":
      return !isEmpty(actual);
    case "EQUALS":
      if (Array.isArray(actual)) return actual.includes(expected as never);
      return actual === expected;
    case "NOT_EQUALS":
      if (Array.isArray(actual)) return !actual.includes(expected as never);
      return actual !== expected;
    case "CONTAINS":
      if (Array.isArray(actual)) return actual.includes(expected as never);
      return String(actual ?? "")
        .toLowerCase()
        .includes(String(expected ?? "").toLowerCase());
    case "GREATER_THAN":
      return Number(actual) > Number(expected);
    case "LESS_THAN":
      return Number(actual) < Number(expected);
    default:
      return false;
  }
}

/**
 * Determines whether a field should be visible given the current answers.
 * Used identically by the renderer (to show/hide) and the validator (to skip
 * validation for hidden fields).
 */
export function isFieldVisible(
  logic: ConditionalLogic | null | undefined,
  answers: Record<string, unknown>,
): boolean {
  if (!logic) return true;
  const results = logic.rules.map((rule) => evaluateRule(rule, answers));
  const matched = logic.match === "ALL" ? results.every(Boolean) : results.some(Boolean);
  return logic.action === "SHOW" ? matched : !matched;
}

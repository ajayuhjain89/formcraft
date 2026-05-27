import { z } from "zod";
import { MAX_FIELDS_PER_FORM } from "../form/model";

/**
 * Per-answer size cap. JSONB values bigger than this are almost certainly
 * either a paste-bomb or malicious. The form-specific validator runs after
 * this gate and applies the actual per-field rules.
 */
const MAX_ANSWER_BYTES = 16 * 1024; // 16KB

export const submitResponseInputSchema = z.object({
  slug: z.string().min(1).max(80),
  // Answers keyed by fieldId. Values are validated dynamically against the
  // form's own field definitions on the server. We also enforce a coarse
  // cap on answer-map size and per-value byte length so a crafted submit
  // can't OOM the API on parsing — the proper Zod schema is built later.
  answers: z
    .record(z.string(), z.unknown())
    .refine((m) => Object.keys(m).length <= MAX_FIELDS_PER_FORM, {
      message: `Submission has too many answers (max ${MAX_FIELDS_PER_FORM}).`,
    })
    .refine(
      (m) =>
        Object.values(m).every(
          (v) => v == null || JSON.stringify(v).length <= MAX_ANSWER_BYTES,
        ),
      { message: "One or more answers are too large." },
    ),
  respondentEmail: z.email().optional(),
  password: z.string().max(200).optional(),
  // Anti-spam signals.
  honeypot: z.string().optional(),
  durationMs: z.number().int().nonnegative().optional(),
});
export type SubmitResponseInput = z.infer<typeof submitResponseInputSchema>;

export const submitResponseOutputSchema = z.object({
  id: z.string(),
  closeMessage: z.string().nullable(),
  redirectUrl: z.string().nullable(),
});

export const trackEventInputSchema = z.object({
  slug: z.string().min(1).max(80),
  type: z.enum(["VIEW", "START"]),
});
export const trackEventOutputSchema = z.object({ success: z.boolean() });

// ── Response management (creator-side) ───────────────────────────────────────
export const responseListInputSchema = z.object({
  formId: z.uuid(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(25),
});
export const responseIdInputSchema = z.object({ responseId: z.uuid() });

export const responseColumnSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.string(),
});
export const responseRowSchema = z.object({
  id: z.string(),
  submittedAt: z.string(),
  respondentEmail: z.string().nullable(),
  answers: z.record(z.string(), z.unknown()),
});
export const responseListOutputSchema = z.object({
  items: z.array(responseRowSchema),
  columns: z.array(responseColumnSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});
export const csvOutputSchema = z.object({ filename: z.string(), content: z.string() });

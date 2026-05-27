"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Loader2, ArrowRight, ArrowLeft, CornerDownLeft } from "lucide-react";
import { buildFormZod, isFieldVisible, getTheme, type FieldDefinition } from "@repo/forms";
import type { RouterOutputs } from "@repo/trpc/client";
import { trpc } from "~/trpc/client";
import { EASE_FLUID } from "~/lib/motion";
import { FieldRenderer } from "~/components/forms/field-renderer";
import { ThemeAtmosphere } from "~/components/forms/theme-atmosphere";
import { WorldScene } from "~/components/scene/world-scene";
import { Crane } from "~/components/brand/crane";
import { Button } from "~/components/ui/button";

type PublicForm = RouterOutputs["public"]["getForm"];
type PublicField = PublicForm["fields"][number];

export function FormRunner({ form }: { form: PublicForm }) {
  const theme = getTheme(form.theme);
  const display = theme.displayFont ?? theme.font;
  const reduce = useReducedMotion();
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const startedAt = useRef(Date.now());
  const startedTracked = useRef(false);
  const honeypot = useRef("");

  const submit = trpc.public.submitResponse.useMutation();
  const track = trpc.public.trackEvent.useMutation();

  // localStorage key for in-progress drafts. The full slug uniquely identifies
  // a form; we don't include the user id because public forms are anonymous.
  const draftKey = `formcraft.draft.${form.slug}`;

  useEffect(() => {
    track.mutate({ slug: form.slug, type: "VIEW" });
    // Restore an in-progress draft if the user opened this form on the same
    // device before completing it. Keep it simple — JSON in localStorage,
    // overwritten on every change, deleted on successful submit.
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem(draftKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as { answers?: Record<string, unknown> };
        if (parsed && typeof parsed === "object" && parsed.answers) {
          setAnswers(parsed.answers);
        }
      }
    } catch {
      // Corrupted entry — ignore and let the user start over.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist the draft as it changes. Debounced via a microtask coalescing
  // setItem; the cost is negligible compared to user typing cadence, and the
  // value is bounded by the form's own field-count cap.
  useEffect(() => {
    if (submitted) return;
    if (Object.keys(answers).length === 0) return;
    try {
      window.localStorage.setItem(draftKey, JSON.stringify({ answers, at: Date.now() }));
    } catch {
      // Quota or private-mode failure — fail silently rather than block input.
    }
  }, [answers, draftKey, submitted]);

  const visibleFields = useMemo(
    () => form.fields.filter((f) => isFieldVisible(f.conditionalLogic, answers)),
    [form.fields, answers],
  );

  const pages = useMemo<PublicField[][]>(() => {
    if (!form.settings.multiPage) return visibleFields.length ? [visibleFields] : [[]];
    const byPage = new Map<number, PublicField[]>();
    for (const f of visibleFields) {
      const arr = byPage.get(f.pageIndex) ?? [];
      arr.push(f);
      byPage.set(f.pageIndex, arr);
    }
    const keys = [...byPage.keys()].sort((a, b) => a - b);
    return keys.length ? keys.map((k) => byPage.get(k)!) : [[]];
  }, [visibleFields, form.settings.multiPage]);

  const currentPage = Math.min(page, pages.length - 1);
  const isLast = currentPage >= pages.length - 1;
  const pageFields = pages[currentPage] ?? [];
  const pageRef = useRef<HTMLDivElement | null>(null);

  // Focus management — when the page changes, send the keyboard caret to the
  // first focusable element on the new page. Without this, screen readers
  // and keyboard users lose place (focus stays on the now-unmounted Next
  // button). We skip page 0 because the initial mount focuses the address
  // bar / first input naturally.
  useEffect(() => {
    if (currentPage === 0) return;
    const root = pageRef.current;
    if (!root) return;
    const first = root.querySelector<HTMLElement>(
      "input:not([type=hidden]), textarea, select, button, [tabindex]:not([tabindex='-1'])",
    );
    first?.focus();
  }, [currentPage]);

  const setAnswer = (id: string, value: unknown) => {
    if (!startedTracked.current) {
      startedTracked.current = true;
      track.mutate({ slug: form.slug, type: "START" });
    }
    setAnswers((prev) => ({ ...prev, [id]: value }));
    setErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const validate = (fields: PublicField[]): boolean => {
    const result = buildFormZod(fields as FieldDefinition[], answers).safeParse(answers);
    if (result.success) {
      setErrors({});
      return true;
    }
    const clean = (msg: string) =>
      /received undefined|received nan|received null|expected (string|number|array|boolean)/i.test(
        msg,
      )
        ? "This field is required"
        : msg;
    const errs: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !errs[key]) errs[key] = clean(issue.message);
    }
    setErrors(errs);
    return false;
  };

  const onNext = () => {
    if (!validate(pageFields)) return;
    setPage((p) => Math.min(p + 1, pages.length - 1));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onSubmit = async () => {
    if (!validate(visibleFields)) return;
    const payload = {
      slug: form.slug,
      answers,
      durationMs: Date.now() - startedAt.current,
      honeypot: honeypot.current,
    };
    // Retry transient failures (network blips, 5xx) up to 3 times with
    // exponential backoff. Validation errors and rate-limit responses come
    // back as TRPCClientError with a `data.httpStatus` — anything 4xx is
    // permanent and should surface immediately without retrying.
    const MAX_ATTEMPTS = 3;
    let lastErr: unknown;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      try {
        const result = await submit.mutateAsync(payload);
        // Wipe the local draft on success — the response is recorded.
        try {
          window.localStorage.removeItem(draftKey);
        } catch {
          // ignore
        }
        if (result.redirectUrl) {
          window.location.href = result.redirectUrl;
          return;
        }
        setSubmitted(true);
        return;
      } catch (err) {
        lastErr = err;
        const status =
          (err as { data?: { httpStatus?: number } })?.data?.httpStatus ?? undefined;
        // 4xx (except 408/429) are user/permanent errors — show now.
        if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) break;
        if (attempt < MAX_ATTEMPTS - 1) {
          await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
        }
      }
    }
    setErrors({
      __form:
        lastErr instanceof Error ? lastErr.message : "Submission failed. Your answers are saved — try again.",
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "TEXTAREA") return; // allow newlines in long text
    e.preventDefault();
    if (isLast) void onSubmit();
    else onNext();
  };

  const showRail = form.settings.showProgressBar !== false && pages.length > 1;
  const progress = ((currentPage + 1) / pages.length) * 100;

  return (
    <div
      onKeyDown={onKeyDown}
      className="relative min-h-screen"
      style={
        {
          background: theme.backgroundStyle ?? theme.colors.background,
          color: theme.colors.foreground,
          fontFamily: theme.font,
          // Focus rings / inputs adopt the theme accent instead of app indigo.
          "--ring": theme.colors.primary,
          "--border": theme.colors.border,
        } as React.CSSProperties
      }
    >
      <WorldScene theme={theme} className="fixed" />
      <ThemeAtmosphere theme={theme} />
      {/* Soft "clearing" so the question column stays legible while the world
          breathes around it. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background: `radial-gradient(125% 72% at 50% 46%, ${theme.colors.background}d9 44%, ${theme.colors.background}00 100%)`,
        }}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Progress rail (sticky top, multi-page only) */}
        {showRail && (
          <div
            className="sticky top-0 z-10 h-1 w-full"
            style={{ background: `${theme.colors.primary}1f` }}
          >
            <motion.div
              className="h-full"
              style={{
                background: theme.colors.primary,
                boxShadow: `0 0 12px ${theme.colors.primary}80`,
              }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: EASE_FLUID }}
            />
          </div>
        )}

        <div className="flex flex-1 flex-col justify-center px-5 py-16">
          <div className="mx-auto w-full max-w-xl">
            {submitted ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, ease: EASE_FLUID }}
                className="flex flex-col items-center gap-6 py-16 text-center"
              >
                <motion.div
                  initial={reduce ? { opacity: 0 } : { scale: 0.94, opacity: 0 }}
                  animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                  transition={{ duration: 0.8, ease: EASE_FLUID, delay: 0.1 }}
                  className="relative flex size-24 items-center justify-center rounded-full"
                  style={{
                    background: `${theme.colors.primary}14`,
                    boxShadow: `0 0 60px -10px ${theme.colors.primary}66`,
                  }}
                >
                  <Crane className={`size-12 ${reduce ? "" : "motif-float"}`} style={{ color: theme.colors.primary }} />
                </motion.div>
                <div className="space-y-2">
                  <h2
                    className="text-3xl leading-tight tracking-tight"
                    style={{ fontFamily: display }}
                  >
                    {form.settings.closeMessage || "Thank you. Your reply is in."}
                  </h2>
                  <p className="text-sm opacity-60">Your response is safely recorded.</p>
                </div>
              </motion.div>
            ) : (
              <>
                {currentPage === 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 14, filter: "blur(8px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.8, ease: EASE_FLUID }}
                    className="mb-12 space-y-3"
                  >
                    <h1
                      className="text-4xl leading-[1.1] tracking-tight md:text-5xl"
                      style={{ fontFamily: display }}
                    >
                      {form.title}
                    </h1>
                    {form.description && (
                      <p className="text-base opacity-70 md:text-lg">{form.description}</p>
                    )}
                  </motion.div>
                )}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentPage}
                    ref={pageRef}
                    initial={{ opacity: 0, x: 24, filter: "blur(4px)" }}
                    animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, x: -24, filter: "blur(4px)" }}
                    transition={{ duration: 0.42, ease: EASE_FLUID }}
                    className="space-y-11"
                  >
                    {pageFields.map((field, i) => {
                      const errorId = `err-${field.id}`;
                      const descId = field.description ? `desc-${field.id}` : undefined;
                      const labelId = `lbl-${field.id}`;
                      const hasError = !!errors[field.id];
                      return (
                        <motion.div
                          key={field.id}
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.12 + i * 0.09, duration: 0.6, ease: EASE_FLUID }}
                          className="space-y-3"
                          // Field renderer doesn't always wrap its input in a
                          // semantic <label>; we expose the question text as
                          // the group label via aria-labelledby on the field
                          // wrapper, and chain description + error ids onto
                          // aria-describedby so AT announces both.
                          role="group"
                          aria-labelledby={labelId}
                          aria-describedby={[descId, hasError ? errorId : undefined]
                            .filter(Boolean)
                            .join(" ") || undefined}
                        >
                          <label
                            id={labelId}
                            className="block text-2xl leading-snug md:text-[1.7rem]"
                            style={{ fontFamily: display }}
                          >
                            {field.label}
                            {field.required && (
                              <span style={{ color: theme.colors.primary }} aria-label="required">
                                {" "}
                                *
                              </span>
                            )}
                          </label>
                          {field.description && (
                            <p id={descId} className="text-sm opacity-60">
                              {field.description}
                            </p>
                          )}
                          <div className="pt-1">
                            <FieldRenderer
                              field={field}
                              value={answers[field.id]}
                              onChange={(v) => setAnswer(field.id, v)}
                              theme={theme}
                            />
                          </div>
                          {hasError && (
                            <motion.p
                              id={errorId}
                              role="alert"
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="text-sm font-medium text-red-500"
                            >
                              {errors[field.id]}
                            </motion.p>
                          )}
                        </motion.div>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>

                {errors.__form && (
                  <p
                    role="alert"
                    aria-live="assertive"
                    className="mt-6 text-sm font-medium text-red-500"
                  >
                    {errors.__form}
                  </p>
                )}

                {/* Honeypot — bots that scrape inputs by `name` (the common
                    case) will fill `email_confirm`; the server rejects any
                    submission whose honeypot value is non-empty. Real users
                    don't see it (off-screen + aria-hidden + tabIndex=-1).
                    We use a believable-looking name to maximize bot hits. */}
                <input
                  type="text"
                  name="email_confirm"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  onChange={(e) => (honeypot.current = e.target.value)}
                  style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }}
                />

                <div className="mt-14 flex items-center justify-between gap-4">
                  {currentPage > 0 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="gap-2"
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      style={{ color: theme.colors.foreground }}
                    >
                      <ArrowLeft className="size-4" /> Back
                    </Button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-3">
                    <span className="hidden items-center gap-1 text-xs opacity-50 sm:flex">
                      press Enter <CornerDownLeft className="size-3" />
                    </span>
                    <Button
                      type="button"
                      size="lg"
                      className="gap-2 transition-transform active:scale-[0.98]"
                      onClick={isLast ? onSubmit : onNext}
                      disabled={submit.isPending}
                      style={{
                        background: theme.colors.primary,
                        color: theme.colors.primaryForeground,
                        boxShadow: `0 8px 30px -10px ${theme.colors.primary}80`,
                      }}
                    >
                      {submit.isPending && <Loader2 className="size-4 animate-spin" />}
                      {isLast ? form.settings.submitLabel || "Submit" : "Next"}
                      {!isLast && <ArrowRight className="size-4" />}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-1.5 self-center pb-8 text-center text-xs opacity-40 transition-opacity hover:opacity-80"
          style={{ color: theme.colors.foreground }}
        >
          <Crane className="size-3.5" /> Made with Formcraft
        </Link>
      </div>
    </div>
  );
}

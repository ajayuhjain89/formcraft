import { initTRPC, TRPCError } from "@trpc/server";
import { OpenApiMeta } from "trpc-to-openapi";
import { logger } from "@repo/logger";
import { rateLimiter } from "@repo/services/rate-limit";
import { getServiceErrorKind, type ServiceErrorKind } from "@repo/services/lib/errors";

import { createContext } from "./context";

const KIND_TO_CODE: Record<ServiceErrorKind, TRPCError["code"]> = {
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  CONFLICT: "CONFLICT",
  VALIDATION: "BAD_REQUEST",
  RATE_LIMIT: "TOO_MANY_REQUESTS",
};

export const tRPCContext = initTRPC
  .meta<OpenApiMeta>()
  .context<typeof createContext>()
  .create({});

export const router = tRPCContext.router;

/**
 * Maps transport-agnostic service errors onto the correct tRPC error codes,
 * preserves the underlying cause so upstream logging keeps the original
 * stack, and emits a single structured log line for any unrecognized failure.
 */
const errorMapper = tRPCContext.middleware(async ({ ctx, path, type, next }) => {
  // tRPC v11 middlewares receive downstream failures via the result object
  // (next() does not throw). Inspect the wrapped error's cause and re-throw a
  // TRPCError with the correct code for recognized service errors.
  const result = await next();
  if (!result.ok) {
    const cause = result.error.cause;
    const kind = getServiceErrorKind(cause);
    if (kind) {
      // Known service error — surface its message, keep the cause for logging.
      throw new TRPCError({
        code: KIND_TO_CODE[kind],
        message: cause instanceof Error ? cause.message : result.error.message,
        cause,
      });
    }
    // Unexpected failure — log with what context we can stitch together. The
    // request-id is set by the Express middleware on the underlying req; tRPC
    // doesn't expose it directly here, so log the user id + ip-hash + the
    // procedure path which is usually enough to find the matching access log.
    logger.error("trpc_unhandled", {
      path,
      type,
      user_id: ctx.user?.id ?? null,
      ip_hash: ctx.ipHash,
      err_message: result.error.message,
      err_stack: cause instanceof Error ? cause.stack : undefined,
    });
  }
  return result;
});

export const publicProcedure = tRPCContext.procedure.use(errorMapper);

/** Requires an authenticated session; narrows `ctx.user` to non-null downstream. */
export const protectedProcedure = publicProcedure.use(async ({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "You must be signed in." });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/** Requires an authenticated session with the ADMIN role. */
export const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.role !== "ADMIN") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required." });
  }
  return next({ ctx });
});

/**
 * Middleware factory for public endpoints: throttles per (name + hashed IP).
 * Apply to spam-prone procedures like public submissions.
 */
export function rateLimit(opts: { name: string; limit: number; windowMs: number }) {
  return tRPCContext.middleware(async ({ ctx, next }) => {
    const key = `${opts.name}:${ctx.ipHash}`;
    const ok = await rateLimiter.consume(key, opts.limit, opts.windowMs);
    if (!ok) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Too many requests — please slow down and try again shortly.",
      });
    }
    return next();
  });
}

/**
 * Transport-agnostic service errors. The tRPC layer maps these to the right
 * TRPCError codes via a base middleware.
 *
 * IMPORTANT: mapping is done by the `kind` discriminant (NOT `instanceof`).
 * In this pnpm + tsx monorepo the same module can be loaded twice (once via the
 * `@repo/services` symlink path, once via a relative path), which makes
 * cross-package `instanceof` checks unreliable. A string discriminant is robust.
 */
export type ServiceErrorKind = "NOT_FOUND" | "FORBIDDEN" | "CONFLICT" | "VALIDATION" | "RATE_LIMIT";

export class ServiceError extends Error {
  readonly kind: ServiceErrorKind;
  constructor(kind: ServiceErrorKind, message: string) {
    super(message);
    this.kind = kind;
    this.name = new.target.name;
  }
}

export class NotFoundError extends ServiceError {
  constructor(message = "Not found") {
    super("NOT_FOUND", message);
  }
}
export class ForbiddenError extends ServiceError {
  constructor(message = "Forbidden") {
    super("FORBIDDEN", message);
  }
}
export class ConflictError extends ServiceError {
  constructor(message = "Conflict") {
    super("CONFLICT", message);
  }
}
export class ValidationError extends ServiceError {
  constructor(message = "Invalid input") {
    super("VALIDATION", message);
  }
}
export class RateLimitError extends ServiceError {
  constructor(message = "Too many requests") {
    super("RATE_LIMIT", message);
  }
}

const KINDS = new Set<ServiceErrorKind>([
  "NOT_FOUND",
  "FORBIDDEN",
  "CONFLICT",
  "VALIDATION",
  "RATE_LIMIT",
]);

/** Returns the service-error kind for any thrown value, or null if not one. */
export function getServiceErrorKind(err: unknown): ServiceErrorKind | null {
  if (err && typeof err === "object" && "kind" in err) {
    const kind = (err as { kind?: unknown }).kind;
    if (typeof kind === "string" && KINDS.has(kind as ServiceErrorKind)) {
      return kind as ServiceErrorKind;
    }
  }
  return null;
}

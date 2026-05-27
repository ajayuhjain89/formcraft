import { randomUUID } from "node:crypto";
import express, { type Request, type Response, type NextFunction } from "express";
import { logger } from "@repo/logger";
import cors from "cors";
import cookieParser from "cookie-parser";

import * as trpcExpress from "@trpc/server/adapters/express";
import { generateOpenApiDocument, createOpenApiExpressMiddleware } from "trpc-to-openapi";
import { apiReference } from "@scalar/express-api-reference";

import { serverRouter, createContext } from "@repo/trpc/server";
import SessionServiceClass, { SESSION_COOKIE_NAME } from "@repo/services/session";
import ResponseServiceClass from "@repo/services/response";
import { pingDb } from "@repo/database";

import { env, corsAllowList } from "./env";

// Singletons for the raw HTTP routes (CSV streaming). The tRPC layer has its
// own instances in `@repo/trpc/server/services` — keeping them separate
// avoids a circular dep and is harmless since they hold no per-request state.
const sessionService = new SessionServiceClass();
const responseService = new ResponseServiceClass();

// Attach a stable id to every request (echoed back as `x-request-id`) so it
// can be correlated across logs, traces, and the browser network panel. The
// id is reused if the upstream proxy already sent one, otherwise generated.
function requestId(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers["x-request-id"];
  const id = typeof incoming === "string" && incoming.length > 0 ? incoming : randomUUID();
  (req as Request & { id: string }).id = id;
  res.setHeader("x-request-id", id);
  next();
}

/**
 * Defense-in-depth headers. We don't pull in `helmet` to keep the dep
 * footprint small — this set covers the same surface helmet's defaults
 * touch. HSTS is intentionally prod-only because dev runs over http.
 *
 * Notes:
 *  - X-Frame-Options: DENY — Scalar /docs is the only HTML this API ever
 *    serves; nothing should iframe it. The public form runner lives on the
 *    web app, whose Next.js headers config can relax frame-ancestors for
 *    embedded scenarios.
 *  - Permissions-Policy denies sensors and geolocation; widen explicitly
 *    when a feature needs them.
 */
function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader(
    "Permissions-Policy",
    "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
  );
  if (env.NODE_ENV === "prod") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
}

// One log line per request, emitted at completion. Cheap, structured, and
// sufficient to find any individual request in production by id, path, or
// status. Skips the noisy `/health` probes so they don't drown the feed.
function accessLog(req: Request, res: Response, next: NextFunction): void {
  if (req.path === "/health") return next();
  const startedAt = Date.now();
  res.on("finish", () => {
    const id = (req as Request & { id?: string }).id;
    const latencyMs = Date.now() - startedAt;
    logger.info("request", {
      req_id: id,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      latency_ms: latencyMs,
    });
  });
  next();
}

export const app = express();
const openApiDocument = generateOpenApiDocument(serverRouter, {
  title: "Formcraft API",
  description: "Public REST surface for the Formcraft form-builder platform.",
  version: "1.0.0",
  baseUrl: env.BASE_URL.concat("/api"),
});

// Explicit CORS allow-list. In production the browser is same-origin via the
// Next.js rewrite proxy and this matters only for defense-in-depth. In dev it
// lets the web app at :3000 talk to the API at :8000 with credentials.
const allowedOrigins = corsAllowList();
if (allowedOrigins.length > 0) {
  app.use(
    cors({
      credentials: true,
      origin(origin, cb) {
        // Allow same-origin / curl / server-to-server (no Origin header).
        if (!origin) return cb(null, true);
        if (allowedOrigins.includes(origin)) return cb(null, true);
        return cb(new Error(`Origin not allowed by CORS: ${origin}`));
      },
    }),
  );
}

app.use(requestId);
app.use(securityHeaders);
app.use(accessLog);
app.use(express.json({ limit: "256kb" }));
app.use(cookieParser());

app.get("/", (req, res) => {
  return res.json({ message: "Formcraft API is up and running..." });
});

app.get("/health", (req, res) => {
  // Liveness probe — cheap, no dependencies. Orchestration uses /ready to
  // gate traffic; /health only signals "process is alive" for restarts.
  return res.json({ message: "Formcraft API is healthy", healthy: true });
});

app.get("/ready", async (_req, res) => {
  // Readiness probe — gates traffic. Returns 503 if we can't talk to the
  // database within a half-second; the load balancer stops sending traffic
  // here, the user sees retries land on a healthy replica, and the alert
  // page lights up. Distinct from /health so a momentary DB blip doesn't
  // trigger a pod restart loop.
  try {
    await pingDb(500);
    res.json({ ready: true });
  } catch (err) {
    res.status(503).json({
      ready: false,
      reason: err instanceof Error ? err.message : "db_unreachable",
    });
  }
});

// Streaming CSV download — outside tRPC so the response can be chunked rather
// than buffered into a JSON payload. Cookie auth here mirrors the tRPC layer.
// Pattern: validate session → assert form ownership (via service which throws
// ForbiddenError for non-owners) → set headers → pipe generator chunks to
// `res`. Errors before headers-sent emit a 401/403/500; errors after must
// just terminate the stream cleanly (we log and end).
app.get("/api/forms/:id/export.csv", async (req, res) => {
  try {
    const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!cookieToken) {
      res.status(401).json({ message: "Sign in required." });
      return;
    }
    const session = await sessionService.validate(cookieToken);
    if (!session) {
      res.status(401).json({ message: "Sign in required." });
      return;
    }
    const formId = req.params.id;
    // Guard against pasted-junk ids reaching the DB — Postgres would throw
    // a coarse "invalid input syntax for type uuid" otherwise, surfacing as
    // a 500. Validating shape here gives the caller a clean 400.
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!formId || !UUID_RE.test(formId)) {
      res.status(400).json({ message: "Invalid form id." });
      return;
    }
    // getOwnedFormSlug throws Forbidden/NotFound (service errors) — surface
    // as the matching status before any headers are sent.
    const slug = await responseService.getOwnedFormSlug(session.user.id, formId);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${slug}-responses.csv"`);
    res.setHeader("Cache-Control", "private, no-store");

    for await (const chunk of responseService.streamCsv(formId)) {
      const ok = res.write(chunk);
      if (!ok) {
        // Backpressure: pause the generator until the socket drains. Without
        // this a slow client lets the Node buffer balloon.
        await new Promise<void>((resolve) => res.once("drain", resolve));
      }
    }
    res.end();
  } catch (err) {
    const kind = (err as { kind?: string }).kind;
    const status = kind === "FORBIDDEN" ? 403 : kind === "NOT_FOUND" ? 404 : 500;
    if (!res.headersSent) {
      res.status(status).json({
        message: err instanceof Error ? err.message : "Export failed.",
      });
    } else {
      logger.error("csv_export_stream_failed", {
        err_message: err instanceof Error ? err.message : String(err),
      });
      res.end();
    }
  }
});

logger.debug(`openapi.json: ${env.BASE_URL}/openapi.json`);
app.get("/openapi.json", (req, res) => {
  return res.json(openApiDocument);
});

logger.debug(`docs: ${env.BASE_URL}/docs`);
app.use("/docs", apiReference({ url: "/openapi.json" }));

app.use(
  "/api",
  createOpenApiExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

app.use(
  "/trpc",
  trpcExpress.createExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

export default app;

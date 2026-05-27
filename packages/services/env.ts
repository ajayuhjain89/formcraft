import { z } from "zod";

// Single insecure literal that is acceptable ONLY for local development. Boot
// refuses this value in any environment that calls itself production-like.
const DEV_INSECURE_APP_SECRET = "dev-insecure-secret-change-me-32chars";

const isProdLike = (raw: string | undefined) =>
  raw === "prod" || raw === "production" || raw === "staging";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "prod"]).default("development"),
  // HMAC key for respondent IP pseudonymization. MUST be a strong random ≥32
  // chars in any non-development environment. The dev fallback is only used
  // when NODE_ENV is unambiguously development AND the var is absent.
  APP_SECRET: z.string().min(32, "APP_SECRET must be at least 32 characters"),
  // Google OAuth is optional — when unset, Google sign-in is simply not offered.
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_REDIRECT_URI: z.string().optional(),
  // Optional Redis URL for the distributed rate limiter. Without it the limiter
  // falls back to in-memory (single-instance only — see rate-limit/index.ts).
  REDIS_URL: z.string().optional(),
  // Optional Sentry DSN. When set, errors are reported with request context.
  SENTRY_DSN: z.string().optional(),
  // Transactional email — pick one provider. When neither is set, emails are
  // logged to stdout (dev / no-email mode). Verification + reset flows still
  // work; the dev tester reads the link from logs.
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  // Public app origin, used to build links inside outbound emails AND to
  // fire cross-process cache revalidation pings at /api/internal/revalidate
  // when a form's content changes.
  PUBLIC_APP_URL: z.string().optional(),
  // Shared secret accepted by the web app's revalidation webhook. When
  // unset, revalidation pings are skipped (the cache then expires via its
  // 60-second TTL instead). Generate with: `openssl rand -hex 32`
  REVALIDATE_TOKEN: z.string().optional(),
});

function createEnv(rawEnv: NodeJS.ProcessEnv) {
  const inputs: Record<string, string | undefined> = { ...rawEnv };
  // In *unambiguous* local development only, fill in a known-insecure default
  // so first-time contributors don't have to set env vars to boot. Anywhere
  // else (prod/staging or any explicit NODE_ENV outside "development") the
  // missing-secret case must fail loudly at boot.
  if (!inputs.APP_SECRET && !isProdLike(inputs.NODE_ENV)) {
    inputs.APP_SECRET = DEV_INSECURE_APP_SECRET;
  }
  const safeParseResult = envSchema.safeParse(inputs);
  if (!safeParseResult.success) {
    // Surface zod's error path so the missing variable is obvious in logs.
    throw new Error(`Invalid services env: ${safeParseResult.error.message}`);
  }
  const parsed = safeParseResult.data;
  if (isProdLike(inputs.NODE_ENV) && parsed.APP_SECRET === DEV_INSECURE_APP_SECRET) {
    throw new Error(
      "APP_SECRET is set to the development default in a production-like environment. Set a strong random value (≥32 chars).",
    );
  }
  return parsed;
}

export const env = createEnv(process.env);

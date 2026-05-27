import { z } from "zod";

const envSchema = z.object({
  PORT: z.string().optional(),
  NODE_ENV: z.enum(["development", "prod"]).default("development"),
  BASE_URL: z.string().default("http://localhost:8000"),
  // Comma-separated allow-list of origins permitted to make credentialed
  // cross-origin requests. Unset = locked down to localhost dev origins. In
  // production behind a Next.js rewrite proxy the calls are same-origin and
  // this list is effectively unused; setting it explicitly is still
  // defense-in-depth in case rewrites are bypassed.
  CORS_ORIGINS: z.string().optional(),
});

function createEnv(env: NodeJS.ProcessEnv) {
  const safeParseResult = envSchema.safeParse(env);
  if (!safeParseResult.success) throw new Error(safeParseResult.error.message);
  return safeParseResult.data;
}

export const env = createEnv(process.env);

/**
 * Returns the explicit list of allowed CORS origins. Empty list = same-origin
 * only. Always parsed at import time so misconfiguration fails at boot.
 */
export function corsAllowList(): string[] {
  if (env.CORS_ORIGINS) {
    return env.CORS_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return env.NODE_ENV === "prod"
    ? []
    : ["http://localhost:3000", "http://localhost:8000", "http://127.0.0.1:3000"];
}

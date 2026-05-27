import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  /**
   * Server-side environment variables. `API_URL` is the absolute origin of the
   * backend, used by Server Components and by Next rewrites.
   */
  server: {
    API_URL: z.string().url().optional(),
  },

  /**
   * Client-side environment variables (must be prefixed with `NEXT_PUBLIC_`).
   * `NEXT_PUBLIC_API_URL` is intentionally left empty in normal operation so
   * the browser uses the same-origin "/trpc" rewrite (first-party cookies).
   */
  client: {
    NEXT_PUBLIC_API_URL: z.string().optional(),
    NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  },

  runtimeEnv: {
    API_URL: process.env.API_URL,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  },

  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});

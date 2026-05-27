import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().describe("DB URL"),
  /**
   * Maximum number of concurrent connections this process opens to the
   * database. Defaults to 10 (node-pg's own default). Tune against your
   * DB plan's `max_connections` and the number of replicas you run —
   * `max * replicas < db.max_connections` keeps you out of the pool-
   * exhaustion failure mode.
   */
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  /** Milliseconds before an idle connection is closed and returned. */
  DATABASE_POOL_IDLE_MS: z.coerce.number().int().nonnegative().default(30_000),
  /** Milliseconds to wait for a free connection before rejecting the caller. */
  DATABASE_POOL_TIMEOUT_MS: z.coerce.number().int().nonnegative().default(5_000),
});

function createEnv(env: NodeJS.ProcessEnv) {
  const safeParseResult = envSchema.safeParse(env);
  if (!safeParseResult.success) throw new Error(safeParseResult.error.message);
  return safeParseResult.data;
}

export const env = createEnv(process.env);

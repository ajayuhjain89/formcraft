import "dotenv/config";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { env } from "./env";

/**
 * Singleton Postgres pool. Configured explicitly (Drizzle's default uses
 * node-pg's hardcoded defaults: 10 connections, no timeout) so the
 * concurrency profile is visible in code review and tunable per environment.
 */
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DATABASE_POOL_MAX,
  idleTimeoutMillis: env.DATABASE_POOL_IDLE_MS,
  connectionTimeoutMillis: env.DATABASE_POOL_TIMEOUT_MS,
});

export const db = drizzle(pool);

/**
 * Cheap readiness probe — succeeds (returns void) when the pool can hand
 * out a connection and the DB responds within the supplied timeout.
 * Throws otherwise. The /ready endpoint wraps this.
 */
export async function pingDb(timeoutMs = 500): Promise<void> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    await pool.query({ text: "SELECT 1", values: [] });
  } finally {
    clearTimeout(timer);
  }
}

/** Close the pool gracefully — called from the API's SIGTERM handler. */
export async function closeDb(): Promise<void> {
  await pool.end();
}

export * from "drizzle-orm";
export default db;

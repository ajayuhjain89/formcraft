import http from "node:http";
import { logger } from "@repo/logger";
import { closeDb } from "@repo/database";
import { app as expressApplication } from "./server";

import { env } from "./env";

/**
 * Graceful shutdown budget. Container orchestrators send SIGTERM and follow
 * with SIGKILL after ~10–30s depending on platform. We aim to drain
 * in-flight requests within `SHUTDOWN_TIMEOUT_MS` and then exit cleanly,
 * which prevents data loss on in-progress submissions.
 */
const SHUTDOWN_TIMEOUT_MS = 25_000;

async function init() {
  try {
    const server = http.createServer(expressApplication);
    const PORT: number = env.PORT ? +env.PORT : 8000;
    // Slightly above typical L7 proxy idle (Nginx 60s) — defending against
    // the well-known "race during keep-alive close" 502 bug behind ALBs.
    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;

    server.listen(PORT, () => {
      logger.info(`http server is running on PORT ${PORT}`);
    });

    const shutdown = (signal: string) => {
      logger.info("shutdown.received", { signal });
      // Stop accepting new connections; existing requests continue.
      server.close((err) => {
        if (err) logger.error("server_close_failed", { err_message: err.message });
      });
      // Hard ceiling — if drain takes too long, exit anyway. Better to
      // surface a few 503s than to leave the container hanging until
      // SIGKILL drops in-flight DB transactions.
      const forceTimer = setTimeout(() => {
        logger.warn("shutdown.force_exit");
        process.exit(1);
      }, SHUTDOWN_TIMEOUT_MS);

      // Once HTTP is closed, close the DB pool and exit cleanly.
      server.on("close", async () => {
        try {
          await closeDb();
        } catch (err) {
          logger.error("db_close_failed", {
            err_message: err instanceof Error ? err.message : String(err),
          });
        } finally {
          clearTimeout(forceTimer);
          process.exit(0);
        }
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (err) {
    logger.error(`Error creating http server`, { err });
    process.exit(1);
  }
}

init();

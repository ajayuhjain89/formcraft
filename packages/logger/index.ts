import winston from "winston";
import { env } from "./env";

type LoggerLevel = "error" | "warn" | "info" | "debug" | "trace";

const level: LoggerLevel =
  env.LOGGER_LEVEL ?? (env.NODE_ENV === "development" ? "debug" : "info");

const isDevelopment = env.NODE_ENV === "development";

const format = isDevelopment
  ? winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        const metaString = Object.keys(meta).length
          ? `\n${JSON.stringify(meta, null, 2)}`
          : "";
        return `${timestamp} [${level}]: ${message}${metaString}`;
      }),
    )
  : // Production: JSON-line output keyed for ingestion (req_id, user_id, etc.
    // are passed as meta from call sites and serialized verbatim).
    winston.format.combine(winston.format.timestamp(), winston.format.errors({ stack: true }), winston.format.json());

export const logger = winston.createLogger({
  level: level,
  // Winston defaults to RFC5424 ("emerg, alert, crit, error, warning, notice,
  // info, debug"). Use npm levels which include "trace" and "warn" aliases
  // we exposed in the env schema.
  levels: winston.config.npm.levels,
  format: format,
  transports: [new winston.transports.Console()],
});

/**
 * Returns a child logger pre-seeded with bindings (e.g. request id, user id).
 * Winston's `child` clones the parent and merges metadata onto every log.
 */
export function childLogger(bindings: Record<string, unknown>) {
  return logger.child(bindings);
}

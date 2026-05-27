import { hmac } from "@repo/services/lib/crypto";
import { SESSION_COOKIE_NAME, type SessionUser } from "@repo/services/session";
import { sessionService } from "./services";

// Structural shapes (kept express-agnostic so the tRPC package has no adapter dependency).
interface ContextRequest {
  cookies?: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  socket?: { remoteAddress?: string };
}
interface ContextResponse {
  cookie: (name: string, value: string, options?: Record<string, unknown>) => void;
  clearCookie: (name: string, options?: Record<string, unknown>) => void;
}

const nodeEnv = (process.env.NODE_ENV as string | undefined) ?? "development";
const isProd = nodeEnv === "prod" || nodeEnv === "production";
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: isProd,
  path: "/",
};

export const OAUTH_STATE_COOKIE = "fc_oauth_state";
const OAUTH_STATE_TTL_MS = 5 * 60 * 1000;

function readCookie(req: ContextRequest, name: string): string | undefined {
  if (req.cookies?.[name]) return req.cookies[name];
  const header = req.headers.cookie;
  const raw = Array.isArray(header) ? header.join(";") : header;
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

export async function createContext({ req, res }: { req: ContextRequest; res: ContextResponse }) {
  const token = readCookie(req, SESSION_COOKIE_NAME);

  let user: SessionUser | null = null;
  if (token) {
    const result = await sessionService.validate(token);
    user = result?.user ?? null;
  }

  const rawIp = req.ip ?? req.socket?.remoteAddress ?? "";
  const userAgentHeader = req.headers["user-agent"];
  const userAgent = Array.isArray(userAgentHeader) ? userAgentHeader[0] : userAgentHeader;

  const oauthState = readCookie(req, OAUTH_STATE_COOKIE) ?? null;

  return {
    user,
    sessionToken: token ?? null,
    ipHash: rawIp ? hmac(rawIp) : "unknown",
    userAgent: userAgent ?? null,
    oauthState,
    setSession(value: string, expiresAt: Date) {
      res.cookie(SESSION_COOKIE_NAME, value, { ...cookieOptions, expires: expiresAt });
    },
    clearSession() {
      res.clearCookie(SESSION_COOKIE_NAME, cookieOptions);
    },
    setOauthState(value: string) {
      res.cookie(OAUTH_STATE_COOKIE, value, {
        ...cookieOptions,
        maxAge: OAUTH_STATE_TTL_MS,
      });
    },
    clearOauthState() {
      res.clearCookie(OAUTH_STATE_COOKIE, cookieOptions);
    },
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;

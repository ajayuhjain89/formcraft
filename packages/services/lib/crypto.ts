import { createHash, createHmac, randomBytes, scrypt as _scrypt, type ScryptOptions, timingSafeEqual } from "node:crypto";
import { env } from "../env";

const KEY_LEN = 64;

// Promisify scrypt with the 4-arg signature (password, salt, keylen, options).
// @types/node's helper-typed promisify drops the options overload, so we wrap
// manually to keep `SCRYPT_PARAMS` typed.
function scrypt(password: string, salt: string, keylen: number, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    _scrypt(password, salt, keylen, options, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

// scrypt cost — N must be a power of two. OWASP (2024) recommends N≥2^17,
// but the memory budget that requires (~128 MB per derivation) is too high
// for typical container limits and CI runners. N=2^16 with r=8, p=1 needs
// ~64 MB; we set `maxmem` to 128 MB so OpenSSL accepts it with overhead.
// This is 4× harder than Node's default (N=16384) — meaningful in practice.
// Bumping further is safe later (upgrade-on-verify is straightforward since
// the format doesn't encode N).
const SCRYPT_PARAMS = { N: 1 << 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 } as const;

/** Cryptographically-random opaque token (used for session cookies, slugs). */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Stable SHA-256 hex digest (used to store session tokens at rest). */
export function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

/** Keyed HMAC (used to pseudonymize respondent IPs — never store raw IPs). */
export function hmac(input: string): string {
  return createHmac("sha256", env.APP_SECRET).update(input).digest("hex");
}

/** Hash a password with scrypt + per-password salt. Format: `<salt>:<hash>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, KEY_LEN, SCRYPT_PARAMS);
  return `${salt}:${derived.toString("hex")}`;
}

/** Constant-time verification of a password against a stored scrypt hash. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = await scrypt(password, salt, KEY_LEN, SCRYPT_PARAMS);
  const keyBuffer = Buffer.from(key, "hex");
  if (keyBuffer.length !== derived.length) return false;
  return timingSafeEqual(keyBuffer, derived);
}

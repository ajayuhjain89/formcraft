import { describe, expect, it } from "vitest";
import {
  generateToken,
  hashPassword,
  sha256,
  hmac,
  verifyPassword,
} from "./crypto";

/**
 * Crypto helpers must hold these invariants regardless of refactor:
 *   - `generateToken` returns a long, URL-safe, non-repeating string
 *   - `sha256` and `hmac` are deterministic for the same input
 *   - `hashPassword` produces a salted output that round-trips through
 *     `verifyPassword`, and rejects mismatches without timing leaks
 *
 * Tests run quickly because scrypt is fast at default cost; if cost is
 * raised (M1) the password test still finishes in well under a second.
 */

describe("crypto", () => {
  it("generateToken returns distinct URL-safe tokens", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });

  it("sha256 is deterministic", () => {
    expect(sha256("hello")).toBe(sha256("hello"));
    expect(sha256("hello")).not.toBe(sha256("HELLO"));
  });

  it("hmac is deterministic for the same key+input", () => {
    // hmac uses APP_SECRET — env file sets a fixed dev value, so two calls
    // with the same input must produce the same digest in this test process.
    expect(hmac("1.2.3.4")).toBe(hmac("1.2.3.4"));
    expect(hmac("1.2.3.4")).not.toBe(hmac("1.2.3.5"));
  });

  it("hashPassword + verifyPassword round trip with a real salt", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(hash).toMatch(/^[a-f0-9]+:[a-f0-9]+$/);
    expect(await verifyPassword("correct-horse-battery-staple", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("verifyPassword returns false on malformed stored hash", async () => {
    expect(await verifyPassword("anything", "not-a-real-hash")).toBe(false);
    expect(await verifyPassword("anything", "missingcolon")).toBe(false);
  });
});

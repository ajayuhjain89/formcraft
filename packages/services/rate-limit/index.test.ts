import { describe, expect, it, beforeEach } from "vitest";
import { InMemoryRateLimitStore } from "./index";

/**
 * Behaviour tests for the in-memory store. Locked-in invariants:
 *   - the first `limit` calls in a window succeed
 *   - the (limit + 1)-th call in the same window fails
 *   - a fresh window after `windowMs` resets the counter
 *   - distinct keys have independent counters
 *
 * Doesn't test the Redis path; that's an integration test against a running
 * Redis. The interface guarantees consistent results across backends.
 */
describe("InMemoryRateLimitStore", () => {
  let store: InMemoryRateLimitStore;

  beforeEach(() => {
    store = new InMemoryRateLimitStore();
  });

  it("allows up to `limit` calls then rejects", () => {
    const key = "test:1.2.3.4";
    for (let i = 0; i < 5; i++) expect(store.consume(key, 5, 60_000)).toBe(true);
    expect(store.consume(key, 5, 60_000)).toBe(false);
  });

  it("isolates counters per key", () => {
    expect(store.consume("a", 1, 60_000)).toBe(true);
    expect(store.consume("a", 1, 60_000)).toBe(false);
    expect(store.consume("b", 1, 60_000)).toBe(true);
  });

  it("rolls over when the window expires", async () => {
    expect(store.consume("c", 1, 50)).toBe(true);
    expect(store.consume("c", 1, 50)).toBe(false);
    await new Promise((r) => setTimeout(r, 75));
    expect(store.consume("c", 1, 50)).toBe(true);
  });
});

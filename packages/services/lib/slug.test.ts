import { describe, expect, it } from "vitest";
import { isUuid, slugify } from "./slug";

describe("slug helpers", () => {
  it("lowercases, replaces non-alphanumeric runs, and trims", () => {
    expect(slugify("Hello, World!")).toBe("hello-world");
    expect(slugify("  Spaces   between  words  ")).toBe("spaces-between-words");
    expect(slugify("a/b/c")).toBe("a-b-c");
  });

  it("never produces leading or trailing dashes", () => {
    expect(slugify("---hello---")).toBe("hello");
    expect(slugify("$$$")).toBe("form");
  });

  it("caps slug length", () => {
    const s = slugify("x".repeat(120));
    expect(s.length).toBeLessThanOrEqual(60);
  });

  it("isUuid recognises canonical UUIDs and rejects others", () => {
    expect(isUuid("e2a4d3b1-0c8c-4f47-9c4b-7b5a5d0d3b8e")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("e2a4d3b1-0c8c-4f47-9c4b-7b5a5d0d3b8")).toBe(false); // too short
  });
});

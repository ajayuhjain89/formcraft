import { describe, expect, it } from "vitest";
import { FORM_THEMES } from "./themes";

/**
 * Regression test for WCAG AA contrast. Each theme's `foreground` color
 * must clear 4.5:1 against its `background` — the threshold for normal
 * body text on a light/dark surface. Themes are tweaked by hand from time
 * to time; without this guard a small palette nudge can silently push a
 * theme below accessible contrast.
 *
 * Pure-JS WCAG formula, no external lib. Inputs are 3- or 6-char hex
 * (the only formats the theme palette uses today). If theme colors
 * later move to `oklch(…)` / `rgb(…)` strings, extend the parser.
 */

const NORMAL_TEXT_MIN = 4.5;
const LARGE_TEXT_MIN = 3.0;

function parseHex(input: string): [number, number, number] {
  const hex = input.startsWith("#") ? input.slice(1) : input;
  const expanded =
    hex.length === 3
      ? hex
          .split("")
          .map((c) => c + c)
          .join("")
      : hex;
  if (expanded.length !== 6) throw new Error(`unsupported color format: ${input}`);
  return [0, 2, 4].map((i) => parseInt(expanded.slice(i, i + 2), 16)) as [number, number, number];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  // Coefficients straight from WCAG 2.x: luminance is the weighted sum.
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const la = relativeLuminance(parseHex(a));
  const lb = relativeLuminance(parseHex(b));
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

describe("FORM_THEMES — WCAG AA contrast", () => {
  const themes = Object.entries(FORM_THEMES);

  it("has at least one theme to check", () => {
    expect(themes.length).toBeGreaterThan(0);
  });

  for (const [id, theme] of themes) {
    it(`${id}: foreground on background clears AA normal text (4.5:1)`, () => {
      const ratio = contrast(theme.colors.foreground, theme.colors.background);
      expect(ratio).toBeGreaterThanOrEqual(NORMAL_TEXT_MIN);
    });

    it(`${id}: primary on background clears AA large text (3:1)`, () => {
      const ratio = contrast(theme.colors.primary, theme.colors.background);
      // The primary color powers buttons / CTAs / large headlines, so we
      // only require the relaxed large-text threshold here.
      expect(ratio).toBeGreaterThanOrEqual(LARGE_TEXT_MIN);
    });
  }
});

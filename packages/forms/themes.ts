/**
 * Visual themes for the public form runner. Pure data: the web renderer maps
 * these tokens onto CSS variables + atmosphere layers on the form container.
 *
 * The set is a small, deliberately-curated collection with a subtle Japanese
 * editorial / anime-atmosphere sensibility — calm, cinematic, never gimmicky.
 * Each theme carries not just colors but a `mood`, an optional display face,
 * an ambient `overlayStyle` (directional light), an optional `texture`
 * (grain / rain / screentone) and `vignette`. Old seed keys still resolve via
 * THEME_ALIASES so existing forms keep a beautiful look without a re-seed.
 */
export type ThemeCategory = "default" | "anime" | "gaming" | "startup" | "movies" | "tech";
export type ThemeTexture = "none" | "grain" | "rain" | "screentone";

export interface FormTheme {
  id: string;
  name: string;
  /** One-line poetic descriptor, shown in the theme picker / explore. */
  mood: string;
  category: ThemeCategory;
  scheme: "light" | "dark";
  colors: {
    background: string;
    foreground: string;
    primary: string;
    primaryForeground: string;
    accent: string;
    accentForeground: string;
    muted: string;
    mutedForeground: string;
    border: string;
    card: string;
  };
  /** Body font stack. */
  font: string;
  /** Expressive face for titles / large moments. Falls back to `font`. */
  displayFont?: string;
  radius: string;
  /** CSS background (gradient/solid) painted on the form container. */
  backgroundStyle?: string;
  /** Extra atmospheric lighting layer (radial glows) painted above the bg. */
  overlayStyle?: string;
  /** Tiled texture layer woven over the surface. */
  texture?: ThemeTexture;
  /** Soft cinematic darkening at the edges. */
  vignette?: boolean;
}

const SANS = "var(--font-geist-sans), system-ui, sans-serif";
const MONO = "var(--font-geist-mono), ui-monospace, monospace";
const SERIF = "var(--font-instrument-serif), Georgia, 'Times New Roman', serif";

export const DEFAULT_THEME_ID = "default";

export const FORM_THEMES: Record<string, FormTheme> = {
  default: {
    id: "default",
    name: "Daylight",
    mood: "Clean, warm, out of the way.",
    category: "default",
    scheme: "light",
    colors: {
      background: "#fcfbf8",
      foreground: "#232020",
      primary: "#6a51d4",
      primaryForeground: "#ffffff",
      accent: "#f1eef9",
      accentForeground: "#3a2f6b",
      muted: "#f3f1ea",
      mutedForeground: "#6c675f",
      border: "#e7e3da",
      card: "#ffffff",
    },
    font: SANS,
    displayFont: SERIF,
    radius: "0.75rem",
    backgroundStyle: "linear-gradient(180deg, #fdfcf9 0%, #f8f6f0 100%)",
    overlayStyle:
      "radial-gradient(70% 50% at 50% -10%, rgba(106,81,212,0.07), transparent 60%)",
    texture: "grain",
  },

  sakura: {
    id: "sakura",
    name: "Sakura",
    mood: "Soft petals, quiet light.",
    category: "anime",
    scheme: "light",
    colors: {
      background: "#fdf6f4",
      foreground: "#3b2b33",
      // Nudged a couple percent darker so the rose primary clears WCAG AA's
      // 3:1 non-text-component threshold against the pale pink background.
      // Original `#d6708f` measured 2.99 — invisible drift, real fail.
      primary: "#c45d7d",
      primaryForeground: "#ffffff",
      accent: "#f8e7ec",
      accentForeground: "#7c4256",
      muted: "#f5e9ed",
      mutedForeground: "#8a6b76",
      border: "#eed2da",
      card: "#fffafb",
    },
    font: SANS,
    displayFont: SERIF,
    radius: "1rem",
    backgroundStyle: "linear-gradient(170deg, #fdf6f4 0%, #f9eef0 55%, #fbf2f3 100%)",
    overlayStyle:
      "radial-gradient(60% 45% at 85% 0%, rgba(214,112,143,0.12), transparent 60%), radial-gradient(50% 40% at 5% 100%, rgba(228,170,200,0.12), transparent 60%)",
    texture: "grain",
  },

  tokyo: {
    id: "tokyo",
    name: "Tokyo Rain",
    mood: "Neon on wet glass, after midnight.",
    category: "gaming",
    scheme: "dark",
    colors: {
      background: "#0c1018",
      foreground: "#dfe7f2",
      primary: "#5fd3e0",
      primaryForeground: "#04141a",
      accent: "#1a2230",
      accentForeground: "#cfe9ee",
      muted: "#141b27",
      mutedForeground: "#8595ad",
      border: "#243043",
      card: "#111825",
    },
    font: SANS,
    displayFont: MONO,
    radius: "0.85rem",
    backgroundStyle: "linear-gradient(180deg, #0c1018 0%, #090d14 100%)",
    overlayStyle:
      "radial-gradient(80% 50% at 80% -5%, rgba(95,211,224,0.16), transparent 55%), radial-gradient(70% 50% at 8% 105%, rgba(232,121,196,0.12), transparent 55%)",
    texture: "rain",
    vignette: true,
  },

  ghibli: {
    id: "ghibli",
    name: "Meadow",
    mood: "Warm wind over green hills.",
    category: "anime",
    scheme: "light",
    colors: {
      background: "#f5f4e8",
      foreground: "#33402f",
      // Nudged darker so the meadow primary clears WCAG AA's 3:1 against
      // the pale wheat background. Original `#6f9b5b` measured 2.91.
      primary: "#577c47",
      primaryForeground: "#ffffff",
      accent: "#eef0dc",
      accentForeground: "#41502f",
      muted: "#edeee0",
      mutedForeground: "#6f7a5f",
      border: "#dde0c5",
      card: "#fffdf4",
    },
    font: SANS,
    displayFont: SERIF,
    radius: "1.1rem",
    backgroundStyle: "linear-gradient(165deg, #f3f6e8 0%, #eef2e0 45%, #f6f1df 100%)",
    overlayStyle:
      "radial-gradient(80% 55% at 50% -10%, rgba(150,196,224,0.20), transparent 60%), radial-gradient(55% 45% at 92% 100%, rgba(224,190,120,0.16), transparent 55%)",
    texture: "grain",
  },

  manga: {
    id: "manga",
    name: "Ink",
    mood: "Bold lines, screentone shadow.",
    category: "anime",
    scheme: "light",
    colors: {
      background: "#f7f6f2",
      foreground: "#15120f",
      primary: "#16130f",
      primaryForeground: "#f7f6f2",
      accent: "#ebeae3",
      accentForeground: "#15120f",
      muted: "#eeede6",
      mutedForeground: "#56524c",
      border: "#1c1915",
      card: "#ffffff",
    },
    font: SANS,
    displayFont: SERIF,
    radius: "0.4rem",
    backgroundStyle: "#f7f6f2",
    texture: "screentone",
  },

  midnight: {
    id: "midnight",
    name: "Midnight Train",
    mood: "City lights blur past the window.",
    category: "movies",
    scheme: "dark",
    colors: {
      background: "#0e1320",
      foreground: "#e9e3d6",
      primary: "#e0a955",
      primaryForeground: "#1a1206",
      accent: "#1a2133",
      accentForeground: "#f0d9b0",
      muted: "#161c2c",
      mutedForeground: "#98a0b4",
      border: "#28304a",
      card: "#131a2b",
    },
    font: SANS,
    displayFont: SERIF,
    radius: "0.9rem",
    backgroundStyle: "linear-gradient(180deg, #11172a 0%, #0c1019 100%)",
    overlayStyle:
      "radial-gradient(55% 45% at 86% 8%, rgba(224,169,85,0.16), transparent 55%), radial-gradient(70% 50% at 0% 100%, rgba(80,110,180,0.13), transparent 55%)",
    texture: "grain",
    vignette: true,
  },
};

/** Legacy / categorical keys → curated themes, so older forms still look great. */
const THEME_ALIASES: Record<string, string> = {
  neon: "tokyo",
  boardroom: "default",
  cinema: "midnight",
  matrix: "manga",
  clean: "default",
  anime: "sakura",
  gaming: "tokyo",
  startup: "default",
  movies: "midnight",
  tech: "manga",
};

export function getTheme(id?: string | null): FormTheme {
  if (id && FORM_THEMES[id]) return FORM_THEMES[id];
  const alias = id ? THEME_ALIASES[id] : undefined;
  if (alias && FORM_THEMES[alias]) return FORM_THEMES[alias];
  return FORM_THEMES[DEFAULT_THEME_ID]!;
}

export const THEME_LIST: FormTheme[] = Object.values(FORM_THEMES);

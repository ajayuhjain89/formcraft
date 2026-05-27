import type { FormTheme } from "@repo/forms";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='150' height='150' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E\")";

/**
 * The atmospheric layers for a themed form surface: directional light
 * (`overlayStyle`), a tiled texture (grain / rain / screentone) and an optional
 * cinematic vignette. Fixed + non-interactive, painted beneath the form content.
 * All motion is disabled under prefers-reduced-motion (see globals.css).
 */
export function ThemeAtmosphere({ theme }: { theme: FormTheme }) {
  const dark = theme.scheme === "dark";
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {theme.overlayStyle && (
        <div className="absolute inset-0" style={{ background: theme.overlayStyle }} />
      )}

      {theme.texture === "grain" && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: GRAIN,
            backgroundSize: "150px 150px",
            opacity: dark ? 0.06 : 0.04,
            mixBlendMode: dark ? "screen" : "multiply",
          }}
        />
      )}

      {theme.texture === "rain" && (
        <div
          className="atmosphere-rain absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(101deg, transparent 0 9px, rgba(175,212,230,0.05) 9px 10px), repeating-linear-gradient(98deg, transparent 0 16px, rgba(150,200,225,0.035) 16px 17px)",
            backgroundSize: "auto 200px, auto 280px",
          }}
        />
      )}

      {theme.texture === "screentone" && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(22,19,15,0.55) 0.7px, transparent 1.1px)",
            backgroundSize: "6px 6px",
            opacity: 0.07,
          }}
        />
      )}

      {theme.vignette && (
        <div
          className="absolute inset-0"
          style={{
            boxShadow: dark
              ? "inset 0 0 200px 36px rgba(0,0,0,0.5)"
              : "inset 0 0 160px 30px rgba(0,0,0,0.06)",
          }}
        />
      )}
    </div>
  );
}

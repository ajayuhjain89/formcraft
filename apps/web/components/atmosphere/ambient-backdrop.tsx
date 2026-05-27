/**
 * A whisper-quiet atmospheric layer behind the app chrome, built as a small
 * depth stack so surfaces feel spatial rather than like a flat radial:
 *   1. directional light (`--atmosphere` gradients)
 *   2. a faint top light + floor falloff
 *   3. a soft corner vignette (depth haze)
 *   4. barely-there film grain
 * Fixed and non-interactive. NOT used on the public form runner — that surface
 * gets its own theme-driven world + atmosphere.
 */
export function AmbientBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0" style={{ background: "var(--atmosphere)" }} />
      {/* top light + floor falloff — environmental light direction */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0) 20%, rgba(0, 0, 0, 0) 76%, oklch(0 0 0 / 0.035) 100%)",
        }}
      />
      {/* corner vignette / depth haze */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(128% 128% at 50% 42%, transparent 54%, oklch(0 0 0 / 0.055) 100%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-multiply dark:opacity-[0.06] dark:mix-blend-screen"
        style={{ backgroundImage: "var(--grain)", backgroundSize: "150px 150px" }}
      />
    </div>
  );
}

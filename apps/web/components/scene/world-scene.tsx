import type { FormTheme } from "@repo/forms";
import { cn } from "~/lib/utils";

/**
 * Hand-built, art-directed environments — one per form world. Pure layered SVG
 * (no external assets), composed like Japanese posters / anime backgrounds, NOT
 * gradients. Geometry is generated once at module load with a seeded PRNG so it
 * is identical on server and client (no hydration drift) and free at render.
 * Always a non-interactive backdrop: `aria-hidden`, `pointer-events-none`.
 */

// ── deterministic pseudo-random (mulberry32) ────────────────────────────────
function makeRng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ── Tokyo Rain ──────────────────────────────────────────────────────────────
// Anime-background construction: three skyline layers with atmospheric tone
// falloff (distant = hazy/blue, foreground = ink), three rain layers at varied
// density/length/angle, sparse warm window clusters that diffuse into the
// surrounding silhouette, and a single quiet moon whose halo bleeds widely
// into the sky (never a hard radial). Neon is restrained — small accents, not
// signage.
const TK = (() => {
  const r = makeRng(7);
  const layer = (startH: number, varH: number, minW: number, varW: number, gap: number) => {
    const out: { x: number; y: number; w: number; h: number }[] = [];
    let x = -40;
    while (x < 1260) {
      const w = minW + Math.floor(r() * varW);
      const h = startH + Math.floor(r() * varH);
      out.push({ x, y: 800 - h, w, h });
      x += w + gap + Math.floor(r() * 10);
    }
    return out;
  };
  const farthest = layer(60, 70, 30, 50, 14);
  const far = layer(110, 130, 38, 60, 9);
  const near = layer(180, 230, 60, 90, 6);

  // Sparse warm window clusters — 3-5 specific buildings only.
  const warmWindows: { x: number; y: number }[] = [];
  for (let i = 1; i < near.length; i += 5) {
    const b = near[i];
    if (b && r() < 0.7) {
      const count = 3 + Math.floor(r() * 4);
      for (let k = 0; k < count; k++) {
        warmWindows.push({
          x: b.x + 8 + Math.floor(r() * Math.max(8, b.w - 14)),
          y: b.y + 28 + Math.floor(r() * Math.min(80, Math.max(20, b.h - 50))),
        });
      }
    }
  }
  // Even sparser cool windows — 1-2 buildings.
  const coolWindows: { x: number; y: number }[] = [];
  for (let i = 3; i < near.length; i += 9) {
    const b = near[i];
    if (b && r() < 0.5) {
      for (let k = 0; k < 2; k++) {
        coolWindows.push({
          x: b.x + 8 + Math.floor(r() * Math.max(8, b.w - 14)),
          y: b.y + 40 + Math.floor(r() * Math.min(50, Math.max(15, b.h - 60))),
        });
      }
    }
  }

  // Three rain layers — distant/sparse → mid → foreground/longer.
  const rainLayer = (count: number, lenMin: number, lenVar: number, slant: number, yMax: number) =>
    range(count).map(() => {
      const x = r() * 1260 - 30;
      const y = r() * yMax;
      const len = lenMin + r() * lenVar;
      return { x1: x, y1: y, x2: x - slant, y2: y + len };
    });
  const rainBack = rainLayer(36, 5, 7, 1.4, 500);
  const rainMid = rainLayer(60, 9, 11, 3, 560);
  const rainFore = rainLayer(34, 16, 22, 5, 620);

  const stars = range(22).map(() => ({ cx: r() * 1200, cy: r() * 280, rad: r() * 0.9 + 0.3 }));
  return { farthest, far, near, warmWindows, coolWindows, rainBack, rainMid, rainFore, stars };
})();

function TokyoScene() {
  return (
    <>
      <defs>
        <linearGradient id="tk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d1320" />
          <stop offset="55%" stopColor="#0b1018" />
          <stop offset="100%" stopColor="#080b12" />
        </linearGradient>
        {/* Wide diffused moon halo — paints into the sky over a long falloff, no hard ring. */}
        <radialGradient id="tk-moon-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#c4dde8" stopOpacity="0.28" />
          <stop offset="22%" stopColor="#a6c5d6" stopOpacity="0.12" />
          <stop offset="55%" stopColor="#6f93b0" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#6f93b0" stopOpacity="0" />
        </radialGradient>
        {/* Low-horizon haze — atmospheric perspective at ground level. */}
        <linearGradient id="tk-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a2438" stopOpacity="0" />
          <stop offset="100%" stopColor="#1a2438" stopOpacity="0.55" />
        </linearGradient>
        {/* Warm window halo — light bleeds into the surrounding silhouette. */}
        <radialGradient id="tk-warm" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#d8a363" stopOpacity="0.4" />
          <stop offset="50%" stopColor="#d8a363" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#d8a363" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tk-cool" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#7eb8c6" stopOpacity="0.32" />
          <stop offset="50%" stopColor="#7eb8c6" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#7eb8c6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#tk-sky)" />
      {TK.stars.map((s, i) => (
        <circle key={i} cx={s.cx} cy={s.cy} r={s.rad} fill="#cfe9ee" opacity={0.4} />
      ))}
      {/* Moon — wide diffused halo, then a quiet disc. No crescent shadow. */}
      <circle cx="312" cy="190" r="280" fill="url(#tk-moon-halo)" />
      <circle cx="312" cy="190" r="50" fill="#d6e4ec" opacity="0.78" />

      {/* Layer 1 — farthest skyline, hazy/blue-shifted, low contrast. */}
      <g fill="#1a2336" opacity="0.55">
        {TK.farthest.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} />
        ))}
      </g>
      {/* Atmospheric haze band between farthest and far — depth falloff. */}
      <rect x="0" y="488" width="1200" height="48" fill="#1a2438" opacity="0.32" />
      {/* Layer 2 — far skyline (mid distance). */}
      <g fill="#10182b" opacity="0.88">
        {TK.far.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} />
        ))}
      </g>
      {/* Rain back layer — faintest, sits between skyline layers. */}
      <g stroke="#9bb6c6" strokeWidth="0.6" strokeLinecap="round" opacity="0.13" fill="none">
        {TK.rainBack.map((d, i) => (
          <line key={i} x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} />
        ))}
      </g>
      {/* Layer 3 — near skyline (foreground, deepest ink). */}
      <g fill="#070b13">
        {TK.near.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} />
        ))}
      </g>
      {/* Window halos — light bleeds out of the silhouette before the pane reads. */}
      {TK.warmWindows.map((w, i) => (
        <circle key={`wh-${i}`} cx={w.x + 1.75} cy={w.y + 2.5} r="9" fill="url(#tk-warm)" />
      ))}
      {TK.coolWindows.map((w, i) => (
        <circle key={`ch-${i}`} cx={w.x + 1.75} cy={w.y + 2.5} r="8" fill="url(#tk-cool)" />
      ))}
      {TK.warmWindows.map((w, i) => (
        <rect key={`wp-${i}`} x={w.x} y={w.y} width="3.5" height="5" fill="#dab06a" opacity="0.55" />
      ))}
      {TK.coolWindows.map((w, i) => (
        <rect key={`cp-${i}`} x={w.x} y={w.y} width="3.5" height="5" fill="#86bccc" opacity="0.5" />
      ))}
      {/* Rain mid layer. */}
      <g stroke="#a6c1d2" strokeWidth="0.85" strokeLinecap="round" opacity="0.18" fill="none">
        {TK.rainMid.map((d, i) => (
          <line key={i} x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} />
        ))}
      </g>
      {/* Restrained neon — opacity dropped ~35% from prior pass, pink desaturated. */}
      <rect x="180" y="430" width="64" height="16" rx="3" fill="#5fd3e0" opacity="0.36" />
      <rect x="190" y="452" width="30" height="9" rx="2" fill="#5fd3e0" opacity="0.23" />
      <rect x="960" y="486" width="48" height="13" rx="3" fill="#c886a9" opacity="0.32" />
      <rect x="788" y="404" width="10" height="60" rx="2" fill="#c886a9" opacity="0.26" />
      {/* Rain fore layer — closest to viewer. */}
      <g stroke="#bcd3df" strokeWidth="1" strokeLinecap="round" opacity="0.24" fill="none">
        {TK.rainFore.map((d, i) => (
          <line key={i} x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} />
        ))}
      </g>
      {/* Lower-horizon fog — depth at ground level. */}
      <rect x="0" y="600" width="1200" height="200" fill="url(#tk-haze)" />
    </>
  );
}

// ── Sakura Paper ──────────────────────────────────────────────────────────────
const SK_PETALS = (() => {
  const r = makeRng(21);
  return range(16).map(() => ({
    x: r() * 1200,
    y: r() * 640,
    rot: r() * 360,
    s: 0.7 + r() * 0.9,
    o: 0.25 + r() * 0.4,
  }));
})();

function SakuraScene() {
  return (
    <>
      <defs>
        <linearGradient id="sk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fdf6f4" />
          <stop offset="60%" stopColor="#fbeef1" />
          <stop offset="100%" stopColor="#f7e7ec" />
        </linearGradient>
        <radialGradient id="sk-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fbe0e7" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fbe0e7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#sk-sky)" />
      <circle cx="930" cy="200" r="220" fill="url(#sk-sun)" />
      <circle cx="930" cy="200" r="92" fill="#f8d3dd" opacity="0.55" />
      <path d="M0 640 Q300 560 620 612 T1200 600 V800 H0 Z" fill="#f3d3dd" opacity="0.7" />
      <path d="M0 712 Q360 648 760 700 T1200 690 V800 H0 Z" fill="#ecbccb" opacity="0.75" />
      {/* blossom branch sweeping in from the top-left */}
      <g opacity="0.7">
        <path
          d="M-20 28 Q150 92 286 56 M152 74 Q202 34 262 30 M214 60 Q264 98 322 92"
          stroke="#7c5c52"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <g fill="#f2b3c6">
          <circle cx="286" cy="56" r="7" />
          <circle cx="262" cy="30" r="6" />
          <circle cx="322" cy="92" r="6" />
          <circle cx="188" cy="80" r="5" />
          <circle cx="234" cy="46" r="5" />
        </g>
      </g>
      {/* soft horizon haze for depth */}
      <rect x="0" y="596" width="1200" height="130" fill="#fff4f7" opacity="0.4" />
      <g>
        {SK_PETALS.map((p, i) => (
          <path
            key={i}
            d="M0 -6 C4 -3 4 3 0 6 C-4 3 -4 -3 0 -6 Z"
            transform={`translate(${p.x} ${p.y}) rotate(${p.rot}) scale(${p.s})`}
            fill="#e596ab"
            opacity={p.o}
          />
        ))}
      </g>
    </>
  );
}

// ── Meadow (Ghibli) ───────────────────────────────────────────────────────────
function cloud(cx: number, cy: number, s: number, o: number) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`} fill="#fbf7ee" opacity={o}>
      <ellipse cx="0" cy="0" rx="70" ry="30" />
      <ellipse cx="-46" cy="8" rx="40" ry="22" />
      <ellipse cx="48" cy="8" rx="46" ry="24" />
      <ellipse cx="6" cy="-18" rx="40" ry="26" />
    </g>
  );
}
const GB_BIRDS = (() => {
  const r = makeRng(5);
  return range(5).map(() => ({ x: 360 + r() * 520, y: 150 + r() * 130, s: 0.6 + r() * 0.6 }));
})();

function GhibliScene() {
  return (
    <>
      <defs>
        <linearGradient id="gb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dcecf3" />
          <stop offset="55%" stopColor="#eaf0e6" />
          <stop offset="100%" stopColor="#f4f2e0" />
        </linearGradient>
        <radialGradient id="gb-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f6ecc4" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#f6ecc4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#gb-sky)" />
      <circle cx="250" cy="190" r="200" fill="url(#gb-sun)" />
      <circle cx="250" cy="190" r="64" fill="#f1e2a8" opacity="0.85" />
      {cloud(430, 150, 1.1, 0.9)}
      {cloud(880, 110, 1.4, 0.85)}
      {cloud(660, 220, 0.8, 0.7)}
      <g stroke="#5f6b54" strokeWidth="2.5" fill="none" opacity="0.5" strokeLinecap="round">
        {GB_BIRDS.map((b, i) => (
          <path key={i} d={`M${b.x} ${b.y} q${6 * b.s} ${-6 * b.s} ${12 * b.s} 0 q${6 * b.s} ${-6 * b.s} ${12 * b.s} 0`} />
        ))}
      </g>
      <path d="M0 522 Q300 486 640 510 T1200 500 V800 H0 Z" fill="#c2d2a4" opacity="0.55" />
      <rect x="0" y="498" width="1200" height="98" fill="#eef3e2" opacity="0.45" />
      <path d="M0 560 Q320 500 640 548 T1200 532 V800 H0 Z" fill="#a9c47e" opacity="0.85" />
      <path d="M0 648 Q400 596 820 640 T1200 628 V800 H0 Z" fill="#86a862" />
      <path d="M0 726 Q300 690 700 720 T1200 712 V800 H0 Z" fill="#688a4e" />
      {/* lone tree on the near hill */}
      <g transform="translate(980 648)">
        <rect x="-5" y="0" width="10" height="60" rx="3" fill="#4a5a36" />
        <circle cx="0" cy="-14" r="40" fill="#5d7a40" />
        <circle cx="-26" cy="2" r="26" fill="#557237" />
        <circle cx="24" cy="0" r="28" fill="#618046" />
      </g>
    </>
  );
}

// ── Ink (Manga) ───────────────────────────────────────────────────────────────
const MANGA_RAYS = (() => {
  const cx = 980;
  const cy = 150;
  return range(40).map((i) => {
    const a = (i / 40) * Math.PI * 2 + 0.06;
    const spread = 0.018;
    const far = 1700;
    const x1 = cx + Math.cos(a - spread) * far;
    const y1 = cy + Math.sin(a - spread) * far;
    const x2 = cx + Math.cos(a + spread) * far;
    const y2 = cy + Math.sin(a + spread) * far;
    return { cx, cy, x1, y1, x2, y2 };
  });
})();

function MangaScene() {
  return (
    <>
      <rect width="1200" height="800" fill="#f4f2ea" />
      <g fill="#16130f" opacity="0.05">
        {MANGA_RAYS.map((r, i) => (
          <polygon key={i} points={`${r.cx},${r.cy} ${r.x1},${r.y1} ${r.x2},${r.y2}`} />
        ))}
      </g>
      <circle cx="980" cy="150" r="78" fill="none" stroke="#16130f" strokeWidth="3" opacity="0.7" />
      <circle cx="980" cy="150" r="60" fill="#16130f" opacity="0.9" />
      <line x1="0" y1="600" x2="1200" y2="600" stroke="#16130f" strokeWidth="3" opacity="0.85" />
      <path d="M0 600 L1200 600 L1200 800 L0 800 Z" fill="#16130f" opacity="0.04" />
      {/* a couple of bold ink strokes */}
      <path d="M120 660 q120 -28 250 -6" stroke="#16130f" strokeWidth="5" fill="none" opacity="0.5" strokeLinecap="round" />
      <path d="M150 700 q160 -20 300 -2" stroke="#16130f" strokeWidth="3" fill="none" opacity="0.35" strokeLinecap="round" />
    </>
  );
}

// ── Midnight Train ──────────────────────────────────────────────────────────
// Cinematic editorial, not cyberpunk. A distant skyline silhouette sits below
// the moon for true depth; light streaks land in a 3-tier rhythm (high traffic,
// mid air, rail level) instead of random rectangles; a handful of warm lamps
// diffuse into the horizon haze with soft halos; gold is desaturated so it
// reads as tungsten lamplight rather than neon.
const MN = (() => {
  const r = makeRng(13);
  const stars = range(34).map(() => ({ cx: r() * 1200, cy: r() * 380, rad: r() * 1.1 + 0.3 }));

  // Distant skyline silhouette — depth anchor below the moon zone.
  const skyline: { x: number; y: number; w: number; h: number }[] = [];
  {
    let sx = -20;
    while (sx < 1230) {
      const sw = 28 + Math.floor(r() * 58);
      const sh = 48 + Math.floor(r() * 72);
      skyline.push({ x: sx, y: 596 - sh, w: sw, h: sh });
      sx += sw + 3 + Math.floor(r() * 6);
    }
  }

  // City lights — clustered inside skyline silhouettes, mostly warm tungsten.
  const cityLights: { cx: number; cy: number; warm: boolean }[] = [];
  for (const b of skyline) {
    const count = Math.floor(r() * 5);
    for (let k = 0; k < count; k++) {
      cityLights.push({
        cx: b.x + 4 + r() * Math.max(2, b.w - 8),
        cy: b.y + 12 + r() * Math.max(8, b.h - 20),
        warm: r() < 0.78,
      });
    }
  }
  // A few horizon-line specks suggesting low structures beyond the skyline.
  for (let i = 0; i < 14; i++) {
    cityLights.push({ cx: r() * 1200, cy: 588 + r() * 8, warm: r() < 0.85 });
  }

  // Four warm lamps that paint into the haze — atmospheric diffusion, not LEDs.
  const lamps: { cx: number; cy: number }[] = [
    { cx: 220, cy: 568 },
    { cx: 540, cy: 558 },
    { cx: 1080, cy: 572 },
    { cx: 760, cy: 580 },
  ];

  // Rail/light streak rhythm — three tiers, evenly spaced rather than random.
  // High (distant traffic), mid (passing motion), rail (platform glow trail).
  const streaks: { y: number; x: number; w: number; warm: boolean; op: number }[] = [
    { y: 392, x: 80, w: 280, warm: false, op: 0.1 },
    { y: 392, x: 720, w: 220, warm: false, op: 0.08 },
    { y: 442, x: 160, w: 240, warm: false, op: 0.1 },
    { y: 442, x: 540, w: 180, warm: true, op: 0.1 },
    { y: 442, x: 820, w: 280, warm: false, op: 0.09 },
    { y: 588, x: 40, w: 360, warm: true, op: 0.14 },
    { y: 588, x: 560, w: 520, warm: true, op: 0.13 },
  ];

  return { stars, skyline, cityLights, lamps, streaks };
})();

function MidnightScene() {
  return (
    <>
      <defs>
        <linearGradient id="mn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#121830" />
          <stop offset="60%" stopColor="#0e1324" />
          <stop offset="100%" stopColor="#0b0f1c" />
        </linearGradient>
        {/* Moon halo — quiet diffusion, not a hard radial blur. */}
        <radialGradient id="mn-moon-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e8c590" stopOpacity="0.3" />
          <stop offset="35%" stopColor="#c89a6a" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#c89a6a" stopOpacity="0" />
        </radialGradient>
        {/* Warm lamp halo — tungsten diffusing into atmosphere. */}
        <radialGradient id="mn-lamp" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#d6a266" stopOpacity="0.42" />
          <stop offset="40%" stopColor="#d6a266" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#d6a266" stopOpacity="0" />
        </radialGradient>
        {/* Horizon haze between skyline and foreground mass. */}
        <linearGradient id="mn-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0e1324" stopOpacity="0" />
          <stop offset="100%" stopColor="#0e1324" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#mn-sky)" />
      {MN.stars.map((s, i) => (
        <circle key={i} cx={s.cx} cy={s.cy} r={s.rad} fill="#dfe6f2" opacity={0.42} />
      ))}
      {/* Moon — quiet tungsten disc, wide diffusion halo. */}
      <circle cx="980" cy="540" r="240" fill="url(#mn-moon-halo)" />
      <circle cx="980" cy="540" r="54" fill="#d8a868" opacity="0.82" />

      {/* High + mid streaks sit behind the skyline for atmospheric depth. */}
      <g>
        {MN.streaks.slice(0, 5).map((s, i) => (
          <rect
            key={i}
            x={s.x}
            y={s.y}
            width={s.w}
            height="2"
            rx="1"
            fill={s.warm ? "#c8966a" : "#7a92b8"}
            opacity={s.op}
          />
        ))}
      </g>

      {/* Distant skyline silhouette — depth anchor. */}
      <g fill="#0a0e1a" opacity="0.92">
        {MN.skyline.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} />
        ))}
      </g>

      {/* Lamp halos paint into the horizon before any hard light reads. */}
      {MN.lamps.map((l, i) => (
        <circle key={`lh-${i}`} cx={l.cx} cy={l.cy} r="58" fill="url(#mn-lamp)" />
      ))}

      {/* Horizon haze band — atmospheric perspective between skyline and platform. */}
      <rect x="0" y="572" width="1200" height="32" fill="url(#mn-haze)" />

      {/* Distant city lights inside skyline silhouettes. */}
      <g>
        {MN.cityLights.map((d, i) => (
          <circle
            key={i}
            cx={d.cx}
            cy={d.cy}
            r="1.4"
            fill={d.warm ? "#d8a868" : "#8aa0c8"}
            opacity="0.62"
          />
        ))}
      </g>

      {/* Foreground platform mass. */}
      <rect x="0" y="596" width="1200" height="204" fill="#080c16" />
      {/* Near-imperceptible rail hairline at the platform edge. */}
      <rect x="0" y="595" width="1200" height="1" fill="#1c2540" opacity="0.5" />

      {/* Rail-level light trail rhythm — strongest streaks closest to viewer. */}
      <g>
        {MN.streaks.slice(5).map((s, i) => (
          <rect
            key={`rs-${i}`}
            x={s.x}
            y={s.y}
            width={s.w}
            height="2"
            rx="1"
            fill={s.warm ? "#c8966a" : "#7a92b8"}
            opacity={s.op}
          />
        ))}
      </g>

      {/* Lamp light cores on top of halos. */}
      {MN.lamps.map((l, i) => (
        <circle key={`lc-${i}`} cx={l.cx} cy={l.cy} r="2.2" fill="#e0b478" opacity="0.85" />
      ))}
    </>
  );
}

// ── Daylight (default) — calm warm morning ────────────────────────────────────
function DaylightScene() {
  return (
    <>
      <defs>
        <linearGradient id="dl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fdfbf6" />
          <stop offset="58%" stopColor="#faf5ec" />
          <stop offset="100%" stopColor="#f2ecde" />
        </linearGradient>
        <radialGradient id="dl-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f7ebcb" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#f7ebcb" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#dl-sky)" />
      <circle cx="296" cy="226" r="250" fill="url(#dl-sun)" />
      <circle cx="296" cy="226" r="56" fill="#f3e6bf" opacity="0.55" />
      {cloud(540, 150, 1.05, 0.75)}
      {cloud(900, 116, 1.35, 0.7)}
      {cloud(720, 232, 0.7, 0.55)}
      {/* layered hills with an atmospheric haze band between them for depth */}
      <path d="M0 588 Q360 540 720 578 T1200 564 V800 H0 Z" fill="#e8e1d1" opacity="0.6" />
      <rect x="0" y="556" width="1200" height="120" fill="#fbf6ec" opacity="0.35" />
      <path d="M0 668 Q420 620 840 660 T1200 652 V800 H0 Z" fill="#dcd3bf" opacity="0.85" />
      <path d="M0 742 Q300 712 700 736 T1200 726 V800 H0 Z" fill="#cdc4ad" />
    </>
  );
}

const SCENES: Record<string, () => React.ReactElement> = {
  tokyo: TokyoScene,
  sakura: SakuraScene,
  ghibli: GhibliScene,
  manga: MangaScene,
  midnight: MidnightScene,
  default: DaylightScene,
};

export function WorldScene({ theme, className }: { theme: FormTheme; className?: string }) {
  const Scene = SCENES[theme.id] ?? DaylightScene;
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <svg
        className="h-full w-full"
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <Scene />
      </svg>
    </div>
  );
}

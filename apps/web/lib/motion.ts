// Shared motion language. The "fluid" curve (expo-out) is the default for UI
// motion; "cinema" is a gentler ease-in-out for atmospheric, scene-like reveals.
import type { Variants } from "framer-motion";

export const EASE_FLUID = [0.16, 1, 0.3, 1] as const;
export const EASE_OUT = [0.25, 0.46, 0.45, 0.94] as const;
export const EASE_CINEMA = [0.33, 0, 0.2, 1] as const;

// A cinematic "scene": a container that ushers its children in one beat at a
// time, like the quiet opening shots of a title sequence. Pair `sceneContainer`
// (initial="hidden" animate/whileInView="show") with `sceneItem` children.
export const sceneContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.1, delayChildren: 0.06 },
  },
};

export const sceneItem: Variants = {
  hidden: { opacity: 0, y: 20, filter: "blur(4px)" },
  show: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.75, ease: EASE_FLUID },
  },
};

// Lighter sibling for longer lists where a blur pull would be too much motion.
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_FLUID } },
};

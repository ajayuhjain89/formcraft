"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE_FLUID } from "~/lib/motion";

/**
 * Reveals children as they scroll into view — a single quiet beat. Respects
 * reduced-motion per-component. Use a small `delay` to stagger siblings into a
 * scene; set `blur` for a cinematic focus-pull on hero / emotional moments.
 */
export function Reveal({
  children,
  delay = 0,
  y = 18,
  blur = false,
  duration = 0.6,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  blur?: boolean;
  duration?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y, filter: blur ? "blur(6px)" : "blur(0px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration, ease: EASE_FLUID, delay }}
    >
      {children}
    </motion.div>
  );
}

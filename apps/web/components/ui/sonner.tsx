"use client"

import { useEffect, useState } from "react"
import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

/**
 * Toast surface. Mirrors the app's manual theme (next-themes flips a
 * `.dark` class on `<html>`) without subscribing to `useTheme()` — that
 * subscription propagated next-themes' SSR/CSR drift through every
 * component rendered after this provider, breaking Radix `useId` parity
 * on the chrome dropdown / sheet triggers.
 *
 * The class observer runs only after mount, so SSR and the first client
 * render both produce the same "light" output (matching Sonner's default)
 * and there's no hydration mismatch. Once mounted, a MutationObserver on
 * the html element's classList flips the local state whenever the user
 * toggles theme, so the toast's polarity always matches the rest of the UI.
 */
function useAppTheme(): "light" | "dark" {
  const [isDark, setIsDark] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const sync = () => setIsDark(root.classList.contains("dark"))
    sync()
    const obs = new MutationObserver(sync)
    obs.observe(root, { attributes: true, attributeFilter: ["class"] })
    return () => obs.disconnect()
  }, [])
  return isDark ? "dark" : "light"
}

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useAppTheme()
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }

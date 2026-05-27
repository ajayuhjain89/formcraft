import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { THEME_LIST, getTheme } from "@repo/forms";
import { cn } from "~/lib/utils";
import { Button } from "~/components/ui/button";
import { Reveal } from "~/components/motion/reveal";
import { Crane } from "~/components/brand/crane";
import { Kicker } from "~/components/editorial/kicker";
import { SectionMarker } from "~/components/editorial/section-marker";
import { WorldScene } from "~/components/scene/world-scene";

export const metadata: Metadata = {
  title: "Formcraft · Build forms people actually want to answer",
  description:
    "A thoughtful form studio for conversational forms with logic that listens, analytics that explain, and worlds worth answering.",
  openGraph: {
    title: "Formcraft · The thoughtful form studio",
    description:
      "Conversational forms with logic that listens, analytics that explain, and worlds worth answering.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

const CAPABILITIES = [
  {
    title: "Logic that listens",
    desc: "Reveal or hide questions based on earlier answers, so every path feels personal. No code, no spreadsheets.",
  },
  {
    title: "Analytics that explain",
    desc: "Funnels, completion, and per-question breakdowns that actually tell you where people pause.",
  },
  {
    title: "Share anywhere",
    desc: "Public links, QR codes, embeds. Respondents never sign in to answer.",
  },
  {
    title: "Safe by default",
    desc: "Backend-enforced visibility, password gates, and quiet spam throttling.",
  },
  {
    title: "Your data, yours",
    desc: "Export every response to CSV in a single click. No lock-in, ever.",
  },
];

/** A framed editorial figure — the product, quietly shown, not a glossy card. */
function HeroPreview() {
  return (
    <figure className="border-rule bg-card relative w-full overflow-hidden rounded-lg border">
      <div className="border-rule flex items-center gap-1.5 border-b px-4 py-2.5">
        <span className="bg-muted-foreground/30 size-2 rounded-full" />
        <span className="bg-muted-foreground/30 size-2 rounded-full" />
        <span className="kicker ml-2">Question 2 / 3</span>
      </div>
      <div className="p-6">
        <div className="bg-muted mb-6 h-px w-full">
          <div className="bg-brand h-px w-2/3" />
        </div>
        <h3 className="font-display text-2xl">How was your experience?</h3>
        <div className="mt-5 space-y-2.5">
          {["Loved it", "It was fine", "Could be better"].map((opt, i) => (
            <div
              key={opt}
              className={cn(
                "border-rule flex items-center gap-3 rounded-md border px-4 py-3 text-sm",
                i === 0 && "border-brand/50 bg-brand/5",
              )}
            >
              <span
                className={cn(
                  "border-rule flex size-4 items-center justify-center rounded-full border",
                  i === 0 && "border-brand",
                )}
              >
                {i === 0 && <span className="bg-brand size-2 rounded-full" />}
              </span>
              {opt}
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

export default function LandingPage() {
  return (
    <div className="overflow-hidden">
      {/* Scene 01 — Hero: asymmetric, oversized, generous air */}
      <section className="mx-auto max-w-6xl px-5 pb-20 pt-20 md:px-10 md:pt-32">
        <Reveal>
          <Kicker>The craft of asking well</Kicker>
        </Reveal>
        <Reveal delay={0.05} blur>
          <h1 className="font-display mt-8 max-w-4xl text-[2.75rem] leading-[1.02] tracking-tight md:text-8xl">
            Build forms people <span className="text-brand italic">actually</span> want to answer.
          </h1>
        </Reveal>
        <div className="mt-14 grid gap-12 md:grid-cols-[1.35fr_1fr] md:items-end">
          <Reveal delay={0.12}>
            <p className="text-muted-foreground max-w-md text-lg leading-relaxed">
              A form is a conversation. Yours gets real validation, logic that adapts to
              answers, and a world worth sitting in. Built in minutes, answered without a login.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Button asChild size="lg">
                <Link href="/register">
                  Start building <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Link href="/explore" className="text-sm underline-offset-4 hover:underline">
                Explore live forms
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.16} blur>
            <HeroPreview />
          </Reveal>
        </div>
      </section>

      {/* Scene 02 — the idea, oversized and asymmetric */}
      <section className="border-rule border-t">
        <div className="mx-auto max-w-6xl px-5 py-28 md:px-10 md:py-40">
          <SectionMarker index="01" label="The idea" />
          <div className="mt-14 grid gap-10 md:grid-cols-[1fr_1.6fr] md:gap-16">
            <Reveal>
              <Crane className="text-brand size-14" />
            </Reveal>
            <div>
              <Reveal blur>
                <h2 className="font-display text-4xl leading-[1.08] tracking-tight md:text-6xl">
                  Most forms feel like paperwork.
                  <br />
                  <span className="text-brand italic">Yours won&apos;t.</span>
                </h2>
              </Reveal>
              <Reveal delay={0.1}>
                <p className="text-muted-foreground mt-8 max-w-md text-lg leading-relaxed">
                  Set a world. Ask one thing at a time. People answer like they&apos;re talking to
                  someone, not filling out a form, and more of them reach the end.
                </p>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Full-bleed cinematic world band — a graphic breath between scenes */}
      <section className="border-rule relative border-t">
        <div className="relative h-[58vh] min-h-[400px] overflow-hidden">
          <WorldScene theme={getTheme("tokyo")} />
          <div
            aria-hidden
            className="absolute inset-0"
            style={{ background: "radial-gradient(125% 95% at 50% 48%, transparent 28%, #0a0e16 100%)" }}
          />
          <div
            className="relative flex h-full flex-col items-center justify-center px-6 text-center"
            style={{ color: "#e6edf6" }}
          >
            <Reveal>
              <p className="kicker" style={{ color: "#8fa3bd" }}>
                A world for every form
              </p>
            </Reveal>
            <Reveal delay={0.08} blur>
              <h2 className="font-display mt-5 max-w-2xl text-4xl leading-[1.08] tracking-tight md:text-6xl">
                Pick a world. Your form lives in it.
              </h2>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Scene 03 — worlds as cinematic poster panels (staggered, not a tidy grid) */}
      <section className="border-rule border-t">
        <div className="mx-auto max-w-6xl px-5 py-24 md:px-10 md:py-32">
          <SectionMarker index="02" label="Five worlds" />
          <Reveal blur>
            <h2 className="font-display mt-10 max-w-2xl text-4xl leading-[1.08] tracking-tight md:text-6xl">
              Worlds, not skins.
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="text-muted-foreground mt-5 max-w-md text-lg">
              Each reshapes light, type, texture and pacing for the people answering.
            </p>
          </Reveal>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {THEME_LIST.map((t, i) => (
              <Reveal key={t.id} delay={(i % 3) * 0.06} blur>
                <div
                  className={cn(
                    "group relative flex h-64 flex-col justify-between overflow-hidden rounded-lg border p-6 transition-transform duration-500 hover:-translate-y-1",
                    i % 3 === 1 && "lg:mt-12",
                  )}
                  style={{
                    background: t.colors.background,
                    color: t.colors.foreground,
                    borderColor: t.colors.border,
                  }}
                >
                  <WorldScene
                    theme={t}
                    className="transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                  />
                  <div
                    aria-hidden
                    className="absolute inset-x-0 bottom-0 h-2/3"
                    style={{
                      background: `linear-gradient(to top, ${t.colors.background}, ${t.colors.background}00)`,
                    }}
                  />
                  <div className="relative flex items-start justify-between">
                    <span className="font-mono text-[11px] tracking-[0.22em] uppercase opacity-70">
                      {`0${i + 1}`}
                    </span>
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: t.colors.primary }}
                    />
                  </div>
                  <div className="relative">
                    <p className="text-2xl" style={{ fontFamily: t.displayFont ?? t.font }}>
                      {t.name}
                    </p>
                    <p className="mt-1.5 text-sm opacity-80">{t.mood}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal>
            <Link
              href="/explore"
              className="text-brand mt-10 inline-block text-sm font-medium hover:underline"
            >
              See them live in Explore →
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Scene 04 — capabilities as editorial lines, never feature cards */}
      <section className="border-rule border-t">
        <div className="mx-auto max-w-6xl px-5 py-24 md:px-10 md:py-32">
          <SectionMarker index="03" label="What's inside" />
          <ul className="border-rule mt-12 border-t">
            {CAPABILITIES.map((c, i) => (
              <Reveal key={c.title}>
                <li className="border-rule grid gap-2 border-b py-8 md:grid-cols-[3rem_1fr_2fr] md:items-baseline md:gap-10">
                  <span className="kicker pt-1.5">{`0${i + 1}`}</span>
                  <h3 className="font-display text-2xl tracking-tight md:text-[1.9rem]">{c.title}</h3>
                  <p className="text-muted-foreground leading-relaxed md:text-lg">{c.desc}</p>
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* Scene 05 — a single pulled quote */}
      <section className="border-rule border-t">
        <div className="mx-auto max-w-4xl px-5 py-28 md:px-10 md:py-36">
          <Reveal blur>
            <p className="font-display text-3xl leading-[1.3] tracking-tight md:text-[2.6rem]">
              &ldquo;Response rates went up the day our forms stopped feeling like a spreadsheet and
              started feeling like a conversation.&rdquo;
            </p>
            <p className="kicker mt-10">Diego Salas · Growth at Lumen</p>
          </Reveal>
        </div>
      </section>

      {/* Scene 06 — quiet close */}
      <section className="border-rule border-t">
        <div className="mx-auto max-w-3xl px-5 py-28 text-center md:py-40">
          <Reveal blur>
            <Crane className="text-brand mx-auto size-12" />
            <h2 className="font-display mt-10 text-4xl leading-[1.05] tracking-tight md:text-7xl">
              Craft your first form
              <br />
              <span className="text-brand italic">in minutes.</span>
            </h2>
            <div className="mt-12 flex flex-wrap items-center justify-center gap-6">
              <Button asChild size="lg">
                <Link href="/register">
                  Get started <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Link href="/pricing" className="text-sm underline-offset-4 hover:underline">
                View pricing
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Kicker } from "~/components/editorial/kicker";
import { cn } from "~/lib/utils";

export const metadata: Metadata = { title: "Pricing · Formcraft" };

const TIERS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Everything you need to get started.",
    features: [
      "Unlimited forms",
      "All 10 field types",
      "100 responses / month",
      "Basic analytics",
      "Public & unlisted links",
    ],
    cta: "Get started",
    href: "/register",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$19",
    period: "/ month",
    description: "For creators who need more room.",
    features: [
      "Everything in Free",
      "Unlimited responses",
      "Conditional logic",
      "Custom themes & slugs",
      "Password-protected forms",
      "CSV export",
      "Remove Formcraft branding",
    ],
    cta: "Start Pro trial",
    href: "/register",
    highlighted: true,
  },
  {
    name: "Business",
    price: "$49",
    period: "/ month",
    description: "For teams collecting at scale.",
    features: [
      "Everything in Pro",
      "Team workspaces",
      "Advanced analytics",
      "Priority support",
      "Audit log & admin tools",
      "SSO (coming soon)",
    ],
    cta: "Contact sales",
    href: "/register",
    highlighted: false,
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-20 md:px-10 md:py-28">
      <Kicker>Pricing</Kicker>
      <h1 className="font-display mt-6 max-w-2xl text-[2.75rem] leading-[1.04] tracking-tight md:text-7xl">
        Simple, honest, and out of your way.
      </h1>
      <p className="text-muted-foreground mt-6 max-w-md text-lg leading-relaxed">
        Start free. Upgrade when you grow. No credit card to begin.
      </p>

      <div className="mt-16 grid gap-5 md:grid-cols-3">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={cn(
              "bg-card shadow-depth flex flex-col rounded-2xl p-8",
              tier.highlighted && "ring-brand/15 ring-1",
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">{tier.name}</h2>
              {tier.highlighted && <span className="kicker text-brand">Most chosen</span>}
            </div>
            <p className="text-muted-foreground mt-2 text-sm">{tier.description}</p>
            <div className="mt-7 flex items-baseline gap-1.5">
              <span className="font-display text-5xl tabular-nums">{tier.price}</span>
              <span className="text-muted-foreground text-sm">{tier.period}</span>
            </div>
            <ul className="mt-8 flex-1 space-y-3">
              {tier.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5 text-sm">
                  <Check className="text-brand mt-0.5 size-4 shrink-0" />
                  {feat}
                </li>
              ))}
            </ul>
            <Button
              asChild
              className="mt-9 w-full"
              variant={tier.highlighted ? "default" : "outline"}
            >
              <Link href={tier.href}>{tier.cta}</Link>
            </Button>
          </div>
        ))}
      </div>
      <p className="kicker mt-10">Prices are illustrative</p>
    </div>
  );
}

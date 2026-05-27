"use client";

import Link from "next/link";
import { Plus, ArrowRight } from "lucide-react";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { VisibilityBadge } from "~/components/forms/visibility-badge";
import { Crane } from "~/components/brand/crane";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { formatRelative, pluralize } from "~/lib/format";

export default function DashboardPage() {
  const { data, isPending, isError, refetch } = trpc.forms.list.useQuery({
    filter: "all",
    page: 1,
    pageSize: 100,
  });

  const summary = trpc.analytics.dashboardSummary.useQuery();
  const forms = data?.items ?? [];
  const recent = [...forms].slice(0, 6);

  const stats = [
    { label: "Forms", value: summary.data?.totalForms ?? 0 },
    { label: "Published", value: summary.data?.publishedForms ?? 0 },
    { label: "Responses", value: summary.data?.totalResponses ?? 0 },
    { label: "Views", value: summary.data?.totalViews ?? 0 },
  ];

  return (
    <div>
      <PageHeader
        kicker="Overview"
        title="Dashboard"
        description="What you've made, and how it's doing."
      >
        <Button asChild>
          <Link href="/forms/new">
            <Plus className="size-4" /> New form
          </Link>
        </Button>
      </PageHeader>

      <div className="space-y-16 px-4 pb-20 md:px-10">
        {isError ? (
          <div className="border-rule rounded-lg border p-12 text-center">
            <p className="text-muted-foreground text-sm">
              We couldn&apos;t load your dashboard. Give it another try.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            {/* Editorial stat strip — designed information, hairline-ruled, no widget boxes */}
            <div className="bg-card shadow-depth grid grid-cols-2 gap-x-2 gap-y-8 rounded-2xl px-3 py-8 md:grid-cols-4 md:gap-y-0">
              {stats.map((s) => (
                <div key={s.label} className="px-4 md:px-8">
                  <p className="kicker">{s.label}</p>
                  {summary.isPending ? (
                    <Skeleton className="mt-3 h-11 w-16" />
                  ) : (
                    <p className="font-display mt-3 text-[2.75rem] leading-none tabular-nums">
                      {s.value}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Recent — a ruled index, not a card grid */}
            <section>
              <div className="flex items-end justify-between gap-4">
                <div className="space-y-2">
                  <p className="kicker">Recent</p>
                  <h2 className="text-xl font-medium tracking-tight">What you&apos;ve been making</h2>
                </div>
                <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                  <Link href="/forms">
                    All forms <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </div>

              {isPending ? (
                <div className="mt-6 space-y-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : recent.length === 0 ? (
                <div className="border-rule mt-6 flex flex-col items-center gap-3 rounded-lg border p-16 text-center">
                  <Crane className="text-brand/80 motif-float size-11" />
                  <div>
                    <p className="font-medium">Your studio is quiet, for now</p>
                    <p className="text-muted-foreground text-sm">
                      Craft your first form and watch it come alive.
                    </p>
                  </div>
                  <Button asChild className="mt-1">
                    <Link href="/forms/new">
                      <Plus className="size-4" /> Start a form
                    </Link>
                  </Button>
                </div>
              ) : (
                <ul className="-mx-3 mt-6">
                  {recent.map((f) => (
                    <li key={f.id}>
                      <Link
                        href={`/forms/${f.id}/edit`}
                        className="group hover:bg-card flex items-center justify-between gap-4 rounded-xl px-3 py-4 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="group-hover:text-brand truncate font-medium transition-colors">
                            {f.title}
                          </p>
                          <p className="text-muted-foreground mt-1 font-mono text-xs">
                            {pluralize(f.responseCount, "response")} · updated{" "}
                            {formatRelative(f.updatedAt)}
                          </p>
                        </div>
                        <VisibilityBadge visibility={f.visibility} archived={!!f.archivedAt} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

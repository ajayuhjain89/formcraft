"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { ArrowLeft, TrendingUp, TrendingDown, Sparkles, CircleSlash } from "lucide-react";
import { trpc } from "~/trpc/client";
import { PageHeader } from "~/components/dashboard/page-header";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { formatRelative } from "~/lib/format";

function fmtDuration(ms: number | null): string {
  if (ms == null) return "·";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m ${s % 60}s`;
}

export default function AnalyticsPage() {
  const params = useParams<{ id: string }>();
  const formId = params.id;
  const form = trpc.forms.getById.useQuery({ formId });
  const overview = trpc.analytics.formOverview.useQuery({ formId });
  const timeseries = trpc.analytics.formTimeseries.useQuery({ formId, days: 30 });
  const breakdown = trpc.analytics.fieldBreakdown.useQuery({ formId });
  const insights = trpc.analytics.insights.useQuery({ formId });
  const ins = insights.data;

  const o = overview.data;
  const kpis = [
    { label: "Views", value: o?.views ?? 0 },
    { label: "Starts", value: o?.starts ?? 0 },
    { label: "Submissions", value: o?.submits ?? 0 },
    { label: "Completion", value: o ? `${Math.round(o.completionRate * 100)}%` : "0%" },
    { label: "Avg. time", value: fmtDuration(o?.avgDurationMs ?? null) },
  ];

  return (
    <div>
      <PageHeader kicker="Analytics" title={form.data?.title ?? "Analytics"}>
        <Button asChild variant="outline">
          <Link href={`/forms/${formId}/edit`}>
            <ArrowLeft className="size-4" /> Editor
          </Link>
        </Button>
      </PageHeader>

      <div className="space-y-16 px-4 pb-20 md:px-10">
        {/* KPI strip — designed information, not widget boxes */}
        <div className="bg-card shadow-depth grid grid-cols-2 gap-x-2 gap-y-7 rounded-2xl px-3 py-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-y-0">
          {kpis.map((k) => (
            <div key={k.label} className="px-4 md:px-5">
              <p className="kicker">{k.label}</p>
              {overview.isPending ? (
                <Skeleton className="mt-3 h-9 w-14" />
              ) : (
                <p className="font-display mt-2 text-4xl leading-none tabular-nums">{k.value}</p>
              )}
            </div>
          ))}
        </div>

        {ins && ins.totalResponses > 0 && (
          <section>
            <p className="kicker">What the numbers say</p>
            <div className="bg-card shadow-depth mt-5 grid gap-y-6 rounded-2xl p-6 sm:grid-cols-3 sm:gap-x-9 sm:gap-y-0 sm:p-8">
              <div className="flex items-start gap-3">
                <span className="text-brand mt-0.5">
                  {ins.velocityTrendPct >= 0 ? (
                    <TrendingUp className="size-4" />
                  ) : (
                    <TrendingDown className="size-4" />
                  )}
                </span>
                <div>
                  <p className="font-medium">
                    {ins.last7} {ins.last7 === 1 ? "response" : "responses"} this week
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-sm">
                    {ins.velocityTrendPct > 0
                      ? `Up ${ins.velocityTrendPct}% on last week`
                      : ins.velocityTrendPct < 0
                        ? `Down ${Math.abs(ins.velocityTrendPct)}% on last week`
                        : "Steady, week over week"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="text-brand mt-0.5">
                  <Sparkles className="size-4" />
                </span>
                <div className="min-w-0">
                  {ins.bestQuestion ? (
                    <>
                      <p className="line-clamp-1 font-medium">{ins.bestQuestion.label}</p>
                      <p className="text-muted-foreground mt-0.5 text-sm">
                        Most answered · {Math.round(ins.bestQuestion.rate * 100)}% complete it
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">Every question lands</p>
                      <p className="text-muted-foreground mt-0.5 text-sm">No clear favourite yet</p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="text-muted-foreground mt-0.5">
                  <CircleSlash className="size-4" />
                </span>
                <div className="min-w-0">
                  {ins.mostSkipped ? (
                    <>
                      <p className="line-clamp-1 font-medium">{ins.mostSkipped.label}</p>
                      <p className="text-muted-foreground mt-0.5 text-sm">
                        Skipped most · {Math.round((1 - ins.mostSkipped.rate) * 100)}% leave it blank
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">No drop-off</p>
                      <p className="text-muted-foreground mt-0.5 text-sm">
                        Every question gets answered
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
            {ins.lastResponseAt && (
              <p className="kicker mt-4">Last response · {formatRelative(ins.lastResponseAt)}</p>
            )}
          </section>
        )}

        <section>
          <p className="kicker">Activity · last 30 days</p>
          <div className="mt-6">
            {timeseries.isPending ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={timeseries.data ?? []}>
                  <defs>
                    {["views", "starts", "submits"].map((k, i) => (
                      <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={`var(--chart-${i + 1})`} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={`var(--chart-${i + 1})`} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(d: string) =>
                      new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric" })
                    }
                    tick={{ fontSize: 11 }}
                    minTickGap={24}
                  />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
                  <Tooltip />
                  <Area type="monotone" dataKey="views" stroke="var(--chart-1)" fill="url(#g-views)" />
                  <Area type="monotone" dataKey="starts" stroke="var(--chart-2)" fill="url(#g-starts)" />
                  <Area type="monotone" dataKey="submits" stroke="var(--chart-3)" fill="url(#g-submits)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
            <div className="text-muted-foreground mt-4 flex gap-5 font-mono text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: "var(--chart-1)" }} /> Views
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: "var(--chart-2)" }} /> Starts
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: "var(--chart-3)" }} />
                Submissions
              </span>
            </div>
          </div>
        </section>

        {(breakdown.data?.length ?? 0) > 0 && (
          <section>
            <p className="kicker">By question</p>
            <div className="mt-6 grid gap-x-10 gap-y-10 md:grid-cols-2">
              {breakdown.data!.map((field) => (
                <div key={field.fieldId} className="border-rule border-t pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-medium">{field.label}</h3>
                    {field.average !== undefined && (
                      <span className="text-muted-foreground font-mono text-xs">
                        avg {field.average}
                      </span>
                    )}
                  </div>
                  <ResponsiveContainer
                    width="100%"
                    height={Math.max(120, (field.options?.length ?? 0) * 36)}
                  >
                    <BarChart layout="vertical" data={field.options ?? []} margin={{ left: 8, right: 16 }}>
                      <XAxis type="number" hide allowDecimals={false} />
                      <YAxis type="category" dataKey="label" width={90} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="var(--chart-1)" radius={4} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

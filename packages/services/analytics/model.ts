import { z } from "zod";

export const dashboardSummarySchema = z.object({
  totalForms: z.number(),
  publishedForms: z.number(),
  totalResponses: z.number(),
  totalViews: z.number(),
  responsesLast7Days: z.number(),
});
export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;

export const formOverviewSchema = z.object({
  views: z.number(),
  starts: z.number(),
  submits: z.number(),
  completionRate: z.number(),
  avgDurationMs: z.number().nullable(),
});
export type FormOverview = z.infer<typeof formOverviewSchema>;

export const timeseriesPointSchema = z.object({
  date: z.string(),
  views: z.number(),
  starts: z.number(),
  submits: z.number(),
});
export const timeseriesSchema = z.array(timeseriesPointSchema);

export const fieldBreakdownSchema = z.object({
  fieldId: z.string(),
  label: z.string(),
  type: z.string(),
  totalAnswers: z.number(),
  options: z
    .array(z.object({ label: z.string(), value: z.string(), count: z.number() }))
    .optional(),
  average: z.number().optional(),
});
export const fieldBreakdownsSchema = z.array(fieldBreakdownSchema);

export const insightsSchema = z.object({
  totalResponses: z.number(),
  last7: z.number(),
  velocityTrendPct: z.number(),
  bestQuestion: z.object({ label: z.string(), rate: z.number() }).nullable(),
  mostSkipped: z.object({ label: z.string(), rate: z.number() }).nullable(),
  lastResponseAt: z.string().nullable(),
});
export type Insights = z.infer<typeof insightsSchema>;

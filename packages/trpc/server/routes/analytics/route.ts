import { z } from "../../schema";
import { protectedProcedure, router } from "../../trpc";
import { analyticsService } from "../../services";
import { generatePath } from "../../utils/path-generator";
import {
  dashboardSummarySchema,
  formOverviewSchema,
  timeseriesSchema,
  fieldBreakdownsSchema,
  insightsSchema,
} from "@repo/services/analytics/model";

const TAGS = ["Analytics"];
const getPath = generatePath("/analytics");

export const analyticsRouter = router({
  dashboardSummary: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/dashboard"), tags: TAGS, protect: true } })
    .input(z.undefined())
    .output(dashboardSummarySchema)
    .query(({ ctx }) => analyticsService.getDashboardSummary(ctx.user.id)),

  formOverview: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/overview"), tags: TAGS, protect: true } })
    .input(z.object({ formId: z.uuid() }))
    .output(formOverviewSchema)
    .query(({ input, ctx }) => analyticsService.getFormOverview(ctx.user.id, input.formId)),

  formTimeseries: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/timeseries"), tags: TAGS, protect: true } })
    .input(z.object({ formId: z.uuid(), days: z.number().int().min(7).max(90).default(30) }))
    .output(timeseriesSchema)
    .query(({ input, ctx }) =>
      analyticsService.getFormTimeseries(ctx.user.id, input.formId, input.days),
    ),

  fieldBreakdown: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/fields"), tags: TAGS, protect: true } })
    .input(z.object({ formId: z.uuid() }))
    .output(fieldBreakdownsSchema)
    .query(({ input, ctx }) => analyticsService.getFieldBreakdown(ctx.user.id, input.formId)),

  insights: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/insights"), tags: TAGS, protect: true } })
    .input(z.object({ formId: z.uuid() }))
    .output(insightsSchema)
    .query(({ input, ctx }) => analyticsService.getInsights(ctx.user.id, input.formId)),
});

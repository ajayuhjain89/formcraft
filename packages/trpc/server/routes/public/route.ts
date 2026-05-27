import { TRPCError } from "@trpc/server";
import { z } from "../../schema";
import { publicProcedure, router, rateLimit } from "../../trpc";
import { formService, responseService } from "../../services";
import { generatePath } from "../../utils/path-generator";
import {
  slugInputSchema,
  verifyPasswordInputSchema,
  publicFormSchema,
  exploreCardSchema,
  listExploreInputSchema,
} from "@repo/services/form/model";
import {
  submitResponseInputSchema,
  submitResponseOutputSchema,
  trackEventInputSchema,
  trackEventOutputSchema,
} from "@repo/services/response/model";

const TAGS = ["Public"];
const getPath = generatePath("/public");

const cardsOutputSchema = z.object({
  items: z.array(exploreCardSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const publicRouter = router({
  getForm: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/form"), tags: TAGS } })
    .input(slugInputSchema)
    .output(publicFormSchema)
    .query(async ({ input }) => {
      const form = await formService.getPublicForm(input.slug);
      if (!form) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Form not found or not available." });
      }
      return form;
    }),

  verifyPassword: publicProcedure
    .use(rateLimit({ name: "verifyPassword", limit: 20, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/form/verify-password"), tags: TAGS } })
    .input(verifyPasswordInputSchema)
    .output(publicFormSchema)
    .mutation(({ input }) => formService.verifyPassword(input.slug, input.password)),

  submitResponse: publicProcedure
    .use(rateLimit({ name: "submit", limit: 8, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/form/submit"), tags: TAGS } })
    .input(submitResponseInputSchema)
    .output(submitResponseOutputSchema)
    .mutation(({ input, ctx }) =>
      responseService.submit(input, { ipHash: ctx.ipHash, userAgent: ctx.userAgent }),
    ),

  trackEvent: publicProcedure
    .use(rateLimit({ name: "track", limit: 60, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/form/track"), tags: TAGS } })
    .input(trackEventInputSchema)
    .output(trackEventOutputSchema)
    .mutation(({ input, ctx }) => responseService.trackEvent(input.slug, input.type, ctx.ipHash)),

  explore: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/explore"), tags: TAGS } })
    .input(listExploreInputSchema)
    .output(cardsOutputSchema)
    .query(({ input }) => formService.listExplore(input)),

  templates: publicProcedure
    .meta({ openapi: { method: "GET", path: getPath("/templates"), tags: TAGS } })
    .input(listExploreInputSchema)
    .output(cardsOutputSchema)
    .query(({ input }) => formService.listTemplates(input)),
});

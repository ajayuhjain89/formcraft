import { z } from "../../schema";
import { protectedProcedure, router } from "../../trpc";
import { responseService } from "../../services";
import { generatePath } from "../../utils/path-generator";
import {
  responseListInputSchema,
  responseListOutputSchema,
  responseIdInputSchema,
  csvOutputSchema,
} from "@repo/services/response/model";

const TAGS = ["Responses"];
const getPath = generatePath("/responses");

export const responsesRouter = router({
  list: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/list"), tags: TAGS, protect: true } })
    .input(responseListInputSchema)
    .output(responseListOutputSchema)
    .query(({ input, ctx }) =>
      responseService.listResponses(ctx.user.id, input.formId, input.page, input.pageSize),
    ),

  delete: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/delete"), tags: TAGS, protect: true } })
    .input(responseIdInputSchema)
    .output(z.object({ success: z.boolean() }))
    .mutation(({ input, ctx }) => responseService.deleteResponse(ctx.user.id, input.responseId)),

  exportCsv: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/export"), tags: TAGS, protect: true } })
    .input(z.object({ formId: z.uuid() }))
    .output(csvOutputSchema)
    .query(({ input, ctx }) => responseService.exportCsv(ctx.user.id, input.formId)),
});

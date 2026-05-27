import { z } from "../../schema";
import { protectedProcedure, router, rateLimit } from "../../trpc";
import { formService } from "../../services";
import { generatePath } from "../../utils/path-generator";
import {
  listFormsInputSchema,
  listFormsOutputSchema,
  createFormInputSchema,
  updateFormInputSchema,
  updateFieldsInputSchema,
  formIdInputSchema,
  formDetailSchema,
} from "@repo/services/form/model";

const TAGS = ["Forms"];
const getPath = generatePath("/forms");

export const formsRouter = router({
  list: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/list"), tags: TAGS, protect: true } })
    .input(listFormsInputSchema)
    .output(listFormsOutputSchema)
    .query(({ input, ctx }) => formService.list(ctx.user.id, input)),

  getById: protectedProcedure
    .meta({ openapi: { method: "GET", path: getPath("/get"), tags: TAGS, protect: true } })
    .input(formIdInputSchema)
    .output(formDetailSchema)
    .query(({ input, ctx }) => formService.getDetailForOwner(ctx.user.id, input.formId)),

  create: protectedProcedure
    // 20 forms/min per user — generous for genuine creators duplicating
    // templates rapidly while shutting down a script trying to spam the DB
    // with new forms. Tighter caps are a paid-tier policy decision.
    .use(rateLimit({ name: "forms_create", limit: 20, windowMs: 60_000 }))
    .meta({ openapi: { method: "POST", path: getPath("/create"), tags: TAGS, protect: true } })
    .input(createFormInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) => formService.create(ctx.user.id, input)),

  update: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/update"), tags: TAGS, protect: true } })
    .input(updateFormInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) => formService.update(ctx.user.id, input)),

  updateFields: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/update-fields"), tags: TAGS, protect: true } })
    .input(updateFieldsInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) =>
      formService.updateFields(ctx.user.id, input.formId, {
        fields: input.fields,
        upserts: input.upserts,
        deletes: input.deletes,
      }),
    ),

  publish: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/publish"), tags: TAGS, protect: true } })
    .input(formIdInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) => formService.publish(ctx.user.id, input.formId)),

  unpublish: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/unpublish"), tags: TAGS, protect: true } })
    .input(formIdInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) => formService.unpublish(ctx.user.id, input.formId)),

  archive: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/archive"), tags: TAGS, protect: true } })
    .input(formIdInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) => formService.archive(ctx.user.id, input.formId)),

  unarchive: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/unarchive"), tags: TAGS, protect: true } })
    .input(formIdInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) => formService.unarchive(ctx.user.id, input.formId)),

  duplicate: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/duplicate"), tags: TAGS, protect: true } })
    .input(formIdInputSchema)
    .output(formDetailSchema)
    .mutation(({ input, ctx }) => formService.duplicate(ctx.user.id, input.formId)),

  delete: protectedProcedure
    .meta({ openapi: { method: "POST", path: getPath("/delete"), tags: TAGS, protect: true } })
    .input(formIdInputSchema)
    .output(z.object({ success: z.boolean() }))
    .mutation(({ input, ctx }) => formService.remove(ctx.user.id, input.formId)),
});

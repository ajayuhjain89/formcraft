import { logger } from "@repo/logger";
import { z } from "../../schema";
import { adminProcedure, router } from "../../trpc";
import { adminService, auditService } from "../../services";
import { generatePath } from "../../utils/path-generator";
import {
  paginationInputSchema,
  adminStatsSchema,
  adminUsersOutputSchema,
  adminFormsOutputSchema,
  auditLogListInputSchema,
  auditLogListOutputSchema,
} from "@repo/services/admin/model";

const TAGS = ["Admin"];
const getPath = generatePath("/admin");

export const adminRouter = router({
  stats: adminProcedure
    .meta({ openapi: { method: "GET", path: getPath("/stats"), tags: TAGS, protect: true } })
    .input(z.undefined())
    .output(adminStatsSchema)
    .query(() => adminService.stats()),

  listUsers: adminProcedure
    .meta({ openapi: { method: "GET", path: getPath("/users"), tags: TAGS, protect: true } })
    .input(paginationInputSchema)
    .output(adminUsersOutputSchema)
    .query(({ input }) => adminService.listUsers(input.page, input.pageSize)),

  listForms: adminProcedure
    .meta({ openapi: { method: "GET", path: getPath("/forms"), tags: TAGS, protect: true } })
    .input(paginationInputSchema)
    .output(adminFormsOutputSchema)
    .query(({ input }) => adminService.listAllForms(input.page, input.pageSize)),

  /**
   * Disable an account. Atomically sets `disabledAt`, revokes every session
   * for that user, and writes an audit-log entry. Login is refused for
   * disabled accounts via `authService.login`'s gate.
   */
  disableUser: adminProcedure
    .meta({
      openapi: { method: "POST", path: getPath("/users/disable"), tags: TAGS, protect: true },
    })
    .input(z.object({ userId: z.uuid() }))
    .output(z.object({ id: z.string(), disabledAt: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const result = await adminService.disableUser(ctx.user.id, input.userId);
      try {
        await auditService.log({
          userId: ctx.user.id,
          action: "admin.user.disable",
          targetType: "user",
          targetId: input.userId,
          payload: { disabledAt: result.disabledAt },
          ipHash: ctx.ipHash,
        });
      } catch (err) {
        // Audit miss is operationally bad but mustn't fail the action —
        // the user is already disabled from the DB's point of view.
        logger.warn("audit_log_failed", {
          action: "admin.user.disable",
          err_message: err instanceof Error ? err.message : String(err),
        });
      }
      return result;
    }),

  /** Re-enable a previously disabled account. */
  enableUser: adminProcedure
    .meta({
      openapi: { method: "POST", path: getPath("/users/enable"), tags: TAGS, protect: true },
    })
    .input(z.object({ userId: z.uuid() }))
    .output(z.object({ id: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const result = await adminService.enableUser(ctx.user.id, input.userId);
      try {
        await auditService.log({
          userId: ctx.user.id,
          action: "admin.user.enable",
          targetType: "user",
          targetId: input.userId,
          ipHash: ctx.ipHash,
        });
      } catch (err) {
        logger.warn("audit_log_failed", {
          action: "admin.user.enable",
          err_message: err instanceof Error ? err.message : String(err),
        });
      }
      return result;
    }),

  /** Paginated audit log read. Admins only. Cursor is `createdAt` ISO. */
  listAuditLog: adminProcedure
    .meta({
      openapi: { method: "GET", path: getPath("/audit-log"), tags: TAGS, protect: true },
    })
    .input(auditLogListInputSchema)
    .output(auditLogListOutputSchema)
    .query(async ({ input }) => {
      const { items, nextCursor } = await auditService.list(input);
      return {
        items: items.map((r) => ({
          id: r.id,
          userId: r.userId ?? null,
          action: r.action,
          targetType: r.targetType ?? null,
          targetId: r.targetId ?? null,
          payload: r.payload,
          ipHash: r.ipHash ?? null,
          createdAt: r.createdAt.toISOString(),
        })),
        nextCursor,
      };
    }),
});

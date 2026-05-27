import { z } from "zod";

export const paginationInputSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(25),
});

export const adminStatsSchema = z.object({
  totalUsers: z.number(),
  totalForms: z.number(),
  totalResponses: z.number(),
  totalViews: z.number(),
});

export const adminUserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  role: z.enum(["USER", "ADMIN"]),
  formCount: z.number(),
  createdAt: z.string(),
  disabledAt: z.string().nullable(),
});

export const auditLogEntrySchema = z.object({
  id: z.string(),
  userId: z.string().nullable(),
  action: z.string(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  payload: z.record(z.string(), z.unknown()),
  ipHash: z.string().nullable(),
  createdAt: z.string(),
});
export const auditLogListInputSchema = z.object({
  userId: z.uuid().optional(),
  targetType: z.string().max(80).optional(),
  targetId: z.string().max(200).optional(),
  action: z.string().max(80).optional(),
  limit: z.number().int().min(1).max(200).default(50),
  cursor: z.string().nullable().optional(),
});
export const auditLogListOutputSchema = z.object({
  items: z.array(auditLogEntrySchema),
  nextCursor: z.string().nullable(),
});
export const adminUsersOutputSchema = z.object({
  items: z.array(adminUserSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export const adminFormSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  visibility: z.enum(["PUBLIC", "UNLISTED", "UNPUBLISHED"]),
  ownerEmail: z.string(),
  responseCount: z.number(),
  createdAt: z.string(),
});
export const adminFormsOutputSchema = z.object({
  items: z.array(adminFormSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

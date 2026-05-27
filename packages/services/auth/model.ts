import { z } from "zod";
import type { SelectUser } from "@repo/database/schema";
import type { SessionUser } from "../session";

export const registerInputSchema = z.object({
  fullName: z.string().min(1, "Name is required").max(80),
  email: z.email("Enter a valid email").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const sessionUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  fullName: z.string(),
  role: z.enum(["USER", "ADMIN"]),
  profileImageUrl: z.string().nullable(),
});
export type SessionUserDTO = z.infer<typeof sessionUserSchema>;

export function toSessionUser(user: SelectUser): SessionUser {
  return {
    id: user.id,
    email: user.email,
    emailVerified: !!user.emailVerified,
    fullName: user.fullName,
    role: user.role,
    profileImageUrl: user.profileImageUrl ?? null,
  };
}

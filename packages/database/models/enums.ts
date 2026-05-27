import { pgEnum } from "drizzle-orm/pg-core";
import { FIELD_TYPES, type FieldType } from "@repo/forms";

export const userRoleEnum = pgEnum("user_role", ["USER", "ADMIN"]);
export const formVisibilityEnum = pgEnum("form_visibility", [
  "PUBLIC",
  "UNLISTED",
  "UNPUBLISHED",
]);
export const formEventTypeEnum = pgEnum("form_event_type", ["VIEW", "START", "SUBMIT"]);
export const oauthProviderEnum = pgEnum("oauth_provider", ["GOOGLE"]);

// Field type enum is sourced from the shared @repo/forms list (single source of truth).
export const fieldTypeEnum = pgEnum(
  "field_type",
  FIELD_TYPES as unknown as [FieldType, ...FieldType[]],
);

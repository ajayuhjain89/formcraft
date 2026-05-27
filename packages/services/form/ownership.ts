import { db, eq } from "@repo/database";
import { formsTable, type SelectForm } from "@repo/database/schema";
import { NotFoundError, ForbiddenError } from "../lib/errors";

/** Loads a form and asserts the given user owns it. Shared by form/response/analytics services. */
export async function assertFormOwner(userId: string, formId: string): Promise<SelectForm> {
  const form = (await db.select().from(formsTable).where(eq(formsTable.id, formId)).limit(1))[0];
  if (!form) throw new NotFoundError("Form not found.");
  if (form.userId !== userId) throw new ForbiddenError("You don't have access to this form.");
  return form;
}

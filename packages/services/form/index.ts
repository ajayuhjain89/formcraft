import { randomBytes, randomUUID } from "node:crypto";
import {
  db,
  eq,
  and,
  ilike,
  asc,
  desc,
  isNull,
  isNotNull,
  inArray,
  count,
  sql,
} from "@repo/database";
import {
  formsTable,
  formFieldsTable,
  responsesTable,
  type SelectForm,
  type SelectFormField,
  type FormSettings,
} from "@repo/database/schema";
import type { FieldDefinition } from "@repo/forms";
import { hashPassword, verifyPassword as verifyPasswordHash } from "../lib/crypto";
import { revalidateFormCache } from "../lib/revalidate";
import { slugify, isUuid } from "../lib/slug";
import { NotFoundError, ForbiddenError, ConflictError, ValidationError } from "../lib/errors";
import {
  toFormSummary,
  toFormDetail,
  toPublicForm,
  toExploreCard,
  type Visibility,
  type FormSummary,
  type FormDetail,
  type PublicForm,
  type ExploreCard,
} from "./model";

interface ListInput {
  filter: "active" | "archived" | "all";
  search?: string;
  page: number;
  pageSize: number;
}
interface CreateInput {
  title?: string;
  templateId?: string;
}
interface UpdateInput {
  formId: string;
  title?: string;
  description?: string | null;
  slug?: string;
  visibility?: Visibility;
  theme?: string;
  settings?: FormSettings;
  templateCategory?: string | null;
  password?: string | null;
}
interface ListCardsResult {
  items: ExploreCard[];
  total: number;
  page: number;
  pageSize: number;
}

class FormService {
  // ── Owner-scoped reads/writes ──────────────────────────────────────────────
  async list(
    userId: string,
    input: ListInput,
  ): Promise<{ items: FormSummary[]; total: number; page: number; pageSize: number }> {
    const conds = [eq(formsTable.userId, userId), eq(formsTable.isTemplate, false)];
    if (input.filter === "active") conds.push(isNull(formsTable.archivedAt));
    else if (input.filter === "archived") conds.push(isNotNull(formsTable.archivedAt));
    if (input.search) conds.push(ilike(formsTable.title, `%${input.search}%`));
    const where = and(...conds);

    const totalRows = await db.select({ c: count() }).from(formsTable).where(where);
    const total = Number(totalRows[0]?.c ?? 0);

    const offset = (input.page - 1) * input.pageSize;
    const rows = await db
      .select()
      .from(formsTable)
      .where(where)
      .orderBy(desc(formsTable.updatedAt))
      .limit(input.pageSize)
      .offset(offset);

    const counts = await this.responseCountsFor(rows.map((r) => r.id));
    return {
      items: rows.map((r) => toFormSummary(r, counts.get(r.id) ?? 0)),
      total,
      page: input.page,
      pageSize: input.pageSize,
    };
  }

  async getDetailForOwner(userId: string, formId: string): Promise<FormDetail> {
    const form = await this.ownForm(userId, formId);
    const fields = await this.fieldsFor(formId);
    return toFormDetail(form, fields, await this.responseCount(formId));
  }

  async create(userId: string, input: CreateInput): Promise<FormDetail> {
    let title = input.title?.trim() || "Untitled form";
    let description: string | null = null;
    let theme = "default";
    let settings: FormSettings = {};
    let template: SelectForm | null = null;

    if (input.templateId) {
      const t = (
        await db.select().from(formsTable).where(eq(formsTable.id, input.templateId)).limit(1)
      )[0];
      if (t && t.isTemplate && t.visibility !== "UNPUBLISHED") {
        template = t;
        title = input.title?.trim() || t.title;
        description = t.description ?? null;
        theme = t.theme;
        settings = t.settings ?? {};
      }
    }

    const slug = await this.ensureUniqueSlug(slugify(title));
    const form = (
      await db.insert(formsTable).values({ userId, title, description, slug, theme, settings }).returning()
    )[0];
    if (!form) throw new Error("Failed to create form");

    if (template) await this.copyFieldsFrom(template.id, form.id);
    const fields = await this.fieldsFor(form.id);
    return toFormDetail(form, fields, 0);
  }

  async update(userId: string, input: UpdateInput): Promise<FormDetail> {
    const form = await this.ownForm(userId, input.formId);
    const patch: Partial<typeof formsTable.$inferInsert> = {};

    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.description !== undefined) patch.description = input.description;
    if (input.theme !== undefined) patch.theme = input.theme;
    if (input.templateCategory !== undefined) patch.templateCategory = input.templateCategory;
    if (input.settings !== undefined) patch.settings = input.settings;
    if (input.visibility !== undefined) {
      patch.visibility = input.visibility;
      if (input.visibility !== "UNPUBLISHED" && !form.publishedAt) patch.publishedAt = new Date();
    }
    if (input.slug !== undefined && input.slug !== form.slug) {
      patch.slug = await this.ensureUniqueSlugStrict(input.slug, form.id);
    }
    if (input.password !== undefined) {
      patch.passwordHash = input.password === null ? null : await hashPassword(input.password);
    }

    const updated =
      Object.keys(patch).length > 0
        ? ((await db.update(formsTable).set(patch).where(eq(formsTable.id, form.id)).returning())[0] ??
          form)
        : form;
    const fields = await this.fieldsFor(form.id);
    // Bust the ISR cache for both the old and new slugs so neither serves
    // stale content. Fire-and-forget — the helper logs failures and never
    // throws back into the request path.
    void revalidateFormCache(updated.slug);
    if (form.slug !== updated.slug) void revalidateFormCache(form.slug);
    return toFormDetail(updated, fields, await this.responseCount(form.id));
  }

  /**
   * Apply a field-set change. Two equivalent input modes:
   *
   *   - `fields`: full snapshot. Server replaces — anything missing from
   *     the snapshot is deleted. Used by initial save / undo-across-many.
   *
   *   - `upserts` + `deletes`: explicit diff. Used by autosave during
   *     typing so a 50-field form doesn't re-POST a 50KB payload on every
   *     keystroke. `upserts` carry their own positions; `deletes` are ids.
   *
   * Caller may pass either or both (full and diff in the same call) — we
   * merge then run a single bulk upsert + delete inside one transaction.
   */
  async updateFields(
    userId: string,
    formId: string,
    input: {
      fields?: FieldDefinition[];
      upserts?: FieldDefinition[];
      deletes?: string[];
    },
  ): Promise<FormDetail> {
    const form = await this.ownForm(userId, formId);

    let incoming: FieldDefinition[];
    let toDelete: string[];

    if (input.fields) {
      incoming = input.fields.map((f, index) => ({
        ...f,
        id: isUuid(f.id) ? f.id : randomUUID(),
        position: index,
      }));
      const incomingIds = new Set(incoming.map((f) => f.id));
      const existing = await db
        .select({ id: formFieldsTable.id })
        .from(formFieldsTable)
        .where(eq(formFieldsTable.formId, formId));
      toDelete = existing.filter((e) => !incomingIds.has(e.id)).map((e) => e.id);
    } else {
      incoming = (input.upserts ?? []).map((f) => ({
        ...f,
        id: isUuid(f.id) ? f.id : randomUUID(),
      }));
      toDelete = (input.deletes ?? []).filter(isUuid);
    }

    // Two queries inside one transaction: a single DELETE for removed rows
    // followed by a bulk INSERT … ON CONFLICT for every incoming row. The
    // ON CONFLICT branch references EXCLUDED (the per-row values being
    // inserted), so the row's existing data is replaced atomically. This
    // collapses N round trips into 1; for a 50-field autosave on a 100ms
    // RTT this is the difference between a 5s save and a 100ms save.
    await db.transaction(async (tx) => {
      if (toDelete.length) {
        await tx.delete(formFieldsTable).where(inArray(formFieldsTable.id, toDelete));
      }
      if (incoming.length === 0) return;
      const values = incoming.map((f) => ({
        id: f.id,
        formId,
        type: f.type,
        label: f.label,
        description: f.description ?? null,
        placeholder: f.placeholder ?? null,
        required: f.required,
        position: f.position,
        pageIndex: f.pageIndex,
        config: f.config ?? {},
        conditionalLogic: f.conditionalLogic ?? null,
      }));
      await tx
        .insert(formFieldsTable)
        .values(values)
        .onConflictDoUpdate({
          target: formFieldsTable.id,
          set: {
            type: sql`excluded.type`,
            label: sql`excluded.label`,
            description: sql`excluded.description`,
            placeholder: sql`excluded.placeholder`,
            required: sql`excluded.required`,
            position: sql`excluded.position`,
            pageIndex: sql`excluded.page_index`,
            config: sql`excluded.config`,
            conditionalLogic: sql`excluded.conditional_logic`,
          },
        });
    });

    const updatedFields = await this.fieldsFor(formId);
    void revalidateFormCache(form.slug);
    return toFormDetail(form, updatedFields, await this.responseCount(formId));
  }

  async publish(userId: string, formId: string): Promise<FormDetail> {
    const form = await this.ownForm(userId, formId);
    const fieldCount = await this.fieldCount(formId);
    if (fieldCount === 0) throw new ValidationError("Add at least one field before publishing.");
    const visibility: Visibility = form.visibility === "UNPUBLISHED" ? "UNLISTED" : form.visibility;
    const updated =
      (
        await db
          .update(formsTable)
          .set({ visibility, publishedAt: form.publishedAt ?? new Date() })
          .where(eq(formsTable.id, formId))
          .returning()
      )[0] ?? form;
    void revalidateFormCache(updated.slug);
    return toFormDetail(updated, await this.fieldsFor(formId), await this.responseCount(formId));
  }

  async unpublish(userId: string, formId: string): Promise<FormDetail> {
    return this.patchOwned(userId, formId, { visibility: "UNPUBLISHED" });
  }
  async archive(userId: string, formId: string): Promise<FormDetail> {
    return this.patchOwned(userId, formId, { archivedAt: new Date() });
  }
  async unarchive(userId: string, formId: string): Promise<FormDetail> {
    return this.patchOwned(userId, formId, { archivedAt: null });
  }

  async duplicate(userId: string, formId: string): Promise<FormDetail> {
    const form = await this.ownForm(userId, formId);
    const title = `Copy of ${form.title}`.slice(0, 200);
    const slug = await this.ensureUniqueSlug(slugify(title));
    const copy = (
      await db
        .insert(formsTable)
        .values({
          userId,
          title,
          description: form.description,
          slug,
          theme: form.theme,
          settings: form.settings ?? {},
          visibility: "UNPUBLISHED",
          isTemplate: false,
          templateCategory: form.templateCategory,
        })
        .returning()
    )[0];
    if (!copy) throw new Error("Failed to duplicate form");
    await this.copyFieldsFrom(form.id, copy.id);
    return toFormDetail(copy, await this.fieldsFor(copy.id), 0);
  }

  async remove(userId: string, formId: string): Promise<{ success: boolean }> {
    const form = await this.ownForm(userId, formId);
    await db.delete(formsTable).where(eq(formsTable.id, formId));
    // Drop the ISR entry so a visitor hitting `/f/<slug>` between deletion
    // and the 60-second TTL sees a 404 immediately instead of stale.
    void revalidateFormCache(form.slug);
    return { success: true };
  }

  // ── Public reads (visibility enforced here) ─────────────────────────────────
  async getPublicForm(slug: string): Promise<PublicForm | null> {
    const form = (await db.select().from(formsTable).where(eq(formsTable.slug, slug)).limit(1))[0];
    if (!form || form.archivedAt || form.visibility === "UNPUBLISHED") return null;
    const fields = await this.fieldsFor(form.id);
    return toPublicForm(form, fields, !!form.passwordHash);
  }

  async verifyPassword(slug: string, password: string): Promise<PublicForm> {
    const form = (await db.select().from(formsTable).where(eq(formsTable.slug, slug)).limit(1))[0];
    if (!form || form.archivedAt || form.visibility === "UNPUBLISHED") {
      throw new NotFoundError("Form not found.");
    }
    if (form.passwordHash) {
      const ok = await verifyPasswordHash(password, form.passwordHash);
      if (!ok) throw new ForbiddenError("Incorrect password.");
    }
    const fields = await this.fieldsFor(form.id);
    return toPublicForm(form, fields, false);
  }

  async listExplore(input: {
    category?: string;
    page: number;
    pageSize: number;
  }): Promise<ListCardsResult> {
    const conds = [
      eq(formsTable.visibility, "PUBLIC"),
      isNull(formsTable.archivedAt),
      eq(formsTable.isTemplate, false),
    ];
    if (input.category) conds.push(eq(formsTable.templateCategory, input.category));
    return this.listCards(and(...conds), input.page, input.pageSize);
  }

  async listTemplates(input: {
    category?: string;
    page: number;
    pageSize: number;
  }): Promise<ListCardsResult> {
    const conds = [
      eq(formsTable.isTemplate, true),
      eq(formsTable.visibility, "PUBLIC"),
      isNull(formsTable.archivedAt),
    ];
    if (input.category) conds.push(eq(formsTable.templateCategory, input.category));
    return this.listCards(and(...conds), input.page, input.pageSize);
  }

  // ── Internals ──────────────────────────────────────────────────────────────
  private async patchOwned(
    userId: string,
    formId: string,
    patch: Partial<typeof formsTable.$inferInsert>,
  ): Promise<FormDetail> {
    const form = await this.ownForm(userId, formId);
    const updated =
      (await db.update(formsTable).set(patch).where(eq(formsTable.id, formId)).returning())[0] ??
      form;
    // Any visibility / archived change can flip the form between
    // viewable-and-cached and 404/dead — flush the slug's tag.
    void revalidateFormCache(updated.slug);
    return toFormDetail(updated, await this.fieldsFor(formId), await this.responseCount(formId));
  }

  private async ownForm(userId: string, formId: string): Promise<SelectForm> {
    const form = (await db.select().from(formsTable).where(eq(formsTable.id, formId)).limit(1))[0];
    if (!form) throw new NotFoundError("Form not found.");
    if (form.userId !== userId) throw new ForbiddenError("You don't have access to this form.");
    return form;
  }

  private async fieldsFor(formId: string): Promise<SelectFormField[]> {
    return db
      .select()
      .from(formFieldsTable)
      .where(eq(formFieldsTable.formId, formId))
      .orderBy(asc(formFieldsTable.position));
  }

  private async fieldCount(formId: string): Promise<number> {
    const rows = await db
      .select({ c: count() })
      .from(formFieldsTable)
      .where(eq(formFieldsTable.formId, formId));
    return Number(rows[0]?.c ?? 0);
  }

  private async responseCount(formId: string): Promise<number> {
    const rows = await db
      .select({ c: count() })
      .from(responsesTable)
      .where(eq(responsesTable.formId, formId));
    return Number(rows[0]?.c ?? 0);
  }

  private async responseCountsFor(ids: string[]): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (!ids.length) return map;
    const rows = await db
      .select({ formId: responsesTable.formId, c: count() })
      .from(responsesTable)
      .where(inArray(responsesTable.formId, ids))
      .groupBy(responsesTable.formId);
    for (const r of rows) map.set(r.formId, Number(r.c));
    return map;
  }

  private async copyFieldsFrom(sourceFormId: string, targetFormId: string): Promise<void> {
    const srcFields = await this.fieldsFor(sourceFormId);
    if (!srcFields.length) return;
    await db.insert(formFieldsTable).values(
      srcFields.map((f, index) => ({
        formId: targetFormId,
        type: f.type,
        label: f.label,
        description: f.description,
        placeholder: f.placeholder,
        required: f.required,
        position: index,
        pageIndex: f.pageIndex,
        config: f.config,
        conditionalLogic: f.conditionalLogic,
      })),
    );
  }

  private async listCards(
    where: ReturnType<typeof and>,
    page: number,
    pageSize: number,
  ): Promise<ListCardsResult> {
    const totalRows = await db.select({ c: count() }).from(formsTable).where(where);
    const total = Number(totalRows[0]?.c ?? 0);
    const offset = (page - 1) * pageSize;
    const rows = await db
      .select()
      .from(formsTable)
      .where(where)
      .orderBy(desc(formsTable.publishedAt))
      .limit(pageSize)
      .offset(offset);

    const ids = rows.map((r) => r.id);
    const respMap = await this.responseCountsFor(ids);
    const fieldMap = new Map<string, number>();
    if (ids.length) {
      const fc = await db
        .select({ formId: formFieldsTable.formId, c: count() })
        .from(formFieldsTable)
        .where(inArray(formFieldsTable.formId, ids))
        .groupBy(formFieldsTable.formId);
      for (const r of fc) fieldMap.set(r.formId, Number(r.c));
    }
    return {
      items: rows.map((r) => toExploreCard(r, fieldMap.get(r.id) ?? 0, respMap.get(r.id) ?? 0)),
      total,
      page,
      pageSize,
    };
  }

  private async ensureUniqueSlug(base: string): Promise<string> {
    // Slug collision retries use cryptographic randomness rather than
    // `Math.random()` — not a security boundary, but the small (4 hex char)
    // suffix had only 65k possibilities and bulk template imports could
    // collide. 8 hex chars is 4 billion, and there's no time-of-creation
    // leak the way the prior `Date.now()` fallback had.
    let candidate = base;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const existing = await db
        .select({ id: formsTable.id })
        .from(formsTable)
        .where(eq(formsTable.slug, candidate))
        .limit(1);
      if (!existing[0]) return candidate;
      candidate = `${base}-${randomBytes(4).toString("hex")}`;
    }
    return `${base}-${randomBytes(6).toString("hex")}`;
  }

  private async ensureUniqueSlugStrict(slug: string, excludeId: string): Promise<string> {
    const existing = await db
      .select({ id: formsTable.id })
      .from(formsTable)
      .where(eq(formsTable.slug, slug))
      .limit(1);
    if (existing[0] && existing[0].id !== excludeId) {
      throw new ConflictError("That URL slug is already taken.");
    }
    return slug;
  }
}

export default FormService;

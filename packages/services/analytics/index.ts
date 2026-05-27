import { db, eq, and, count, sql, gte, inArray, asc, desc } from "@repo/database";
import {
  formsTable,
  formFieldsTable,
  responsesTable,
  formEventsTable,
  answersTable,
} from "@repo/database/schema";
import { CHOICE_FIELD_TYPES } from "@repo/forms";
import { assertFormOwner } from "../form/ownership";
import type {
  DashboardSummary,
  FormOverview,
  Insights,
  fieldBreakdownSchema,
} from "./model";
import type { z } from "zod";

type FieldBreakdown = z.infer<typeof fieldBreakdownSchema>;
type TimeseriesPoint = { date: string; views: number; starts: number; submits: number };

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

class AnalyticsService {
  async getDashboardSummary(userId: string): Promise<DashboardSummary> {
    const forms = await db
      .select({
        id: formsTable.id,
        visibility: formsTable.visibility,
        archivedAt: formsTable.archivedAt,
      })
      .from(formsTable)
      .where(and(eq(formsTable.userId, userId), eq(formsTable.isTemplate, false)));

    const formIds = forms.map((f) => f.id);
    const totalForms = forms.length;
    const publishedForms = forms.filter(
      (f) => f.visibility !== "UNPUBLISHED" && !f.archivedAt,
    ).length;

    if (formIds.length === 0) {
      return { totalForms, publishedForms, totalResponses: 0, totalViews: 0, responsesLast7Days: 0 };
    }

    const [resp, views, recent] = await Promise.all([
      db.select({ c: count() }).from(responsesTable).where(inArray(responsesTable.formId, formIds)),
      db
        .select({ c: count() })
        .from(formEventsTable)
        .where(and(inArray(formEventsTable.formId, formIds), eq(formEventsTable.type, "VIEW"))),
      db
        .select({ c: count() })
        .from(responsesTable)
        .where(
          and(
            inArray(responsesTable.formId, formIds),
            gte(responsesTable.submittedAt, new Date(Date.now() - 7 * 86400000)),
          ),
        ),
    ]);

    return {
      totalForms,
      publishedForms,
      totalResponses: Number(resp[0]?.c ?? 0),
      totalViews: Number(views[0]?.c ?? 0),
      responsesLast7Days: Number(recent[0]?.c ?? 0),
    };
  }

  async getFormOverview(userId: string, formId: string): Promise<FormOverview> {
    await assertFormOwner(userId, formId);

    const events = await db
      .select({ type: formEventsTable.type, c: count() })
      .from(formEventsTable)
      .where(eq(formEventsTable.formId, formId))
      .groupBy(formEventsTable.type);
    const eventMap: Record<string, number> = {};
    for (const e of events) eventMap[e.type] = Number(e.c);

    const submitsRow = await db
      .select({ c: count() })
      .from(responsesTable)
      .where(eq(responsesTable.formId, formId));
    const submits = Number(submitsRow[0]?.c ?? 0);
    const views = eventMap.VIEW ?? 0;
    const starts = eventMap.START ?? 0;

    const dur = await db
      .select({ avg: sql<string | null>`avg((${responsesTable.metadata}->>'durationMs')::numeric)` })
      .from(responsesTable)
      .where(eq(responsesTable.formId, formId));
    const avgRaw = dur[0]?.avg;

    // Completion is `submits / views`, but the raw funnel can violate
    // monotonicity (views ≥ starts ≥ submits) in two ways: responses created
    // before VIEW tracking landed have no matching view event, and direct
    // POSTs to the public submit route never fire one. Both leave `submits`
    // larger than `views`, which previously surfaced as "150% completion" in
    // the UI. Clamp to [0, 1]; when views=0 but submits>0, every detectable
    // visit was a completion, so 100% is the honest read.
    let completionRate = 0;
    if (views > 0) completionRate = Math.min(1, submits / views);
    else if (submits > 0) completionRate = 1;

    return {
      views,
      starts,
      submits,
      completionRate,
      avgDurationMs: avgRaw != null ? Math.round(Number(avgRaw)) : null,
    };
  }

  async getFormTimeseries(
    userId: string,
    formId: string,
    days = 30,
  ): Promise<TimeseriesPoint[]> {
    await assertFormOwner(userId, formId);
    const since = new Date(Date.now() - (days - 1) * 86400000);
    since.setHours(0, 0, 0, 0);

    const rows = await db
      .select({
        day: sql<string>`to_char(date_trunc('day', ${formEventsTable.createdAt}), 'YYYY-MM-DD')`,
        type: formEventsTable.type,
        c: count(),
      })
      .from(formEventsTable)
      .where(and(eq(formEventsTable.formId, formId), gte(formEventsTable.createdAt, since)))
      .groupBy(sql`date_trunc('day', ${formEventsTable.createdAt})`, formEventsTable.type);

    const map = new Map<string, TimeseriesPoint>();
    for (let i = 0; i < days; i += 1) {
      const d = new Date(since.getTime() + i * 86400000);
      const key = dayKey(d);
      map.set(key, { date: key, views: 0, starts: 0, submits: 0 });
    }
    for (const r of rows) {
      const point = map.get(r.day);
      if (!point) continue;
      const n = Number(r.c);
      if (r.type === "VIEW") point.views = n;
      else if (r.type === "START") point.starts = n;
      else if (r.type === "SUBMIT") point.submits = n;
    }
    return [...map.values()];
  }

  async getFieldBreakdown(userId: string, formId: string): Promise<FieldBreakdown[]> {
    await assertFormOwner(userId, formId);
    const fields = await db
      .select()
      .from(formFieldsTable)
      .where(eq(formFieldsTable.formId, formId))
      .orderBy(asc(formFieldsTable.position));

    // Only choice/rating fields participate in the breakdown — short text
    // doesn't aggregate. Compute the relevant ids once so the join WHERE
    // can fast-filter at the DB.
    const relevantFields = fields.filter(
      (f) => CHOICE_FIELD_TYPES.has(f.type) || f.type === "RATING",
    );
    const relevantIds = relevantFields.map((f) => f.id);
    if (relevantIds.length === 0) return [];

    // ONE query for every breakdown-eligible field's answers. The previous
    // implementation ran the inner select per-field, which was O(fields) DB
    // round trips. For a 50-question form that meant a 50-query page; now
    // it's a single grouped read. Aggregation is finished in JS — moving it
    // into SQL would be marginally faster but blocks heterogeneous field
    // types (choice arrays vs. scalar ratings) without complex CASEs.
    const allAnswers = await db
      .select({ fieldId: answersTable.fieldId, value: answersTable.value })
      .from(answersTable)
      .where(inArray(answersTable.fieldId, relevantIds));

    const answersByField = new Map<string, Array<{ value: unknown }>>();
    for (const a of allAnswers) {
      const arr = answersByField.get(a.fieldId) ?? [];
      arr.push({ value: a.value });
      answersByField.set(a.fieldId, arr);
    }

    const result: FieldBreakdown[] = [];
    for (const field of relevantFields) {
      const answers = answersByField.get(field.id) ?? [];
      const isChoice = CHOICE_FIELD_TYPES.has(field.type);

      if (isChoice) {
        const options = field.config.options ?? [];
        const counts = new Map<string, number>();
        for (const a of answers) {
          const v = a.value;
          if (Array.isArray(v)) for (const item of v) counts.set(String(item), (counts.get(String(item)) ?? 0) + 1);
          else if (v != null) counts.set(String(v), (counts.get(String(v)) ?? 0) + 1);
        }
        result.push({
          fieldId: field.id,
          label: field.label,
          type: field.type,
          totalAnswers: answers.length,
          options: options.map((o) => ({ label: o.label, value: o.value, count: counts.get(o.value) ?? 0 })),
        });
      } else {
        // RATING
        let sum = 0;
        let n = 0;
        const dist = new Map<string, number>();
        for (const a of answers) {
          const num = Number(a.value);
          if (!Number.isNaN(num)) {
            sum += num;
            n += 1;
            dist.set(String(num), (dist.get(String(num)) ?? 0) + 1);
          }
        }
        const max = field.config.maxRating ?? 5;
        const options = Array.from({ length: max }, (_, i) => String(i + 1)).map((v) => ({
          label: `${v} ★`,
          value: v,
          count: dist.get(v) ?? 0,
        }));
        result.push({
          fieldId: field.id,
          label: field.label,
          type: field.type,
          totalAnswers: n,
          average: n > 0 ? Math.round((sum / n) * 100) / 100 : 0,
          options,
        });
      }
    }
    return result;
  }

  async getInsights(userId: string, formId: string): Promise<Insights> {
    await assertFormOwner(userId, formId);
    const fields = await db
      .select({
        id: formFieldsTable.id,
        label: formFieldsTable.label,
        required: formFieldsTable.required,
      })
      .from(formFieldsTable)
      .where(eq(formFieldsTable.formId, formId))
      .orderBy(asc(formFieldsTable.position));

    const totalRow = await db
      .select({ c: count() })
      .from(responsesTable)
      .where(eq(responsesTable.formId, formId));
    const total = Number(totalRow[0]?.c ?? 0);

    const now = Date.now();
    const [last7Row, last14Row, lastRow] = await Promise.all([
      db
        .select({ c: count() })
        .from(responsesTable)
        .where(
          and(
            eq(responsesTable.formId, formId),
            gte(responsesTable.submittedAt, new Date(now - 7 * 86400000)),
          ),
        ),
      db
        .select({ c: count() })
        .from(responsesTable)
        .where(
          and(
            eq(responsesTable.formId, formId),
            gte(responsesTable.submittedAt, new Date(now - 14 * 86400000)),
          ),
        ),
      db
        .select({ at: responsesTable.submittedAt })
        .from(responsesTable)
        .where(eq(responsesTable.formId, formId))
        .orderBy(desc(responsesTable.submittedAt))
        .limit(1),
    ]);
    const last7 = Number(last7Row[0]?.c ?? 0);
    const prev7 = Number(last14Row[0]?.c ?? 0) - last7;
    const velocityTrendPct =
      prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : last7 > 0 ? 100 : 0;
    const lastResponseAt = lastRow[0]?.at ? lastRow[0].at.toISOString() : null;

    // Only optional fields participate in the "best answered / most skipped"
    // call-outs. Required fields are answered ~100% of the time by definition
    // (the public submit route refuses incomplete responses), so leaving them
    // in the pool always crowned the first required field as "most answered"
    // — a vacuous insight that drowned out the real signal coming from the
    // optional questions where respondents actually choose whether to engage.
    let bestQuestion: Insights["bestQuestion"] = null;
    let mostSkipped: Insights["mostSkipped"] = null;
    const optionalFields = fields.filter((f) => !f.required);
    if (total > 0 && optionalFields.length > 0) {
      const counts = await db
        .select({ fieldId: answersTable.fieldId, c: count() })
        .from(answersTable)
        .innerJoin(responsesTable, eq(answersTable.responseId, responsesTable.id))
        .where(eq(responsesTable.formId, formId))
        .groupBy(answersTable.fieldId);
      const countMap = new Map(counts.map((x) => [x.fieldId, Number(x.c)]));
      const rates = optionalFields.map((f) => ({
        label: f.label,
        rate: (countMap.get(f.id) ?? 0) / total,
      }));
      const best = rates.reduce((a, b) => (b.rate > a.rate ? b : a));
      const worst = rates.reduce((a, b) => (b.rate < a.rate ? b : a));
      // "Best" is only meaningful when at least one optional field is actually
      // answered; skip the call-out if every optional field is blank
      // (rate=0 across the board).
      bestQuestion = best.rate > 0 ? best : null;
      mostSkipped = worst.rate < 1 ? worst : null;
    }

    return { totalResponses: total, last7, velocityTrendPct, bestQuestion, mostSkipped, lastResponseAt };
  }
}

export default AnalyticsService;

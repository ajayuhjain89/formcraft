import "dotenv/config";
import { randomBytes, scryptSync, randomUUID } from "node:crypto";
import type { FieldType, FieldConfig, FieldOption } from "@repo/forms";
import { db, eq, inArray } from "./index";
import {
  usersTable,
  formsTable,
  formFieldsTable,
  responsesTable,
  answersTable,
  formEventsTable,
} from "./schema";

// ── helpers ──────────────────────────────────────────────────────────────────
function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const dk = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${dk}`;
}
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T>(arr: T[]): T => arr[rand(0, arr.length - 1)]!;
const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

function opt(label: string): FieldOption {
  return { id: randomUUID(), label, value: slugify(label) || randomUUID().slice(0, 6) };
}

interface FieldSpec {
  type: FieldType;
  label: string;
  required?: boolean;
  description?: string | null;
  config?: FieldConfig;
}
const f = (type: FieldType, label: string, config: FieldConfig = {}, required = false): FieldSpec => ({
  type,
  label,
  required,
  config,
});

const LOREM = [
  "Absolutely loved the experience from start to finish.",
  "Could use a bit more polish, but great overall.",
  "This is exactly what I was looking for.",
  "Fantastic — would recommend to a friend.",
  "Solid work, looking forward to what's next.",
];

function fakeAnswer(type: FieldType, config: FieldConfig, n: number): unknown {
  switch (type) {
    case "SHORT_TEXT":
      return pick(["Ada", "Lin", "Kenji", "Maya", "Sam", "Priya", "Noah", "Yuki"]) + " " + pick(["L.", "K.", "R.", "S."]);
    case "LONG_TEXT":
      return pick(LOREM);
    case "EMAIL":
      return `respondent${n}@example.com`;
    case "NUMBER":
      return rand(config.min ?? 1, config.max ?? 20);
    case "SINGLE_SELECT":
    case "DROPDOWN":
      return pick(config.options ?? [opt("a")]).value;
    case "MULTI_SELECT": {
      const options = config.options ?? [];
      const count = rand(1, Math.max(1, Math.min(options.length, 3)));
      return [...options].sort(() => Math.random() - 0.5).slice(0, count).map((o) => o.value);
    }
    case "CHECKBOX":
      return Math.random() < 0.75;
    case "RATING":
      return rand(Math.max(1, (config.maxRating ?? 5) - 3), config.maxRating ?? 5);
    case "DATE": {
      const d = new Date(Date.now() + rand(1, 60) * 86400000);
      return d.toISOString().slice(0, 10);
    }
    default:
      return null;
  }
}

async function createForm(args: {
  userId: string;
  title: string;
  description: string;
  theme: string;
  category: string | null;
  isTemplate: boolean;
  visibility: "PUBLIC" | "UNLISTED" | "UNPUBLISHED";
  fields: FieldSpec[];
}) {
  const slug = slugify(args.title);
  const [form] = await db
    .insert(formsTable)
    .values({
      userId: args.userId,
      title: args.title,
      description: args.description,
      slug,
      theme: args.theme,
      templateCategory: args.category,
      isTemplate: args.isTemplate,
      visibility: args.visibility,
      publishedAt: args.visibility === "UNPUBLISHED" ? null : new Date(),
      settings: { showProgressBar: true, closeMessage: "Thanks so much for your response!" },
    })
    .returning({ id: formsTable.id });
  const formId = form!.id;

  const fieldRows = await db
    .insert(formFieldsTable)
    .values(
      args.fields.map((spec, i) => ({
        formId,
        type: spec.type,
        label: spec.label,
        description: spec.description ?? null,
        required: spec.required ?? false,
        position: i,
        config: spec.config ?? {},
      })),
    )
    .returning({ id: formFieldsTable.id, type: formFieldsTable.type, config: formFieldsTable.config });

  return { formId, fieldRows };
}

async function generateActivity(
  formId: string,
  fieldRows: { id: string; type: FieldType; config: FieldConfig }[],
) {
  const events: { formId: string; type: "VIEW" | "START" | "SUBMIT"; createdAt: Date }[] = [];
  const responses: {
    id: string;
    formId: string;
    submittedAt: Date;
    completedAt: Date;
    metadata: { durationMs: number };
  }[] = [];
  const answers: { responseId: string; fieldId: string; value: unknown }[] = [];
  let n = 0;

  for (let d = 29; d >= 0; d -= 1) {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    base.setTime(base.getTime() - d * 86400000);
    const views = rand(3, 14);
    const starts = Math.round(views * (0.5 + Math.random() * 0.3));
    const submits = Math.round(starts * (0.4 + Math.random() * 0.4));

    const at = (h: number) => new Date(base.getTime() + h * 3600000 + rand(0, 59) * 60000);
    for (let i = 0; i < views; i += 1) events.push({ formId, type: "VIEW", createdAt: at(rand(8, 22)) });
    for (let i = 0; i < starts; i += 1) events.push({ formId, type: "START", createdAt: at(rand(8, 22)) });
    for (let i = 0; i < submits; i += 1) {
      const ts = at(rand(8, 22));
      events.push({ formId, type: "SUBMIT", createdAt: ts });
      const responseId = randomUUID();
      n += 1;
      responses.push({
        id: responseId,
        formId,
        submittedAt: ts,
        completedAt: ts,
        metadata: { durationMs: rand(9000, 120000) },
      });
      for (const field of fieldRows) {
        answers.push({ responseId, fieldId: field.id, value: fakeAnswer(field.type, field.config, n) });
      }
    }
  }

  if (events.length) await db.insert(formEventsTable).values(events);
  if (responses.length) {
    // chunk responses + answers to stay well under pg parameter limits
    for (let i = 0; i < responses.length; i += 500)
      await db.insert(responsesTable).values(responses.slice(i, i + 500));
    for (let i = 0; i < answers.length; i += 2000)
      await db.insert(answersTable).values(answers.slice(i, i + 2000) as never);
  }
  return n;
}

async function main() {
  console.log("🌱 Seeding Formcraft…");

  // Idempotent: remove existing demo + admin users (cascades to their data).
  const existing = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(inArray(usersTable.email, ["demo@formcraft.dev", "admin@formcraft.dev"]));
  if (existing.length)
    await db.delete(usersTable).where(inArray(usersTable.id, existing.map((u) => u.id)));

  const [demo] = await db
    .insert(usersTable)
    .values({
      fullName: "Mei Tanaka",
      email: "demo@formcraft.dev",
      emailVerified: true,
      passwordHash: hashPassword("demo1234"),
      role: "USER",
    })
    .returning({ id: usersTable.id });
  const [admin] = await db
    .insert(usersTable)
    .values({
      fullName: "Admin",
      email: "admin@formcraft.dev",
      emailVerified: true,
      passwordHash: hashPassword("admin1234"),
      role: "ADMIN",
    })
    .returning({ id: usersTable.id });
  const demoId = demo!.id;
  const adminId = admin!.id;
  console.log("✓ users: demo@formcraft.dev / demo1234, admin@formcraft.dev / admin1234");

  // ── Themed templates (owned by admin, public gallery) ──────────────────────
  const templates: Parameters<typeof createForm>[0][] = [
    {
      userId: adminId,
      title: "Anime Character Survey",
      description: "Tell us about your favorite anime and characters.",
      theme: "sakura",
      category: "anime",
      isTemplate: true,
      visibility: "PUBLIC",
      fields: [
        f("SHORT_TEXT", "Your favorite anime character", {}, true),
        f("SINGLE_SELECT", "Favorite genre", { options: [opt("Shonen"), opt("Shojo"), opt("Seinen"), opt("Isekai")] }, true),
        f("MULTI_SELECT", "Where do you watch?", { options: [opt("Crunchyroll"), opt("Netflix"), opt("Hulu"), opt("Other")] }),
        f("RATING", "How much do you love anime?", { maxRating: 5, ratingIcon: "heart" }, true),
        f("LONG_TEXT", "Why is it your favorite?"),
      ],
    },
    {
      userId: adminId,
      title: "Game Night RSVP",
      description: "Let us know if you're joining game night!",
      theme: "tokyo",
      category: "gaming",
      isTemplate: true,
      visibility: "PUBLIC",
      fields: [
        f("SHORT_TEXT", "Your gamertag", {}, true),
        f("SINGLE_SELECT", "Main platform", { options: [opt("PC"), opt("PS5"), opt("Xbox"), opt("Switch")] }, true),
        f("MULTI_SELECT", "Games you want to play", { options: [opt("Valorant"), opt("Mario Kart"), opt("Among Us"), opt("Smash")] }),
        f("DATE", "Which night works?", {}, true),
        f("CHECKBOX", "I'll bring snacks"),
      ],
    },
    {
      userId: adminId,
      title: "Startup Pitch Feedback",
      description: "Share quick feedback on a startup pitch.",
      theme: "ghibli",
      category: "startup",
      isTemplate: true,
      visibility: "PUBLIC",
      fields: [
        f("SHORT_TEXT", "Startup name", {}, true),
        f("SINGLE_SELECT", "Stage", { options: [opt("Idea"), opt("MVP"), opt("Growth")] }, true),
        f("RATING", "Pitch clarity", { maxRating: 5, ratingIcon: "star" }, true),
        f("LONG_TEXT", "What stood out?"),
        f("EMAIL", "Your email (optional)"),
      ],
    },
    {
      userId: adminId,
      title: "Movie Night Picker",
      description: "Help us choose tonight's movie.",
      theme: "midnight",
      category: "movies",
      isTemplate: true,
      visibility: "PUBLIC",
      fields: [
        f("SINGLE_SELECT", "Genre", { options: [opt("Action"), opt("Comedy"), opt("Sci-Fi"), opt("Horror")] }, true),
        f("MULTI_SELECT", "Snacks to grab", { options: [opt("Popcorn"), opt("Nachos"), opt("Candy"), opt("Soda")] }),
        f("RATING", "Excitement level", { maxRating: 5, ratingIcon: "star" }),
        f("SHORT_TEXT", "A must-watch you'd suggest"),
      ],
    },
    {
      userId: adminId,
      title: "Developer Survey",
      description: "A quick survey for developers.",
      theme: "manga",
      category: "tech",
      isTemplate: true,
      visibility: "PUBLIC",
      fields: [
        f("DROPDOWN", "Primary language", { options: [opt("TypeScript"), opt("Python"), opt("Go"), opt("Rust")] }, true),
        f("MULTI_SELECT", "Frameworks you use", { options: [opt("React"), opt("Next.js"), opt("Svelte"), opt("Vue")] }),
        f("NUMBER", "Years of experience", { min: 0, max: 40, integer: true }, true),
        f("RATING", "Job satisfaction", { maxRating: 5, ratingIcon: "star" }),
        f("CHECKBOX", "Open to new opportunities"),
      ],
    },
  ];

  for (const t of templates) await createForm(t);
  console.log(`✓ ${templates.length} themed templates`);

  // ── Demo's own published forms (with analytics) ────────────────────────────
  const demoForms: Parameters<typeof createForm>[0][] = [
    {
      userId: demoId,
      title: "Anime Fan Survey 2026",
      description: "Our annual community anime survey.",
      theme: "sakura",
      category: "anime",
      isTemplate: false,
      visibility: "PUBLIC",
      fields: templates[0]!.fields,
    },
    {
      userId: demoId,
      title: "Indie Game Feedback",
      description: "Tell us what you think of our latest build.",
      theme: "tokyo",
      category: "gaming",
      isTemplate: false,
      visibility: "PUBLIC",
      fields: [
        f("SHORT_TEXT", "Your handle", {}, true),
        f("RATING", "Overall rating", { maxRating: 5, ratingIcon: "star" }, true),
        f("SINGLE_SELECT", "Which build?", { options: [opt("Alpha"), opt("Beta"), opt("Release")] }, true),
        f("MULTI_SELECT", "Favorite features", { options: [opt("Combat"), opt("Story"), opt("Art"), opt("Music")] }),
        f("LONG_TEXT", "What should we improve?"),
        f("CHECKBOX", "Can we contact you for playtests?"),
      ],
    },
    {
      userId: demoId,
      title: "Product Feedback",
      description: "Help shape the product roadmap.",
      theme: "default",
      category: "startup",
      isTemplate: false,
      visibility: "PUBLIC",
      fields: [
        f("EMAIL", "Work email", {}, true),
        f("SINGLE_SELECT", "Your role", { options: [opt("Founder"), opt("Engineer"), opt("Designer"), opt("PM")] }, true),
        f("RATING", "How likely to recommend?", { maxRating: 5, ratingIcon: "heart" }, true),
        f("NUMBER", "Team size", { min: 1, max: 5000, integer: true }),
        f("LONG_TEXT", "What feature do you want most?"),
      ],
    },
    {
      userId: demoId,
      title: "Team Offsite Planning",
      description: "Draft — not yet published.",
      theme: "ghibli",
      category: null,
      isTemplate: false,
      visibility: "UNPUBLISHED",
      fields: [
        f("SHORT_TEXT", "Your name", {}, true),
        f("DATE", "Preferred dates"),
        f("MULTI_SELECT", "Activities", { options: [opt("Hiking"), opt("Cooking"), opt("Karaoke")] }),
      ],
    },
  ];

  let totalResponses = 0;
  for (const spec of demoForms) {
    const { formId, fieldRows } = await createForm(spec);
    if (spec.visibility === "PUBLIC") {
      totalResponses += await generateActivity(
        formId,
        fieldRows as { id: string; type: FieldType; config: FieldConfig }[],
      );
    }
  }
  console.log(`✓ ${demoForms.length} demo forms with ~${totalResponses} responses + 30 days of analytics`);
  console.log("🌱 Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

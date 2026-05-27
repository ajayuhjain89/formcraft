// Hermetic test environment. Each variable here matches a zod schema that
// services / database / logger validate at import-time. None of the values
// are real — the tests that need real values mock at the call-site.
//
// Vitest sets `NODE_ENV=test` by default, but the zod schemas in this repo
// only accept "development" or "prod" — so we always override to "development"
// here regardless of what Vitest provided.
process.env.NODE_ENV = "development";
process.env.APP_SECRET ??= "vitest-only-secret-not-used-anywhere-32chars";
process.env.DATABASE_URL ??= "postgres://test:test@localhost:5432/test";

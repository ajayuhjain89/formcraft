<!--
Thanks for opening a PR! Keep the body short and honest. Reviewers will
read what's here first. If you're unsure about anything, ship a draft —
that's what they're for.
-->

## What

<!-- One sentence on what this PR changes. -->

## Why

<!-- One sentence on the user-facing or operational reason. -->

## How tested

- [ ] `pnpm turbo check-types lint test build` passes locally
- [ ] Verified the changed surface in the browser / via curl / via the runner — name the path
- [ ] Added or extended a test for the new behavior (if behavior changed)

## Risk

<!--
Anything reviewers should look at extra carefully — DB migrations, security
boundaries, auth flows, anything load-bearing for a deploy.
-->

## Screenshots / clips

<!-- If the change is visual, drop one in. Before/after preferred. -->

## Checklist

- [ ] No new env vars (or they're documented in `.env.example` and `turbo.json`)
- [ ] No new third-party dep without justification in the description
- [ ] Migrations checked in via `pnpm db:generate` (and the diff is in the PR)
- [ ] Considered the failure path (what happens if the network drops, the DB is down, the user is offline)

# Build context MUST be the repository root (the API bundles workspace packages).
# Railway: set "Dockerfile Path" = apps/api/Dockerfile, Root Directory = repo root.

FROM node:22-slim AS builder
RUN corepack enable
WORKDIR /app

# Install workspace dependencies, then build only the API (tsup bundles @repo/* source).
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build --filter=@repo/api

FROM node:22-slim AS runner
RUN corepack enable
# wget is used by the HEALTHCHECK below; tini reaps zombies and forwards
# SIGTERM to the Node process so our graceful-shutdown handler runs.
RUN apt-get update && apt-get install -y --no-install-recommends wget tini \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NODE_ENV=prod
ENV PORT=8000

# Copy the installed workspace + built API output.
COPY --from=builder /app /app

# Run as a non-root user so a compromised process can't escalate within
# the container. The Node base image ships a `node` user we can reuse.
USER node

EXPOSE 8000

# Readiness probe hits /ready (DB-aware). The Node process exits cleanly
# on SIGTERM thanks to tini + our shutdown handler in apps/api/src/index.ts.
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:8000/ready || exit 1

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["sh", "apps/api/docker-entrypoint.sh"]

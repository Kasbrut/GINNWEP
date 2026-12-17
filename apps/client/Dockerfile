# ---- base ----
FROM node:24.8.0-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.5.3 --activate
WORKDIR /repo

# ---- deps (install full workspace; needed because app imports @repo/* source) ----
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
# Copy every workspace manifest so pnpm can resolve the graph with cache hits.
COPY apps/client/package.json apps/client/
COPY apps/admin/package.json apps/admin/
COPY packages/ packages/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

# ---- build ----
FROM deps AS build
COPY . .
# Build only the client app (turbo will build its workspace deps via ^build).
RUN pnpm --filter @repo/client run build:ssr-all

# ---- runtime ----
FROM base AS runtime
ENV NODE_ENV=production APP=client PORT=3000 HOST=0.0.0.0
# Bring the installed node_modules graph + built app. Simplest correct approach:
COPY --from=build /repo /repo
EXPOSE 3000
CMD ["node", "scripts/serve-ssr.mjs"]

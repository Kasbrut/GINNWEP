# syntax=docker/dockerfile:1.7
FROM node:24.8.0-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.5.3 --activate
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/client/package.json apps/client/
COPY apps/admin/package.json apps/admin/
COPY packages/ packages/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS build
ARG APP
ARG BUILD_SCRIPT=build:ssr-all
ARG VITE_API_ENDPOINT=""
ENV VITE_API_ENDPOINT=${VITE_API_ENDPOINT}
COPY . .
RUN CI=false NODE_OPTIONS=--max_old_space_size=4096 pnpm --filter @repo/${APP} run ${BUILD_SCRIPT}

FROM base AS runtime
ARG APP
ENV NODE_ENV=production APP=${APP} PORT=3000 HOST=0.0.0.0
COPY --from=build /repo /repo
EXPOSE 3000
CMD ["node", "scripts/serve-ssr.mjs"]

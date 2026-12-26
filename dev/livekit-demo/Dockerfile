# syntax=docker/dockerfile:1

# ── Stage 1: Base ─────────────────────────────────────────────────────────────
FROM node:24-alpine AS base
WORKDIR /app

RUN apk add --no-cache libc6-compat
RUN npm install -g pnpm@10

# ── Stage 2: Dependencies ────────────────────────────────────────────────────
FROM base AS deps
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./

COPY plugins/ai/package.json ./plugins/ai/
COPY plugins/asaas/package.json ./plugins/asaas/
COPY plugins/categorization/package.json ./plugins/categorization/
COPY plugins/frontend-editor/package.json ./plugins/frontend-editor/
COPY plugins/gamification/package.json ./plugins/gamification/
COPY plugins/livekit/package.json ./plugins/livekit/
COPY plugins/marketing/package.json ./plugins/marketing/
COPY plugins/multisites/package.json ./plugins/multisites/
COPY plugins/realtime/package.json ./plugins/realtime/
COPY plugins/social/package.json ./plugins/social/
COPY packages/create-asaas-app/package.json ./packages/create-asaas-app/
COPY packages/locale-utils/package.json ./packages/locale-utils/
COPY packages/ui/package.json ./packages/ui/
COPY dev/asaas-demo/package.json ./dev/asaas-demo/
COPY dev/livekit-demo/package.json ./dev/livekit-demo/
COPY dev/multisites-hub/package.json ./dev/multisites-hub/

ENV MONGOMS_DISABLE_POSTINSTALL=1
# Install only @asaas/livekit-demo and its workspace dependencies using frozen lockfile
RUN pnpm install --frozen-lockfile --filter @asaas/livekit-demo...

# ── Stage 3: Builder ─────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.json ./
COPY scripts ./scripts
COPY plugins ./plugins
COPY packages/locale-utils ./packages/locale-utils
COPY packages/ui ./packages/ui
COPY dev/livekit-demo ./dev/livekit-demo

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/plugins/ai/node_modules ./plugins/ai/node_modules
COPY --from=deps /app/plugins/asaas/node_modules ./plugins/asaas/node_modules
COPY --from=deps /app/plugins/categorization/node_modules ./plugins/categorization/node_modules
COPY --from=deps /app/plugins/frontend-editor/node_modules ./plugins/frontend-editor/node_modules
COPY --from=deps /app/plugins/gamification/node_modules ./plugins/gamification/node_modules
COPY --from=deps /app/plugins/livekit/node_modules ./plugins/livekit/node_modules
COPY --from=deps /app/plugins/marketing/node_modules ./plugins/marketing/node_modules
COPY --from=deps /app/plugins/multisites/node_modules ./plugins/multisites/node_modules
COPY --from=deps /app/plugins/realtime/node_modules ./plugins/realtime/node_modules
COPY --from=deps /app/plugins/social/node_modules ./plugins/social/node_modules
COPY --from=deps /app/packages/locale-utils/node_modules ./packages/locale-utils/node_modules
COPY --from=deps /app/packages/ui/node_modules ./packages/ui/node_modules
COPY --from=deps /app/dev/livekit-demo/node_modules ./dev/livekit-demo/node_modules

ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL:-mongodb://127.0.0.1:27017/build_placeholder}

ARG PAYLOAD_SECRET
ENV PAYLOAD_SECRET=${PAYLOAD_SECRET:-build_placeholder_secret_32_characters_min}

ARG NEXT_PUBLIC_SERVER_URL
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL:-http://localhost:3050}

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN --mount=type=bind,target=/build-context \
    if [ -f /build-context/.env ] && [ ! -f /app/dev/livekit-demo/.env ]; then cp /build-context/.env /app/dev/livekit-demo/.env; fi

RUN pnpm --filter @bunyaan/payload-social build
RUN pnpm --filter @bunyaan/payload-livekit build
RUN pnpm --filter @asaas/livekit-demo build

# ── Stage 4: Production Runner ────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3050
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/turbo.json ./turbo.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/plugins ./plugins
COPY --from=builder /app/packages/locale-utils ./packages/locale-utils
COPY --from=builder /app/packages/ui ./packages/ui
COPY --from=builder /app/dev/livekit-demo ./dev/livekit-demo

RUN chown -R nextjs:nodejs /app

USER nextjs

EXPOSE 3050

CMD ["sh", "-c", "pnpm --filter @asaas/livekit-demo exec next start -p ${PORT:-3050} -H 0.0.0.0"]

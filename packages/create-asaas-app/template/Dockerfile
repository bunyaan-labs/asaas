# syntax=docker/dockerfile:1

# ── Stage 1: Base ─────────────────────────────────────────────────────────────
FROM node:24-alpine AS base
WORKDIR /app

# Install libc6-compat for compatibility with native binary modules (e.g. sharp)
RUN apk add --no-cache libc6-compat

# Install pnpm v10 globally to avoid Corepack runtime downloads
RUN npm install -g pnpm@10

# ── Stage 2: Dependencies ────────────────────────────────────────────────────
FROM base AS deps
WORKDIR /app

# Copy package manifests and any present lockfile
COPY package.json pnpm-lock.yaml* package-lock.json* yarn.lock* ./

# Skip mongodb-memory-server binary download on Alpine (not needed in production Docker builds)
ENV MONGOMS_DISABLE_POSTINSTALL=1

# Install dependencies using whichever lockfile is present
RUN \
  if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f yarn.lock ]; then corepack enable && yarn install --frozen-lockfile; \
  else pnpm install; \
  fi

# ── Stage 3: Builder ─────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# ── Build Environment & Safe Fallbacks ────────────────────────────────────────
# Safe fallbacks ensure `next build` succeeds even if no build args or .env exist.
ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL:-mongodb://127.0.0.1:27017/build_placeholder}

ARG PAYLOAD_SECRET
ENV PAYLOAD_SECRET=${PAYLOAD_SECRET:-build_placeholder_secret_32_characters_min}

ARG BETTER_AUTH_SECRET
ENV BETTER_AUTH_SECRET=${BETTER_AUTH_SECRET:-build_placeholder_auth_secret_32_chars_min}

ARG NEXT_PUBLIC_SERVER_URL
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL:-http://localhost:3030}

ARG NEXT_PUBLIC_S3_URL
ENV NEXT_PUBLIC_S3_URL=${NEXT_PUBLIC_S3_URL}

ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY}

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

# ── Stage 4: Production Runner ────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--no-deprecation"
ENV PORT=3030
ENV HOSTNAME="0.0.0.0"

# Create a non-root system user for runtime security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy runtime manifest, dependencies, Next.js build output, static assets, and seed/config files
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/redirects.ts ./redirects.ts
COPY --from=builder /app/register-css.mjs ./register-css.mjs
COPY --from=builder /app/css-loader.mjs ./css-loader.mjs
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/src ./src

# Ensure local upload directory exists and belongs to the non-root user
RUN mkdir -p /app/public/media && chown -R nextjs:nodejs /app

USER nextjs

EXPOSE 3030

# Start Next.js using the runtime PORT (defaults to 3030)
CMD ["sh", "-c", "./node_modules/.bin/next start -p ${PORT:-3030} -H 0.0.0.0"]

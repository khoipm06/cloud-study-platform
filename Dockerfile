FROM node:22-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate

FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
ENV APP_RUNTIME=aws
RUN pnpm build:aws && pnpm exec esbuild scripts/background-worker.mjs --bundle --platform=node --format=esm --outfile=build/background-worker.mjs

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production APP_RUNTIME=aws HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/build ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/db/postgres/migrations ./db/postgres/migrations
COPY --from=builder --chown=nextjs:nodejs /app/certs ./certs
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["env", "HOSTNAME=0.0.0.0", "node", "server.js"]

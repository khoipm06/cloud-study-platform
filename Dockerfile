FROM node:22-bookworm-slim AS base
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

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production APP_RUNTIME=aws HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY scripts/document-requirements.txt /tmp/document-requirements.txt
RUN apt-get -qq update \
    && apt-get -qq install --no-install-recommends -y ca-certificates wget python3-venv poppler-utils tesseract-ocr tesseract-ocr-eng tesseract-ocr-vie \
    && python3 -m venv /opt/document-tools \
    && /opt/document-tools/bin/pip install --no-cache-dir --require-hashes -r /tmp/document-requirements.txt \
    && find /var/lib/apt/lists -type f -delete \
    && groupadd --gid 1001 nodejs \
    && useradd --uid 1001 --gid nodejs --no-create-home nextjs
ENV DOCUMENT_PYTHON=/opt/document-tools/bin/python
COPY --chown=nextjs:nodejs scripts/convert-document.py ./scripts/convert-document.py
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/build ./scripts
COPY --from=builder --chown=nextjs:nodejs /app/db/postgres/migrations ./db/postgres/migrations
COPY --from=builder --chown=nextjs:nodejs /app/certs ./certs
USER nextjs
RUN --mount=type=bind,source=tests/document-converter.py,target=/tmp/document-converter.py /opt/document-tools/bin/python /tmp/document-converter.py
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["env", "HOSTNAME=0.0.0.0", "node", "server.js"]

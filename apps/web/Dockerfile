# Dependencies are installed with Bun (the repo's package manager), but Next.js
# builds and runs on Node: under the Bun runtime `next build` fails while
# collecting page data.

# --- install (cached while lockfile is unchanged) ---
FROM oven/bun:1.3.11 AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/engine/package.json packages/engine/package.json
COPY scripts scripts
RUN bun install --frozen-lockfile --linker=hoisted

# --- build engine + web on Node ---
FROM node:22-slim AS build
WORKDIR /app
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api
ARG NEXT_PUBLIC_RISK_FREE_RATE=0.065
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_PUBLIC_RISK_FREE_RATE=${NEXT_PUBLIC_RISK_FREE_RATE}
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.base.json ./
COPY packages/engine packages/engine
COPY apps/web apps/web
RUN node node_modules/typescript/bin/tsc -p packages/engine/tsconfig.build.json \
 && cd apps/web && node ../../node_modules/next/dist/bin/next build --webpack

# --- runtime ---
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/engine/dist ./packages/engine/dist
COPY --from=build /app/packages/engine/package.json ./packages/engine/package.json
COPY --from=build /app/apps/web/package.json ./apps/web/package.json
COPY --from=build /app/apps/web/next.config.ts ./apps/web/next.config.ts
COPY --from=build /app/apps/web/.next ./apps/web/.next
COPY --from=build /app/apps/web/public ./apps/web/public
EXPOSE 3000
WORKDIR /app/apps/web
CMD ["node", "../../node_modules/next/dist/bin/next", "start", "-p", "3000"]

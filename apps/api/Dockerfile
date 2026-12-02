# --- install (cached while lockfile is unchanged) ---
FROM oven/bun:1.3.11 AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/engine/package.json packages/engine/package.json
COPY scripts scripts
RUN bun install --frozen-lockfile --linker=hoisted

# --- build engine + api ---
FROM deps AS build
WORKDIR /app
COPY tsconfig.base.json ./
COPY packages/engine packages/engine
COPY apps/api apps/api
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" bun run prisma:generate \
 && bun run build:engine && bun run build:api

# --- runtime ---
FROM oven/bun:1.3.11-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/engine/dist ./packages/engine/dist
COPY --from=build /app/packages/engine/package.json ./packages/engine/package.json
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY --from=build /app/apps/api/seed ./apps/api/seed
EXPOSE 4000
# Apply pending migrations, then start. The demo user + sample chain are seeded on boot.
CMD ["sh", "-c", "cd apps/api && bun ../../node_modules/prisma/build/index.js migrate deploy && cd /app && bun apps/api/dist/main.js"]

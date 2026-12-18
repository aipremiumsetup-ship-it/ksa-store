# Production image for the Medusa backend (api.ksa-enterprises.com).
# Railway finds this file at the repo root and builds it automatically; no other config needed.
# The static storefront (apps/storefront-html) is hosted separately and is not part of this image.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY apps/backend/package.json apps/backend/
RUN npm ci --no-audit --no-fund
COPY apps/backend apps/backend
RUN cd apps/backend && npx medusa build \
 && cd /app && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
ENV NODE_ENV=production MEDUSA_DISABLE_TELEMETRY=1
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/backend/.medusa/server ./apps/backend/.medusa/server
COPY deploy/start.sh ./start.sh
RUN chmod +x ./start.sh
EXPOSE 9000
CMD ["./start.sh"]

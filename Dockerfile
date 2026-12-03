# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

# Production dependencies only. The build stage above needs the Nest CLI,
# TypeScript and tsx; the runtime does not, and shipping them was most of the
# image size and most of the CVE surface.
#
# prisma (the CLI) IS a runtime dependency here, because the migration hook runs
# `prisma migrate deploy` inside this image on every sync.
FROM node:20-alpine AS prod-deps
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && npx prisma generate

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001

# node:20-alpine already provides a `node` user at uid 1000, matching the pod's
# runAsUser. Creating another would shadow it.
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build     --chown=node:node /app/dist ./dist
COPY --from=build     --chown=node:node /app/package.json ./package.json
COPY               --chown=node:node prisma ./prisma

USER node
EXPOSE 3001

CMD ["node", "dist/main.js"]

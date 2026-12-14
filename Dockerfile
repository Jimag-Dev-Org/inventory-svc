# syntax=docker/dockerfile:1.7

# Pinned by digest so a rebuild of the same commit gets the same base. Renovate
# bumps the digest through a PR, which is where base-image changes get reviewed.
ARG NODE_IMAGE=node:24-alpine@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c

FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY tsconfig.json nest-cli.json prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src
RUN npx prisma generate && npm run build

# Schema migrations, as a separate image. The Prisma CLI and its engines are
# ~200MB the app never uses, so they live only here. Built from the same commit
# and tagged with the same version as the app image.
FROM ${NODE_IMAGE} AS migrate
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# --omit=dev still installs the CLI: it is devOptional in the lockfile (an
# optional peer of @prisma/client), so only build and test tooling is dropped.
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev \
 && apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
USER 1000:1000
CMD ["node", "node_modules/prisma/build/index.js", "migrate", "deploy"]

FROM ${NODE_IMAGE} AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
# --omit=optional too: @prisma/client lists prisma and typescript as optional
# peers, so the lockfile marks them devOptional and --omit=dev alone keeps
# them. That was ~300MB of CLI, Studio and embedded Postgres the app never loads.
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --omit=optional \
 && find node_modules/@prisma/client/runtime -name 'query_compiler_*' \
      ! -name '*postgresql*' -delete
# Prisma ships a query compiler per database (~60MB); this app only talks to
# PostgreSQL. The local container test fails if the client needs another one.

FROM ${NODE_IMAGE} AS runtime
ARG APP_VERSION=dev
ARG GIT_SHA=unknown
LABEL org.opencontainers.image.title="inventory-svc" \
      org.opencontainers.image.source="https://github.com/Jimag-Dev-Org/inventory-svc" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_SHA}"

# Patch the OS layer, then remove the package managers: nothing at runtime
# installs packages, and npm is a large share of the image's CVE findings.
RUN apk upgrade --no-cache \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3001 \
    APP_VERSION=${APP_VERSION}

# Owned by root, so the process cannot rewrite its own code even if
# compromised. The pod also mounts the root filesystem read-only.
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

# Numeric, so the kubelet can verify runAsNonRoot without resolving a name.
USER 1000:1000
EXPOSE 3001
CMD ["node", "dist/main.js"]

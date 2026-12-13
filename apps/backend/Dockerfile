# syntax=docker/dockerfile:1

# The API. The build starts from the root of the repository, because all workspaces share one
# lockfile:
#
#   docker build --file apps/backend/Dockerfile --target production .
#
# production    runs the API and nothing else
# tools         has the Prisma command line tool, for migrations
# development   builds again after every change

FROM node:24.24.0-alpine AS base
WORKDIR /app
# Prisma looks for openssl to find out which build of its migration engine it needs.
RUN apk add --no-cache openssl
# npm compares the lockfile with all manifests, also when it installs only some of the workspaces.
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
COPY tests/e2e/package.json tests/e2e/


FROM base AS tools
RUN --mount=type=cache,target=/root/.npm npm ci -w @obnovimo/shared -w @obnovimo/backend
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/backend apps/backend
RUN npm run build -w @obnovimo/shared && npm run build -w @obnovimo/backend
WORKDIR /app/apps/backend


FROM tools AS development
RUN mkdir -p /data/uploads
COPY --chmod=755 <<'SCRIPT' /usr/local/bin/admin
#!/bin/sh
exec node /app/apps/backend/dist/cli/admin.js "$@"
SCRIPT
WORKDIR /app
CMD ["sh", "-c", "npm run dev -w @obnovimo/shared & exec npm run dev -w @obnovimo/backend"]


FROM base AS production-dependencies
# @prisma/client names the command line tool as an optional companion. npm would therefore keep it,
# with 350 MB of its own dependencies, unless the development packages leave the manifests first.
# What remains has exactly the versions from the lockfile.
RUN --mount=type=cache,target=/root/.npm \
  npm pkg delete devDependencies -w @obnovimo/shared -w @obnovimo/backend \
  && npm install --omit=dev --omit=peer -w @obnovimo/shared -w @obnovimo/backend


FROM node:24.24.0-alpine AS production
ENV NODE_ENV=production UPLOAD_DIR=/data/uploads
# A running server has no use for package managers.
RUN rm -rf /usr/local/lib/node_modules /opt/yarn* \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
    /usr/local/bin/yarn /usr/local/bin/yarnpkg \
  && mkdir -p /data/uploads \
  && chown node:node /data/uploads
COPY --chmod=755 <<'SCRIPT' /usr/local/bin/admin
#!/bin/sh
exec node /app/apps/backend/dist/cli/admin.js "$@"
SCRIPT
WORKDIR /app
COPY --from=production-dependencies /app/node_modules node_modules
COPY --from=production-dependencies /app/packages/shared packages/shared
COPY --from=production-dependencies /app/apps/backend apps/backend
COPY --from=tools /app/packages/shared/dist packages/shared/dist
COPY --from=tools /app/apps/backend/dist apps/backend/dist
WORKDIR /app/apps/backend
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 \
  CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:4000/api/v1/health/ready"]
CMD ["node", "--enable-source-maps", "dist/main.js"]

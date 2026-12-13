# syntax=docker/dockerfile:1

# The website. The build starts from the root of the repository, because all workspaces share one
# lockfile:
#
#   docker build --file apps/frontend/Dockerfile --target production .

FROM node:26.15.0-alpine AS dependencies
WORKDIR /app
# npm compares the lockfile with all manifests, also when it installs only some of the workspaces.
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
COPY tests/e2e/package.json tests/e2e/
RUN --mount=type=cache,target=/root/.npm npm ci -w @obnovimo/shared -w @obnovimo/frontend


FROM dependencies AS sources
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/frontend apps/frontend
RUN npm run build -w @obnovimo/shared


FROM sources AS development
ENV HOST=0.0.0.0 PORT=3000
CMD ["sh", "-c", "npm run dev -w @obnovimo/shared & exec npm run dev -w @obnovimo/frontend"]


FROM sources AS build
RUN NODE_ENV=production npm run build -w @obnovimo/frontend


FROM node:26.15.0-alpine AS production
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
# A running server has no use for package managers.
RUN rm -rf /usr/local/lib/node_modules /opt/yarn* \
  /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
  /usr/local/bin/yarn /usr/local/bin/yarnpkg
WORKDIR /app
COPY --from=build /app/apps/frontend/.output ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["wget", "-qO", "/dev/null", "http://127.0.0.1:3000/healthz"]
CMD ["node", "server/index.mjs"]

# syntax=docker/dockerfile:1

# A browser for the tests, so that nothing has to be installed and every computer gets the same
# results. Used by docker-compose.e2e.yml. The version must be the one of @playwright/test.

FROM mcr.microsoft.com/playwright:v1.66.0-noble
WORKDIR /app
# npm compares the lockfile with all manifests, also when it installs only some of the workspaces.
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/backend/package.json apps/backend/
COPY apps/frontend/package.json apps/frontend/
COPY tests/e2e/package.json tests/e2e/
RUN --mount=type=cache,target=/root/.npm npm ci -w @obnovimo/shared -w @obnovimo/e2e
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
RUN npm run build -w @obnovimo/shared
# The accounts of the made-up families.
COPY apps/backend/src/cli/demo/data.ts apps/backend/src/cli/demo/
COPY tests/e2e tests/e2e
WORKDIR /app/tests/e2e
ENTRYPOINT ["npx", "playwright", "test"]

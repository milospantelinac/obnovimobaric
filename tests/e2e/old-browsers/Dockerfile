# syntax=docker/dockerfile:1

# Chromium 90 and WebKit 14.1 from early 2021, as on phones that no longer get updates. Playwright 1.8
# came with them, and only a Playwright from that time can control them. Used by
# docker-compose.e2e.yml.

FROM mcr.microsoft.com/playwright:v1.8.0-focal
ENV PLAYWRIGHT_BROWSERS_PATH=/home/pwuser/.cache/ms-playwright
WORKDIR /app
# The date takes the place of a lockfile: whatever these two need is also from that time.
RUN npm install --before=2021-03-01 --ignore-scripts --no-audit --no-fund --no-package-lock \
    playwright-core@1.8.0 postcss@8.2.6
COPY tests/e2e/fixtures/krov.jpg tests/e2e/old-browsers/*.mjs ./
ENTRYPOINT ["node", "run.mjs"]

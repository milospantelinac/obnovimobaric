# Obnovimo Barič

**Zajedno vraćamo ljudima njihov dom.**

A website where families whose homes were damaged find people and companies who can help: with building
material, professional work, machines, transport or their own hands.

- **Every family has its own project** with photographs, a description and a list of what is needed, in
  exact quantities.
- **Whoever wants to help calls the family.** Nobody needs an account for that, and nobody stands in
  between.
- **Only the family confirms what has arrived.** Until then, the site never says that help was
  delivered.

There is no money here: no donations, payments, bank accounts or advertising. The site is free, open source
and politically neutral. It is **not an official website of the state or the municipality**.

The site is in Serbian, in the Latin alphabet. The code and this documentation are in English.

## Start it on your computer

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Docker Compose, nothing else.

```powershell
docker compose up --build
```

The first time this takes several minutes. Then open:

| Address                          | What it is                                                           |
| -------------------------------- | -------------------------------------------------------------------- |
| <http://localhost:8080>          | The site, with made-up families                                      |
| <http://localhost:8025>          | Its mailbox. Every message lands here and never leaves your computer |
| <http://localhost:8080/api/docs> | All endpoints of the API                                             |

You can sign in as an administrator, as one of six families, as a donor or as a company. The addresses and
the password they share are in
[`apps/backend/src/cli/demo/data.ts`](apps/backend/src/cli/demo/data.ts).

To stop, press Ctrl+C. This also deletes the data:

```powershell
docker compose down --volumes
```

Nothing has to be configured. To use other ports or to start without made-up families, copy
`.env.example` to `.env` and change it there.

## Put it on a server

[docs/deployment.md](docs/deployment.md) goes through everything step by step: the server, the domain,
HTTPS, e-mail, the first administrator and backups. Before the public sees the site,
[some things have to be done by people](docs/deployment.md#before-the-site-becomes-public): above all, a lawyer must
read the legal texts, and somebody must take responsibility for the data.

## Documentation

| Document                                 | About                                                             |
| ---------------------------------------- | ----------------------------------------------------------------- |
| [Deployment](docs/deployment.md)         | A public server, administrators, updates, changes of the database |
| [Configuration](docs/configuration.md)   | Every setting, and how to use the platform for another place      |
| [Backups](docs/backup.md)                | What is saved, how to restore it, copies in another place         |
| [Security](docs/security.md)             | How the site is protected, and what to do if something happens    |
| [Privacy](docs/privacy.md)               | Which data is kept, for how long, and who sees it                 |
| [Moderation](docs/moderation.md)         | What administrators decide, and what they don't                   |
| [Architecture](docs/architecture.md)     | How the parts fit together, and why                               |
| [Authorization](docs/authorization.md)   | Who may do what                                                   |
| [Design system](docs/design-system.md)   | Colours, type, components and wording                             |
| [Testing](docs/testing.md)               | All tests, and which of them proves what                          |
| [Known limitations](docs/limitations.md) | What the platform can't do                                        |

## What is where

```
apps/frontend          the website: Nuxt, Vue, Tailwind CSS
apps/backend           the API: NestJS, Prisma, PostgreSQL
packages/shared        rules, texts and types that both use
infrastructure         nginx, backups, certificates and their tests
tests/e2e              tests in real browsers
docker-compose.yml         development
docker-compose.prod.yml    a public server
docker-compose.e2e.yml     the production setup with made-up data, for the browser tests
docker-compose.test.yml    a throwaway database for the API tests
```

## Working on the code

While `docker compose up` is running, changes in the source files are visible after a moment. Some
changes need more:

| After a change in                   | Do this                                           |
| ----------------------------------- | ------------------------------------------------- |
| `package.json` or a `Dockerfile`    | `docker compose up --build --force-recreate`      |
| `apps/backend/prisma/schema.prisma` | [Add a migration](#changing-the-database)         |
| `nuxt.config.ts`                    | `docker compose restart frontend`                 |
| `apps/backend/src/cli/demo`         | `docker compose down --volumes`, then start again |

### Without Docker

Faster on Windows, and needed for an editor that knows all types. Install Node.js 24.15 or newer, then:

```powershell
npm ci
```

```powershell
Copy-Item .env.example .env
```

The database is easiest to run in Docker. Any PostgreSQL 18 works too, if its address is in `.env`.

```powershell
docker compose up -d postgres
```

Create the tables and the made-up families:

```powershell
npm run build:shared; npm run build:backend; npm run db:deploy -w @obnovimo/backend; npm run db:seed -w @obnovimo/backend
```

Start the API and the website, each in its own window. The site is then at <http://localhost:3000>.

```powershell
npm run dev -w @obnovimo/backend
```

```powershell
npm run dev -w @obnovimo/frontend
```

Both follow changes in their own folder. After a change in `packages/shared`, run `npm run build:shared`. Without a mail
server, messages are printed in the window of the API.

### Changing the database

Change `apps/backend/prisma/schema.prisma`. While `docker compose up` is running, let Prisma write the migration in
a second window, and read what it wrote:

```powershell
docker compose exec -w /app/apps/backend backend npx prisma migrate dev --create-only --name add_something
```

To apply it, stop Docker Compose and start it again. Without Docker, run the same `npx` command in `apps/backend`, and then
`npm run db:deploy -w @obnovimo/backend`.

Commit the migration together with the schema. A test fails if one of them is missing. Migrations that are already
on a server are never changed, only followed by new ones.

### Tests

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm test
```

The tests of the API need a database, which lives in memory and disappears afterwards:

```powershell
docker compose -f docker-compose.test.yml up -d --wait
```

```powershell
npm run test:api
```

The browser tests start the production setup and need only Docker:

```powershell
npm run e2e:up
```

```powershell
npm run e2e:test
```

[docs/testing.md](docs/testing.md) explains how to run single tests, the checks of nginx and the one that
restores a backup.

## If something doesn't work

**A port is already in use.** Copy `.env.example` to `.env` and choose others: `WEB_PORT`, `MAIL_PORT`,
`DB_PORT`.

**Changes don't appear after `--build`.** Older versions of Docker Compose, such as 2.3, keep the old
containers. Add `--force-recreate`.

**A style is missing in development.** The stylesheet isn't rebuilt when a class is used for the first
time in a new file. Save `apps/frontend/assets/css/main.css` once.

**The browser refuses `https://localhost:8443`.** Some antivirus programs block the temporary certificate of
the test setup. The browser tests aren't affected, because their browser runs in a container.

**`npm ls` says "invalid".** Newer versions of a few indirect packages are enforced in `package.json`
(`overrides`), because the older ones have known vulnerabilities. This is intended.

## Contributing, security, license

Please read [CONTRIBUTING.md](CONTRIBUTING.md) before you change something, and
[SECURITY.md](SECURITY.md) if you have found a security problem.

The code is published under the [MIT license](LICENSE). The fonts Inter and Manrope have
[their own](apps/frontend/assets/fonts/LICENSE.md), the SIL Open Font License. All drawings were made
for this project. The photographs of the made-up families are computer drawings, not real houses.

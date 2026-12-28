# Architecture

Obnovimo Barič is a modular monolith: one Nuxt application for rendering, one NestJS
application for everything that touches data, one PostgreSQL database.

```
                       ┌──────────────────────────── Docker network ───────────────────────────┐
                       │                                                                       │
 browser ──HTTPS──▶  nginx ──  /        ──▶  frontend (Nuxt SSR, :3000)                        │
                       │                        │ server-side fetch, public data only         │
                       │                        ▼                                              │
                       ├──   /api/    ──▶  backend (NestJS, :4000) ──▶ postgres (:5432)        │
                       │                        │                                              │
                       └── X-Accel-Redirect ◀───┴──▶ uploads volume        SMTP server ◀── outbox
```

PostgreSQL, the backend and the frontend are never published to the internet. Only nginx is. On a server there are
three networks, so that each part reaches only what it needs:

| Network    | Who                                | Way out to the internet                               |
| ---------- | ---------------------------------- | ----------------------------------------------------- |
| `outside`  | nginx, backend, certificates       | Yes: nginx answers visitors, the backend sends e-mail |
| `site`     | nginx, frontend, backend           | No                                                    |
| `database` | backend, setup, backup, PostgreSQL | No                                                    |

## Who is responsible for what

| Concern                                             | Where                                 |
| --------------------------------------------------- | ------------------------------------- |
| HTML rendering, metadata, sitemap, robots, page CSP | `apps/frontend`                       |
| Business rules, authentication, authorization       | `apps/backend`                        |
| Database access                                     | `apps/backend` only, through Prisma   |
| Validation rules                                    | `packages/shared` (Zod), used by both |
| Labels, units, plural forms, status transitions     | `packages/shared`                     |
| TLS, compression, request limits, file delivery     | `infrastructure/nginx`                |

Nuxt has no business endpoints. Its only server routes are `sitemap.xml` and `robots.txt`, which read from
the REST API, and a health check for Docker.

Public pages are rendered on the server without cookies, so the same HTML is right for everybody. Pages behind a
login are rendered only in the browser: the Nuxt server never sees a session.

## Why one validation schema for both sides

NestJS 12 accepts any Standard Schema validator, so the Zod schemas in `packages/shared` are used
directly: `@Body({ schema: createOfferSchema })`. The frontend runs the same schema before it sends
the form. A family therefore sees the same Serbian message whether the browser or the server caught
the problem, and the two can't drift apart. The backend always validates; the browser check is only a
convenience.

## Backend modules

| Module           | Responsibility                                                                      |
| ---------------- | ----------------------------------------------------------------------------------- |
| `auth`           | Registration, login, rotating sessions, CSRF, e-mail verification, password reset   |
| `users`          | Profile, data export, account deletion                                              |
| `projects`       | Reconstruction projects, lifecycle, public directory, contact and consent, updates  |
| `requirements`   | Material and service needs, aggregated directories                                  |
| `categories`     | Material and service categories                                                     |
| `contributions`  | Offers of help, and confirmed deliveries with transactional quantity tracking       |
| `organizations`  | Optional company profiles                                                           |
| `providers`      | The public list of those who offer material, work or transport                      |
| `visits`         | Counts visits: country, source, device. For administrators only                     |
| `media`          | Upload validation, re-encoding, controlled file delivery                            |
| `reports`        | Abuse reports from visitors                                                         |
| `notifications`  | Transactional e-mail through a database outbox                                      |
| `reminders`      | Once a day: offers without an answer, unfinished applications, "has anything come?" |
| `statistics`     | Public figures, always counted from the database                                    |
| `administration` | Moderation, user management, audit log                                              |
| `maintenance`    | Deletes and anonymizes what is no longer needed, every hour and every night         |
| `initiative`     | Name and settlements: everything that makes this instance "Barič"                   |
| `health`         | Whether the database and the folder for photographs work                            |
| `common`         | Prisma, configuration, errors, logging, guards                                      |

## Decisions worth knowing about

**Confirmed contributions are the source of truth.** `Requirement.confirmedQuantity` exists only so
that directories can filter and sum quickly. It is never incremented. Each change locks the
row of the project, recalculates the sum from confirmed contributions and writes it in the same
transaction. A database `CHECK` constraint rejects any state in which more was confirmed than
requested, even if application code is wrong.

**One lock for each project.** Everything that changes a project, its needs, offers, photographs or
deliveries first locks the row of the project (`ProjectAccessService`). Two people who do something at the same
moment therefore do it one after the other, and there is no order of locks that could go wrong. Families have few
helpers at the same moment, so nobody notices the wait.

**The same confirmation counts once.** A phone with a bad connection sends a form twice. Each confirmation carries
a key made by the browser, and the database accepts every key only once.

**Offers never change quantities.** An offer is a message. Only the family's confirmation creates a
contribution.

**A finished project shows only what has arrived.** What nobody brought doesn't stay there as a reproach. If the
family opens the project again, the open needs are back.

**Urgent is a moderated label.** A family can ask for it and must name a defined reason. Until a
moderator agrees, the need is shown as high priority. The database refuses an `URGENT` priority
without an approval.

**Contact details live in their own table and their own endpoint.** Project responses only say whether
a contact is available. The number is returned by a separate, rate-limited `POST` that is never cached
and never rendered into HTML. Withdrawing consent deletes the number from that table, so there is
nothing left to leak from a cache or an export of the public data.

**E-mail goes through an outbox.** The message is recorded in the same transaction as the event that
caused it, then sent by a worker, in the order in which things happened. After a failure it tries again after 1, 5 and
15 minutes, then after 1, 3 and 12 hours. Verification and reset tokens are generated when the message is sent, so
no usable token is ever stored. In links they stand after `#`, which browsers don't send to servers, so they don't
end up in logs either.

**Sessions are revocable immediately.** Access tokens live 15 minutes, but every authenticated request
also checks the session row. Suspending an account or signing out elsewhere takes effect at once.

**Edits to published projects are live, and flagged.** Making families wait for a moderator on each
change would turn moderators into intermediaries. Edits are published immediately and the project
appears in the "changed after review" queue.

**Photographs are never served as files.** The API decides for each request who may see one, and then
lets nginx send it (`X-Accel-Redirect`). A photograph of a hidden project is out of reach at once.

**The log of decisions keeps numbers, not names.** The names that administrators see there are looked up when
somebody reads it. When an account is erased, its name disappears from the log without changing the log.

**What people type before the scripts arrive isn't lost.** On a slow phone the form is visible long before it
works. A small script at the beginning of the page remembers what was typed and pressed, and hands it over
(`build/early-script.mjs`, `plugins/early-input.client.ts`).

**Errors say nothing about the inside.** Visitors get a sentence and a number, the log gets the cause with the same
number.

**Nothing in the business logic says "Barič".** The initiative, its settlements and the grammar of the
place name are data and configuration. See [another place](configuration.md#another-place).

## Request path and correlation

nginx creates a request ID, which travels as `X-Request-Id` through Nuxt and NestJS, into the
structured logs, the audit log and every error response. A family can read that ID to support, and it
leads straight to the matching log line.

## Error format

Every API error has the same shape:

```json
{
  "statusCode": 409,
  "code": "QUANTITY_EXCEEDS_REMAINING",
  "message": "Potvrđena količina je veća od preostale. Preostalo je još 2 komada.",
  "errors": [{ "path": "quantity", "message": "Preostalo je još 2 komada." }],
  "requestId": "5f0c…"
}
```

`message` is written for the person using the site. `code` is stable and meant for code.

## The database

The tables are described in `apps/backend/prisma/schema.prisma`, with comments where the reason isn't obvious. Rules
that must hold even if the application has a mistake are in the database itself
(`migrations/20261212000100_integrity_rules`):

- never more confirmed than requested, and no quantities of zero or less
- no public phone number without the moment of the consent
- "urgent" only with an approval
- one cover for each project
- the log of decisions can be neither changed nor deleted

Migrations run before the API starts, as a container of their own (`setup`). How to write a migration is explained in the [README](../README.md#changing-the-database).

## Packages

Versions are pinned exactly, and the lockfile is committed. A few choices aren't obvious:

- **Prisma stays at 7** until version 8 is finished. `prisma@latest` may point to a preview.
- **`overrides` in `package.json`** replace old indirect packages with known vulnerabilities. `npm ls` calls them
  "invalid". Remove an entry when the package above it no longer needs it.
- **The version of `@playwright/test`** has to be the same as in `tests/e2e/Dockerfile`. Dependabot changes only
  one of them.
- The API writes one warning about `client.query()` into its log after the start. It comes from inside Prisma and means
  nothing as long as `pg` stays at version 8.

## Scaling beyond one server

One server is enough for one settlement, see [limitations.md](limitations.md#the-server). The application keeps no state
in memory except rate-limit counters and a one-minute cache of public statistics. To run several backend instances:

- move the throttler and the used solutions of the CAPTCHA to a shared store,
- put uploads on shared storage, or add an S3 implementation of `StorageService`,
- leave the scheduled jobs alone: they already take PostgreSQL advisory locks, so only one instance
  runs each job.

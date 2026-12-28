# Settings

There are three places:

1. **`.env`**: what is different on each server, such as addresses and passwords
2. **`apps/frontend/app.config.ts`**: the name of the initiative and the state of the legal texts
3. **`packages/shared/src/constants.ts`**: limits and periods that people agree to, the same everywhere

`.env` is never committed. The examples are `.env.example` for development and `.env.production.example` for a server.
After a change, run `docker compose up -d`: Docker replaces only what is affected.

## On a server

### Required

Without these, `docker compose up -d` stops and says what is missing.

| Setting             | Meaning                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `COMPOSE_FILE`      | `docker-compose.prod.yml`, so that the version for development never starts here                                    |
| `SITE_URL`          | The address people open, such as `https://obnovimo-baric.rs`. Used in links, in messages, and to refuse other sites |
| `AUTH_SECRET`       | Protects sessions. At least 32 characters. A new value signs everybody out                                          |
| `DATABASE_PASSWORD` | Password of the application for the database                                                                        |
| `POSTGRES_PASSWORD` | Password of the administrator of the database, for backups and maintenance                                          |
| `SMTP_HOST`         | Server of the e-mail service                                                                                        |
| `MAIL_FROM`         | Sender of the messages. The e-mail service has to allow this address                                                |

Make the three secrets with `openssl rand -hex 32`. Use only letters and digits for `DATABASE_PASSWORD`, because it becomes a
part of an address. The two passwords are written into the database when it is created. Changing them in `.env` later isn't
enough: see [deployment.md](deployment.md#changing-the-passwords-of-the-database).

### E-mail

| Setting         | Default | Meaning                                                    |
| --------------- | ------- | ---------------------------------------------------------- |
| `SMTP_PORT`     | `587`   | `587` with STARTTLS, or `465`                              |
| `SMTP_SECURE`   | `false` | `true` for port 465, where the connection starts encrypted |
| `SMTP_USER`     |         | Name for the e-mail service, if it needs one               |
| `SMTP_PASSWORD` |         | Password for the e-mail service                            |

### Certificate

| Setting               | Default                  | Meaning                                                                                |
| --------------------- | ------------------------ | -------------------------------------------------------------------------------------- |
| `COMPOSE_PROFILES`    |                          | `letsencrypt` gets a free certificate and renews it. Leave it out if you have your own |
| `CERTIFICATE_DOMAINS` | the one in `SITE_URL`    | All names for the certificate, separated by commas. The first is the main one          |
| `LETSENCRYPT_EMAIL`   |                          | Required for Let's Encrypt                                                             |
| `LETSENCRYPT_STAGING` | `false`                  | `true` for a trial. Browsers don't trust such a certificate                            |
| `CERTIFICATES_DIR`    | `./infrastructure/certs` | Where nginx looks for `fullchain.pem` and `privkey.pem`                                |

### Shown on the site

Whatever is empty isn't shown. Nothing is made up instead.

| Setting          | Meaning                                                                             |
| ---------------- | ----------------------------------------------------------------------------------- |
| `OPERATOR_NAME`  | Who runs the site and is responsible for personal data. The privacy policy needs it |
| `CONTACT_EMAIL`  | An address that somebody really reads. In the footer and in the legal texts         |
| `REPOSITORY_URL` | Address of the source code, if it is public                                         |

### Backups

| Setting                 | Default           | Meaning                                                                                              |
| ----------------------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| `BACKUP_DIR`            | `./backups`       | Folder on the server. See [backup.md](backup.md) for a copy in another place                         |
| `BACKUP_TIME`           | `03:00`           | Every day at this time                                                                               |
| `BACKUP_RETENTION_DAYS` | `14`              | Older ones are deleted. The privacy policy says 14, so change it there too: [privacy.md](privacy.md) |
| `TZ`                    | `Europe/Belgrade` | Time zone of `BACKUP_TIME`                                                                           |

### Rarely needed

| Setting                                                                | Default                    | Meaning                                                                                                         |
| ---------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `PHONE_REVEALS_PER_HOUR`                                               | `60`                       | How many phone numbers one IP address may open in an hour. People with the same mobile operator often share one |
| `REMINDERS_ENABLED`                                                    | `false`                    | `true` sends reminders to families every day at 10:00, 40 at most. See [privacy.md](privacy.md#reminders)       |
| `CAPTCHA_ENABLED`                                                      | `true`                     | `false` accepts forms without a solved CAPTCHA, if people ever can't send them because of it                    |
| `LOG_LEVEL`                                                            | `info`                     | `warn` for less, `debug` for more                                                                               |
| `HTTP_PORT`, `HTTPS_PORT`                                              | `80`, `443`                | Ports on the server                                                                                             |
| `BIND_ADDRESS`                                                         | `0.0.0.0`                  | `127.0.0.1` if another web server is in front                                                                   |
| `DATABASE_POOL_SIZE`                                                   | `10`                       | Connections of the API to the database                                                                          |
| `POSTGRES_MEMORY`, `BACKEND_MEMORY`, `FRONTEND_MEMORY`, `NGINX_MEMORY` | `1g`, `1g`, `512m`, `768m` | The most memory each container may use. Photographs need most of it                                             |

### What can't be set there

On purpose: limits for requests can't be turned off on a public server, and neither can demo data be turned on. The API
refuses to start with the secrets from the examples, without e-mail, or with an address that isn't HTTPS.

## On your computer

`docker compose up --build` works without `.env`. To change something, copy `.env.example`.

| Setting                                            | Default                | Meaning                                                                           |
| -------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------- |
| `WEB_PORT`, `MAIL_PORT`, `DB_PORT`                 | `8080`, `8025`, `5433` | Ports of the site, its mailbox and the database                                   |
| `DEMO_DATA`                                        | `true`                 | `false` starts without made-up families. Matters only while the database is empty |
| `RATE_LIMIT_ENABLED`                               | `false`                | `true` turns on the same limits as on a public server                             |
| `CONTACT_EMAIL`, `OPERATOR_NAME`, `REPOSITORY_URL` |                        | As on a server                                                                    |

## All settings of the API

Docker passes on only what is described above. The rest is for running without Docker, or for your own setup: add it
under `environment` of `backend` in the Compose file. `apps/backend/src/common/config/env.ts` checks everything at the start
and stops with a readable list if something is wrong.

| Setting                   | Default                       | Meaning                                                                                                           |
| ------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                | `development`                 | `production` turns on the stricter checks                                                                         |
| `PORT`                    | `4000`                        |                                                                                                                   |
| `DATABASE_URL`            | required                      | `postgresql://user:password@host:port/database`                                                                   |
| `ADDITIONAL_ORIGINS`      |                               | Other addresses whose pages may call the API, separated by commas                                                 |
| `ACCESS_TOKEN_MINUTES`    | `15`                          | How long an access token is valid                                                                                 |
| `SESSION_DAYS`            | `30`                          | After so many days without a visit somebody has to sign in again                                                  |
| `TRUST_PROXY`             | private networks              | From whom the API accepts the address of a visitor. A wrong value makes the limits useless                        |
| `UPLOAD_DIR`              | `./data/uploads`              | Folder for photographs                                                                                            |
| `MEDIA_ACCEL_REDIRECT`    | `false`                       | `true` lets nginx send the photographs after the API has allowed it                                               |
| `SWAGGER_ENABLED`         | `true`, in production `false` | Description of the API at `/api/docs`                                                                             |
| `RATE_LIMIT_ENABLED`      | `true`                        | Can't be turned off in production                                                                                 |
| `BACKGROUND_JOBS_ENABLED` | `true`                        | Sending messages and deleting what is no longer needed. Without it the promises of the privacy policy aren't kept |

The website without Docker reads `NUXT_API_URL` (default `http://localhost:4000`), `NUXT_PUBLIC_SITE_URL`
(`http://localhost:3000`), `NUXT_PUBLIC_CONTACT_EMAIL`, `NUXT_PUBLIC_OPERATOR_NAME` and `NUXT_PUBLIC_REPOSITORY_URL`.

## Legal texts

The privacy policy and the terms carry the notice that they are drafts. After a lawyer has read them, write the date into
`apps/frontend/app.config.ts` and publish the new version:

```ts
legalTexts: {
  reviewedAt: '2027-01-15',
  updatedAt: '2027-01-15',
},
```

## Another place

Nothing in the rules, in the database or in the API knows the name Barič. To help another place with its own site:

1. `apps/frontend/app.config.ts`: name, headline, and the forms of the name that Serbian needs
2. `apps/backend/src/cli/reference-data.ts`: name of the initiative and its settlements. This is read only when the database
   is empty. Later, change the rows in the tables `Initiative` and `Settlement`
3. `apps/frontend/public/site.webmanifest`: the name there
4. Icons and the picture for shared links, which contains the name and the headline: start the site and run
   `npm run images -w @obnovimo/frontend` (see the beginning of `apps/frontend/build/images.mjs`)
5. `SITE_URL`, `MAIL_FROM` and the other settings above

With several settlements, the forms and filters offer a choice by themselves. Causes such as floods, fires and earthquakes
are already there.

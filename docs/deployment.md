# Putting the site on a server

This takes about an hour. You need to know how to work in a terminal, but not how to program.

## What you need

- **A server** with Linux and a public IPv4 address. Two processors, 4 GB of memory and 40 GB of disk space
  are enough to start with. The memory is for building the site. Running it needs less than 1 GB.
- **A domain**, for example `obnovimo-baric.rs`.
- **An e-mail service** that accepts messages over SMTP. Without it nobody can confirm an account.
- **[Docker Engine](https://docs.docker.com/engine/install/)** with the Compose plugin on the server.
- **Another place** for copies of the backups.

## 1. Domain

Create two `A` records that point to the server: one for the domain itself and one for `www`. Don't create
an `AAAA` record. The site answers only over IPv4, for a reason explained in
[limitations.md](limitations.md#ipv6).

For the e-mail service, add the records it asks for (SPF, DKIM and DMARC). Otherwise messages end up among
spam, and people think that registration is broken.

## 2. Firewall

Open ports 80 and 443 for everybody and the one for SSH. Nothing else. The database and the two
applications have no open ports, so there is nothing to protect there.

Port 80 must stay open: Let's Encrypt checks the domain through it, and people who type the address
without `https://` are led to the right one.

## 3. Settings

```sh
git clone <address of the repository> obnovimo
cd obnovimo
cp .env.production.example .env
chmod 600 .env
```

Fill in everything under "Required" in `.env`. Make each of the three secrets with its own
`openssl rand -hex 32`. `.env` never belongs in Git.

[configuration.md](configuration.md) explains every setting.

## 4. Start

```sh
docker compose up -d --build
```

This builds the site, creates the database, starts everything and asks Let's Encrypt for a certificate.
For the first minute or two, browsers warn about a temporary certificate. Then check:

```sh
docker compose ps
docker compose logs certbot nginx
```

All containers should be `healthy`, apart from two: `certbot` has no check of its own, and `setup` did its
work and stopped. The log of nginx says `certificate: in use until …`.

If there is no certificate, the domain usually doesn't point to this server yet, or port 80 is closed.
certbot tries again every hour. While you are trying things out, set `LETSENCRYPT_STAGING=true`, because
Let's Encrypt blocks a domain for a while after several failed attempts.

## 5. The first administrator

Administrators are created only on the server, never on the website:

```sh
docker compose exec backend admin create --email ime@primer.rs --name "Ime"
```

The command asks for a password and doesn't show it. Use a personal address for each administrator, not a
shared one: the log of decisions shows who decided.

| Command                                              | What it does                          |
| ---------------------------------------------------- | ------------------------------------- |
| `docker compose exec backend admin list`             | Shows all administrators              |
| `docker compose exec backend admin revoke --email …` | Takes the rights away, signs them out |

An administrator can't own a project or an organization. Somebody who looks after the site and also needs
help for their own house uses two accounts. An account that somebody registered but never confirmed can't become an
administrator, because it isn't known who chose its password.

Then try everything once: register with another address, confirm the message, create a project and approve
it. Delete that account afterwards.

## Before the site becomes public

Some things can't be done by a program:

1. **A lawyer must read the legal texts**: the privacy policy, the terms of use and the sentences that people
   agree to (`packages/shared/src/consents.ts`). They are drafts, and the pages say so. After the review,
   set the date in `apps/frontend/app.config.ts` (`legalTexts.reviewedAt`) and the notice disappears. What
   the lawyer should look at is in [privacy.md](privacy.md#for-the-legal-review).
2. **Somebody must be responsible for the data**, and the law requires that this person or organization is
   named. Fill in `OPERATOR_NAME` and `CONTACT_EMAIL`.
3. **At least two people should be administrators**, so that projects don't wait and somebody can step in.
   [moderation.md](moderation.md) explains their work.
4. **Copies of the backups must go to another place**, see [backup.md](backup.md#a-copy-in-another-place).
   Restore one before you need it.

Made-up families can't get onto a public server: the command that creates them refuses to run there.

## New versions

```sh
docker compose exec backup backup create
git pull
docker compose up -d --build
docker image prune --force
```

The site is away for about a minute, and visitors see a short notice. Older versions of Docker Compose, such as
2.3, don't notice that the images are new. With those, add `--force-recreate`.

Changes of the database are applied by the `setup` container before the new version starts. If one fails, the
new version doesn't start and `docker compose logs setup` says why.

To go back, check out the previous version in Git and run the same command. If the new version has
changed the database, also restore the backup from before.

Read `.env.production.example` after an update. New settings are optional unless it says otherwise.

## Keeping an eye on it

- `docker compose ps` shows whether everything is `healthy`. `backup` becomes `unhealthy` if there has been
  no tested backup for 26 hours.
- `https://<domain>/healthz` answers `200` as long as the website works, and
  `https://<domain>/api/v1/health/ready` as long as the API reaches the database. Have a monitoring service
  open both and tell you when they don't.
- `docker compose logs --since 1h backend` shows the log of the API. Every error message for users
  contains a code, and the same code stands in that log as `requestId` and in the one of nginx.
- E-mail that couldn't be sent shows up on the first page of the administration.
- Keep the server itself up to date, for example with `unattended-upgrades`.
- `npm run audit:deps` reports known vulnerabilities. On GitHub this also runs every week.

## Programs in the statistics

Many programs pretend to be browsers and would be counted as visitors. Most of them run in large data centers. This
command writes a list of those addresses, and nginx then leaves their visits out of the statistics. They can still open
the site.

```sh
python3 -I infrastructure/scripts/datacenters.py
docker compose exec nginx nginx -s reload
```

The addresses change, so repeat both once a week, for example with a systemd timer. Somebody who uses a VPN may be left
out as well. Without the list, every visit is counted.

## Your own certificate

Delete the line `COMPOSE_PROFILES=letsencrypt` from `.env`. Put the files into `infrastructure/certs` as
`fullchain.pem` (with all intermediate certificates) and `privkey.pem`. nginx runs as user 101 and must be
able to read them:

```sh
sudo chown 101:101 infrastructure/certs/*.pem
sudo chmod 400 infrastructure/certs/privkey.pem
```

A new certificate is noticed within a minute, without a restart.

## Changing the passwords of the database

The database keeps them since it was created. Changing only `.env` would lock the API out. Make two new ones with
`openssl rand -hex 32`, because other characters could break the address of the database. First change them in the
database:

```sh
docker compose exec postgres psql --username postgres
```

```
\password obnovimo
\password postgres
\quit
```

Then write the same ones into `.env` (`obnovimo` is `DATABASE_PASSWORD`, `postgres` is `POSTGRES_PASSWORD`) and
run `docker compose up -d`.

## A new major version of PostgreSQL

Small updates (18.7 to 18.8) need nothing but the usual steps. For a new major version, the data has to be
moved:

1. Make a backup, and copy it to another place.
2. Change the version in `docker-compose.prod.yml` and in `infrastructure/backup/Dockerfile`. Both must be the
   same.
3. Run `docker compose up -d --build`. The new version starts with an empty database next to the old one.
4. Restore the backup as on [a new server](backup.md#a-new-server).

## Behind another web server

The setup expects visitors to reach it directly. If another proxy stands in front, all visitors seem to
have the same address and share the same limits. Then nginx must learn to trust that proxy. Add its address
to `infrastructure/nginx/nginx.conf`, after `server_tokens off;`:

```nginx
set_real_ip_from 10.0.0.5;
real_ip_header X-Forwarded-For;
```

Never trust that header from everybody, because then anybody could get around the limits.

# Backups

Every night at 03:00 the `backup` container saves the database and all photographs, and then **proves that
the backup works**: it restores the database into an empty one and compares the number of rows and a
checksum of every table. Only then are backups older than 14 days removed. So there is always at least one
that has passed the test.

Backups are kept in the folder `backups` (`BACKUP_DIR`). Each one has its own folder, named after the time
in UTC:

```
2026-12-13T02-00-07Z/
  database.dump     everything in the database
  rows.txt          number of rows and checksum for each table
  uploads/          the photographs
  SHA256SUMS        checksums of the first two files
  verified          exists if the backup has passed the test
```

Photographs that were already in the previous backup are hard links to it, so fourteen backups need hardly
more space than one.

`.env` isn't part of a backup, because it holds the passwords. **Keep a copy of it in a password manager.**

## Commands

```sh
docker compose exec backup backup create      # one right now, for example before an update
docker compose exec backup backup list
docker compose exec backup backup verify      # tests the newest one again
```

If `docker compose ps` shows `backup` as `unhealthy`, there has been no tested backup for 26 hours.
`docker compose logs backup` says why. The most common reason is a full disk.

## Restoring

On the server, in the folder of the project:

```sh
sh infrastructure/scripts/restore.sh                          # shows the backups
sh infrastructure/scripts/restore.sh 2026-12-13T02-00-07Z     # restores one
```

What happens:

1. The site stops. Visitors read that it will be back soon.
2. The present state is saved as one more backup. If this was a mistake, restore that one.
3. The backup is restored next to the present database and compared. If anything is wrong, nothing has
   changed and the site starts again as it was.
4. The restored database takes the place of the old one in a single step. Photographs that are missing
   are copied back.
5. The site starts. Everybody has to sign in again.

### What isn't undone

Restoring is like a journey into the past, and since then somebody may have withdrawn something. Therefore
these things are taken over from the present database:

- Accounts that were erased since then are erased again, within an hour. Until then they aren't public.
- Accounts that were suspended or asked to be deleted stay that way, and changed passwords stay changed.
- Phone numbers that were withdrawn stay hidden.
- Projects that were hidden by the family or by an administrator stay hidden.
- Photographs and posts that were deleted or hidden stay deleted or hidden.
- Organizations that withdrew their consent aren't named.
- Offers on the public list that were deleted or hidden after the backup stay deleted or hidden.

If an administrator removed a part of a text since the backup was made, that part stands in the backup again.
The project is suspended until an administrator has removed it once more.

Two options change this:

- `--as-it-was` brings back exactly what the backup contains, also what was withdrawn. This is only right if
  those things were lost by mistake, because that loss is the reason for restoring.
- `--without-safety-copy` skips step 2, for a database that can't be read any more.

Corrected texts and deliveries that were confirmed after the backup was made are lost. Tell families if you had to
restore something, so that they can check their project.

## A copy in another place

A backup on the same server doesn't help if the server is lost. Send the newest one to another place every
night, about an hour after it was made. It contains phone numbers, e-mail addresses and messages, so it must
be **encrypted** there.

[restic](https://restic.net) encrypts and stores each photograph only once. Prepare the other place, once and as root:

```sh
(umask 077 && openssl rand -hex 32 > /root/restic-password)
export RESTIC_PASSWORD_FILE=/root/restic-password
restic --repo sftp:user@elsewhere:/obnovimo init
```

**Keep this password in your password manager too.** Without it, nobody can ever read the copies again. Then, every night,
as root in the folder of the project:

```sh
export RESTIC_PASSWORD_FILE=/root/restic-password
newest="$(ls backups | tail -n 1)"
restic --repo sftp:user@elsewhere:/obnovimo backup "backups/$newest"
restic --repo sftp:user@elsewhere:/obnovimo forget --group-by host --keep-within 14d --prune
```

The privacy policy promises that backups are deleted after 14 days. This also goes for copies, and the last
line takes care of it.

Whoever can sign in to the server shouldn't be able to delete the copies. Many storage services have a
setting for that, such as "append only" or "object lock". The last line must then run on another computer, which is
allowed to delete.

## A new server

1. Install the site there as described in [deployment.md](deployment.md), with the old `.env`. Wait until all
   containers are healthy.
2. Copy the folder of the newest backup into `backups` on the new server. Its files must belong to the user
   with the number 1000: `sudo chown -R 1000:1000 backups`.
3. Run `sh infrastructure/scripts/restore.sh` with the name of that backup.

The empty database of the new server doesn't know what was withdrawn after the backup was made. If somebody
had their account erased in the last hours before the accident, this has to be repeated by hand.

## Is this tested?

Yes. `npm run e2e:restore` destroys data of a test site on purpose, restores it and compares the result,
including everything under "What isn't undone". GitHub runs it for every change. It never touches a real
site.

Still, restore a backup on a second server once, before the site becomes public. Then somebody knows how it
is done, and that the copies in the other place are complete.

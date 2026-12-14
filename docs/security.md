# Security

What could go wrong here isn't about money. It is a family's phone number in the wrong hands, a photograph
of children that can't be taken back, or somebody who pretends that help has arrived. The protections are
chosen for that.

## On the server

The setup in `docker-compose.prod.yml` takes care of most things. What remains for you is in
[deployment.md](deployment.md), above all: a firewall with only ports 80, 443 and SSH, sign-in over SSH only
with a key, updates of the operating system, and `.env` readable only for its owner.

- **Only nginx has open ports.** The database and the two applications are in networks without a way in. The
  database and the website also have no way out.
- **No container runs as root.** They can't write to their own files, can't gain new rights, and each has a
  limit for memory and processes. Two of them start as root, because they hand over files, and give it up
  or keep only the few rights they need for that.
- **The API has its own database user**, without rights over the server or other databases.
- **The API refuses to start** with the secrets from the examples, without limits, without e-mail or
  without HTTPS. Demo data can't be created in production.
- **HTTPS** with TLS 1.2 and 1.3. Browsers remember for a year to use nothing else (HSTS). Subdomains aren't
  included, because they may belong to something else.

## In the application

**Passwords** are stored with Argon2id (46 MB, two passes). At least ten characters are required, and
common passwords and the own address are refused. After several wrong attempts the account waits, longer
each time, up to 15 minutes. The answer is the same whether the account doesn't exist, the password is wrong
or the account is waiting, and it takes the same time.

**Sessions** live in cookies that scripts can't read. The access token is valid for 15 minutes, and its
session is checked in the database for every request, so signing out, a suspension or a new password take
effect at once. The refresh token works once. If an old one comes back later, somebody has a copy, and the
session ends. In the settings of the account everybody sees their devices and can sign them out.

**Requests from other sites** are refused twice: by their origin, and by a token that is bound to the session.

**Who may do what** is decided in the API for every request, see [authorization.md](authorization.md). What
belongs to somebody else can't be told apart from what doesn't exist.

**Input** is checked by the same rules in the browser and in the API. All queries have parameters. Text
written by people is always shown as text, never as HTML. If a script got into a page all the same, the
Content-Security-Policy would stop it: only scripts with a number that is different for each response
run, and nothing is loaded from other sites.

**Photographs** are recognized by their contents, not by their name, then decoded and encoded again.
Nothing of the original file remains except the picture. That removes the place where it was taken and
anything hidden in the file. Files get random names, can't be opened without asking the API, and are never
executed. A photograph of a hidden project is out of reach at once.

**Phone numbers** aren't in pages, lists, search results or structured data. They have their own address,
which answers only when somebody presses "Pozovi" or "Prikaži broj", never gets cached and is limited to 60
numbers an hour per IP address. When a family withdraws its consent, the number is deleted from that place,
not only hidden.

**Offers of help** follow the same rule: the number has its own address and the same limit. It disappears when the owner pauses or
deletes the offer. An administrator reads every offer before it becomes public.

**Logs** contain no bodies of requests, cookies, search terms or full IP addresses. The table of visits does contain whole
addresses, because the statistics show them. Only administrators can read it, and visits are deleted after 90 days.

**Administrators** are created only on the server, so a stolen session can't create more. They can't confirm
deliveries, read offers or publish a number. Everything they decide is in a log that can't be changed on the
website.

### Deliberate decisions

**The site says openly that an address already has an account.** Many sites answer "we have sent you a
message" in both cases. Here, many people are older and upset, and may not remember that a neighbour
registered them. Not telling them would lock them out. The price is that somebody can find out whether an
address is registered. Registration is therefore limited to 20 attempts an hour per IP address, and "I forgot
my password" doesn't say anything.

**Visitors don't need an account to see a number.** An account would stop more helpers than scrapers. The text
to which families agree says clearly that anybody can copy the number.

**The CAPTCHA is our own.** The usual ones send visitors' data to another company and stop people who don't see
well. Here the browser gets a small calculation from our server as soon as somebody touches a form, and the API accepts
a form only with its result (`apps/backend/src/captcha`). Each result is valid once, for ten minutes. People have
nothing to click or to read. It stops simple programs and makes thousands of requests expensive. **It can't tell a
person from a program that controls a real browser**, so the limits, the hidden field that only programs fill in, and the
administrators who read every project before it is published are still needed. Search and filters have no CAPTCHA: they
send nothing and have to work without scripts.

### What the limits can't do

They slow down whoever collects numbers. **They can't prevent it.** Somebody with many addresses gets more
numbers, and the site never claims anything else.

The limits are per IP address, and mobile operators put hundreds of people behind one. So they are generous. If
somebody abuses the site, lower `PHONE_REVEALS_PER_HOUR` for a while.

## If something happens

**Somebody's session or password was stolen.** An administrator suspends the account, which ends all of its
sessions. For an administrator's account: `docker compose exec backend admin revoke --email …` on the
server. Then look at the log of decisions ("Dnevnik") for what was done with it.

**All sessions must end**, for example because `.env` was seen by somebody. Write a new `AUTH_SECRET` into `.env`
and run `docker compose up -d`. Everybody has to sign in again. Change the passwords of the database and of
the e-mail service too, see [deployment.md](deployment.md#changing-the-passwords-of-the-database).

**Private information is public.** Suspend the project first: that takes effect at once, also for its
photographs. Then remove the text or the photograph and restore the project. Google and other search engines
may keep a copy for a while. [Google's tool](https://search.google.com/search-console/removals) removes it
sooner, for the owner of the domain.

**Data was stolen.** Stop the site (`docker compose stop nginx`), but don't delete anything: logs and backups
show what happened. In Serbia the Commissioner for Information of Public Importance and Personal Data
Protection must be told within 72 hours if people could be harmed, and those people too. The person named in
`OPERATOR_NAME` is responsible for that. Ask a lawyer.

**A vulnerability became known.** Dependabot opens a pull request. If the tests pass, merge it and update the
server. `npm run audit:deps` shows what is known at the moment.

## Regularly

| When          | What                                                                              |
| ------------- | --------------------------------------------------------------------------------- |
| Every week    | Merge updates and install them on the server                                      |
| Every month   | Look at the list of administrators: `docker compose exec backend admin list`      |
| Every quarter | Restore a backup on another computer                                              |
| Every year    | Let somebody from outside look at the site, and read the privacy policy once more |

# Contributing

Every kind of help is welcome: corrections of the texts, reports of what is hard to use, and code.

## What this project stays away from

Some things are left out on purpose. Changes that add them won't be accepted:

- money in any form: donations, payments, bank accounts, crowdfunding
- advertising, trackers and analytics that follow people
- anything that puts an administrator between a family and the people who help it
- rankings of donors, countdowns and pictures that play on pity
- claims that nobody has checked: that help has arrived before the family confirmed it, that damage was
  verified, or that a house is safe
- exact addresses, documents and identification numbers

## Before a pull request

[README.md](README.md) explains how to start the site and every kind of test. At least these should
pass:

```powershell
npm run format
```

```powershell
npm run typecheck
```

```powershell
npm run lint
```

```powershell
npm test
```

Changes to the API also need `npm run test:api`, and changes to what people see or click need the browser
tests. GitHub runs all of them again.

## How things are done here

- **Everything people read is in Serbian, in the Latin alphabet**, with the polite "Vi". Short sentences and
  everyday words: many readers are older, upset or on a small phone. Code, comments and documentation are
  in English.
- **A rule belongs to the API.** The website may repeat a check to answer sooner, but must never be the
  only place where it happens. Rules that protect data are also constraints in the database.
- **Every rule has a test**, and a corrected mistake gets one that would have found it.
- **What the API returns is listed field by field** in a mapper. Never return a database row as it is: that
  is how private columns leak.
- **Pages must work with a keyboard, a screen reader and large text**, and a status is never shown by colour
  alone. See [docs/design-system.md](docs/design-system.md).
- **Use only made-up people**: names like "Porodica Primer", phone numbers that begin with 060 000 and
  addresses that end with example.com. This also goes for screenshots.
- A change of the database needs a migration, see [Changing the database](README.md#changing-the-database).

Found a security problem? Please read [SECURITY.md](SECURITY.md) first.

By contributing you agree that your work is published under the [MIT license](LICENSE).

# Testing

| What                            | With                                        | Needs                                 | Takes about |
| ------------------------------- | ------------------------------------------- | ------------------------------------- | ----------- |
| Types, style, formatting        | `npm run typecheck`, `lint`, `format:check` | Nothing                               | 1 minute    |
| Rules, texts, components        | `npm test`                                  | Nothing                               | 15 seconds  |
| The API with a real database    | `npm run test:api`                          | Docker, for a throwaway database      | 1 minute    |
| The whole site in real browsers | `npm run e2e:test`                          | Docker, for the production containers | 8 minutes   |
| Phones without updates          | `npm run e2e:old`                           | The same                              | 2 minutes   |
| nginx, HTTPS, limits, rights    | `npm run e2e:server`                        | The same                              | 2 minutes   |
| Backup and restore              | `npm run e2e:restore`                       | The same                              | 3 minutes   |

GitHub runs all of this for every pull request (`.github/workflows/ci.yml`). Known vulnerabilities in packages are checked
every week and whenever the lockfile changes (`dependencies.yml`).

## The API

```powershell
docker compose -f docker-compose.test.yml up -d --wait
```

```powershell
npm run test:api
```

The database lives in memory and is empty after a restart. The tests start the real application, send real requests, and
read the messages in a test mailbox. Nothing is replaced by a fake. One file, or tests with a certain name:

```powershell
npm run test:api -- offers
```

```powershell
npm run test:api -- -t "simultaneous"
```

## The browser

This starts the **production** setup with made-up families at <https://localhost:8443>, next to a development setup
that may be running. The browsers run in a container too, so nothing has to be installed.

```powershell
npm run e2e:up
```

```powershell
npm run e2e:test
```

Every test runs four times: on a `desktop` and a `phone` with Chromium, on an `iphone` with the engine of Safari, and in
`firefox`. The pages are also checked on a `tablet`. While you work, one file on one device is enough:

```powershell
npm run e2e:test -- journey --project=phone
```

If a test fails, a picture and a recording of every step are in `tests/e2e/test-results`. Open the recording with
`npx playwright show-trace` and the path of the `trace.zip`.

After a change in the code, run `npm run e2e:up` again. At the end, this stops everything and deletes the data:

```powershell
npm run e2e:down
```

### Phones that no longer get updates

Many people use the phone they have until it breaks. The other tests don't notice when a package starts to use something that
was invented later. This one walks through the site with Chromium 90 and Safari's engine 14.1, both from the beginning of 2021, and
asks them whether they know everything in the stylesheet:

```powershell
npm run e2e:old
```

It leaves a picture of each step in `tests/e2e/playwright-report/old-browsers`. What to do with the result is in
[design-system.md](design-system.md#old-browsers).

### Looking at every page

For a change of the design, let the tests save a picture of each page and of each step on every device:

```powershell
$env:E2E_SCREENSHOTS = "/app/tests/e2e/playwright-report/shots"; npm run e2e:test -- pages journey
```

The pictures are then in `tests/e2e/playwright-report/shots`.

### Against another site

The tests can also use the development setup, or any other one with demo data and without limits. The settings are at the
beginning of `tests/e2e/playwright.config.ts`. **Never run them against the real site:** they register people and send
offers.

## The eighteen scenarios

These had to work before the first version was finished. Each is proved in the API, where the rules are, and nearly all
of them also in a browser, where people are.

| #   | Scenario                              | API (`apps/backend/test/api`)                | Browser (`tests/e2e/specs`)                  |
| --- | ------------------------------------- | -------------------------------------------- | -------------------------------------------- |
| 1   | A family registers                    | `auth`                                       | `journey`                                    |
| 2   | It creates a project                  | `projects`                                   | `journey`, `account` (continued another day) |
| 3   | It uploads photographs                | `media`                                      | `journey`, `uploads`                         |
| 4   | An administrator approves             | `projects`, `admin`                          | `journey`, `moderation`                      |
| 5   | People find the project               | `projects`, `requirements`                   | `discovery`, `journey`                       |
| 6   | They filter needs                     | `requirements`                               | `discovery`                                  |
| 7   | They see a number, with consent       | `contact`                                    | `journey`                                    |
| 8   | The family withdraws the consent      | `contact`                                    | `privacy`                                    |
| 9   | A part of the material arrives        | `contributions`                              | `journey`                                    |
| 10  | A job is finished                     | `contributions`                              | `journey`                                    |
| 11  | Somebody offers help                  | `offers`                                     | `offers`, `journey`                          |
| 12  | The rebuilding is finished            | `projects`                                   | `journey`                                    |
| 13  | Strangers reach nothing               | `access`                                     | `account`                                    |
| 14  | Dangerous files are refused           | `media`                                      | `uploads`                                    |
| 15  | Several deliveries at the same moment | `contributions` (simultaneous confirmations) | Can't be shown in a browser                  |
| 16  | A project is hidden                   | `projects`                                   | `privacy`                                    |
| 17  | Somebody deletes the account          | `account`                                    | `privacy`                                    |
| 18  | A backup brings everything back       | `infrastructure/tests/restore.mjs`           | The same file, on the running site           |

## What else is checked

**Accessibility.** `pages` opens every page of the site, also the private ones, on every device, and checks it with
[axe](https://github.com/dequelabs/axe-core) against WCAG 2.2 AA. It also checks that nothing sticks out sideways, on phones also at
320 pixels and with text of double size. `contrast` calculates the contrast of all colours that are used together. `navigation` uses only the
keyboard. A program finds about half of all barriers. The rest needs people: see [limitations.md](limitations.md#accessibility).

**Slow connections.** `account` types into a form before the scripts have arrived, and `discovery` and
`navigation` use the site without scripts.

**What nobody would see.** Every browser test fails if a script breaks on one of its pages, if the browser refuses
something, or if a page asks another site for anything (`tests/e2e/support/test.ts`).

**What somebody could forget.** `access` goes through the description of the API and tries every single endpoint without an
account: a new one that was forgotten fails the test. `migrations` compares the migrations with the schema.
`response-schemas` compares the description of the API with the types. `classes` finds style names that do nothing.

## Writing a test

- Describe what a person experiences: "a family withdraws its phone number", not "PATCH contact returns 200".
- In the browser, find things as people do: by their label or their name, not by a class.
- Every test makes its own people. `tests/e2e/support` and `apps/backend/test/support/scenario.ts` do that in one line.
- If a mistake could hurt a family, test it in the API too. The browser is only the first of two checks.

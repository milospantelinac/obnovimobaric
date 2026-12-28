# Privacy

For whoever is responsible for the platform, for their lawyer, and for anybody who changes the code. Visitors read
the short version at `/politika-privatnosti`. Both must say the same.

The rule behind everything: **collect only what help can't be arranged without, show it only to whom it is meant
for, and delete it when it is no longer needed.**

## Which data, and who sees it

| Data                                                                                                          | What for                                              | Who sees it on the site                                                                                   |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Account**: name, e-mail address, password (only as a hash)                                                  | Signing in, messages                                  | The person. Administrators see the name and the address                                                   |
| **Account**: phone number and hours, if somebody enters them                                                  | Filled in for them in the next project                | The person                                                                                                |
| **Project**: title, description, approximate place, photographs, needs, posts                                 | So that people know how to help                       | Everybody, after the family has agreed and an administrator has read it                                   |
| **Public contact**: a name of the family's choice, hours, phone number                                        | So that people can call                               | Everybody who asks for the number, only with a separate consent                                           |
| **Offer**: name, phone number or e-mail address, message                                                      | So that the family can answer                         | The family it was sent to, and the donor. Administrators see only that a family has one without an answer |
| **Received help**: what and how much, and a private note about who brought it                                 | So that it is clear what is still needed              | What and how much: everybody. The note: only the family                                                   |
| **Organization**: name, activity, description, logo, website, contact                                         | So that help gets recognition, if wanted              | Everybody, after a review. The contact and the name next to a delivery only if the organization agreed    |
| **Offer of help on the public list**: name, description, place, phone number                                  | So that families can call by themselves               | Everybody, with a consent and after a review. The number only to whoever asks for it                      |
| **Visits**: IP address, country, device, browser, where somebody came from, first page, time, number of pages | To know how people find the site, and to notice abuse | Administrators                                                                                            |
| **Report of abuse**: text, and a contact if somebody leaves one                                               | So that somebody can look into it                     | Administrators                                                                                            |
| **Devices**: name of the browser and times of signing in                                                      | So that people recognize a foreign device             | The person                                                                                                |
| **Consents**: which, for which version of the text, when given and withdrawn                                  | To be able to prove them                              | The person                                                                                                |
| **Decisions of administrators**                                                                               | So that they can be checked                           | Administrators. The family sees those about its project                                                   |

Whoever runs the server can technically read everything in the database and in the backups. Keep that circle small.

**Not collected**: personal identification numbers, documents, proof of ownership, exact addresses, bank accounts,
information about health. The forms don't ask for them, and refuse texts in which a phone number, an e-mail address, an
account number or a JMBG is recognized. Photographs lose the place where they were taken and everything else that is hidden
in the file.

**IP addresses** are kept with the visits for 90 days, and used in memory to limit requests. In the logs they are
shortened.

**Visits are counted by the site itself.** There is no Google Analytics, no pixels, no fonts or scripts from other sites.
When a public page opens, the browser tells our server its path and the host of the site it came from. The server adds the IP
address and what the browser says about itself. The country comes from a list on our own server, so no address is sent
anywhere. Not recorded: private pages, search words and anything else after `?`, bots, administrators, and who was
signed in. An IP address is personal data, so this is in the privacy policy, and a lawyer should look at it.

Visitors get no cookies at all. Whoever signs in gets three that are necessary, so nobody has to be asked for consent. A
notice at the bottom of the page says so, and the browser remembers in its own storage (`ob_cookie_notice`) that it was closed.
If the site ever gets cookies for statistics or advertising, the notice isn't enough: people have to be able to refuse them
just as easily, and nothing may be set before they agree.
The buttons for Facebook, Viber and WhatsApp are ordinary links, so those companies learn something only when somebody
presses them.

## Reminders

Three messages go out without anybody having done something: an offer waits for an answer, an application was never
finished, and "Has anything arrived?". They go only to confirmed addresses, one in three days at most, and can be switched off
in the settings of the account (`remindersEnabled`). The days are in `REMINDER_DAYS` in `packages/shared/src/constants.ts`.
They are off until `REMINDERS_ENABLED=true` is in `.env`.

## The phone number

It is the most sensitive thing on the site, so it has its own rules:

- It is stored twice. The private one belongs to the account. The public one is in its own table and exists only while
  a consent is valid.
- The consent is asked for separately, isn't ticked beforehand, and says that anybody can copy the number.
- The number isn't in any page, list, search result or preview. The site fetches it when somebody presses "Pozovi" or
  "Prikaži broj".
- Withdrawing the consent deletes the public number at once. So does archiving the project, and asking for the account
  to be deleted. After that, the family has to agree again.
- While a project is finished or hidden, nobody gets the number. If the family opens or shows the project again, the
  number comes back with it, and the family reads that next to the button.
- An administrator can remove a number, but can't publish one.

What nobody can do is take the number back from somebody who has already written it down. The site says so before
the family agrees.

## How long it is kept

| What                                          | How long                                                                   | Where it is set           |
| --------------------------------------------- | -------------------------------------------------------------------------- | ------------------------- |
| Account, projects, photographs, received help | Until the person deletes them                                              |                           |
| After a request to delete the account         | 14 days in which it can be undone. Nothing is public during that time      | `RETENTION_DAYS`          |
| Name, contact and message of an offer         | 90 days after the offer was closed                                         | `RETENTION_DAYS`          |
| An offer on which nothing happens             | A year, then it is closed and the donor's data is deleted at once          | `RETENTION_DAYS`          |
| Contact of somebody who reported abuse        | 30 days after the report was handled                                       | `RETENTION_DAYS`          |
| The report itself                             | A year after it was handled                                                | `RETENTION_DAYS`          |
| Visits, with the IP address                   | 90 days                                                                    | `RETENTION_DAYS`          |
| Devices that were signed out                  | 30 days                                                                    | `RETENTION_DAYS`          |
| Used and expired links from messages          | 7 days                                                                     | `RETENTION_DAYS`          |
| Sent messages                                 | The content until it has been sent. That it was sent: 7 days, or 30 if not | `RETENTION_DAYS`          |
| Log of administrators' decisions              | Permanently. It contains no names or contacts, only internal numbers       |                           |
| Logs of the server                            | The last 50 MB for each container                                          | `docker-compose.prod.yml` |
| Backups                                       | 14 days                                                                    | `BACKUP_RETENTION_DAYS`   |

The site deletes all of this by itself: accounts every hour, the rest every night at 3:40. **Nobody has to remember
it.** `RETENTION_DAYS` is in `packages/shared/src/constants.ts`. The server deletes by these numbers and the privacy policy
shows them, so one change is enough. Only the time for backups has to be changed in two places: `BACKUP_RETENTION_DAYS` in
`.env` and `apps/frontend/pages/politika-privatnosti.vue`.

## Consents

The exact sentences are in `packages/shared/src/consents.ts`. With every consent the database keeps its type, the version
of the text, and the moments when it was given and withdrawn. If the **meaning** of a sentence changes, raise its `version`.
Old consents keep the old number, and the old sentence is in the history of the file.

| Consent                          | Asked for                                 | Without it                                          |
| -------------------------------- | ----------------------------------------- | --------------------------------------------------- |
| Terms, and how data is processed | When an account is opened                 | There is no account                                 |
| Public phone number              | In the first step of a project, and later | People leave an offer, and the family calls them    |
| Publishing the project           | Before it is sent for review              | It stays private                                    |
| Showing it after it is finished  | When the family marks it as finished      | It disappears from the site when it is finished     |
| Passing the donor's contact on   | When an offer is sent                     | The offer can't be sent. Calling is always possible |
| Offer on the public list         | When somebody describes what they offer   | It can't be sent. Offers to one family still work   |
| Naming the organization          | In its profile                            | It isn't listed and isn't named anywhere            |

## What people can do themselves

- **See and correct** everything, in their account.
- **Take a copy with them**: "Preuzmi podatke" in the settings of the account gives a file with the account, consents,
  projects, received help, sent offers, the organization and the offer on the public list. Visits aren't in it, because
  nothing connects them with an account.
- **Hide** the phone number, a photograph, the whole project or the offer on the public list, at once and without giving a reason.
- **Delete the account.** After 14 days the person, the projects, the photographs and what others reported about them are
  gone. Donors with an open offer get a message. Help that the person gave to others stays recorded, because it
  belongs to those families, but without a name.
- **Cancel an offer** sent without an account, through the link in the confirmation. Whoever left only a phone number
  asks the family, or writes to the address in the footer.

For requests that don't fit into this, such as a correction in somebody else's text, people write to `CONTACT_EMAIL`. Somebody
has to read it. The law gives you 30 days to answer.

## For the legal review

The texts of the privacy policy and of the terms are **drafts**. They carry a visible notice until a date is set in
`apps/frontend/app.config.ts` (`legalTexts.reviewedAt`). Before the site becomes public, a lawyer should
answer at least these questions:

1. **Who is the controller?** `OPERATOR_NAME` has to name a person or an organization with an address, and somebody has to
   answer requests.
2. **On what basis?** The draft uses consent for publishing and for passing contacts on, the contract for the account, and
   a legitimate interest for protection against abuse. Is that right under the Serbian law (ZZPL, "Službeni glasnik
   RS" 87/2018) and, for people from the EU, under the GDPR?
3. **Is an impact assessment needed?** The site publishes data about people in a difficult situation. A short assessment
   is sensible even if it isn't compulsory.
4. **Contracts with those who process data**: whoever rents you the server, and the e-mail service. Where do they store it? If
   outside Serbia and the EU, what allows the transfer?
5. **Records of processing.** The first table on this page is a start.
6. **Children and other people** in descriptions and photographs. The family confirms that it may publish them. Is
   the sentence sufficient?
7. **Accounts that nobody uses any more.** They stay until they are deleted by their owners, because a family may come
   back after a long time. Should they be deleted after some years, and how would people be warned?
8. **Responsibility.** The terms say that the platform doesn't check the damage, isn't a party to what people agree on, and
   doesn't guarantee safety. Is that wording valid?
9. **Visits with whole IP addresses.** They are kept for 90 days on the basis of a legitimate interest, without asking. Is
   that acceptable, or should addresses be shortened (`apps/backend/src/visits/visits.service.ts`)?
10. **Information about a leak**: who tells the Commissioner (Poverenik) within 72 hours, and who tells the people?
    See [security.md](security.md#if-something-happens).

## If you change the code

- A new column is private until somebody adds it to a mapper (`*.mapper.ts`). Keep it like that.
- Anything new about a person needs an entry in the first table, a period after which it is deleted, a place in the export
  (`users.service.ts`) and in the erasure (`account-erasure.service.ts`).
- Don't write names, contacts or texts of people into logs.
- Don't load anything from other sites. The Content-Security-Policy would block it, and this page would no longer
  be true.

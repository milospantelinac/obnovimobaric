# Authorization rules

Roles accumulate on one account: somebody who registered to help can later report damage to their own
home without opening a second account. `ADMIN` is never combined with other roles and can only be
granted from the command line.

| Role           | How it is obtained                                     |
| -------------- | ------------------------------------------------------ |
| Visitor        | No account                                             |
| `FAMILY`       | Registration as a family, or creating a first project  |
| `DONOR`        | Registration as a donor or volunteer                   |
| `ORGANIZATION` | Registration as a company, or creating an organization |
| `ADMIN`        | Only with a command on the server: `admin create`      |

## What each role can do

| Action                                        | Visitor | Owner of the project | Other users | Admin          |
| --------------------------------------------- | ------- | -------------------- | ----------- | -------------- |
| Browse published projects and needs           | yes     | yes                  | yes         | yes            |
| Reveal a published phone number               | yes ¹   | yes                  | yes ¹       | yes            |
| Send an offer, report abuse                   | yes ¹   | yes                  | yes         | yes            |
| See a draft, submitted or hidden project      | 404     | yes                  | 404         | yes            |
| Edit a project, its needs and photographs     | 401     | yes ²                | 404         | redaction only |
| Confirm or void a delivery                    | 401     | yes                  | 404         | no ³           |
| See offers and donors' contact details        | 401     | yes                  | 404         | no ⁴           |
| Publish or withdraw a phone number            | 401     | yes                  | 404         | withdraw only  |
| Approve, reject, suspend, restore a project   | 401     | no                   | 403         | yes            |
| Approve the urgent label, record verification | 401     | no                   | 403         | yes            |
| Users, categories, reports, audit log         | 401     | 403                  | 403         | yes            |

1. Rate limited per IP address.
2. Not while a submission is being reviewed. The owner can take it back, edit and submit again.
3. Administrators can't confirm deliveries. Only the family knows whether something arrived.
4. Offers are private between a donor and a family.

## Enforcement

- `AuthGuard` is global. An endpoint is open only if it is explicitly marked `@Public()`.
- `RolesGuard` checks `@Roles(...)`, which covers the entire `administration` module.
- Ownership is part of the query (`where: { id, ownerId }`), not a separate check that can be
  forgotten. Somebody else's private resource is therefore indistinguishable from one that doesn't
  exist: the answer is `404`.
- Public responses are built by explicit mappers in `*.mapper.ts`. A new database column stays private
  until somebody adds it to a mapper.

## Project lifecycle

```
 DRAFT ─submit─▶ PENDING_REVIEW ─approve─▶ PUBLISHED ─start─▶ IN_PROGRESS ─complete─▶ COMPLETED ─archive─▶ ARCHIVED
                     │       ▲
      request changes│       │submit
                     ▼       │
                 CHANGES_REQUESTED
```

| Who           | What            | From                                                                 | To                                 |
| ------------- | --------------- | -------------------------------------------------------------------- | ---------------------------------- |
| Owner         | submit          | `DRAFT`, `CHANGES_REQUESTED`, suspended projects                     | `PENDING_REVIEW`                   |
| Owner         | withdraw        | `PENDING_REVIEW`                                                     | `DRAFT`                            |
| Owner         | start           | `PUBLISHED`                                                          | `IN_PROGRESS`                      |
| Owner         | complete        | `PUBLISHED`, `IN_PROGRESS`                                           | `COMPLETED`                        |
| Owner         | reopen          | `COMPLETED`                                                          | `IN_PROGRESS`                      |
| Owner         | unpublish       | `PUBLISHED`, `IN_PROGRESS`, `COMPLETED`                              | `UNPUBLISHED`                      |
| Owner         | republish       | `UNPUBLISHED`, if the owner has hidden it                            | What it was before                 |
| Owner         | archive         | `DRAFT`, `CHANGES_REQUESTED`, `COMPLETED`, `UNPUBLISHED`, `REJECTED` | `ARCHIVED`, for good               |
| Administrator | approve         | `PENDING_REVIEW`                                                     | `PUBLISHED`, or what it was before |
| Administrator | request changes | `PENDING_REVIEW`                                                     | `CHANGES_REQUESTED`                |
| Administrator | reject          | `PENDING_REVIEW`                                                     | `REJECTED`                         |
| Administrator | suspend         | `PUBLISHED`, `IN_PROGRESS`, `COMPLETED`                              | `UNPUBLISHED`                      |
| Administrator | restore         | `UNPUBLISHED`, if an administrator has hidden it                     | What it was before                 |

Who has hidden a project decides who may show it again. A suspended project returns either when an administrator
restores it, or when the owner corrects it and it passes another review.

A project that has never been public can also be deleted by its owner. One that other people have seen is hidden or
archived instead, or it disappears together with the account.

The table is code, not prose: `packages/shared/src/lifecycle.ts`. Both the API and the buttons on the site are driven by
it.

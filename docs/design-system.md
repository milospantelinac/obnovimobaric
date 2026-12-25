# Design system

The platform should feel like a well-kept public document: calm, legible, specific. The visual idea
comes from the subject itself. A house that needs rebuilding becomes a **drawing with a bill of
quantities**: what is missing, how much, how much has arrived. Elevation drawings, dimension lines and
measured quantities carry the identity, not stock photographs and not emotion.

## Tokens

Defined once, in `apps/frontend/assets/css/theme.css`. Tailwind's own theme isn't imported, so a class such as
`text-gray-400` or `max-w-xl` doesn't exist, and nobody leaves the palette by accident. A test finds classes that do
nothing.

| Token         | Value     | Use                                             |
| ------------- | --------- | ----------------------------------------------- |
| `forest`      | `#38583E` | Primary actions, links, confirmed quantities    |
| `forest-dark` | `#263E2B` | Footer, pressed states, headings on light green |
| `sage`        | `#E7EDE3` | Quiet surfaces, confirmed states                |
| `paper`       | `#F6F4EE` | Page background                                 |
| `ink`         | `#26322A` | Text                                            |
| `ink-soft`    | `#55625A` | Secondary text                                  |
| `rule`        | `#D9D6CA` | Hairlines, card borders                         |
| `field`       | `#7D867F` | Form control borders                            |
| `amber`       | `#8A5300` | High-priority text                              |
| `amber-soft`  | `#FBF0DC` | High-priority surface                           |
| `danger`      | `#9B2C20` | Errors, meaningful warnings                     |
| `danger-soft` | `#FBEAE7` | Error surface                                   |

## Contrast

Measured against WCAG 2.2. Normal text needs 4.5:1, control borders and graphics need 3:1. The table
is checked by a unit test (`apps/frontend/tests/contrast.spec.ts`), so a changed token that breaks
contrast fails the build.

| Text or line | on white | on `paper` | on `sage` | on its own light surface |
| ------------ | -------- | ---------- | --------- | ------------------------ |
| `ink`        | 13.4     | 12.2       | 11.2      |                          |
| `ink-soft`   | 6.4      | 5.8        | 5.4       |                          |
| `forest`     | 8.0      | 7.3        | 6.7       |                          |
| `amber`      | 6.3      | 5.8        |           | 5.6                      |
| `danger`     | 7.6      | 6.9        |           | 6.5                      |
| `field`      | 3.8      | 3.4        | 3.2       |                          |

On `forest-dark`, white has 11.6 and `sage` 9.8.

## Solid has arrived, hatched is missing

The one idea that repeats everywhere: in the drawing on the home page and in every bar. A solid green part has arrived. A
hatched part is still needed. It works without colour, because technical drawings do the same.

`UiMeasure` draws up to twelve pieces as separate boxes, so that people can count them: four windows are four boxes. A
half-filled box has been started. Larger quantities are one long bar. `NeedsProgress` shows how far a whole project is,
with a small box next to each word that explains it. A single need has what was confirmed on the left end of its bar and
what is missing on the right. Only a single need has a percentage, because different needs have no common measure.

The bars always stand next to numbers. A single need says its status in a label with words and an ordinary icon: a small
dashed square was tried there, and people didn't know what it meant.

Each need is a card of its own, white while something is missing and light green once nothing is. Materials and
services are separate groups with their own icon and count.

Quantities stand at the end of a dotted line, as in a bill of quantities (`leader`, `amount`).

## Typography

Manrope for headings, Inter for text, both served from our own domain and reduced to the characters that
Serbian needs (`apps/frontend/assets/fonts`). Body text is 17px on phones and 18px on larger screens,
never smaller than 15px. Only the cards of projects use 14px (`text-compact`), because many facts stand close together
there. Quantities use tabular figures so that columns of numbers line up.

The letter spacing belongs to the size, not to the place where it is used. Manrope has a narrow space, so headings get
a slightly wider one.

## Shape

- Corners: 4px on controls, 6px on surfaces. Nothing is pill-shaped except status labels.
- Depth comes from hairlines and background changes. There are no shadows except on dialogs.
- No gradients, no blur, no transitions. The only thing that moves is the sign next to "loading", and it
  stands still when the visitor prefers reduced motion.

## Three ways into the lists

Families, materials and services show the same needs from three sides. The home page offers them as three cards right after
the introduction (`HomeWaysToHelp`), because somebody with a truck and somebody with roof tiles look for different things.
Each list keeps its own address and filters, and `NeedsTabs` above the heading switches between them. It takes along only
the filters that all three have: search, priority and place. The menu has one entry for all of them.

## The card of a project

It answers two questions: whom, and with what. At most three needs, each with the icon of its category
(`utils/category-icons.ts`), then how many more there are, and the bars. The description is only on the page of the project.
On a phone the photograph is a small square next to the title.

Most families keep the suggested title, so many cards would be called the same. The card then says what is needed ("Sanacija
krova"), but only if all needs are of a known kind (`utils/project-card.ts`). Titles that families wrote themselves,
addresses and the database stay as they are.

## The administration

It has a layout of its own (`layouts/admin.vue`): a dark bar, a menu on the left that folds on a phone, and no public menu or
footer. Every list is made of `AdminCard`: the state and the date on top, what can be done at the bottom. A finished or hidden
entry is light green. `AdminTile` shows one number, `AdminPanel` a part with a heading.

Charts use one green, because they show how much and not who. They have round numbers on the axis, a table below for whoever
can't see the drawing, and no library (`VisitChart`, `VisitBreakdown`). Countries are flags. Their names are there for screen
readers and under the pointer.

## Small screens first

- Nothing sticks out sideways at 320 pixels, or on a phone with text of double size. Both are tested on every page.
- The main button of a form takes the whole width on a phone. In a window, the button that does something comes
  first, and "Odustani" below it.
- On a phone, "Pozovi porodicu" stays at the lower edge while somebody reads a project.
- Lists get shorter on a phone, with a link to all entries. Nobody scrolls past six families to reach the explanation.
- A row that leads somewhere has an arrow at its end. A row without one is only text.

## Status is never colour alone

Each status and priority has its own icon and its own words. A grey-scale print of any page stays
readable.

## Messages

- What has just happened appears at the lower edge for a few seconds and is read aloud by screen readers. If something went
  wrong, it stays until somebody closes it.
- Mistakes in a form stand next to the fields. Above the form there is a list of all of them, each with a link to its
  field, and the page goes there.
- Before something that can't be undone, or that other people will notice, a window says exactly what will happen.

## Voice

- Serbian, Latin script, formal address ("Vi"), plain words.
- Buttons say what happens: "Potvrdi prijem", not "Sačuvaj".
- Errors say what to do next.
- Families are never described as victims, and need is never dramatized. No countdowns, no "only 2
  left", no rankings of donors.
- Where a form would force a grammatical gender, the sentence is rewritten.

## Components

`components/ui` holds the primitives: button, field wrapper, inputs, dialog, badge, alert, progress,
pagination, breadcrumbs. Each one handles its own labelling, focus and error association, so a page
can't forget it. Touch targets are at least 44px high.

## Old browsers

The site works in browsers since the beginning of 2021. `build/old-browsers.mjs` rewrites what Tailwind writes only for newer
ones, above all cascade layers, without which an older phone would show a page without any styles.
`build/early-script.mjs` adds two functions that libraries expect.

`npm run e2e:old` tries the site with such browsers. It also lists everything in the stylesheet that they don't know. If
something new appears there, use an older way of writing it, or add it to the list of harmless things in
`tests/e2e/old-browsers/styles.mjs`.

## Drawings

Every picture on the site was drawn for it, as SVG in `components/home` and `apps/backend/src/cli/demo`. A project without
photographs shows one of these houses, always with the label "Ilustracija" (`ProjectIllustration`, files made by
`npm run illustrations -w @obnovimo/frontend`). **No photograph
of a damaged house that isn't one from the family itself**, also not as a decoration: somebody would take it for a house
in the settlement.

# Known limitations

What the platform can't do, and what nobody has tried yet. Better to know it before the first family trusts it.

## What no website can promise

**A public number can be copied.** It takes a click, the number of clicks is limited, and a family can withdraw it at any time.
But whoever has written it down, has it. The site says so before the family agrees.

**A public photograph can be saved.** When a project is hidden, its photographs can't be opened any more at once. Somebody who
has looked at one may still find it in their own browser for up to a day. Search engines and previews in chats may keep a
copy for longer.

**Approved doesn't mean true.** An administrator reads the text and looks at the photographs, and never visits the house.
Whether the damage exists, whether help is needed, and whether a helper is honest can only be found out by the people who meet.

**Nobody checks whose number it is.** A family could enter a wrong number, or somebody else's. Whoever gets calls by mistake can
report it on the page of the project, and an administrator removes the number.

**A program doesn't see what is in a photograph.** Faces, licence plates and house numbers have to be noticed by the family or by
the administrator. Phone numbers, accounts and the like are recognized in texts, but not in every spelling.

## The server

**Everything runs on one server.** If it fails, the site is gone until somebody repairs it. A backup is made every night, so up to
a day can be lost. Enough for one settlement. [architecture.md](architecture.md#scaling-beyond-one-server) says what would have to
change for more.

**Limits are counted in memory, per IP address.** They start again after a restart. Many people with the same mobile operator
share an address, so they also share a limit. That is why the limits are generous.

**The statistics of visits are an estimate.** A visit is recognized by its address and browser, without cookies, so people with the
same phone behind one address can become one visit. Many applications hide where somebody came from, and those visits say
"Direktno ili nepoznato". The country comes from a list inside the server, and is wrong for people who use a VPN.

**E-mail is the only way to reach people.** There are no text messages. If a message can't be delivered, because the address is
wrong or the mailbox is full, the e-mail service knows it, but the site doesn't. Look there from time to time. Somebody without an
e-mail address needs a relative or a neighbour who registers for them.

**After a restore, some work is lost.** See [backup.md](backup.md#what-isnt-undone). Without the previous database, for example on a
new server, also what people have withdrawn since the backup comes back.

### IPv6

The site answers only over IPv4. Docker passes visitors over IPv6 on with its own address instead of theirs. They would all
look like one visitor, and together they would soon reach every limit. Practically everybody can open sites over IPv4. If you
put another web server or a service such as a CDN in front, IPv6 can end there: see
[deployment.md](deployment.md#behind-another-web-server).

## Accounts

**No second factor.** Administrators sign in with a password, nothing else. It must have at least twelve characters, and after several
wrong attempts the account waits. Use a password manager, have few administrators, and look at the list every month.

**All administrators may do the same.** There are no smaller roles, for example only for photographs. The log shows who decided what.

**One account for each family.** Two people can't manage the same project with separate accounts. They can share one.

**Accounts that nobody uses any more stay** until their owner deletes them. Whether that is right is a question for the
[legal review](privacy.md#for-the-legal-review).

## Accessibility

Every page is checked by a program against WCAG 2.2 AA, and the main ways can be used with only a keyboard. That isn't the same as
**a test with people who use a screen reader, a magnifier or only a keyboard every day**. Such a test hasn't been done. Nor has
one with older people from the place. Both would find things that nobody has thought of.

## Browsers

The site is written for browsers since the beginning of 2021: Chrome and Edge 88, Firefox 78, Safari 14.1 (iOS 14.5). In
older ones it may look untidy. People can still read and search there, but not see a telephone number, offer help or
report damage. If somebody presses such a button, the site suggests another phone or computer.

The automatic tests use the engines of Chrome, Safari and Firefox, and also Chromium and Safari's engine from 2021. These run
on a server, though, and not on a telephone. **Nobody has tried the site on a real iPhone or an old Android phone yet.** Do that
before it becomes public, above all taking a photograph with the camera and calling a number.

## What hasn't been tried

- **Let's Encrypt with the real domain.** Certificates can only be obtained on a server that the domain leads to. The
  checks before and after that, and the exchange of a certificate while the site is running, are tested.
- **A real e-mail service.** All messages were sent to a test mailbox.
- **Thousands of visitors at once.** On a computer with eight cores, with fifty visitors who asked for the next page
  without any pause, the site delivered between 70 and 115 pages per second, and none failed. A small server delivers less.

## What isn't there, on purpose

Donations of money, payments, bank accounts, subscriptions and advertising. A chat, because people should call each other. Automatic
matching of donors and families. Rankings of donors. A map with houses. Apps for phones.

Not on purpose, but not yet: the Cyrillic alphabet, and the languages of minorities.

## Legal texts

The privacy policy and the terms are drafts and say so on the page. Without a person or an organization that is responsible
for the data, and without a lawyer who has read both, **the site shouldn't collect data of real families**.

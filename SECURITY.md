# Reporting a security problem

The site holds phone numbers and private details of families. If you find a way to reach something you
shouldn't, please tell us privately and **don't open a public issue**.

- On GitHub, open the **Security** tab of this repository and choose **Report a vulnerability**. Only
  the maintainers can read it.
- Or write to the address behind "Kontakt" at the bottom of the site.

It helps to know what you did, step by step, what somebody could reach that way, and which version or
address it was about.

Please try things out on your own copy. `docker compose up --build` starts one with made-up families.
On the public site, stop as soon as you see that something is wrong, and don't open, change or keep
anybody else's data.

You will get an answer as soon as possible, hear when the problem is solved and, if you like, be named.

Only the newest version on the main branch gets corrections.

A post that is false, dangerous or shows somebody's private information isn't a security problem in the
software. Report it on the site itself, under "Prijavi zloupotrebu".

## For maintainers

Turn on **Private vulnerability reporting** in the settings of the repository, otherwise the first way
doesn't exist. What to do when data has leaked is in [docs/security.md](docs/security.md#if-something-happens).

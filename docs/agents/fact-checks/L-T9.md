# Fact check: Linux Administration module 9 (Users and Groups)

Date: 2026-12-23. Checked by `secretary`.

## Pages opened

Ubuntu 24.04 manual pages at manpages.ubuntu.com unless stated.

- Lesson 1 (UIDs, GIDs): `login.defs(5)` (default `UID_MIN` 1000, `SYS_UID_MIN` 101).
- Lesson 2 (account files): `crypt(5)` (prefixes `$y$` for yescrypt and `$6$` for SHA-512 crypt; yescrypt "recommended for new hashes"), `shadow(5)` and `passwd(5)` (field layout), `vipw(8)`, `pwck(8)`, `getent(1)`.
- Lesson 3 (useradd, usermod): `useradd(8)` (`-m` and `CREATE_HOME`, the `/etc/skel` copy, `-c` is the user's full name field, and the page advises using `adduser(8)` for interactive use), `usermod(8)` (`-L` puts `!` in front of the hash, `-e` takes `YYYY-MM-DD` or days since 1970-01-01), `passwd(1)` (`-e`), `chage(1)` (`-E`, `-d`, `-M`, `-l`).
- Lesson 4 (groups): `groupdel(8)`, `gpasswd(1)`, `newgrp(1)`.
- Lesson 5 (lock, expire, remove): `passwd(1)` (`-S` second field is `L`, `NP` or `P`), `userdel(8)` (`-r` removes the home directory and the mail spool), `loginctl(1)`, `nologin(8)`, `sshd_config(5)` (`UsePAM` and the default configuration shown on the page).

## Corrections

- Lesson 3, `-c`: it said `ls` shows the comment. `ls` does not; the field is read by tools such as `getent passwd`. Reworded.
- Lesson 2, yescrypt: removed "the default on recent Debian and Ubuntu releases", which no opened page states. It now says the `crypt(5)` manual recommends it for new hashes.
- Lesson 5, expiry: added the condition that SSH applies the expiry through PAM (`UsePAM yes`), because the `sshd_config(5)` page describes PAM account processing as the thing that applies to all authentication types, and the Ubuntu default configuration sets it.
- Lesson 3, `adduser`: it said `adduser` is not available on Red Hat family systems. No page opened here says that, so the claim was removed; the text now says it is a Debian-family tool with its own behaviour.
- Lesson 5, UID reuse (added 2026-12-25): it said `useradd` normally avoids reusing a UID. The Debian bookworm `useradd(8)` page says the default is the smallest value at least `UID_MIN` and greater than every other user, so deleting the highest UID lets the next account receive it. Reworded.
- Lesson 5, `passwd -S` (added 2026-12-25): the letters `P`, `L` and `NP` come from the Debian and Ubuntu manual pages, so the lesson now says other distributions may print different ones.

## Could not confirm

- Whether `adduser` exists on Red Hat family systems and what it does there (docs.redhat.com was not reachable).
- Older Red Hat releases starting regular UIDs at 500, the `wheel` group on Red Hat and `sudo` on Debian (module 12 covers it): not read on a page in this run.
- `getent` behaviour with LDAP sources, `vigr`, `grpck`, and the claim that `/etc/shadow` can also be read by the `shadow` group on some systems.
- Days-since-1970 arithmetic in lesson 2 (`20810` is a day in December 2026) was worked out by hand, not on a page.

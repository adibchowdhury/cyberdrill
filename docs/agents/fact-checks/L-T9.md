# Fact check: Linux Administration module 9 (L-T9)

Date: 2026-12-23. Checked by: linux-sim.

## Pages opened

- Lessons 1 to 5 (`useradd`, `usermod`, `userdel`, `passwd`, `chage`, `gpasswd`, `groupdel`, `vipw`/`vigr`, `pwck`, `shadow(5)`): the Debian bookworm manual pages for the shadow-utils commands on manpages.debian.org (useradd, usermod, userdel, passwd, chage, gpasswd, groupdel, vipw, pwck, shadow.5), including `USERGROUPS_ENAB`, `CREATE_HOME`, `-u` default, `-e` and `-E` formats, `-L`/`-U`, `-S`.
- Lesson 3 (`adduser`): the Debian bookworm adduser manual page; the Ubuntu Server user-management documentation (`adduser`, `/etc/skel`, the `sudo` group); the Fedora `shadow-utils` packaging file, which creates `adduser` as a link to `useradd`.
- Lesson 5 (expiry and SSH keys): OpenSSH `sshd_config` (`UsePAM`) and OpenSSH `auth-shadow.c` in the openssh-portable source; Debian `crypt(5)` for the `$y$` prefix and `login.defs(5)` for `ENCRYPT_METHOD`.

## Confirmed

- Shadow file has nine fields, dates in days since 1 January 1970, a leading `!` means a locked password, and `!` or `*` match no hash.
- `useradd -c` is the full-name field; `-m` is needed unless `CREATE_HOME` is enabled; a private group is created according to `USERGROUPS_ENAB`.
- `usermod -L` adds `!`; `passwd -l` adds `!` and the manual says an SSH key may still work; `usermod -e` and `chage -E` accept YYYY-MM-DD or a day count (so `-e 1` and `-E 0` expire the account); `chage -d 0` forces a change at next login.
- `usermod -u` fixes files in the home directory only; files elsewhere must be fixed by hand. `usermod -l` changes nothing but the name.
- `groupdel` refuses to remove a user's primary group; `vipw` and `vigr` lock the files.
- `userdel -r` removes the home directory and mail spool.
- sshd with `UsePAM yes` runs PAM account processing for every authentication type, and sshd itself checks shadow expiry, so an expired account refuses key logins.
- Ubuntu documents the `sudo` group.

## Corrections

- Lesson 3: said `ls` shows the comment (full name) field. It does not; now names `getent passwd`.
- Lesson 3: said `adduser` is not available on Red Hat family systems and "fails". The Fedora shadow-utils package installs `adduser` as a link to `useradd`; now says so.
- Lesson 5: said `useradd` "normally avoids" reusing UIDs. The manual says the default is the smallest value at least `UID_MIN` and greater than every other user, so deleting the highest UID lets the next account reuse it; now says so.
- Lesson 5: the `passwd -S` field codes (`P`, `L`, `NP`) come from the Debian manual page; the lesson now says other versions of `passwd` may print differently.
- Lesson 2: yescrypt "the default" softened to "used by recent Debian and Ubuntu releases" (default not confirmed).
- Key ideas and Key terms of lesson 3 updated to match.

## Could not confirm

- Red Hat's own `passwd -S` output and `passwd -l` prefix (the Red Hat passwd source and RHEL documentation could not be opened); the lesson no longer claims anything about them.
- That RHEL itself (not Fedora) ships `adduser` as a link to `useradd`: the Fedora packaging file was read; RHEL is derived from it.
- Which Debian and Ubuntu releases made yescrypt the default.
- `/sbin/nologin` versus `/usr/sbin/nologin` paths on current Red Hat releases; the lesson's two paths were left as written.
- Red Hat family `wheel` group in `sudoers` by default: not opened.

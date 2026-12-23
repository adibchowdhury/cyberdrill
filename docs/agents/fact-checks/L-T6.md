# Fact check: Linux Administration module 6 (Getting Help on the Command Line)

Date: 2026-12-23. Checked by `linux-sim`.

## Pages opened

- Lesson 1 (man pages): man7 `less(1)` (Space, `b`, `/pattern`, `n`, `G`, `q`), man-db `man(1)` (section numbers, `-f`, `-k`).
- Lesson 2 (quick help): man-db `man(1)` and `whatis(1)` (`-f` is `--whatis`); the man-db source of `whatis.c` for the `nothing appropriate.` message.
- Lesson 3 (apropos): man-db `apropos(1)` (default regular-expression matching, any keyword matches, `-a`, `-s`, `-e`, `-w`, the periodic database update), `man(1)` `-K`.
- Lesson 4 (package documentation): Debian `dpkg(1)` (`-L`, `-S`), rpm.org `rpm(8)` (`-l`, `-d`, `-f`), Debian `gzip` pages for `zless` and `zgrep`, Ubuntu and Debian package file lists for `bash`, `apache2` and `coreutils`.
- Lesson 5 (researching errors): man7 `journalctl(1)` (`-u`, `-x`, `-e`, `--since`, `--no-pager`), `os-release(5)`, `uname(1)` (`-r`), Ubuntu package file list for `openssh-server` (`ssh.service`), Red Hat Enterprise Linux 9 "Securing networks" (`systemctl restart sshd`), Ubuntu package page for `nginx` (1.24.0 on 24.04).

## Corrections

- Lesson 3, how `apropos` matches: it said a long sentence "finds nothing" and that matching is word by word. The manual says each keyword is a regular expression by default, a page matches if any keyword matches, and the match is not limited to word boundaries. The text now says that, and explains what a quoted phrase and an unquoted phrase do.
- Lesson 3, the database: it said the database is rebuilt automatically after packages change, and that `makewhatis` was the old Red Hat tool. `apropos(1)` says a periodic job may run `mandb`, or it may need to be run by hand. The text now says that, and the `makewhatis` sentence is removed because no page opened supports it.
- Lesson 4, `dpkg -S /bin/ls`: on Ubuntu 24.04 the `coreutils` package lists `/usr/bin/ls`, and on Debian 12 it lists `/bin/ls`, so the example may not name the package the same way on both. It now uses `/etc/ssh/ssh_config`, with the matching `rpm -qf` command.
- Lesson 5, service name: `journalctl -u ssh` is the Debian and Ubuntu unit (`ssh.service`); Red Hat family systems use `sshd`. The text now says so.

## Confirmed without change

`less` keys; `man -f` and `man -k` as `whatis` and `apropos`; `apropos -a` and `-s`; `man -K` as a slow search of all pages; the `nothing appropriate.` message; `mandb` builds the database; manual sections 1 (commands) and 3 (library calls); `dpkg -L`, `dpkg -S`, `dpkg -s`, `rpm -ql`, `rpm -qd`, `rpm -qf`; `/usr/share/doc/bash/changelog.Debian.gz` on Ubuntu 24.04; `/usr/share/doc/apache2` exists on Ubuntu 24.04; `journalctl -u`, `-x`, `-e`, `--since`, `--no-pager`; `/etc/os-release`; `uname -r`; nginx 1.24 on Ubuntu 24.04.

## Could not confirm

- Section 5 (file formats) and section 8 (administration commands) names: the `man(1)` page opened lists sections 1 to 4 in the part read; 5 and 8 are standard but were not read on a page here.
- `help`, `type` and `type -a` (Bash documentation was not opened), `info coreutils`, and `ls` being an alias for `ls --color=auto` on a given distribution.
- The exact wording of the nginx `[emerg] unknown directive` message, which in real output also names the file and line.
- Whether `systemctl status nginx` shows that line on every release.

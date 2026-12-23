# Fact check: Linux Administration module 3 (L-T3)

Date: 2026-12-23. Checked by: secretary.

## Pages opened

- Lessons 1, 4 and 5 (shells, history, start-up files, `PATH`, quoting, `!!`): the bash manual page on man7.org (history, startup files, `PATH`, `HISTCONTROL`, `histappend`, `histverify`, history expansion sections).
- Lesson 3 (`uptime`, `uname`, `os-release`, `timedatectl`): man7.org manual pages for uptime, uname, os-release and timedatectl.
- Lesson 3 (`hostnamectl`): man7.org hostnamectl manual page.

## Confirmed

- Bash saves history when the shell exits; `HISTCONTROL` has `ignorespace`, `ignoredups` and `ignoreboth`.
- A null (empty) entry in `PATH` means the current directory.
- Login shells read `/etc/profile`, then the first readable of `~/.bash_profile`, `~/.bash_login`, `~/.profile`; interactive non-login shells read `~/.bashrc`.
- `!!` refers to the previous entry and `!n` to entry n; with `histverify` the expanded line is put in the editing buffer, otherwise it runs at once.
- `uptime -p` is "pretty" output; `uname -r`, `-m` and `-a` do what the lesson says.
- `/etc/os-release` holds OS identification data (`NAME`, `VERSION_ID`, `PRETTY_NAME`).
- `timedatectl status` shows the time zone and whether the clock is synchronised.

## Corrections

- Lesson 3: load average was "tasks running or waiting to run"; the uptime manual says runnable or uninterruptible processes. Now says so.
- Lesson 4: "the last window to close wins the file" is only true without `histappend`; now explains both cases.
- Lesson 5: login shell reads "`~/.profile` (or `~/.bash_profile`)"; now the first of the three files that exists.

## Could not confirm

- gnu.org (Bash reference manual) refused the connection; the man7 bash manual page was used instead.
- That `hostnamectl` status shows OS, kernel and virtualisation: its manual page does not list the fields.
- That Ubuntu's default `~/.bashrc` sets `histappend`, `HISTCONTROL=ignoreboth` and an alias for `ls`, and that Ubuntu's default `~/.profile` loads `~/.bashrc`: not in the pages opened. The lesson wording was kept general or unchanged.
- That `/bin/sh` is `dash` on Ubuntu and Debian, Ctrl+Alt+F1 to F6 virtual consoles, Ctrl+S/Ctrl+Q flow control, `systemctl` completion via `bash-completion`, and `echo $0` output: not checked in this run.
- Cross-references to modules 6, 8, 9 and 31 match the curriculum titles. The "lesson 1 of module 1" pointer after "missed reboots" was removed because that lesson does not cover reboots.

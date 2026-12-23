# Fact check: Linux Administration module 8 (Pipes, Redirection and Text Tools)

Date: 2026-12-23. Checked by `linux-sim`.

## Pages opened

- Lessons 1 and 2 (streams, redirection): GNU Bash Reference Manual, "Redirections" (processed left to right, the `ls > dirlist 2>&1` example, `>|` and `noclobber`, `&>word`), man7 `null(4)` (`/dev/null` discards what is written), man7 `sort(1)` (`-o`).
- Lesson 3 (pipes): GNU Bash Reference Manual, "Pipelines" (`|&` is shorthand for `2>&1 |`, each command in its own subshell, the status of the last command, `pipefail`) and "The Set Builtin" (`pipefail`), man7 `tee(1)` (`-a`).
- Lesson 4 (text tools): man7 `grep(1)` (`-E`, `-i`, `-v`, `-c`, `-n`, exit status 0, 1 and 2), `cut(1)`, `sort(1)` (`-n`, `-r`, `-u`, `-k`, `-t`, `LC_ALL=C`), `uniq(1)` (adjacent lines, `-c`), `wc(1)`, `head(1)` and `tail(1)` (ten lines by default, `-n`, `-f`).
- Lesson 5 (pipelines): the same pages; `head(1)` and `tail(1)` for the slice idiom.

## Corrections

- Lesson 5, status codes: it said `cut` "stops being comfortable" for field 9 because the quoted request contains spaces. `cut -d' ' -f9` gives the same answer on a well-formed line. The text now says that and gives the real advantage of `awk`: it splits on runs of spaces.

## Confirmed without change

`>` overwrites and `>>` appends; `2>&1` ordering; `&>` is a Bash form; `>|` and `set -o noclobber`; `|&`; pipeline status is that of the last command unless `pipefail`; stages run concurrently, each in its own subshell; `tee -a`; `grep` exit status 1 when no line matches; `sort -n`, `-r`, `-u`, `-t`, `-k`, `-o`; `LC_ALL=C` gives byte order; `uniq` only detects adjacent repeats; `tail` and `head` default of 10 lines; `cut -d` and `-f`; `/dev/null` discards output.

## Could not confirm

- The `ls` error text `cannot access '/nonexistent': No such file or directory` and the order of the two lines on a terminal.
- The `/proc/<pid>/fd` listing and `/dev/pts/0`, Ctrl+D as end of input, the `$$` variable (Bash manual page for special parameters not opened).
- The log paths `/var/log/syslog`, `/var/log/messages`, `/var/log/auth.log`, `/var/log/secure`, the web server access log paths, and whether a minimal Ubuntu 24.04 server writes `/var/log/auth.log` without `rsyslog`.
- The exact wording of an OpenSSH `Failed password` line and the fixed `port N ssh2` ending on every release.
- The common log format fields (checked from memory, not from the Apache or nginx documentation).

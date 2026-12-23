# Fact check: Linux Administration module 5 (Working with Files and Directories)

Date: 2026-12-23. Checked by `secretary`.

## Pages opened

Official documentation for the Ubuntu 24.04 (noble) packages, read at manpages.ubuntu.com, which carries the GNU coreutils, GNU Bash, less, lsof and systemd manual pages. The GNU manual at gnu.org could not be reached from this environment, so the Ubuntu manual pages were used instead.

- Lesson 1 (touch, mkdir): `touch(1)` (default updates both access and modification times; creates a missing file), `mkdir(1)` (`-p` makes parents and gives no error if the directory exists; `-v` prints a message for each directory created), `ls(1)` (`--time-style`). The default modes (umask 022 giving 755 for directories and 644 for files) and the rules about names were not found on a page opened in this run; see below.
- Lesson 2 (cp, mv): `cp(1)` (`-a` is `-dR --preserve=all`, `-r`, `-i`, `-n`, `-p`, `-v`), `mv(1)` (`-i`, `-n`).
- Lesson 3 (rm, rmdir): `rm(1)` (`-f` ignores nonexistent files and never prompts, `-I` prompts once before removing more than three files or recursively, `--preserve-root` default, `--no-preserve-root`), `shred(1)` (the caution about file systems that do not overwrite in place), `truncate(1)`, `lsof(8)` (`+L1` selects open files that have been unlinked).
- Lesson 4 (viewing files): `tail(1)` (`-f`, `-F` is `--follow=name --retry`, `-n`), `less(1)` (keys `b`, `g`, `G`, `q`, `/`, `?`, `n`, `-N`), `journalctl(1)` (`-u`, `-n`).
- Lesson 5 (wildcards, braces): `bash(1)` (brace expansion with `{x..y}` and zero padding, `[!...]` and `[^...]` negation, a glob with no match is left unchanged unless `nullglob` is set, dot files not matched unless `dotglob` is set).

## Corrections

- Lesson 1, `touch`: it said `touch` only updates the modification time. The manual says it updates the access and modification times. The text, the common-mistakes bullet and the key idea now say both.

## Could not confirm

- The default modes 755 and 644 with umask 022, case-sensitive names and the characters a name may not contain (slash and null): not read on a page in this run.
- The GNU coreutils manual at gnu.org was unreachable, so statements about the exact wording of its prompts, such as the text `cp: -r not specified; omitting directory`, rest on the Ubuntu manual pages and the standard behaviour of GNU `cp`, not on a page that prints that message.
- The error text for `mv report.txt reports/` when `reports` is missing (the lesson says only that it fails) and the exact `Argument list too long` limit were not looked up; the lesson does not state a number.

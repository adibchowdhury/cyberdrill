# Fact check: Linux Administration module 4 (Navigating the Filesystem)

Date: 2026-12-23. Checked by `linux-sim`.

## Pages opened

- Lesson 1 (filesystem hierarchy): man7 `hier(7)` (`/tmp`, `/srv`, `/opt`, `/mnt`, `/media`, `/proc`, `/sys`, `/usr`), Filesystem Hierarchy Standard 3.0, chapters 3 and 4 (root filesystem, `/usr`).
- Lesson 2 (paths): man7 `path_resolution(7)`, `realpath(1)`.
- Lesson 3 (ls, cd, tree): man7 `ls(1)` (`-a`, `-d`, `-h`, `-l`, `-R`, `-t`).
- Lesson 4 (find, locate): man7 `find(1)` (`-name`, `-iname`, `-type`, `-size` with `M` as mebibytes, `-mtime`, `-xtype`, `-exec`), man7 `locate(1)`; Ubuntu package pages for `locate` and `plocate` (noble), Debian package pages for `locate` (bookworm, trixie) and `plocate` (bookworm).
- Lesson 5 (links): man7 `ln(1)`, `link(2)` (`EPERM` for a directory, `EXDEV` across filesystems), `inode(7)` (link count, inode numbers unique per filesystem), `symlink(7)` (dangling links).

## Corrections

- Lesson 1, `/usr`: it said the name is "often read as Unix system resources". Neither `hier(7)` nor the FHS gives that expansion. The text now says what the standard says `/usr` is for: shareable, read-only data.
- Lesson 4, `locate` packages: it said `locate` comes from `plocate` on current Debian and Ubuntu. The package named `locate` there is GNU locate from findutils, and `plocate` is a separate package. The text now says so, and for Red Hat family systems gives a `dnf provides` command to find the package instead of naming one release's package.
- Lesson 5, hard links to directories: it gave "could create loops" as the reason, which no page opened states. The text now gives what `link(2)` documents: the call fails with "Operation not permitted" for a directory.

## Confirmed without change

`/tmp` may be deleted without notice at boot or by a regular job; `/srv`, `/opt`, `/mnt`, `/media`, `/proc`, `/sys` purposes; `ls -a`, `-d`, `-h`, `-l`, `-R`, `-t` meanings; `find` `-iname`, `-xtype`, `-exec ... {} \;`, `-size +50M` with M as 1024 x 1024 bytes, `-mtime` in units of 24 hours; `realpath` prints the resolved absolute name; hard links cannot cross filesystems and share one inode and link count; a dangling symbolic link points to a path that does not exist.

## Could not confirm

- The `/bin`, `/sbin` and `/lib` links to `/usr` (merged /usr) on Debian, Ubuntu and Red Hat releases: no page for this was opened in this run.
- Which package provides `locate` on each Red Hat release: the Red Hat documentation pages opened did not say, which is why the lesson now gives a command instead of a name.
- Default `updatedb` schedule ("usually once a day") and the `tree` package names on `apt` and `dnf`: not checked against a page.
- `/var/log/dpkg.log` on Debian and Ubuntu, and the `whereis` and `which` behaviour: not checked against a page.

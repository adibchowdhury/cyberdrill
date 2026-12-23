# Fact check: Linux Administration module 7 (Editing Text on the Command Line)

Date: 2026-12-23. Checked by `secretary`.

## Pages opened

- Lesson 1 (why editors): `vim(1)` Ubuntu 24.04 manual page (`view` starts read-only), `sudo(8)` (`SUDO_EDITOR`, `VISUAL`, `EDITOR` order), `crontab(1)` (`-e` uses `VISUAL` or `EDITOR`), `select-editor(1)` (stores the choice per user in `~/.selected_editor`; `VISUAL` and `EDITOR` override it).
- Lesson 2 (nano): `nano(1)` Ubuntu 24.04 manual page (`-l`/`--linenumbers`, `-w`/`--nowrap`, `+LINE`, suspension), the GNU nano manual and cheat sheet at nano-editor.org (version 9.4: key bindings, what changed in 4.0 and 8.0).
- Lesson 3 (vim modes): `vim(1)`, `vimtutor(1)`, and the Vim tutor text on github.com/vim/vim ("approximate time required ... is 30 minutes").
- Lesson 4 (search, replace, undo): `vim(1)` only. The vim built-in help (`:help`) could not be opened here.
- Lesson 5 (config safely): `sudo(8)` (the `sudoedit` steps: temporary copies, editor run as the invoking user, copied back), `visudo(8)` (locks the file, checks syntax before installing), `crontab(1)`, `sshd(8)` (`-t` test mode), Ubuntu Server documentation "OpenSSH server" (checks with `sudo sshd -t`, then `sudo systemctl restart ssh.service`).

## Corrections

- Lesson 3: the example turning `Port 22` into `Port 2222` told the reader to type `222` after appending, which gives `Port 22222`. It now says type `22`.
- Lesson 2, `Ctrl+Z`: it said `Ctrl+Z` suspends nano. The nano manual says a plain `Ctrl+Z` does not suspend it by default; suspension is `Ctrl+T` then `Ctrl+Z`. The mistakes bullet now says so, and that `Ctrl+Z` is not undo (`Alt+U` is) and `Ctrl+S` is not a save key in every setup.
- Lesson 2, search: nano 8.0 and newer start a search with `Ctrl+F` and find the next match with `Alt+F`. The lesson now says that, next to the older `Ctrl+W` and `Alt+W`.
- Lesson 5: `crontab -e` was said to "check" the crontab on save. The manual only says the modified crontab is installed when you exit the editor, so the text now says that.

## Could not confirm

- Whether `Alt+W` still finds the next match in nano 8.0 and newer, and which version of nano each distribution ships.
- Lesson 4 vim details (`:set ignorecase`, `:noh`, the `y n a q l` answers of `:s///c`, `u`, `Ctrl+R`, `:e!`, `.` repeat): not checked on a vim help page.
- Whether `systemctl reload ssh` applies a changed `Port` on every Ubuntu release. The Ubuntu Server guide opened here uses `restart` after an edit; the lesson's reload advice for SSH was not confirmed there.
- `sshd` as the service name on Red Hat family systems and `ssh` on Debian and Ubuntu: Ubuntu's guide confirms `ssh.service`; the Red Hat name was not checked.

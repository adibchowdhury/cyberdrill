# Module 7: Editing Text on the Command Line

Almost everything on a Linux server is configured with plain text files, and when you connect over SSH there is no desktop and no mouse. You edit those files inside the terminal. In this module you learn why command-line editors matter, how to use the beginner-friendly `nano`, how to survive and then work well in `vim`, how to search, replace and undo, and how to change important configuration files without breaking the server. By the end you can open a file, make one precise change, check it and keep a way back.

## Lesson 1: Why command-line editors matter on servers

Servers are usually managed remotely, often over a slow link or from a recovery console. A **text editor** that runs inside the terminal works in all of those situations, while a graphical editor often does not.

{{visual:safe-config-edit}}

### Key ideas
- Most Linux configuration lives in **plain text files**, mostly under `/etc`. Changing how a service behaves usually means editing one of them.
- A server often has no graphical desktop at all. Over SSH or a recovery console, a terminal editor is the only kind you can use.
- Two editors are worth knowing. **nano** is small and shows its key commands on screen. **vim** is on nearly every server and is very fast once learned.
- The command `vi` exists on almost every system, but it may be a smaller build of vim or a link to it. Learning vim's core keys means you can work on any server you are handed.
- Your default editor is set by the `EDITOR` and `VISUAL` environment variables. Programs such as `crontab -e` and `visudo` use them to decide which editor to open.
- Editing a system file usually needs root privileges, so you will meet `sudo` here early. You learn it properly in a later module.

### In practice
- Check which editors are installed and which one is the default:

```bash
which nano vim vi
echo "$EDITOR"
```

- On Debian and Ubuntu, pick your default editor from a menu. On Red Hat family systems, set the variable in your shell profile instead:

```bash
select-editor
export EDITOR=nano
```

- Open a file for reading only, to look without risking a change:

```bash
view /etc/hostname
```

### Common mistakes
- Assuming a graphical editor will be available on a server.
- Opening a file in an editor to read it. Use `less` or `cat` and you cannot change it by accident.
- Not knowing how to quit the editor you opened, then closing the terminal and leaving a lock or swap file behind.
- Setting `EDITOR` in one terminal and expecting it to apply to every other login.

### Key terms
- **Text editor**: a program for changing the contents of a text file.
- **Configuration file**: a text file that controls how a program or service behaves.
- **EDITOR / VISUAL**: environment variables that name the editor other programs should open.
- **Environment variable**: a named value that the shell passes on to the programs it starts.

## Lesson 2: Nano: open, edit, save, exit

**nano** works like a simple notepad. You type straight into the file, and a help bar at the bottom lists the main commands. In that bar, `^` means the Ctrl key and `M-` means the Alt key.

### Key ideas
- `nano file` opens a file, or starts a new one if it does not exist. Nothing is written until you save.
- Move with the arrow keys, Home, End, Page Up and Page Down. Type to insert text at the cursor and use Backspace and Delete as you expect.
- Save with `Ctrl+O` (Write Out). nano shows the file name; press Enter to confirm.
- Exit with `Ctrl+X`. If there are unsaved changes, nano asks whether to save: `Y` saves, `N` discards, and `Ctrl+C` cancels and keeps you in the editor.
- `Ctrl+W` searches, `Ctrl+K` cuts the current line, `Ctrl+U` pastes it, and `Ctrl+G` opens the built-in help.
- `nano +42 file` opens the file with the cursor on line 42. The option `-l` (or `--linenumbers`) shows line numbers.

### In practice
- Open a practice file with line numbers (`-l`) and automatic line breaking turned off (`-w`), which keeps one setting on one line:

```bash
nano -lw ~/notes.txt
```

- Typical editing session: type a line, press `Ctrl+O` then Enter to save, then `Ctrl+X` to leave.
- Jump to a setting by searching for it:

```text
Ctrl+W
Port
Enter
```

- Edit a system file you do not own:

```bash
sudo nano /etc/hosts
```

### Common mistakes
- Pressing `Ctrl+X` and answering `N` out of habit, losing the whole session's changes.
- Typing `Ctrl+S` or `Ctrl+Z` as in a desktop editor. In a terminal `Ctrl+Z` suspends the program and sends it to the background; run `fg` to bring it back.
- Forgetting `sudo`, then seeing a read-only warning, or being unable to save the file.

### Key terms
- **Write Out**: nano's name for saving the file.
- **Help bar**: the two lines of shortcuts shown at the bottom of nano.
- **Cursor**: the position where typed text will appear.
- **Buffer**: the copy of the file held in memory while you edit it.

## Lesson 3: Vim: modes, movement and saving

**vim** is a **modal** editor: what a key does depends on the mode you are in. That is why it confuses beginners, and also why it is fast. Learn the modes first and the rest follows.

### Key ideas
- **Normal mode** is where vim starts. Keys are commands, not text. Press `Esc` at any time to return to it.
- **Insert mode** is for typing text. Enter it from normal mode with `i` (insert before the cursor), `a` (append after it), `o` (open a new line below) or `O` (new line above). `I` and `A` insert at the start and end of the line.
- **Visual mode** (`v`) selects text, and **command-line mode** starts when you type `:` in normal mode.
- Move in normal mode with `h` (left), `j` (down), `k` (up) and `l` (right), or the arrow keys. `w` jumps forward a word, `b` back a word, `0` to the start of the line and `$` to the end. `gg` goes to the first line, `G` to the last, and `:42` to line 42.
- Delete with `x` (one character) or `dd` (the whole line). Copy a line with `yy` and paste it with `p`.
- Save and quit from command-line mode: `:w` writes, `:q` quits, `:wq` (or `:x`) does both, and `:q!` quits and throws away changes. `ZZ` in normal mode is the same as `:x`.
- `vimtutor` starts a built-in half-hour interactive lesson. It is the best way to build muscle memory.

### In practice
- Open a file, add a line and leave, saving the result:

```text
vim ~/notes.txt
G          go to the last line
o          open a new line below, now in insert mode
type your text
Esc        back to normal mode
:wq        write and quit
```

- Show line numbers, which helps when an error message names a line:

```text
:set number
```

- Escape from a mess by quitting without saving:

```text
Esc
:q!
```

### Common mistakes
- Typing text while in normal mode. Letters become commands and change the file in surprising ways. If in doubt, press `Esc` and look.
- Typing `:wq` while still in insert mode, which inserts the text `:wq` into the file. Press `Esc` first.
- Panicking and closing the terminal. If vim is interrupted it leaves a `.swp` file; the next time you open the file, vim offers to recover or delete it.
- Pressing `Caps Lock` by accident. `J` and `j` are different commands, and so are `G` and `g`.

### Key terms
- **Modal editor**: an editor whose keys do different things in different modes.
- **Normal mode**: vim's command mode, where keys are commands.
- **Insert mode**: the mode in which typed characters go into the file.
- **Swap file**: a hidden `.swp` file vim keeps while a file is open, used to recover after a crash.

## Lesson 4: Search, replace and undo in vim

Once you can move and type, the next skills are finding text, changing it in bulk and undoing mistakes. These are the commands that make vim worth the effort.

### Key ideas
- In normal mode, `/text` searches forward and `?text` searches backward. `n` jumps to the next match and `N` to the previous one.
- Matches are case-sensitive unless you run `:set ignorecase`. `:noh` clears the highlighting after a search.
- Replace with the **substitute** command: `:s/old/new/` changes the first match on the current line, `:s/old/new/g` changes every match on the line, and `:%s/old/new/g` changes every match in the whole file.
- Add the flag `c` to confirm each change: `:%s/old/new/gc`. vim then asks `y` to change, `n` to skip, `a` for all and `q` to stop.
- Undo with `u` in normal mode and redo with `Ctrl+R`. Repeated `u` keeps stepping back. `:e!` reloads the file from disk and discards every unsaved change.
- `.` repeats the last change, and a count repeats a command: `3dd` deletes three lines, `5j` moves down five.
- If the text you search for contains `/`, such as a path, write the substitute command with another separator, for example `:%s#/var/log#/srv/log#g`.

### In practice
- Find a setting, then jump between matches:

```text
/Port
n
N
```

- Change one value on a numbered line and review each match first:

```text
:%s/8080/8443/gc
```

- Undo a mistake and, if the file is beyond saving, start over from the copy on disk:

```text
u
:e!
```

### Common mistakes
- Using `:%s/old/new/g` without `c` on a config file, which also changes every similar value you did not mean to touch. Search first and count the matches.
- Forgetting that `/` and `.` are special in a search pattern. A search for `1.2.3` also matches `1x2y3`; use `\.` for a literal dot.
- Pressing `u` while in insert mode, which types the letter `u`. Press `Esc` first.
- Reaching for `:q!` when a single `u` would have fixed the error.

### Key terms
- **Substitute**: vim's search-and-replace command, `:s`.
- **Flag**: a trailing letter on a substitute command, such as `g` (all matches) or `c` (confirm).
- **Undo / redo**: step backward or forward through your changes.
- **Pattern**: the text, with optional special characters, that a search looks for.

## Lesson 5: Editing configuration files safely: backups and sudoedit

A mistyped line in a configuration file can stop a service from starting, or lock you out of the server. The habits in this lesson protect you: copy first, change one thing, test before applying and keep a way back.

### Key ideas
- **Back up before you edit.** Copy the file with a name that records the date, and keep ownership and permissions with `-a` (archive) or `-p`.
- `sudoedit file` (the same as `sudo -e file`) copies the file to a temporary location, opens it in your own editor as your normal user, and writes the result back as root when you save. The editor itself never runs as root. It uses the editor named in `SUDO_EDITOR`, `VISUAL` or `EDITOR`.
- Some files have a dedicated safe editor. `visudo` edits the sudoers file, locks it against two people editing at once and refuses to save a syntax error. `crontab -e` edits your scheduled jobs and checks them when you save.
- **Test the syntax** before you restart anything. Many services include a check command, such as `sshd -t`, `nginx -t` or `apachectl configtest`.
- After a valid change, ask the service to read its configuration again with `sudo systemctl reload <service>` (if the service supports reload) or `restart` (if it does not).
- `diff -u old new` shows exactly what changed between two files. Review it before and after, so you can prove you changed one line only.
- Keep a second session open when you edit anything that controls remote access, such as the SSH configuration. If the new setting is wrong, the open session still lets you roll back.

### In practice
- Back up, edit, compare and verify a setting in a made-up application file:

```bash
sudo cp -a /etc/myapp/app.conf /etc/myapp/app.conf.bak-2026-12-15
sudoedit /etc/myapp/app.conf
diff -u /etc/myapp/app.conf.bak-2026-12-15 /etc/myapp/app.conf
grep -n '^port' /etc/myapp/app.conf
```

- Check an SSH change before applying it, then reload the service:

```bash
sudo sshd -t
sudo systemctl reload ssh
```

- On Red Hat family systems the SSH service is named `sshd`. On Debian and Ubuntu it is `ssh`.
- Roll back by copying the saved file over the changed one:

```bash
sudo cp -a /etc/myapp/app.conf.bak-2026-12-15 /etc/myapp/app.conf
```

### Common mistakes
- Editing the only copy of a file with no backup, then not remembering the original value.
- Running `sudo vim` or `sudo nano` and leaving the editor open with root rights for a long time. Prefer `sudoedit`.
- Editing `/etc/sudoers` or SSH settings directly, and locking yourself out of the server.
- Restarting a service before checking the syntax, turning a typo into an outage.

### Key terms
- **Backup**: a copy of a file made before changing it, so you can restore the original.
- **sudoedit**: a way to edit a root-owned file safely, with your own editor and a temporary copy.
- **visudo**: the checked editor for the sudoers file.
- **Syntax check**: a test that reads a configuration file and reports errors without applying it.
- **Reload**: telling a running service to read its configuration again without a full restart.

# Module 7: Editing Text on the Command Line

Almost everything on a Linux server is configured with plain text files, and when you connect over SSH there is no desktop and no mouse. You edit those files inside the terminal. In this module you learn why command-line editors matter, how to use the beginner-friendly `nano`, how to survive and then work well in `vim`, how to search, replace and undo, and how to change important configuration files without breaking the server. By the end you can open a file, make one precise change, check it and keep a way back.

## Lesson 1: Why command-line editors matter on servers

Picture this: a web server at your company stops accepting connections after a change, and the fix is one line in a configuration file. You are not in the office. You have a terminal window connected over SSH to a machine in a data centre. There is no desktop on that machine, no mouse, and nobody to walk over and open a program for you. To fix the problem you must change a text file using only the terminal. This lesson explains why that is the normal situation on Linux servers and which tools you will use.

### Why so much of Linux is plain text

Linux keeps the settings of the system and its services in **configuration files**, which are ordinary text files that a program reads when it starts. The SSH server reads `/etc/ssh/sshd_config`, the list of known hostnames lives in `/etc/hosts`, and the web server nginx reads `/etc/nginx/nginx.conf`. Most of these live under the `/etc` directory, which module 4 introduced. Because they are plain text, you can read them, copy them, compare two versions and store them in version control, all with tools you already know, such as `cat`, `cp` and `grep`.

The consequence is simple: to change how a service behaves, you usually change a line of text. The skill you need is a safe, reliable way to do that.

### Why a graphical editor is not the answer

A server is often installed without a graphical desktop, since a desktop uses memory and adds software that needs updates and could have security problems. Even when a desktop exists, you rarely reach it. Over SSH, only text travels between your machine and the server. The same applies to a recovery console, the minimal text prompt you reach when a machine will not boot normally. Those environments are exactly when you most need to edit a file.

An editor that runs inside the terminal solves all of this. It draws its interface with text characters and uses only the keyboard, so it works over a slow link, in a recovery console and inside a container. It also starts instantly, because it is small.

{{visual:safe-config-edit}}

The diagram shows the safe way to change a file, which the last lesson in this module teaches in detail. Follow it from left to right: you make a copy, change the file, check the change and only then apply it. Opening an editor is just one step in that routine, and a careful administrator treats the other steps as equally important.

### The two editors to learn

Two terminal editors matter for a beginner. **nano** is small and easy. When it opens, a help bar at the bottom lists the main commands, so you can use it the first time without any training. It is the right tool when you need to make a quick change and do not want to think about the editor.

**vim** is the other one. It is harder to start with because it works in modes, which the third lesson explains, but it is installed on almost every server and is very fast for someone who knows it. There is also a command called `vi`. On most systems it is either vim or a smaller, simpler build of vim, and the basic keys you learn work in both. When you log in to a machine you have never seen, `vi` is the editor you can nearly always count on.

If you learn only nano, you will be stuck on the rare machine without it. If you learn only vim, you will lose time on easy edits. Learn nano first, then learn enough vim to work comfortably.

### Which editor opens by default

Some programs open an editor for you. When you run `crontab -e` to edit your scheduled jobs, or `visudo` to edit the sudo rules, the program has to decide which editor to start. It reads two **environment variables**, which are named values the shell hands to every program it starts. `VISUAL` names a full-screen editor and `EDITOR` names a simpler fallback. Most programs check `VISUAL` first and then `EDITOR`; if neither is set they pick a built-in default, which differs by system.

You can see the current value with `echo "$EDITOR"`. On Debian and Ubuntu, the command `select-editor` shows a menu and saves your choice for your account. On Red Hat family systems such as RHEL, you set the variable yourself by putting a line such as `export EDITOR=nano` in your shell's startup file, `~/.bashrc`. Setting it in one open terminal only affects that terminal and the programs started from it, which surprises many beginners.

### A word about root and editing system files

Most files in `/etc` belong to the root user and cannot be changed by an ordinary account. To edit them you must use `sudo`, which runs a command with administrator rights. This module uses `sudo` as a tool you will need, without explaining its inner workings. Module 12 teaches it properly. The important point for now is that an editor started with `sudo` can change any file on the system, so it deserves care. The final lesson in this module shows a safer way to do it.

### In practice

- Check which editors are installed and which one is the default:

```bash
which nano vim vi
echo "$EDITOR"
```

`which` prints the path of each program it finds and prints nothing for one that is missing. If `echo` prints an empty line, no default has been set.

- On Debian and Ubuntu, pick your default editor from a menu. On Red Hat family systems, set the variable in your shell profile instead:

```bash
select-editor
export EDITOR=nano
```

- Open a file for reading only, to look without risking a change:

```bash
view /etc/hostname
```

`view` starts vim in read-only mode, so you cannot save changes by accident. Quit with `:q`. On some minimal systems `view` is not installed; `less /etc/hostname` does the same job.

### Common mistakes

- Assuming a graphical editor will be available on a server.
- Opening a file in an editor to read it. Use `less` or `cat` and you cannot change it by accident.
- Not knowing how to quit the editor you opened, then closing the terminal and leaving a lock or swap file behind.
- Setting `EDITOR` in one terminal and expecting it to apply to every other login.

### Key ideas

- Most Linux configuration lives in plain text files, mostly under `/etc`, so changing a service usually means editing one.
- A server often has no desktop, and over SSH or a recovery console only a terminal editor works.
- nano is small and shows its commands on screen. vim is on nearly every server and is fast once learned.
- `VISUAL` and `EDITOR` decide which editor other programs open.
- Editing a system file usually needs `sudo`, so edit with care.

### Key terms

- **Text editor**: a program for changing the contents of a text file.
- **Configuration file**: a text file that controls how a program or service behaves.
- **EDITOR / VISUAL**: environment variables that name the editor other programs should open.
- **Environment variable**: a named value that the shell passes on to the programs it starts.

## Lesson 2: Nano: open, edit, save, exit

Suppose a colleague asks you to add a line to `/etc/hosts` so that the name `intranet` points to an internal server. You want to do it in under a minute, without learning an editor first. nano is made for this. It behaves like a simple notepad inside the terminal: you type, the text appears, and a help bar tells you which keys do what. This lesson takes you through one complete editing session and then covers the commands you will use again and again.

### Opening a file and reading the screen

You start nano by giving it a file name: `nano notes.txt`. If the file exists, nano loads it. If it does not, nano opens an empty screen that will become a new file when you save. Nothing is written to disk until you save, so opening a file is harmless.

The screen has three parts. The top line shows the program name and the file name, with the word `Modified` once you have changed something. The large middle area is the text itself. The bottom two lines are the **help bar**, a list of shortcuts. In the help bar, `^` stands for the Ctrl key, so `^X` means Ctrl+X, and `M-` stands for the Alt key (called Meta), so `M-U` means Alt+U. The labels such as `Write Out` and `Exit` tell you what each shortcut does.

### The cursor and the buffer

While you edit, nano keeps a copy of the file in memory, called the **buffer**. Everything you type changes the buffer, not the file on disk. This is why you can change your mind: until you save, the file on disk is untouched. When you save, nano writes the buffer to the disk file.

Move the **cursor**, the spot where the next typed character will appear, with the arrow keys. Home and End jump to the start and end of the line, and Page Up and Page Down move a screen at a time. Type to insert text at the cursor, and use Backspace and Delete as in any other program.

### Saving and leaving

Saving and exiting are two separate steps, and beginners often mix them up.

To save, press `Ctrl+O`. The name is **Write Out**. nano then shows the file name at the bottom and waits; press Enter to confirm. You can change the name here to save a copy under a different name.

To leave, press `Ctrl+X`. If you have unsaved changes, nano asks `Save modified buffer?`. Answer `Y` to save, which leads to the same file-name prompt, `N` to throw the changes away, or press `Ctrl+C` to cancel and go back to editing. If nothing has changed, nano simply exits.

A full session therefore looks like this: open the file, type your change, press `Ctrl+O`, press Enter, press `Ctrl+X`.

### Searching, cutting and moving around

Large configuration files can run to hundreds of lines, so scrolling is slow. Press `Ctrl+W`, which is called Where Is, type a word and press Enter, and the cursor jumps to the next match. Press `Alt+W` to jump to the next match. In nano 8.0 and newer, `Ctrl+F` also starts a search and `Alt+F` finds the next match, so if a shortcut here does nothing on your machine, check `Ctrl+G` or the help bar for your version.

To delete or move a whole line, press `Ctrl+K`, which cuts the line where the cursor is. The cut line is held in a temporary place, and `Ctrl+U` pastes it at the cursor. Cut a line, move the cursor, paste, and you have moved the line. Cut without pasting and the line is deleted. If you make a mistake, `Alt+U` undoes the last change and `Alt+E` redoes it.

If an error message tells you there is a problem on line 42, start nano with `nano +42 file` and the cursor will be on that line. The option `-l` (also written `--linenumbers`) shows line numbers down the left side, which makes it much easier to match an error message to the text. The option `-w` (also `--nowrap`) stops nano from breaking long lines in two. That matters for configuration files, where one setting must stay on one line.

When you forget a key, `Ctrl+G` opens nano's built-in help.

### Editing a file you do not own

Files in `/etc` belong to root, so an ordinary user can open them but not save. If you run `nano /etc/hosts` as yourself, nano shows a message such as `[ File '/etc/hosts' is unwritable ]` at the bottom, and saving fails with a permission error. The quick fix is to start nano with administrator rights: `sudo nano /etc/hosts`. The last lesson in this module explains why `sudoedit` is a safer choice, but for a quick change on your own practice machine, `sudo nano` works.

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

- Add the intranet name to the hosts file. The line maps an address to a name:

```bash
sudo nano /etc/hosts
```

At the end of the file, type `10.0.0.25 intranet`, save with `Ctrl+O` and Enter, and exit with `Ctrl+X`. Then check it with `ping -c 1 intranet`.

### Common mistakes

- Pressing `Ctrl+X` and answering `N` out of habit, losing the whole session's changes.
- Expecting desktop shortcuts. In nano, `Ctrl+Z` does not undo (use `Alt+U`), and `Ctrl+S` is not a save key in every setup, so rely on `Ctrl+O`. Nano can be suspended to the background with `Ctrl+T` then `Ctrl+Z`; run `fg` to bring it back.
- Forgetting `sudo`, then seeing a read-only warning, or being unable to save the file.
- Letting nano break a long line in two in a file where each setting must be on one line. Use `-w`.

### Key ideas

- `nano file` opens a file, or starts a new one. Nothing is written until you save.
- Save with `Ctrl+O` and Enter. Exit with `Ctrl+X`, answering `Y` to save or `N` to discard.
- `Ctrl+W` searches, `Ctrl+K` cuts a line, `Ctrl+U` pastes it and `Ctrl+G` opens help.
- `nano +42 file` starts on line 42, `-l` shows line numbers and `-w` stops line breaking.
- System files need `sudo` to save.

### Key terms

- **Write Out**: nano's name for saving the file.
- **Help bar**: the two lines of shortcuts shown at the bottom of nano.
- **Cursor**: the position where typed text will appear.
- **Buffer**: the copy of the file held in memory while you edit it.

## Lesson 3: Vim: modes, movement and saving

Many people open vim by accident, type a few letters, see the screen do odd things, and cannot find the way out. This lesson exists so that never happens to you. vim looks strange at first because it is a **modal** editor: the same key does different things depending on the mode you are in. Once you understand the modes, vim stops being mysterious, and its speed becomes useful on any server you work on.

### Why vim has modes

In nano and in a desktop editor, every key you press types a character, and commands need Ctrl or Alt held down. vim takes the opposite approach. In its main mode, plain keys are commands: `x` deletes a character, `w` moves forward one word, `dd` deletes a line. Because commands need no modifier keys, your hands stay on the main keys and you can do a lot with few keystrokes. To type text you switch to a different mode, and switch back when you are done.

That is the entire design. The confusion comes from not knowing which mode you are in.

### The modes you need

**Normal mode** is where vim starts. Keys are commands, not text. If you open a file and start typing a sentence, you will run commands rather than write words. You can always return to normal mode by pressing `Esc`. When in doubt, press `Esc` once or twice.

**Insert mode** is for typing text, like an ordinary editor. You enter it from normal mode with a key that also decides where the text will go: `i` inserts before the cursor, `a` appends after it, `o` opens a new line below the current one, and `O` opens one above. Capital `I` inserts at the start of the line and `A` at the end. vim shows `-- INSERT --` at the bottom while you are in this mode. That label is the quickest way to know where you are.

**Command-line mode** starts when you type `:` in normal mode. The cursor drops to the bottom of the screen where you type a command and press Enter. This is where saving, quitting and later searching and replacing happen.

**Visual mode**, started with `v`, lets you select text with the movement keys so that a command applies to the selection.

### Moving around

In normal mode you move with `h` (left), `j` (down), `k` (up) and `l` (right). The arrow keys work too, and on a modern system they work in insert mode as well. The letter keys exist because they sit under your fingers, and many vim users never reach for the arrows.

For larger moves, `w` jumps forward one word and `b` back one word. `0` moves to the start of the line and `$` to the end. `gg` goes to the first line of the file, and `G` to the last. To go to a particular line, type its number after a colon: `:42` and Enter. A count in front of a movement repeats it, so `5j` moves down five lines.

### Changing text

From normal mode, `x` deletes the character under the cursor and `dd` deletes the whole line. `yy` copies ("yanks") the line, and `p` pastes it below the cursor. A deleted line is also placed in vim's register, so `dd` followed by `p` moves a line. To change a value, you often move to it, delete with `x` or `dd`, and enter insert mode with `i` or `o` to type the new text. A small example makes the rhythm clear. To change `Port 22` to `Port 2222`, move onto the last character with `$`, press `a` to append, type `22`, and press `Esc`. Each step is a separate mode switch, and with practice the whole thing takes a second.

### Saving and quitting

All of this happens in command-line mode, after pressing `Esc` and then `:`. The command `:w` writes the file to disk. `:q` quits, but refuses if there are unsaved changes. `:wq` writes and quits. `:x` does the same but only writes when there is something to write. `:q!` quits and throws away all changes, and the exclamation mark means "I know, do it anyway". In normal mode, `ZZ` (two capital Z) works like `:x`.

If you remember only one thing, remember this escape route: press `Esc`, type `:q!` and press Enter. You will be out without changing the file.

### Practising

The command `vimtutor` opens a short interactive course inside vim, using a copy of a practice file, so nothing real can be harmed. It takes about half an hour. Doing it once is worth more than reading about vim for hours, because the keys become habits only through use. After the tutor, use vim for every small edit on your practice machine for a week. The first days feel slow, then the keys start to come without thought, and that is the point at which vim becomes the faster editor.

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

### Key ideas

- vim is modal. In normal mode keys are commands, and `Esc` always takes you back to it.
- Enter insert mode with `i`, `a`, `o` or `O`, and look for `-- INSERT --` at the bottom.
- Move with `h`, `j`, `k`, `l`, `w`, `b`, `0`, `$`, `gg` and `G`. Delete with `x` and `dd`, copy with `yy`, paste with `p`.
- `:w` saves, `:q` quits, `:wq` or `:x` does both and `:q!` quits without saving.
- `vimtutor` is the best way to learn the keys.

### Key terms

- **Modal editor**: an editor whose keys do different things in different modes.
- **Normal mode**: vim's command mode, where keys are commands.
- **Insert mode**: the mode in which typed characters go into the file.
- **Swap file**: a hidden `.swp` file vim keeps while a file is open, used to recover after a crash.

## Lesson 4: Search, replace and undo in vim

Imagine a web application's configuration file with the port number 8080 mentioned in twelve places, and you have been asked to move it to 8443. Changing each one by hand is slow and you are likely to miss one. A search-and-replace does it in a single command, and an undo makes it safe to try. This lesson teaches how to find text, change it in bulk and take a mistake back, using vim, which you met in the previous lesson.

### Finding text

From normal mode, type `/` followed by the text and press Enter. The cursor jumps to the next match below. Typing `?` instead searches upward. After the first search, `n` repeats it in the same direction and `N` goes the other way, so you can step through every match.

By default a search is case-sensitive, so `port` does not find `Port`. The command `:set ignorecase` makes it ignore case for the session. After searching, vim usually highlights the matches. `:noh` (no highlight) removes the highlighting until the next search.

The text after `/` is a **pattern**, not just a plain word. A few characters have special meaning. A dot `.` matches any single character, so searching for `1.2.3` also matches `1x2y3`. To match a real dot you write `\.`. Remember this whenever your search text contains a dot, which includes every IP address and file name.

### Replacing text

The **substitute** command changes text. You type it in command-line mode, so after the colon. Its shape is `:s/old/new/`. The letters between the slashes are the pattern to find and the text to put in its place. With no range in front, it works on the current line only and changes only the first match on that line.

Two additions give it more reach. A flag `g` after the last slash means "global", every match on the line instead of just the first. A range before the `s` chooses which lines are affected, and `%` means the whole file. Putting them together, `:%s/8080/8443/g` replaces every 8080 in the file with 8443.

That command is powerful and dangerous. Suppose the file also contains a line `timeout 18080`. The pattern `8080` matches inside it too, and you have silently changed an unrelated setting. The safeguard is the flag `c`, for confirm: `:%s/8080/8443/gc`. vim stops at each match and asks. Press `y` to change it, `n` to skip it, `a` to change all the remaining matches, `q` to stop, or `l` to change this one and then stop. Using `c` the first time you change a configuration file costs a few keystrokes and saves a lot of trouble.

If the text you search for contains slashes, such as a path, the slash in the command becomes confusing. vim accepts almost any other character as the separator, so you can write `:%s#/var/log#/srv/log#g`, which is much easier to read than escaping every slash.

### Undoing and redoing

Mistakes are normal and vim keeps a history of your changes. In normal mode, `u` undoes the last change. Press it again to go back another step, and keep going as far as you need. `Ctrl+R` redoes what you undid. A single substitute across the whole file counts as one change, so one `u` reverses it entirely.

The undo history also protects you from the most common slip, which is a command typed in the wrong mode. If your keystrokes changed the file in ways you did not intend, do not try to repair them by hand. Press `Esc`, press `u` until the file looks right again, and carry on. Undo is cheap and manual repair is where new mistakes come from.

If you have made a mess and do not trust the undo history, `:e!` reloads the file from disk and discards every unsaved change. That is the "start again" button, and it only works because nothing has been saved yet. Once you have written the file with `:w`, `:e!` reloads the new version, not the original, and only the undo history or your backup helps.

### Repeating work

The dot key `.` in normal mode repeats the last change. If you change one word, move to the next and press `.`, and the same change is made there. A number in front repeats a command that many times: `3dd` deletes three lines, and `5j` moves down five. These are small features but they remove a lot of retyping. For example, to comment out five consecutive lines you could edit each by hand, but with `.` you can change the first line, move down with `j`, and repeat the change with one key each time.

### In practice

- Find a setting, then jump between matches:

```text
/Port
n
N
```

- Change one value and review each match first:

```text
:%s/8080/8443/gc
```

Answer `y` to change, `n` to skip, and `q` to stop when you are done.

- Undo a mistake and, if the file is beyond saving, start over from the copy on disk:

```text
u
:e!
```

- Replace a directory path without escaping slashes:

```text
:%s#/var/log/myapp#/srv/log/myapp#g
```

### Common mistakes

- Using `:%s/old/new/g` without `c` on a config file, which also changes every similar value you did not mean to touch. Search first and count the matches.
- Forgetting that `/` and `.` are special in a search pattern. A search for `1.2.3` also matches `1x2y3`; use `\.` for a literal dot.
- Pressing `u` while in insert mode, which types the letter `u`. Press `Esc` first.
- Reaching for `:q!` when a single `u` would have fixed the error.

### Key ideas

- `/text` searches forward, `?text` backward, and `n` and `N` step through the matches.
- `:s/old/new/` replaces on one line, `g` replaces all matches on the line and `%` extends it to the whole file.
- Add `c` to confirm each change. It is the safe way to edit a configuration file.
- `u` undoes and `Ctrl+R` redoes. `:e!` reloads the file from disk and drops unsaved changes.
- Choose another separator, such as `#`, when the text contains slashes.

### Key terms

- **Substitute**: vim's search-and-replace command, `:s`.
- **Flag**: a trailing letter on a substitute command, such as `g` (all matches) or `c` (confirm).
- **Undo / redo**: step backward or forward through your changes.
- **Pattern**: the text, with optional special characters, that a search looks for.

## Lesson 5: Editing configuration files safely: backups and sudoedit

On a laptop, a typo in a document costs you a few minutes. On a server, a typo in the wrong file can stop a service for every user, or lock you out of the machine you are editing from. This lesson puts together the habits of careful administrators: back the file up, change one thing, test the change before you apply it, and keep a way to go back. Carry one example through the lesson: you must change the port in the SSH server's configuration file, a change that cuts you off if you get it wrong.

### Make a copy before you touch anything

The first rule costs nothing: copy the file. Use a name that records the date so that you know which copy is which, for example `sudo cp -a /etc/ssh/sshd_config /etc/ssh/sshd_config.bak-2026-12-23`. The option `-a` (archive) keeps the file's owner, permissions and timestamps along with its contents. A plain `cp` made by root would keep the contents but could change details that the service cares about. With the copy in place, the worst outcome of the edit is a one-line command that puts the file back. Many administrators also keep the original from before their first change, since a series of small edits can drift a long way from the vendor's defaults and you may one day need to see the defaults again. Some packages also ship a sample file for exactly that purpose, but a copy of your own is always at hand.

### Edit with sudoedit instead of sudo and an editor

You need root rights to change `/etc/ssh/sshd_config`. The obvious way is `sudo nano` or `sudo vim`, but that starts the whole editor as root. Editors are large programs. They can run shell commands (vim can with `:!`), open other files and load plugins. A root editor is more power than the job needs.

`sudoedit` is the safer route. You run `sudoedit /etc/ssh/sshd_config`, which is the same as `sudo -e`. It copies the file to a temporary location, opens that copy in your editor running as your own ordinary user, and when you save and quit, it copies the result back over the original as root. The editor never runs with root rights. It chooses the editor from the `SUDO_EDITOR` variable, then `VISUAL`, then `EDITOR`, so if it opens an editor you dislike, set one of these.

Some files have an editor made specifically for them, and you should always use it. `visudo` edits the sudo rules, locks the file so two people cannot change it at once, and refuses to save a file with a syntax error that would break `sudo` for everyone. `crontab -e` edits your scheduled jobs and installs the new version when you leave the editor.

### Check the change before you apply it

Saving a file does not change a running service. The service read its configuration when it started and does not look at the file again until you tell it to. This gives you a chance to test the file first, and most services provide a command for it. For SSH it is `sudo sshd -t`, which reads the configuration and prints an error and a line number if anything is wrong, and prints nothing when the file is fine. Others include `nginx -t` and `apachectl configtest`. Make this check part of every edit.

To see exactly what you changed, compare the backup with the new file using `diff -u`: `diff -u /etc/ssh/sshd_config.bak-2026-12-23 /etc/ssh/sshd_config`. Lines starting with `-` were removed and lines starting with `+` were added. If you meant to change one line, the output should show one removed line and one added line. Anything more is an accident you can now see and fix.

### Apply the change and keep a way back

When the test passes, tell the service to read the file again. `sudo systemctl reload ssh` asks the service to re-read its configuration without dropping its connections, when the service supports it. If it does not, `restart` stops and starts it. A reload is gentler, because a restart ends connections that are open, but a restart is the right choice when the service documents that a setting only takes effect at start. Either way, check afterwards with `systemctl status ssh` that the service is still running and has not failed on the new file. Note the service name: it is `ssh` on Debian and Ubuntu and `sshd` on Red Hat family systems.

Changes to remote access need one more precaution. Keep your current SSH session open and, before closing it, open a second session in another terminal to prove the new setting works. If the new login fails, the first session is still connected and you can restore the backup with `sudo cp -a` and reload. If you close it first and the setting is wrong, you may be locked out of a machine in another building.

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

### Key ideas

- Back up first with `cp -a` and a dated name.
- `sudoedit` edits a root-owned file with your own editor on a temporary copy, so the editor never runs as root.
- Use `visudo` for sudoers, because it checks the syntax before it saves, and `crontab -e` for cron, because it installs your change for you.
- Test with the service's syntax check, such as `sshd -t`, before you reload.
- Review the change with `diff -u`, and keep a second SSH session open until the new setting is proven.

### Key terms

- **Backup**: a copy of a file made before changing it, so you can restore the original.
- **sudoedit**: a way to edit a root-owned file safely, with your own editor and a temporary copy.
- **visudo**: the checked editor for the sudoers file.
- **Syntax check**: a test that reads a configuration file and reports errors without applying it.
- **Reload**: telling a running service to read its configuration again without a full restart.

# Module 53: Git for Administrators

Administrators change files all day: scripts, service configuration, unit files, playbooks. Without a record, nobody can say who changed a file, when, or why, and a bad edit can be hard to undo. Git is the standard tool for keeping that record. This module covers the everyday commands, enough to put your scripts and configuration under version control, work safely on a change and share it through a remote. One example runs through it: Sam Okafor, a sysadmin, keeps a folder of backup scripts and the configuration of the server `web01`, and wants every change to them recorded, reviewable and reversible.

## Lesson 1: Why version control

Sam edits `backup.sh` on Monday and the nightly backup works. On Thursday someone else changes it, and on Friday the backup fails. Sam has no way to see what changed, no way to ask who did it and why, and no copy of the Monday version to go back to. A common reaction is to keep copies with names like `backup.sh.old` and `backup.sh.final2`, which soon stops being a record of anything. **Version control** is the proper answer: a system that stores every saved state of a set of files, with a message saying why it changed. This lesson explains what git is, how it differs from a backup, and how to set it up. After it you will be able to create a repository and tell git who you are.

### What problem version control solves

Version control answers four questions an administrator is asked constantly. What changed? Who changed it? Why? And how do we go back? Each change is saved as a **commit**: a snapshot of the tracked files together with a message, the author's name and the time. Because commits pile up in order, the collection of them, the **history**, is a complete record of how the files reached their present state. To return to Monday's `backup.sh` you ask for the commit from Monday. To find out why a line exists, you read the message of the commit that added it.

Git is the version control system almost everyone uses, and it fits administration well because it works on text, which is what scripts, configuration files, unit files and playbooks are. It is a poor fit for large binary files, logs and database files, which change constantly and cannot be compared line by line.

### How git stores things

A **repository**, or repo, is a folder whose history git tracks. Git keeps that history in a hidden folder named `.git` inside it. You work on ordinary files in the folder as usual, and git watches them. This also means the history is only as safe as that folder: delete `.git` and the history is gone, although the current files remain.

Git is **distributed**. Each copy of a repository, called a clone, holds the full history, not just the latest files. That has practical effects. You can commit, read history and create branches with no network connection and no server. Many people can have complete copies, and any copy can be used to rebuild another. A server that hosts a shared repository is a convenience for sharing, not a requirement for using git, a point lesson 4 returns to.

### Why git is not a backup

It is tempting to think a repository protects your data. It does not, for two reasons. Git stores only what you commit, so a server's databases, logs and uncommitted edits are not in it. And a repository that exists only on one disk is lost with that disk, together with all of its history. Git is a record of how your files changed. A backup is a separate copy of your data, kept somewhere else, that you have tested restoring. A sound setup has both: repositories pushed to a second place, and backups of the systems themselves.

### What goes in a repository

Decide early what belongs in each repository, because it is awkward to reorganise later. A repository of administration scripts is a good start: small, text-only and useful to everyone on the team. Configuration for a particular service, or the playbooks for a project, can each have their own repository, so that history stays readable and access can be given separately. Keep generated files, downloaded installers and anything that holds a password out of them. If you are unsure whether something belongs, ask whether a colleague who clones the repository would need it to do the work, and whether it would be safe for them to see.

### Telling git who you are

Every commit records a name and an email address, so git needs them before your first commit. If you skip this, git guesses from your user name and the server's host name, and the history fills with commits from `sam@web01.localdomain`, which helps nobody. Set the values once with `git config --global`, which stores them in the file `~/.gitconfig` for your user. Settings can also be made for one repository (the default, without `--global`) or for the whole system (`--system`), and the narrower one wins. `git config --list --show-origin` shows every setting and the file it comes from, which is the way to find out where a surprising value is set.

It is worth setting the name of the first branch too. Git's historic default is `master`, and many hosting services now use `main`. Setting `init.defaultBranch` to `main` means every new repository starts with the name your team uses.

### In practice

Check that git is installed, then set your identity and default branch once per user:

```bash
git --version
git config --global user.name "Sam Okafor"
git config --global user.email "sam@example.com"
git config --global init.defaultBranch main
```

Create a repository for scripts. `git init` creates the hidden `.git` folder and `git status` reports what git sees, which at the start is nothing to commit:

```bash
mkdir ~/admin-scripts && cd ~/admin-scripts
git init
git status
```

List your settings and where each one comes from:

```bash
git config --list --show-origin
```

### Common mistakes

- Treating git as a backup and keeping the only copy of a repository on the server it describes.
- Skipping the identity settings, so commits carry a guessed name and address.
- Running `git init` in the home directory, which makes every file under it a candidate for tracking.
- Putting large archives, logs or database dumps into a repository.

### Key ideas

- Version control answers what changed, who changed it, why, and how to go back.
- A repository is a folder with a `.git` directory that holds its history. Git suits text files.
- Git is distributed: every clone holds the full history and works offline.
- Git is not a backup. Push repositories to a second place and back up the systems separately.
- Set `user.name`, `user.email` and `init.defaultBranch` before the first commit.

### Key terms

- **Repository**: a folder with a `.git` directory holding its history.
- **Commit**: a saved snapshot of tracked files with a message, an author and a time.
- **Distributed**: every copy holds the full history.
- **`git config`**: reads and sets git settings at system, user (`--global`) or repository level.

## Lesson 2: Commit and history

Sam has changed two things in `backup.sh`: a fix for the retention period, and a tidy-up of the comments. If both go into one record, nobody can undo the fix without losing the tidy-up. Git lets Sam choose exactly which changes go into each commit, through a middle step called the staging area. This lesson teaches the cycle of editing, staging and committing, how to read what you did, and how to undo mistakes safely, including the difference between undoing local work and undoing something already shared. After it you will be able to build a clean, readable history.

### The three places a file can be

Git thinks of a file as being in one of several states. A new file git has never seen is **untracked**. Once you tell git to include it with `git add`, it is **staged**: placed in the **staging area**, sometimes called the index, which is where the next commit is assembled. When you run `git commit`, git records exactly what is staged and nothing else. After that the file is **committed**, and if you edit it again, the new changes are **unstaged** until you `git add` it once more.

The staging area is what lets one working session produce several clean commits. Sam edits two parts of `backup.sh`, stages and commits the retention fix with `git add -p` or by adding only the relevant files, and then commits the tidy-up separately. The result is two commits, each with one purpose, so either can be reverted alone.

Three commands show where you stand. `git status` lists untracked, unstaged and staged files. `git diff` shows the unstaged changes line by line. `git diff --staged` shows what the next commit will contain, which is the last check before you commit. Make a habit of reading it, because it is the cheapest way to notice a stray file or a debug line.

### Writing a commit that is worth having

A commit is only useful later if its message says why the change was made. The code itself shows what changed, but not the reason. A good message starts with a short summary line of about 50 characters, written as an instruction: "Keep seven days of backups". If the reason needs more, leave a blank line and add a few sentences. Messages such as "update" or "fix" tell the next reader nothing. A good commit also does one thing. A mixed commit is hard to review and impossible to partly undo.

### Reading history

`git log` lists commits, newest first. `git log --oneline` shows one line each, which is easier to scan. `git log -p backup.sh` shows every change to one file, with the actual edits, and `git show HEAD` shows the latest commit in full. `HEAD` is git's name for the commit you currently have checked out, which is normally the latest on your branch. Each commit has a long identifier, and the first seven or so characters are enough to name it in other commands. You can also filter history, for example `git log --since="1 week ago"` or `git log --author=Sam`, which is how you answer "what changed this week?".

### Undoing things safely

Git offers different undo tools for different situations, and choosing the right one matters. For work you have not committed, `git restore <file>` throws away unstaged edits, and cannot be reversed, because git never stored them. `git restore --staged <file>` takes a file out of the staging area but keeps your edits. For a commit you made but have not shared, `git commit --amend` replaces the latest commit, for example to fix its message or add a forgotten file.

Once a commit has been shared, rewriting it is dangerous, since others may already have it. Use `git revert <commit>` instead. It creates a new commit that reverses the old one, so the history stays truthful: it shows the mistake and its correction. In a shared system that is what you want.

### Keeping files out with .gitignore

Some files should never be tracked: logs, virtual environments and files holding secrets such as `.env`. A file named `.gitignore` lists patterns, one per line, and git leaves matching untracked files alone. The rule has a limit that surprises many people: ignoring a path does nothing for a file git already tracks. To stop tracking such a file, use `git rm --cached <file>`, which removes it from git but leaves it on disk, and commit that change. Patterns work like file-name globs: `*.log` matches any log file, a trailing slash such as `.venv/` matches a directory, and a leading `!` re-includes something an earlier line excluded.

### In practice

Create the first commit. The script is made executable with `chmod`, staged with `git add`, and committed with a message:

```bash
cd ~/admin-scripts
printf '#!/usr/bin/env bash\necho "backup started"\n' > backup.sh
chmod +x backup.sh
git add backup.sh
git commit -m "Add backup script skeleton"
```

Edit the file, review the change in both stages, then commit it:

```bash
git status
git diff
git add backup.sh
git diff --staged
git commit -m "Log a start message in the backup script"
```

Read the history of the repository and of one file:

```bash
git log --oneline
git show HEAD
git log -p backup.sh
```

Ignore patterns, and keep secrets out of the repository:

```bash
printf '*.log\n.env\n.venv/\n' > .gitignore
git add .gitignore
git commit -m "Ignore logs, .env and virtual environments"
```

Discard an unwanted edit, and unstage a file added by mistake:

```bash
git restore backup.sh
git restore --staged backup.sh
```

Reverse a committed change without rewriting history:

```bash
git revert HEAD
```

### Common mistakes

- Using `git add .` without reading `git status` first, and committing a file you did not mean to include.
- Writing messages such as "update" or "fix", which tell the next person nothing.
- Mixing several unrelated changes in one commit, so none can be reverted on its own.
- Adding a file to `.gitignore` after it was committed. Ignoring does not remove a tracked file; use `git rm --cached`.
- Using `git restore` and expecting to get the edit back. Discarded unstaged changes are not stored anywhere.

### Key ideas

- A file moves from untracked or edited, to staged with `git add`, to committed with `git commit`. Only staged changes are committed.
- `git status`, `git diff` and `git diff --staged` show where you are. Read the staged diff before every commit.
- One commit, one purpose, and a message that explains why.
- `git log`, `git log -p` and `git show` read history.
- Undo unshared work with `restore` or `--amend`, and use `git revert` for anything already shared.

### Key terms

- **Staging area (index)**: where you assemble the next commit.
- **HEAD**: the commit you currently have checked out.
- **`git revert`**: creates a commit that undoes an earlier one.
- **`.gitignore`**: a file listing paths git should not track.

## Lesson 3: Branches and merging

Sam wants to change how `backup.sh` handles old backups, but the script runs every night, and a half-finished change must not reach the server. If Sam edits on the main line of work, there is no safe version left to return to. A **branch** solves this: an independent line of work that lives beside the main one, so the experiment can be tried, tested and either kept or thrown away. This lesson explains what a branch really is, how to create and switch between them, how to merge the result back, and what to do when two changes collide. After it you will be able to work on a change without disturbing the version that is known to work.

### What a branch is

A branch in git is not a copy of the files. It is a small named label that points at a commit, and when you commit on that branch the label moves forward to the new commit. Because creating a branch just creates a label, it is fast and costs almost nothing, so git encourages you to make one for every change. The default branch is usually called `main`. HEAD, the current position, points at the branch you are on.

A good habit is one branch per change: a new script, a configuration tweak, a fix. Name the branch for the work, such as `fix-backup-retention`, so that `git branch` tells you what is going on. Keep branches short-lived. A branch left open for weeks drifts away from `main` and becomes hard to merge.

### Creating and switching branches

`git switch -c fix-backup-retention` creates a branch and moves you onto it in one step. `git switch main` goes back. The older command `git checkout` does the same jobs and appears in many guides, but `switch` is clearer. When you change branches, git rewrites the files in your folder to match the branch you move to, which is why it may refuse to switch if you have uncommitted edits that would be overwritten. Commit them, or set them aside with `git stash`, before you move. Always check which branch you are on before committing, since a commit lands on the current branch.

### Merging the work back

When the change is ready, you go to the branch that should receive it and run `git merge fix-backup-retention`. If `main` has not moved since the branch was created, git only has to slide the `main` label forward to the branch's latest commit. That is a **fast-forward**, and no new commit is made. If `main` has moved on in the meantime, git combines the two lines of work and records a **merge commit** with two parents. After the merge the branch has done its job, and `git branch -d` removes the label. The `-d` form refuses to delete a branch that is not fully merged into its upstream branch (or into the current branch when it has no upstream), which protects you; the forced `-D` form does not, and throws away the only reference to that work.

### Seeing what a merge will do

Before merging, look at what the branch contains. `git log main..fix-backup-retention` lists the commits that are on the branch but not on `main`, and `git diff main...fix-backup-retention` shows the combined change the branch makes. Reading these takes a minute and tells you whether the merge brings in only what you expect. After merging, `git log --oneline --graph --all` draws the history as a tree, so you can see where the branch left and rejoined `main`. If a merge turns out to be wrong and you have not shared it yet, `git reset --hard ORIG_HEAD` returns your branch to where it was just before the merge. That command discards uncommitted work as well, so use it only when `git status` shows nothing you want to keep.

### Resolving a conflict

Usually git merges both sets of changes by itself. A **merge conflict** occurs when both branches changed the same lines, because git cannot know which version you want. It stops, reports `CONFLICT`, and marks the problem inside the file:

```
<<<<<<< HEAD
echo "backup started (keeping 7 days)"
=======
echo "backup started on $(hostname)"
>>>>>>> feature-logging
```

The part between `<<<<<<<` and `=======` is your branch's version, and the part after it is the incoming one. Nothing is broken. You open the file, decide what the correct text is, which may be one side, the other or a mixture, and delete the three marker lines. Then `git add` the file and `git commit` to finish the merge. If you would rather start again, `git merge --abort` returns everything to how it was before the merge. The classic error is committing a file that still contains the markers, so search for `<<<<<<<` before you add it. To avoid large conflicts, merge small changes often.

### In practice

Make a change on a branch and merge it back. `git commit -am` stages changes to files git already tracks and commits them in one step:

```bash
git switch -c fix-backup-retention
sed -i 's/backup started/backup started (keeping 7 days)/' backup.sh
git commit -am "Mention retention in the start message"
git switch main
git merge fix-backup-retention
git branch -d fix-backup-retention
```

List the branches and see the shape of the history:

```bash
git branch
git log --oneline --graph --all
```

Resolve a conflict when a merge stops:

```bash
git merge feature-logging
# CONFLICT (content): Merge conflict in backup.sh
git status
# edit backup.sh, remove the <<<<<<< ======= >>>>>>> lines
git add backup.sh
git commit
```

### Common mistakes

- Working directly on `main` and having no clean version to return to.
- Leaving a branch open for weeks, so the merge becomes a large conflict.
- Committing a file that still contains conflict markers.
- Deleting a branch with `git branch -D` before it was merged, losing its commits from view.
- Not checking which branch you are on before you commit.

### Key ideas

- A branch is a movable label pointing at a commit, so creating one is cheap. Use one branch per change.
- `git switch -c` creates and moves to a branch, and `git switch` moves between them.
- `git merge` brings a branch into the current one, as a fast-forward when `main` has not moved, or as a merge commit when it has.
- A conflict means both branches changed the same lines. Edit the file, remove the markers, `git add` and commit, or use `git merge --abort`.
- Keep branches short-lived and merge often.

### Key terms

- **Branch**: a named, movable pointer to a line of commits.
- **Merge**: combining the history of two branches.
- **Fast-forward**: a merge that only moves a branch label forward.
- **Conflict**: overlapping changes git cannot combine by itself.

## Lesson 4: Remotes

So far Sam's repository exists on one disk. If that disk fails, the history goes with it, and no colleague can see or review the scripts. A **remote** is another copy of the repository, usually on a server such as GitHub, GitLab or a company git host. It is how work is shared and how a repository gets an off-machine copy. This lesson explains how remotes are named and used, the difference between push, fetch and pull, how to authenticate with an SSH key, and what to do when a push is rejected. After it you will be able to connect a repository to a host and keep two copies in step.

### What a remote is

A remote is a name for the URL of another repository. The remote you cloned from is conventionally called `origin`. Because git is distributed, the remote is a full repository in its own right, not a special kind of server. You can have several remotes, for instance a company host and a backup host, each with its own name. `git remote -v` lists them with their URLs.

To get a repository from a remote, run `git clone <url>`. It downloads the full history, creates a local copy and sets up `origin` for you. To connect an existing local repository instead, add the remote yourself with `git remote add origin <url>`.

### Sending and receiving commits

Three commands move commits. `git push` sends your commits on a branch to the remote. `git fetch` downloads the commits the remote has that you do not, and updates your view of the remote's branches (names such as `origin/main`) without touching your own files, so it is always safe to run. `git pull` is a fetch followed by a merge into your current branch. The first push of a new branch is usually `git push -u origin main`; the `-u` option records that your `main` tracks `origin/main`, so from then on plain `git push` and `git pull` know where to go.

Pulling with uncommitted edits can produce a confusing merge, so commit or stash your work first. A good rhythm is to `git fetch`, look at what changed with `git status` and `git log`, and then `git pull`. Do not assume a push worked: `git status` says whether you are ahead of or behind the remote, and `git log origin/main` shows what the remote has.

### When a push is rejected

If a colleague pushed to the same branch since you last pulled, the remote has commits you do not. Git refuses your push, with a message about a non-fast-forward update, because accepting it would lose their work. The right response is to fetch, merge their commits into yours (resolving any conflicts as you learned in the last lesson), and push again. The tempting wrong response is `git push --force`, which makes the remote match your copy and deletes their commits. Never force a push to a shared branch.

### Branches on the remote

Remote branches are tracked locally under names such as `origin/main`. They are your last known picture of the remote, and they move only when you fetch, pull or push. This is why `git status` can say "your branch is up to date with origin/main" even though a colleague pushed an hour ago: it compares against the picture from your last fetch. Run `git fetch` first when you need the current answer. To share a new branch, push it with `git push -u origin fix-backup-retention`. Once its work is merged, delete it from the remote with `git push origin --delete fix-backup-retention`, so the host does not collect dead branches that nobody remembers.

### Authenticating with SSH keys

Pushing requires proof of who you are. For a host you use often, typing a password every time is tedious and less secure than a key. An **SSH key pair** has two parts: a private key that stays on your machine and a public key that you give to the host. `ssh-keygen -t ed25519 -C "sam@example.com"` creates a pair, by default in `~/.ssh/id_ed25519` and `~/.ssh/id_ed25519.pub`; set a passphrase when asked, so a stolen file is not enough. You paste the contents of the `.pub` file into the host's settings. The private key must never be shared, emailed or committed. Another method is a personal access token, but do not paste one into a remote URL, since git then stores it in plain text in `.git/config`.

### In practice

Connect a local repository to a remote and push. The URL here is an example:

```bash
git remote add origin git@git.example.com:ops/admin-scripts.git
git remote -v
git push -u origin main
```

Copy the repository onto another machine, which sets up `origin` automatically:

```bash
git clone git@git.example.com:ops/admin-scripts.git
cd admin-scripts
git log --oneline
```

Bring in what others pushed, looking before you merge:

```bash
git fetch
git status
git pull
```

Create a key for the host and show the public half to paste into its settings:

```bash
ssh-keygen -t ed25519 -C "sam@example.com"
cat ~/.ssh/id_ed25519.pub
```

### Common mistakes

- Pasting an access token into a remote URL, where it is stored in plain text in `.git/config`.
- Pushing with `--force` and overwriting a colleague's commits.
- Running `git pull` with uncommitted changes and getting a confusing merge.
- Assuming a push happened without checking `git status` or `git log origin/main`.
- Sending or pasting `~/.ssh/id_ed25519` (the private key) when asked for a public key.

### Key ideas

- A remote is a named URL of another copy of the repository. `origin` is the conventional name of the one you cloned from.
- `git clone` copies a repository. `git push` sends commits, `git fetch` downloads them without merging, and `git pull` fetches and merges.
- `git push -u origin main` sets up tracking for later pushes and pulls.
- A rejected push means the remote has new commits. Fetch, merge and push again, and never force a shared branch.
- Use an SSH key pair, keep the private key private, and never put credentials in a URL.

### Key terms

- **Remote**: a named URL of another copy of the repository.
- **`origin`**: the conventional name of the main remote.
- **Push / fetch / pull**: send commits, download commits, download and merge.
- **SSH key pair**: a private key you keep and a public key you give the host.

## Lesson 5: Managing configuration with git

The most valuable files on `web01` are its configuration: `sshd_config`, the web server's settings, the unit files for its services. They are also the easiest to damage, because an edit made at 2 a.m. goes straight to the live system with no review and no record. Putting configuration under version control gives each edit a reason and a way back. It also brings one serious risk, which is that secrets such as passwords and keys can end up in a repository that other people can read. This lesson shows how to track configuration, how to keep secrets out, and how to stop the repository and the real server drifting apart. After it you will be able to manage server configuration in git without leaking credentials.

### The repository as the source of truth

The aim is to treat the repository, not the server, as the correct version of a configuration. Scripts, playbooks and templates live in the repository, ideally one repository per purpose, and servers are updated from it. A change is made in a branch, reviewed, merged and then deployed, so the history explains every difference between today and last month. The opposite habit is to edit the file on the live server and never commit the change. The repository then slowly stops describing reality, which is called **configuration drift**, and a rebuilt server comes up different from the one it replaced.

A commit message for configuration should give the reason and, where you have one, the ticket: `Raise nginx worker_connections to 2048 (CHG-3048)`. Six months later, `git log -p` and `git blame` on a file show who changed each line and why, which is often the fastest way to understand an odd setting.

### Tracking the system's own /etc

You can also put the server's `/etc` directory under version control with a tool called `etckeeper`. It stores `/etc` in a git repository and commits changes automatically, including before and after package installations, so the effect of an upgrade on configuration is visible as a commit. It also saves information git does not keep, such as file ownership and permissions, in a metadata file. Git itself records only a file's contents and whether it is executable, not its owner, group, ACLs or SELinux context, so a configuration restored from plain git may need `chown`, `chmod` or `restorecon` run on it afterwards.

A repository of `/etc` contains sensitive files such as the password hashes in `/etc/shadow`. Its `.git` directory must be readable by root only, and it must never be pushed to a shared or public remote. Keep it on the machine, or push only to a private place you control and have thought through.

### Restoring and comparing configuration

The repository earns its place on the day something breaks. When a service fails after a change, `git log` shows what was changed recently, and `git diff HEAD~1 HEAD -- sshd_config` shows exactly what the last commit did to one file. To go back, you can restore a single file from an earlier commit with `git restore --source=<commit> sshd_config`, or revert the whole commit and deploy again. Then test before you restart the service, for example with `sshd -t` for SSH, because a restored file is only as good as the system around it.

You can also compare the repository with the live server. A `diff` between `~/server-config/sshd_config` and `/etc/ssh/sshd_config` shows drift at once. Doing this on a schedule, or before each change, catches edits made outside the process while they are still small.

### Keeping secrets out of git

Secrets are passwords, API tokens, private keys and `.env` files. They do not belong in a repository. The reason is the permanence of history: a secret committed once stays in every earlier commit and every clone, even after you delete the file in a later commit. If a secret is committed and pushed, treat it as exposed. The fix is to **rotate** it, which means creating a new one and revoking the old, because rewriting history cannot recall copies that others already downloaded.

Prevention is cheaper. Add secret files to `.gitignore`. Commit a template such as `app.conf.example` with fake values and keep the real file out of the repository. Use a secrets manager, which stores credentials outside your files and supplies them when needed. And read `git status --short` and `git diff --staged` before each commit, with the particular question of whether anything in it is a credential. Many teams add a tool that scans commits for secrets before they are pushed.

### In practice

Track a service's configuration in your own repository and exclude a secrets file. `.gitignore` is created before the first `git add`, so the secret is never staged:

```bash
mkdir ~/server-config && cd ~/server-config && git init
cp /etc/ssh/sshd_config .
printf 'db-password.txt\n*.key\n' > .gitignore
git add sshd_config .gitignore
git commit -m "Track sshd_config as deployed on web01"
```

Check what you are about to commit:

```bash
git status --short
git diff --staged
```

If you staged a secret by mistake and have not pushed, unstage it and rewrite the commit. Rotate it anyway if it might have left your machine:

```bash
git rm --cached db-password.txt
git commit --amend
```

See who changed a line and why:

```bash
git log -p sshd_config
git blame sshd_config
```

Use etckeeper on a Debian or Ubuntu server. The package normally sets up the repository when it is installed, so check before you initialise it:

```bash
sudo apt install etckeeper
sudo git -C /etc status
sudo etckeeper commit "Initial commit of /etc"
sudo git -C /etc log --oneline
```

### Common mistakes

- Committing a password or key "just for now". It stays in history.
- Believing that `git rm` on a pushed secret fixes the leak. The secret must be rotated.
- Making the live edit on the server and never committing it, so the repository drifts from reality.
- Pushing a copy of `/etc` to a public remote.
- Restoring files from git and forgetting ownership, permissions or SELinux context.

### Key ideas

- Treat the repository as the source of truth. Make changes in a branch, review them and deploy from the repository.
- Commit messages for configuration give the reason and the ticket. `git log -p` and `git blame` answer who and why.
- `etckeeper` keeps `/etc` in git, commits around package changes and stores ownership and permissions that git alone does not.
- A repository of `/etc` is sensitive: root only, and never on a public remote.
- Secrets never go into git. If one is committed and pushed, rotate it. Use `.gitignore`, example templates and a secrets manager.

### Key terms

- **Source of truth**: the copy everyone agrees is correct. Servers are updated from it.
- **etckeeper**: a tool that keeps `/etc` in version control.
- **Secret**: a credential such as a password, token or private key.
- **Rotate**: replace a credential with a new one and revoke the old.
- **Configuration drift**: a server's real state moving away from what the repository says.

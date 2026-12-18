# Module 53: Git for Administrators

Administrators change files all day: scripts, service configuration, unit files, playbooks. Without a record, nobody can say who changed a file, when, or why, and a bad edit can be hard to undo. Git is the standard tool for keeping that record. This module covers the everyday commands, enough to put your scripts and configuration under version control, work safely on a change and share it through a remote.

## Lesson 1: Why version control

Version control stores every saved state of a set of files, with a message saying why it changed. Git works on your own machine and needs no server to start.

### Key ideas
- A **repository** (repo) is a folder whose history git tracks. The history lives in a hidden `.git` folder inside it. Delete that folder and you delete the history, though not the files.
- Git is **distributed**: every clone holds the full history, so you can commit, view history and branch offline.
- Version control answers the questions an administrator gets asked: what changed, who changed it, why, and how do we go back.
- Git is not a backup. It stores the files you commit, not the whole server, and a repository kept only on one disk is lost with that disk.
- Tell git who you are before the first commit. Every commit records a name and an email address.
- Version control suits text: scripts, configuration, unit files, playbooks. It is a poor fit for large binaries, logs and database files.

### In practice
- Check git is installed and set your identity once per user:

```bash
git --version
git config --global user.name "Sam Okafor"
git config --global user.email "sam@example.com"
git config --global init.defaultBranch main
```

- Create a repository for your scripts and check its state:

```bash
mkdir ~/admin-scripts && cd ~/admin-scripts
git init
git status
```

- List your settings and where each comes from:

```bash
git config --list --show-origin
```

### Common mistakes
- Treating git as a backup and keeping the only copy of a repository on the server it describes.
- Skipping the identity settings, so commits carry a guessed name and address from the hostname.
- Running `git init` in the home directory, which turns every file under it into a candidate for tracking.
- Putting large archives, logs or database dumps into a repository.

### Key terms
- **Repository**: a folder with a `.git` directory holding its history.
- **Commit**: a saved snapshot of tracked files with a message, an author and a time.
- **Distributed**: every copy holds the full history.
- **`git config`**: reads and sets git settings at system, user (`--global`) or repository level.

## Lesson 2: Commit and history

A commit is a deliberate snapshot. Git makes you choose what goes into it, using a staging area, so a commit can contain exactly one logical change.

### Key ideas
- A file is **untracked** until you add it. Changes to a tracked file are **unstaged** until you `git add` them. `git commit` records only what is staged.
- A good commit does one thing, and its message says why. Use a short summary line (about 50 characters) and, if needed, a blank line and a longer explanation.
- `git status` shows the state of your files. `git diff` shows unstaged changes. `git diff --staged` shows what the next commit will contain.
- `git log` lists history. `git log --oneline` is compact, and `git log -p file` shows each change to one file.
- Commits are not edited, they are replaced. `git commit --amend` rewrites only the latest commit, and it should be used only before you share it.
- To undo a shared commit safely, use `git revert <commit>`, which adds a new commit that reverses it. History stays truthful.
- `.gitignore` lists patterns git should never track, such as `*.log`, `.venv/` and files that hold secrets.

### In practice
- Make a first commit:

```bash
cd ~/admin-scripts
printf '#!/usr/bin/env bash\necho "backup started"\n' > backup.sh
chmod +x backup.sh
git add backup.sh
git commit -m "Add backup script skeleton"
```

- Edit the file, review the change, then commit it:

```bash
git status
git diff
git add backup.sh
git diff --staged
git commit -m "Log a start message in the backup script"
```

- Read the history:

```bash
git log --oneline
git show HEAD
git log -p backup.sh
```

- Stop tracking a pattern and keep secrets out:

```bash
printf '*.log\n.env\n.venv/\n' > .gitignore
git add .gitignore
git commit -m "Ignore logs, .env and virtual environments"
```

- Discard an unwanted edit, and unstage a file you added by mistake:

```bash
git restore backup.sh
git restore --staged backup.sh
```

- Reverse a committed change without rewriting history:

```bash
git revert HEAD
```

### Common mistakes
- Using `git add .` without reading `git status` first, and committing a file you did not mean to include.
- Writing messages such as "update" or "fix", which tell the next person nothing.
- Mixing several unrelated changes in one commit, so none can be reverted on its own.
- Adding a file to `.gitignore` after it is already committed. Ignoring does not remove a tracked file; run `git rm --cached <file>` to stop tracking it.
- Using `git restore` on a file and expecting to get the edit back. Discarded unstaged changes are not stored anywhere.

### Key terms
- **Staging area (index)**: where you assemble the next commit.
- **HEAD**: the commit you currently have checked out.
- **`git revert`**: creates a commit that undoes an earlier one.
- **`.gitignore`**: a file listing paths git should not track.

## Lesson 3: Branches and merging

A branch is an independent line of work. Branches let you try a change without disturbing the version that is known to work.

### Key ideas
- A branch is a movable label pointing at a commit, so creating one is fast and cheap. The default branch is usually called `main`.
- Use one branch per change: a new script, a configuration tweak, a fix. Name it for the work, for example `fix-backup-retention`.
- `git switch <branch>` moves between branches, and `git switch -c <name>` creates one and moves to it. The older `git checkout` also works.
- `git merge <branch>` brings another branch's commits into the one you are on. If `main` has not moved, git simply moves the label forward (a **fast-forward**). Otherwise it creates a merge commit.
- A **merge conflict** happens when both branches changed the same lines. Git stops and marks the file with `<<<<<<<`, `=======` and `>>>>>>>`. You edit the file to the correct result, `git add` it and commit.
- `git merge --abort` returns you to the state before the merge if you want to start again.
- Switch only with a clean working tree where you can, so half-finished edits do not follow you to another branch.

### In practice
- Make a change on a branch and merge it back:

```bash
git switch -c fix-backup-retention
sed -i 's/backup started/backup started (keeping 7 days)/' backup.sh
git commit -am "Mention retention in the start message"
git switch main
git merge fix-backup-retention
git branch -d fix-backup-retention
```

- See the branches and the shape of history:

```bash
git branch
git log --oneline --graph --all
```

- Resolve a conflict:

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

### Key terms
- **Branch**: a named, movable pointer to a line of commits.
- **Merge**: combining the history of two branches.
- **Fast-forward**: a merge that only moves a branch label forward.
- **Conflict**: overlapping changes git cannot combine by itself.

## Lesson 4: Remotes

A remote is another copy of the repository, usually on a server such as GitHub, GitLab or your own git host. Remotes are how work is shared and how a repository gets an off-machine copy.

### Key ideas
- A remote has a short name, almost always `origin` for the one you cloned from, and a URL.
- `git clone <url>` copies a repository and its full history, and sets up `origin` for you.
- `git push` sends your commits to the remote. `git fetch` downloads the remote's commits without changing your files. `git pull` is a fetch followed by a merge.
- The first push of a branch usually needs `git push -u origin main`, which also remembers that `main` tracks `origin/main`.
- Use **SSH keys** for remotes you push to often, instead of typing a password. Generate a key with `ssh-keygen -t ed25519` and register the public half (`.pub`) with the host.
- Never share a private key, and never commit one.
- If your push is rejected because the remote has new commits, fetch and merge first, then push again. Do not use `git push --force` on a shared branch.

### In practice
- Connect a local repository to a remote and push:

```bash
git remote add origin git@git.example.com:ops/admin-scripts.git
git remote -v
git push -u origin main
```

- Copy a repository onto another machine:

```bash
git clone git@git.example.com:ops/admin-scripts.git
cd admin-scripts
git log --oneline
```

- Bring in what others pushed:

```bash
git fetch
git status
git pull
```

- Create a key for the host:

```bash
ssh-keygen -t ed25519 -C "sam@example.com"
cat ~/.ssh/id_ed25519.pub
```

### Common mistakes
- Pasting an access token into a remote URL, where it is stored in plain text in `.git/config`.
- Pushing with `--force` and overwriting a colleague's commits.
- Running `git pull` with uncommitted changes and getting a confusing merge.
- Assuming a push happened. Check `git status` or `git log origin/main`.
- Copying `~/.ssh/id_ed25519` (the private key) when asked for a public key.

### Key terms
- **Remote**: a named URL of another copy of the repository.
- **`origin`**: the conventional name of the main remote.
- **Push / fetch / pull**: send commits, download commits, download and merge.
- **SSH key pair**: a private key you keep and a public key you give the host.

## Lesson 5: Managing configuration with git

Configuration files are the most valuable thing to track on a server, and the easiest to damage. This lesson covers tracking them safely, and the one rule that matters most: keep secrets out.

### Key ideas
- Keep **scripts, playbooks and templates** in a repository, ideally one repository per purpose, and deploy them to servers from it. Treat the repository as the source of truth, not the copy on the server.
- The `etckeeper` package can put `/etc` under version control (`sudo etckeeper init`). It commits automatically before and after package installs, and on Debian-family systems it has hooks for `apt`. Review its documentation for your distribution before enabling it.
- A repository holding `/etc` contains sensitive files such as `/etc/shadow`. Its `.git` directory must be readable only by root, and it must never be pushed to a shared or public remote.
- **Secrets**: passwords, API tokens, private keys and `.env` files do not belong in git. Once committed and pushed, deleting the file does not remove it from history. Treat it as exposed and **rotate** it, meaning issue a new one and revoke the old.
- Keep secrets out with a `.gitignore`, a template such as `app.conf.example` with fake values, or a secrets manager. Many teams also scan commits for secrets before pushing.
- Git records the executable bit and file contents, but not ownership, ACLs or most other metadata. A configuration restored from git may need `chown`, `chmod` or `restorecon` applied afterwards.
- Write commit messages that give the reason and the ticket, for example `Raise nginx worker_connections to 2048 (CHG-3048)`.

### In practice
- Track a service's configuration in your own repository and exclude a secrets file:

```bash
mkdir ~/server-config && cd ~/server-config && git init
cp /etc/ssh/sshd_config .
printf 'db-password.txt\n*.key\n' > .gitignore
git add sshd_config .gitignore
git commit -m "Track sshd_config as deployed on web01"
```

- Check what you are about to commit for secrets:

```bash
git status --short
git diff --staged
```

- Stop tracking a file that was added by mistake, before it is pushed:

```bash
git rm --cached db-password.txt
git commit --amend
```

- See who changed a line and why:

```bash
git log -p sshd_config
git blame sshd_config
```

- Use etckeeper on a Debian or Ubuntu server:

```bash
sudo apt install etckeeper
sudo etckeeper init
sudo etckeeper commit "Initial commit of /etc"
sudo git -C /etc log --oneline
```

### Common mistakes
- Committing a password or key "just for now". It stays in history.
- Believing that `git rm` on a pushed secret fixes the leak. The secret must be rotated.
- Making the live edit on the server and never committing it, so the repository drifts from reality.
- Pushing a copy of `/etc` to a public remote.
- Restoring files from git and forgetting ownership, permissions or SELinux context.

### Key terms
- **Source of truth**: the copy everyone agrees is correct. Servers are updated from it.
- **etckeeper**: a tool that keeps `/etc` in version control.
- **Secret**: a credential such as a password, token or private key.
- **Rotate**: replace a credential with a new one and revoke the old.
- **Configuration drift**: a server's real state moving away from what the repository says.

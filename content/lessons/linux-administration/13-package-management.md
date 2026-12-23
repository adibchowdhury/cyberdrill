# Module 13: Package Management

Almost everything on a Linux server arrived as a package: the shell, the web server, the monitoring agent, even the kernel. A package manager installs software, pulls in what it depends on, and records every file so it can be updated or removed cleanly. Debian and Ubuntu use `apt` and `dpkg`. The RHEL family (RHEL, Rocky Linux, AlmaLinux, Fedora) uses `dnf` and `rpm`. In this module you learn how repositories and dependencies work, install, update and remove software on both families, add a third-party repository safely, and answer the questions you get on a real server: which package owns this file, what version is installed, and what changed.

## Lesson 1: Packages, repositories and dependencies

Imagine you have just been asked to turn a fresh server called `web01` into a web server. Without a package manager you would download the source code of a web server, find out which libraries it needs, download and build each of those, copy the results into the right directories, and write down every file you created so that you could remove it later. Doing that for one program is tedious, and doing it for hundreds of programs, each with its own security fixes, is impossible. Package management exists to do all of this for you. In this lesson you learn what a package is, where packages come from, how a package manager decides what to install, and why you can trust what it installs.

### What a package is

A **package** is a single archive file that holds two things: the files to install, and **metadata** that describes them. The files might be a program in `/usr/sbin`, its configuration in `/etc`, and its manual page. The metadata gives the package's name, its version, a short description, the list of other packages it needs, and sometimes small scripts that run just before or after the files are unpacked, for example to create a service account or start a service.

The format depends on the distribution family. Debian and Ubuntu use `.deb` files. RHEL, Rocky Linux, AlmaLinux and Fedora use `.rpm` files. A `.rpm` cannot be installed on Ubuntu by the normal tools, and a `.deb` cannot be installed on Rocky Linux, so you always download the format your system expects.

Because the system installs a package as one unit, it also knows afterwards exactly which files came from it. That record is what lets you ask "which package owns this file?" later, and it is what lets the package manager remove a package without leaving scattered leftovers.

### Repositories and the local index

Where do packages come from? From a **repository**, usually shortened to repo: a server that stores packages together with an index listing every package and version it holds. The distribution runs repositories for its own software, and many mirrors copy them around the world so downloads are fast. Ubuntu's repositories are divided into suites such as `noble` (the release), `noble-updates` and `noble-security`, and into components such as `main` and `universe`. Rocky Linux and AlmaLinux split theirs into repositories such as BaseOS and AppStream. RHEL itself serves its repositories only to machines registered with a Red Hat subscription, while the rebuilds do not require one.

Your server does not ask the repository a question every time you want to know what exists. Instead, it downloads the index, called the **repository metadata**, and keeps a copy on disk. Every search and every dependency calculation runs against that local copy. This is fast, and it works even when the network is slow, but it has a consequence you will meet constantly: the local copy is only as fresh as the last time you refreshed it. If the repository published a new version this morning and your index is from last week, your server cannot see it.

### Dependencies

Most programs do not stand alone. A web server relies on a library to handle encryption, and that library relies on another one for compression. Each of these needs is a **dependency**: a package that another package requires in order to work. The package metadata lists them, so the package manager can follow the chain for you.

Picture what happens when you ask to install `nginx` on `web01`:

1. The package manager looks up `nginx` in the local index and finds its version and its list of dependencies.
2. It checks each dependency against what is already installed, and looks up any that are missing, along with their own dependencies, until the list is complete.
3. It downloads every package on that list from the repository.
4. It checks the signature of each download (the last section of this lesson explains how).
5. It unpacks the files, runs the packages' install scripts, and records the new packages in its database of installed software.

If any step fails, for example because a dependency cannot be found, the whole operation is stopped before it changes anything, which is far better than discovering a missing library when the service refuses to start.

### Two layers of tools

Package software comes in two layers, and confusing them is the root of many beginner problems. The **low-level tools**, `dpkg` on Debian and Ubuntu and `rpm` on the RHEL family, work on individual package files and on the database of what is installed. They unpack a package that you hand them, and they can answer questions about installed software. What they do not do is talk to repositories or fetch dependencies. If you give `dpkg` a package whose dependencies are missing, it stops and complains.

The **high-level tools**, `apt` on Debian and Ubuntu and `dnf` on the RHEL family, add the repository knowledge. They read the index, work out the full list of packages needed, download it, and then call the low-level tool to do the actual unpacking. For nearly all installation work you use the high-level tool, and you reach for the low-level one when you need to query an installed package or handle a single file.

### Why you can trust the download

A package runs install scripts as root, so a tampered package would hand an attacker your whole server. Package managers defend against this with **GPG signatures**. The distribution signs its repository metadata, and often each package, with a private key it keeps secret. Your system holds the matching public key, which was installed with the operating system or added by you, and checks every signature against it. A package that has been altered, or that comes from a server pretending to be the repository, fails the check and is rejected. This is why adding a repository later in this module always involves adding its key too.

### Updates and version numbers

An update is simply a newer version of a package in the repository. When the distribution fixes a security flaw in a library, it usually does not move to the library's newest release, because that could change behavior your applications rely on. Instead it takes the fix and applies it to the version you already have, increasing the package's own release number. This is called **backporting**. The practical result is that a fully patched server can report an older-looking version number than a freshly built one. Do not judge whether a server is patched by the upstream version alone: check the package changelog or the list of pending updates.

### In practice

- Start by finding out which family you are on, since the rest of your commands depend on it:

```bash
cat /etc/os-release
```

The `ID` and `ID_LIKE` lines tell you: `ubuntu` or `debian` means apt, while `rhel`, `rocky`, `almalinux` or `fedora` means dnf.

- On Debian and Ubuntu, see where apt gets packages. Current Ubuntu releases keep this in `/etc/apt/sources.list.d/ubuntu.sources`, and older ones use `/etc/apt/sources.list`:

```bash
cat /etc/apt/sources.list
ls /etc/apt/sources.list.d/
```

- On the RHEL family, list the enabled repositories and the files that define them:

```bash
dnf repolist
ls /etc/yum.repos.d/
```

- Refresh the local index before you install or query anything. On Debian and Ubuntu this is a separate command, and each line of output shows a repository being checked (`Hit` means unchanged, `Get` means new data was downloaded):

```bash
sudo apt update
```

On the RHEL family, `dnf` refreshes its metadata by itself when it has expired, and you can force it:

```bash
sudo dnf makecache
```

### Common mistakes

- Skipping `apt update` and then wondering why a package is "not found" or installs an old version. The local index is out of date.
- Mixing package families by downloading a `.rpm` onto Ubuntu or a `.deb` onto Rocky. Use the format your distribution expects.
- Judging whether a server is patched by version number alone. Check the changelog or the update list instead.
- Installing software by downloading and running an installer script when a package exists in the repository. The script leaves no record of what it installed.

### Key ideas

- A package is an archive of files plus metadata, in `.deb` or `.rpm` format.
- A repository holds packages and an index; your system keeps a local copy of the index and works from it.
- Installing means: look up the package, calculate its dependencies, download, verify signatures, unpack.
- `dpkg` and `rpm` handle single files and the installed database; `apt` and `dnf` talk to repositories and resolve dependencies.
- GPG signatures prove a package came from a source you trust and was not altered.
- Security fixes are backported, so a patched server may show an older-looking version number.

### Key terms

- **Package**: an archive of files and metadata that a package manager installs as one unit.
- **Repository**: a server or mirror that holds packages and an index.
- **Dependency**: a package that another package needs in order to work.
- **Metadata**: the index of available packages and versions.
- **GPG signature**: a cryptographic signature proving a package came from a trusted source and was not altered.
- **Backporting**: applying a fix to an older version of software instead of upgrading to a new release.

## Lesson 2: Debian and Ubuntu: apt and dpkg

Suppose the ticket on your desk says: "Install nginx on web01, make sure the server has its pending updates, and remove the old test tool nobody uses." On Debian and Ubuntu every part of that job is done with `apt`, and when something goes wrong you drop down to `dpkg`. This lesson walks through the daily cycle of refreshing, upgrading, installing and removing, explains what each command actually changes, and shows how to repair a package operation that was interrupted. All examples use Ubuntu, and Debian behaves the same way.

### The everyday cycle

Three commands make up most of your work. `apt update` downloads fresh indexes from every configured repository. It installs nothing; it only updates your server's knowledge of what is available. `apt upgrade` then installs the newer versions of packages you already have. `apt install name` installs a package you do not have yet, along with its dependencies.

Always run them in that order. If you install before updating, apt works from a stale index and may fail to find a package or install an out-of-date one. After `apt update`, apt tells you how many packages can be upgraded, and `apt list --upgradable` shows them with the version you have and the version on offer.

`apt upgrade` is deliberately careful: it never removes an installed package. Sometimes a new version needs a different set of dependencies, which requires removing something. In that case `apt upgrade` leaves that package held back and tells you so. `apt full-upgrade` is the variant that is allowed to remove packages to complete the upgrade, and you use it when the held-back packages matter, for example for a new kernel series. Read what it plans to remove before you answer yes.

On the command line you type `apt`, which has friendly output but no promise that the output will stay the same between releases. In scripts, use `apt-get` instead; its output and options are kept stable for automation.

### Looking before you install

You can preview an installation with the simulate option, `-s`. It prints what apt would do and changes nothing, so you can see the full list of packages that `nginx` would drag in before committing. Lines starting with `Inst` are packages that would be installed. Reading this list is a good habit on a production server, because it reveals surprises such as a package replacing something that is already there.

To understand where a package comes from, use `apt-cache policy nginx`. It prints the installed version, the **candidate version** (the one apt would install, chosen from the current index), and a table of every repository that offers the package. The candidate can differ from what you expect if two repositories offer the same name, and lesson 6 shows how to control which one wins. `apt show nginx` prints the package's metadata, including its `Depends` line, which lists what it needs, and the description. `apt search word` searches names and descriptions in the index.

By default, `apt install` also installs packages that the maintainer only **recommends**, which are useful extras but not strictly required. On a minimal server you may prefer to avoid them with `--no-install-recommends`, so that only hard dependencies arrive.

### Removing software

There are three levels of removal, and the difference matters. `apt remove nginx` deletes the program but keeps its configuration files in `/etc`. That is useful if you plan to reinstall it later and want your settings back. `apt purge nginx` deletes the program and its configuration files, giving you a clean slate. Neither command touches your own data, such as the web pages in `/var/www`, but treat purge with care and keep a copy of any configuration you may need.

When you installed nginx, other packages came along as dependencies. After you remove nginx, some of them may no longer be needed by anything. `apt autoremove` finds those and removes them. Always read the list it proposes. A package can appear there even though you once wanted it, if it was installed only as a dependency and nothing depends on it any more.

### Installing a local .deb file

Sometimes a vendor gives you a `.deb` file to download rather than a repository. There are two ways to install it, and they differ in an important way. `dpkg -i file.deb` unpacks that one file and nothing else. If the package needs libraries that are not installed, `dpkg` leaves the package half-configured and prints an error about dependency problems. `apt install ./file.deb` (note the `./`, which tells apt it is a file and not a package name) installs the same file but fetches any missing dependencies from the repositories. Prefer the apt form from the start.

### Querying installed packages with dpkg

`dpkg` is your tool for questions about what is on the machine. `dpkg -l` lists packages, with a status in the first columns; `ii` means the package is installed and configured correctly. `dpkg -L nginx` lists every file the package installed. `dpkg -S /usr/sbin/nginx` does the reverse and prints which package owns a file. Give `-S` the real path of the file. On current Ubuntu and Debian releases `/bin` is a link to `/usr/bin`, so `dpkg -S /bin/bash` reports that no path matches, while `dpkg -S /usr/bin/bash` answers `bash: /usr/bin/bash`.

### When an operation is interrupted

If a connection drops or a machine reboots in the middle of an install, packages can be left unpacked but not configured. Two commands recover from it. `sudo dpkg --configure -a` finishes configuring packages that were unpacked, and `sudo apt install -f` (short for `--fix-broken`) repairs missing dependencies. Run them in that order and read the output.

Another common surprise is the error `Could not get lock /var/lib/dpkg/lock-frontend`. Apt and dpkg use lock files so that two package operations never run at once, and this error means another process, often the automatic update service, is working. Wait for it to finish, or find it with `ps`. Never delete the lock files by hand, because doing so can corrupt the package database.

### In practice

- Refresh the index, then see what can be upgraded:

```bash
sudo apt update
apt list --upgradable
```

- Preview the installation, then install it. The first command changes nothing:

```bash
sudo apt install -s nginx
sudo apt install nginx
```

- Check where the package comes from and which version you got:

```bash
apt-cache policy nginx
```

- Install a downloaded `.deb` and let apt fetch what it needs:

```bash
sudo apt install ./tool_1.2.3_amd64.deb
```

- Remove software, then clean up the dependencies that are left over:

```bash
sudo apt remove nginx
sudo apt purge nginx
sudo apt autoremove
```

- Recover after an interrupted installation:

```bash
sudo dpkg --configure -a
sudo apt install -f
```

### Common mistakes

- Using `dpkg -i` and then leaving the package with unmet dependencies. Run `sudo apt install -f` or use `apt install ./file.deb` from the start.
- Running `apt remove` and expecting the configuration to disappear. Use `purge` when you want a clean slate, but keep a backup of configuration you may need.
- Running `autoremove` without reading the list. Check what it will remove first.
- Deleting the lock files by hand. Wait for the other process to finish, or find it with `ps`.

### Key ideas

- The cycle is `apt update` (refresh the index), `apt upgrade` (install newer versions) and `apt install <name>`.
- `apt upgrade` never removes packages; `apt full-upgrade` may.
- `remove` keeps configuration, `purge` deletes it, and `autoremove` deletes dependencies nothing needs.
- `apt install ./file.deb` installs a local file and resolves its dependencies; `dpkg -i` does not.
- `dpkg -l`, `-L` and `-S` list packages, list a package's files and find a file's owner.
- `dpkg --configure -a` and `apt install -f` repair an interrupted installation.

### Key terms

- **apt**: the high-level package tool for Debian and Ubuntu.
- **dpkg**: the low-level tool that installs and queries individual `.deb` files.
- **Candidate version**: the version apt would install, according to the current index.
- **purge**: remove a package and its configuration files.
- **autoremove**: remove automatically installed dependencies that are no longer needed.
- **Lock file**: a file that stops two package operations from running at the same time.

## Lesson 3: RHEL family: dnf and rpm

Now the same server, `web02`, runs Rocky Linux, and the same ticket arrives: install nginx, apply pending updates, and tell the auditor exactly what changed. The ideas from the last lesson carry over, but the commands and some of the habits differ. On RHEL, Rocky Linux, AlmaLinux and Fedora, `dnf` does the repository work and `rpm` handles individual packages and the installed database. This lesson teaches the commands you will use daily, the transaction history that makes dnf especially good for audit questions, and the `rpm` queries that answer "where did this file come from?" and "has it been changed?".

### dnf, the high-level tool

`dnf` replaced the older `yum`. On current RHEL-family systems the `yum` command still exists and is a link to `dnf`, so older guides that say `yum install` still work. One difference from apt that surprises beginners: you do not need a separate "update the index" step. `dnf` checks whether its cached metadata has expired and refreshes it itself whenever it needs to.

The everyday commands read naturally. `dnf install nginx` installs a package and its dependencies. `dnf remove nginx` removes it, along with any dependencies that were installed only for it. `dnf upgrade` (also written `dnf update`) installs newer versions of everything installed. `dnf search word` looks through names and descriptions, `dnf info nginx` shows a package's details, and `dnf list installed` lists what is on the machine.

Before applying updates you can see what is waiting with `dnf check-update`. It prints the available updates and exits with status 100 when there are some, and 0 when there are none; that exit status is useful in monitoring scripts, even though it looks odd at first. `dnf upgrade --security` installs only the updates that fix security problems, which suits servers where you want to take as few changes as possible.

### Finding the package behind a file or command

Often the question is not "how do I install this" but "what do I install to get this?" Suppose `semanage` is not found on your server. `dnf provides '*/semanage'` searches the repositories for any package that contains a file with that name and prints which package supplies it, even if you have not installed it. Quote the pattern so that the shell does not expand the asterisk itself. Once you know the package name, install it normally. This query is also the quickest way to answer "which package do I need for this error message?", because many errors name a missing file such as a library or a command.

### Transactions and history

Every dnf operation that changes the system is recorded as a **transaction** with an ID number. `dnf history` lists them, with the date, the command that was run and the number of packages altered. `dnf history info 12` shows exactly which packages transaction 12 installed, upgraded or removed. This is the evidence an auditor wants, and it also helps you answer "what changed last night when the application broke?"

`sudo dnf history undo 12` tries to reverse a transaction by removing what it installed and putting back what it replaced. It works only where the older packages are still available in a repository, so treat it as a convenient rollback and not as a guarantee. Look at what it intends to do before confirming.

### rpm, the low-level tool

`rpm` queries the database of installed packages, and its options are one-letter groups. `-q` means query. `rpm -q nginx` prints the installed version, or says the package is not installed. `rpm -qa` lists every installed package. `rpm -ql nginx` lists the files a package installed, and `rpm -qi nginx` prints its details. `rpm -qf /etc/nginx/nginx.conf` answers the opposite question: which installed package owns this file? It is the RHEL-family counterpart of `dpkg -S`.

Installing from a local file has the same trap as on Debian. `rpm -ivh file.rpm` installs only that file and refuses if its dependencies are missing, while `dnf install ./file.rpm` installs the file and fetches what it needs from the repositories.

### Verifying that files have not changed

`rpm -V nginx` compares the files on disk with what the package database recorded at install time (size, permissions, owner, checksum and modification time) and prints one line for every file that differs. A typical line looks like this:

```
S.5....T.  c /etc/nginx/nginx.conf
```

Each letter in the first nine positions stands for a property that differs: `S` for size, `5` for the checksum, `T` for modification time, and so on. A dot means that property matches. The `c` marks a configuration file. Configuration files are supposed to change, because you edit them, so this line is normal. A changed program file such as `/usr/sbin/nginx` is a different matter and deserves investigation. No output at all means everything matches.

### Kernel updates

`dnf upgrade` does update the kernel, but not in the way you might expect. The new kernel is installed alongside the old one, and the server keeps running the old one until it reboots. After upgrading, a server can therefore still be running a vulnerable kernel. Check with `uname -r`, which prints the version of the running kernel, and compare it with the newest kernel you installed using `rpm -q kernel`. If they differ, the server is still running the old one. Plan the reboot in a maintenance window, because that is when the new kernel and its fixes actually take effect.

### In practice

- Check for updates, then apply them:

```bash
sudo dnf check-update
sudo dnf upgrade
```

- Install and inspect a package, listing the first few files it installed:

```bash
sudo dnf install nginx
dnf info nginx
rpm -ql nginx | head
```

- Find the package that owns a file on disk:

```bash
rpm -qf /etc/nginx/nginx.conf
```

- Find a package that provides a command you do not have yet:

```bash
dnf provides '*/semanage'
```

- Review the history, and reverse a change (use an ID from your own `dnf history` output):

```bash
dnf history
sudo dnf history undo 12
```

- Verify that an installed package has not been altered:

```bash
rpm -V nginx
```

### Common mistakes

- Using `rpm -ivh` for a package with dependencies and fighting error messages. Use `dnf install ./file.rpm`.
- Assuming `dnf upgrade` leaves the kernel alone, or that it takes effect immediately. A new kernel installs alongside the old one and needs a reboot.
- Treating `rpm -V` output as proof of compromise. Configuration files are expected to change; read the flags before drawing conclusions.
- Using `-y` on everything. It answers "yes" for you, including to removals you did not read.

### Key ideas

- `dnf` is the high-level tool; `yum` is a link to it; metadata refreshes itself.
- `dnf check-update` lists updates and exits with status 100 when some exist; `dnf upgrade --security` takes security fixes only.
- `dnf provides` finds the package supplying a file, installed or not.
- Every transaction is recorded in `dnf history`, can be inspected with `history info`, and often reversed with `history undo`.
- `rpm -q`, `-qa`, `-ql`, `-qi` and `-qf` query installed packages; `rpm -V` compares files with the database.
- A new kernel needs a reboot to take effect.

### Key terms

- **dnf**: the high-level package tool for the RHEL family.
- **rpm**: the low-level tool and database for installed `.rpm` packages.
- **Transaction**: one dnf operation, recorded in history so it can be reviewed or undone.
- **provides**: a dnf query that finds the package supplying a file or capability.
- **Verify**: compare installed files with the package's recorded sizes, modes and checksums.

## Lesson 4: Adding and trusting third-party repositories

The distribution's repositories do not contain everything. The monitoring vendor your company chose publishes its agent only in its own repository, and a newer database version may exist only there. Adding such a repository solves the problem, but it also changes who you trust: from then on, that vendor can place software on your server, and the install scripts run as root. This lesson explains how to add a repository on both families without weakening the checks that protect you, and how to decide whether a source deserves that trust.

### What you are really trusting

When you add a repository, you give its operator the ability to publish an update that your next `apt upgrade` or `dnf upgrade` will install as root. If the operator is careless, or their server is compromised, malicious code can reach your machine through a normal-looking update. Treat each added repository like hiring a new administrator.

That is why there is an order of preference. Use the distribution's own repositories first. If the software is not there, use the software vendor's official repository, which you reach through the vendor's own documentation. Next comes a well-known community project such as **EPEL** (Extra Packages for Enterprise Linux), which supplies extra software for the RHEL family. Avoid random personal repositories, which have the weakest accountability.

### Signing keys: how the trust is set up

The repository operator signs its metadata with a private key, and your server verifies that signature with the matching public key. If you add the repository without its key, the checks fail; if you add the wrong key, you trust the wrong party. Obtaining the right key safely therefore matters as much as the repository address itself.

Download the key over HTTPS from the vendor's own website, then check its **fingerprint**, a short hash that identifies the key, against the value the vendor publishes in their documentation, ideally on a different page or channel than the key download. A key fetched from the same place as the repository only proves that it matches itself.

### Adding a repository on Debian and Ubuntu

Apt reads repository definitions from `/etc/apt/sources.list` and from files in `/etc/apt/sources.list.d/`. Two formats exist. The older one-line style lives in `.list` files, with entries like `deb https://repo.example.com/apt stable main`. Newer releases, including current Ubuntu, use the multi-line `.sources` format, which names the repository's type, URI, suite and components on separate lines, and can include a `Signed-By` line.

Store each third-party key in its own file under `/etc/apt/keyrings/`, and tie that key to just one repository with the `signed-by` option in its entry. This limits the damage: the key can vouch for that repository only. The older `apt-key` command added keys to a single global trust store, so a key you added for one vendor was accepted for every repository on the system. That command is deprecated for exactly this reason.

On Ubuntu, a **PPA** (Personal Package Archive) is a repository hosted on Launchpad by an individual or team, added with `add-apt-repository ppa:name/archive`. It is convenient, but it is a personal repository with all the trust questions above.

### Adding a repository on the RHEL family

Here a repository is a `.repo` file in `/etc/yum.repos.d/`. Each section in square brackets defines one repository, with a `baseurl` (where packages live), `enabled`, `gpgcheck` and `gpgkey` options. Keep `gpgcheck=1` so dnf verifies each package signature, and point `gpgkey=` at the vendor's key. The first time dnf meets the key it shows the fingerprint and asks you to confirm; compare it with the vendor's documentation. You can also import it ahead of time with `sudo rpm --import <keyfile>`. Some vendors also support `repo_gpgcheck=1`, which checks the signature on the metadata too.

For EPEL, install the `epel-release` package. The EPEL project's instructions tell you to enable the CodeReady Builder repository first, because some EPEL packages depend on it (`sudo dnf config-manager --set-enabled crb` on CentOS Stream and compatible rebuilds, and `subscription-manager repos --enable codeready-builder-for-rhel-9-$(arch)-rpms` on RHEL 9), and then to install the release package. On RHEL itself you install it from the URL the EPEL getting-started page gives. Some distributions also carry a copy of the release package in their own repositories, so on Rocky Linux and AlmaLinux `dnf install epel-release` normally works by name. Follow the EPEL page for your release.

### Living with several repositories

Two repositories that offer the same package name can cause surprises. By default, apt installs the highest version it can find, wherever it comes from, and dnf also prefers the higher version unless priorities are set. A third-party repository that ships a newer `openssl` can therefore replace a system library. After installing from a new repository, always check where the package came from with `apt-cache policy name` or `dnf info name` (the line "From repo"). You can also leave a repository off by default and enable it for one command, as the next section shows. Finally, never add a repository built for a different major release, such as a repository for Ubuntu 22.04 on a 24.04 server, because it can overwrite libraries your system depends on.

### In practice

- Debian and Ubuntu: add a vendor repository using a dedicated key file. The vendor's documentation gives the real URL and fingerprint; this is the shape of it. First download the key and display its fingerprint:

```bash
sudo install -d -m 0755 /etc/apt/keyrings
sudo curl -fsSL https://repo.example.com/key.asc -o /etc/apt/keyrings/example.asc
gpg --show-keys --with-fingerprint /etc/apt/keyrings/example.asc
```

Compare the fingerprint with the vendor's published one. Only then create the entry and refresh the index:

```bash
echo "deb [signed-by=/etc/apt/keyrings/example.asc] https://repo.example.com/apt stable main" \
  | sudo tee /etc/apt/sources.list.d/example.list
sudo apt update
```

- RHEL family: a repository file such as `/etc/yum.repos.d/example.repo` looks like this:

```ini
[example]
name=Example vendor repository
baseurl=https://repo.example.com/el/$releasever/$basearch/
enabled=1
gpgcheck=1
gpgkey=https://repo.example.com/key.asc
```

- Enable EPEL on Rocky Linux or AlmaLinux (CodeReady Builder first, as the EPEL page advises), then confirm it is listed:

```bash
sudo dnf config-manager --set-enabled crb
sudo dnf install epel-release
dnf repolist
```

- Leave a repository out of one command without deleting it:

```bash
sudo dnf --disablerepo=example upgrade
```

### Common mistakes

- Piping a download straight into a root shell (`curl ... | sudo bash`) to "add the repo". Download it, read it, then run it.
- Setting `gpgcheck=0` or `[trusted=yes]` to silence a signature error. The error is telling you something. Find out why.
- Leaving old repositories enabled after a project ends. They keep supplying updates you did not choose.
- Adding a repository built for another release (for example one for a different Ubuntu or RHEL major version), which can replace system libraries.

### Key ideas

- A repository you add can run code as root on your server through updates, so trust it like a new administrator.
- Prefer the distribution, then the vendor's official repository, then well-known community sources.
- Verify a signing key's fingerprint against the vendor's documentation before trusting it.
- On Debian and Ubuntu, keep each key in `/etc/apt/keyrings/` and bind it with `signed-by`; do not use `apt-key`.
- On the RHEL family, use a `.repo` file in `/etc/yum.repos.d/` with `gpgcheck=1` and a `gpgkey=`.
- After adding a repository, check where each package really comes from.

### Key terms

- **Third-party repository**: a package source that is not the distribution's own.
- **EPEL**: a community repository of extra packages for the RHEL family.
- **PPA**: a Personal Package Archive, an Ubuntu repository run by an individual or team.
- **Keyring**: a file holding public keys used to verify signatures.
- **Fingerprint**: a short, unique hash of a key, used to confirm it is the right one.

## Lesson 5: Searching, querying, holding and removing packages

Day-to-day package administration is mostly questions. A colleague asks, "what is this file in `/usr/sbin`, and who installed it?" The auditor asks, "which version of nginx was running on web01 last week?" Your manager asks, "can we stop the database package from updating until after the release?" This lesson teaches the commands that answer those questions on both families, how to keep a package at one version without forgetting about it, and how to keep servers patched when nobody is available to run updates by hand.

### Searching the repositories

When you need software but do not know its package name, search the repository index. `apt search word` and `dnf search word` look through names and descriptions of every package in the repositories you have configured, whether or not it is installed. If nothing turns up, the package may live in a repository you have not added, so check the vendor's documentation before deciding it does not exist.

Once you have a candidate name, read about it before installing. `apt show nginx` or `dnf info nginx` prints the version, size, description and where it comes from. To see what a package needs, use `apt depends nginx`, or `dnf repoquery --requires nginx` on the RHEL family.

### What is installed, and where did this file come from?

These questions concern the local database, not the repositories. To list everything that is installed, use `dpkg -l` or `apt list --installed` on Debian and Ubuntu, and `rpm -qa` or `dnf list installed` on the RHEL family. In the `dpkg -l` output, the first column is the state and `ii` means installed. Pipe the list to `grep` to find one package.

To see which files a package put on the disk, use `dpkg -L nginx` or `rpm -ql nginx`. To go the other way, from a file on the disk to the package that owns it, use `dpkg -S /usr/sbin/nginx` or `rpm -qf /usr/sbin/nginx`. This is how you identify an unknown file: if no package owns it, someone put it there by hand or a script created it, which is worth knowing during an investigation. Remember to give the real path, since a link like `/bin/bash` may not match on a system where `/bin` points to `/usr/bin`.

### Recording exact versions

A change ticket should never say "installed the latest nginx". It should say which version, because "latest" means something different next week. On Debian and Ubuntu, `dpkg-query -W -f='${Package} ${Version}\n' nginx` prints the package name and its full version string. On the RHEL family, `rpm -qa --qf '%{NAME}-%{VERSION}-%{RELEASE}.%{ARCH}\n'` prints name, version, release and architecture for every installed package, in a format you can store and compare. Saving this output to a file before and after a change gives you the evidence of what changed.

### Holding a package at its current version

Sometimes you must stop one package from updating. An application is certified only with database version 8.0.36, or an update is known to break a feature and you are waiting for a fix. A **hold** tells the package manager to leave that package alone, while everything else continues to update normally.

On Debian and Ubuntu, `sudo apt-mark hold nginx` sets the hold, `apt-mark showhold` lists what is held, and `sudo apt-mark unhold nginx` removes it. On the RHEL family, the equivalent is a **version lock**, provided by the versionlock plugin. Install it with `sudo dnf install python3-dnf-plugin-versionlock`, then use `sudo dnf versionlock add nginx`, `dnf versionlock list` and `sudo dnf versionlock delete nginx`. On Fedora, which uses dnf5, versionlock is built in.

A hold is a debt, not a fix. A held package keeps missing security updates, including for the problems that are discovered months from now. Whenever you hold a package, write down why, who asked for it, and when to review it, ideally in the change ticket and in a comment where your team will see it.

### Updating automatically

On servers that nobody patches by hand, you can let the system install updates by itself. On Debian and Ubuntu, the `unattended-upgrades` package does this; it is often installed by default on Ubuntu and takes security updates only, according to its configuration in `/etc/apt/apt.conf.d/50unattended-upgrades`. You can rehearse it without changing anything using `sudo unattended-upgrade --dry-run`. On the RHEL family, `dnf-automatic` does the equivalent. Its settings live in `/etc/dnf/automatic.conf` (for example `apply_updates = yes`) and you switch it on by enabling a timer with `sudo systemctl enable --now dnf-automatic.timer`; module 15 covers timers. Automatic updates fix security problems quickly, but they can also restart services or need a reboot, so test the behavior on a non-critical server first and know where its logs are.

### Removing packages safely

`apt remove --purge nginx` followed by `apt autoremove` and `dnf remove nginx` take software off the server. Read the list of packages that will go with it before you confirm. If the list includes something important, such as a library your application uses, stop and find out why. On a production server, removals belong in a change ticket, because they are much harder to undo than they look. Reinstalling a package brings back its program files but not the data or the configuration you deleted with it, which is why you take a copy of anything valuable first, and why `apt remove` is the safer first step compared with `purge`.

### In practice

- Find a package, read its details, and see what it needs:

```bash
apt search nginx
apt show nginx
apt depends nginx
```

- Which package does this file belong to, and what else did it install?

```bash
dpkg -S /usr/sbin/nginx
dpkg -L nginx | head
```

- The same on the RHEL family:

```bash
rpm -qf /usr/sbin/nginx
rpm -ql nginx | head
dnf repoquery --requires nginx
```

- Record exact installed versions for a ticket. Use the first command on Debian and Ubuntu, and the second on the RHEL family:

```bash
dpkg-query -W -f='${Package} ${Version}\n' nginx > /tmp/installed-packages.txt
rpm -qa --qf '%{NAME}-%{VERSION}-%{RELEASE}.%{ARCH}\n' | sort > /tmp/installed-packages.txt
```

- Hold a package, check the hold, release it:

```bash
sudo apt-mark hold nginx
apt-mark showhold
sudo apt-mark unhold nginx
```

```bash
sudo dnf versionlock add nginx
dnf versionlock list
sudo dnf versionlock delete nginx
```

- Remove a package that is no longer needed:

```bash
sudo apt remove --purge nginx && sudo apt autoremove
sudo dnf remove nginx
```

### Common mistakes

- Searching only the installed list for a package that is in a repository you have not added, then concluding it does not exist.
- Holding a package and forgetting it. Months later, the server is missing security fixes.
- Removing a package that other software needs. Read the removal list; if it includes something important, stop.
- Running `autoremove` or `dnf remove` as a quick clean-up on a production server without a change ticket.
- Reporting "latest" in a ticket instead of the exact version string.

### Key ideas

- Search finds packages in repositories; the database queries find what is installed.
- `dpkg -S` and `rpm -qf` map a file to its package; `dpkg -L` and `rpm -ql` map a package to its files.
- Record exact version strings as evidence for changes.
- `apt-mark hold` and `dnf versionlock` freeze a version, and every hold needs a reason and a review date.
- `unattended-upgrades` and `dnf-automatic` apply updates without you; test them first.

### Key terms

- **Hold**: a setting that stops a package from being upgraded.
- **Version lock**: the dnf equivalent of an apt hold.
- **Owning package**: the package that installed a given file.
- **unattended-upgrades**: the Debian and Ubuntu service that installs updates automatically.
- **dnf-automatic**: the RHEL-family tool that downloads or applies updates on a schedule.

## Lesson 6: Building and signing your own packages and pinning versions

Some software on your servers is your own: an internal script that produces the nightly backup report, a bundle of configuration files, or a vendor binary delivered as a tarball. The first instinct is to copy it onto each server by hand. That works until someone asks which servers have the old version, or how to remove it cleanly. Packaging it lets `apt` or `dnf` install, upgrade, query and remove it like everything else. Signing proves the package came from you. Pinning stops the wrong version of something from arriving. This lesson follows one script, `backup-report`, from a file on your laptop to a signed package in an internal repository.

### Why package your own software

A package gives you things a loose tarball does not: a list of exactly which files belong to the software, clean removal, upgrades by simply publishing a newer version, and dependency handling, so that your script can declare that it needs `curl` and the package manager will provide it. Most importantly, administrators can use the commands they already know. Without a package, the only way to learn what version of the backup script runs on a server is to log in and read the file. With one, `dpkg -l backup-report` or `rpm -q backup-report` answers it in a second, on any server, and a script that checks it across your whole fleet is easy to write.

### Building a .deb

A Debian package is built from a directory laid out like the target file system, with one extra directory named `DEBIAN` holding the metadata. For `backup-report`, place the script at `pkg/usr/local/bin/backup-report` and write `pkg/DEBIAN/control`, which has fields for `Package`, `Version`, `Architecture`, `Maintainer` and `Description`. Use `Architecture: all` for a script that runs on any processor, and a real architecture such as `amd64` for compiled programs. Then `dpkg-deb --build --root-owner-group pkg backup-report_1.0.0_all.deb` produces the package. The `--root-owner-group` option records every file as owned by root, no matter which user built it. Without it the package would carry your own user ID, which is wrong on every other server. `dpkg-deb --info` shows the metadata and `dpkg-deb --contents` lists the files, so check both before you publish. Bigger projects use a `debian/` directory and `dpkg-buildpackage`, but the direct method is enough for a small internal tool.

### Building an .rpm

The RPM equivalent is a **spec file**, a recipe with the metadata at the top and sections that say what to do. The tools come in the `rpm-build` package, and `rpmdev-setuptree` (from `rpmdevtools`) creates the working tree under `~/rpmbuild/`, with directories for `SOURCES`, `SPECS` and `RPMS`. A minimal spec for the script looks like this:

```
Name:      backup-report
Version:   1.0.0
Release:   1
Summary:   Nightly backup report script
License:   Proprietary
BuildArch: noarch
Source0:   backup-report

%description
Produces the nightly backup report.

%install
install -D -m 0755 %{SOURCE0} %{buildroot}/usr/local/bin/backup-report

%files
/usr/local/bin/backup-report
```

You put `backup-report` in `~/rpmbuild/SOURCES/` and run `rpmbuild -ba ~/rpmbuild/SPECS/backup-report.spec`. The built package appears under `~/rpmbuild/RPMS/noarch/`, and a source RPM under `SRPMS`. Always build as a normal user. The `%install` step copies files into a temporary build root, but a mistake in a spec run as root can still touch real system paths.

### Version strings

Both systems compare versions piece by piece, treating runs of digits as numbers, so `1.10` is newer than `1.9`. A machine upgrades a package only when the repository offers a higher version than the one installed. If you fix a bug and publish the package again as `1.0.0`, nothing happens: no client sees an update. Raise the version, or in RPM the `Release` number, for every change you publish. A common scheme is to change the third number for a bug fix (1.0.0 to 1.0.1), the second for a new feature, and the first for a change that breaks compatibility. Whatever scheme you choose, never publish two different builds under the same version, because servers that already installed the first will never fetch the second.

### Signing

An unsigned package gives clients no way to tell your build from a forgery, which is why package managers check signatures. For RPM, you sign each package with `rpmsign --addsign`, which uses the key named in your `~/.rpmmacros` file (the `%_gpg_name` macro). Clients import your public key with `sudo rpm --import RPM-GPG-KEY-example`, and a repository file with `gpgcheck=1` makes dnf reject packages that are unsigned or whose signature does not match. `rpm --checksig` shows whether a file's signature is good.

For apt, the signature is on the repository instead of the package. The repository has a `Release` file that lists checksums of the package indexes, and you sign that file with GnuPG, producing `InRelease` or `Release.gpg`. Clients that trust your public key, stored under `/etc/apt/keyrings/` and referenced with `signed-by` as in lesson 4, can then verify the chain from the index down to each package.

The signing key is the most valuable piece of this setup, because everything signed with it is trusted by your servers. Protect it with a passphrase, keep it off the shared server that stores the packages if you can, and keep a revocation certificate so you can withdraw the key if it leaks.

### An internal repository

A repository is only a directory of packages plus an index, served over HTTPS. `createrepo_c` generates the dnf metadata from a directory of `.rpm` files. For apt, tools such as `reprepro` or `apt-ftparchive` generate the indexes and `Release` file. Servers then get an ordinary repository definition as in lesson 4, and updates flow through the usual commands. Serve it over HTTPS and keep the directory writable only by the build process. Publishing a fixed `backup-report` to every server then becomes three steps: build the new version, sign it and add it to the directory, and regenerate the index. The next `apt update` or `dnf upgrade` on each server does the rest.

### Pinning versions with apt

When several versions of a package are available, apt scores each one with a **priority** and installs the highest score. A package that is already installed scores 100, an ordinary available version 500, and bigger numbers win. A file in `/etc/apt/preferences.d/` changes the score for a package or repository by setting `Pin-Priority`. A negative priority means the version is never installed. A priority of 1000 or more installs that version even if it means downgrading. For example, to keep nginx on the 1.24 series:

```
Package: nginx
Pin: version 1.24.*
Pin-Priority: 1001
```

After creating the file, run `apt-cache policy nginx`. It shows the candidate version and the priority of each source, so you can confirm that your pin works as intended.

### Pinning with dnf

On the RHEL family the simplest tool is the version lock from lesson 5: `sudo dnf versionlock add nginx` freezes the installed version. To keep a package out of a repository altogether, add an `excludepkgs=` line to that repository's `.repo` file, listing package names or patterns. dnf then ignores those packages from that repository in every operation, unless you pass `--disableexcludes`. This is useful when a third-party repository also ships a package that the distribution already provides, and you want to keep getting that one from the distribution. Use `dnf versionlock list` regularly to see what you have frozen.

Like a hold, a pin is a debt. It silently blocks security updates, so write down why it exists and when it will be reviewed.

### In practice

- Build a minimal `.deb` for a script and inspect the result:

```bash
mkdir -p pkg/DEBIAN pkg/usr/local/bin
cp backup-report pkg/usr/local/bin/
cat > pkg/DEBIAN/control <<'CONTROL'
Package: backup-report
Version: 1.0.0
Architecture: all
Maintainer: IT Team <it@example.com>
Description: Nightly backup report script
CONTROL
dpkg-deb --build --root-owner-group pkg backup-report_1.0.0_all.deb
dpkg-deb --info backup-report_1.0.0_all.deb
```

- Build an RPM from a spec file, sign it, import the key on a client, and verify the signature:

```bash
rpmbuild -ba ~/rpmbuild/SPECS/backup-report.spec
rpmsign --addsign ~/rpmbuild/RPMS/noarch/backup-report-1.0.0-1.noarch.rpm
sudo rpm --import RPM-GPG-KEY-example
rpm --checksig ~/rpmbuild/RPMS/noarch/backup-report-1.0.0-1.noarch.rpm
```

- Pin a package to one version series on Ubuntu, then check the result:

```bash
sudo tee /etc/apt/preferences.d/nginx.pref <<'PIN'
Package: nginx
Pin: version 1.24.*
Pin-Priority: 1001
PIN
apt-cache policy nginx
```

- Lock a package on a RHEL-family server and review the locks:

```bash
sudo dnf install python3-dnf-plugin-versionlock
sudo dnf versionlock add nginx
dnf versionlock list
sudo dnf versionlock delete nginx
```

### Common mistakes

- Building packages as root, or with files owned by your own user inside the package.
- Forgetting to raise the version, so clients never see the update.
- Turning off signature checks (`gpgcheck=0`, `[trusted=yes]`) to get an internal repo working, leaving every client exposed.
- Pinning a package and never revisiting it, so security fixes are skipped for months.
- Storing the signing key on a shared server with the packages.

### Key ideas

- Packaging your own software gives file tracking, clean removal, dependencies and normal upgrades.
- A `.deb` is built from a directory with `DEBIAN/control` using `dpkg-deb --build`; an `.rpm` is built from a spec file with `rpmbuild`.
- Raise the version for every published change, or clients will not upgrade.
- Sign RPMs with `rpmsign` and the repository's `Release` file for apt; clients trust your public key. Protect the private key.
- An internal repository is a directory of packages plus metadata from `createrepo_c`, `reprepro` or `apt-ftparchive`.
- `Pin-Priority` in `/etc/apt/preferences.d/` and `dnf versionlock` control which version is chosen; both need a reason and a review date.

### Key terms

- **Spec file**: the RPM recipe that describes how to build and package software.
- **control file**: the Debian package metadata file in `DEBIAN/control`.
- **Signing**: attaching a cryptographic signature so clients can verify who published the package.
- **Pin-Priority**: the apt number that decides which version or repository wins.
- **versionlock**: the dnf plugin feature that freezes a package at a version.

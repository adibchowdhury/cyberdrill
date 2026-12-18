# Module 13: Package Management

Almost everything on a Linux server arrived as a package: the shell, the web server, the monitoring agent, even the kernel. A package manager installs software, pulls in what it depends on, and records every file so it can be updated or removed cleanly. Debian and Ubuntu use `apt` and `dpkg`. The RHEL family (RHEL, Rocky Linux, AlmaLinux, Fedora) uses `dnf` and `rpm`. In this module you learn how repositories and dependencies work, install, update and remove software on both families, add a third-party repository safely, and answer the questions you get on a real server: which package owns this file, what version is installed, and what changed.

## Lesson 1: Packages, repositories and dependencies

Before you type an install command, it helps to know what a package is and where it comes from.

### Key ideas
- A **package** is an archive of files plus metadata: name, version, a description, the packages it needs, and scripts that run on install or removal. Debian-family packages are `.deb` files. RHEL-family packages are `.rpm` files.
- A **repository** (repo) is a server, or a local mirror, that holds packages and an index of them. The index is called the repository metadata.
- Your system keeps a local copy of that index. Installing means: look up the package in the local index, work out everything it needs, download those packages, verify their signatures, then unpack them.
- A **dependency** is another package this one needs to work. If `nginx` needs a particular library, the package manager installs the library too. Without it you would be hunting for missing libraries by hand.
- Two layers exist. Low-level tools (`dpkg`, `rpm`) install one package file and do not fetch dependencies. High-level tools (`apt`, `dnf`) talk to repositories and resolve dependencies, then call the low-level tool to do the unpacking.
- Packages are signed with GPG keys, and the package manager checks the signature against keys you have chosen to trust. This is what stops a tampered package from installing.
- Updates are versions of the same package in the repository. Distributions ship security fixes as updates to the version you already have, so a "patched" server often still shows an older-looking version number. Backporting is normal.

### In practice
- See which family you are on:

```bash
cat /etc/os-release
```

- Debian and Ubuntu: see where apt gets packages.

```bash
cat /etc/apt/sources.list
ls /etc/apt/sources.list.d/
```

- RHEL family: list the enabled repositories.

```bash
dnf repolist
ls /etc/yum.repos.d/
```

- Refresh the local index before you install or query anything. On Debian and Ubuntu this is a separate step:

```bash
sudo apt update
```

On the RHEL family, `dnf` refreshes its metadata automatically when it is out of date. You can force it:

```bash
sudo dnf makecache
```

### Common mistakes
- Skipping `apt update` and then wondering why a package is "not found" or installs an old version. The local index is out of date.
- Mixing package families by downloading a `.rpm` onto Ubuntu or a `.deb` onto Rocky. Use the format your distribution expects.
- Judging whether a server is patched by version number alone. Check the changelog or the update list instead.
- Installing packages by downloading and running installer scripts when a package exists in the repository.

### Key terms
- **Package**: an archive of files and metadata that a package manager installs as one unit.
- **Repository**: a server or mirror that holds packages and an index.
- **Dependency**: a package that another package needs in order to work.
- **Metadata**: the index of available packages and versions.
- **GPG signature**: a cryptographic signature proving a package came from a trusted source and was not altered.

## Lesson 2: Debian and Ubuntu: apt and dpkg

On Debian and Ubuntu, `apt` is the tool you use day to day, and `dpkg` is the tool underneath it.

### Key ideas
- Use `apt` for interactive work. In scripts, use `apt-get`, whose output and options are kept stable for automation.
- The core cycle is `apt update` (refresh the index), `apt upgrade` (install newer versions of installed packages) and `apt install <name>`.
- `apt upgrade` never removes packages. `apt full-upgrade` (also called `dist-upgrade` in `apt-get`) may remove packages when an upgrade requires it. Kernel and large version changes can need it.
- `apt remove` deletes the program but leaves its configuration files. `apt purge` deletes the configuration as well. `apt autoremove` removes dependencies that nothing needs any more.
- `apt install` also installs "Recommends" by default. To install only hard dependencies, add `--no-install-recommends`.
- `apt show <name>` shows the details, including `Depends`, and `apt-cache policy <name>` shows the installed version, the candidate version and which repository it comes from.
- `dpkg` works on single files. `dpkg -i file.deb` installs a local package but does not fetch dependencies. `apt install ./file.deb` installs a local file and resolves dependencies from the repositories.
- Package manager changes need root, so use `sudo`. Only one package process can run at a time because of a lock; a "could not get lock" error means another one is running.

### In practice
- Refresh, then see what can be upgraded:

```bash
sudo apt update
apt list --upgradable
```

- Install a package, and preview first without changing anything with `-s` (simulate):

```bash
sudo apt install -s nginx
sudo apt install nginx
```

- Check where the package comes from and what version you got:

```bash
apt-cache policy nginx
```

- Install a downloaded `.deb` and let apt fetch what it needs:

```bash
sudo apt install ./tool_1.2.3_amd64.deb
```

- Remove software, then clean up:

```bash
sudo apt remove nginx
sudo apt purge nginx
sudo apt autoremove
```

- If an install was interrupted and packages are half-configured:

```bash
sudo dpkg --configure -a
sudo apt install -f
```

### Common mistakes
- Using `dpkg -i` and then leaving the package with unmet dependencies. Run `sudo apt install -f` or use `apt install ./file.deb` from the start.
- Running `apt remove` and expecting the configuration to disappear. Use `purge` when you want a clean slate, but keep a backup of configuration you may need.
- Running `autoremove` without reading the list. Check what it will remove first.
- Deleting the lock files by hand. Wait for the other process to finish, or find it with `ps`.

### Key terms
- **apt**: the high-level package tool for Debian and Ubuntu.
- **dpkg**: the low-level tool that installs and queries individual `.deb` files.
- **Candidate version**: the version apt would install, according to the current index.
- **purge**: remove a package and its configuration files.
- **autoremove**: remove automatically installed dependencies that are no longer needed.

## Lesson 3: RHEL family: dnf and rpm

On RHEL, Rocky Linux, AlmaLinux and Fedora, `dnf` does the repository work and `rpm` handles individual packages.

### Key ideas
- `dnf` replaced `yum`. On current RHEL-family systems the `yum` command still works and is a link to `dnf`, so older guides still apply.
- The everyday commands are `dnf install`, `dnf remove`, `dnf upgrade` (also written `dnf update`), `dnf search`, `dnf info` and `dnf list installed`.
- `dnf check-update` lists available updates without installing them. `dnf upgrade --security` installs only security updates.
- `dnf remove` also removes dependencies that were installed only for that package. `dnf autoremove` cleans up any others.
- `dnf provides <path or command>` finds which package supplies a file, even one you have not installed. `dnf provides */semanage` is a typical use.
- Every transaction is recorded. `dnf history` lists them, `dnf history info <id>` shows what changed, and `dnf history undo <id>` reverses one where possible.
- `rpm` queries the local database of installed packages: `rpm -q <name>` (installed version), `rpm -qa` (everything), `rpm -ql <name>` (its files), `rpm -qf <path>` (which package owns a file) and `rpm -qi <name>` (details).
- `rpm -V <name>` verifies installed files against the package record and reports changed files, which is useful after a suspected change.
- `rpm -ivh file.rpm` installs a local package without resolving dependencies. `dnf install ./file.rpm` installs a local file and fetches dependencies.

### In practice
- Check for updates, then apply them:

```bash
sudo dnf check-update
sudo dnf upgrade
```

- Install and inspect a package:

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

- Review and reverse a change:

```bash
dnf history
sudo dnf history undo 12
```

- Verify an installed package has not been altered:

```bash
rpm -V nginx
```

### Common mistakes
- Using `rpm -ivh` for a package with dependencies and fighting error messages. Use `dnf install ./file.rpm`.
- Assuming `dnf upgrade` ignores the kernel. A new kernel installs alongside the old one and needs a reboot to take effect.
- Treating `rpm -V` output as proof of compromise. Configuration files are expected to change; read the flags before drawing conclusions.
- Using `-y` on everything. It answers "yes" for you, including to removals you did not read.

### Key terms
- **dnf**: the high-level package tool for the RHEL family.
- **rpm**: the low-level tool and database for installed `.rpm` packages.
- **Transaction**: one dnf operation, recorded in history so it can be reviewed or undone.
- **provides**: a dnf query that finds the package supplying a file or capability.
- **Verify**: compare installed files with the package's recorded sizes, modes and checksums.

## Lesson 4: Adding and trusting third-party repositories

The distribution's repositories do not contain everything. Adding another source means trusting it to run code as root on your server, so do it carefully.

### Key ideas
- Package install scripts run as root. Anyone who controls a repository you add can put code on your server through a future update. Treat each added repository like a new administrator.
- Prefer, in order: the distribution's own repositories, then the software vendor's official repository, then a well-known community one such as **EPEL** (Extra Packages for Enterprise Linux). Avoid random personal repositories.
- On Debian-family systems, repositories are listed in `/etc/apt/sources.list` and in files under `/etc/apt/sources.list.d/`. Newer releases use the `.sources` format, and older ones use one-line `.list` files.
- Store each third-party signing key in its own file under `/etc/apt/keyrings/` and point the repository entry at it with `Signed-By`. The old `apt-key` command is deprecated, because it trusted a key for every repository on the system.
- On the RHEL family, repositories are `.repo` files in `/etc/yum.repos.d/`. Keep `gpgcheck=1` and set `gpgkey=` to the vendor's key. Import a key with `sudo rpm --import <keyfile>` or let dnf prompt you.
- Verify a key fingerprint against the vendor's documentation (over HTTPS, on their own site) before you trust it. A key downloaded from the same place as the repository only proves it matches itself.
- Ubuntu **PPAs** (`add-apt-repository ppa:name/archive`) are personal repositories hosted on Launchpad. They are Ubuntu-only and have the same trust problem.
- Two repositories offering the same package name cause surprises: whichever has the higher version wins unless you set priorities. Always check the source after installing.

### In practice
- Debian and Ubuntu: add a vendor repository using a dedicated key file. The vendor's documentation gives the real URL and fingerprint; this is the shape of it:

```bash
sudo install -d -m 0755 /etc/apt/keyrings
sudo curl -fsSL https://repo.example.com/key.asc -o /etc/apt/keyrings/example.asc
gpg --show-keys --with-fingerprint /etc/apt/keyrings/example.asc
```

Compare the fingerprint to the vendor's published one. Only then create the entry:

```bash
echo "deb [signed-by=/etc/apt/keyrings/example.asc] https://repo.example.com/apt stable main" \
  | sudo tee /etc/apt/sources.list.d/example.list
sudo apt update
```

- RHEL family: a repository file looks like this:

```ini
[example]
name=Example vendor repository
baseurl=https://repo.example.com/el/$releasever/$basearch/
enabled=1
gpgcheck=1
gpgkey=https://repo.example.com/key.asc
```

- Enable EPEL on Rocky Linux or AlmaLinux, then confirm it is listed:

```bash
sudo dnf install epel-release
dnf repolist
```

- Disable a repository without deleting it, for one command only:

```bash
sudo dnf --disablerepo=example upgrade
```

### Common mistakes
- Piping a download straight into a root shell (`curl ... | sudo bash`) to "add the repo". Download it, read it, then run it.
- Setting `gpgcheck=0` or `[trusted=yes]` to silence a signature error. The error is telling you something. Find out why.
- Leaving old repositories enabled after a project ends. They keep supplying updates you did not choose.
- Adding a repository built for another release (for example one for a different Ubuntu or RHEL major version), which can replace system libraries.

### Key terms
- **Third-party repository**: a package source that is not the distribution's own.
- **EPEL**: a community repository of extra packages for the RHEL family.
- **PPA**: a Personal Package Archive, an Ubuntu repository run by an individual or team.
- **Keyring**: a file holding public keys used to verify signatures.
- **Fingerprint**: a short, unique hash of a key, used to confirm it is the right one.

## Lesson 5: Searching, querying, holding and removing packages

Day-to-day administration is mostly questions: what is installed, where did this file come from, and how do I stop an update from breaking something?

### Key ideas
- Search by name or description first: `apt search`, `dnf search`. These search the repository index, not only what is installed.
- To find what owns a file that is already on disk, use `dpkg -S <path>` on Debian and Ubuntu or `rpm -qf <path>` on the RHEL family.
- To see what files a package installed, use `dpkg -L <name>` or `rpm -ql <name>`.
- To list installed packages, use `dpkg -l` (or `apt list --installed`) and `rpm -qa` (or `dnf list installed`). The first column of `dpkg -l` shows state; `ii` means installed.
- To hold a package at its current version so updates skip it, use `sudo apt-mark hold <name>` and `apt-mark showhold` on Debian and Ubuntu. On the RHEL family, use `dnf versionlock add <name>`, which needs the versionlock plugin (the package `python3-dnf-plugin-versionlock` on RHEL 9 and 10, built in to dnf5 on Fedora).
- Holds are a temporary workaround. A held package misses security fixes, so write down why it is held and when to review it.
- Keep security updates flowing automatically on servers that cannot be patched by hand: `unattended-upgrades` on Debian and Ubuntu, and `dnf-automatic` on the RHEL family. Test the settings before you rely on them.
- When you must report what you installed, record exact versions: `dpkg-query -W` on Debian and Ubuntu, and `rpm -qa --qf` on the RHEL family. This is the evidence for a change ticket.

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

- Record exact installed versions for a ticket:

```bash
dpkg-query -W -f='${Package} ${Version}\n' nginx > /tmp/installed-packages.txt
rpm -qa --qf '%{NAME}-%{VERSION}-%{RELEASE}.%{ARCH}\n' | sort > /tmp/installed-packages.txt
```

Use the first on Debian and Ubuntu, and the second on the RHEL family.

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

- Remove a package that is no longer needed, then check nothing is left half-installed:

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

### Key terms
- **Hold**: a setting that stops a package from being upgraded.
- **Version lock**: the dnf equivalent of an apt hold.
- **Owning package**: the package that installed a given file.
- **unattended-upgrades**: the Debian and Ubuntu service that installs updates automatically.
- **dnf-automatic**: the RHEL-family tool that downloads or applies updates on a schedule.

## Lesson 6: Building and signing your own packages and pinning versions

Some software you run is your own: an internal tool, a config bundle, a vendor binary. Packaging it lets `apt` or `dnf` install, upgrade and remove it like everything else, and signing proves the package came from you. Pinning stops the wrong version from arriving.

### Key ideas
- A package is an archive plus metadata: name, version, dependencies, and scripts that run on install or removal. Packaging your own software gives you file tracking, clean removal and dependency handling instead of a loose tarball.
- On Debian and Ubuntu, a package needs a `DEBIAN/control` file inside a build directory. `dpkg-deb --build` turns that directory into a `.deb`. Larger projects use `dpkg-buildpackage` and a `debian/` directory.
- On the Red Hat family, you write a **spec file** and `rpmbuild -ba` produces an `.rpm` (and optionally a source RPM) under `~/rpmbuild/`. Build as a normal user, never as root, so a bad spec cannot overwrite system files.
- Version strings matter. Both systems compare versions part by part, so `1.10` is newer than `1.9`. Raise the version every time you publish a change, or machines will not upgrade.
- **Signing** lets clients check a package or repository. For RPM, you sign packages with `rpmsign --addsign` and clients import your public key with `rpm --import`, with `gpgcheck=1` in the repo file. For apt, you sign the repository's `Release` file (as `InRelease` or `Release.gpg`) with GnuPG, and clients trust your public key, kept in a keyring such as `/etc/apt/keyrings/`.
- Keep the signing key off the build server where possible, protect it with a passphrase, and keep a revocation certificate. Anyone with the key can publish software your servers will trust.
- A small internal repository is a directory of packages plus an index: `createrepo_c` creates the metadata for dnf, and tools such as `reprepro` or `apt-ftparchive` do it for apt.
- **Pinning** controls which version is chosen. On Debian and Ubuntu, a file in `/etc/apt/preferences.d/` sets a `Pin-Priority` for a package or repository: below 0 never installs it, 500 is the normal default, and above 1000 installs the pinned version even if that is a downgrade. `apt-cache policy <package>` shows what apt would choose and why.
- On the Red Hat family, use `dnf versionlock add <package>` (from the versionlock plugin) to freeze a version, or `exclude=` in a repo file to keep a package out of a repository.
- A pin or lock is a debt. Record why it exists and when to review it, or the server will quietly miss security updates.

### In practice
- Build a minimal `.deb` for a script:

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

- Build an RPM from a spec file, then sign and verify it:

```bash
rpmbuild -ba ~/rpmbuild/SPECS/backup-report.spec
rpmsign --addsign ~/rpmbuild/RPMS/noarch/backup-report-1.0.0-1.noarch.rpm
sudo rpm --import RPM-GPG-KEY-example
rpm --checksig ~/rpmbuild/RPMS/noarch/backup-report-1.0.0-1.noarch.rpm
```

- Pin a package to one version series on Ubuntu:

```bash
sudo tee /etc/apt/preferences.d/nginx.pref <<'PIN'
Package: nginx
Pin: version 1.24.*
Pin-Priority: 1001
PIN
apt-cache policy nginx
```

- Lock a package on a Red Hat family server and review the locks:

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

### Key terms
- **Spec file**: the RPM recipe that describes how to build and package software.
- **control file**: the Debian package metadata file in `DEBIAN/control`.
- **Signing**: attaching a cryptographic signature so clients can verify who published the package.
- **Pin-Priority**: the apt number that decides which version or repository wins.
- **versionlock**: the dnf plugin feature that freezes a package at a version.

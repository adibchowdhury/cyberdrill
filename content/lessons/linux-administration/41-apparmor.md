# Module 41: AppArmor

AppArmor is the mandatory access control system on Ubuntu, Debian and SUSE. Where SELinux labels every file, AppArmor confines a program by the paths it may use. This module follows one example on an Ubuntu server, app02: a small in-house program called `reportd` that builds PDF reports from files in `/var/lib/reportd`. You are asked to confine it so that if its code is ever abused, it cannot read anything else on the machine. You learn how AppArmor decides, how to check what is confined, how to build the profile safely in complain mode, how to edit it, and how to read a denial when something stops working.

## Lesson 1: AppArmor concepts

The earlier modules protected app02 with permissions, which decide what a user may do. But `reportd` runs as an ordinary account, and if an attacker finds a flaw in it, they gain every right that account has: reading its owner's files, connecting out to the network, running other programs. Permissions describe the user, not the program. This lesson introduces AppArmor, which describes the program. By the end you can explain what a profile is, how a path-based rule reads, and what is and is not protected on a standard Ubuntu server.

### Two layers that must both agree

Normal Linux permissions are **discretionary**: the owner of a file decides who can use it, and the root user can override nearly everything. **Mandatory access control (MAC)** adds a second layer that the kernel enforces whatever the owner wishes. Every request is checked twice. The ordinary permissions must allow it, and then the MAC policy must allow it too. If either says no, the request fails. AppArmor is one MAC system; SELinux, used on the Red Hat family, is the other you will meet. Their aim is the same, to limit what a compromised program can do, but they work differently. Check which one your distribution uses before typing any commands, because they do not share tools.

### Profiles: rules for one program

AppArmor works with **profiles**, one for each program it confines. A profile is a list of what that program may touch: which files, with which kinds of access, which Linux capabilities (the pieces of root's power, such as binding to a low port), and which kinds of network connection. The rule is simple and strict: anything the profile does not allow is denied. The profile for `reportd` might allow reading its configuration under `/etc/reportd/`, reading and writing its data under `/var/lib/reportd/`, writing its log file, and nothing else. A flaw that tries to read `/home/alice/.ssh/id_ed25519` meets a refusal, even though the account running `reportd` might have been able to read it in the ordinary permission system.

### Paths, not labels

SELinux attaches a label to every file and decides by comparing labels. AppArmor takes the opposite approach: a rule names a **path**. A rule `/var/lib/reportd/** rw,` says the program may read and write anything under that directory. This is easier to read, because you can understand a profile without learning a labelling system. The trade-off is that a rule only covers the path it names. If the same file can be reached by another path, for example through a different mount point, the rule may not apply to it, and if you install the program somewhere else, the profile that is attached to the old location does not follow.

The profile is attached to a program by the path of its executable. The profile for `/usr/local/bin/reportd` applies whenever that file is executed. A program that has no profile is **unconfined**: AppArmor does not restrict it at all. This matters because Ubuntu does not confine everything. It ships profiles for a number of services and tools, but your own `reportd` has none until you create it.

It is worth being clear about what a profile does not do. It limits one program, not a person, so a user who logs in and runs other tools is not restrained by the profile of `reportd`. It cannot stop the program using what the profile allows: if you allow `reportd` to write everywhere under `/var`, a compromise can write everywhere under `/var`. This is why narrow rules matter, and why the profile is one layer in addition to patching, permissions and the firewall, not a substitute for them.

### Where profiles live and how they are written

Profiles are plain text files in `/etc/apparmor.d/`. The file name is the program's path with the slashes changed to dots and the first slash dropped, so `/usr/sbin/nginx` is described by `usr.sbin.nginx`. Inside, a profile starts with the program's path and a pair of braces. Each rule ends with a comma. Permission letters say what kind of access is allowed: `r` read, `w` write, `a` append, `x` execute, `m` memory-map a file as executable (needed for shared libraries), plus `k` for file locking and `l` for hard links. The pattern `*` matches any characters within one directory level, and `**` matches across directory levels, so `/etc/reportd/**` means everything below that directory.

Most programs need the same basics: resolving host names, reading shared libraries and locale data. Instead of repeating them, profiles include **abstractions**, ready-made rule sets kept in `/etc/apparmor.d/abstractions/`. The line `#include <abstractions/base>` brings in the common needs of nearly every program, and others cover name resolution, fonts and so on. Despite starting with `#`, the `#include` lines are real instructions and not comments.

### In practice

- Look at the profile directory and read an existing profile to see the style:

```bash
ls /etc/apparmor.d/
sudo less /etc/apparmor.d/usr.sbin.tcpdump
```

- A small profile for `reportd` has this shape:

```text
#include <tunables/global>

/usr/local/bin/reportd {
  #include <abstractions/base>
  /etc/reportd/** r,
  /var/lib/reportd/** rw,
  /var/log/reportd.log w,

  # site-specific additions
  #include <local/usr.local.bin.reportd>
}
```

The last line includes a file for later site-specific rules, which Lesson 4 uses.

### Common mistakes

- Assuming every service on Ubuntu is confined. Only programs with a loaded profile are.
- Thinking AppArmor replaces file permissions. Both layers apply and both must allow an access.
- Writing a rule for a path that a symlink or a different install location bypasses.
- Mixing up SELinux and AppArmor commands on a server. Check which system the distribution uses first.

### Key ideas

- AppArmor is mandatory access control: the kernel checks its rules in addition to file permissions.
- A profile lists what one program may access. Anything not allowed is denied.
- Rules name paths, and the profile attaches to the program's executable path.
- Programs without a profile are unconfined.
- Profiles are in `/etc/apparmor.d/`, and abstractions supply common rules.

### Key terms

- **Profile**: the rules for one program, kept in `/etc/apparmor.d/`.
- **Confined / unconfined**: whether a program has a loaded profile restricting it.
- **Abstraction**: a reusable set of rules that profiles can include.
- **Path-based MAC**: access control that names files by path, not by label.
- **Capability**: one piece of root's power, such as binding to a port below 1024.

## Lesson 2: Checking status and modes

Before you build a profile for `reportd`, or change any existing one, you need to know what AppArmor is doing on app02 right now. Is it running? Which programs are confined? Is a profile blocking things or only watching them? This lesson teaches the commands that answer those questions and the two modes a profile can be in, and warns about the commonest source of confusion: a profile that exists but is not protecting anything.

### Enforce and complain

A profile runs in one of two main modes. In **enforce** mode, an access the profile does not allow is blocked, and the attempt is written to the log. In **complain** mode, the profile does not block anything: it only logs what it would have denied. Complain mode is also called learning mode, because it lets you run a program under a profile that is incomplete and see what is missing without breaking the program. A profile can also be **disabled**, which removes it entirely. The important point is that complain mode protects nothing. A profile left in complain mode looks like protection in a file listing, and gives none.

### Asking AppArmor what it is doing

The main command is `aa-status` (it also has the name `apparmor_status`). It prints whether the AppArmor module is loaded in the kernel, how many profiles are loaded in each mode, and which running processes are confined, and under which profile. Run it with `sudo`. Look at three things in the output: that profiles are loaded at all, that your target program is in the list, and which mode it is in. A program that is absent from the processes list is not confined, whatever profile files exist on disk.

The `apparmor` service loads the profiles at boot, and `systemctl status apparmor` tells you whether that worked. To check a single running process, read its label: `cat /proc/<pid>/attr/current` prints the profile name and mode, or `unconfined`. The `-Z` option of `ps` shows the same label in the process list.

### Reading the output

The report starts with a line such as `apparmor module is loaded`, then states how many profiles are loaded and how many are in enforce mode and complain mode, listing their names. A second part lists processes: how many processes have profiles defined and are in enforce mode, how many are in complain mode, and how many are "unconfined but have a profile defined". That last group is the one that deserves attention. It means a profile for that program is loaded, but the process started before it was loaded or is running outside it, and it is therefore not protected. Restarting the program usually moves it into the confined list.

### Changing modes

Three commands from the `apparmor-utils` package change a profile's mode: `aa-enforce`, `aa-complain` and `aa-disable`. On a standard Ubuntu server `aa-status` is present already, but those tools may need `sudo apt install apparmor-utils`. Each takes the path of the program, as the manual pages describe; some versions also accept the profile file. After `aa-complain /usr/sbin/tcpdump`, the profile for `tcpdump` only logs. After `aa-enforce` on the same file, it blocks again. `aa-disable` goes further: it unloads the profile and marks it as disabled by linking it into `/etc/apparmor.d/disable/`, so it stays off after a reboot. Undo it with `aa-enforce` or `aa-complain`, which load the profile again. Prefer complain mode when you only want to stop something being blocked for a short time.

### Why a profile may not be doing anything

There are two ways a profile can exist and still not confine a process. The first: the profile file is in `/etc/apparmor.d/` but was never **loaded** into the kernel. Profiles take effect only once loaded, which happens at boot through the `apparmor` service, or by hand with `apparmor_parser`, the tool that compiles a text profile and loads, reloads or removes it. The second: the profile is loaded, but the process started before it was. Confinement is decided when a program starts, and a process that is already running keeps the state it began with. So after loading or changing a profile for a service that is running, restart the service, and then confirm with `aa-status` that the process now appears in the confined list.

A practical sequence ties these together on app02. After creating the `reportd` profile, run `sudo aa-status` and find `/usr/local/bin/reportd` in the list of enforce-mode profiles. Restart the service with `sudo systemctl restart reportd`. Run `aa-status` again and look for `reportd` among the confined processes. Only when it appears there is the program actually protected. Make that two-step check, loaded and confining, a habit, because the first alone proves nothing about a service that was already running.

### In practice

- Check overall status, and that the boot service worked:

```bash
sudo aa-status
systemctl status apparmor
```

- Switch a profile's mode, then confirm it. The `grep` shows the lines around the profile name:

```bash
sudo apt install apparmor-utils
sudo aa-complain /usr/sbin/tcpdump
sudo aa-enforce /usr/sbin/tcpdump
sudo aa-status | grep -A2 -i tcpdump
```

- See how one running process is confined. `ps -eZ` adds the label column. A confined process shows a profile name and mode, an unconfined one shows `unconfined`:

```bash
ps -eZ | grep -E 'nginx|mysqld'
cat /proc/$(pidof -s mysqld)/attr/current
```

### Common mistakes

- Forgetting to restart a service after loading a profile, so it is still unconfined.
- Leaving a profile in complain mode and assuming it protects the system.
- Using `aa-disable` and forgetting it, which removes confinement of that program.
- Installing the profile files without loading them. Profiles must be loaded into the kernel, for example with `apparmor_parser`.

### Key ideas

- Enforce mode blocks and logs. Complain mode only logs, and protects nothing.
- `aa-status` shows loaded profiles by mode and the confined processes.
- `aa-enforce`, `aa-complain` and `aa-disable` (from `apparmor-utils`) change a profile's mode.
- A profile protects a process only if it is loaded and the process started after it was loaded.
- `/proc/<pid>/attr/current` and `ps -eZ` show one process's confinement.

### Key terms

- **Enforce mode**: violations are blocked and logged.
- **Complain mode**: violations are logged but allowed.
- **`aa-status`**: shows loaded profiles and confined processes.
- **`apparmor_parser`**: the tool that loads, reloads or removes profiles in the kernel.
- **Disabled profile**: a profile that is not loaded, so the program is unconfined and nothing is logged.

## Lesson 3: Complain mode and learning

Now to confine `reportd`. You could try to write its profile from knowledge of what the program should need, but you would almost certainly forget something: a library, a temporary file, a socket it opens at start-up. Write the profile too strictly and the program fails mysteriously; write it too loosely and it protects nothing. The reliable way is to let the program show you what it does. This lesson teaches the method: run it in complain mode, record everything it touches, turn that record into rules, and only then enforce.

### Observe first, then write

In complain mode nothing is blocked, so `reportd` works normally while AppArmor records every access that a profile would have refused. Because an empty new profile refuses everything, the log becomes a complete list of what the program uses. You then review that list and decide which accesses belong in the profile. This approach also avoids the main risk of hand-writing: the program continues to work through the whole learning period, so you never have to diagnose a half-broken service.

### aa-genprof: the first profile

`aa-genprof` creates a starting profile. You run it with the path to the program. It creates a basic profile, switches it to complain mode, and then waits. While it waits, you open a second terminal and use `reportd` in every way you can. Return to the first terminal and press `S` to scan. The tool reads the logs, and for each access it found, asks you what to do: allow it, deny it, use a broader or narrower path, or ignore it. The tool writes what you chose into the profile, reloads it in complain mode and asks again, so you can scan and exercise the program in rounds. When you are done, you press `F` to finish: it then switches the profile to enforce mode and exits.

What you do during the wait decides the quality of the profile. Anything you do not exercise will be denied later. Start the program, do its normal work, trigger the error paths (a missing input file, an unreadable directory), let it rotate its log if it does that, and shut it down cleanly. Use the same account and the same kind of workload that the program has in production, because a program run as a different user or with different data touches different files.

### aa-logprof: improving it later

Profiles drift away from the programs they describe, because programs change. `aa-logprof` does the same scanning and questions for a profile that already exists. Run it whenever the program changes: a new version, a new feature used for the first time, or after you see denials. It reads the log, finds accesses that the current profile would not allow, and offers to add them. It asks the same kind of questions as `aa-genprof`, so what you learned there applies. When the program starts another program, the question is how that child should run: the options are to inherit the parent's profile, to use a separate child profile, or to run unconfined. Inherit is the safe default for a helper that does one narrow job. Run unconfined only if you accept that the child can do anything, because the child's own confinement ends the confinement of everything it starts.

Keep the profile in step with the program afterwards. Store it with the rest of the server's configuration, and when you upgrade `reportd`, run it again in complain mode against the new version before you enforce, because a new release may read a new file or use a new library path. A profile is part of the program's deployment, not a one-off task.

### Judging each suggestion

The prompts offer choices, and the choices are where security is won or lost. If `reportd` read `/etc/hosts`, the tool may offer to allow exactly that file, or a broader pattern. Choose the narrowest rule that still works. It is tempting to accept something like `/** rw` to make the prompts stop, but that gives the program read and write access to the entire file system, and the profile then confines nothing. Treat each suggestion as a question: does `reportd` really need this, for a reason I can explain? If you cannot explain it, investigate before you allow it.

### Where the events appear and when to enforce

Accesses that complain mode permitted are logged as `apparmor="ALLOWED"` events, in the audit log if `auditd` is installed, and otherwise in the kernel log, which you read with `journalctl -k`. After the profile is built, run the full workload again in complain mode. If no new `ALLOWED` events appear, the profile covers what the program does, and you can switch to enforce mode with `aa-enforce`. Staying in complain mode indefinitely is a common failure: it feels finished, but it protects nothing.

### In practice

- Start a profile for the program. Run `reportd` fully in a second terminal, then return and press `S`:

```bash
sudo aa-genprof /usr/local/bin/reportd
```

- Review what has been logged, then update the profile from it:

```bash
sudo journalctl -k | grep -i 'apparmor="ALLOWED"' | tail
sudo aa-logprof
```

- A complain event looks like this (shortened). It says the profile for `reportd` would have denied reading `/etc/hosts`, but allowed it because the profile is in complain mode:

```text
audit: type=1400 apparmor="ALLOWED" operation="open" profile="/usr/local/bin/reportd"
name="/etc/hosts" pid=2210 comm="reportd" requested_mask="r" denied_mask="r"
```

### Common mistakes

- Running the program for a few seconds and treating the profile as complete.
- Allowing broad paths such as `/** rw` to stop the prompts.
- Training with an account or workload different from production.
- Staying in complain mode indefinitely.

### Key ideas

- Do not write a profile blind: watch the program in complain mode and build from what it does.
- `aa-genprof` creates a profile and walks you through the first accesses. `aa-logprof` updates a profile from later logs.
- Exercise everything: start, normal work, errors, log rotation, shutdown. What you skip will be denied later.
- Accept the narrowest rule that works.
- Complain events are logged as `ALLOWED`. Switch to enforce when a full test run gives none.

### Key terms

- **`aa-genprof`**: creates a new profile by watching a program in complain mode.
- **`aa-logprof`**: updates a profile from logged accesses.
- **Learning mode**: another name for complain mode.
- **ALLOWED event**: a complain-mode log entry for an access that would be denied in enforce mode.
- **Workload**: the real activity a program does in production, which training must reproduce.

## Lesson 4: Editing profiles

A generated profile for `reportd` is a good start, but rarely a finished one. It may allow more than needed because you accepted a broad suggestion, or it may lack something the tool never saw. This lesson teaches you to read the profile as text, understand each kind of rule, make changes safely, and reload them so that they take effect.

### The shape of a profile

A profile is a text file with a regular structure. Each rule ends with a comma. Comments start with `#`, with the exception of `#include`, which loads another file. Rules fall into a few kinds. **File rules** are a path and permission letters: `/var/lib/reportd/** rw,`. **Capability rules** grant part of root's power: `capability net_bind_service,` lets a program listen on a port below 1024. **Network rules** control sockets: `network inet stream,` allows ordinary TCP over IPv4. And **execute rules** say what happens when the program starts another program.

### Execute rules

Execute rules decide whether a confinement continues into a child process, which is where profiles often leak. A path followed by `ix` runs the child under the same profile, inheriting its limits. `Px` runs the child under the child's own profile, which must exist. `Ux` runs the child completely unconfined, so the child, and anything it starts, escapes the profile. Avoid `Ux`: if `reportd` runs `wkhtmltopdf` to produce a PDF, choosing `Ux` makes the confinement end at that point. Prefer `ix`, or write a profile for the child and use `Px`. The uppercase forms also clean the environment variables before running the child, which stops a confined program from controlling the child through them, while the lowercase forms keep them.

### Owner and variables

Two features keep rules both short and tight. The keyword `owner` limits a rule to files owned by the user running the program: `owner /home/*/reports/** r,` lets `reportd` read the reports directories of the account it runs as, and nobody else's. And profiles can use variables from the `tunables` files. `@{HOME}` stands for the possible home directory locations, so the same rule keeps working if homes are kept in `/home` on one machine and somewhere else on another. The `#include <tunables/global>` line at the top of a profile is what brings those variables in.

### Deny rules

A **deny** rule blocks an access and wins over allow rules. Normally a missing allow is enough to block something, but a deny rule gives two benefits. It states a policy that must remain true even if somebody later includes an abstraction that happens to allow the path. And deny rules are not logged in the same noisy way, which keeps the log readable. For example, `deny /home/** rwklx,` says that `reportd` can never touch anyone's home directory, whatever else appears in the file.

### Changing a profile without losing the change

Many packaged profiles end with a line like `#include <local/usr.sbin.nginx>`. The file it points to, in `/etc/apparmor.d/local/`, is for your own additions. Because the package never replaces the local file, your rules survive updates, whereas edits to the main packaged file are overwritten when the package is upgraded. For a profile you wrote yourself, such as `reportd`, the include line exists only if you add it; without it, an existing local file is silently ignored. Remember to include that line when you create the profile, as in the example in Lesson 1.

### Loading the change

Editing the file changes nothing in the running kernel. After you save it, reload the profile with `apparmor_parser -r` (`-r` for replace). Then restart the service, because a process that is already running keeps the confinement it started with. If the profile has a syntax error, the reload fails and prints the line number, and the old profile stays in force. A frequent cause is a missing comma at the end of a rule. To check a file without loading it, use `apparmor_parser -Q`, which parses the file and does everything except load it into the kernel.

Once a profile is edited, test it as you would code. Reload it, restart the service, and then run the real work: the same exercises you used for learning. A profile that loads without errors is only syntactically correct. Whether it is right shows up only when the program does its job and nothing new appears in the denial log. Keep the old version of the profile until the new one has been shown to work, so that you can go back if you made a mistake.

### In practice

- Allow one more directory through the local override file, reload, and restart the service:

```bash
echo '/srv/reports/** r,' | sudo tee -a /etc/apparmor.d/local/usr.local.bin.reportd
sudo apparmor_parser -r /etc/apparmor.d/usr.local.bin.reportd
sudo systemctl restart reportd
```

- Block the daemon from reading anyone's files in home directories, whatever else is allowed. Rule letters here are read, write, lock, link and execute:

```text
deny /home/** rwklx,
deny /root/** rwklx,
```

- Check a profile's syntax, then confirm it is loaded and in the mode you expect:

```bash
sudo apparmor_parser -Q /etc/apparmor.d/usr.local.bin.reportd && echo syntax ok
sudo aa-status | grep reportd
```

### Common mistakes

- Forgetting a comma at the end of a rule, so the profile fails to load.
- Editing a packaged profile directly, then losing the change on upgrade.
- Using `Ux` to avoid solving an execute problem, which lets a program escape confinement.
- Not restarting the service after reloading the profile.

### Key ideas

- A profile is text: rules end in commas, `#include` loads other files.
- Rule types are file, capability, network and execute rules.
- `ix` keeps the child confined by the same profile, `Px` uses the child's profile, `Ux` removes confinement.
- A `deny` rule overrides allows.
- Put site changes in `/etc/apparmor.d/local/<profile>`, and make sure the profile includes it.
- Reload with `apparmor_parser -r`, then restart the service.

### Key terms

- **Rule**: one line in a profile that allows or denies an access.
- **`ix` / `Px` / `Ux`**: execute modes: inherit this profile, use the child's profile, or run unconfined.
- **Local override**: a file in `/etc/apparmor.d/local/` for site-specific additions.
- **`deny` rule**: a rule that blocks access and overrides allows.
- **Reload**: telling the kernel to replace a loaded profile with the edited file.

## Lesson 5: Troubleshooting denials

`reportd` has been running in enforce mode for weeks. Then the storage team moves its working data from `/var/lib/reportd` to `/data/reports`, and the reports stop being created. The application log says only "permission denied", yet the file permissions on the new directory are correct. This is the typical AppArmor failure, and this lesson teaches how to recognise it, prove it, and fix it with the smallest change, without turning protection off.

### Why the application log is not enough

When AppArmor refuses an access, the program receives an ordinary permission error, exactly as if a file permission had refused it. So the application's own log says "permission denied" and nothing about AppArmor. If you check ownership and mode, they look correct, and you can lose an hour there. The error message gives no hint of a second layer, which is why administrators who do not know AppArmor exists often conclude that the problem is mysterious. The first habit is therefore: when the error says permission denied and the permissions look right, look at the AppArmor log before anything else.

### Finding and reading a denial

The kernel logs refused accesses as `apparmor="DENIED"` entries. If `auditd` is installed on Ubuntu, they appear in `/var/log/audit/audit.log`. Otherwise they appear in the kernel log: `journalctl -k`, `dmesg`, or `/var/log/kern.log`. Each entry has the same parts, and reading them in order gives you the whole story. `profile=` names the confined program. `operation=` is what it tried, such as `open`, `exec` or `connect`. `name=` is the file or target. `requested_mask=` and `denied_mask=` say which permissions were wanted and which were refused. Put together: "this profile was refused this kind of access to this path". That sentence usually tells you exactly which rule is missing.

### Prove it before you fix it

Before editing anything, confirm that AppArmor is really the cause. Put the profile in complain mode with `aa-complain`, then repeat the failing action. If it now works, and `ALLOWED` events appear for the path you suspected, AppArmor was blocking it. If it still fails, AppArmor is not the cause and you should look elsewhere, such as ownership, a full disk or a wrong path in the program's own configuration. This takes a minute and prevents the common error of "fixing" the wrong layer.

### The smallest fix, then back to enforce

With the cause proven, fix the profile with the smallest rule that solves the problem. You can use `aa-logprof`, which reads the log and offers rules, or add one by hand to the local override file. In the example, the data directory moved, so the right fix is to allow the new path, `/data/reports/** rw,`, and not to disable the profile. Reload the profile, return it to enforce mode with `aa-enforce`, restart the service, and repeat the failing action to show that it now works under enforcement. Forgetting the return to enforce leaves the program unprotected without anyone noticing. Expect the same few causes again and again: a program or data directory in a non-standard place, a new feature that reaches a new path, or a software update that changed where the program keeps its files.

### Denials you can ignore

Not every denial is a problem. A program may attempt something optional, such as reading a file that only exists on some systems, and carry on happily when it is refused. If the application works and the entry is for a harmless file, the profile is doing its job. Do not allow an access just to make the log quiet. Decide whether the program really needs it. If it does not, you can add a `deny` rule for it, which stops AppArmor logging that particular refusal. Judge by the program's behaviour, not by the number of log lines.

### Last resorts

Sometimes a production outage cannot wait for a careful fix. Even then, prefer complain mode for that one profile over `aa-disable`, because complain mode keeps logging what is happening and the log is what lets you write the fix afterwards, while a disabled profile gives no log. Whatever you do, make it temporary and write down why and when it should be undone, so that the exception does not become permanent by being forgotten. Disabling AppArmor for the whole server to fix one application is almost never right.

A fix is finished only when it has been tested in enforce mode under the real workload. Record what you changed in the ticket: which path you added, why, and the log line that led you to it. The next administrator who sees a rule for `/data/reports/**` should be able to find out why it is there without guessing, and a rule nobody can explain is a rule that nobody dares remove.

### In practice

- Find recent denials in the kernel log:

```bash
sudo journalctl -k | grep 'apparmor="DENIED"' | tail
sudo dmesg | grep -i 'apparmor="DENIED"' | tail
```

- A denial and how to read it:

```text
audit: type=1400 apparmor="DENIED" operation="open" profile="/usr/sbin/mysqld"
name="/data/mysql/ibdata1" pid=1830 comm="mysqld" requested_mask="r" denied_mask="r"
```

`mysqld` was refused read access to `/data/mysql/ibdata1`. The data directory was moved, so add `/data/mysql/** rwk,` to the local override and reload.

- Prove the cause, fix it, then return to enforcement:

```bash
sudo aa-complain /usr/sbin/mysqld
# reproduce the failure, then read the ALLOWED events and add the rule
sudo apparmor_parser -r /etc/apparmor.d/usr.sbin.mysqld
sudo aa-enforce /usr/sbin/mysqld
```

### Common mistakes

- Disabling AppArmor for the whole server to fix one application.
- Fixing the denial in the profile but forgetting to switch back to enforce.
- Reading the application's own log only, which usually says "permission denied" without the cause.
- Adding a rule that is wider than the denial required.

### Key ideas

- A denial looks like an ordinary permission error to the program. Check the AppArmor log when permissions look right.
- Read `profile`, `operation`, `name` and the masks: this profile was refused this access to this path.
- Prove the cause with `aa-complain` before editing.
- Fix with the smallest rule, reload, return to enforce and test.
- Moved data directories and non-standard locations are the usual causes.
- Disabling is a last resort, temporary and recorded.

### Key terms

- **DENIED event**: a log entry that AppArmor blocked an access.
- **Requested / denied mask**: the permissions the program asked for and was refused.
- **Local override**: the place for site-specific rule changes.
- **Least access**: giving a profile only the paths and permissions the program needs.
- **`aa-disable`**: the command that removes a profile's confinement and logs nothing.

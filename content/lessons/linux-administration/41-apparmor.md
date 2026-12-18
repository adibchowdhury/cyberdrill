# Module 41: AppArmor

AppArmor is the mandatory access control system on Ubuntu, Debian and SUSE. Where SELinux labels every file, AppArmor confines a program by the paths it may use. This module shows how to check what is confined, build a profile safely in complain mode, move it to enforce, and read denials.

## Lesson 1: AppArmor concepts

AppArmor limits what a specific program can do, whatever user it runs as.

### Key ideas
- Like SELinux, AppArmor is **mandatory access control (MAC)**: the kernel enforces rules in addition to normal file permissions. Both must allow an action.
- AppArmor works with **profiles**, one per confined program. A profile lists the files, capabilities and network access the program is allowed. Anything not allowed is denied.
- Profiles are tied to **paths**. The profile for `/usr/sbin/nginx`, for example, applies when that executable runs. This is simpler to read than SELinux labels, but a path-based rule depends on the file being found at that path.
- Profiles live in `/etc/apparmor.d/`, where the file name is the program path with slashes turned into dots (`usr.sbin.nginx`).
- A program with no profile is **unconfined**: AppArmor does not restrict it.
- Rules can allow files with permissions such as `r` (read), `w` (write), `a` (append), `x` (execute) and `m` (memory map). Globs like `*` and `**` match path parts.
- Profiles can include shared **abstractions** from `/etc/apparmor.d/abstractions/`, which cover common needs such as name resolution or reading base system files.

### In practice
- Look at the profile directory and one profile:

```bash
ls /etc/apparmor.d/
sudo less /etc/apparmor.d/usr.sbin.tcpdump
```

- A small profile has this shape:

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

### Common mistakes
- Assuming every service on Ubuntu is confined. Only programs with a loaded profile are.
- Thinking AppArmor replaces file permissions. Both layers apply.
- Writing a rule for a path that a symlink or a different install location bypasses.
- Mixing up SELinux and AppArmor commands on a server. Check which system the distribution uses first.

### Key terms
- **Profile**: the rules for one program, kept in `/etc/apparmor.d/`.
- **Confined / unconfined**: whether a program has a loaded profile restricting it.
- **Abstraction**: a reusable set of rules that profiles can include.
- **Path-based MAC**: access control that names files by path, not by label.

## Lesson 2: Checking status and modes

Before you change anything, find out whether AppArmor is running and which profiles are in which mode.

### Key ideas
- A profile is in one of two main modes. In **enforce** mode, violations are blocked and logged. In **complain** mode, violations are only logged, which is also called learning mode.
- `aa-status` (also `apparmor_status`) reports whether AppArmor is loaded, the number of profiles in each mode, and which running processes are confined.
- The `apparmor` service loads profiles at boot. `systemctl status apparmor` shows its state.
- Mode commands come from the `apparmor-utils` package: `aa-enforce`, `aa-complain` and `aa-disable`. On a standard Ubuntu server `aa-status` is installed already, while the other tools may need `sudo apt install apparmor-utils`.
- Processes are confined only if they started after their profile loaded. After loading or changing a profile for a running service, restart the service.
- To find the mode for a single process, check its AppArmor label in `/proc/<pid>/attr/current`.

### In practice
- Check overall status:

```bash
sudo aa-status
systemctl status apparmor
```

- Switch a profile's mode, then confirm it:

```bash
sudo apt install apparmor-utils
sudo aa-complain /etc/apparmor.d/usr.sbin.tcpdump
sudo aa-enforce /etc/apparmor.d/usr.sbin.tcpdump
sudo aa-status | grep -A2 -i tcpdump
```

- See how one running process is confined:

```bash
ps -eZ | grep -E 'nginx|mysqld'
cat /proc/$(pidof -s mysqld)/attr/current
```

### Common mistakes
- Forgetting to restart a service after loading a profile, so it is still unconfined.
- Leaving a profile in complain mode and assuming it protects the system.
- Using `aa-disable` and forgetting it, which removes confinement of that program.
- Installing the profile files without loading them. Profiles must be loaded into the kernel, for example with `apparmor_parser`.

### Key terms
- **Enforce mode**: violations are blocked and logged.
- **Complain mode**: violations are logged but allowed.
- **`aa-status`**: shows loaded profiles and confined processes.
- **`apparmor_parser`**: the tool that loads, reloads or removes profiles in the kernel.

## Lesson 3: Complain mode and learning

The safe way to build a profile is to watch the program run in complain mode, then turn what you observed into rules.

### Key ideas
- Do not write a profile blind. Put the program in complain mode, exercise all the features it needs, and let AppArmor record what it accesses.
- **`aa-genprof`** creates a starting profile. It sets the profile to complain mode, waits while you run the program in another terminal, then scans the logs and asks you what to allow or deny for each access.
- **`aa-logprof`** reads the logs for an existing profile and offers updates for new accesses. Use it whenever the program changes or a new feature is used.
- Exercise everything: start, normal work, error paths, log rotation and shutdown. Whatever you do not exercise ends up denied later.
- Review each suggestion. Accepting "allow everything" for a path defeats the point; allow the narrowest path that works.
- Denials in complain mode are logged as `ALLOWED` events. They are recorded in the audit log or the system journal.
- Only move to enforce mode once a test run produces no new complain events.

### In practice
- Start a profile for a custom daemon:

```bash
sudo aa-genprof /usr/local/bin/reportd
# in a second terminal: run and use the program fully, then return and press S to scan
```

- Review what has been logged for a profile, then update it:

```bash
sudo journalctl -k | grep -i 'apparmor="ALLOWED"' | tail
sudo aa-logprof
```

- A complain event looks like this (shortened):

```text
audit: type=1400 apparmor="ALLOWED" operation="open" profile="/usr/local/bin/reportd"
name="/etc/hosts" pid=2210 comm="reportd" requested_mask="r" denied_mask="r"
```

### Common mistakes
- Running the program for a few seconds and treating the profile as complete.
- Allowing broad paths such as `/** rw` to stop the prompts.
- Training with an account or workload different from production.
- Staying in complain mode indefinitely.

### Key terms
- **`aa-genprof`**: creates a new profile by watching a program in complain mode.
- **`aa-logprof`**: updates a profile from logged accesses.
- **Learning mode**: another name for complain mode.
- **ALLOWED event**: a complain-mode log entry for an access that would be denied in enforce mode.

## Lesson 4: Editing profiles

Generated profiles are a starting point. Reading and editing them by hand lets you tighten rules and fix gaps.

### Key ideas
- A profile is a text file. Each rule ends with a comma. Comments start with `#`. Lines starting with `#include` pull in other files.
- Common rule types: file rules (`/path/** rw,`), capability rules (`capability net_bind_service,`), network rules (`network inet stream,`) and execute rules.
- **Execute rules** control what happens when the program starts another one. `ix` runs it under the same profile, `Px` uses that program's own profile, and `Ux` runs it unconfined (avoid this). Uppercase letters scrub the environment, lowercase do not.
- A **deny** rule (`deny /home/** rwx,`) overrides allow rules. Use it for files that must never be reachable, even if a later abstraction would allow them.
- For small additions without editing the main profile, put extra rules in `/etc/apparmor.d/local/<profile>`. Packaged profiles already include it with a line like `#include <local/usr.sbin.nginx>`. For a profile you wrote yourself, add that include line first, or the local file is ignored.
- After editing, reload the profile with `apparmor_parser -r`, and restart the service so the new rules apply to it.
- Check syntax before reloading: `apparmor_parser -p` parses the file and prints the result without loading it.

### In practice
- Allow one more directory, using the local override file:

```bash
echo '/srv/reports/** r,' | sudo tee -a /etc/apparmor.d/local/usr.local.bin.reportd
sudo apparmor_parser -r /etc/apparmor.d/usr.local.bin.reportd
sudo systemctl restart reportd
```

- Block the daemon from reading other users' files:

```text
deny /home/** rwklx,
deny /root/** rwklx,
```

- Confirm the profile loaded cleanly and is still enforcing:

```bash
sudo apparmor_parser -p /etc/apparmor.d/usr.local.bin.reportd > /dev/null && echo syntax ok
sudo aa-status | grep reportd
```

### Common mistakes
- Forgetting a comma at the end of a rule, so the profile fails to load.
- Editing a packaged profile directly, then losing the change on upgrade.
- Using `Ux` to avoid solving an execute problem, which lets a program escape confinement.
- Not restarting the service after reloading the profile.

### Key terms
- **Rule**: one line in a profile that allows or denies an access.
- **`ix` / `Px` / `Ux`**: execute modes: inherit this profile, use the child's profile, or run unconfined.
- **Local override**: a file in `/etc/apparmor.d/local/` for site-specific additions.
- **`deny` rule**: a rule that blocks access and overrides allows.

## Lesson 5: Troubleshooting denials

When an application fails and AppArmor is a suspect, check the logs before you change any mode.

### Key ideas
- Denials are logged by the kernel as `apparmor="DENIED"` entries. On Ubuntu with `auditd` they are in `/var/log/audit/audit.log`, otherwise in the kernel log, the journal or `/var/log/kern.log`.
- A denial names the **profile**, the **operation** (open, exec, connect), the **name** of the file or target and the masks requested and denied. Read it as: "this profile was refused this access to this path".
- First prove AppArmor is the cause: run the failing action in complain mode with `aa-complain`. If it now works and shows `ALLOWED` events, AppArmor was blocking it.
- Then fix the profile with the smallest rule that works: use `aa-logprof` or add a rule by hand. Do not leave the profile in complain mode or disable it.
- A frequent cause is a program in a **non-standard location** or a data directory that is not in the profile, for example a database with its data directory moved. The fix is to add the new path, not to disable the profile.
- Disable a profile only as a last resort and for a short time, and record why. `aa-disable` and `aa-enforce` are reversible, but unlike complain mode a disabled profile gives no log.

### In practice
- Find recent denials:

```bash
sudo journalctl -k | grep 'apparmor="DENIED"' | tail
sudo dmesg | grep -i 'apparmor="DENIED"' | tail
```

- A real-style denial and what it means:

```text
audit: type=1400 apparmor="DENIED" operation="open" profile="/usr/sbin/mysqld"
name="/data/mysql/ibdata1" pid=1830 comm="mysqld" requested_mask="r" denied_mask="r"
```

`mysqld` was refused read access to `/data/mysql/ibdata1`. The data directory was moved, so add `/data/mysql/** rwk,` to the local override and reload.

- Prove and fix, then return to enforcement:

```bash
sudo aa-complain /etc/apparmor.d/usr.sbin.mysqld
# reproduce the failure, then read the ALLOWED events and add the rule
sudo apparmor_parser -r /etc/apparmor.d/usr.sbin.mysqld
sudo aa-enforce /etc/apparmor.d/usr.sbin.mysqld
```

### Common mistakes
- Disabling AppArmor for the whole server to fix one application.
- Fixing the denial in the profile but forgetting to switch back to enforce.
- Reading the application's own log only, which usually says "permission denied" without the cause.
- Adding a rule that is wider than the denial required.

### Key terms
- **DENIED event**: a log entry that AppArmor blocked an access.
- **Requested / denied mask**: the permissions the program asked for and was refused.
- **Local override**: the place for site-specific rule changes.
- **Least access**: giving a profile only the paths and permissions the program needs.

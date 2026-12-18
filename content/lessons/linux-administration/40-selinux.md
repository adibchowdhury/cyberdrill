# Module 40: SELinux

SELinux is the mandatory access control system on RHEL, Fedora, Rocky Linux and AlmaLinux. It is the most common reason a service "works with SELinux off but not on". This module teaches you to leave it enforcing, read what it blocked, and fix the cause with the right label, boolean or port setting instead of turning it off.

## Lesson 1: What mandatory access control is

Normal Linux permissions let the owner of a file decide who can use it. SELinux adds a second, system-wide layer that the owner cannot override.

### Key ideas
- Standard permissions are **discretionary access control (DAC)**: users and groups, read, write and execute. A process running as `root` can usually do anything.
- **Mandatory access control (MAC)** adds rules set by the system policy. Even `root` is limited to what the policy allows for that process.
- SELinux works by labelling. Every process, file, directory and port has a **security context** (a label). The policy says which process labels may do what to which object labels.
- Both checks must pass. A request is allowed only if DAC allows it and SELinux policy allows it. This is why a file with correct permissions can still be refused.
- The purpose is containment: if a web server is compromised, the policy still stops it reading home directories or changing system files.
- The default policy on RHEL is **targeted**: it confines network-facing services and many daemons, while ordinary logged-in users run mostly unconfined.
- Ubuntu and Debian use AppArmor by default instead (covered in the next module).

### In practice
- Check whether SELinux is on:

```bash
getenforce
sestatus
```

- See that a file has both kinds of control, and why a "403" can appear even with open permissions:

```bash
ls -lZ /var/www/html/index.html
```

### Common mistakes
- Assuming `root` or `chmod 777` always wins. SELinux does not look at file mode alone.
- Blaming the application when the cause is a label.
- Turning SELinux off at the first problem, which removes a real protection.
- Expecting SELinux to replace normal permissions. It adds to them.

### Key terms
- **DAC**: discretionary access control, the owner-based permissions of standard Linux.
- **MAC**: mandatory access control, rules enforced by the system policy.
- **Context (label)**: the SELinux attributes attached to a process, file or port.
- **Policy**: the set of rules that says which labels may interact.

## Lesson 2: Modes, policy and contexts

A context has four parts, and the mode decides whether the policy is enforced or only reported.

### Key ideas
- SELinux has three modes: **Enforcing** (policy applies and violations are blocked and logged), **Permissive** (violations are logged but allowed) and **Disabled** (SELinux is off).
- Permissive mode is for diagnosis. It shows what would be denied without breaking the service. It is not a fix.
- The context has the form `user:role:type:level`, for example `system_u:object_r:httpd_sys_content_t:s0`. In the targeted policy the **type** (the third part, ending in `_t`) is what matters most day to day.
- A web server process runs as type `httpd_t`. Files it may serve are labelled `httpd_sys_content_t`. Policy allows `httpd_t` to read that type, but not, for example, `user_home_t`.
- New files normally inherit the label of the directory they are created in. Moving a file with `mv` keeps its old label, which is a classic source of problems. Copying with `cp` gives the copy the label of its destination directory.
- The runtime mode can be changed with `setenforce`; the boot-time setting lives in `/etc/selinux/config`. Moving from Disabled back to Enabled needs a reboot and a full relabel.

### In practice
- Show process and file contexts:

```bash
ps -eZ | grep httpd
ls -Z /var/www/html
id -Z
```

- Switch temporarily between enforcing and permissive (lost at reboot):

```bash
sudo setenforce 0     # permissive
getenforce
sudo setenforce 1     # enforcing
```

- Make the mode persistent in the file, which holds a line like `SELINUX=enforcing`:

```bash
grep -E '^SELINUX=' /etc/selinux/config
```

### Common mistakes
- Leaving the server in permissive mode after testing.
- Using `mv` to put files into a web directory and keeping the wrong label.
- Setting `SELINUX=disabled`, which later needs a slow filesystem relabel to undo.
- Reading only the user part of a context and missing that the type is what the rule uses.

### Key terms
- **Enforcing / Permissive / Disabled**: the three SELinux modes.
- **Type**: the part of a context the targeted policy uses for most rules.
- **Targeted policy**: the default RHEL policy that confines selected services.
- **Relabel**: setting every file's context from the policy's rules, often after a mode change.

## Lesson 3: Booleans and ports

Some behaviours are optional and can be switched on without writing policy. Network ports also carry labels.

### Key ideas
- A **boolean** is an on/off switch in the policy for a behaviour an administrator may reasonably want, such as letting the web server make outbound network connections or send mail.
- Booleans are safer than permissive mode or custom policy because they allow one specific thing. Look for a boolean first.
- Change a boolean with `setsebool`. Without `-P` the change is lost at reboot, so use `-P` to make it persistent.
- Ports are labelled too. A service may bind only to ports that carry a type it is allowed to use. Apache's `httpd_t` may use ports labelled `http_port_t` (80, 443 and a few others), but not an arbitrary port such as 8888.
- To let a service use a different port, add that port to the right type with `semanage port`. That is the correct fix, not turning SELinux off.
- Documentation for each confined service, such as `man httpd_selinux`, lists its booleans, file types and port types. If it is missing, install the `policycoreutils-python-utils` and `selinux-policy-doc` packages and run `mandb`.

### In practice
- List booleans and find the relevant ones:

```bash
getsebool -a | grep httpd
sudo semanage boolean -l | grep httpd_can_network
```

- Allow a web application to connect to a database or other network service, persistently:

```bash
sudo setsebool -P httpd_can_network_connect on
getsebool httpd_can_network_connect
```

- See which ports a type can use, and add one:

```bash
sudo semanage port -l | grep http_port_t
sudo semanage port -a -t http_port_t -p tcp 8888
```

### Common mistakes
- Forgetting `-P` and wondering why the fix vanished after a reboot.
- Turning on a broad boolean without understanding what it allows.
- Opening the port in the firewall and forgetting the SELinux port label, or the other way round. Both are needed.
- Using `-a` when the port already has a different label: use `-m` to modify an existing assignment.

### Key terms
- **Boolean**: a policy switch that turns a specific behaviour on or off.
- **`setsebool -P`**: sets a boolean and keeps it after reboot.
- **Port type**: the label a port carries, such as `http_port_t`.
- **`semanage`**: the tool for persistent changes to SELinux policy settings such as ports and file contexts.

## Lesson 4: Fixing denials with restorecon and semanage

Wrong file labels are the most common cause of denials. Fix them with the policy's own rules, so the fix survives a relabel.

### Key ideas
- The policy holds a rule for how each path should be labelled. **`restorecon`** resets a file's label to what the rule says.
- Use `restorecon` when files have simply the wrong label, as after `mv`, a restore from backup, or an unpacked archive.
- When your data lives in a non-standard place (such as `/srv/app/web` or `/data/www`), the policy has no rule for it. Add one with **`semanage fcontext`**, then apply it with `restorecon`. This keeps the label correct after a full relabel.
- `chcon` changes a label immediately but does not persist: a later relabel or `restorecon` undoes it. Use it for quick tests only.
- The usual order is: confirm the cause, add the rule with `semanage fcontext`, apply it with `restorecon -Rv`, then retest.
- To copy a label rule from a standard location, use an equivalence: `semanage fcontext -a -e /var/www /srv/web` treats `/srv/web` like `/var/www`.

### In practice
- Fix files moved into the web root:

```bash
ls -Z /var/www/html/report.html
sudo restorecon -v /var/www/html/report.html
```

- Serve a site from a non-standard directory, with a persistent rule:

```bash
sudo semanage fcontext -a -t httpd_sys_content_t "/srv/web(/.*)?"
sudo restorecon -Rv /srv/web
ls -Zd /srv/web
```

- Allow a service to write to a directory by using the writable type for it:

```bash
sudo semanage fcontext -a -t httpd_sys_rw_content_t "/srv/web/uploads(/.*)?"
sudo restorecon -Rv /srv/web/uploads
```

### Common mistakes
- Using only `chcon`, then losing the fix at the next relabel.
- Running `semanage fcontext` and forgetting `restorecon`, which actually applies the label.
- Writing a pattern that misses the directory itself or its files. `"/srv/web(/.*)?"` covers both.
- Labelling a whole tree writable when only one subdirectory needs it.

### Key terms
- **`restorecon`**: resets file labels to the policy's rules.
- **`semanage fcontext`**: adds a persistent file labelling rule.
- **`chcon`**: changes a label directly, without saving a rule.
- **File context rule**: a path pattern paired with the type files at that path should have.

## Lesson 5: Reading AVC denials

When SELinux blocks something, it records an **AVC** (access vector cache) denial. Reading it tells you which label or boolean to change.

### Key ideas
- Denials are written to the audit log, `/var/log/audit/audit.log`, by `auditd`, as lines of type `AVC`. Without `auditd` they go to the kernel log instead.
- `ausearch` finds them and `journalctl` can too. The `setroubleshoot` packages (if installed) turn a denial into a plain-language suggestion through `sealert`.
- A denial names the **source** context (the process, `scontext`), the **target** context (the file or port, `tcontext`), the object class (`file`, `tcp_socket`, and so on) and the permission refused (such as `read`, `write` or `name_bind`).
- Read it as a sentence: "`httpd_t` was denied `read` on a `file` labelled `user_home_t`." The answer is probably to give the file the right type.
- Match the cause to the fix: wrong file label, use `restorecon` or `semanage fcontext`; behaviour switch, use a boolean; wrong port, use `semanage port`.
- **`audit2allow`** can generate a custom policy module from denials. Treat it as a last resort: it allows whatever was denied, including things you may not want allowed, and it should be reviewed line by line before use.
- Dontaudit rules hide some denials by default. If a denial seems missing, `semodule -DB` disables those rules temporarily; run `semodule -B` afterwards to put them back.

### In practice
- Look at recent denials:

```bash
sudo ausearch -m AVC,USER_AVC -ts recent
sudo ausearch -m AVC -ts today | audit2why
```

- A typical denial, shortened, and how to read it:

```text
type=AVC msg=audit(1765897200.123:412): avc:  denied  { read } for  pid=1423
comm="httpd" name="index.html" scontext=system_u:system_r:httpd_t:s0
tcontext=unconfined_u:object_r:user_home_t:s0 tclass=file permissive=0
```

Here `httpd` was refused `read` on a file labelled `user_home_t`. The fix is a label (`restorecon` or `semanage fcontext`), not a custom module.

- Only when no label or boolean fits, build and review a module:

```bash
sudo ausearch -m AVC -ts recent | audit2allow -M myapp
cat myapp.te
sudo semodule -i myapp.pp
```

### Common mistakes
- Running `audit2allow` and installing the result without reading it.
- Looking only at the application log, which often just says "permission denied".
- Testing in permissive mode and assuming the same service will work once enforcing is back on, because permissive mode logs but does not block.
- Clearing or rotating the audit log before reading the denial that explains the fault.

### Key terms
- **AVC denial**: a record that SELinux refused an access.
- **`scontext` / `tcontext`**: the source (process) and target (object) contexts in a denial.
- **`ausearch`**: the tool that searches the audit log.
- **`audit2allow`**: a tool that creates policy from denials; use it with care.

## Lesson 6: Writing a custom policy module with audit2allow and container and NFS contexts

Most denials are fixed with a label, a boolean or a port. This lesson covers what is left: the rare case that needs a small custom policy module, and two places where labels behave differently from ordinary local files, containers and NFS.

### Key ideas
- Work down the list before writing policy: fix the label (`restorecon`, `semanage fcontext`), then look for a boolean, then a port label. A custom module is for software the shipped policy does not know about, or an unusual but legitimate behaviour.
- `audit2allow` reads denials and writes the rules that would allow them. `-w` (`audit2why`) explains why each was denied and often names a boolean that fixes it. `-M name` writes `name.te` (the source) and `name.pp` (the compiled package).
- A module is only as safe as the denials fed into it. Select denials for one process and one test (`-c httpd`, `-ts recent`), read the `.te` file line by line and remove anything you do not understand. Never feed it the whole log.
- Modules are managed with `semodule`: `-i` installs, `-l` lists, `-r` removes. Keep the `.te` file in version control, with a note of why it exists.
- **Containers** run as the type `container_t`. Files they use must be labelled `container_file_t`. A bind mount from the host is usually labelled something else, so the container is denied until the label is changed.
- Podman and Docker can relabel a volume for you: `:z` gives it a label shared by several containers, `:Z` gives it a label private to one container. Never use either on a system directory such as `/home` or `/etc`, because it relabels everything below it.
- Turning SELinux off for a container (`--security-opt label=disable`) works, but removes the protection that limits a compromised container. Treat it as a temporary test, not a fix.
- **NFS** files do not carry a local label. By default an NFS client labels everything on a mount `nfs_t`, so a service confined to `httpd_sys_content_t` cannot read it. The fixes are a boolean (such as `httpd_use_nfs`) or a mount option that sets one label for the whole mount.

### In practice
- Build a module from one service's denials, review it, then install it:

```bash
sudo ausearch -m AVC -c myapp -ts recent | audit2allow -w
sudo ausearch -m AVC -c myapp -ts recent | audit2allow -M myapp
cat myapp.te
sudo semodule -i myapp.pp
sudo semodule -l | grep myapp
```

- Remove it again if it turns out to be wrong:

```bash
sudo semodule -r myapp
```

- Label a host directory for containers and mount it with a relabel flag:

```bash
sudo semanage fcontext -a -t container_file_t "/srv/appdata(/.*)?"
sudo restorecon -Rv /srv/appdata
podman run -d --name app -v /srv/appdata:/data:Z docker.io/library/nginx:stable
```

- Look at the container's label and the booleans that apply to containers:

```bash
ps -eZ | grep container_t
getsebool -a | grep container
```

- Let a web server read content from NFS, either with a boolean or by labelling the mount:

```bash
getsebool -a | grep nfs
sudo setsebool -P httpd_use_nfs on
sudo mount -t nfs -o context="system_u:object_r:httpd_sys_content_t:s0" \
  nfs1.example.com:/export/web /var/www/html
```

A `context=` mount option applies to the whole mount and cannot be changed with `restorecon`. Put the same option in `/etc/fstab` so it survives a reboot. Newer kernels and servers can carry real labels over NFS 4.2 (labelled NFS); check your distribution's documentation before relying on it.

### Common mistakes
- Installing a module generated from a whole day of audit log. It allows everything that was denied, including genuine attacks.
- Writing a module for a problem that a mislabelled file or a boolean would have fixed.
- Adding `:Z` to a broad host directory and relabelling files other services need.
- Disabling SELinux labelling for a container "to make it work" and leaving it that way.
- Running `restorecon` on an NFS mount and expecting the label to change.
- Losing the `.te` file, so nobody knows what a module allows when it is time to upgrade.

### Key terms
- **Policy module**: a compiled package of extra SELinux rules, installed with `semodule`.
- **`container_t` / `container_file_t`**: the type container processes run as, and the type of files they may use.
- **`:z` and `:Z`**: volume options that relabel a mount for shared or private container use.
- **`nfs_t`**: the default label on files from an NFS mount.
- **`context=` mount option**: sets one SELinux label for everything on a mount.

# Module 40: SELinux

SELinux is the mandatory access control system on RHEL, Fedora, Rocky Linux and AlmaLinux. It is the most common reason a service "works with SELinux off but not on". This module teaches you to leave it enforcing, read what it blocked, and fix the cause with the right label, boolean or port setting instead of turning it off. One example runs through it: a web server on a RHEL machine that returns "403 Forbidden" for a site whose files look perfectly readable.

## Lesson 1: What mandatory access control is

A developer copies a website into `/var/www/html`, sets the permissions to `644`, starts Apache, and gets "403 Forbidden". The permissions are correct, the owner is correct and the web server is running. On RHEL the cause is very often SELinux, a second layer of access control that works independently of file permissions. By the end of this lesson you should be able to explain what SELinux adds, why it exists, and how to check whether it is the reason for a refusal.

### Two layers of access control

Ordinary Linux permissions are called **discretionary access control (DAC)**. "Discretionary" means the owner of a file decides who may read, write or run it, using the owner, group and other permission bits. DAC is simple, but it has a weakness: every program runs with the power of the user who started it. A web server running as the user `apache` can read anything `apache` is allowed to read, and a program running as `root` can do almost anything. If an attacker takes over the program, the attacker inherits all of that power.

**Mandatory access control (MAC)** adds a second layer whose rules are set by the system's security policy rather than by file owners. Neither the owner nor `root` can override it by changing a file mode. SELinux (Security-Enhanced Linux) is the MAC system built into the Linux kernel and used by the Red Hat family. It asks a different question from DAC. Instead of "does this user have the permission bits?", it asks "is a process of this kind allowed to do this action to an object of that kind?".

### How SELinux decides: labels

To answer that question, SELinux gives every process, file, directory and network port a **security context**, also called a **label**. You can think of it as a name tag. The policy is a large set of rules written in terms of these tags, for example "a process tagged as a web server may read files tagged as web content". When a process asks the kernel to do something, the kernel checks the process's tag against the target's tag in the policy and allows it only if a rule says yes. Anything that no rule allows is denied.

This is why a file with open permissions can still be refused. Both checks must pass, and they run one after the other: DAC first, then SELinux. If either one says no, the request fails. A file in `/home/dev/site` may be world-readable and still unreadable to the web server because its tag says "user home data", which the web server's rules do not cover. For the application, the visible symptom is the same "permission denied" as an ordinary permission problem, which is exactly why SELinux surprises people.

### What it protects against

The purpose is **containment**. Suppose the web application has a flaw and an attacker can make the web server run commands. Under DAC alone, the attacker can read everything the `apache` user can read. With SELinux enforcing, the web server process still has only the web server's tag, so the policy stops it from reading users' home directories, changing system files or starting unrelated programs. The flaw is still a problem, but its damage is limited to what the policy allows that one program.

### Targeted policy and other systems

The default policy on RHEL is called **targeted**. It confines network-facing services and many background programs, such as the web server, the SSH daemon and database servers, while ordinary logged-in users mostly run unconfined. That is a deliberate balance: strong protection where attackers arrive, without making daily administration unmanageable. Ubuntu and Debian use a different system, AppArmor, by default, which the next module covers. The ideas are similar, but the commands and files differ.

It helps to know what "unconfined" means here. A user who logs in over SSH and runs commands is by default in an unconfined domain, where the policy allows almost everything, so on a desktop or an administrator's session you may never notice SELinux. A service started by systemd, such as Apache, is a different matter: its executable file carries a label that tells the kernel to run it inside a confined domain, `httpd_t`, and from that point it is bound by the rules. This is also why a command that works when you run it by hand can fail when the same program runs as a service.

### Is SELinux the cause?

Back to the 403. Before changing anything, find out whether SELinux is in play. `getenforce` prints the current mode in one word, and `sestatus` gives more detail. If the mode is `Enforcing`, SELinux may be refusing the request. A quick, safe test is to switch to permissive mode for a moment (the next lesson explains how). If the page then loads, SELinux was the cause, and you go on to find which label is wrong. You do not leave it that way: the point of the test is to identify the cause, and the fix is to correct the label, which later lessons teach.

### In practice

- Check whether SELinux is on:

```bash
getenforce
sestatus
```

`getenforce` prints `Enforcing`, `Permissive` or `Disabled`. `sestatus` also shows the policy name (`targeted`) and the mode from the config file.

- See that a file has both kinds of control, and why a "403" can appear even with open permissions:

```bash
ls -lZ /var/www/html/index.html
```

The `-l` part shows the usual permissions and owner; `-Z` adds the SELinux context. The two are independent.

### Common mistakes

- Assuming `root` or `chmod 777` always wins. SELinux does not look at file mode alone.
- Blaming the application when the cause is a label.
- Turning SELinux off at the first problem, which removes a real protection.
- Expecting SELinux to replace normal permissions. It adds to them.

### Key ideas

- DAC lets owners set permissions; MAC adds system-wide rules that even `root` cannot change by editing a file mode.
- SELinux labels processes, files and ports, and the policy says which labels may do what to which.
- A request must pass DAC and SELinux; either can refuse it.
- The aim is containment of a compromised service. The targeted policy confines network-facing services.
- Check `getenforce` first when a service is refused despite correct permissions.

### Key terms

- **DAC**: discretionary access control, the owner-based permissions of standard Linux.
- **MAC**: mandatory access control, rules enforced by the system policy.
- **Context (label)**: the SELinux attributes attached to a process, file or port.
- **Policy**: the set of rules that says which labels may interact.

## Lesson 2: Modes, policy and contexts

Lesson 1 said SELinux works by labels and a mode. This lesson takes each apart. You will learn what the three modes do, how to read the four-part label that every file and process carries, and the habit that causes most trouble: moving files and expecting their labels to change.

### The three modes

SELinux runs in one of three modes. In **Enforcing** mode the policy is applied: forbidden actions are blocked and logged. In **Permissive** mode the policy is still checked and violations are still logged, but nothing is blocked. In **Disabled** mode SELinux is switched off and nothing is labelled or logged.

Permissive mode is a diagnostic tool. If a service works in permissive mode and fails in enforcing mode, SELinux is the cause, and the log lists exactly what it would have blocked. That makes it useful for testing, but it is not a fix, because in that mode SELinux protects nothing. Disabled is worse than permissive: files created while it is off get no labels, so turning it back on requires a full relabel of the filesystem and a reboot, which on a large server is slow. For that reason, use permissive rather than disabled when you need SELinux out of the way.

A practical consequence is how to test. When you suspect SELinux, run `sudo setenforce 0`, repeat the failing action once, then run `sudo setenforce 1` straight away. If the action works in permissive mode, you have your answer and the audit log now holds a record of everything SELinux would have refused. If it still fails, SELinux is not the cause and you can stop looking at it. Either result saves time, and the whole test takes a minute.

### Reading a context

A context has four parts separated by colons: `user:role:type:level`. For the file `/var/www/html/index.html` it might be `system_u:object_r:httpd_sys_content_t:s0`. In the targeted policy the **type**, the third part, which ends in `_t`, is the one that matters day to day. The user, role and level exist, but the rules you will meet are written in terms of types.

Rules link the type of a process to the types of the things it touches. A web server process runs as type `httpd_t`. Files it may serve are typed `httpd_sys_content_t`. The policy has a rule allowing `httpd_t` to read `httpd_sys_content_t`, but no rule allowing it to read `user_home_t`, which is the type of files in a user's home directory. So when a file under `/home` is served by Apache, the request is refused even if the file's mode is `777`.

### Where labels come from, and the `mv` trap

A new file normally inherits the label of the directory it is created in. Create a file in `/var/www/html` and it becomes `httpd_sys_content_t` automatically. Copy a file into that directory with `cp` and the copy is a new file, so it also gets the directory's label.

Moving a file is different. `mv` on the same filesystem only renames the entry, so the file keeps the label it had before. A developer who prepares `index.html` in their home directory and then runs `mv` to put it in `/var/www/html` ends up with a file in the web root still labelled `user_home_t`. The permissions look right, and the web server returns 403. Unpacking an archive can also keep labels from elsewhere, and so can restoring from a backup. That is the cause of our example 403: the file was moved, and its label did not follow it. The next lesson on fixing labels (lesson 4) shows how to correct it.

### Changing the mode

The current mode can be changed instantly with `setenforce`: `setenforce 0` switches to permissive and `setenforce 1` back to enforcing. This lasts until the next reboot. The mode used at boot comes from the file `/etc/selinux/config`, which contains a line like `SELINUX=enforcing`. Edit that line to change the persistent mode. Moving from Disabled to Enforcing needs a reboot and relabel, as explained above; changing between Enforcing and Permissive does not. Treat the config file as the record of what the system should do: if someone runs `setenforce 0` during an incident and forgets it, the server comes back enforcing after the next reboot, which is the safe outcome. If the file says permissive, however, the server will stay unprotected after every reboot until someone notices.

### In practice

- Show process and file contexts:

```bash
ps -eZ | grep httpd
ls -Z /var/www/html
id -Z
```

`ps -eZ` adds the context to each process, so you can see `httpd_t`. `ls -Z` shows file contexts, and `id -Z` shows your own.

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

### Key ideas

- Enforcing blocks and logs; Permissive only logs; Disabled switches SELinux off.
- Permissive is for diagnosis, never a fix; prefer it to Disabled for testing.
- A context is `user:role:type:level`; in the targeted policy the type decides most things.
- New files inherit the directory's label; `mv` keeps the old label, `cp` makes a new file with the new label.
- `setenforce` is temporary; `/etc/selinux/config` sets the mode at boot.

### Key terms

- **Enforcing / Permissive / Disabled**: the three SELinux modes.
- **Type**: the part of a context the targeted policy uses for most rules.
- **Targeted policy**: the default RHEL policy that confines selected services.
- **Relabel**: setting every file's context from the policy's rules, often after a mode change.

## Lesson 3: Booleans and ports

Some denials are not caused by wrong labels at all. The policy forbids a behaviour that is normal for some systems and wrong for others, and ports carry labels of their own. SELinux offers a safe, built-in way to adjust both, without writing any policy. This lesson shows booleans, which switch whole behaviours on or off, and port labels, which control which network ports a service may use.

### What a boolean is

Think of a web server. On one site it only serves static files. On another, a web application must connect to a database on a different machine. The policy cannot know which situation it is in. If it allowed outbound connections by default, a compromised static site could attack other systems; if it forbade them, the second site could never work. SELinux solves this with **booleans**: named switches in the policy, each controlling one specific behaviour, that an administrator may reasonably want to change.

A boolean is safer than the alternatives. Permissive mode removes all protection, and a custom policy module may allow far more than you intend. A boolean allows one named thing and nothing else. When a denial concerns a behaviour rather than a label, look for a boolean first.

### Finding and changing booleans

`getsebool -a` lists every boolean and its state, so `getsebool -a | grep httpd` narrows it to those for the web server. Names are descriptive, such as `httpd_can_network_connect` (the web server may open outbound network connections), `httpd_can_sendmail` and `httpd_enable_homedirs`. `semanage boolean -l` adds a short description of each.

To change one, use `setsebool`:

```bash
sudo setsebool -P httpd_can_network_connect on
```

The `-P` option writes the change into the stored policy so it survives a reboot. Without `-P`, the setting applies now and is lost at the next boot, which causes the classic "it worked yesterday" call after a restart. Use the short form without `-P` when you only want to test a boolean, and add it when the test succeeds.

### Port labels

Ports carry types too. A confined service may bind to, that is listen on, only ports whose type its policy allows. The web server process `httpd_t` may use ports labelled `http_port_t`, which are 80, 443 and a handful of others. If you configure Apache to listen on port 8888 and start it, it fails with a permission error even though the port is free and you are `root`. SELinux refused the bind, because 8888 is not labelled `http_port_t`.

The correct fix is to add the port to the right type with `semanage port`, which edits stored policy settings:

```bash
sudo semanage port -a -t http_port_t -p tcp 8888
```

Here `-a` adds the rule, `-t` names the type and `-p` the protocol. If a port already has a different label and you want to change it, use `-m` (modify) instead of `-a`. List what a type currently covers with `semanage port -l | grep http_port_t`. This is the same rule as with labels in general: make the policy describe what you really run, instead of turning protection off.

It is worth understanding why the port is checked at all. A compromised web server that could bind to any port could open a hidden listener, such as a remote shell, on a port nobody monitors. Limiting `httpd_t` to web ports means that attempt is refused and logged. So the label is not bureaucracy; it is a small piece of the containment from lesson 1, and you give up that piece only for the one port you actually need.

### Firewall and SELinux are separate

A new port needs two things, and they are independent. SELinux must let the service bind to it, and the firewall must let traffic reach it. A common mistake is to open the port in `firewalld` and forget SELinux, or the reverse. When a service on a non-standard port will not start, check SELinux; when it starts but clients cannot reach it, check the firewall. The same reasoning helps with the example of a database client: if `httpd_can_network_connect` is off, the web server can start fine and serve static pages, yet every page that needs the database fails, because the denied action is the outbound connection.

### Finding what a service needs

Every confined service has its own booleans, file types and port types. The manual page `man httpd_selinux` lists them for Apache, and similar pages exist for other services. If they are missing, install the `policycoreutils-python-utils` and `selinux-policy-doc` packages and run `mandb` to refresh the manual index. Each of these pages is organised the same way: it first lists the file types the service may use, then its booleans and its port types, with a sentence on what each does. When you meet a service you have not confined before, read that page before changing anything, because the policy authors have already thought about the common cases, and the answer is often a single boolean that is listed there.

One more point about booleans: they can be inspected before you change them. `semanage boolean -l` shows the current value, the default value and the description side by side, so you can tell whether someone has already changed one on this machine. A boolean that differs from its default is a clue when you inherit a server and want to know how it was customised.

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

The second command should print `httpd_can_network_connect --> on`.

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

### Key ideas

- A boolean is a named policy switch for one optional behaviour; it is safer than permissive mode or custom policy.
- `setsebool -P` makes the change persistent; without `-P` it is lost at reboot.
- Ports have types, and a service may bind only to ports of the types its policy allows.
- `semanage port -a -t <type> -p tcp <port>` adds a port; `-m` modifies an existing one.
- A new port needs both an SELinux port label and a firewall rule.

### Key terms

- **Boolean**: a policy switch that turns a specific behaviour on or off.
- **`setsebool -P`**: sets a boolean and keeps it after reboot.
- **Port type**: the label a port carries, such as `http_port_t`.
- **`semanage`**: the tool for persistent changes to SELinux policy settings such as ports and file contexts.

## Lesson 4: Fixing denials with restorecon and semanage

Wrong file labels are the most common cause of SELinux denials, and our 403 example is one. This lesson shows the right way to fix them: use the policy's own rules for labelling, so that the fix survives a relabel and a restore, and add a rule of your own when your data lives somewhere the policy has never heard of.

### The policy already knows how paths should be labelled

SELinux keeps, in its policy, a list of rules called **file contexts**: a path pattern and the type that files at that path should have. One rule says files under `/var/www` get `httpd_sys_content_t`. When a file's actual label differs from what the rules say, `restorecon` puts it right:

```bash
sudo restorecon -v /var/www/html/report.html
```

`-v` prints each label it changes, which is useful evidence for a ticket. Add `-R` to work through a whole directory tree. `restorecon` is the right first tool for files that simply carry the wrong label, which happens after `mv`, after a restore from backup, and after unpacking an archive. In our example, running it on the moved `index.html` changes `user_home_t` back to `httpd_sys_content_t`, and the 403 goes away.

### When the path is not in the policy

Suppose the site is served from `/srv/web`, a directory the policy has no rule for. Files there get a generic label, and `restorecon` will keep restoring that generic label because that is what the rules say. You need to add a rule. `semanage fcontext` adds a persistent file context:

```bash
sudo semanage fcontext -a -t httpd_sys_content_t "/srv/web(/.*)?"
sudo restorecon -Rv /srv/web
```

Two steps, and both are needed. The first records the rule, so the policy now says what `/srv/web` should be. The second applies it to the files that already exist. Forgetting `restorecon` is the most common error, since `semanage fcontext` changes no file by itself. The pattern `"/srv/web(/.*)?"` is a regular expression that matches the directory itself and everything below it. A pattern such as `/srv/web/.*` would miss the directory's own label.

Because the rule is stored in the policy, it survives a full relabel and is part of the system's configuration. Anyone who later runs `restorecon` will get the same result, instead of undoing your work.

### `chcon` is for testing only

There is a quicker command, `chcon`, which sets a label directly: `chcon -t httpd_sys_content_t /srv/web/index.html`. It works at once, but records no rule. The next `restorecon` or relabel resets the file to what the policy says, and the problem returns weeks later with nobody remembering why. To see what a relabel would change without applying it, run `restorecon -nv` on the path: `-n` means no changes, and `-v` lists what would differ. That is a safe way to audit a directory, and it also tells you whether a rule exists, because a path with the right rule shows no differences. Use `chcon` for a quick test to prove a label is the cause, then make the permanent change with `semanage fcontext` and `restorecon`.

### Other ways to describe a directory

If your directory should be treated exactly like a standard one, an **equivalence** says so without repeating every rule: `semanage fcontext -a -e /var/www /srv/web` makes `/srv/web` labelled as `/var/www` would be. This is handy when a distribution's rules for the standard location are many.

Some directories need write access, such as an upload folder. Read-only content types do not allow the service to write. For these, use the writable type for that service, for example `httpd_sys_rw_content_t`, and give it only to the directory that needs it. Labelling the whole site writable lets a compromised application change its own files and scripts.

One more case deserves mention: files that are labelled correctly but sit in a directory that has the wrong label. Because new files inherit the directory's label, a wrong label on a directory spreads to every file created in it afterwards. When a problem keeps returning for new files only, check the directory with `ls -Zd` and fix it with `restorecon -Rv` on the directory, and the new files will then come out right.

### The workflow

The order of work is always the same. Confirm the label is the cause (the denial or `ls -Z` shows it). Add the rule with `semanage fcontext` if the path is non-standard. Apply it with `restorecon -Rv`. Retest the application. Record the rule in the ticket so a rebuild of the server includes it. This matters more than it seems. A label rule that exists only in your memory disappears when the server is rebuilt, and the same 403 comes back. The stored rules can be listed with `sudo semanage fcontext -l -C`, where `-C` shows only the local customisations you have added, which is exactly the list to copy into a build script or a configuration management role. If you later decide a rule was a mistake, remove it with `semanage fcontext -d` followed by the same pattern, then run `restorecon` again to put the files back.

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

### Key ideas

- The policy stores a labelling rule for each path; `restorecon` applies it to files.
- Use `restorecon` after `mv`, restores and archive extraction.
- For a non-standard path, add a rule with `semanage fcontext -a -t <type>` and then run `restorecon -Rv`.
- `chcon` changes a label without storing a rule; use it for tests only.
- Give write types only to the directories that need them.

### Key terms

- **`restorecon`**: resets file labels to the policy's rules.
- **`semanage fcontext`**: adds a persistent file labelling rule.
- **`chcon`**: changes a label directly, without saving a rule.
- **File context rule**: a path pattern paired with the type files at that path should have.

## Lesson 5: Reading AVC denials

So far you have guessed the cause from the symptom and checked it with `ls -Z`. When the cause is not obvious, SELinux tells you exactly what it refused. Every refusal is recorded, and reading the record turns a mystery into one of three standard fixes. This lesson shows where denials are written, how to read one as a sentence, and how to match it to the right fix.

### Where denials are recorded

When SELinux blocks an action, it writes an **AVC** (access vector cache) message. If the `auditd` service is running, which it is by default on RHEL, these go to the audit log, `/var/log/audit/audit.log`, as lines of type `AVC`. Without `auditd` they go to the kernel log. The application's own log is much less useful here: it usually says only "permission denied" because that is all the program was told.

`ausearch` is the tool for searching the audit log. `sudo ausearch -m AVC -ts recent` shows denials from the last ten minutes, which suits the pattern of "try it, then look". The `-ts` option sets a start time, and values such as `recent`, `today` and `this-week` are accepted, as well as exact times. Narrow the search further with `-c httpd`, which keeps only messages from one command, so a busy server's log does not bury the denial you want. If the `setroubleshoot` packages are installed, `sealert` can turn a denial into plain-language advice, though you should still check its suggestion against what you have learned here.

### Reading a denial as a sentence

A raw denial looks dense, but it is built from a few fields. Take this one, shortened:

```text
type=AVC msg=audit(1765897200.123:412): avc:  denied  { read } for  pid=1423
comm="httpd" name="index.html" scontext=system_u:system_r:httpd_t:s0
tcontext=unconfined_u:object_r:user_home_t:s0 tclass=file permissive=0
```

`scontext` is the **source** context, the process that asked, here `httpd_t`. `tcontext` is the **target** context, the thing it asked for, here a file labelled `user_home_t`. `tclass` is the kind of object (`file`, `dir`, `tcp_socket`), and the words in braces are the permission refused (`read`, `write`, `name_bind`). `permissive=0` says SELinux was enforcing and blocked it.

Read it as a sentence: "`httpd_t` was denied `read` on a `file` labelled `user_home_t`." Once you can say it that way, the fix is usually obvious. A web server reading a file with a home-directory label means the file has the wrong label.

The other fields are still useful. `pid` and `comm` tell you which process and program it was, `name` gives the file name, and the number in `msg=audit(...)` is a timestamp, which lets you match a denial to the moment you tried the action. If the same denial repeats many times, it is one problem seen again, not many problems. When several different denials appear in a row for one test, fix the first one and retest, because an early failure can cause later ones and the list often shrinks.

### Matching the cause to the fix

Most denials fall into one of three groups. If the target has the wrong type, fix the label with `restorecon` or `semanage fcontext`. If the denial is about a behaviour, such as `httpd_t` connecting out to a network port, look for a boolean with `getsebool -a` and change it with `setsebool -P`. If the denial is `name_bind` on a port, the port needs the right type, via `semanage port`. A tool that helps with this is `audit2why`, which reads denials on its input and explains in words why each was denied, often naming the boolean to change: `sudo ausearch -m AVC -ts today | audit2why`.

### A tool to be careful with

`audit2allow` goes one step further: it reads denials and writes a policy module that would allow them. That is occasionally the right answer, but it is also dangerous, because it allows whatever it was shown, including an action you would never have wanted. Review its output line by line and treat it as a last resort, after you have ruled out label, boolean and port. Two risks stand out. It cannot tell a legitimate request from an attacker's, so it will happily write a rule for either. And the rules it writes are often broader than the original need, for example allowing a type to read every file of another type, when only one file needed fixing. Both are reasons to read the result before it goes anywhere near a production server. The next lesson covers how to use it safely.

### When no denial appears

Sometimes the service fails but no denial is logged. The policy contains **dontaudit** rules that hide denials which are common and harmless, so a denial can exist and be silent. To see them, run `sudo semodule -DB` to turn those rules off and rebuild the policy, reproduce the problem, read the log, and then run `sudo semodule -B` to put them back. Leaving them off makes the audit log grow quickly and fills it with noise, so treat the change as a short test. If SELinux is not involved, setting permissive mode and finding the failure unchanged also rules it out.

### In practice

- Look at recent denials:

```bash
sudo ausearch -m AVC,USER_AVC -ts recent
sudo ausearch -m AVC -ts today | audit2why
```

- With the example denial above, the fix is a label (`restorecon` or `semanage fcontext`), not a custom module.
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

### Key ideas

- Denials are recorded as AVC messages in `/var/log/audit/audit.log`, found with `ausearch`.
- Read a denial as: source type, denied permission, object class, target type.
- Match it to a fix: wrong label to `restorecon` or `semanage fcontext`; behaviour to a boolean; port to `semanage port`.
- `audit2why` explains denials; `audit2allow` generates policy and must be reviewed.
- If no denial shows, `semodule -DB` reveals hidden ones; restore with `semodule -B`.

### Key terms

- **AVC denial**: a record that SELinux refused an access.
- **`scontext` / `tcontext`**: the source (process) and target (object) contexts in a denial.
- **`ausearch`**: the tool that searches the audit log.
- **`audit2allow`**: a tool that creates policy from denials; use it with care.

## Lesson 6: Writing a custom policy module with audit2allow and container and NFS contexts

Most denials are fixed with a label, a boolean or a port. This lesson covers what is left: the rare case that needs a small custom policy module, and two places where labels behave differently from ordinary local files, containers and NFS shares. These are where an administrator who knows only labels and booleans gets stuck.

### When a custom module is justified

Work down a list before writing any policy. First, fix the label with `restorecon` or `semanage fcontext`. Second, look for a boolean. Third, check whether a port label is missing. A custom module is for software the shipped policy knows nothing about, such as an in-house daemon, or for an unusual but legitimate behaviour that no boolean covers. If a label would have fixed the problem, a module only hides it by permitting the wrong thing. The test is simple: can you say in one sentence what the new rule allows and why the application needs it? If you cannot, you are not ready to install it.

### Building a module safely

`audit2allow` reads denials and writes the rules that would allow them. Begin with `-w`, which explains each denial and often names a boolean that is the better fix. If a module is truly needed, `-M myapp` writes two files: `myapp.te`, the readable source, and `myapp.pp`, the compiled package.

The safety of the module depends entirely on what you feed it. Select denials for one process during one test run, for example with `-c myapp` and `-ts recent`, never the whole log. Open the `.te` file and read every line. Each `allow` line grants one permission, and anything you do not understand should be removed or investigated. A module generated from a day of audit log can include a real attack, and installing it would permit it from then on. Think of it as writing a permission slip: you would not sign one for everything that happened that day.

Install it with `semodule -i myapp.pp`, list modules with `semodule -l` and remove one with `semodule -r myapp`. Keep the `.te` file in version control with a note on why it exists, so that someone can later see what the module allows and whether a new release of the software makes it unnecessary. A module is also a maintenance cost. When the vendor's package is updated or the distribution's policy improves, the denial may disappear, and your module then allows something nobody needs. Review custom modules whenever you upgrade, and remove those that are no longer needed.

### Containers and labels

Programs in containers are confined too. A container process runs as type `container_t`, and the files it may use must be labelled `container_file_t`. The common failure is a **bind mount**, a host directory made visible inside the container. A directory such as `/srv/appdata` carries whatever label it has on the host, so the container is denied access even though the permissions are fine.

Podman and Docker can fix the label for you with a suffix on the volume. `:z` gives the content a label that several containers may share, and `:Z` gives it a label private to one container. Both change the label of everything in that host directory, so never use them on a system directory such as `/home` or `/etc`: you would relabel files other services depend on. A safer approach for application data is to label the directory once with `semanage fcontext` and `restorecon`, as in lesson 4, using `container_file_t`.

Turning off labelling for a container, with `--security-opt label=disable`, makes the denial go away, but it removes the protection that limits a compromised container. It is acceptable as a short test to prove SELinux is the cause, not as the solution. To see why a container is refused, read the denial the same way as before: the source type is `container_t`, and the target type tells you which label is missing. Rootless containers run by a normal user follow the same rules, so the fix for a bind mount is the same whether you use Podman or Docker.

### NFS and labels

Files on a network share cannot carry a local label in the usual way. By default the client labels everything on an NFS mount `nfs_t`. A web server confined to `httpd_sys_content_t` cannot read `nfs_t` files, so a site served from an NFS share returns errors. There are two fixes. One is a boolean, such as `httpd_use_nfs`, which lets the web server read NFS files. The other is the `context=` mount option, which applies one chosen label to the whole mount. Because that label is set at mount time, `restorecon` cannot change it, and the option should be written in `/etc/fstab` so it applies again after a reboot. Newer kernels and servers can carry real labels over NFS 4.2 ("labelled NFS"), but check your distribution's documentation before depending on it. In every one of these cases the first step is the one you already know: read the denial, name the source and target types, and choose label, boolean, port or, last of all, a module.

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

A `context=` mount option applies to the whole mount and cannot be changed with `restorecon`. Put the same option in `/etc/fstab` so it survives a reboot.

### Common mistakes

- Installing a module generated from a whole day of audit log. It allows everything that was denied, including genuine attacks.
- Writing a module for a problem that a mislabelled file or a boolean would have fixed.
- Adding `:Z` to a broad host directory and relabelling files other services need.
- Disabling SELinux labelling for a container "to make it work" and leaving it that way.
- Running `restorecon` on an NFS mount and expecting the label to change.
- Losing the `.te` file, so nobody knows what a module allows when it is time to upgrade.

### Key ideas

- Try label, boolean and port before writing a custom module.
- `audit2allow -w` explains denials; `-M name` creates `name.te` and `name.pp`; review the `.te` file and feed it only one service's denials.
- Install with `semodule -i`, list with `-l`, remove with `-r`, and keep the source under version control.
- Containers run as `container_t` and need `container_file_t` files; `:z` and `:Z` relabel a volume.
- NFS files are `nfs_t` by default; use a boolean or the `context=` mount option.

### Key terms

- **Policy module**: a compiled package of extra SELinux rules, installed with `semodule`.
- **`container_t` / `container_file_t`**: the type container processes run as, and the type of files they may use.
- **`:z` and `:Z`**: volume options that relabel a mount for shared or private container use.
- **`nfs_t`**: the default label on files from an NFS mount.
- **`context=` mount option**: sets one SELinux label for everything on a mount.

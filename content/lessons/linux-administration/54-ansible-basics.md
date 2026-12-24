# Module 54: Ansible Basics

Logging in to one server and typing commands works for one server. It does not work for thirty, and it leaves no record of what was done. Ansible is a configuration management tool that describes the state you want in a text file and applies it over SSH, with nothing to install on the managed servers beyond Python and an SSH login. This module covers the core ideas, an inventory, ad-hoc commands and a first playbook.

## Lesson 1: Configuration management concepts

Imagine you run ten web servers. Last spring you set each of them up by hand: installed the time service, edited the SSH configuration, added a banner. Since then, three people have fixed problems on individual servers, each in a slightly different way. Now an auditor asks whether all ten servers use the same time source, and you cannot answer without logging in to each of them. This is the problem configuration management solves. By the end of this lesson you will be able to explain what configuration management is, how Ansible works at a high level, and why describing a server in a file beats typing commands.

### The problem with hand-built servers

When you configure servers by typing commands, the knowledge of what was done lives in your memory and in shell history. Two servers set up a month apart will rarely be identical, because you forget a step or a colleague does it differently. Over time, the servers drift apart. This slow divergence is called **configuration drift**, and it is the reason that "it works on web03 but not on web05" happens. Drift makes problems hard to reproduce, makes security audits painful, and makes replacing a failed server a guessing game.

**Configuration management** is the answer: you describe how servers should be set up in files, and a tool makes the servers match the files. The files are plain text, so you can keep them in version control, as you learned in the previous module. Every change then has an author, a date and a message, and you can see what was different last Tuesday. The files also become documentation that cannot go out of date, because the servers are built from them.

### Declarative configuration

The most important idea is that Ansible is **declarative**. Instead of listing steps ("run `apt install chrony`, then run `systemctl start chrony`"), you state the result you want ("the package `chrony` is installed and the service is running"). The tool then looks at each server, compares it with that description and does only what is needed. If chrony is already installed, nothing happens. If it is missing, Ansible installs it. Describing the end state rather than the steps is what lets you run the same description against ten servers in different conditions, and again next week, with a safe result each time. Lesson 5 returns to this property, called idempotency.

### How Ansible works

Ansible has two kinds of machine. The **control node** is where you install Ansible and run it: your workstation or a management server. The **managed nodes** are the servers it configures. Ansible is **agentless**, which means nothing permanent has to be installed on the managed nodes. The control node connects to each managed node over SSH (WinRM for Windows machines), copies over a small program called a **module**, runs it there, collects the result and removes it. A managed Linux node therefore needs only two things: an SSH login and Python, which Ansible's modules are written in. Almost every Linux distribution already has both.

Ansible is also **push-based**: it acts when you run it. You decide when a change is applied. Some other tools, such as Puppet and Chef, typically run a resident agent on each server that periodically pulls its instructions from a central server and applies them. Neither style is better in every case. Push is simple to start with, and nothing runs on your servers between your runs. It also means that drift is only corrected when someone runs Ansible, so teams run it regularly or from a scheduler.

Only the control node needs Ansible installed. On Debian and Ubuntu, `sudo apt install ansible` installs it. On RHEL-family systems the distribution repositories offer the `ansible-core` package, and you can also install Ansible with `pip` inside a virtual environment, as described in the Python module. Check the result with `ansible --version`, which prints the version and the Python it uses.

### YAML, the language of the files

Ansible's files are written in **YAML**, a plain-text format where indentation shows structure. It has three building blocks you need now. A **mapping** is a set of names and values written `name: value`. A **list** is a series of items, each starting with a dash. And an item can contain more mappings or lists, shown by indenting it further. The following describes one server:

```yaml
server:
  name: web01
  packages:
    - chrony
    - curl
```

Read it as: there is a thing called `server`, which has a `name` of `web01` and a list of `packages` with two entries. Indentation must be made of spaces, not tabs, and the convention is two spaces per level. Wrong indentation is the most common beginner error. It produces either a YAML error or, worse, a file that means something different from what you intended.

### What this module builds

The remaining lessons add the pieces step by step. First an **inventory**, the list of servers; then **ad-hoc commands**, for one-off jobs; then **playbooks**, the files that describe the desired state; and finally the habits that make it safe: checking before changing, and running a playbook twice to confirm that the second run changes nothing. Each lesson builds on the one before, and the same small lab, a few web servers and a database server, carries through all of them, so that by the end you have a working project folder with an inventory, a configuration file and a playbook you could run on real servers.

### In practice

Set up a working folder for the lab and put it under version control from the start, so that every file you write is tracked:

```bash
mkdir ~/ansible-lab && cd ~/ansible-lab
git init
ansible --version
```

If `ansible --version` prints a version, the control node is ready. If the command is not found, install the package as described above. The practice for the rest of the module is to keep the lab files, the inventory, the configuration file and the playbooks, in this folder and commit each change with a clear message.

### Common mistakes

- Using tabs in YAML. Indentation must be spaces, and two spaces per level is the convention.
- Editing a server by hand after it is managed by Ansible, so the next run overwrites the change or the two disagree.
- Installing Ansible on every server. Only the control node needs it.
- Thinking Ansible has no requirements on managed nodes. Linux targets need SSH access and Python.

### Key ideas

- Configuration management describes servers in files, kept in version control, and a tool makes the servers match them.
- Hand-built servers drift apart. Description files prevent drift and document the setup.
- Ansible is declarative: you state the desired result and it works out what must change.
- Ansible is agentless and push-based. The control node connects over SSH and runs modules on the managed nodes, which need Python.
- Ansible files are YAML: mappings, lists and indentation with spaces.

### Key terms

- **Control node**: the machine where Ansible runs.
- **Managed node**: a server Ansible configures.
- **Declarative**: describing the desired result, not the steps.
- **Agentless**: needing no software resident on the managed nodes.
- **Configuration drift**: the slow divergence of servers that were changed by hand.
- **YAML**: the indented text format Ansible uses.

## Lesson 2: Inventory and SSH

Ansible needs two things before it can do anything: a list of the servers it may manage, and a way to log in to them. The list is called the inventory. The login is ordinary SSH. If either is wrong, nothing later in this module will work, so it is worth getting both right and testing them. In this lesson you will write an inventory with groups, set up key-based SSH access, tell Ansible where to find the inventory, and check that the connection works.

### The inventory

An **inventory** is a file that names the hosts Ansible can manage and arranges them in **groups**, such as web servers and database servers. Groups matter because you usually want to say "do this on the web servers", not list each one every time. The simplest format is INI-style text, with a group name in square brackets and the hosts under it. Ansible also supports a YAML format with the same meaning. Here is the lab inventory, using addresses from the range reserved for documentation:

```ini
[web]
web01 ansible_host=192.0.2.11
web02 ansible_host=192.0.2.12

[db]
db01 ansible_host=192.0.2.21

[all:vars]
ansible_user=ansible
```

Each line under a group is a host. The first word, `web01`, is the name Ansible uses in its output. The part after it, `ansible_host=192.0.2.11`, is a **variable**: a named value attached to that host. `ansible_host` tells Ansible which address to connect to, so the name can be friendly while the address is exact. If the name is already resolvable through DNS, you can leave `ansible_host` out. The `[all:vars]` section sets a variable for every host. Here `ansible_user` is the login name used for SSH. Two groups exist without you writing them: `all`, which contains every host, and `ungrouped`, for hosts you did not put in any group. A host can belong to several groups.

You can see how Ansible understood the file with `ansible-inventory --graph`, which prints the groups and their hosts as a tree, or `ansible-inventory --list` for full detail including variables.

### Key-based SSH

Ansible connects with SSH, and it has to do so without anyone typing a password for every server and every task. The standard solution is **SSH keys**. A key pair has a private half, which stays on the control node, and a public half, which you place on each server. When you connect, the server uses the public half to check that you hold the private one, and no password crosses the network. Create a pair, copy the public key to a managed node and test it:

```bash
ssh-keygen -t ed25519
ssh-copy-id ansible@192.0.2.11
ssh ansible@192.0.2.11 hostname
```

The first command creates an Ed25519 key pair in `~/.ssh`, and asks for an optional passphrase that protects the private key. The second logs in once with the password and appends your public key to `~/.ssh/authorized_keys` on the server. The third runs `hostname` on the server. If it prints the name without asking for a password, key-based login works. Do not put passwords in the inventory file: it is under version control, and anyone who can read the repository can read them.

The first time you connect to a host, SSH asks you to confirm its **host key**, which is how your computer recognises that server in future. Check the fingerprint with the server's owner instead of accepting blindly. It is tempting to switch off the check with `host_key_checking = False` to silence the prompt, but that removes the protection against someone impersonating one of your servers.

### Privileges: the user and sudo

Most configuration tasks, such as installing a package, need root rights. The usual setup is a dedicated, unprivileged login such as `ansible`, which is allowed to use `sudo` without a password prompt on the managed nodes. A playbook asks for elevated rights with `become: true`, and an ad-hoc command with `--become`. Without that, tasks that change the system fail with "permission denied". Granting passwordless `sudo` is a deliberate security decision, so restrict the account to key-based login and keep its private key well protected.

### The configuration file

Rather than add `-i inventory.ini` to every command, put the setting in a file called `ansible.cfg` in your project folder:

```ini
[defaults]
inventory = inventory.ini
```

Ansible looks for the configuration file in a fixed order: the `ANSIBLE_CONFIG` environment variable, then `ansible.cfg` in the current directory, then `~/.ansible.cfg`, then `/etc/ansible/ansible.cfg`. It ignores a file in the current directory if that directory is writable by everyone, as a safety measure. Keeping `ansible.cfg` with the inventory in the project folder, under version control, means that anyone who clones the project and runs Ansible from it gets the same settings.

### Testing the connection

The check that everything is wired up correctly is the `ping` module:

```bash
ansible-inventory --graph
ansible all -m ping
```

Despite its name, this does not send ICMP packets. It logs in over SSH, runs a tiny Python module on the target, and returns `pong` if all worked. A host that answers `SUCCESS` with `"ping": "pong"` has working SSH and a usable Python. A host that shows `UNREACHABLE` has a connection problem, such as the wrong address, a firewall, or a key that was not accepted. A host that shows `FAILED` with a message about Python is reachable but has no usable Python interpreter.

### In practice

You are given three new servers and asked to bring them under Ansible. Create `inventory.ini` with the three hosts in groups, and `ansible.cfg` pointing at it. For each server run `ssh-copy-id`, then confirm with `ansible all -m ping`. Two return `pong`, but `db01` says `UNREACHABLE` with "Connection timed out". Rather than guess, check from the control node with `ssh ansible@192.0.2.21`: it hangs too, so the problem is the network path or a firewall, not Ansible. You ask the network team to open port 22 and run the ping again. Commit `inventory.ini` and `ansible.cfg` once all three answer.

### Common mistakes

- Setting `host_key_checking = False` to silence a warning, which removes protection against a fake server.
- Putting a password in the inventory file and committing it. Use SSH keys, and Ansible Vault (the next module) for secrets.
- Typing a group name wrongly and running a command on `all` by accident.
- Forgetting that `ansible_user` needs `sudo` rights on the managed node when a task changes the system.

### Key ideas

- The inventory lists hosts in groups. `all` and `ungrouped` exist automatically.
- Host variables such as `ansible_host` and `ansible_user` control how Ansible connects.
- Use SSH keys, not passwords: `ssh-keygen -t ed25519`, then `ssh-copy-id`.
- Tasks that change the system need `become` and a user with `sudo` rights.
- `ansible.cfg` in the project folder sets the default inventory.
- `ansible all -m ping` tests SSH and Python on every host. It is not an ICMP ping.

### Key terms

- **Inventory**: the list of managed hosts and groups.
- **Group**: a named set of hosts, such as `web`.
- **`ansible_host`**: the variable giving the address to connect to.
- **SSH key**: a key pair that lets you log in without a password.
- **`ansible.cfg`**: the settings file for a project.

## Lesson 3: Ad-hoc commands

Sometimes you need a quick answer or a one-off action across many servers: how long have they been up, is a package installed, did the new file arrive? Writing a playbook for that is heavy. An **ad-hoc command** runs a single module on a set of hosts straight from the command line. It is the Ansible equivalent of typing one command, but over SSH on every host at once, with a tidy result for each. In this lesson you will learn the form of an ad-hoc command, what modules are, why they are better than shell commands, and how to run a change safely.

### The form of a command

An ad-hoc command has three parts: which hosts, which module and what arguments:

```bash
ansible <pattern> -m <module> -a "<arguments>"
```

The **pattern** chooses the hosts. It can be a host name such as `web01`, a group such as `web`, or `all`. You can narrow it further with `--limit web01`, which restricts the run to hosts that match both. The `-m` option names the **module**, and `-a` gives its arguments. For example, to run `uptime` on the web servers:

```bash
ansible web -m command -a "uptime"
```

Ansible connects to each host in `web`, in parallel, runs the command, and prints each host's name with its result. The `-f` option sets how many hosts run at the same time, and the default is five.

### What a module is

A **module** is a small program Ansible copies to a managed node, runs, and removes. Each module does one job and knows how to check the current state before it acts. Commonly used ones include `ping`, `command`, `shell`, `package` (installs software with whatever package manager the host uses), `apt`, `dnf`, `service`, `copy`, `file` and `user`. Their documentation is available offline with `ansible-doc <module>`, for example `ansible-doc ansible.builtin.copy`, which lists every argument with its meaning and examples. Get used to reading it, because it is the most reliable reference for the version you have installed.

### Why modules beat commands

The `command` and `shell` modules simply run text on the target, as you would at a prompt. They work, but Ansible has no idea what the command does, so it cannot tell whether anything changed, and the command runs every time. Compare two ways to install chrony:

```bash
ansible web -b -m package -a "name=chrony state=present"
ansible web -b -m shell -a "apt install -y chrony"
```

The first states a desired result, `state=present`, and the module checks whether the package is already installed. If it is, it reports `ok` and does nothing, and if not, it installs it and reports `changed`. The second always runs, works only on systems with `apt`, and reports `changed` regardless of what happened. Use a purpose-built module whenever one exists and keep `command` and `shell` for cases where none does. A further advantage is portability: the `package` module works out whether to use `apt` or `dnf` from the host itself, so the same task works on a mixed fleet.

There is a second difference between those two. The `command` module does not use a shell, so features such as pipes, redirection with `>` and variables such as `$HOME` do not work in it. The `shell` module does run through a shell and supports them, at the cost of more risk, since special characters in the input are interpreted. Use `command` first, and `shell` only when you need shell features.

### Elevating privileges and looking before acting

Tasks that change the system need root rights, and `--become` (or `-b`) makes Ansible use `sudo` on the managed node. Forgetting it is the classic cause of "permission denied" errors in a task that is otherwise right.

Before changing anything, collect information. The `setup` module gathers **facts**: details about each host such as its distribution, memory and network interfaces. You can narrow it with a filter:

```bash
ansible web01 -m setup -a "filter=ansible_distribution*"
```

Facts are what let one playbook handle different distributions, as the next lesson shows.

### Making changes carefully

Because an ad-hoc command can hit every server at once, a mistake spreads fast. Develop the habit of testing on one host first with `--limit web01`, reading the result, and only then widening the pattern. The `--check` option runs the module in prediction mode, where it reports what it would change without changing it, and `-v` adds more detail to the output. Not every module supports check mode, which lesson 5 explains. When a command touches many servers, also read the first few results before the rest scroll past: if the first host shows an error, stop with `Ctrl+C` and fix the cause instead of letting the same failure repeat on every host.

### In practice

You must make sure the time service runs on all web servers. First look: `ansible web -m command -a "systemctl is-active chrony"` shows `active` on two hosts and an error on the third. You cannot assume the service name is the same on every system. The chrony service is called `chrony` on Debian and Ubuntu and `chronyd` on RHEL-family systems, so the third host, a Red Hat family machine, needs a different name. You install and enable the service where it is missing:

```bash
ansible web -b -m package -a "name=chrony state=present"
ansible web -b -m service -a "name=chrony state=started enabled=true"
```

and for the other host use `name=chronyd`. To distribute a message of the day with an owner and permissions:

```bash
ansible web -b -m copy -a "src=motd dest=/etc/motd owner=root group=root mode=0644"
```

The result lists each host as `SUCCESS` with `changed: true` or `false`. When you need to repeat this for every new server, that is the sign it should become a playbook, the subject of the next lesson.

### Common mistakes

- Forgetting `-b`, and getting "permission denied" errors on tasks that change the system.
- Using `shell` for everything and losing the benefit of modules that report whether anything changed.
- Running a change against `all` when you meant one group. Test on one host with `--limit web01` first.
- Assuming a service is named the same everywhere. The chrony service is `chrony` on Debian and Ubuntu and `chronyd` on RHEL-family systems.

### Key ideas

- An ad-hoc command is `ansible <pattern> -m <module> -a "<arguments>"`, and runs one module on the hosts that match.
- A module does one job and checks state before acting. `ansible-doc` shows its arguments.
- Prefer modules such as `package`, `service` and `copy` to `command` or `shell`.
- `command` has no shell features. `shell` does, with more risk.
- `--become` runs with `sudo`. `--limit`, `--check` and `-v` help you work carefully.
- The `setup` module gathers facts before you change anything.

### Key terms

- **Ad-hoc command**: a single module run from the command line.
- **Module**: the program Ansible runs on a managed node to do one job.
- **Facts**: information Ansible collects about a host, shown with the `setup` module.
- **`--become`**: run the task with elevated privileges.

## Lesson 4: Writing a playbook

The ad-hoc commands of the last lesson are fine for one-off questions, but they are not recorded and each one stands alone. When you need the same ten steps on every new web server, you want them written down once, in order, and reviewed like code. That is a **playbook**: a YAML file that lists which hosts to configure and which tasks to run on them. It is the repeatable, reviewable form of what you did by hand. In this lesson you will learn how a playbook is structured, how tasks use modules and variables, how to adapt to different systems, and how to read the output.

### Plays and tasks

A playbook is a list of **plays**. Each play says which hosts it targets and what to do to them. What to do is a list of **tasks**, and each task calls one module with its arguments and has a readable `name`. The names appear in the output while the playbook runs, so write them as short statements of the result, such as "Install the time sync package". Tasks run in order from top to bottom, on every host in the play. If a task fails on a host, Ansible stops running the rest of the tasks on that host but continues with the others, unless you tell it otherwise.

A play can also set `become: true`, which runs its tasks with `sudo`, so you do not need to repeat it on every task.

### Variables and facts

Values that change, or that appear more than once, belong in **variables**. A play can define them under `vars`, and a task uses one by writing its name in double braces, `{{ variable_name }}`. In YAML, a value that starts with a brace must be quoted, so write `name: "{{ ntp_package }}"`. This lets you change a package name in one place.

The **facts** gathered at the start of each play, the same information the `setup` module shows, are also variables. The fact `ansible_facts['os_family']` is `Debian` on Debian and Ubuntu and `RedHat` on the RHEL family. A task can use `when:` with a condition to run only where it applies, which is how one playbook serves both kinds of system. In our example, the service is called `chrony` on one family and `chronyd` on the other, so there is one task for each, and each is guarded by a `when:`. On a host where the condition is false, the task is **skipped**.

### Handlers

Some changes need a follow-up. When a service's configuration file changes, the service must restart for the change to take effect, but you do not want to restart it on every run when nothing changed. A **handler** is a task that runs only when another task **notifies** it, and a task notifies only when it reports `changed`. Handlers run once, at the end of the play, however many tasks notified them. So a task that edits `/etc/chrony/chrony.conf` with `notify: Restart chrony` restarts chrony once after the change and never when the file was already correct.

### A first playbook

Here is a playbook that installs the time service, starts it on the right service name for each family, and sets a message of the day:

```yaml
---
- name: Baseline configuration
  hosts: all
  become: true
  vars:
    ntp_package: chrony
  tasks:
    - name: Install the time sync package
      ansible.builtin.package:
        name: "{{ ntp_package }}"
        state: present

    - name: Start and enable chrony on Debian and Ubuntu
      ansible.builtin.service:
        name: chrony
        state: started
        enabled: true
      when: ansible_facts['os_family'] == "Debian"

    - name: Start and enable chronyd on RHEL-family systems
      ansible.builtin.service:
        name: chronyd
        state: started
        enabled: true
      when: ansible_facts['os_family'] == "RedHat"

    - name: Set the message of the day
      ansible.builtin.copy:
        content: "Authorised use only. Managed by Ansible.\n"
        dest: /etc/motd
        owner: root
        group: root
        mode: "0644"
```

The module names carry the prefix `ansible.builtin.`. That is their full name, and writing it avoids confusion if another collection provides a module with the same short name. The `---` line marks the start of a YAML document. The mode is in quotes, because YAML may otherwise read `0644` as a number in a different base rather than as the text of a file mode.

### Running it and reading the result

Check the syntax first, then run it:

```bash
ansible-playbook --syntax-check site.yml
ansible-playbook site.yml
```

`--syntax-check` only verifies that the file is valid, and does not connect to any server. It will not catch a wrong package name or a missing file, which only show up when the task runs, so treat it as a first filter. When a task fails, the message names the host and the task and usually includes the module's own error text, which tells you whether the problem is in the playbook, in the arguments, or on the server. Adding `-v` to the command prints more detail, and each extra `v` adds more. The run prints a header for each play and task, then one line per host. The words tell you the result: `ok` means the task found nothing to change, `changed` means Ansible changed something, `skipped` means a `when:` condition was false, and `failed` or `unreachable` need your attention. The **recap** at the end counts each outcome per host. To apply the playbook to only part of the inventory, add `--limit`, for example `ansible-playbook site.yml --limit web`.

### In practice

Your team wants every server to have time synchronisation and the standard banner. You write `site.yml` as above, run `--syntax-check`, then run it with `--limit web01` as a trial. The recap shows `changed=3` for `web01`. You open the file on the server to confirm the banner, then run the playbook for everyone. Because the file is in git, you commit it with a message such as "Baseline: chrony and motd on all servers" before the production run, so the change is recorded and reviewable. If a colleague later asks why the banner changed, the commit and the playbook answer the question, which a series of ad-hoc commands would not have.

### Common mistakes

- Wrong indentation, which gives a YAML error or silently changes the meaning. Use an editor that shows whitespace.
- Writing `mode: 0644` unquoted. YAML can read it as an octal number; quote it (`"0644"`) to be safe.
- Using `command` or `shell` where a module exists, so the task reports `changed` on every run.
- Giving tasks no `name`, which makes the output hard to read.
- Putting a password directly in a playbook.

### Key ideas

- A playbook is a list of plays. A play names its hosts and lists tasks, and each task calls one module.
- Tasks run in order. `become: true` runs a play with `sudo`.
- Variables are written `{{ name }}` and must be quoted at the start of a value. Facts such as `ansible_facts['os_family']` let a playbook adapt to the host through `when:`.
- A handler runs once, at the end of a play, only if a task notified it by reporting a change.
- `ansible-playbook --syntax-check` validates the file. The recap counts ok, changed, skipped, failed and unreachable.

### Key terms

- **Playbook**: a YAML file of plays.
- **Play**: a set of tasks applied to a set of hosts.
- **Task**: one module call with arguments.
- **Handler**: a task that runs only when notified of a change.
- **Recap**: the summary of ok, changed, failed and unreachable counts.

## Lesson 5: Idempotency and check mode

The last lesson wrote a playbook that sets up time synchronisation. You will run it again next month, after someone adds a server, and you must be sure that running it on servers that are already correct breaks nothing. A well-written playbook can be run repeatedly, and the second run changes nothing. That property is what makes Ansible safe to use on live systems, and it is the main difference between a configuration tool and a pile of scripts. In this lesson you will learn what idempotency means, how to spot a task that lacks it, how to preview changes before making them, and how to roll a change out in stages.

### Idempotency

An operation is **idempotent** when doing it twice leaves the system in the same state as doing it once. Setting a thermostat to 21 degrees is idempotent: do it again and nothing changes. Adding one degree is not. Ansible modules are written to be idempotent, because they describe a state. `state: present` means "make sure this package is installed", not "install it again". A `copy` task writes the file only if its content or permissions differ. A `service` task starts the service only if it is not running.

The proof is in the recap. After a first run that makes changes, run the playbook again. On a good playbook, every task reports `ok`, and the recap shows `changed=0` for every host:

```text
PLAY RECAP *********************************************************
web01 : ok=4 changed=0 unreachable=0 failed=0 skipped=1 rescued=0 ignored=0
web02 : ok=4 changed=0 unreachable=0 failed=0 skipped=1 rescued=0 ignored=0
db01  : ok=4 changed=0 unreachable=0 failed=0 skipped=1 rescued=0 ignored=0
```

Here `ok=4` counts the fact-gathering step plus three tasks, and `skipped=1` is the service task for the other OS family. The `rescued` and `ignored` counts, which stay at 0 here, matter only when a playbook handles errors on purpose. Make a habit of running the playbook twice when you write it. If the second run still reports changes, a task is not idempotent. The usual cause is a `command` or `shell` task, because Ansible cannot know whether such a command did anything, so it reports `changed` every time. Real changes then hide among the noise, and an administrator learns to ignore the word.

### Making a command safe to repeat

Sometimes no module fits and you must use `command`. You can make it idempotent yourself. The `creates:` argument skips the task if a given file already exists, and `removes:` skips it if the file does not exist. The `changed_when:` setting tells Ansible when to count the task as a change, based on its output or return code:

```yaml
- name: Initialise the application once
  ansible.builtin.command: touch /var/lib/app/.initialised
  args:
    creates: /var/lib/app/.initialised
```

A marker file like this is a common and simple pattern for one-time steps such as initialising a database or registering a server. The first run creates the marker file and reports `changed`. On later runs the file exists, so Ansible skips the task and reports `ok`. A command that only reads information, such as one that prints a version, can be given `changed_when: false` so that it never counts as a change.

### Check mode and diff mode

Idempotency also lets you ask Ansible what it would do. **Check mode**, switched on with `--check` and also called a dry run, runs the playbook without changing anything. Each module predicts the result and reports `changed` if it would act. **Diff mode**, with `--diff`, shows the lines that would change in files, in the familiar before-and-after style. Use them together before a production change:

```bash
ansible-playbook site.yml --check --diff
```

Treat the result as a prediction and not a guarantee. A module that does not support check mode reports nothing and does nothing, so its effect cannot be shown. Tasks that depend on an earlier change may also mispredict: if one task installs a package and the next one configures a service the package provides, check mode did not install anything, so the second task may fail or report nothing. A clean check run is a useful sign, not proof, and you must still read the result of the real run.

### Rolling out in stages

Even with a good preview, change production gradually. Use `--limit` to start with one host, then one group, then everyone:

```bash
ansible-playbook site.yml --limit web01
ansible-playbook site.yml --limit web
ansible-playbook site.yml
```

If something goes wrong on `web01`, only one server is affected, and you can fix the playbook before it spreads. When a run fails partway through, some hosts are partly changed. Because the tasks are idempotent, the cure is simple: fix the cause and run the playbook again. It does the remaining work and leaves the finished work alone. Remember that a run limited to one group leaves the others unchanged, so the servers differ until you run it for everyone.

### In practice

For a change request, the routine is the same every time: preview, apply to one host, apply to the group, confirm.

```bash
ansible-playbook site.yml --check --diff
ansible-playbook site.yml --limit web01
ansible-playbook site.yml
ansible-playbook site.yml
```

The last run is the confirmation: it should report `changed=0` everywhere. If it shows a change, find out why, because either something is not idempotent or the server was modified by hand since the last run. Finally, commit the playbook with a message that says why, for example `git commit -m "Baseline: chrony and motd on all servers (CHG-3049)"`, so that the change record and the code point to each other. If the change must be undone, you do not edit servers one by one: you change the playbook to describe the previous state, review it like any other change, and run it through the same stages.

### Common mistakes

- Treating a clean `--check` run as proof. Always read the result of the real run too.
- Skipping check mode on a production group because "it worked in the lab".
- Ignoring a task that says `changed` on every run, which hides real changes among the noise.
- Running with `--limit` for a test and forgetting the rest of the servers still differ.
- Editing the servers by hand "just this once", which reintroduces drift.

### Key ideas

- An idempotent operation gives the same result when repeated. Modules that describe a state are idempotent.
- A second run of a good playbook reports `changed=0`. A task that always reports `changed` is not idempotent, usually because it uses `command` or `shell`.
- Make a command repeatable with `creates:`, `removes:` or `changed_when:`.
- `--check` predicts changes and `--diff` shows file differences. Both are predictions, not proof.
- Roll out in stages with `--limit`, and rerun after a failure.

### Key terms

- **Idempotent**: safe to repeat; the second run changes nothing.
- **Check mode**: a dry run that predicts changes.
- **Diff mode**: shows what would change inside files.
- **`changed_when`**: a task setting that defines when it counts as a change.

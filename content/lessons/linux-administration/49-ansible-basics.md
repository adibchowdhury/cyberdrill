# Module 49: Ansible Basics

Logging in to one server and typing commands works for one server. It does not work for thirty, and it leaves no record of what was done. Ansible is a configuration management tool that describes the state you want in a text file and applies it over SSH, with nothing to install on the managed servers beyond Python and an SSH login. This module covers the core ideas, an inventory, ad-hoc commands and a first playbook.

## Lesson 1: Configuration management concepts

Configuration management means describing how servers should be set up in files, and using a tool to make the servers match. Those files live in version control, as in the previous module.

### Key ideas
- **Declarative** configuration states the result you want ("the package chrony is installed") instead of the steps to reach it. The tool works out what, if anything, must change.
- Ansible is **agentless**. The **control node**, where you run Ansible, connects to **managed nodes** over SSH (WinRM for Windows) and runs small programs called modules there. Managed Linux nodes need Python.
- Ansible is **push-based**: you run it when you want a change applied. Tools such as Puppet and Chef typically run an agent that pulls changes.
- The same description applied to many servers keeps them consistent and removes **configuration drift**, the slow divergence of servers that were changed by hand.
- Ansible is installed on the control node only. On Debian and Ubuntu use `sudo apt install ansible`; on RHEL-family systems it is available as `ansible-core` from the distribution repositories, or with `pip` inside a virtual environment.
- Ansible files are written in **YAML**, a plain-text format where indentation shows structure.

### In practice
- Check the installation:

```bash
ansible --version
```

- A small piece of YAML: a mapping, and a list inside it.

```yaml
server:
  name: web01
  packages:
    - chrony
    - curl
```

- Create a working folder and put it under version control:

```bash
mkdir ~/ansible-lab && cd ~/ansible-lab
git init
```

### Common mistakes
- Using tabs in YAML. Indentation must be spaces, and two spaces per level is the convention.
- Editing a server by hand after it is managed by Ansible, so the next run overwrites the change or the two disagree.
- Installing Ansible on every server. Only the control node needs it.
- Thinking Ansible has no requirements on managed nodes. Linux targets need SSH access and Python.

### Key terms
- **Control node**: the machine where Ansible runs.
- **Managed node**: a server Ansible configures.
- **Declarative**: describing the desired result, not the steps.
- **Agentless**: needing no software resident on the managed nodes.
- **YAML**: the indented text format Ansible uses.

## Lesson 2: Inventory and SSH

The inventory is the list of servers Ansible may manage, grouped by role. Ansible reaches them over SSH, so working key-based access comes first.

### Key ideas
- An inventory is a file in INI or YAML format. Hosts go under group names such as `[web]` and `[db]`. Every host is also in the built-in groups `all`, and ungrouped hosts in `ungrouped`.
- A host can carry **variables**, such as `ansible_host` (the address to connect to) and `ansible_user` (the login name).
- Use **SSH keys**, not passwords. Create a key with `ssh-keygen -t ed25519`, copy the public key to each server with `ssh-copy-id`, and check you can log in without a prompt.
- Ansible needs a user that can run commands with `sudo`. Playbooks request this with `become: true`.
- `ansible-inventory --list` shows how Ansible reads the inventory, and `ansible all -m ping -i inventory.ini` checks the connection and Python on each host. The `ping` module is not an ICMP ping.
- Set the inventory location once in an `ansible.cfg` file in your project folder, for example `inventory = inventory.ini`.
- The first connection to a host asks you to trust its host key. Verify the fingerprint rather than disabling host key checking.

### In practice
- A simple inventory file, `inventory.ini`, using documentation addresses:

```ini
[web]
web01 ansible_host=192.0.2.11
web02 ansible_host=192.0.2.12

[db]
db01 ansible_host=192.0.2.21

[all:vars]
ansible_user=ansible
```

- Set up key-based login and test it:

```bash
ssh-keygen -t ed25519
ssh-copy-id ansible@192.0.2.11
ssh ansible@192.0.2.11 hostname
```

- Make the inventory the default with `ansible.cfg`:

```ini
[defaults]
inventory = inventory.ini
```

- Check Ansible can reach everything:

```bash
ansible-inventory --graph
ansible all -m ping
```

### Common mistakes
- Setting `host_key_checking = False` to silence a warning, which removes protection against a fake server.
- Putting a password in the inventory file and committing it. Use SSH keys, and Ansible Vault (the next module) for secrets.
- Typing a group name wrongly and running a command on `all` by accident.
- Forgetting that `ansible_user` needs `sudo` rights on the managed node when a task changes the system.

### Key terms
- **Inventory**: the list of managed hosts and groups.
- **Group**: a named set of hosts, such as `web`.
- **`ansible_host`**: the variable giving the address to connect to.
- **`ansible.cfg`**: the settings file for a project.

## Lesson 3: Ad-hoc commands

An ad-hoc command runs one module on a set of hosts straight from the command line. It is the quickest way to answer "what is on all of these servers".

### Key ideas
- The form is `ansible <pattern> -m <module> -a "<arguments>"`. The pattern is a host, a group or `all`.
- A **module** is a unit of work: `ping`, `command`, `shell`, `apt`, `dnf`, `package`, `service`, `copy`, `file`, `user`.
- Prefer a purpose-built module over `command` or `shell`. `ansible web -m apt -a "name=chrony state=present"` is safe to repeat; `shell: apt install chrony` is not aware of the current state.
- `--become` (or `-b`) runs the task with `sudo`. `--limit` or the pattern narrows the hosts. `-f` sets how many hosts run in parallel.
- Gather read-only information with `-m setup` (facts such as distribution and memory) before you change anything.
- `-m command` does not use a shell, so pipes, `>` and `$VARIABLES` do not work in it. Use `-m shell` only when you must.
- Use `--check` to preview and `-v` for more output.

### In practice
- Test connectivity and run a simple command:

```bash
ansible all -m ping
ansible web -m command -a "uptime"
```

- Read facts about a host:

```bash
ansible web01 -m setup -a "filter=ansible_distribution*"
```

- Install a package and start a service on the web group:

```bash
ansible web -b -m package -a "name=chrony state=present"
ansible web -b -m service -a "name=chrony state=started enabled=true"
```

- Copy a file and set its owner and mode:

```bash
ansible web -b -m copy -a "src=motd dest=/etc/motd owner=root group=root mode=0644"
```

### Common mistakes
- Forgetting `-b`, and getting "permission denied" errors on tasks that change the system.
- Using `shell` for everything and losing the benefit of modules that report whether anything changed.
- Running a change against `all` when you meant one group. Test on one host with `--limit web01` first.
- Assuming a service is named the same everywhere. The chrony service is `chrony` on Debian and Ubuntu and `chronyd` on RHEL-family systems.

### Key terms
- **Ad-hoc command**: a single module run from the command line.
- **Module**: the program Ansible runs on a managed node to do one job.
- **Facts**: information Ansible collects about a host, shown with the `setup` module.
- **`--become`**: run the task with elevated privileges.

## Lesson 4: Writing a playbook

A playbook is a YAML file listing what to do, to which hosts, in order. It is the repeatable, reviewable form of the ad-hoc commands above.

### Key ideas
- A playbook is a list of **plays**. Each play names the `hosts` it targets and a list of `tasks`. Each task calls one module with arguments and has a readable `name`.
- Plays can set `become: true` to run with `sudo`, and `vars` to hold values that tasks use as `{{ variable_name }}`.
- A **handler** is a task that runs only when notified, usually to restart a service after its configuration file changed. Handlers run once, at the end of the play.
- Tasks run top to bottom on each host. A failed task stops that host unless you say otherwise.
- Run a playbook with `ansible-playbook site.yml`. Check the syntax first with `ansible-playbook --syntax-check site.yml`.
- Read the output: `ok` means nothing needed changing, `changed` means Ansible changed something, `failed` and `unreachable` need attention. The **recap** at the end counts each.
- Keep the playbook in git, with one commit per change.

### In practice
- A playbook that installs and enables chrony and sets a message of the day, `site.yml`:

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

- Check and run it:

```bash
ansible-playbook --syntax-check site.yml
ansible-playbook site.yml
```

- Limit a run to one group or host:

```bash
ansible-playbook site.yml --limit web
```

### Common mistakes
- Wrong indentation, which gives a YAML error or silently changes the meaning. Use an editor that shows whitespace.
- Writing `mode: 0644` unquoted. YAML can read it as an octal number; quote it (`"0644"`) to be safe.
- Using `command` or `shell` where a module exists, so the task reports `changed` on every run.
- Giving tasks no `name`, which makes the output hard to read.
- Putting a password directly in a playbook.

### Key terms
- **Playbook**: a YAML file of plays.
- **Play**: a set of tasks applied to a set of hosts.
- **Task**: one module call with arguments.
- **Handler**: a task that runs only when notified of a change.
- **Recap**: the summary of ok, changed, failed and unreachable counts.

## Lesson 5: Idempotency and check mode

A well-written playbook can be run repeatedly. Running it twice changes nothing the second time. That property is what makes Ansible safe to use on live systems.

### Key ideas
- An operation is **idempotent** when repeating it gives the same result as running it once. `state: present` means "make sure this is installed", not "install it again".
- On the second run of a good playbook, every task reports `ok` and `changed=0`. If a task reports `changed` every time, it is not idempotent. The usual cause is `command` or `shell`.
- **Check mode** (`--check`, also called dry run) predicts what would change without changing anything. **Diff mode** (`--diff`) shows the text changes to files. Use them together before a production run.
- Check mode is a prediction. A module that does not support it is skipped, and a task that depends on an earlier change may not predict correctly.
- For `command` and `shell` tasks, use `creates:` or `removes:` to skip them when the result already exists, or `changed_when:` to say when they have really changed something.
- Run on a small group first, then widen: `--limit web01`, then `--limit web`, then everyone.
- A failure in the middle leaves hosts partly changed. Because the tasks are idempotent, you fix the cause and run it again.

### In practice
- Preview the change, then apply it, then confirm nothing remains:

```bash
ansible-playbook site.yml --check --diff
ansible-playbook site.yml
ansible-playbook site.yml
```

- The second run's recap should show no changes, for example:

```text
PLAY RECAP *********************************************************
web01 : ok=4 changed=0 unreachable=0 failed=0 skipped=1
web02 : ok=4 changed=0 unreachable=0 failed=0 skipped=1
db01  : ok=4 changed=0 unreachable=0 failed=0 skipped=1
```

- Make a command task safe to repeat:

```yaml
- name: Initialise the application once
  ansible.builtin.command: touch /var/lib/app/.initialised
  args:
    creates: /var/lib/app/.initialised
```

- Commit the work with a message that says why:

```bash
git add inventory.ini ansible.cfg site.yml
git commit -m "Baseline: chrony and motd on all servers (CHG-3049)"
```

### Common mistakes
- Treating a clean `--check` run as proof. Always read the result of the real run too.
- Skipping check mode on a production group because "it worked in the lab".
- Ignoring a task that says `changed` on every run, which hides real changes among the noise.
- Running with `--limit` for a test and forgetting the rest of the servers still differ.
- Editing the servers by hand "just this once", which reintroduces drift.

### Key terms
- **Idempotent**: safe to repeat; the second run changes nothing.
- **Check mode**: a dry run that predicts changes.
- **Diff mode**: shows what would change inside files.
- **`changed_when`**: a task setting that defines when it counts as a change.

# Module 55: Ansible Roles, Variables and Vault

A playbook that works for one job quickly turns into a long file with values copied into it and passwords sitting in plain text. This module covers the tools Ansible gives you to keep configuration reusable and safe: variables and facts, templates, handlers, roles and Ansible Vault. Together they let one web server setup be applied to many servers with different settings.

## Lesson 1: Variables and facts

A variable holds a value you can use in many places and change in one. Facts are variables Ansible collects about each managed server for you.

### Key ideas
- Variables are used with double curly braces: `{{ http_port }}`. When a value starts with a variable, quote the whole string, for example `"{{ web_root }}/index.html"`, or YAML will misread it.
- Variables can be set in many places: a play's `vars:` section, `group_vars/<group>.yml` and `host_vars/<host>.yml` next to your inventory, a role's `defaults/`, and the command line with `-e` (extra vars).
- When the same variable is set in more than one place, the higher-precedence one wins. Role defaults are the lowest, and extra vars from `-e` are the highest. Put sensible defaults low so they are easy to override.
- At the start of each play, Ansible runs the `setup` module and gathers **facts**: the operating system, IP addresses, memory, disks and more. Use them as `ansible_facts['os_family']` or the older short form `ansible_os_family`.
- Facts let one playbook adapt to different systems. A task can use `when: ansible_facts['os_family'] == "RedHat"` to run only on RHEL-family hosts.

### In practice
- Look at the facts for a host:

```bash
ansible web01 -m ansible.builtin.setup -a 'filter=ansible_distribution*'
```

- Set a variable for the whole `web` group in `group_vars/web.yml`:

```yaml
http_port: 8080
site_title: "Company intranet"
```

- Override it for one run:

```bash
ansible-playbook site.yml -e "http_port=9090"
```

- Print a variable while debugging:

```yaml
- name: Show the port
  ansible.builtin.debug:
    msg: "Listening on {{ http_port }}"
```

### Common mistakes
- Starting a YAML value with `{{` without quotes, which causes a syntax error.
- Setting the same variable in several places and forgetting which one wins.
- Hard-coding values such as ports or paths in tasks instead of using variables.
- Assuming a fact exists on every host. Facts differ between operating systems.

### Key terms
- **Variable**: a named value used in playbooks and templates.
- **Fact**: a variable Ansible discovers about a managed node.
- **group_vars / host_vars**: files that hold variables for a group or a single host.
- **Extra vars**: variables passed with `-e`, which override all others.

## Lesson 2: Templates with Jinja2

A template is a text file with placeholders. Ansible fills the placeholders with variable values and copies the finished file to each server, so every server gets its own correct version.

### Key ideas
- Ansible uses the **Jinja2** template language. `{{ variable }}` inserts a value, and `{% if %}` and `{% for %}` add conditions and loops.
- Template files conventionally end in `.j2`. The `ansible.builtin.template` module renders one on the control node and writes the result on the managed node.
- Filters change a value. `{{ site_title | default("Intranet") }}` supplies a fallback when the variable is not set.
- Adding `{{ ansible_managed }}` as a comment at the top of the file tells the next administrator that the file is generated and that manual edits will be overwritten. The text shown is set by the `ansible_managed` setting.
- The template module is idempotent. If the rendered file matches what is already there, the task reports `ok` and changes nothing.

### In practice
- A small template, `templates/index.html.j2`:

```jinja
<!-- {{ ansible_managed }} -->
<h1>{{ site_title }}</h1>
<p>Served by {{ inventory_hostname }} on {{ ansible_facts['distribution'] }}.</p>
```

- The task that deploys it, with explicit ownership and mode:

```yaml
- name: Deploy the home page
  ansible.builtin.template:
    src: index.html.j2
    dest: /var/www/html/index.html
    owner: root
    group: root
    mode: "0644"
```

- Preview the difference without changing anything:

```bash
ansible-playbook site.yml --check --diff
```

### Common mistakes
- Editing the generated file on the server instead of the template. The next run overwrites it.
- Using `copy` for a file that needs per-host values. Use `template`.
- Writing `mode: 0644` without quotes. Quote it as a string, such as `"0644"`, so YAML does not read it as a number.
- Forgetting that the template runs on the control node, so it can only use variables and facts Ansible already has.

### Key terms
- **Jinja2**: the template language Ansible uses.
- **Template**: a file with placeholders, usually named `.j2`.
- **Filter**: a Jinja2 function applied with `|`, such as `default`.
- **ansible_managed**: a string used in templates to mark a file as generated.

## Lesson 3: Handlers

Some changes only matter if something else happens afterwards, such as restarting a service after its configuration changed. Handlers are tasks that run only when notified.

### Key ideas
- A task uses `notify:` to name a handler. The handler runs only if that task reported **changed**.
- Handlers live in a `handlers:` section and are matched by name.
- A handler runs at most once per play, after all the tasks finish, even if several tasks notified it. This avoids restarting a service three times.
- If a task fails, the play stops before the handlers run, unless you set `force_handlers: true` in the play.
- `meta: flush_handlers` runs the pending handlers immediately, for the rare case where a later task needs the restarted service.
- Prefer `reloaded` over `restarted` when a service supports it, because a reload does not drop connections.

### In practice
- A configuration task that notifies a handler:

```yaml
tasks:
  - name: Deploy nginx configuration
    ansible.builtin.template:
      src: nginx.conf.j2
      dest: /etc/nginx/nginx.conf
      validate: nginx -t -c %s
    notify: Reload nginx

handlers:
  - name: Reload nginx
    ansible.builtin.service:
      name: nginx
      state: reloaded
```

- Run it twice. The first run changes the file and reloads nginx. The second run changes nothing, so the handler is skipped.

### Common mistakes
- A typo in the `notify` name, so the handler never runs. The text must match the handler's name exactly.
- Putting a restart in a normal task, which restarts the service on every run and breaks idempotency.
- Expecting a handler to run in the middle of the play. By default it waits until the end.
- Restarting a service when a reload would do.

### Key terms
- **Handler**: a task that runs only when another task notifies it.
- **notify**: the keyword a task uses to trigger a handler.
- **flush_handlers**: forces pending handlers to run now.

## Lesson 4: Roles

A role is a standard folder layout that packages tasks, handlers, templates and defaults for one job, such as "web server". A play then applies the whole role with one line.

### Key ideas
- Ansible loads a role's files from known folders. In `roles/webserver/`:
  - `tasks/main.yml`: the tasks to run.
  - `handlers/main.yml`: the handlers.
  - `templates/` and `files/`: templates and static files.
  - `defaults/main.yml`: default variable values, lowest precedence, meant to be overridden.
  - `vars/main.yml`: variables that should not normally be overridden.
  - `meta/main.yml`: information about the role and its dependencies.
- `ansible-galaxy role init <name>` creates this layout. Inside a role, the `src:` of a template is found in the role's own `templates/` folder.
- Put the settings that change from server to server in `defaults/main.yml` and document them. Callers then override them from `group_vars` or the play.
- A role used in several playbooks removes copied code and gives every team the same tested setup.
- Use a play's `roles:` list, or `ansible.builtin.include_role` and `import_role` inside tasks.

### In practice
- Create the role and look at the result:

```bash
ansible-galaxy role init roles/webserver
ls roles/webserver
```

- Use it in a playbook, overriding a default:

```yaml
- name: Configure web servers
  hosts: web
  become: true
  roles:
    - role: webserver
      vars:
        http_port: 8080
```

- Run it:

```bash
ansible-playbook -i inventory.ini site.yml
```

### Common mistakes
- Putting every variable in `vars/main.yml`, which is hard to override. Use `defaults/` for anything a user may change.
- Building one huge role that does everything. Keep a role to one job.
- Creating a role folder with the wrong file names. Ansible expects `main.yml` in each folder.
- Not using `become: true` when the role installs packages or edits system files.

### Key terms
- **Role**: a reusable package of tasks, handlers, templates and variables.
- **defaults/main.yml**: the lowest-precedence variables of a role.
- **ansible-galaxy**: the tool that creates roles and installs shared roles and collections.

## Lesson 5: Secrets with Ansible Vault

Configuration often needs passwords, API keys or private keys. Ansible Vault encrypts them so they can be stored in version control with the rest of the code.

### Key ideas
- `ansible-vault` encrypts a whole file or a single value using AES-256. The encrypted text starts with a `$ANSIBLE_VAULT;` header.
- Ansible decrypts vault data in memory at run time. You must supply the vault password with `--ask-vault-pass` or `--vault-password-file`.
- A common layout keeps secrets in an encrypted file, such as `group_vars/web/vault.yml`, and refers to them from a plain file by variable name. Prefix names with `vault_` so a reader can see where a value comes from.
- Encrypt a single value with `ansible-vault encrypt_string` and paste the result into a normal variables file.
- The vault password itself is not stored in the repository. Keep a password file outside the project with permissions `600`, or use your organisation's secrets manager.
- Add `no_log: true` to a task that handles a secret, so the value does not appear in the output.

### In practice
- Create, edit and view an encrypted file:

```bash
ansible-vault create group_vars/web/vault.yml
ansible-vault edit group_vars/web/vault.yml
ansible-vault view group_vars/web/vault.yml
```

- Encrypt one value:

```bash
ansible-vault encrypt_string 'S3cretValue' --name 'vault_db_password'
```

- Run a playbook that uses vaulted values:

```bash
ansible-playbook site.yml --ask-vault-pass
```

- Install shared roles and collections listed in a `requirements.yml`:

```bash
ansible-galaxy install -r requirements.yml
ansible-galaxy collection install community.general
```

### Common mistakes
- Committing a plaintext secrets file before encrypting it. It stays in the Git history, so change the secret.
- Storing the vault password file in the same repository as the vault.
- Forgetting `no_log: true`, so a password is printed in the run output.
- Installing roles from Galaxy without reading them first. A shared role runs with your privileges.

### Key terms
- **Ansible Vault**: the feature that encrypts files and values.
- **encrypt_string**: encrypts one value for use inside a normal YAML file.
- **no_log**: a task setting that hides the task's output.
- **Ansible Galaxy**: the public hub for shared roles and collections.

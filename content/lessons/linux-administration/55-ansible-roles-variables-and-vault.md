# Module 55: Ansible Roles, Variables and Vault

A playbook that works for one job quickly turns into a long file with values copied into it and passwords sitting in plain text. This module covers the tools Ansible gives you to keep configuration reusable and safe: variables and facts, templates, handlers, roles and Ansible Vault. Together they let one web server setup be applied to many servers with different settings. One example runs through every lesson: a small company intranet served by nginx on two servers, `web01` and `web02`, where `web01` is Ubuntu and `web02` is Rocky Linux.

## Lesson 1: Variables and facts

Imagine your first playbook installs nginx, listens on port 80 and puts a page titled "Company intranet" on `web01`. A month later the team asks for a staging copy on port 8080 with the title "Intranet (staging)". If the port and title are typed directly into several tasks, you copy the playbook and edit each place, and the two copies drift apart. Variables solve this. A **variable** is a named value that you write once and use wherever it is needed, so a change happens in one place. By the end of this lesson you will know how to define a variable, where Ansible lets you put it, which one wins when two disagree, and how to use the information Ansible discovers about each server on its own.

### Defining and using a variable

A variable is a name with a value. In a playbook you can put it in a `vars:` section of the play:

```yaml
- name: Configure the intranet
  hosts: web
  vars:
    http_port: 80
    site_title: "Company intranet"
  tasks:
    - name: Show the port
      ansible.builtin.debug:
        msg: "Listening on {{ http_port }}"
```

You use a variable by putting its name inside double curly braces, `{{ http_port }}`. Ansible replaces the braces with the value before it runs the task. The `debug` module simply prints a message, which makes it the easiest way to check what a variable holds while you are learning.

There is one YAML trap here that catches nearly everyone. If a value *starts* with `{{`, YAML cannot tell whether you wrote a variable or the beginning of a dictionary, and Ansible stops with "Syntax Error while loading YAML". The fix is to quote the whole value: `dest: "{{ web_root }}/index.html"` works, while `dest: {{ web_root }}/index.html` does not. A value that merely contains braces in the middle, such as `/var/www/{{ site }}`, does not have the problem, but quoting every value that uses a variable is a safe habit.

### Keeping variables out of the playbook

Variables inside a play are fine for a demonstration, but the real benefit comes from keeping values in separate files that sit next to your inventory. Two folders are read automatically:

- `group_vars/<group>.yml` holds values for every server in that inventory group. A file `group_vars/web.yml` applies to both `web01` and `web02`.
- `host_vars/<host>.yml` holds values for one server. A file `host_vars/web02.yml` applies to `web02` only.

So the shared settings live in `group_vars/web.yml`:

```yaml
http_port: 80
site_title: "Company intranet"
```

and the staging server gets its own file, `host_vars/staging01.yml`, containing only what is different:

```yaml
http_port: 8080
site_title: "Intranet (staging)"
```

The playbook is now identical for production and staging. Only the data differs, and the data is easy to review, because each file holds a few lines about one thing. This separation of code from data is the main reason experienced Ansible users reach for variables early.

### Which value wins

Ansible lets you define a variable in many places, and sooner or later you will define the same name twice. Ansible gathers every definition it finds and then applies a fixed **precedence** order, where the higher source overrides the lower. You do not need to memorise the full list, which has about twenty entries in the documentation. Remember the shape of it:

| From lowest to highest | Typical use |
| --- | --- |
| Role `defaults/` | Sensible starting values that anyone may override |
| Inventory `group_vars`, then `host_vars` | Settings for a group, then for one server |
| Play `vars:` | Values for one play |
| Role `vars/` | Values the role insists on |
| Extra vars (`-e` on the command line) | A one-off override that beats everything |

The practical rule follows from this table. Put a default as low as it can go so that anyone can override it, and use `-e` only for a deliberate one-off change. When a variable has an unexpected value, the cause is nearly always a second definition in a higher place, so search your project for the name before you suspect Ansible.

To override a value for a single run, pass it with `-e`, short for `--extra-vars`:

```bash
ansible-playbook site.yml -e "http_port=9090"
```

Because extra vars beat every other source, this run uses port 9090 on every server whatever the files say. Nothing is saved, and the next run goes back to the files.

### Facts: variables Ansible discovers for you

You did not tell Ansible which operating system `web01` runs, yet it can find out. At the start of each play Ansible runs a hidden task using the `setup` module that connects to every server and collects **facts**: the operating system and version, IP addresses, amount of memory, disks, the hostname and much more. Facts are variables like any other, so you use them in the same way. They are stored under the name `ansible_facts`, for example `ansible_facts['os_family']`. Older playbooks use the short form `ansible_os_family`, which still works on default settings but is the legacy style.

Facts are what let one playbook serve both of our servers. The package that provides nginx has the same name on both, but the tool that installs it differs, and so does the service user. A task can look at the fact and decide:

```yaml
- name: Install nginx on the Red Hat family
  ansible.builtin.dnf:
    name: nginx
    state: present
  when: ansible_facts['os_family'] == "RedHat"

- name: Install nginx on the Debian family
  ansible.builtin.apt:
    name: nginx
    state: present
  when: ansible_facts['os_family'] == "Debian"
```

The `when:` keyword makes a task run only if the condition is true, and Ansible reports it as `skipped` otherwise. Here Rocky Linux reports `RedHat` as its OS family and Ubuntu reports `Debian`, so each server runs exactly one of the two tasks. The conditions are written without curly braces, because `when:` already expects an expression.

You can see what Ansible knows about a server by asking for its facts directly:

```bash
ansible web01 -m ansible.builtin.setup -a 'filter=ansible_distribution*'
```

The `-m` option names the module and `-a` passes its argument; `filter` limits the output to fact names matching the pattern, otherwise you would get hundreds of lines. Expect keys such as `ansible_distribution` (for example `Ubuntu`) and `ansible_distribution_version` in the reply.

### In practice

- A junior colleague reports that the intranet runs on the wrong port after your change. You run the debug task, see `9090`, and find an old `-e "http_port=9090"` left in a cron job. The command line beat your file, exactly as the precedence table predicts.
- You are about to write a second playbook for the Rocky server. Instead, you check `ansible web02 -m ansible.builtin.setup -a 'filter=ansible_os_family'`, see `RedHat`, and add a `when:` condition to the existing tasks.
- A new server needs the same settings as `web01` except for the title. You add a `host_vars` file containing one line instead of copying a playbook.

### Common mistakes

- Starting a YAML value with `{{` without quotes, which causes a syntax error.
- Setting the same variable in several places and forgetting which one wins.
- Hard-coding values such as ports or paths in tasks instead of using variables.
- Assuming a fact exists on every host. Facts differ between operating systems, so a task that uses one may fail on a server where it is missing.

### Key ideas

- A variable is written once and used with `{{ name }}`, so a change happens in one place.
- `group_vars` and `host_vars` files next to the inventory keep data apart from the playbook.
- When a name is defined twice, the higher-precedence source wins. Role defaults are the lowest and `-e` is the highest.
- Facts are variables that Ansible collects from each server, and `when:` uses them to adapt one playbook to different systems.

### Key terms

- **Variable**: a named value used in playbooks and templates.
- **Fact**: a variable Ansible discovers about a managed node.
- **group_vars / host_vars**: files that hold variables for a group or a single host.
- **Precedence**: the rule that decides which definition of a variable is used.
- **Extra vars**: variables passed with `-e`, which override all others.

## Lesson 2: Templates with Jinja2

The intranet home page should say which server delivered it, because during an incident the first question is "which one am I looking at?". The text differs per server, so a single file copied to both would be wrong on one of them. Variables solved this for single values inside tasks. A **template** solves it for whole files: a text file with placeholders that Ansible fills in separately for each server. After this lesson you can build a template, deploy it, preview what it will change, and avoid the usual surprises.

### From a copied file to a template

The `ansible.builtin.copy` module puts a fixed file on a server. Every server gets identical content, which is right for a licence text and wrong for a configuration file that mentions its own hostname, address or port. The `ansible.builtin.template` module does the same job but first runs the file through the **Jinja2** template language, replacing placeholders with the values that apply to each server.

Ansible does this work on the control node, the machine where you run `ansible-playbook`. It renders one finished file per managed server and sends the result. This matters later: the template can only use variables and facts that Ansible already has when it renders.

Here is a template for the home page, saved as `templates/index.html.j2`. The `.j2` ending is only a convention, but it tells everyone the file contains placeholders:

```jinja
<!-- {{ ansible_managed }} -->
<h1>{{ site_title }}</h1>
<p>Served by {{ inventory_hostname }} on {{ ansible_facts['distribution'] }}.</p>
```

Jinja2 treats `{{ ... }}` as "insert this value", the same braces you used for variables. `site_title` comes from `group_vars`, `inventory_hostname` is the name of the server in your inventory, and `distribution` is a fact. For `web01` the finished file contains the heading "Company intranet" and the text "Served by web01 on Ubuntu."; for `web02` it says "web02" and "Rocky".

### Deploying a template

The task that renders and installs the file looks like this:

```yaml
- name: Deploy the home page
  ansible.builtin.template:
    src: index.html.j2
    dest: /var/www/html/index.html
    owner: root
    group: root
    mode: "0644"
```

`src` is the template, `dest` is where it lands on the server. Always set `owner`, `group` and `mode` explicitly, so the permissions do not depend on whatever the server happened to default to. Quote the mode as a string. The Ansible documentation explains that modes are octal numbers and that a leading zero, as in an unquoted `0644`, works sometimes but can fail in loops and some other cases, whereas a quoted string lets Ansible do the conversion itself. A role looks for `src` in its own `templates/` folder; a plain playbook looks next to itself or in a `templates/` folder beside it.

This task is **idempotent**, meaning running it again changes nothing if nothing needs to change. Ansible renders the file, compares the result with what is on the server, and reports `ok` if they match. Only a real difference produces `changed`, and that is what makes handlers (the next lesson) possible.

### Conditions, loops and defaults inside a template

Jinja2 does more than insert values. The `{% ... %}` form holds logic that does not print anything itself. A condition lets a template change its own text:

```jinja
{% if http_port != 80 %}
<p>Note: this site is not on the standard port.</p>
{% endif %}
```

and a loop writes one line per item, which is how a configuration file can list several allowed networks from one variable:

```jinja
{% for net in allowed_networks %}
allow {{ net }};
{% endfor %}
```

A **filter** changes a value by passing it through a function with the `|` character. The most useful is `default`, which supplies a fallback when a variable is not defined:

```jinja
<h1>{{ site_title | default("Intranet") }}</h1>
```

Without the filter, an undefined `site_title` makes the task fail with an "undefined variable" error. That failure is usually what you want, because a quiet blank is worse than a loud error, so reserve `default` for settings that truly have a sensible fallback.

### Marking generated files and previewing changes

The line `{{ ansible_managed }}` at the top of the template inserts a short text, set by the `ansible_managed` setting, that says the file is produced by Ansible. Put it in every template in a comment form that the target file understands. The next administrator who opens the file learns at once that edits made by hand will be overwritten on the next run, and that the right fix is in the template.

Before you roll a template change across many servers, preview it. Two options on `ansible-playbook` do this:

```bash
ansible-playbook site.yml --check --diff
```

`--check` runs the play in a mode where modules report what they would change without changing it, and `--diff` prints the difference between the file now on the server and the rendered one, as added and removed lines. Read it as you would a code review. If the diff shows the port changing on every server when you expected one, you have found your mistake before it cost anything. Some modules, such as ones that run arbitrary commands, cannot predict their result in check mode, so treat it as a strong hint rather than a guarantee.

### In practice

- Nginx must listen on a different port on staging. You change `http_port` in `host_vars/staging01.yml`, edit the template line `listen {{ http_port }};` once, run `--check --diff`, and see exactly one line differ on one server.
- A colleague edits `/etc/nginx/nginx.conf` on `web01` to fix something quickly. Your next run replaces the file and the fix disappears. The `ansible_managed` comment would have told them where to make the change.
- A template fails with "'allowed_networks' is undefined". You add the variable to `group_vars/web.yml` rather than hiding the error with `default`.

### Common mistakes

- Editing the generated file on the server instead of the template. The next run overwrites it.
- Using `copy` for a file that needs per-host values. Use `template`.
- Writing `mode: 0644` without quotes. Quote it as a string, such as `"0644"`, so Ansible does the conversion and gives the same result every time.
- Forgetting that the template runs on the control node, so it can only use variables and facts Ansible already has.
- Using `default` to silence every undefined variable, which hides real mistakes.

### Key ideas

- A template is a file with Jinja2 placeholders. The `template` module renders it once per server on the control node and writes the result.
- `{{ }}` inserts a value, `{% %}` holds conditions and loops, and `|` applies a filter such as `default`.
- Set `owner`, `group` and quoted `mode` on every deployed file.
- A file that already matches reports `ok`, which is what makes repeated runs safe.
- `--check --diff` shows what would change before anything does.

### Key terms

- **Jinja2**: the template language Ansible uses.
- **Template**: a file with placeholders, usually named `.j2`.
- **Filter**: a Jinja2 function applied with `|`, such as `default`.
- **ansible_managed**: a string used in templates to mark a file as generated.
- **Idempotent**: safe to run repeatedly, because it changes only what differs.

## Lesson 3: Handlers

Changing nginx's configuration file does nothing by itself, because nginx read the old file when it started. The change takes effect only after the service is reloaded or restarted. You could add a restart task to the end of the playbook, but then nginx restarts on every run, even when nothing changed, and briefly drops users each time. What you want is "reload the service, but only if the configuration changed". Ansible's answer is the **handler**: a task that runs only when another task notifies it. This lesson shows how to notify, when handlers actually run, and what can go wrong.

### How a handler is wired up

A handler is written like any other task, but it sits in a separate `handlers:` section and does nothing until something notifies it by name. The task that might cause the need uses `notify:`:

```yaml
- name: Configure the intranet
  hosts: web
  become: true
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

The key rule is that a handler is triggered only when the notifying task reports **changed**. Follow what happens on two runs. On the first run, the template differs from what is on the server, so the task reports `changed`, queues `Reload nginx`, and the handler runs at the end of the play. On the second run the rendered file matches, the task reports `ok`, nothing is queued and the handler is skipped. Your service is reloaded when its configuration really changed, and never otherwise.

The `validate:` line is a safety net worth copying. Ansible renders the new file to a temporary path, substitutes that path for `%s` and runs `nginx -t -c` on it, the nginx command that checks a configuration for errors. If the check fails, Ansible does not replace the working file, and the service is never given a broken configuration.

### When handlers run

By default, handlers run once, after all the tasks in the play have finished (more precisely, after the `pre_tasks`, the `roles` and `tasks`, and the `post_tasks` sections each complete). If three tasks change three different nginx files and all notify `Reload nginx`, the handler still runs one time. This is deliberate. The service reloads once with all the changes in place instead of three times in a row.

Two details follow from this. First, handlers run in the order they are *defined* in the `handlers:` section, not the order in which tasks notified them. Second, matching is by name, so the text after `notify:` must equal the handler's `name:` exactly. Current Ansible versions stop with an error such as "The requested handler was not found" when a task notifies a name that no handler has, which is a good reason to keep the names short and copy them rather than retype them. Older or differently configured setups may only skip it silently, so when a service does not reload, compare the two names character by character first.

When one change needs several services to react, for example nginx and a log shipper, you do not have to notify each by name. A handler can declare `listen: "restart web services"`, and a task that notifies that topic triggers every handler listening to it. The task stays unaware of how many handlers exist, and you can add one later without editing the tasks.

### Failures and the need to run a handler early

If a task fails, Ansible stops that server's play, and handlers that were queued but not yet run are skipped. The configuration file may then be changed on disk while the service still uses the old one. On the next run the template task reports `ok`, because the file already matches, so it does not notify again and the reload never happens. Setting `force_handlers: true` in the play makes Ansible run notified handlers even after a failure and closes this gap:

```yaml
- name: Configure the intranet
  hosts: web
  force_handlers: true
```

Sometimes a later task needs the new state, for instance a task that tests the site on the new port must run after the reload. Waiting until the end would be too late. The `meta` module can run pending handlers immediately:

```yaml
- name: Run any pending handlers now
  ansible.builtin.meta: flush_handlers
```

Use this sparingly. It splits the play into stages and weakens the "once, at the end" benefit.

### Reload or restart

`state: reloaded` asks the service to re-read its configuration while it keeps running, so open connections survive. `state: restarted` stops and starts it, which drops connections. Choose reload whenever the program supports it, and restart only when a change really needs a new process. Changing the address a daemon listens on is a typical case, because many daemons open their sockets only at start-up. Check the service's documentation, since not every program reloads every setting, and test on a staging server first: a reload that is silently ignored looks identical to a successful one in Ansible's output, because Ansible only reports that it asked the service to reload.

### In practice

- You deploy the nginx configuration to ten servers. Three of them already had the new file, so their handler is skipped and only seven are reloaded. The play recap shows `changed=2` on those seven and `changed=1` or `ok` on the rest, which is how you confirm it.
- A play fails halfway through on `web02` after its configuration file changed. You add `force_handlers: true` so a later rerun cannot leave the service on the old settings.
- A colleague puts `ansible.builtin.service: state=restarted` as a normal task. Every run restarts nginx and every run reports `changed`, so you move it to a handler.

### Common mistakes

- A typo in the `notify` name, so the handler never runs. The text must match the handler's name exactly.
- Putting a restart in a normal task, which restarts the service on every run and breaks idempotency.
- Expecting a handler to run in the middle of the play. By default it waits until the end.
- Restarting a service when a reload would do.
- Forgetting that a failed play skips queued handlers unless `force_handlers: true` is set.

### Key ideas

- A handler is a task in a `handlers:` section that runs only when notified.
- A task notifies a handler only when it reports `changed`, so unchanged systems are left alone.
- Handlers run once per play, after the tasks, even if many tasks notify the same one.
- `meta: flush_handlers` runs pending handlers early, and `force_handlers: true` runs them even after a failure.
- Prefer a reload to a restart where the service supports it.

### Key terms

- **Handler**: a task that runs only when another task notifies it.
- **notify**: the keyword a task uses to trigger a handler.
- **flush_handlers**: forces pending handlers to run now.
- **force_handlers**: a play setting that runs notified handlers even after a failure.

## Lesson 4: Roles

By now the intranet playbook installs nginx, deploys two templates, keeps variables in `group_vars` and reloads the service through a handler. The files are scattered across one folder, and the playbook is growing. When a second team wants the same web server setup for their own project, the usual outcome is that they copy the files and edit them, and the two versions slowly diverge. A **role** prevents that. It is a standard folder layout that packages everything for one job (here, "web server") so that a play can apply the whole thing in a few lines, and any number of projects can share one tested copy.

### What a role is made of

A role is a directory with sub-folders that Ansible knows how to find. You create the structure with a command and then fill it in:

```bash
ansible-galaxy role init webserver --init-path roles
ls roles/webserver
```

`ansible-galaxy` is the tool that creates roles and also installs ones shared by other people, which the next lesson returns to. The `init` command writes the skeleton, including these folders:

| Folder | What goes in it |
| --- | --- |
| `tasks/main.yml` | The tasks the role runs. This is the entry point. |
| `handlers/main.yml` | The handlers the tasks notify. |
| `templates/` | Jinja2 templates, such as `nginx.conf.j2`. |
| `files/` | Files copied unchanged with the `copy` module. |
| `defaults/main.yml` | Default values for the role's variables. The lowest precedence. |
| `vars/main.yml` | Variables the role needs but that should not normally change. High precedence. |
| `meta/main.yml` | Information about the role and any roles it depends on. |

Each folder is optional, and Ansible reads `main.yml` in the ones that exist. A file with another name in those folders is not read unless you point to it, which is a frequent cause of "my tasks do nothing". Inside a role, a template's `src: nginx.conf.j2` is looked for in the role's own `templates/` folder, so the role needs no paths that depend on where it is stored.

### Moving the playbook into a role

Take the intranet playbook apart. The tasks go into `roles/webserver/tasks/main.yml`, without the `tasks:` heading, as a plain list:

```yaml
- name: Install nginx on the Debian family
  ansible.builtin.apt:
    name: nginx
    state: present
  when: ansible_facts['os_family'] == "Debian"

- name: Deploy nginx configuration
  ansible.builtin.template:
    src: nginx.conf.j2
    dest: /etc/nginx/nginx.conf
    validate: nginx -t -c %s
  notify: Reload nginx
```

The handler goes into `handlers/main.yml`, the templates into `templates/`, and the variables that a user may reasonably change into `defaults/main.yml`:

```yaml
http_port: 80
site_title: "Company intranet"
```

The playbook that remains is short, because it only says which servers get the role and with which settings:

```yaml
- name: Configure web servers
  hosts: web
  become: true
  roles:
    - role: webserver
      vars:
        http_port: 8080
```

The `become: true` line makes Ansible gain root privileges with `sudo`, which installing packages and editing `/etc` require. Run it exactly as before:

```bash
ansible-playbook -i inventory.ini site.yml
```

### Defaults and vars: choosing where a value goes

The two variable folders look similar and behave very differently, and putting a value in the wrong one is the commonest role mistake. Variables in `defaults/` have the lowest precedence of all, so anything else, whether a `group_vars` file, the play or `-e`, overrides them. That is right for settings that vary between users of the role, like the port and the title: the role works out of the box, and callers adjust it without editing the role.

Variables in `vars/` rank high, so callers find it hard to change them. Use `vars/` only for values that the role's own logic depends on, for example the name of a package on a particular distribution. If you put the port in `vars/`, the `host_vars` file for staging no longer works and you will spend an hour finding out why. When in doubt, use `defaults/` and write a comment saying what each variable does, since that file doubles as the role's documentation.

### Using a role: play-level and inside tasks

The `roles:` list at play level, shown above, is the usual form. Ansible loads the roles when it reads the playbook and runs them before the play's own `tasks:`, in the order listed. If a role's `meta/main.yml` names other roles under `dependencies:`, those run first.

You can also use a role from inside a task list when you want to control the timing or apply it conditionally. `ansible.builtin.import_role` includes it statically, when the playbook is read, while `ansible.builtin.include_role` does so dynamically, when the task is reached, so a `when:` condition or loop works on it naturally. Start with the `roles:` list, and reach for the others only when you need to run a role in the middle of a task list.

Ansible finds roles in a `roles/` folder next to the playbook, and also in the directories in its `roles_path` setting. Keeping a project's roles in the project's own `roles/` folder, committed with the playbook, is simplest.

It helps to picture one run end to end. Ansible reads `site.yml`, finds the `webserver` role in `roles/`, and loads its default variables, then the variables you gave in the play, with yours winning where names clash. It runs the role's tasks on `web01` and `web02` in order. The package task is skipped on the server whose OS family does not match, the template task renders the configuration separately for each, and any change queues the `Reload nginx` handler from the role's `handlers/main.yml`. At the end of the play the handlers run. The play and the role together behave exactly like the long playbook you started with, but each piece now has one obvious home.

### In practice

- A second team wants the same web server with a different title. They install nothing new; they add `site_title: "Finance intranet"` to their own `group_vars` and apply the same role.
- You find a bug in the nginx configuration. You fix the template in the role once, and every playbook that uses the role gets the fix on its next run.
- A role runs but changes nothing. You check `ls roles/webserver/tasks` and find the file was saved as `task.yml`, not `main.yml`.

### Common mistakes

- Putting every variable in `vars/main.yml`, which is hard to override. Use `defaults/` for anything a user may change.
- Building one huge role that does everything. Keep a role to one job.
- Creating a role folder with the wrong file names. Ansible expects `main.yml` in each folder.
- Not using `become: true` when the role installs packages or edits system files.

### Key ideas

- A role packages the tasks, handlers, templates, files and variables for one job in a fixed folder layout.
- `ansible-galaxy role init` creates the layout, and each folder's entry file is `main.yml`.
- `defaults/` holds low-precedence settings meant to be overridden, and `vars/` holds values the role insists on.
- A play applies a role with the `roles:` list, and `import_role` or `include_role` apply it from within tasks.
- One shared role replaces many copied playbooks, so a fix reaches every user.

### Key terms

- **Role**: a reusable package of tasks, handlers, templates and variables.
- **defaults/main.yml**: the lowest-precedence variables of a role.
- **vars/main.yml**: higher-precedence variables of a role, not meant to be overridden.
- **ansible-galaxy**: the tool that creates roles and installs shared roles and collections.

## Lesson 5: Secrets with Ansible Vault

The intranet needs a database, so the role now sets a database password. If you write `db_password: S3cretValue` into `group_vars/web.yml` and commit it, everyone with access to the repository can read it, and so can every copy of the repository forever. Yet the whole point of Ansible is to keep configuration in version control. **Ansible Vault** resolves the conflict: it encrypts a file or a single value so that it can be stored with the rest of the code, and Ansible decrypts it only while a play runs. This lesson shows how to encrypt, how to use encrypted values, and how to keep the vault password itself safe.

### What Vault does and does not do

Vault uses AES-256, a strong standard encryption algorithm, to turn readable text into a block that begins with a header such as `$ANSIBLE_VAULT;1.1;AES256`. Without the password, the block is unreadable. With it, Ansible decrypts the data in memory when the play needs it, so you never have to save a decrypted copy yourself.

You can encrypt two things. A whole file is encrypted with `ansible-vault create`, `encrypt` or `edit`. A single value is encrypted with `encrypt_string`, which gives you text to paste into an ordinary YAML file. Whole-file encryption hides the variable names as well as the values and makes the password easy to rotate with `ansible-vault rekey`, but nobody can read the file in a code review. Single-value encryption leaves the file readable, and the names visible, but you cannot rekey those values in place. Choose the one that suits how your team reviews changes.

Vault protects data at rest in your repository. It does not protect the value once it is on the managed server, where the password might sit in a configuration file with ordinary permissions, nor does it stop it appearing in the output of a run. Those are separate concerns, covered below.

### Working with an encrypted file

Create an encrypted file for the web group's secrets. Ansible asks for a new vault password and opens your editor:

```bash
ansible-vault create group_vars/web/vault.yml
```

Inside, write ordinary YAML. Prefix the names with `vault_` so a reader can tell where a value comes from:

```yaml
vault_db_password: S3cretValue
```

After saving, the file on disk is the encrypted block. Two companion commands let you read or change it later, each asking for the password:

```bash
ansible-vault view group_vars/web/vault.yml
ansible-vault edit group_vars/web/vault.yml
```

A tidy layout keeps the encrypted file small and refers to it from a plain file, `group_vars/web/vars.yml`:

```yaml
db_password: "{{ vault_db_password }}"
```

Now the role uses `db_password`, a searchable, readable name, and only the value is hidden. Ansible loads every file in the `group_vars/web/` folder, so both are read. To encrypt a single value instead, use:

```bash
ansible-vault encrypt_string 'S3cretValue' --name 'vault_db_password'
```

The command prints a `vault_db_password: !vault |` entry followed by the encrypted text, ready to paste into a normal variables file. Note that typing a secret as a command argument leaves it in your shell history, so for real secrets let the command prompt for it by running `ansible-vault encrypt_string --stdin-name 'vault_db_password'` and typing it in.

### Supplying the vault password at run time

A play that uses vaulted values will not run without the password. You can type it each time:

```bash
ansible-playbook site.yml --ask-vault-pass
```

or point Ansible to a file that contains it:

```bash
ansible-playbook site.yml --vault-password-file ~/.vault_pass
```

The password file is a secret like any other. Keep it outside the project directory, so it cannot be committed by accident, make it readable only by you with `chmod 600 ~/.vault_pass`, and never store it in the same repository as the vault. In a larger organisation, use a script or your secrets manager as the source of the password instead of a plain file. If you keep different passwords for different environments, `--vault-id` lets you label them, for instance `dev@prompt`, so production secrets are not opened with the development password.

### Not leaking the secret anyway

Encrypting the file does not stop a task from printing the value. When a task fails or runs with `-v`, Ansible shows its arguments, and a password in those arguments would appear in the terminal and in any log that collects the output. Add `no_log: true` to tasks that handle secrets, and Ansible hides their output:

```yaml
- name: Create the database user
  community.mysql.mysql_user:
    name: intranet
    password: "{{ db_password }}"
  no_log: true
```

The cost is that a failure of this task shows little detail, so turn `no_log` off temporarily on a test system if you need to debug it, never in production. Also remember that a secret committed before it was encrypted stays in the Git history. If that happens, encryption now does not help. Change the secret itself.

### Shared roles from Ansible Galaxy

Ansible Galaxy is a public hub of roles and collections written by other people, and the same `ansible-galaxy` tool installs them. A `requirements.yml` file lists what a project needs, so everyone installs the same set:

```bash
ansible-galaxy install -r requirements.yml
ansible-galaxy collection install community.general
```

The second command installs a **collection**, a package that bundles modules and roles; `community.general` is a large community-maintained one. Treat anything you install as code that will run with your privileges on your servers: read it first, prefer well-known maintainers, and pin the version in `requirements.yml` so an upgrade you did not review cannot change your servers.

### In practice

- A new colleague clones the repository and asks for the database password. They cannot read `vault.yml`, you give them the vault password through the team's secrets manager, and they run `ansible-vault view` to confirm.
- A scan of the repository finds a plaintext password in an old commit. You treat the password as exposed, change it on the database, encrypt the new one with Vault, and do not rely on deleting the old commit.
- A playbook run pasted into a ticket shows a token in its output. You add `no_log: true` to the task and rotate the token.

### Common mistakes

- Committing a plaintext secrets file before encrypting it. It stays in the Git history, so change the secret.
- Storing the vault password file in the same repository as the vault.
- Forgetting `no_log: true`, so a password is printed in the run output.
- Installing roles from Galaxy without reading them first. A shared role runs with your privileges.

### Key ideas

- Ansible Vault encrypts files and single values with AES-256 so secrets can live in version control.
- Ansible decrypts them in memory at run time, using a password from `--ask-vault-pass`, `--vault-password-file` or a vault ID.
- Keep secrets in an encrypted file named with a `vault_` prefix, and refer to them from a readable variables file.
- The vault password belongs outside the repository, readable only by you.
- `no_log: true` stops secrets appearing in the output, and an exposed secret must be changed, not hidden.
- Galaxy roles and collections are other people's code. Read them and pin their versions.

### Key terms

- **Ansible Vault**: the feature that encrypts files and values.
- **encrypt_string**: encrypts one value for use inside a normal YAML file.
- **no_log**: a task setting that hides the task's output.
- **Ansible Galaxy**: the public hub for shared roles and collections.
- **Collection**: a package of modules, roles and plugins installed with `ansible-galaxy collection`.

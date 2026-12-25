# Module 74: Network Source of Truth and CI/CD

When a network is managed by hand, the truth about it lives in many places: device configs, spreadsheets, diagrams and people's memories, and they slowly disagree. This module covers keeping one source of truth in structured data, generating configurations from it with templates, reviewing changes in Git, checking them before they reach a device, and delivering them through a pipeline with a way back. Addresses and names are invented examples from private and documentation ranges. Tools such as NetBox, Jinja2, Git and a CI system are named as common examples, and exact features vary by product and version, so check each tool's documentation.

## Lesson 1: IPAM and DCIM as a source of truth

Ask three engineers what VLAN the guest Wi-Fi uses at the Leeds branch and you may get three answers: one from a diagram last edited two years ago, one from a spreadsheet, and one from memory. Each person is confident and none is certain. This lesson explains how to end that situation by keeping each fact in one agreed place. By the end you should be able to explain what a source of truth is, what IPAM and DCIM record, why intended state and actual state are different things, and how to query a source of truth instead of guessing.

### The problem with many copies

Every network accumulates records. A device holds its own configuration. A diagram shows the topology. A spreadsheet lists IP addresses. The monitoring system has a list of devices to watch. The firewall rules mention server addresses. Each record is a copy of some fact about the network, and each copy has its own owner and its own update habits. When an engineer changes a management address on a switch, they update the switch and perhaps the monitoring system. The spreadsheet and the diagram stay as they were.

Nothing breaks immediately. Months later, someone allocates that address to a new server because the spreadsheet says it is free, and two devices fight over one address. The cause was not a mistake in any one step. It was that the same fact lived in five places and could be wrong in four of them.

### What a source of truth is

A **source of truth** is the one place you agree is authoritative for a given fact. If a device and the source of truth disagree, you treat the device as the thing that needs fixing, and you do not quietly update the record to match whatever the device happens to do. This rule is what gives the source of truth its value. It is also a change in habit: the order of work becomes update the record, then change the device, rather than the other way round.

The data in it is **intended state**: how the network should look. The configuration running on a device is **actual state**: how the network does look. Most of the time they match. The gap that opens when someone makes a manual change, or a change fails halfway, is called **drift**. A source of truth lets you detect drift by comparing the two, instead of finding out during an outage.

### Two kinds of record: IPAM and DCIM

Two kinds of information fill most of a network source of truth. **IPAM** (IP address management) records prefixes, individual addresses, VLANs and VRFs (separate routing tables on one router), and who or what uses each. It answers "is 10.10.1.11 free?" and "what is VLAN 30 for?" **DCIM** (data centre infrastructure management) records the physical side: sites, racks, devices and their models, interfaces, and the cables between them. It answers "which port does this server plug into?" and "how many switches are in rack 4?"

The two connect. A device record in DCIM has interfaces, and an interface can be given an address from IPAM. A cable record links two interfaces and so describes a link between two devices. Because the records refer to each other, you ask questions across them, such as listing every device at a site and its management address.

### One record per fact, in structured form

The principle is **one record per fact**. A switch's management address is stored once, and everything else, such as monitoring, configuration generation and documentation, reads it from there. Nothing keeps its own copy to drift.

The second principle is **structure**. A spreadsheet cell that says "vlan 20 or so" is readable by a person and useless to a program. A record with fields such as site, role, VLAN ID and interface name can be checked and queried automatically: a VLAN ID must be a number from 1 to 4094, a device role must come from an agreed list, and a program can ask for "all access switches at branch-01". Structured data is what lets later lessons generate configurations and run tests.

### Tools, and who looks after it

NetBox is a widely used open-source tool that combines IPAM and DCIM, and its documentation describes it as holding the desired state of a network. It has a REST API, which means programs can read and write its records over HTTP. There are other products, and for a small network a Git repository of YAML files can do the same job with no extra software. The tool matters less than the discipline.

The discipline needs an owner. A source of truth that nobody updates becomes one more stale spreadsheet, and worse, people trust it. The change process should make updating it a step before touching a device, and a change is not complete until the record is right. Teams often add a rule that an emergency change made by hand must be copied back into the source of truth within a day.

### In practice

Ask the source of truth for the facts instead of reading a diagram. A REST query for the switches at one site might look like this (the token is a placeholder; NetBox 4.5 and later use a `Bearer` header with a version 2 token, while older version 1 tokens use `Token` instead and are deprecated):

```bash
curl -s -H "Authorization: Bearer $NETBOX_TOKEN" \
  "https://netbox.example.net/api/dcim/devices/?site=branch-01&role=access-switch"
```

`curl` sends the request. `-s` hides the progress meter, and `-H` adds a header carrying your API token, which proves who you are. The address asks the devices endpoint to filter by site and role; the filter names here are an illustration, so check your NetBox instance's own API documentation (its filtering reference) for the exact names it accepts. The reply is JSON listing each device with its name, model, rack and primary IP address. A script can use it to build the list of monitoring targets or to decide which devices a change touches.

### Common mistakes

- Keeping facts in several places and updating only one.
- Letting the source of truth fall behind and then trusting it anyway.
- Storing meaning in free text that programs cannot read.
- Updating the device first and the record "later".

### Key ideas

- A source of truth is the agreed authoritative record. When it disagrees with a device, the device is investigated.
- It holds intended state. The device holds actual state, and the gap between them is drift.
- IPAM covers prefixes, addresses and VLANs. DCIM covers sites, racks, devices, interfaces and cables.
- Each fact has one record, stored as structured fields that programs can validate and query.
- NetBox is a common tool with a REST API, and a Git repository of YAML files can serve a small network.
- Someone must own it, and the change process must update it before a device is touched.

### Key terms

- **Source of truth**: the agreed, authoritative record of how the network should be.
- **IPAM**: a record of IP prefixes, addresses and VLANs.
- **DCIM**: a record of sites, racks, devices, interfaces and cabling.
- **Drift**: the difference between intended state and the actual state of a device.

## Lesson 2: Jinja2 templating from data

Suppose you must configure 40 access switches that are identical except for their hostname, management address and list of VLANs. Typing 40 configurations by hand invites typos, and copying one and editing it invites a forgotten edit, such as a hostname left from the original. A template solves this. By the end of this lesson you should be able to read and write a simple Jinja2 template, explain how data fills it, and render it with Python while making sure missing values cause an error.

### Separate what stays from what changes

Look at the configurations of two access switches side by side. Most lines are identical: the same logging settings, the same time servers, the same security lines. A few lines differ: the name, the address, the VLANs. The idea of templating is to write the identical part once, mark the places that differ with blanks, and keep the values for each device in a separate data file.

The benefits are practical. A fix to the shared part is made once and applies to every device. A new device needs only a new small data file. And because every config is produced by the same process, a reviewer can see exactly what makes one different from another by comparing data files, instead of reading two long configurations.

### What Jinja2 is

**Jinja2** is a template language for Python. A template is a text file with special markers that Jinja2 replaces when it **renders** the template, which means filling it in with data to produce the final text. Ansible, a configuration tool covered elsewhere in the path, uses the same language in its templates, so learning it here pays off twice.

There are three markers worth knowing. `{{ variable }}` is replaced by the value of that variable. `{% for item in list %} ... {% endfor %}` repeats the text between the tags once for each item in a list. `{% if condition %} ... {% endif %}` includes text only when the condition is true. A fourth form, `{# comment #}`, is ignored. Everything outside the markers is copied unchanged, which is why a template looks like a normal device configuration with a few extra symbols.

### The data side

The data for one device is usually written in **YAML**, a plain-text format that uses indentation to show structure, or in JSON. A YAML file for one switch might hold its hostname, its management address and a list of VLANs, each with an ID and a name. A list item written as `{id: 10, name: STAFF}` is a small group of named values. Inside the template you reach into it with a dot: `v.id` and `v.name`.

In a mature setup, the data does not come from hand-edited files at all. A script fetches it from the source of truth described in the previous lesson, so the IPAM and DCIM records become configurations. Either way, the template does not care where the data came from.

### Guard rails: failing loudly

By default, if a template mentions a variable that the data does not contain, Jinja2 quietly renders nothing in its place. For configurations, this is dangerous. A line `ip address {{ mgmt_ip }} 255.255.255.0` with no value becomes `ip address  255.255.255.0`, which a device rejects, or worse, a missing hostname produces a config without a name. The fix is to ask Jinja2 for strict behaviour with `StrictUndefined`. With it, any use of an undefined variable raises an error, and the render stops before anything is produced. Failing at render time is far better than failing on a device.

The second guard rail is simplicity. Keep logic in templates small: a loop over interfaces, an occasional condition. When logic grows complicated, prepare the data first in Python and keep the template as a plain picture of the final configuration. A colleague who can read the template can review it.

### Templates are code

A template can break every device that uses it, so it needs the same care as a program. Store it in version control, review changes, and test it, which the next lessons cover. Do not keep a "working copy" on one engineer's laptop.

There is a further reason to treat templates as code: a change to one is multiplied. Fixing a typo in a hand-written configuration fixes one device, but the same typo in a shared template appears in every configuration rendered from it, the next time anyone renders. That cuts both ways, because a correction to the template reaches every device too. So make template changes in small steps, and compare the rendered output before and after the edit for a few representative devices, so you can see exactly which lines the edit changed everywhere.

### In practice

Data for one switch (`sw-branch01.yml`):

```yaml
hostname: sw-branch01
mgmt_ip: 10.10.1.11
vlans:
  - {id: 10, name: STAFF}
  - {id: 20, name: VOICE}
```

Template (`access-switch.j2`):

```text
hostname {{ hostname }}
{% for v in vlans %}
vlan {{ v.id }}
 name {{ v.name }}
{% endfor %}
interface Vlan1
 ip address {{ mgmt_ip }} 255.255.255.0
```

Rendering it with Python:

```python
from jinja2 import Environment, FileSystemLoader, StrictUndefined
import yaml

env = Environment(loader=FileSystemLoader("."), undefined=StrictUndefined)
data = yaml.safe_load(open("sw-branch01.yml"))
print(env.get_template("access-switch.j2").render(**data))
```

The `Environment` tells Jinja2 where to find templates and to be strict. `yaml.safe_load` reads the data file into Python lists and dictionaries, and `render(**data)` hands each key to the template as a variable. The output is a complete config with VLANs 10 and 20 and the management address filled in. Blank lines can appear where the `{% for %}` and `{% endfor %}` tags sat; adding `trim_blocks=True` to `Environment(...)` removes the newline after each block tag. Rendering produces text only: nothing reaches a device until you push it.

### Common mistakes

- Copying a device's config into a template with some values replaced by hand and missing the rest.
- Letting missing variables render as empty text.
- Putting complex logic in the template instead of preparing the data first.
- Treating a template as a one-off file outside version control.

### Key ideas

- A template holds the shared part of a configuration, with blanks for what differs.
- Data files, in YAML or JSON or pulled from the source of truth, hold the values for each device.
- Jinja2 uses `{{ }}` for values, `{% for %}` for repetition and `{% if %}` for choices.
- `StrictUndefined` makes missing variables fail the render instead of producing a broken line.
- Keep templates simple and keep them in version control.
- Rendering only produces text. Pushing it to a device is a separate step.

### Key terms

- **Template**: a configuration with placeholders for values.
- **Jinja2**: a template language used by Python programs and Ansible.
- **Rendering**: filling a template with data to produce output.
- **YAML**: a human-readable data format used for variable files.

## Lesson 3: Git workflows, pull requests and peer review for configs

If the templates and data files are the real definition of the network, then changing them is changing the network, and it deserves the care that changes to a production system get. Git supplies the mechanics. By the end of this lesson you should be able to explain what Git records, make a change on a branch, open a pull request, review one properly and explain why secrets never belong in the repository.

### What Git gives you

**Git** is a version control system: it stores every version of every file in a project, together with who changed it, when and why. Each saved set of changes is a **commit**, with a message written by the author. The full list of commits is the history, and for a network repository it becomes an automatic change log. Instead of asking "who changed the guest VLAN last spring?", you read the history of the file and find the commit, its author and its message.

All the pieces of the workflow go in one **repository**: the Jinja2 templates, the data files, the tests from the next lesson and the pipeline definition from the one after. When everything is in one place, one change can touch the data and its test together and be reviewed as a unit.

### Branches keep unapproved work apart

Git lets you work on a **branch**, a separate line of development that does not affect the main one until you choose to merge it. The branch named `main` is treated as the approved state: whatever is on `main` is what the network should look like. To make a change you create a branch, commit your work there and try it. If you change your mind, you delete the branch and `main` was never touched. This is the safety that editing a live configuration cannot give you.

### Pull requests add review

When your work is ready, you open a **pull request**, a request to merge your branch into `main`. Pull request is the term used by GitHub and Bitbucket, and GitLab calls the same thing a merge request. The page shows the **diff**: exactly which lines were added and removed. Reviewers read it, add comments on particular lines, and approve or ask for changes. The platform can also run automatic checks on the proposal, which lesson 4 builds.

Review in this setting is the same peer review as in change management, but easier to do well, because the exact change is on the screen. A good reviewer asks four things. Does the diff match the stated request or ticket? Does it touch only the devices it should? Is there a way back? Did the automatic checks pass? Reviewing the diff, not the whole file, keeps attention on what changed.

Where the repository holds data and not final configurations, ask the reviewer to look at the rendered diff too, because a one-line change in a data file can produce changes in many lines of output.

Review quality depends on size. A pull request of ten lines gets read carefully. One of two thousand lines gets approved because nobody can read it. Keep each pull request to one change, and when a big piece of work is needed, split it into stages that can each be reviewed.

### Protecting main

Discipline alone is fragile. Git platforms let you set **branch protection**, rules that stop anyone pushing straight to `main`, and require at least one approval and passing checks before a merge. With protection on, the process is not an agreement that people can forget at 5 p.m. on a Friday; it is a gate that the platform enforces. The exact settings differ by platform, so look in its documentation for "protected branches".

Teams usually add one more rule: the author of a pull request cannot be its only approver. A second person must read it. This is the same principle as the peer review in the change management module, now built into the tool, and it means a single tired engineer cannot change the network alone.

### Messages, and keeping secrets out

A commit message should say what changed and why, and mention the change ticket: "Add guest VLAN 30 at branch-01 (CHG-1042)". Months later, the message is often the only explanation that exists.

One rule has no exceptions: never commit secrets. Passwords, SNMP community strings, API tokens and private keys do not belong in the repository. Git keeps history, so a password that was committed and then deleted is still readable in the earlier commit by anyone with access to the repository, and copies made by other users keep it. Keep secrets in a secrets manager or an encrypted vault, and let the pipeline fetch them when it runs. If one is committed by mistake, treat it as exposed and change it, not merely delete it.

### In practice

Add VLAN 30 for guests to a site:

```bash
git checkout -b add-guest-vlan-branch01
# edit data/sw-branch01.yml to add {id: 30, name: GUEST}
git add data/sw-branch01.yml
git commit -m "Add guest VLAN 30 at branch-01 (CHG-1042)"
git push -u origin add-guest-vlan-branch01
```

`git checkout -b` creates and switches to a new branch. `git add` selects the changed file for the next commit, and `git commit -m` saves it with a message. `git push -u origin` uploads the branch to the shared server and links your local branch to it. Then open a pull request on the platform. The diff shows one added line. The reviewer confirms VLAN 30 is not already used at that site, that the change ticket exists, and that the automatic checks passed, then approves and merges.

### Common mistakes

- Committing straight to `main` "just this once".
- Approving a pull request without reading the diff.
- Committing passwords or keys, which stay in Git history even after deletion.
- Bundling unrelated changes in one pull request.

### Key ideas

- Git stores every version with author, date and message, so the history is the change log.
- Templates, data, tests and pipeline definitions live in one repository.
- Work happens on branches. `main` holds only what is approved.
- A pull request shows the diff, collects review and runs checks before merging.
- Reviewers check that the diff matches the request, touches only intended devices and has a way back.
- Branch protection enforces review and checks, and small pull requests get read.
- Secrets never go into Git, because history keeps them.

### Key terms

- **Branch**: a separate line of work in Git.
- **Pull request**: a request to merge a branch, with review and checks.
- **Commit**: a saved set of changes with a message.
- **Diff**: the lines added and removed by a change.

## Lesson 4: Pre-change validation with modelling and testing tools

A reviewer reading a diff catches what they notice. They will not notice that VLAN 30 already exists at that site under another name, or that a rendered configuration quietly drops an access list. Automatic checks never get tired and run on every change. By the end of this lesson you should be able to describe the layers of validation, from syntax checks to network modelling, write a simple test and explain what tests cannot guarantee.

### Layers of checking

Think of validation as a set of filters, each cheap and fast, run in order from the simplest to the most thorough. Early filters reject obviously bad data. Later ones judge whether a good-looking change is a good change.

**Syntax and schema checks** come first. Is the data file valid YAML? Does each field have the right type and an allowed value? A **schema** is the set of rules for what fields and values data may contain, such as "VLAN ID is a whole number from 1 to 4094" or "role is one of access, distribution, core". A typo like `idd: 30` or a VLAN ID of 40000 is caught here, before anything is rendered.

**Policy checks** encode your own rules as tests. Examples: no duplicate VLAN IDs on a site, every access port has a description, management addresses sit inside the management prefix, no VLAN is named only with a number. Each rule that once caused an outage can become a test that prevents the repeat.

**Rendered configuration checks** look at the output. After rendering, search the text for things that must never appear, such as a line that enables telnet, or for lines that must appear, such as the logging server. This catches template mistakes that data checks cannot see.

### Compare with the running configuration

One check is more valuable than most: the **diff against what is actually on the device**. Fetch the current running configuration, render the new one, and compare. Change management says what you meant to do. The diff says what will happen. A change meant to add one VLAN that also shows forty removed lines is wrong, however tidy the template looks, and you must find out why before going on. Read every removed line, because deletions are where outages hide.

### Network modelling tools

Some questions cannot be answered by looking at a file, because the answer depends on how many devices' configurations interact. Will traffic from VLAN 10 still reach the server after this routing change? Does the new access list block the backup job? Are there two interfaces with the same address? **Network modelling** tools answer these by loading the configuration files of many devices into a model of the network and analysing it in software, without touching any device. Batfish is an open-source example. Its documentation lists questions about topology, routing and forwarding tables, access lists and firewall rules, and differential questions that compare two snapshots, such as the network before and after a proposed change. You run it against the configurations your pipeline has just rendered, so a mistaken change is found before deployment.

### Labs and virtual testing

The strongest test is to apply the change to a copy of the network. Virtual routers and switches, running in a lab or a simulator, can mirror the real design at a small scale. Apply the rendered configuration there, run the verification commands, and see what happens. A lab is slower and takes effort to build, so use it for risky changes and for rehearsing the procedure. Lessons from the change management module apply: a rehearsed change is a safer one.

### The limits of tests

Tests check only what they were written to check. A passing test run does not prove the change is correct; it proves that none of the known problems were found. When a surprise gets through, the useful response is to add a test for it, so the same surprise cannot happen twice. Over time the test suite becomes the written memory of what has gone wrong in your network.

A practical rhythm is to run the cheap tests on every pull request, so authors get an answer in a minute or two, and to keep the slower ones, such as a full model of the whole network or a lab run, for changes that touch routing or security policy. Fast feedback matters, because engineers who wait twenty minutes for every check start looking for ways around it. The reverse is also true: a test that always passes, or one that is switched off because it was inconvenient, protects nothing.

### In practice

A small Python test using `pytest` checks the data before a change is merged:

```python
import yaml, glob

def test_no_duplicate_vlan_ids():
    for path in glob.glob("data/*.yml"):
        data = yaml.safe_load(open(path))
        ids = [v["id"] for v in data["vlans"]]
        assert len(ids) == len(set(ids)), f"duplicate VLAN in {path}"

def test_vlan_range():
    for path in glob.glob("data/*.yml"):
        for v in yaml.safe_load(open(path))["vlans"]:
            assert 1 <= v["id"] <= 4094
```

`pytest` finds functions whose names start with `test_` and runs each. `glob.glob` lists every data file, and `assert` fails the test, with the message after the comma, if its condition is false. The first test turns a list of IDs into a set, which removes duplicates, and fails if the set is shorter than the list. A failing test stops the pull request. For the diff check, compare the rendered config with the saved running config using `diff -u running.cfg rendered.cfg`, where lines starting with `-` are removed and lines with `+` are added, and read every removed line.

### Common mistakes

- Checking only syntax and assuming a valid file is a safe change.
- Never looking at the diff against the running config.
- Writing tests that always pass.
- Skipping validation for "urgent" changes, which is when mistakes are most likely.

### Key ideas

- Validation runs in layers: schema and syntax, policy rules, rendered configuration checks, and a diff against the running configuration.
- A schema defines allowed fields and values for the data.
- The diff against the device shows what a change will really do. Read every removed line.
- Modelling tools such as Batfish answer questions about traffic, access lists and routing from configuration files, without touching devices.
- Labs and simulators let you rehearse risky changes.
- Tests prove only what they check, so add a test after every surprise.

### Key terms

- **Validation**: automatic checks that run before a change is applied.
- **Schema**: the rules for what fields and values data may contain.
- **Network modelling**: analysing configurations in software to predict network behaviour.
- **Batfish**: an open-source network configuration analysis tool.

## Lesson 5: Pipelines and rollback

You now have data, templates, review and tests. Running them by hand in the right order is still a chore that people will do imperfectly, skipping a step on a busy day. A pipeline does it for them. By the end of this lesson you should be able to describe the stages of a network change pipeline, explain why to deploy gradually and verify afterwards, and plan a rollback that uses Git and the device's own features.

### What a pipeline is

A **pipeline** is an ordered set of automated stages that run every time a change is proposed or merged. The idea is called **CI/CD**. Continuous integration (CI) means every change is automatically built and tested as soon as it is submitted. Continuous delivery or deployment (CD) means approved changes are carried to their target automatically. A CI system, such as GitHub Actions, GitLab CI or Jenkins, does the work: it watches the repository, starts a **runner** (a machine that executes the steps) and reports the result back to the pull request.

The pipeline itself is defined in a file in the repository, usually YAML. It lists the stages and the commands each runs. Because it is a file in Git, a change to the pipeline is reviewed like any other change. The effect is that the procedure is no longer in anyone's head. Everyone, including the newest engineer, runs the same steps.

### The usual stages

A pipeline for network changes commonly runs these in order. First it checks out the files and installs the tools. It runs the validation tests of the previous lesson. It renders the configurations and shows the diff against the running state, so that reviewers see the real effect. It then waits for approval if the change needs one. After that it deploys, and finally it verifies. If any stage fails, the pipeline stops and later stages do not run. That is the point: a failed test means the change never reaches a device.

### Deploy gradually

Deploying to every device at once means a mistake reaches every device at once. The safer pattern is a **pilot deployment**: send the change first to a lab, or to one low-risk site, check it, and only then continue to the rest, perhaps in batches. If the pilot fails, one site is affected and not fifty. The pipeline can encode this as stages: deploy to the pilot, verify, and only if the verification passes continue.

Choose the pilot with care. A good pilot site is representative, so that a problem there would also appear elsewhere, yet low-risk, so that a failure there costs little. A small branch with the same switch model and the same design as larger ones is often better than a lab, because it exercises real links and real users. Changes that need a fresh start, such as a new routing design, may deserve a proper lab first and a pilot after that.

### Verify after deploying

Rendering and pushing a configuration does not mean the network works. The last stage should check the result: routing neighbours are up, the gateway answers a ping, the VLAN is present on the trunk. If the checks fail, the pipeline run fails and the change is flagged. A pipeline with no verification stage reports success when the deployment commands were accepted, which proves as little as a clean prompt does after a typed command.

Write the checks as commands the pipeline can run and judge by itself, with a clear pass or fail: the number of established routing neighbours equals the expected number, the default gateway answers a ping, the VLAN appears in the trunk's allowed list. Allow a short wait before the checks, because routing protocols and spanning tree take seconds to settle, and a check run too soon would fail on a healthy network.

### Rollback is planned, not hoped for

Because the intended state is in Git, the previous commit is the previous intended state. To undo a change you **revert** the commit, which creates a new commit that reverses the earlier one, then let the pipeline run again and redeploy. The history stays honest: it shows the change and its reversal. This works well for changes that rendering and pushing can fully undo.

On the device, you have faster options for emergencies. Cisco IOS XE has a configuration archive and `configure replace`, which compares the running configuration with a saved complete file and applies the differences, and can revert on its own if not confirmed in time. Junos has a similar timed commit, `commit confirmed`. The module on change management described these. A pipeline can save the last known good configuration before each deployment, so both routes back exist.

### Credentials and a manual way in

The pipeline must log in to devices, so it needs credentials. Give it its own account with the least rights that do the job, keep the secrets in the CI system's secret store and never in the repository, and make sure everything it does is logged. If the pipeline can do anything to any device, then anyone who can alter the pipeline can do the same.

Finally, plan for the day the pipeline or the source of truth is down during an outage. Keep a documented emergency procedure that lets an engineer change a device by hand. The rules are that it is used only when needed and that the change is written back into Git and the source of truth afterwards, so the repository does not drift from reality.

### In practice

A pipeline definition, in the style of GitHub Actions (details vary by CI system):

```yaml
name: network-change
on: pull_request
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install -r requirements.txt
      - run: pytest
      - run: python render.py --all
```

`on: pull_request` starts the job whenever a pull request is opened or updated. The `actions/checkout` step copies your repository onto the runner, and its README names the current major version, so update the `@v4` tag when you copy this. Each `run` line is a command: install the tools, run the tests, render every configuration. If `pytest` fails, the job stops and the pull request shows a red mark. Merging to `main` triggers a second job, not shown, that deploys to one pilot site, runs verification and, only if it passes, continues to the rest. If verification fails at the pilot, the team reverts the commit:

```bash
git revert <commit-id>
git push origin main
```

`git revert` makes a new commit that undoes the named one, and pushing it triggers the pipeline, which redeploys the previous state.

### Common mistakes

- Deploying to every device at once.
- Having no verification stage, so a bad change reports "success".
- Giving the pipeline full administrator rights and no logging.
- Never testing rollback until a bad day.
- Making emergency manual changes and not updating the source of truth.

### Key ideas

- A pipeline runs the same stages in the same order for every change, and a failing stage stops it.
- CI builds and tests each proposal, and CD carries approved changes to devices.
- The pipeline definition is a file in Git and is reviewed like code.
- Deploy to a pilot first, then verify, then continue.
- The last stage verifies the result, so success means the network works.
- Reverting a commit and re-running the pipeline is the Git rollback. Device features such as `configure replace` with its `time` option are the fast rollback.
- The pipeline account has limited rights and its secrets are kept in a secret store.
- Keep a manual emergency procedure and record its changes afterwards.

### Key terms

- **CI/CD**: automatically testing and delivering changes.
- **Pipeline**: an ordered set of automated stages.
- **Pilot deployment**: sending a change first to a small, low-risk group.
- **Revert**: a new commit that undoes an earlier one.

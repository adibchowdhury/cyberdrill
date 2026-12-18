# Module 74: Network Source of Truth and CI/CD

When a network is managed by hand, the truth about it lives in many places: device configs, spreadsheets, diagrams and people's memories, and they slowly disagree. This module covers keeping one source of truth in structured data, generating configurations from it with templates, reviewing changes in Git, checking them before they reach a device, and delivering them through a pipeline with a way back. Addresses and names are invented examples from private and documentation ranges. Tools such as NetBox, Jinja2, Git and a CI system are named as common examples, and exact features vary by product and version, so check each tool's documentation.

## Lesson 1: IPAM and DCIM as a source of truth

A source of truth is the place you agree is correct. If a config and the source of truth disagree, you treat the config as the one that needs fixing.

### Key ideas
- **IPAM** (IP address management) records prefixes, addresses, VLANs and VRFs, and who uses them. **DCIM** (data center infrastructure management) records sites, racks, devices, interfaces and cables.
- **One record per fact.** A switch's management address is stored once. Configs, monitoring and documentation read it from there instead of each keeping a copy that drifts.
- **Intended state versus actual state.** The source of truth holds the intended state: what the network should look like. The device's running config is the actual state. The gap between them is drift.
- **Structured data, not free text.** Fields such as site, role, VLAN ID and interface name can be validated and queried by programs. A spreadsheet cell reading "vlan 20 or so" cannot.
- **Tools.** NetBox is a widely used open-source tool that combines IPAM and DCIM and offers a REST API. Others exist, and a Git repository of YAML files can serve as a simple source of truth for a small network.
- **Someone must own it.** A source of truth that nobody updates becomes another stale spreadsheet. The change process should update it first, before a device is touched.

### In practice
Ask the source of truth for the facts instead of reading a diagram. A REST query for the switches at one site might look like this (the token is a placeholder):

```bash
curl -s -H "Authorization: Token $NETBOX_TOKEN" \
  "https://netbox.example.net/api/dcim/devices/?site=branch-01&role=access-switch"
```

The reply is JSON listing each device with its name, model, rack and primary IP. A script can use it to build monitoring targets or to decide which devices a change touches.

### Common mistakes
- Keeping facts in several places and updating only one.
- Letting the source of truth fall behind and then trusting it anyway.
- Storing meaning in free text that programs cannot read.
- Updating the device first and the record "later".

### Key terms
- **Source of truth**: the agreed, authoritative record of how the network should be.
- **IPAM**: a record of IP prefixes, addresses and VLANs.
- **DCIM**: a record of sites, racks, devices, interfaces and cabling.
- **Drift**: the difference between intended state and the actual state of a device.

## Lesson 2: Jinja2 templating from data

A template is a configuration with blanks. The data fills the blanks. One template and a data file per device replace many hand-typed configs.

### Key ideas
- **Separate what stays the same from what changes.** The structure of an access-switch config is the same everywhere. Hostname, VLAN list and management address differ.
- **Jinja2 is a template language for Python.** It replaces `{{ variable }}` with a value, repeats text with `{% for %}` and chooses text with `{% if %}`. Ansible uses the same language.
- **Data is plain structured text.** YAML or JSON holds the values for one device, often pulled from the source of truth.
- **Templates need guard rails.** Missing variables should cause an error, not an empty line in a config. In Jinja2, a strict undefined setting (`StrictUndefined`) raises an error on a missing variable.
- **Small, readable templates.** Put repeated pieces, such as an interface block, in a loop and keep logic simple so a colleague can review it.
- **A template is code.** It lives in Git and is reviewed like any other change. A mistake in one template can break every device that uses it.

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

The output is a complete config with VLANs 10 and 20 and the management address filled in. Rendering produces text only: nothing reaches a device until you push it.

### Common mistakes
- Copying a device's config into a template with some values replaced by hand and missing the rest.
- Letting missing variables render as empty text.
- Putting complex logic in the template instead of preparing the data first.
- Treating a template as a one-off file outside version control.

### Key terms
- **Template**: a configuration with placeholders for values.
- **Jinja2**: a template language used by Python programs and Ansible.
- **Rendering**: filling a template with data to produce output.
- **YAML**: a human-readable data format used for variable files.

## Lesson 3: Git workflows, pull requests and peer review for configs

Git records every change to a file, who made it and why. A pull request adds a review step before a change is accepted.

### Key ideas
- **Everything in Git.** Templates, data files and tests live in one repository. The history becomes the change log.
- **Branches isolate work.** A change is made on a branch, not on `main`. `main` always holds what is approved.
- **A pull request is a request to merge.** It shows exactly what lines change, lets reviewers comment, and can run automatic checks before anyone approves.
- **Review the diff, not the whole file.** For configs, a reviewer asks whether the change matches the request, affects only the intended devices and has a rollback.
- **Protect `main`.** Settings on the Git platform can require a review and passing checks before merging, and stop direct pushes.
- **Small changes review better.** A 10-line pull request gets read. A 2,000-line one gets approved without reading.
- **Write useful commit messages.** Say what changed and why, and link the change ticket.
- **Never store secrets in Git.** Passwords, SNMP communities and keys belong in a secrets manager or an encrypted vault, not in files that anyone with repository access can read, including in its history.

### In practice
Add VLAN 30 for guests to a site:

```bash
git checkout -b add-guest-vlan-branch01
# edit data/sw-branch01.yml to add {id: 30, name: GUEST}
git add data/sw-branch01.yml
git commit -m "Add guest VLAN 30 at branch-01 (CHG-1042)"
git push -u origin add-guest-vlan-branch01
```

Then open a pull request. The diff shows one added line. The reviewer confirms VLAN 30 is not already used at that site, that the change ticket exists, and that the automatic checks passed, then approves and merges.

### Common mistakes
- Committing straight to `main` "just this once".
- Approving a pull request without reading the diff.
- Committing passwords or keys, which stay in Git history even after deletion.
- Bundling unrelated changes in one pull request.

### Key terms
- **Branch**: a separate line of work in Git.
- **Pull request**: a request to merge a branch, with review and checks.
- **Commit**: a saved set of changes with a message.
- **Diff**: the lines added and removed by a change.

## Lesson 4: Pre-change validation with modelling and testing tools

Review catches what people notice. Automatic validation catches what they miss, before a device is touched.

### Key ideas
- **Syntax and schema checks.** Confirm the data file is valid YAML and that each field has an allowed type and value, such as a VLAN ID between 1 and 4094.
- **Policy checks.** Encode your rules as tests: no duplicate VLAN IDs on a site, every access port has a description, management addresses sit in the management prefix.
- **Rendered config checks.** Render the config and compare it against the rules, for example that no line allows `telnet`.
- **Diff against the running config.** Fetch the current config and show what would change. A change that should add one VLAN but removes forty lines is wrong, however clean the template looks.
- **Network modelling tools.** Tools such as Batfish build a model from configuration files and answer questions without touching the network: does traffic from VLAN 10 reach the server, would this ACL block the backup, are there duplicate IP addresses.
- **Lab and virtual testing.** Apply the change to a virtual lab or to a simulator that mirrors the real design where possible.
- **Tests cannot prove correctness.** They check what they were written to check. A missing test is a missing safety net, so add one after each surprise.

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

A failing test stops the pull request. For the diff check, compare the rendered config with the saved running config using `diff -u running.cfg rendered.cfg` and read every removed line.

### Common mistakes
- Checking only syntax and assuming a valid file is a safe change.
- Never looking at the diff against the running config.
- Writing tests that always pass.
- Skipping validation for "urgent" changes, which is when mistakes are most likely.

### Key terms
- **Validation**: automatic checks that run before a change is applied.
- **Schema**: the rules for what fields and values data may contain.
- **Network modelling**: analysing configurations in software to predict network behaviour.
- **Batfish**: an open-source network configuration analysis tool.

## Lesson 5: Pipelines and rollback

A pipeline runs the same steps, in the same order, every time a change is proposed or merged. It replaces "run these commands from memory".

### Key ideas
- **CI/CD** means continuous integration (build and test every change) and continuous delivery or deployment (carry approved changes to the target).
- **Typical stages.** Check the files, render configs, run tests, show the diff, wait for approval, deploy, verify. A failing stage stops the pipeline.
- **A pipeline is a runner reading a file.** The pipeline definition, for example a YAML file in the repository, lists the stages and commands. It changes through review like any other code.
- **Deploy gradually.** Push to a lab or one low-risk site first, verify, then continue. A bad change then hurts one site, not every site.
- **Verify after deploying.** The pipeline's last stage runs checks, such as neighbours up and a ping to the gateway, and fails the run if they do not pass.
- **Rollback is a plan, not a hope.** Because configs are in Git, the previous commit is the previous intended state. Reverting the commit and running the pipeline again redeploys it. On the device, a configuration archive or a rollback to a saved config (for example `configure replace` on Cisco IOS XE) can restore the last known good state fast.
- **Credentials.** The pipeline needs access to devices. Give it its own account with limited rights, keep its secrets in the CI system's secret store, and log what it does.
- **Keep a manual way in.** If the pipeline or the source of truth is down, you still need a documented emergency procedure, and its changes must be recorded back afterwards.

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

Merging to `main` triggers a second job that deploys to one pilot site, runs verification and, only if it passes, continues to the rest. If verification fails at the pilot, the team reverts the commit:

```bash
git revert <commit-id>
git push origin main
```

and the pipeline redeploys the previous state.

### Common mistakes
- Deploying to every device at once.
- Having no verification stage, so a bad change reports "success".
- Giving the pipeline full administrator rights and no logging.
- Never testing rollback until a bad day.
- Making emergency manual changes and not updating the source of truth.

### Key terms
- **CI/CD**: automatically testing and delivering changes.
- **Pipeline**: an ordered set of automated stages.
- **Pilot deployment**: sending a change first to a small, low-risk group.
- **Revert**: a new commit that undoes an earlier one.

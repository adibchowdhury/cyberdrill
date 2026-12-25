# Module 56: Infrastructure as Code and Golden Images

A server built by hand, one command at a time, slowly becomes different from its neighbours. Nobody remembers every change, and nobody can rebuild it exactly. Infrastructure as code (IaC) fixes this by describing servers in text files kept in Git, so they can be reviewed, tested and rebuilt on demand. This module covers the immutable server idea, building golden images with Packer and cloud-init, provisioning hosts with Terraform, running Ansible safely in CI, and a GitOps-style flow that ties them together.

## Lesson 1: Immutable versus mutable servers

Picture a company with two web servers, web01 and web02, installed on the same day from the same checklist. Two years later a customer reports an error that happens only on web02. Nobody can say why, because in two years several administrators have patched, tweaked and "temporarily" fixed each machine by hand. This lesson explains why that happens, and a different way of running servers in which it cannot. By the end you should be able to explain the difference between mutable and immutable servers, say what a golden image is, and describe what changes about patching and rollback when servers are replaced instead of repaired.

### How servers drift apart

A **mutable** server is changed in place for its whole life. You log in, install a package, edit a configuration file, restart a service, and move on. This is how most of us first learn to run Linux, and for a single server it works well.

The trouble starts when the same server is changed many times by many people. On web01 an administrator installed a debugging tool and forgot it. On web02 someone raised a timeout in a configuration file while chasing an incident and never wrote it down. A month later a package update was applied to web01 but failed halfway on web02. None of these changes is large, but together they mean the two servers no longer behave alike. This slow divergence is called **configuration drift**.

Drift is expensive for three reasons. Bugs appear on only one server, so they are hard to reproduce. Nobody can rebuild a server exactly if it dies, because the real recipe exists only inside the machine. And auditors or security teams cannot answer a simple question such as "which servers have this package?" without logging in to each one.

### The immutable alternative

An **immutable** server is never changed after it is built. If you need a new package version, a different setting or a security patch, you do not log in and change the running server. You build a new server with the change included and then replace the old one.

To make that practical, every new server is created from a **golden image**: a prepared disk image that already contains the operating system, your hardening, and the software every host needs. Because every host starts from the same image, every host is the same. Drift has nowhere to start, because nobody edits the machines.

A comparison helps to keep the two approaches straight.

| | Mutable server | Immutable server |
| --- | --- | --- |
| How you change it | Log in and edit it | Build a new image and replace it |
| How you patch it | Update packages in place | Build, test and launch a new image |
| Rollback | Undo the changes by hand, if you remember them | Go back to the previous image |
| Two servers of the same role | Slowly become different | Identical by construction |

Pets and cattle is a common way to remember the idea. A pet server has a name, is cared for individually and is nursed back to health when ill. Cattle are numbered, and a sick one is simply replaced. Immutable fleets are cattle.

### Patching and rollback with images

Follow one patch through an immutable fleet. A security fix is released for a library that the web servers use. Instead of updating each server, you rebuild the golden image so that it includes the fix, and you test it on a staging host. Then you launch new web servers from the new image, move traffic to them, and retire the old servers. If the new image turns out to have a problem, rollback is easy: you point the fleet back at the previous image, which you kept.

This works only if a server can be thrown away safely. Immutable does not mean the data vanishes; it means the data must not live on the disposable host. User uploads, databases and logs belong somewhere else, such as a database server, an attached volume or object storage. A web server that holds the only copy of anything is not yet ready to be treated as cattle.

Think about what this does to an incident. When web02 misbehaves in a mutable fleet, the first job is detective work: what is different about this machine? In an immutable fleet the question mostly disappears. You compare the image version it started from, and if the image is the same as the healthy hosts, the cause is not in the server's build. You can delete the sick host and let a fresh one take its place while you investigate from the logs.

### The middle path most teams use

Pure immutability is not always practical. Rebuilding an entire image to change one feature flag every hour would be slow. Many teams therefore combine the two ideas: a golden image provides the base, and a configuration management tool such as Ansible applies the small parts that change often. What matters is the rule underneath both, and the rest of this module builds on it: changes go through code that is stored in Git and reviewed, never through someone logged in as root making edits from memory.

### In practice

- Check whether two servers have drifted by comparing their package lists:

```bash
ssh web01 'rpm -qa | sort' > web01.txt
ssh web02 'rpm -qa | sort' > web02.txt
diff web01.txt web02.txt
```

Each `ssh` command runs `rpm -qa` (list every installed package) on the remote server, sorts the names, and saves them locally. `diff` then prints only the lines that differ. On two identical servers it prints nothing; every line it does print is drift.

- On Debian and Ubuntu use `dpkg-query -W` instead of `rpm -qa`.
- Record which image a host came from, for example in a cloud tag or in `/etc/image-release`, so you can tell which hosts still need replacing after a new image is released.
- Keep a list of what must not be on a golden image: SSH host keys, machine IDs, passwords and API tokens. These are created or injected when each host first boots.

### Common mistakes

- Calling a fleet immutable but still logging in to fix things by hand, which brings drift back.
- Baking secrets, private keys or a fixed `/etc/machine-id` into an image so every clone shares them.
- Forgetting to move data off the host before treating it as disposable.
- Never rebuilding the image, so "golden" becomes a year-old unpatched copy.

### Key ideas

- Mutable servers are changed in place and slowly drift apart.
- Immutable servers are replaced, not modified, and are built from a golden image.
- Patching an immutable fleet means building, testing and launching a new image; rollback means returning to the previous image.
- Data must live outside a disposable host.
- Many teams use a golden image for the base and configuration management for small, frequent changes.

### Key terms

- **Mutable server**: a server that is changed in place after it is built.
- **Immutable server**: a server that is replaced, not modified, when it needs to change.
- **Golden image**: a tested, hardened base image that new hosts are created from.
- **Configuration drift**: the gradual differences that build up between servers meant to be identical.

## Lesson 2: Building images with Packer and cloud-init

A golden image is only useful if you can build it the same way every time, and if one image can still become many different servers. Two tools split that job. Packer builds the image from a written template, so the build is repeatable. cloud-init then configures each new host the first time it boots, so one image can turn into web03, web04 and a database server with different names, keys and settings. By the end of this lesson you should be able to read a Packer template, write a simple cloud-config file, and decide which settings belong in the image and which belong in first-boot configuration.

### What Packer does

Packer is a HashiCorp tool that automates making machine images. You do not click through an installer and then save the result. You write a template, and Packer follows it. The steps are always the same. Packer starts a temporary machine from a base image, such as a plain Ubuntu image. It then runs **provisioners** inside that machine, which are steps that install or configure software and can be shell scripts or Ansible playbooks. When they finish, Packer saves the machine as a new image and deletes the temporary machine.

Templates are written in HCL, HashiCorp's configuration language, in files ending in `.pkr.hcl`. A template has two main parts. A `source` block says what to build and where, using a **builder** plugin such as `amazon-ebs` (an Amazon Machine Image) or `qemu` (a local virtual machine disk). A `build` block names the sources to use and lists the provisioners to run on them. Because the template is a text file, it can be stored in Git, reviewed like code and rebuilt next month when a patch is released.

Three commands cover the normal workflow. `packer init` downloads the plugins the template asks for. `packer validate` checks the template for mistakes without building anything. `packer build` runs the build and produces the image.

### What cloud-init does

An image built by Packer is shared by many hosts, but each host needs its own identity: a hostname, user accounts, SSH keys, and perhaps a token to join a cluster. You cannot bake those into the image, or every clone would be identical in ways that must differ.

**cloud-init** solves this. It is the standard first-boot tool on cloud images. When a host boots for the first time, cloud-init asks the platform for the **user data** that was supplied when the host was created, and applies it once. It can create users, add SSH keys, set the hostname, write files, install packages and run commands.

User data most often uses the `#cloud-config` format, which is YAML. The first line must be exactly `#cloud-config`. Without it, cloud-init does not recognise the file as configuration and may ignore it or treat it as a script.

### Deciding what goes where

The skill in this lesson is the split between image and first boot. A useful rule is to ask how often a setting changes and whether it differs between hosts.

- Put slow, common things in the image: packages, hardening, monitoring agents. Installing them at every boot would be slow and would depend on the network being up.
- Put things that differ per host in cloud-init: the hostname, SSH keys, join tokens and the environment name such as staging or production.

If a hostname change forces you to rebuild an image, you put per-host data in the wrong place. If every boot downloads and installs fifty packages, you did the opposite.

Take the nginx web servers in this module as an example. The nginx package, the hardened SSH configuration and the monitoring agent are the same on every web server, so they go in the image. The hostname `web03`, the `deploy` user's public key and the name of the environment differ per host, so they arrive through cloud-init when the host is created. A new web server is then ready within a minute of booting, and a new image is needed only when the common software changes.

### Cleaning an image before you save it

There is a trap in the last step. The temporary machine Packer used has been running, so it has state that must not be copied to every clone. cloud-init has recorded that it already ran, so it would skip its work on the clones. And `/etc/machine-id`, a unique identifier that systemd and some network software use to recognise a machine, would be identical on every host, so software that relies on it to tell machines apart treats the clones as one.

So the last provisioner cleans up. `cloud-init clean` resets cloud-init so that it runs again on the next boot (adding `--logs` also removes its logs). Truncating `/etc/machine-id` to an empty file makes systemd give each clone its own identifier at boot; the systemd documentation says an image deployed to many machines should have the file empty or missing. `cloud-init clean --machine-id` does the same job for you on systemd hosts, resetting the file so a new ID is generated on the next boot. Also remove anything that identifies the build, such as the build user's SSH keys and shell history.

### In practice

A small Packer template. The exact plugin version and source arguments depend on your cloud or hypervisor, so treat this as a pattern to adapt:

```hcl
packer {
  required_plugins {
    amazon = {
      source  = "github.com/hashicorp/amazon"
      version = ">= 1.3.0"
    }
  }
}

source "amazon-ebs" "base" {
  region        = "us-east-1"
  instance_type = "t3.micro"
  ssh_username  = "ubuntu"
  ami_name      = "golden-ubuntu-{{timestamp}}"
  source_ami_filter {
    filters = {
      name                = "ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"
      virtualization-type = "hvm"
    }
    owners      = ["099720109477"]
    most_recent = true
  }
}

build {
  sources = ["source.amazon-ebs.base"]
  provisioner "shell" {
    inline = [
      "sudo apt-get update",
      "sudo apt-get -y upgrade",
      "sudo cloud-init clean --logs",
      "sudo truncate -s 0 /etc/machine-id"
    ]
  }
}
```

The `source` block asks for the newest Ubuntu 24.04 image published by Canonical (the owner ID in `owners`), starts a small instance from it, and names the result `golden-ubuntu-` followed by a timestamp so every build has a unique name. The `build` block upgrades the packages, then runs the two cleaning commands last.

Build it:

```bash
packer init .
packer validate .
packer build .
```

A cloud-config file passed as user data when a host is created:

```yaml
#cloud-config
hostname: web03
users:
  - name: deploy
    groups: [sudo]
    shell: /bin/bash
    ssh_authorized_keys:
      - ssh-ed25519 AAAA... deploy@example
package_update: true
packages:
  - nginx
runcmd:
  - systemctl enable --now nginx
```

On first boot this sets the hostname to `web03`, creates a `deploy` user in the `sudo` group with an SSH key, refreshes the package index, installs nginx, and then runs the listed command to start nginx and enable it at boot.

On a running host, check what cloud-init did:

```bash
cloud-init status --long
sudo less /var/log/cloud-init-output.log
```

`cloud-init status --long` reports whether it finished and whether it hit errors. The log shows the output of every command it ran, which is where to look when a package failed to install.

### Common mistakes

- Leaving the build user's SSH keys or shell history in the image.
- Putting per-host settings into the image, which forces a rebuild for a hostname change.
- A missing `#cloud-config` first line, so the file is ignored or treated as a script.
- Not cleaning `/etc/machine-id` and cloud-init state, so clones share an identity.
- Using a moving base image such as "latest" without recording which one was used.

### Key ideas

- Packer starts a temporary machine, runs provisioners, saves an image and deletes the machine.
- A template has a `source` block and a `build` block; `packer init`, `validate` and `build` are the normal commands.
- cloud-init applies user data once at first boot to give each host its identity.
- Slow, common work goes in the image; per-host settings go in cloud-init.
- Clean cloud-init state and `/etc/machine-id` before saving an image.

### Key terms

- **Packer**: a HashiCorp tool that builds machine images from templates.
- **Provisioner**: a step inside a Packer build that installs or configures software.
- **cloud-init**: the first-boot configuration tool used by most cloud images.
- **User data**: the data given to a new instance for cloud-init to apply.

## Lesson 3: Terraform basics for Linux hosts

Packer gives you an image, but an image sitting in storage serves nobody. Someone has to create the servers that run it, the network they sit in and the firewall rules that protect them. Doing that by clicking in a cloud console works once and then cannot be repeated, reviewed or undone cleanly. Terraform lets you write those things down as code. By the end of this lesson you should be able to read a small Terraform configuration, run the init, plan and apply cycle, and explain why Terraform keeps a state file and how to protect it.

### Describing the result, not the steps

Terraform is **declarative**. A shell script is a list of steps: do this, then do that. A Terraform file instead says what should exist, such as "three virtual machines of this size from this image", and Terraform works out the steps. It does this by comparing your description with what really exists. If the machines are missing, it creates them. If one has the wrong size, it changes it. If you remove one from the file, it deletes it. OpenTofu is an open-source fork that uses the same files and the same workflow, with the command `tofu`.

Three kinds of building block appear in nearly every configuration. A **provider** is a plugin that knows how to talk to one platform: AWS, Azure, Google Cloud, libvirt, VMware and many others. A **resource** is one thing Terraform creates and manages, such as `aws_instance` for a virtual machine. A **data source** reads something that already exists and is not managed by this code, such as the latest image from a catalogue.

### The init, plan and apply cycle

The working cycle has three commands, and the order matters. `terraform init` prepares the working directory by downloading the providers the code needs. `terraform plan` compares your files with reality and prints what would happen: which resources will be created, changed or destroyed. `terraform apply` carries out the plan.

Read the plan every time. It is your chance to catch a mistake before it costs anything. A line saying a resource will be created is expected. A line saying a production server "must be replaced" is a warning that a change you thought was small, such as a new image ID, will destroy a host and build another. Saving the plan with `-out` and then applying that exact file guarantees you apply what you reviewed, not something that changed in between.

### State: how Terraform remembers

How does Terraform know which real servers belong to your code? It keeps a record called **state**. The state maps each resource in your code to a real object in the platform, so that the next plan can tell the difference between "this server already exists" and "this server is missing".

State matters for two reasons. It can contain sensitive values, such as generated passwords, so it must not be committed to Git. And if two people apply at the same time from their own laptops, each with a private copy of state, they will make conflicting changes. The usual answer is a **remote backend**: state stored in shared, access-controlled storage with locking, so only one apply runs at a time.

### Making configurations reusable

Writing the same block three times is a poor way to build three web servers. **Variables** make code reusable by taking values from outside, such as the image ID that Packer just produced. **Outputs** print values after an apply, such as the servers' IP addresses. The `count` and `for_each` arguments create several similar resources from one block.

Terraform also connects the earlier lessons. The cloud-init file from lesson 2 can be passed to each instance as `user_data`, so a host configures itself on first boot, and the image ID can be a variable that CI fills in with the latest golden image.

Putting these together, the flow for the web servers is: Packer produces an image and reports its ID, you pass that ID to Terraform as the `image_id` variable, and Terraform launches or replaces the hosts. Changing the fleet to a newer image is then a one-line change to a variable, and the plan shows exactly which hosts will be replaced before anything happens.

One command deserves care. `terraform destroy` removes everything the configuration manages. Treat it with the same caution as `rm -rf`, and make sure production state is not reachable from a casual terminal session.

### In practice

A minimal configuration that launches three hosts from a golden image:

```hcl
variable "image_id" {
  type = string
}

resource "aws_instance" "web" {
  count         = 3
  ami           = var.image_id
  instance_type = "t3.micro"
  user_data     = file("${path.module}/cloud-config.yaml")

  tags = {
    Name = "web-${count.index + 1}"
  }
}

output "web_ips" {
  value = aws_instance.web[*].private_ip
}
```

The `variable` block declares an input called `image_id`. The resource creates three instances (`count = 3`), each from that image, each given the cloud-config file as user data and tagged `web-1`, `web-2` and `web-3`. The output prints the private address of every instance after the apply.

Run it:

```bash
terraform init
terraform fmt -check
terraform validate
terraform plan -var image_id=ami-0123456789abcdef0 -out=tfplan
terraform apply tfplan
```

`terraform fmt -check` reports files that are not formatted in the standard style, and `terraform validate` checks the syntax and references without contacting the cloud or reading remote state, which is why it needs `terraform init` to have run first so the providers are installed (`terraform init -backend=false` is enough in a CI job that only validates). The plan is saved to `tfplan`, and `terraform apply tfplan` carries out exactly that plan without asking for confirmation, because passing the saved file counts as approval. Treat `tfplan` as sensitive: it can contain values in cleartext.

Inspect what Terraform manages:

```bash
terraform state list
terraform output web_ips
```

### Common mistakes

- Running `apply` without reading the plan, then discovering it replaced a production server.
- Committing `terraform.tfstate` or `*.tfvars` files that hold secrets to Git.
- Editing resources by hand in the cloud console, so reality no longer matches the code.
- Changing a setting that forces replacement, such as the image ID, without realising the host will be destroyed and recreated.
- Local state shared by several people, which leads to conflicting changes.

### Key ideas

- Terraform is declarative: you describe the end result and it works out the steps.
- Providers talk to platforms, resources are the things created, and data sources read existing things.
- The cycle is `init`, `plan`, `apply`, and the plan must be read before applying.
- State records what Terraform manages. Keep it out of Git and in a remote backend with locking.
- Variables, outputs, `count` and `for_each` make configurations reusable.

### Key terms

- **Terraform**: a tool that creates and changes infrastructure from declarative files.
- **Provider**: a plugin that lets Terraform manage one platform.
- **Plan**: the preview of what Terraform will change.
- **State**: Terraform's record of the real resources it manages.

## Lesson 4: Ansible in CI with linting, Molecule and AWX

Ansible configures hosts after they exist, and you may already have run playbooks from your own laptop. That is fine for learning, but in a team it has problems: nobody reviewed the change, nobody knows which version of the playbook was run, and your SSH keys to every server live on one personal machine. This lesson moves Ansible into a continuous integration pipeline so that every change is tested, reviewed and logged. By the end you should be able to name the checks a pipeline runs on Ansible code, explain what Molecule tests, and describe what AWX adds.

### What CI is and why Ansible needs it

**CI** (continuous integration) means that every time someone pushes a change to Git, a server automatically runs checks on it and reports pass or fail. The idea is to find mistakes minutes after they are made, while the author still remembers the change, and before they reach a real server.

For Ansible the checks come in layers, from cheapest to most thorough. Run the cheap ones first so that a typo fails in seconds and nobody waits ten minutes for a test environment to start only to learn that a colon was missing. Each layer catches a different kind of mistake, which is why teams use all of them rather than choosing one.

1. `ansible-lint` reads playbooks and roles and reports bad practice, such as using `command` where a proper module exists or leaving tasks without names. It is fast and needs no hosts.
2. `ansible-playbook --syntax-check` finds YAML and structural errors without touching any host.
3. Molecule runs the role against a throwaway machine, covered next.
4. `ansible-playbook --check --diff` is a dry run against a real inventory such as staging. `--check` makes Ansible report what it would change without changing it, and `--diff` shows the file changes. Some modules cannot predict their effect in check mode, so treat the result as a guide, not a guarantee.

### Testing a role with Molecule

**Molecule** is the unit test for Ansible roles. It creates a disposable instance, usually a container, applies your role to it, and then runs the role a second time. The second run is the important one. Ansible tasks should be **idempotent**, which means that running them again, once the target state has been reached, changes nothing. A task such as `command: useradd deploy` fails or reports a change on every run, whereas the `user` module reports "ok" the second time. Molecule's idempotence step fails when anything still reports "changed", which catches these problems early. Finally Molecule runs verification checks, such as confirming that a service is listening, and destroys the instance.

### Running playbooks from AWX instead of laptops

**AWX** is the open-source upstream of the controller in Red Hat's Ansible Automation Platform. It runs playbooks for you on a server and adds the things a team needs. It has a web interface and an API, stores credentials so that administrators do not hold SSH keys on their own machines, keeps inventories, and records who launched which job, with what result and what output. It also supports schedules and role-based access, so that a junior administrator can run a restart job without being able to edit the playbook.

The central object is the **job template**. It ties together four things: a project (the Git repository holding the playbooks), an inventory (the hosts), a credential (how to log in) and a playbook to run. Launching the template runs that playbook from the web interface or the API, and the history shows exactly what happened.

Here is how the layers fit one example. Suppose you write a role that installs nginx and deploys a configuration file. Lint might tell you that a task has no name. The syntax check would catch a misplaced indent. Molecule would start a container, apply the role, and prove that a second run changes nothing and that nginx answers on port 80. The dry run against staging would then show that on the real staging servers the role would replace one configuration file and restart nginx. Only after all of that does anything touch production.

It is worth being clear about what these checks cannot do. A container is not identical to your servers, so Molecule can miss a problem that depends on real hardware or on a package repository that only the real servers can reach. Passing the pipeline lowers the risk of a change; it does not remove the need for the staging step.

### Secrets and the pipeline as a whole

None of this works if secrets leak. Keep passwords, tokens and private keys out of the repository. Use Ansible Vault to encrypt secret values, or the secrets store of your CI system or AWX, and let the pipeline supply them when it runs.

A common arrangement puts the pieces together. On every pull request, lint and Molecule run. After merge, a `--check --diff` run against staging shows what would change. After a person approves, a real run on production applies it. Every stage is recorded, and nobody needs to run a playbook by hand.

### In practice

Run the quick checks locally before pushing:

```bash
ansible-lint
ansible-playbook site.yml --syntax-check
ansible-playbook site.yml -i inventories/staging --check --diff
```

The first command lints everything it finds in the current directory. The second parses `site.yml` and exits. The third does a dry run of the playbook against the staging inventory and prints a before-and-after view of each change it would make.

Create and test a role with Molecule (the container driver needs Podman or Docker and the driver plugin installed):

```bash
molecule init scenario default
molecule test
```

`molecule init scenario` creates the test files, and `molecule test` runs the whole sequence: install dependencies, clear any old instance, create, converge (apply the role), idempotence (apply it again), verify and destroy.

A GitHub Actions job that lints and tests on every pull request (other CI systems use the same steps):

```yaml
name: ansible-ci
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install ansible ansible-lint molecule molecule-plugins[docker]
      - run: ansible-lint
      - run: molecule test
```

### Common mistakes

- Treating `--check` as proof a change is safe on a real host.
- Skipping the second Molecule run, so non-idempotent tasks (`command` or `shell` that always report "changed") go unnoticed.
- Storing the Vault password or SSH keys in the repository.
- Letting people keep running playbooks from laptops, which bypasses review and the audit log.
- Pointing a pipeline at production without a staging step.

### Key ideas

- CI runs automatic checks on every change; for Ansible these are lint, syntax check, Molecule and a dry run.
- Molecule applies a role to a throwaway instance and proves it is idempotent.
- `--check --diff` shows what would change, but is a guide rather than a guarantee.
- AWX adds a web interface, stored credentials, job templates, scheduling, access control and a run history.
- Secrets stay out of Git and are injected by Vault or the pipeline.

### Key terms

- **CI (continuous integration)**: automatic checks run on every change to the code.
- **ansible-lint**: a tool that checks Ansible content for errors and bad practice.
- **Molecule**: a framework for testing Ansible roles.
- **Idempotent**: safe to run repeatedly, changing nothing once the target state is reached.
- **AWX**: the open-source web interface and API for running Ansible.

## Lesson 5: A GitOps-style change flow

You now have the parts: Packer builds images, Terraform creates hosts, Ansible configures them, and CI checks the code. The last question is how a change travels through all of them safely. GitOps answers it with a single rule: Git is the source of truth for how the infrastructure should look, and the only way to change the infrastructure is to change Git. By the end of this lesson you should be able to walk a change from a pull request to production, explain how drift is detected, and describe how to roll back.

### Git as the single source of truth

The rule is simple: if it is not in Git, it is not supposed to exist. The repository holds the Packer templates, the Terraform code, the Ansible roles and the inventories. Anyone can read it to learn how production is built, and the Git history shows who changed what and why.

This replaces the old habit of logging in to a server and fixing it. Suppose a web server is short of memory. In the old way, an administrator edits a setting on that one server. In the GitOps way, they change the instance size in the Terraform code and open a pull request. The change is slower by minutes and safer by a wide margin, because it is reviewed, tested and recorded.

### The path of a change

Every change is a **pull request**: a proposal to merge one branch into another, which teammates can review and which triggers automated checks. A typical flow has five steps.

1. An engineer creates a branch and makes the change, for example a new image ID or an Ansible variable.
2. They open a pull request. CI lints the code and validates the Terraform.
3. CI runs `terraform plan` and posts the result on the pull request, so the reviewer sees the real effect of the change, not just the code.
4. A teammate reviews and approves. Rules on the main branch can require this and require passing checks, and limit who may approve changes to production.
5. Merging triggers the pipeline, which applies the change.

Applying from the pipeline and not from a laptop keeps one trusted path to production, with one set of credentials and one audit log.

Why insist on the pipeline and not let a trusted engineer apply from their own machine? Because a laptop has whatever version of the tools happens to be installed, whatever uncommitted edits are in the working directory, and credentials that must be powerful enough to change production. The pipeline always runs the code that was merged, with pinned tool versions, and its credentials never leave the pipeline.

Reviewers matter here as much as the tests. A person reading a plan that says "1 to add, 0 to change, 0 to destroy" can approve with confidence. A plan that says "3 to destroy" on a change described as a small tweak is exactly what a reviewer is there to catch, and it is only visible because the plan was posted on the pull request.

### Environments and promotion

Most teams have more than one environment, such as development, staging and production. They are kept as separate directories, workspaces or branches, each with its own state and variables. A change is applied to development first, then staging, and only then production. The point is to promote the same tested change from one to the next, not to write a new change for each.

The environments differ only in their variables, such as the instance size, the number of hosts and the name tag. The code is shared. That is what makes staging a fair rehearsal: if the new image works there with the same code and the same Ansible roles, you have good reason to expect it to work in production. If staging and production use different code, a pass in staging tells you much less.

### Catching drift and rolling back

Even with these rules, someone will eventually change a server by hand during an emergency. **Drift detection** finds it. On a schedule, for example every night, the pipeline compares reality with the code. For Terraform this is `terraform plan -detailed-exitcode`, which exits with code 0 when nothing would change, 1 on an error, and 2 when changes are pending. A 2 on a night when nobody merged anything means somebody changed something by hand, and it should be investigated and then either committed to Git or undone.

**Rollback** is also a Git operation. If a change causes trouble, you revert the commit and let the pipeline apply the previous state. For image changes, point the hosts back at the previous image. There is one limit: data changes such as database migrations cannot be undone by reverting code, so they need their own rollback plan before they are merged.

Some teams, especially with Kubernetes, use tools such as Argo CD or Flux that watch Git and apply changes continuously. The same idea works for Linux hosts with the pipeline described here.

### In practice

A day-to-day change from start to finish:

```bash
git switch -c bump-web-image
# edit the image ID or Ansible variable
git add -A
git commit -m "Move web hosts to the 2026-12 golden image"
git push -u origin bump-web-image
# open a pull request; CI runs lint, validate and plan; a reviewer approves; merge applies it
```

Roll a bad change back through Git:

```bash
git revert <commit-id>
git push
```

`git revert` adds a new commit that undoes the named one, so the history stays honest, and pushing it starts the pipeline, which applies the earlier state.

A nightly drift check in CI. Exit code 0 means no changes, 1 an error and 2 that changes are pending:

```bash
terraform plan -detailed-exitcode -input=false
echo $?
```

### Common mistakes

- Fixing production by hand "just this once" and not committing the fix, which creates drift that the next apply may overwrite.
- Giving the pipeline far more cloud permissions than it needs.
- Merging without a visible plan, so reviewers approve code they cannot see the effect of.
- One huge repository change that mixes an image build, a network change and an application release, which makes rollback impossible.
- Putting secrets into Git, even in a private repository.

### Key ideas

- If it is not in Git, it is not supposed to exist.
- Every change is a reviewed pull request, checked by CI, with the plan visible, and applied by the pipeline.
- Environments are promoted in order, using the same tested change.
- Drift detection compares reality with code on a schedule; `terraform plan -detailed-exitcode` returns 2 when changes are pending.
- Rollback is a revert in Git, except for data changes, which need their own plan.

### Key terms

- **GitOps**: managing infrastructure through changes to a Git repository that a pipeline applies.
- **Pull request**: a proposed change that is reviewed and tested before it is merged.
- **Drift detection**: a scheduled check that finds differences between the code and reality.
- **Rollback**: returning to a previous known-good state, often by reverting a commit.

# Module 56: Infrastructure as Code and Golden Images

A server built by hand, one command at a time, slowly becomes different from its neighbours. Nobody remembers every change, and nobody can rebuild it exactly. Infrastructure as code (IaC) fixes this by describing servers in text files kept in Git, so they can be reviewed, tested and rebuilt on demand. This module covers the immutable server idea, building golden images with Packer and cloud-init, provisioning hosts with Terraform, running Ansible safely in CI, and a GitOps-style flow that ties them together.

## Lesson 1: Immutable versus mutable servers

A **mutable** server is changed in place for its whole life: patched, tweaked, fixed by hand. An **immutable** server is never changed after it is built. To change it, you build a new one and replace the old one.

### Key ideas
- Mutable servers drift. Over months, two servers that started identical end up with different packages, config edits and forgotten test files. This is called **configuration drift**, and it causes bugs that appear on only one server.
- An immutable server is built from a **golden image**: a prepared disk image with the operating system, hardening and agreed software already in it. Every new host starts from the same image, so every host is the same.
- To patch an immutable fleet you build a new image, test it, launch new hosts from it and retire the old ones. Rollback means going back to the previous image.
- Immutable does not mean stateless for free. Data must live somewhere else, such as a database, an attached volume or object storage, so a host can be thrown away without losing anything.
- Many teams use a middle path: a golden image for the base, then configuration management (Ansible) for the small parts that change often. The key rule is the same: changes go through code, not through someone logged in as root.
- Pets and cattle is a common way to say it. A pet server has a name and is nursed back to health. Cattle are numbered and replaced.

### In practice
- Check whether two servers have drifted by comparing their package lists:

```bash
ssh web01 'rpm -qa | sort' > web01.txt
ssh web02 'rpm -qa | sort' > web02.txt
diff web01.txt web02.txt
```

- On Debian and Ubuntu use `dpkg-query -W` instead of `rpm -qa`.
- Record which image a host came from, for example in a cloud tag or in `/etc/image-release`, so you can tell which hosts still need replacing after a new image is released.
- Keep a list of what must not be on a golden image: SSH host keys, machine IDs, passwords and API tokens. These are created or injected when each host first boots.

### Common mistakes
- Calling a fleet immutable but still logging in to fix things by hand, which brings drift back.
- Baking secrets, private keys or a fixed `/etc/machine-id` into an image so every clone shares them.
- Forgetting to move data off the host before treating it as disposable.
- Never rebuilding the image, so "golden" becomes a year-old unpatched copy.

### Key terms
- **Mutable server**: a server that is changed in place after it is built.
- **Immutable server**: a server that is replaced, not modified, when it needs to change.
- **Golden image**: a tested, hardened base image that new hosts are created from.
- **Configuration drift**: the gradual differences that build up between servers meant to be identical.

## Lesson 2: Building images with Packer and cloud-init

Packer builds a machine image from a template, so the build is repeatable. cloud-init configures each host at first boot, so one image can become many different hosts.

### Key ideas
- **Packer** starts a temporary machine from a base image, runs **provisioners** (shell scripts or Ansible) inside it, then saves the result as a new image and deletes the temporary machine. Templates are written in HCL, with the `.pkr.hcl` extension.
- A Packer template has a `source` block (what to build and where, such as the `amazon-ebs` or `qemu` builder) and a `build` block that lists provisioners. Run `packer init` to download plugins, `packer validate` to check the template and `packer build` to build.
- **cloud-init** is the standard first-boot tool on cloud images. It reads **user data** supplied by the platform and applies it once: creating users, adding SSH keys, setting the hostname, writing files and running commands.
- User data most often uses the `#cloud-config` YAML format. The first line must be exactly `#cloud-config`.
- Split the work: put slow, common things in the image (packages, hardening, agents) and put things that differ per host in cloud-init (hostname, keys, join tokens, environment name).
- Before you save an image, clean it so clones do not share an identity. `cloud-init clean` resets cloud-init so it runs again on the next boot, and truncating `/etc/machine-id` makes systemd create a new one on first boot.

### In practice
- A small Packer template (the exact plugin version and source arguments depend on your cloud or hypervisor):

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

- Build it:

```bash
packer init .
packer validate .
packer build .
```

- A cloud-config file passed as user data:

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

- On a running host, check what cloud-init did:

```bash
cloud-init status --long
sudo less /var/log/cloud-init-output.log
```

### Common mistakes
- Leaving the build user's SSH keys or shell history in the image.
- Putting per-host settings into the image, which forces a rebuild for a hostname change.
- A missing `#cloud-config` first line, so the file is ignored or treated as a script.
- Not cleaning `/etc/machine-id` and cloud-init state, so clones share an identity and may get the same DHCP lease.
- Using a moving base image such as "latest" without recording which one was used.

### Key terms
- **Packer**: a HashiCorp tool that builds machine images from templates.
- **Provisioner**: a step inside a Packer build that installs or configures software.
- **cloud-init**: the first-boot configuration tool used by most cloud images.
- **User data**: the data given to a new instance for cloud-init to apply.

## Lesson 3: Terraform basics for Linux hosts

Packer makes the image. Terraform creates the servers, networks and firewall rules that run it. You describe the end result, and Terraform works out the steps.

### Key ideas
- Terraform is **declarative**. A `.tf` file says what should exist, such as one VM of a given size from a given image, and Terraform compares that to reality and makes the difference. (OpenTofu is an open-source fork that uses the same workflow and the `tofu` command.)
- A **provider** is a plugin that talks to a platform: AWS, Azure, Google Cloud, libvirt, VMware and many others. A **resource** is one thing to create, such as `aws_instance`. A **data source** reads something that already exists, such as the latest image.
- The normal cycle is `terraform init`, `terraform plan`, `terraform apply`. Always read the plan before applying. It lists what will be created, changed or destroyed.
- Terraform records what it manages in **state**. State maps your code to real resources, and can contain sensitive values. Do not commit it to Git. Store it in a remote backend with locking, so two people cannot apply at once.
- **Variables** make code reusable, and **outputs** print values such as an IP address. Use `count` or `for_each` to create several similar hosts.
- Pass the cloud-init user data to the instance, so a host configures itself on first boot.
- `terraform destroy` removes everything the configuration manages. Treat it with the same care as `rm -rf`.

### In practice
- A minimal configuration that launches three hosts from a golden image:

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

- Run it:

```bash
terraform init
terraform fmt -check
terraform validate
terraform plan -var image_id=ami-0123456789abcdef0 -out=tfplan
terraform apply tfplan
```

- Inspect what Terraform manages:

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

### Key terms
- **Terraform**: a tool that creates and changes infrastructure from declarative files.
- **Provider**: a plugin that lets Terraform manage one platform.
- **Plan**: the preview of what Terraform will change.
- **State**: Terraform's record of the real resources it manages.

## Lesson 4: Ansible in CI with linting, Molecule and AWX

Ansible configures hosts after they exist. Running it from a CI system instead of someone's laptop makes every change tested, reviewed and logged.

### Key ideas
- **CI** (continuous integration) runs checks automatically on every change pushed to Git. For Ansible the checks are lint, syntax, a test run and a dry run.
- `ansible-lint` reads playbooks and roles and reports bad practice, such as using `command` where a module exists, or tasks without names. Run it first because it is fast.
- `ansible-playbook --syntax-check` finds YAML and structure errors without touching any host.
- **Molecule** tests a role by creating a throwaway instance (often a container), running the role, running it again to prove it is **idempotent** (the second run changes nothing), and then running verification checks. It is the unit test for roles.
- `ansible-playbook --check --diff` is a dry run that shows what would change. Some modules cannot predict their effect in check mode, so treat it as a guide, not a guarantee.
- **AWX** is the open-source upstream of Red Hat's Ansible Automation Platform controller. It adds a web interface and API, stored credentials, inventories, job templates, schedules, role-based access and a log of every run. Administrators no longer need to hold SSH keys on their own machines.
- Keep secrets out of the repository. Use Ansible Vault or the secrets store of your CI or AWX, and let the pipeline inject them.
- A common pipeline: lint and Molecule on every pull request, a `--check --diff` against staging after merge, and a real run on production after approval.

### In practice
- Run the quick checks locally before pushing:

```bash
ansible-lint
ansible-playbook site.yml --syntax-check
ansible-playbook site.yml -i inventories/staging --check --diff
```

- Create and test a role with Molecule (the container driver needs Podman or Docker and the driver plugin installed):

```bash
molecule init scenario default
molecule test
```

- A GitHub Actions job that lints and tests on every pull request (other CI systems use the same steps):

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

- In AWX, a **job template** ties together a project (the Git repository), an inventory, a credential and a playbook. Teams then launch the job from the web interface or API instead of running the playbook by hand.

### Common mistakes
- Treating `--check` as proof a change is safe on a real host.
- Skipping the second Molecule run, so non-idempotent tasks (`command` or `shell` that always report "changed") go unnoticed.
- Storing the Vault password or SSH keys in the repository.
- Letting people keep running playbooks from laptops, which bypasses review and the audit log.
- Pointing a pipeline at production without a staging step.

### Key terms
- **CI (continuous integration)**: automatic checks run on every change to the code.
- **ansible-lint**: a tool that checks Ansible content for errors and bad practice.
- **Molecule**: a framework for testing Ansible roles.
- **Idempotent**: safe to run repeatedly, changing nothing once the target state is reached.
- **AWX**: the open-source web interface and API for running Ansible.

## Lesson 5: A GitOps-style change flow

GitOps uses Git as the single source of truth for how the infrastructure should look. A change is a pull request, and the pipeline applies it after review. Nobody changes servers directly.

### Key ideas
- The rule is simple: if it is not in Git, it is not supposed to exist. The repository holds the Packer templates, Terraform code, Ansible roles and inventories.
- Every change goes through a **pull request**. A teammate reviews it, automated checks run, and the change is merged only when both are happy. The Git history becomes the audit trail of who changed what and why.
- A typical flow: a change is proposed, CI lints and validates it, Terraform shows its plan as a comment, a person approves, and merge triggers the apply. Applying from the pipeline, not from a laptop, keeps one trusted path.
- **Environments** such as dev, staging and production are separate directories, workspaces or branches with their own state and variables. Promote the same tested change from one to the next.
- **Drift detection** compares reality to the code on a schedule, for example a nightly `terraform plan -detailed-exitcode`, which exits with code 2 when changes are pending. Any difference means someone changed something by hand and should be investigated.
- **Rollback** is a Git operation: revert the commit and let the pipeline apply the previous state. For image changes, point hosts back at the previous image. Data changes such as database migrations need their own plan because they cannot be undone by reverting code.
- Protect the main branch: require reviews and passing checks, and limit who can approve production changes. In Kubernetes-based GitOps, tools such as Argo CD or Flux watch Git and apply it continuously; the same idea works for Linux hosts with a pipeline.

### In practice
- A day-to-day change from start to finish:

```bash
git switch -c bump-web-image
# edit the image ID or Ansible variable
git add -A
git commit -m "Move web hosts to the 2026-12 golden image"
git push -u origin bump-web-image
# open a pull request; CI runs lint, validate and plan; a reviewer approves; merge applies it
```

- Roll a bad change back through Git:

```bash
git revert <commit-id>
git push
```

- A nightly drift check in CI. Exit code 0 means no changes, 1 an error and 2 that changes are pending:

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

### Key terms
- **GitOps**: managing infrastructure through changes to a Git repository that a pipeline applies.
- **Pull request**: a proposed change that is reviewed and tested before it is merged.
- **Drift detection**: a scheduled check that finds differences between the code and reality.
- **Rollback**: returning to a previous known-good state, often by reverting a commit.

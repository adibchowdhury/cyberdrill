# Module 62: Linux in the Cloud

Most new Linux servers today are cloud instances, not boxes in a rack. You still do the same job: patch them, lock them down and keep them running. What changes is how a server is created, how you log in the first time, and who pays for it. This module covers cloud service models, launching an instance, configuring it on first boot with cloud-init, controlling access with key pairs and security groups, and keeping costs and lifecycle under control. Command examples use AWS because it is the most common, and the ideas carry over to Azure and Google Cloud.

## Lesson 1: Cloud models and Linux

A cloud provider rents you computing power by the hour. How much of the stack you manage depends on the model you choose.

### Key ideas
- **IaaS** (infrastructure as a service) gives you virtual machines, disks and networks. You manage the operating system and everything above it. A Linux instance is IaaS.
- **PaaS** (platform as a service) runs your code or database and manages the operating system for you. **SaaS** (software as a service) is a finished application.
- The **shared responsibility model** splits the work. The provider secures the physical data centre, the hardware and the hypervisor. You secure the guest operating system, patches, accounts, firewall rules, data and keys.
- A cloud **instance** is a virtual machine built from an **image**. It gets a private IP address inside a virtual network, and optionally a public one.
- Instances are meant to be **disposable**. If one is broken, a common fix is to launch a new one from the same image and configuration, not to repair it by hand.
- Each provider has its own names. An AWS instance, an Azure virtual machine and a Google Compute Engine instance are the same idea. The Linux skills from earlier modules apply unchanged.

### In practice
- On a new instance, confirm what you are running and where:

```bash
cat /etc/os-release
uname -r
lscpu | head -n 5
free -h
```

- Many images ship with the provider's agent and `cloud-init` already installed. Check with `systemctl status cloud-init` and `cloud-init --version`.
- Install a command-line client to work with the provider, such as the AWS CLI (`aws --version`) or the Azure CLI (`az version`). Configure credentials with `aws configure` or `az login`.

### Common mistakes
- Assuming the provider patches the guest operating system. On IaaS, that is your job.
- Treating cloud servers like pets: logging in and making hand-made changes that nobody records, so the server cannot be rebuilt.
- Leaving access keys for the provider's API in shell history or in files in a Git repository.

### Key terms
- **IaaS**: rented virtual infrastructure; you manage the guest operating system.
- **Shared responsibility model**: the split between what the provider and the customer secure.
- **Instance**: a running virtual machine in the cloud.
- **Image**: a template that an instance is created from.

## Lesson 2: Launching an instance

Launching an instance means choosing an image, a size, a network, a key and a firewall, then letting the provider start it.

### Key ideas
- An **image** is a disk template. On AWS it is an **AMI**. Pick one from a trusted publisher, such as the distribution's official images, and check its architecture (x86_64 or arm64) matches the instance type.
- An **instance type** sets the number of virtual CPUs and the memory, for example `t3.micro`. Start small and resize later. Resizing usually needs a stop and start.
- The **root volume** is the instance's system disk. Extra volumes can be attached and then handled like any block device with `lsblk`, `mkfs` and `mount`.
- A **key pair** or other login method must be chosen at launch time. Official Linux images usually allow only key-based SSH.
- The default login user depends on the image: commonly `ubuntu` on Ubuntu, `debian` on Debian, `ec2-user` on Amazon Linux and `cloud-user` or `ec2-user` on RHEL images. Check the image's documentation.
- **Tags** are labels such as `Name`, `Owner` and `Project`. They make resources easy to find, and to charge back to a team.

### In practice
- A launch with the AWS CLI. The image, key and group identifiers here are placeholders for your own:

```bash
aws ec2 run-instances \
  --image-id ami-0123456789abcdef0 \
  --instance-type t3.micro \
  --key-name office-key \
  --security-group-ids sg-0123456789abcdef0 \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=web-test}]' \
  --count 1
```

- Check its state and find its address:

```bash
aws ec2 describe-instances \
  --filters "Name=tag:Name,Values=web-test" \
  --query 'Reservations[].Instances[].[InstanceId,State.Name,PublicIpAddress]' \
  --output table
```

- Log in once the state is `running`: `ssh -i ~/.ssh/office-key.pem ubuntu@<public-ip>`. The first connection asks you to confirm the host key.

### Common mistakes
- Picking an image for the wrong architecture, so the instance type is rejected or the launch fails.
- Using the wrong default username and getting `Permission denied (publickey)`.
- Launching in the wrong region, then not finding the instance later because the console shows only one region at a time.
- Choosing a large instance "just in case" and paying for it all month.

### Key terms
- **AMI**: an Amazon Machine Image, the template for an AWS instance.
- **Instance type**: the size of an instance: virtual CPUs and memory.
- **Root volume**: the disk the operating system boots from.
- **Tag**: a name and value label attached to a cloud resource.

## Lesson 3: cloud-init

cloud-init is the standard tool that configures a cloud instance the first time it boots, so you do not have to log in and set it up by hand.

### Key ideas
- On first boot, cloud-init reads the instance's **user data**, which you supply at launch, and the provider's **metadata**. It then sets the hostname, creates users, installs SSH keys, installs packages and runs commands.
- The most common user data format is **cloud-config**: a YAML file whose first line must be exactly `#cloud-config`. A user data script starting with `#!/bin/bash` also works, and runs as root.
- Common cloud-config keys: `package_update`, `package_upgrade`, `packages`, `users`, `write_files` and `runcmd`.
- Most modules run once per instance. `runcmd` runs only on the first boot of an instance, not on every reboot.
- User data is not secret. Anyone who can log in to the instance can read it, and it can appear in logs. Never put passwords or private keys in it.
- cloud-init writes its logs to `/var/log/cloud-init.log` and the output of your commands to `/var/log/cloud-init-output.log`.

### In practice
- A small cloud-config that updates the system, installs a web server, adds an admin user and starts the service:

```yaml
#cloud-config
package_update: true
packages:
  - nginx
users:
  - name: admin
    groups: sudo
    shell: /bin/bash
    sudo: ALL=(ALL) NOPASSWD:ALL
    ssh_authorized_keys:
      - ssh-ed25519 AAAA...example admin@office
runcmd:
  - systemctl enable --now nginx
```

- The `sudo` group name suits Debian and Ubuntu. Use `wheel` on RHEL family systems.
- Pass it at launch with `--user-data file://cloud-init.yaml` on the `aws ec2 run-instances` command.
- Check the file before launching: `cloud-init schema --config-file cloud-init.yaml`.
- After launch, check progress and troubleshoot on the instance:

```bash
cloud-init status --wait
sudo less /var/log/cloud-init-output.log
```

### Common mistakes
- Leaving out the first line `#cloud-config`, or indenting the YAML with tabs. cloud-init then ignores or rejects the file.
- Expecting changes to the user data to apply to an instance that already booted. It is read at first boot; to test again you must launch a new instance.
- Putting secrets in user data.
- Not reading `/var/log/cloud-init-output.log` when a package or command silently failed.

### Key terms
- **cloud-init**: the tool that configures a cloud instance on first boot.
- **User data**: the script or configuration you pass to an instance at launch.
- **cloud-config**: cloud-init's YAML configuration format.
- **Metadata service**: the provider's internal service that tells an instance about itself.

## Lesson 4: Access and security groups

A new instance is only as safe as who can reach it and who can log in. Two things control that: key pairs for authentication, and security groups for network access.

### Key ideas
- A **key pair** is a public key and a private key. The cloud puts the public key on the instance, and you keep the private key. Generate your own with `ssh-keygen -t ed25519` and upload only the public half, so the provider never sees the private one.
- The private key file must be readable only by you. `ssh` refuses to use it otherwise, so run `chmod 600` on it.
- A **security group** is a virtual firewall attached to an instance. On AWS it only has allow rules, blocks all inbound traffic that is not allowed, and is **stateful**: replies to allowed traffic come back automatically. By default all outbound traffic is allowed.
- A rule has a protocol, a port and a source. Give a specific CIDR range, such as the office's public network, instead of `0.0.0.0/0` (the whole internet).
- Do not open management ports like SSH (22) to the world. Attackers scan the internet for them constantly. Azure uses a similar idea called a network security group, which also has deny rules and priorities.
- The **metadata service** at `169.254.169.254` gives an instance its own details, including temporary credentials for any role attached to it. Newer AWS instances should require the token-based version, IMDSv2.
- Give an instance only the permissions it needs, using an attached role and not stored access keys.

### In practice
- Create a key pair from your own key, then a group that allows SSH only from the office. `203.0.113.0/24` stands in for the office's real public range:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/office-key -C office
aws ec2 import-key-pair --key-name office-key \
  --public-key-material fileb://~/.ssh/office-key.pub

aws ec2 create-security-group --group-name ssh-office \
  --description "SSH from the office" --vpc-id vpc-0123456789abcdef0
aws ec2 authorize-security-group-ingress --group-id sg-0123456789abcdef0 \
  --protocol tcp --port 22 --cidr 203.0.113.0/24
```

- Log in with `ssh -i ~/.ssh/office-key ubuntu@<public-ip>`. From outside the allowed range the connection simply times out.
- From the instance, query the metadata service using IMDSv2, which needs a token first:

```bash
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/instance-id
```

- The instance should still have its own host firewall and `sshd` hardening from the earlier modules. A security group is one layer, not the only one.

### Common mistakes
- Opening port 22 to `0.0.0.0/0` to "get it working", and leaving it open.
- Uploading or sharing the private key, or losing it. Without it you cannot log in with that key pair.
- Forgetting that a time-out means a blocked network path (security group or routing), while `Permission denied` means the network works and the key or username is wrong.
- Letting the office's public IP change and then being locked out. A home or office address may not be fixed.

### Key terms
- **Key pair**: a matching public and private key used for login.
- **Security group**: a stateful virtual firewall for cloud instances.
- **CIDR**: the way an address range is written, such as `203.0.113.0/24`.
- **IMDSv2**: the token-based version of the AWS metadata service.

## Lesson 5: Cost and lifecycle

Cloud servers bill while they exist. A good administrator knows what each state costs and cleans up what is no longer needed.

### Key ideas
- An instance moves through states: **pending**, **running**, **stopping**, **stopped**, and **terminated**. You can **reboot** a running instance too.
- A **stopped** instance does not charge for compute, but its attached disks still cost money, and its public IP address may change when it starts again. A **terminated** instance is deleted, and its root volume is deleted too unless you set otherwise.
- On-demand pricing charges for the time an instance runs. Commitments (reserved instances or savings plans) cost less for steady loads, and spot capacity is cheaper but can be taken back by the provider.
- Cost also comes from storage, snapshots, data transferred out to the internet, and unused addresses. These carry on after you forget a test server.
- **Snapshots** and custom images let you save a state and rebuild the same server. Back up data you cannot recreate; terminating an instance cannot be undone.
- Use tags, budgets and billing alerts to see who is spending what, and to be warned early.

### In practice
- Control the lifecycle from the command line:

```bash
aws ec2 stop-instances --instance-ids i-0123456789abcdef0
aws ec2 start-instances --instance-ids i-0123456789abcdef0
aws ec2 terminate-instances --instance-ids i-0123456789abcdef0
```

- Take a snapshot of a volume before a risky change:

```bash
aws ec2 create-snapshot --volume-id vol-0123456789abcdef0 \
  --description "before upgrade"
```

- After testing, confirm nothing is left running or attached: `aws ec2 describe-instances`, `aws ec2 describe-volumes` and `aws ec2 describe-addresses`. Delete the test security group and key pair if they are not needed.

### Common mistakes
- Leaving test instances running over a weekend, or stopping them and forgetting that the disks still cost money.
- Terminating the wrong instance because nothing was tagged. Check the instance ID and name first.
- Deleting an instance that held the only copy of data.
- Not setting a budget alert, and finding out about the cost from the bill.

### Key terms
- **Stopped**: an instance that is off, with its disks kept.
- **Terminated**: an instance that is deleted and cannot be recovered.
- **Snapshot**: a point-in-time copy of a volume.
- **Spot instance**: spare capacity sold at a lower price that the provider can reclaim.

## Lesson 6: Instance metadata, IAM roles and rescuing an unbootable cloud VM

Every cloud instance can ask a local service who it is and what it may do, and that same service can leak secrets if you are careless. When an instance will not boot, you cannot log in, so you fix its disk from another instance.

### Key ideas
- The **instance metadata service** (IMDS) answers on the link-local address `169.254.169.254`, reachable only from inside the instance. It returns the instance ID, region, network settings, user data and, when a role is attached, temporary credentials.
- An **instance role** (AWS IAM role, Azure managed identity) gives the instance its own permissions, so no access keys are stored on disk. The credentials are short-lived and rotate automatically.
- AWS offers IMDSv1 (a plain GET) and IMDSv2, which needs a session token obtained with a PUT request first. IMDSv2 defeats many server-side request forgery (SSRF) attacks, where a flaw in a web application tricks the server into fetching a URL for an attacker. Require IMDSv2 on new instances.
- Azure's metadata service needs the header `Metadata: true` and rejects requests that carry a forwarding header. Google Cloud needs `Metadata-Flavor: Google`.
- Give a role only the permissions the workload needs. An instance that can do everything turns one application bug into an account compromise.
- An instance that fails at boot, often from a bad `/etc/fstab` line or a broken kernel update, cannot be reached with SSH. The standard rescue is to stop it, attach its root disk to a healthy instance as a second disk, repair the files, and put the disk back.
- Some providers also offer a serial console, which shows boot messages and can give a login prompt without networking.

### In practice
- Read metadata on AWS with IMDSv2:

```bash
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 300")
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/instance-id
```

- Read instance details on Azure:

```bash
curl -s -H "Metadata: true" \
  "http://169.254.169.254/metadata/instance?api-version=2021-02-01"
```

- Require IMDSv2 and limit the hop count so containers on the instance cannot reach it (replace the placeholder ID):

```bash
aws ec2 modify-instance-metadata-options --instance-id i-0123456789abcdef0 \
  --http-tokens required --http-put-response-hop-limit 1
```

- Rescue an unbootable VM: stop it, detach the root volume, attach it to a rescue instance, then on the rescue instance:

```bash
lsblk
sudo mount /dev/xvdf1 /mnt
sudo nano /mnt/etc/fstab     # add nofail to a bad non-root entry
sudo umount /mnt
```

Then detach the volume, reattach it to the original instance as its root device, and start it. Device names differ by instance type.

### Common mistakes
- Storing long-lived access keys on an instance that could use a role.
- Leaving IMDSv1 enabled on an instance that runs a web application that fetches URLs.
- Attaching a role with broad permissions "to make it work".
- Mounting a cloned root volume on a rescue instance that has the same filesystem UUID, so the mount fails or the wrong disk is touched. Check with `lsblk -f`.
- Forgetting `nofail` on data disks in `/etc/fstab`, so a missing disk stops the boot.

### Key terms
- **IMDS**: the metadata service at `169.254.169.254`.
- **Instance role / managed identity**: permissions attached to an instance instead of stored keys.
- **IMDSv2**: the AWS token-based version of the metadata service.
- **SSRF**: tricking a server into making requests for an attacker.
- **Rescue instance**: a healthy instance used to repair another instance's disk.

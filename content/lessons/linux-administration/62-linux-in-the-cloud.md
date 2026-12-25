# Module 62: Linux in the Cloud

Most new Linux servers today are cloud instances, not boxes in a rack. You still do the same job: patch them, lock them down and keep them running. What changes is how a server is created, how you log in the first time, who owns which part of its security, and how it is billed. This module follows one example from start to finish: a small team needs a web server for a test site, and you build it in the cloud. Along the way you will learn the cloud service models, how to launch an instance, how cloud-init configures it on first boot, how key pairs and security groups control access, how to keep costs and lifecycle under control, and how an instance learns about itself and gets rescued when it will not boot. Command examples use AWS because it is the most common, and the ideas carry over to Azure and Google Cloud.

## Lesson 1: Cloud models and Linux

Until now every server in this path was a machine you could picture: a physical computer, or a virtual machine you created yourself with KVM in the virtualisation module. A cloud provider does the same thing at enormous scale and rents it to you by the hour. This lesson explains what you are really renting, how much of the work stays with you, and why cloud servers are treated differently from the servers you have managed so far.

### What a cloud instance is

A cloud provider such as Amazon Web Services (AWS), Microsoft Azure or Google Cloud runs huge data centres full of physical servers. On each physical server runs a **hypervisor**, the software you met in the KVM module, which divides the machine into many virtual machines. When you ask the provider for a Linux server, nobody carries a computer to a rack. The provider's software picks a physical host with spare capacity, starts a virtual machine there, and hands you its address. A running virtual machine in the cloud is called an **instance**. AWS and Google Cloud call it an instance; Azure calls it a virtual machine. It is the same idea with different names.

An instance does not start from an empty disk. It starts from an **image**, a template of a disk that already contains an installed operating system. The provider and the distributions publish images for Ubuntu, Debian, Red Hat Enterprise Linux and others, so a fresh server takes about a minute instead of the half hour of an installer. Every instance sits inside a **virtual network** that the provider creates for you, gets a private IP address in it and, if you ask, a public one.

### How much of the stack is yours

Providers sell the same computing power at different levels of service, and the level decides how much work you keep.

| Model | You rent | You manage | Example |
| --- | --- | --- | --- |
| IaaS (infrastructure as a service) | Virtual machines, disks and networks | The operating system and everything above it | An AWS EC2 instance running Ubuntu |
| PaaS (platform as a service) | A place to run your code or a database | Your application and its data | A managed database service |
| SaaS (software as a service) | A finished application | Your accounts and your data | Web email |

A Linux instance is IaaS. That means everything from the operating system upward is yours: installing updates, creating users, configuring the firewall, running the application. The provider keeps the building, the power, the hardware and the hypervisor working. Many beginners assume that "the cloud" patches their server. It does not. If you launch an Ubuntu image and never run an update, it stays as vulnerable as an unpatched server in your own office.

This division is called the **shared responsibility model**. The provider is responsible for security of the cloud, meaning the data centre, the hardware and the hypervisor. You are responsible for security in the cloud: the guest operating system, its patches, accounts, firewall rules, your data and your keys. Every module about patching, SSH hardening and firewalls earlier in this path still applies on an instance without change.

### Servers as disposable things

On your own hardware, a server is expensive and slow to replace, so administrators nurse each one for years and fix it by hand when it breaks. In the cloud a new server costs a few cents an hour and starts in a minute. That changes the habit. Instead of logging in and repairing a broken instance, a common fix is to launch a new one from the same image and the same configuration, and delete the old one. People describe this as the difference between treating servers as pets, each named and cared for, and as cattle, interchangeable and replaced.

This only works if a server can be rebuilt without anyone remembering what was done to it. A web server that was set up by hand, with a few edits to configuration files that nobody wrote down, cannot be rebuilt, so it has to be repaired and its history is lost. The rest of this module is about avoiding that trap: put the configuration in a file (lesson 3), keep the data separate from the instance (lesson 5), and give the instance a role instead of stored passwords (lesson 6). The golden-image module showed the same idea from the infrastructure-as-code side.

### What stays the same

Underneath the provider's console, an instance is an ordinary Linux machine. Once you are logged in, `systemctl`, `apt` or `dnf`, `journalctl`, `ss` and everything else behave as they do anywhere. The skills you already have apply; what is new is the surrounding tooling, such as the provider's command-line client, the way you first log in, and billing. Nothing in the guest tells you that you are in the cloud except small clues, such as the provider's name in `/sys/class/dmi/id/` and the presence of cloud-init, so a problem like a full disk or a failing service is diagnosed exactly as before. The cloud adds a second place to look, the provider's console and logs, for faults that happen outside the machine, such as a blocked port or a volume that failed to attach.

### In practice

- Your team asks for a test web server. You decide it is IaaS, so you also own its updates. You add "apply updates monthly" to the team's checklist before the server exists.
- On a newly created instance you confirm what you actually got, rather than trusting the name of the image:

```bash
cat /etc/os-release
uname -r
lscpu | head -n 5
free -h
```

`/etc/os-release` names the distribution and version, `uname -r` the kernel, `lscpu` the CPU model and `free -h` the memory in readable units. Compare them with what you ordered.

- Most official images ship with the provider's agent and `cloud-init` already installed. `systemctl status cloud-init` and `cloud-init --version` confirm it.
- To work with the provider from a terminal you install its command-line client and sign in: `aws --version` and `aws configure` for AWS, `az version` and `az login` for Azure.

### Common mistakes

- Assuming the provider patches the guest operating system. On IaaS, that is your job.
- Treating cloud servers like pets: logging in and making hand-made changes that nobody records, so the server cannot be rebuilt.
- Leaving access keys for the provider's API in shell history or in files in a Git repository.

### Key ideas
- A cloud instance is a virtual machine started from an image on the provider's hardware, with a private address inside a virtual network.
- IaaS leaves you the operating system and above; PaaS and SaaS move more of the work to the provider.
- Under the shared responsibility model, the provider secures the data centre and hypervisor, and you secure the guest system, data, accounts, firewall rules and keys.
- Instances are disposable, which works only when their configuration is recorded and can be repeated.

### Key terms
- **IaaS**: rented virtual infrastructure; you manage the guest operating system.
- **Hypervisor**: the software that divides a physical server into virtual machines.
- **Shared responsibility model**: the split between what the provider and the customer secure.
- **Instance**: a running virtual machine in the cloud.
- **Image**: a template that an instance is created from.

## Lesson 2: Launching an instance

Launching an instance means answering a short list of questions: what should it run, how big should it be, where does it sit on the network, how will you log in and what traffic may reach it. A provider will not guess any of these for you, and a wrong answer shows up later as a launch that fails, a login that is refused or a bill that is too high. This lesson walks through each choice for the test web server and then launches it from the command line.

### Choosing the image

The first choice is the image. On AWS an image is an **AMI** (Amazon Machine Image) and has an identifier such as `ami-0123456789abcdef0`. Identifiers differ by region, so the same Ubuntu release has a different AMI ID in each region. Use images published by the distribution's official account or the provider's marketplace entry, not an unknown publisher, because the image is the starting point of everything on the server. A tampered image gives an attacker control from the first second.

Also check the processor architecture. Most instance types use x86_64, but providers also sell cheaper ARM processors, called `arm64` or `aarch64`. An image built for one architecture will not run on the other, so the launch fails or the instance type is rejected if they do not match.

### Choosing the size

The **instance type** sets the number of virtual CPUs and the amount of memory, for example `t3.micro`, which has two virtual CPUs and 1 GiB of memory. For a test web server a small type is enough. Start small: you can change the type later, and the change usually needs a stop and a start, so you lose a minute of availability and not a rebuild. Choosing a large type "just in case" is the most common reason for a surprising bill.

The instance has a **root volume**, the virtual disk the operating system boots from. It is a network-attached disk that the provider keeps independent of the instance. You can add more volumes and attach them. Inside the instance they appear as ordinary block devices, so `lsblk`, `mkfs` and `mount` from the filesystem module work on them as usual.

### Choosing how to log in

You must say how you will log in at launch time, because official Linux images normally allow only key-based SSH and have no password. On AWS you choose a **key pair**: the provider installs the public half on the instance and you keep the private half. Lesson 4 covers creating one.

Which user name do you log in with? That depends on the image, and a wrong guess gives `Permission denied (publickey)`. Ubuntu images use `ubuntu`, Amazon Linux and RHEL images on AWS use `ec2-user`, and Debian images use `admin`. Azure asks you to choose the administrator name when you create the machine. When in doubt, read the image's documentation.

### Choosing the network and the firewall

The instance must be placed in a virtual network and attached to a **security group**, which is the provider's firewall in front of the instance. The group decides which ports are open and to whom. Lesson 4 covers rules. At launch you simply name an existing group. Create the group first, as lesson 4 shows, because an instance launched into a default group may be reachable by other machines in the same network and may not allow your own SSH at all. It is easier to decide who may connect before the server exists than to remember it afterwards.

### Labelling the instance with tags

A **tag** is a name and value pair attached to a cloud resource, such as `Name=web-test` or `Owner=helpdesk`. Tags cost nothing and make an account of fifty instances readable: you can find all resources of one project and charge them back to one team. Add them at launch, because adding them later is the step people forget. Agree a small set of tag names in the team, such as `Name`, `Owner` and `Project`, and use the same spelling every time, since `owner` and `Owner` are different tags and break filters and cost reports.

### Launching and checking

Put the choices into one command. The identifiers below are placeholders for your own:

```bash
aws ec2 run-instances \
  --image-id ami-0123456789abcdef0 \
  --instance-type t3.micro \
  --key-name office-key \
  --security-group-ids sg-0123456789abcdef0 \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=web-test}]' \
  --count 1
```

`aws ec2 run-instances` asks the provider to create instances. Each option is one of the choices above, and `--count 1` asks for a single instance. The command returns a block of details including an instance ID that starts with `i-`. The instance starts in the `pending` state and moves to `running` after a short time. To follow it, list instances with a filter on the tag and ask only for the fields you need:

```bash
aws ec2 describe-instances \
  --filters "Name=tag:Name,Values=web-test" \
  --query 'Reservations[].Instances[].[InstanceId,State.Name,PublicIpAddress]' \
  --output table
```

`--filters` limits the list to instances whose `Name` tag is `web-test`, and `--query` trims the large output to three columns: the ID, the state and the public address. Once the state is `running`, log in with `ssh -i ~/.ssh/office-key.pem ubuntu@<public-ip>`, replacing the placeholder with the address shown. On the first connection `ssh` asks you to confirm the host key.

Remember that the console and the command line work in one region at a time. If you launch in one region and look in another, the instance seems to have vanished.

### In practice

- Your launch is rejected with an error about the instance type and the image. You compare the architecture of the AMI with the type, find an ARM image on an x86 type, and relaunch with the matching image.
- You can see the instance is `running` but `ssh` says `Permission denied (publickey)`. The network clearly works, because the server answered. You check the user name for the image and the key file, and try `ubuntu` instead of `ec2-user`.
- A colleague asks which of the account's instances is the web test. You filter by the `Name` tag in one command, which would have been guesswork without tags.

### Common mistakes

- Picking an image for the wrong architecture, so the instance type is rejected or the launch fails.
- Using the wrong default username and getting `Permission denied (publickey)`.
- Launching in the wrong region, then not finding the instance later because the console shows only one region at a time.
- Choosing a large instance "just in case" and paying for it all month.

### Key ideas
- A launch needs an image, an instance type, a network with a security group, a login method and ideally tags.
- The image's architecture must match the instance type, and the login user name depends on the image.
- A small type is enough to start; resizing later usually means a stop and start.
- `aws ec2 run-instances` launches, and `aws ec2 describe-instances` with `--filters` and `--query` finds the result.
- The state moves from `pending` to `running` before you can log in.

### Key terms
- **AMI**: an Amazon Machine Image, the template for an AWS instance.
- **Instance type**: the size of an instance: virtual CPUs and memory.
- **Root volume**: the disk the operating system boots from.
- **Security group**: the provider's firewall attached to an instance.
- **Tag**: a name and value label attached to a cloud resource.

## Lesson 3: cloud-init

The instance from the last lesson is running, but it is a plain Ubuntu server: no web server, no team administrator account, nothing set up. You could log in and type the commands yourself, but then the setup exists only in your memory and your shell history, and the next instance needs the same hand work again. cloud-init solves this by letting the instance configure itself the first time it starts, from instructions you wrote in a file. By the end of this lesson you can write that file, launch with it and find out what went wrong when something fails.

### What cloud-init does and where its instructions come from

cloud-init is a program included in the official images of nearly every major distribution and supported by all the large clouds. It runs very early during the first boot of an instance, before you could possibly have logged in. It asks the provider's **metadata service**, a small internal web service that every instance can reach, who it is: its name, its network settings and the public keys that were selected at launch. It also reads the **user data**, a block of text that you supplied when you launched the instance. From these two sources it sets the hostname, installs your SSH key for the default user, grows the disk to fill its volume and then does whatever the user data says.

The first boot is the key event. cloud-init remembers that it has configured this instance, and on later reboots it skips the steps that are meant to run once. Strictly, cloud-init's documentation calls these steps once-per-instance: it recognises a first boot by the instance, so a new instance started from an image made from this one runs them again. That is why changing the user data of a running instance changes nothing: the instance has already booted for the first time.

### Two formats for user data

User data can be a **shell script**. If the text begins with `#!/bin/bash`, cloud-init runs it once, as root, late in the first boot. That is the quickest option for a couple of commands. The more structured option is **cloud-config**, a YAML file whose first line must be exactly `#cloud-config`. Instead of commands you list what you want, and cloud-init's modules do it.

The keys used most often:

| Key | What it does |
| --- | --- |
| `package_update` | Refreshes the package lists, as `apt update` does |
| `package_upgrade` | Installs all available updates |
| `packages` | Installs the listed packages with the system's package manager |
| `users` | Creates accounts, with groups, shells and SSH keys |
| `write_files` | Writes files with given content, owner and mode |
| `runcmd` | Runs commands once, at the end of the first boot |

Cloud-config has the advantage that you describe the result rather than the steps. It uses the distribution's own package manager, so the same `packages: [nginx]` works on Debian with `apt` and on Red Hat with `dnf`.

### A complete example

The test web server needs nginx installed and started, and an administrator account for the team. This one file does that:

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

Read it from the top. The first line is required and tells cloud-init that this is cloud-config. `package_update` refreshes the package lists and `packages` installs nginx. The `users` entry creates an account called `admin` in the `sudo` group with a Bash shell. The `sudo` line gives it passwordless administration rights, which is convenient on a server that only accepts keys, but widens what a stolen key can do, so decide on purpose. `ssh_authorized_keys` puts a public key into that account's `authorized_keys`. Finally `runcmd` runs `systemctl enable --now nginx`, which, as the systemd module explained, starts the service now and on every boot. The group name `sudo` suits Debian and Ubuntu; on the Red Hat family use `wheel`.

YAML is strict about indentation: use spaces, never tabs, and keep the nesting exactly as shown. A single misplaced indent makes cloud-init ignore the section or reject the file. You can test a file for mistakes before you launch with `cloud-init schema --config-file cloud-init.yaml`.

### Passing the file and following the boot

Give the file to the launch command with `--user-data file://cloud-init.yaml` added to `aws ec2 run-instances`. On the instance, `cloud-init status --wait` blocks until cloud-init has finished and then reports `status: done` or an error. Two log files record what happened: `/var/log/cloud-init.log` is cloud-init's own detailed log, and `/var/log/cloud-init-output.log` holds the output of the commands it ran, such as what `apt` printed. When a package fails to install, the reason is in the output log, not in the console. If cloud-init itself reports an error, read `cloud-init.log` for the module that failed.

### User data is not secret

Everything in the user data can be read by any user who can log in to the instance, through the metadata service, and it may be recorded in logs. Never put passwords, private keys or tokens in it. Put only public keys and non-sensitive settings there, and fetch secrets at run time with the instance's role (lesson 6). A good test is to imagine the file pasted into a support ticket: if that would be a problem, the content does not belong in user data. The same applies to the logs, because `/var/log/cloud-init.log` can record what cloud-init read.

### In practice

- You launch with the file above, then run `cloud-init status --wait` and `curl -I http://localhost` on the instance. A response with `HTTP/1.1 200 OK` and `Server: nginx` shows that the whole chain worked.
- The web server is missing. `sudo less /var/log/cloud-init-output.log` shows `E: Unable to locate package nginx`, because the file lacked `package_update: true` and the package lists were empty. You add it, and launch a replacement instance.
- A teammate edits the user data of a running instance and asks why nothing changed. You explain that cloud-init read it on first boot only, and that testing a change means launching a new instance.

```bash
cloud-init status --wait
sudo less /var/log/cloud-init-output.log
```

### Common mistakes

- Leaving out the first line `#cloud-config`, or indenting the YAML with tabs. cloud-init then ignores or rejects the file.
- Expecting changes to the user data to apply to an instance that already booted. It is read at first boot; to test again you must launch a new instance.
- Putting secrets in user data.
- Not reading `/var/log/cloud-init-output.log` when a package or command silently failed.

### Key ideas
- cloud-init configures an instance on its first boot from the provider's metadata and your user data.
- User data is either a script starting with `#!/bin/bash` or cloud-config YAML starting with `#cloud-config`.
- The keys `packages`, `users`, `write_files` and `runcmd` cover most first-boot work, and `runcmd` runs only on the first boot.
- `cloud-init schema` checks a file before launch; `cloud-init status --wait` and the two log files show what happened.
- User data is readable on the instance, so it holds no secrets.

### Key terms
- **cloud-init**: the tool that configures a cloud instance on first boot.
- **User data**: the script or configuration you pass to an instance at launch.
- **cloud-config**: cloud-init's YAML configuration format.
- **Metadata service**: the provider's internal service that tells an instance about itself.

## Lesson 4: Access and security groups

An instance on the internet is found and probed within minutes, whether or not anyone knows about it. Two things decide whether that matters: who is allowed to log in, and which network traffic can reach the instance at all. In the cloud the first is controlled by key pairs and the second by security groups. By the end of this lesson you can create a key pair, write a security group that opens SSH to one office network only, and tell from the symptom which of the two is wrong.

### Key pairs and why the private key stays with you

SSH keys were covered in the SSH module, and the cloud uses the same mechanism. A **key pair** is two mathematically linked files. The **public key** can be shared freely and is installed on the instance, in the login user's `authorized_keys`. The **private key** stays on your computer and proves who you are. Anyone with the private key can log in, so it must never be copied around, mailed or committed to a repository.

Most providers can generate the pair for you and let you download the private half once. A better habit is to generate your own and upload only the public key, so the provider never sees the private one. `ssh-keygen -t ed25519` creates the pair. SSH also refuses to use a private key file that other users can read, with a message about unprotected key files, so set the permissions with `chmod 600` on it. If you lose the private key you cannot log in with that key pair, and recovery means attaching the disk to another instance, which lesson 6 describes.

### Security groups as a firewall in front of the instance

A **security group** is a virtual firewall that the provider enforces outside the instance, between the network and its network interface. On AWS it works by three rules. It has only allow rules, so traffic that no rule allows is blocked. By default no inbound traffic is allowed to a new group, while all outbound traffic is. And it is **stateful**: if inbound traffic is allowed, the replies to it are allowed back out automatically, and the same in reverse, so you never write a rule for the return path.

Each inbound rule has three parts: a protocol, a port and a **source**, the addresses that are allowed. The source is written as a **CIDR** range such as `203.0.113.0/24`, the same notation you met in networking. `0.0.0.0/0` means every address on the internet, so use it only for ports you really want the whole world to reach, such as 443 on a public web server. For management ports such as SSH on port 22, use the narrowest range that works, such as the office's public network. Attackers scan the whole internet for open SSH ports continuously, and an exposed port 22 receives login attempts within minutes.

Azure has the same idea under the name network security group. There, rules have priorities and can both allow and deny. Google Cloud calls them firewall rules.

### Creating the pair and the group

The sequence for the example server is below. `203.0.113.0/24` is a documentation address range standing in for the office's real public network. The first command makes a key pair on your own machine. `import-key-pair` uploads only the `.pub` file. The group is created inside a virtual network, identified by its VPC ID, and then one rule allows TCP port 22 from the office range.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/office-key -C office
aws ec2 import-key-pair --key-name office-key \
  --public-key-material fileb://~/.ssh/office-key.pub

aws ec2 create-security-group --group-name ssh-office \
  --description "SSH from the office" --vpc-id vpc-0123456789abcdef0
aws ec2 authorize-security-group-ingress --group-id sg-0123456789abcdef0 \
  --protocol tcp --port 22 --cidr 203.0.113.0/24
```

The `create-security-group` command prints the new group's ID, which you then use in the second command and when you launch an instance. Log in afterwards with `ssh -i ~/.ssh/office-key ubuntu@<public-ip>`.

### Reading the symptom

When a login fails, the message tells you which layer to look at. If the connection hangs and then times out, packets are not arriving: the security group, a routing problem or the instance's own firewall is blocking the path. If you get `Permission denied (publickey)`, the network is fine, because the server answered, and the key or the user name is wrong. Treating these as two different problems saves a lot of time, because opening ports does nothing for a wrong key.

A time-out has one more common cause. Offices and homes often have a public address that changes. A rule written for yesterday's address blocks you today, so confirm your current address before blaming the instance.

### One layer among several

A security group is not the only defence. The instance should still run its own host firewall from the firewall module and the SSH hardening from the SSH keys module, because a rule set that is correct today can be changed by mistake tomorrow. Give the instance a role for cloud permissions instead of stored access keys, which lesson 6 covers. Layers matter because they fail differently: if someone opens the security group too wide during an urgent fix, the host firewall still refuses what it was not told to accept, and if a service on the instance is misconfigured, the security group still keeps most of the internet away from it.

### In practice

- You run `ssh` from home and it hangs. `curl -s https://checkip.amazonaws.com` shows your current address, which is outside `203.0.113.0/24`. You add a rule for it, or better, connect through the office VPN.
- After a successful login you run `sudo ss -tlnp` on the instance to see which services listen, and confirm only SSH and the web server are open, which matches the security group's intent.
- Someone suggests `0.0.0.0/0` on port 22 "just to test". You reply that a rule for a single address takes the same time to add, and exposes nothing.

### Common mistakes

- Opening port 22 to `0.0.0.0/0` to "get it working", and leaving it open.
- Uploading or sharing the private key, or losing it. Without it you cannot log in with that key pair.
- Forgetting that a time-out means a blocked network path (security group or routing), while `Permission denied` means the network works and the key or username is wrong.
- Letting the office's public IP change and then being locked out. A home or office address may not be fixed.

### Key ideas
- A key pair has a public half, installed on the instance, and a private half that only you keep, with permissions `600`.
- A security group is a stateful allow-only firewall outside the instance; inbound is blocked unless a rule allows it.
- Each rule names a protocol, a port and a CIDR source; use narrow sources for management ports.
- A time-out points to the network path, and `Permission denied` points to the key or user name.
- The security group is one layer; keep the host firewall and SSH hardening as well.

### Key terms
- **Key pair**: a matching public and private key used for login.
- **Security group**: a stateful virtual firewall for cloud instances.
- **Stateful**: remembering a connection, so replies to allowed traffic are allowed automatically.
- **CIDR**: the way an address range is written, such as `203.0.113.0/24`.

## Lesson 5: Cost and lifecycle

A server in your own rack costs money once, when you buy it. A cloud server costs money every hour it exists, and some of the costs continue after you think you have switched it off. The skill in this lesson is knowing what each state of an instance costs, how to move between states on purpose, and how to avoid paying for things you forgot. The example is the test web server: it is useful for a week, then it should disappear completely.

### The states of an instance

An instance passes through a fixed set of states, and each one has different cost behaviour. A new instance is **pending** while the provider places it on a host and boots it. It is **running** when it is up, and this is the state you pay for compute in. **Stopping** and **stopped** mean you have shut it down but kept it: it is like powering off a computer. **Shutting-down** and **terminated** mean it is being deleted. You can also **reboot** a running instance, which restarts the operating system and keeps it in the running state.

What matters is the difference between stopped and terminated. A stopped instance is not charged for compute time, but everything attached to it still exists and still costs money: the root volume and any other disks, as well as snapshots. Its public IP address usually changes when you start it again, unless you gave it a fixed address. A terminated instance is gone and cannot be brought back. By default its root volume is deleted with it, while additional volumes stay unless you chose otherwise, so check for leftovers.

### What you pay for

Compute time is only one line on the bill. The pricing options for it are:

| Option | How it is charged | Good for |
| --- | --- | --- |
| On demand | Per second or hour while running, no commitment | Tests, short-lived or unpredictable work |
| Reserved instances or savings plans | A commitment for one or three years in return for a lower rate | Servers that run constantly |
| Spot | Spare capacity at a large discount that the provider can take back at short notice | Work that can be interrupted and restarted |

Other charges continue without a running instance. Storage volumes are charged per gigabyte for as long as they exist, snapshots are charged for the data they hold, and data sent out of the provider's network to the internet is charged per gigabyte. Public IP addresses that you reserve are charged too, particularly when they are not attached to anything. A test server that was "deleted" but left a forgotten disk and address behind keeps costing money quietly.

### Saving state before you change it

Because termination is permanent, make a copy of anything you cannot recreate before a risky change or before you delete a server. A **snapshot** is a point-in-time copy of a volume that the provider stores for you. You can create a new volume from it, or build a custom image so that new instances start in the same state. This is also how you keep a known-good server image for the rebuild habit from lesson 1. Snapshots are not a substitute for backups of important data, but they are a quick safety net before an upgrade.

### Seeing and controlling spend

Tags from lesson 2 let the bill be split by project or owner. A budget with an alert, which the provider offers for a monthly amount you choose, sends a warning when the spend or the forecast crosses a level, so you learn about a runaway cost from an email on day three and not from the invoice on day thirty. Set one in every account on the first day. Alerts tell you that spending is high, and tags tell you whose it is, so the two work together: an alert without tags sends you searching, and tags without an alert are noticed only when someone looks.

### Running the lifecycle from the command line

Each state change is one command with the instance ID. Two safety features help here. Termination protection, set when you launch or later, makes the provider refuse a terminate request until someone switches the protection off, which is worth enabling on anything that matters. And note that some instance types carry a local disk called instance store, whose contents are lost when the instance stops, so never keep data you need on it.

```bash
aws ec2 stop-instances --instance-ids i-0123456789abcdef0
aws ec2 start-instances --instance-ids i-0123456789abcdef0
aws ec2 terminate-instances --instance-ids i-0123456789abcdef0
```

The first stops it, the second starts it again and the third deletes it for good. Check the ID and the `Name` tag before you run the last one, since the provider will do exactly what the ID says. Before a risky change, take a snapshot of the volume:

```bash
aws ec2 create-snapshot --volume-id vol-0123456789abcdef0 \
  --description "before upgrade"
```

### Cleaning up completely

After the test, do not stop at terminating the instance, because the disks, addresses and groups that went with it may remain and keep billing. List what remains and delete what you created for the test:

```bash
aws ec2 describe-instances
aws ec2 describe-volumes
aws ec2 describe-addresses
```

These show instances, volumes and reserved addresses in the current region. Remove the test security group and key pair too if nothing else uses them, and repeat the check in any other region you used. A tidy account is also a safer one, because an old key pair or an open security group that nobody remembers is exactly what an attacker looks for.

### In practice

- On Friday you stop three test instances to save money. On Monday the bill shows storage charges for their disks, which is expected, and you terminate the two you no longer need after taking a snapshot of the third.
- You find an instance named `test2` that nobody recognises. Its tags show no owner. You check the launch time, ask in the team channel and, after a snapshot, stop it, which is reversible, before terminating it a week later.
- A budget alert arrives at 80 percent of the monthly limit. You group the spend by the `Project` tag and see one project holds a data transfer charge, the sign of a server sending a lot of data to the internet.

### Common mistakes

- Leaving test instances running over a weekend, or stopping them and forgetting that the disks still cost money.
- Terminating the wrong instance because nothing was tagged. Check the instance ID and name first.
- Deleting an instance that held the only copy of data.
- Not setting a budget alert, and finding out about the cost from the bill.

### Key ideas
- An instance moves from pending to running, may be stopped and started, and ends terminated; only running compute is billed by the hour.
- Stopped instances still pay for disks and snapshots, and termination cannot be undone.
- On demand, reserved or savings plans and spot suit different workloads.
- Storage, snapshots, outbound data and reserved addresses cost money on their own.
- Snapshots, tags and budget alerts protect data and show spending; clean up everything after a test.

### Key terms
- **Stopped**: an instance that is off, with its disks kept.
- **Terminated**: an instance that is deleted and cannot be recovered.
- **Snapshot**: a point-in-time copy of a volume.
- **Spot instance**: spare capacity sold at a lower price that the provider can reclaim.
- **Budget alert**: a warning the provider sends when spending reaches a level you chose.

## Lesson 6: Instance metadata, IAM roles and rescuing an unbootable cloud VM

Two problems remain for a server that must run unattended for a long time. First, the application on it often needs to call the cloud provider, to read a file from storage or fetch a secret, and it needs credentials to do so. Where do they live? Second, one day an instance will fail to boot, and since you cannot log in to a machine that has not started, you need another way to reach its disk. This lesson explains the metadata service and roles that solve the first, and the rescue procedure for the second.

### The metadata service

Every instance can ask the provider about itself through a small web service on the link-local address `169.254.169.254`. It is reachable only from inside the instance, which is what makes it safe to expose by default. It answers questions such as the instance ID, the region, the network settings, the user data you passed in lesson 3 and, when a role is attached, a set of temporary credentials. cloud-init, which you met earlier, is one of its clients.

AWS offers two versions. **IMDSv1** answers a plain GET request. **IMDSv2** requires a **session token**: your first request is a PUT that returns a token, and every later request must send that token in a header. The extra step matters for security. Suppose a web application on the instance has a flaw that lets a visitor make the server fetch any URL they choose. This is **server-side request forgery** (SSRF). With IMDSv1, the visitor could make the server request `http://169.254.169.254/...` and read back the instance's credentials. IMDSv2 defeats most such attacks, because the attacker's simple GET cannot get a token. Require IMDSv2 on every instance.

The other clouds protect their services in similar ways. Azure's metadata service needs the header `Metadata: true` and refuses requests that carry a forwarding header. Google Cloud needs `Metadata-Flavor: Google`.

### Roles instead of stored keys

Imagine the test web site stores uploads in cloud storage. The quick way is to create an access key, which is an ID and a secret, and paste it into the application's configuration. That secret then lives on disk, in backups and possibly in Git. If anyone reads it, they have your access from anywhere, and it stays valid until someone notices and deletes it.

A **role** removes the problem. On AWS an IAM role is an identity with a list of permissions that you attach to the instance. Azure calls the equivalent a managed identity. The instance receives short-lived credentials from the metadata service and the cloud tools and software development kits fetch and renew them automatically, so nothing permanent is stored on the machine. The permissions should be as small as the job needs, for example write access to one storage location. An instance with a role that can do everything turns a bug in one web page into a compromise of the whole account.

### Reading and tightening metadata

On AWS with IMDSv2, you first request a token, then use it. The `ttl` header sets how many seconds the token lasts.

```bash
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 300")
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/instance-id
```

The second command prints the instance ID. On Azure the call needs its own header and an API version:

```bash
curl -s -H "Metadata: true" \
  "http://169.254.169.254/metadata/instance?api-version=2021-02-01"
```

To enforce IMDSv2 on an existing instance, and make the metadata service harder to reach from containers running on it, change its options. `--http-tokens required` demands the token, and a `--http-put-response-hop-limit` of 1 means the reply to the token request cannot travel beyond the instance itself, which stops containers on a bridge network from using it. Set the hop limit higher if the containers on that host legitimately need the metadata service.

```bash
aws ec2 modify-instance-metadata-options --instance-id i-0123456789abcdef0 \
  --http-tokens required --http-put-response-hop-limit 1
```

### Rescuing an instance that will not boot

A bad `/etc/fstab` line is a classic cause of a server that does not come up: the filesystem module showed that systemd waits for every listed mount, and a missing disk can hold the boot in emergency mode. A broken kernel update or a damaged SSH configuration can have the same effect, because you cannot connect to repair it.

Some providers offer a **serial console**, a text console that shows the boot messages and can give a login prompt without networking. Use it first if it is enabled and you have a local password. Otherwise the standard rescue is to work on the disk from the outside, as you would pull a hard drive out of a dead PC and plug it into another one:

1. Stop the broken instance and note the device name of its root volume.
2. Detach that volume.
3. Attach it as a second disk to a healthy **rescue instance** in the same availability zone.
4. On the rescue instance, mount it, fix the files, and unmount it.
5. Detach it, attach it to the original instance as its root device, and start the instance.

On the rescue instance, `lsblk` shows the new disk, and the mount, edit and unmount look like this:

```bash
lsblk
sudo mount /dev/xvdf1 /mnt
sudo nano /mnt/etc/fstab     # add nofail to a bad non-root entry
sudo umount /mnt
```

Device names differ by instance type: on newer instance types the disk appears as `/dev/nvme1n1` and its partition as `/dev/nvme1n1p1`, so trust `lsblk`. Check `lsblk -f` as well. If the rescue instance was built from the same image as the broken one, both disks can carry the same filesystem UUID, which on XFS blocks the mount until you add `-o nouuid`, and which is also a reason to be sure you are touching the right disk. The `nofail` option you add to a data-disk line tells systemd that the boot should continue if that disk is absent.

### In practice

- A web application must read files from storage. You attach a role with read access to that single location, remove the access key from the configuration and rotate the key that was exposed.
- A security review finds IMDSv1 still on. You change every instance with `modify-instance-metadata-options` and check an application still works, because very old tools may only speak IMDSv1.
- After a reboot, the instance never answers SSH. The serial console shows systemd waiting on a missing data disk. You rescue the root volume, add `nofail` to the entry, and the instance boots.

### Common mistakes

- Storing long-lived access keys on an instance that could use a role.
- Leaving IMDSv1 enabled on an instance that runs a web application that fetches URLs.
- Attaching a role with broad permissions "to make it work".
- Mounting a cloned root volume on a rescue instance that has the same filesystem UUID, so the mount fails or the wrong disk is touched. Check with `lsblk -f`.
- Forgetting `nofail` on data disks in `/etc/fstab`, so a missing disk stops the boot.

### Key ideas
- The metadata service at `169.254.169.254` tells an instance about itself and, with a role, supplies short-lived credentials.
- IMDSv2 needs a session token and blocks most SSRF theft of credentials; require it.
- A role or managed identity with minimal permissions replaces stored access keys.
- To rescue an unbootable instance, attach its root disk to a healthy instance, repair the files and move the disk back.
- `lsblk` and `lsblk -f` identify the disk and any duplicate UUIDs before you mount.

### Key terms
- **IMDS**: the metadata service at `169.254.169.254`.
- **Instance role / managed identity**: permissions attached to an instance instead of stored keys.
- **IMDSv2**: the AWS token-based version of the metadata service.
- **SSRF**: tricking a server into making requests for an attacker.
- **Rescue instance**: a healthy instance used to repair another instance's disk.

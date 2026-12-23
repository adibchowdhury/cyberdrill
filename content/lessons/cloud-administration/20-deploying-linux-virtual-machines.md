# Module 20: Deploying Linux Virtual Machines

Most servers in the cloud run Linux, and many Windows administrators meet their first one through a ticket like "I need a test server". The skills are different from Windows: there is no password and no remote desktop. You sign in with a key over SSH, you configure the machine on first boot with a text file, and you keep it patched from the command line. This module shows how to deploy a Linux VM in Azure safely, with the AWS equivalents named along the way.

## Lesson 1: Creating a Linux VM

Imagine a developer, Jamal Okafor, who needs a small web server for a two-week test of a new internal tool. The ticket reads "Ubuntu server, nothing fancy, only I need to reach it". Creating that machine takes a single command, but each value in the command decides something you cannot easily change later: which operating system it runs, who can sign in, how much it costs per hour and who gets the bill. This lesson walks through those decisions in the order Azure asks for them, so that you create the VM once and correctly. It builds on Modules 18 and 19, where you saw that every VM sits in a subscription, a resource group and a region, and has a size, a disk and a network interface.

### What a Linux VM is made of

A Linux VM is built from exactly the same parts as a Windows VM. You pick a subscription and a resource group to hold it, a region to run it in, a **size** (the amount of CPU and memory), an **image** and a network. The image is the starting point for the operating system disk: a ready-made copy of an installed operating system that Azure writes onto a new disk for you. Everything that is different about Linux comes from the image and from the way you sign in.

When you create the VM, Azure also creates other resources next to it, and it helps to know them because you will see them in the resource group and pay for some of them. There is a **managed OS disk** that holds the system. There is a **network interface**, which connects the VM to a subnet. Unless you tell it otherwise, the Azure CLI also creates a **public IP address**, so the VM can be reached from the internet, and a **network security group (NSG)**, a list of allow and deny rules for network traffic. For a test server that only Jamal should use, the public IP address and the open SSH port are the parts you should think hardest about, as the last section explains.

### Choosing the image

An image is identified by four values. The **publisher** is the company that built it, for Ubuntu that is `Canonical`. The **offer** is a product line from that publisher, such as `ubuntu-24_04-lts`. The **SKU** is a variant of the offer, for example `server`. The **version** picks a specific build, and the word `latest` means "the newest build at the moment you create the VM". Written together with colons, these four values read `Canonical:ubuntu-24_04-lts:server:latest`, and that string is all the CLI needs to find the image.

Choose carefully, because the image decides how long you will receive security fixes. Prefer a **long-term support (LTS)** release, which a vendor commits to updating for several years, and check the vendor's support dates before you choose. Take images from the distribution's own publisher, such as Canonical for Ubuntu, Red Hat for RHEL, SUSE for SLES or Debian. An image from an unknown publisher could contain anything. Microsoft also warns that an image past its end-of-life date no longer receives updates, and a VM built from it may keep running but will not be supported for problems.

There is a cost effect as well. A Linux VM is usually cheaper than a Windows VM of the same size, because there is no Windows licence in the hourly price. Some commercial distributions, such as Red Hat Enterprise Linux and SUSE, add their own subscription charge to the hourly rate, so compare before choosing. Where the image offers it, prefer a Generation 2 image with **Trusted launch**, which adds Secure Boot and a virtual trusted platform module to protect the start-up process.

### Choosing the account and how it signs in

During creation you set an **administrator username**. This becomes the first account on the machine, so choose a sensible name such as `azureuser` or a name tied to the team. Azure refuses some obvious names, including `root` and `admin`, because attackers try them first.

Then you choose the **authentication type**: an SSH public key or a password. Choose the key. Windows VMs rely on a password that you hand to the administrator, but a Linux VM exposed to the internet is probed by automated programs within minutes of appearing, and every one of them tries common passwords. A key pair is far harder to guess, and Lesson 2 explains how it works. When you pick the key option, Azure switches password sign-in off for SSH on the VM, which removes that whole class of attack at once.

### Size, tags and the network exposure

Pick the smallest size that fits the job. For Jamal's test web server, a small burstable size such as `Standard_B2s` is enough. A larger size is a larger bill every hour the VM is running, whether anyone uses it or not. The same quota and regional availability rules apply as for Windows VMs: a size can be unavailable in a region or blocked by your subscription's quota, and then creation fails with a message that names the cause.

Add **tags** while you create the VM, not afterwards. Tags are name and value pairs attached to a resource, and a tag such as `owner=jamal.okafor` or `costcentre=DEV-210` means the cost of this server has an owner from the first hour (Module 7 covers tag design). Without them, a forgotten server turns up months later on the bill with nobody who admits to it.

Finally, think about exposure. By default the machine gets a public IP address, and the NSG that Azure creates allows SSH on port 22 from anywhere. A key protects the login, but an open port still exposes the service to scanning and to any future flaw in the SSH program. For anything that is not a throwaway, remove the public address and reach the VM another way, as Lesson 5 describes, or at least restrict port 22 to your own address. In the CLI, `--public-ip-address ""` creates the VM without a public IP address, and `--nsg-rule NONE` skips the default rule that opens SSH.

### The AWS equivalent

Amazon Web Services does the same job with different names. You launch an **EC2 instance** from an **Amazon Machine Image (AMI)**, choose an **instance type** instead of a size, pick or create a **key pair**, and attach a **security group**, which plays the role of the NSG. The thinking is the same: trusted image, smallest sensible type, key rather than password, narrow network rules, and tags from day one. One difference to remember is the sign-in name: the default user depends on the image, so an Ubuntu AMI uses `ubuntu` and Amazon Linux uses `ec2-user`, where Azure uses the name you chose. Everything you learn here about images, keys and exposure carries across, which is why this module names the AWS version of each step.

### In practice

- List the Ubuntu images that Canonical publishes, to find the exact offer and SKU name before you use it:

```bash
az vm image list --publisher Canonical --offer ubuntu-24_04-lts --all --output table
```

The `--all` flag asks for every build, so the command can take a while. The table shows the offer, SKU and version columns that you join with colons.

- Create the VM with a key, in a resource group you already have. This starts billing as soon as it succeeds:

```bash
az vm create \
  --resource-group rg-dev-test \
  --name vm-dev-test-weu-001 \
  --image Canonical:ubuntu-24_04-lts:server:latest \
  --size Standard_B2s \
  --admin-username azureuser \
  --authentication-type ssh \
  --generate-ssh-keys \
  --tags owner=jamal.okafor costcentre=DEV-210
```

`--generate-ssh-keys` uses your existing key in `~/.ssh` and only creates a new pair if none exists.

- Read the output. It includes the public IP address if one was created, the private IP address and the power state, which should say `VM running`.
- Check the VM and its tags afterwards:

```bash
az vm show --resource-group rg-dev-test --name vm-dev-test-weu-001 \
  --query "{name:name,size:hardwareProfile.vmSize,tags:tags}" --output json
```

### Common mistakes
- Using an old or unsupported image because it appears first in a search.
- Leaving the default public IP address and an open SSH port on a test server, and forgetting it.
- Choosing the biggest size "to be safe" and paying for it all month.
- Leaving out tags, then not knowing who owns the VM.
- Using an image from an unknown publisher.

### Key ideas
- An image is named by publisher, offer, SKU and version; choose a supported LTS release from the distribution's own publisher.
- Creation also builds an OS disk, a network interface and, by default, a public IP and an NSG.
- Choose a key rather than a password, the smallest sensible size, tags from the start, and limit exposure on port 22.
- On AWS the same steps are an EC2 instance, an AMI, a key pair and a security group.

### Key terms
- **Image**: a template of an operating system used to create a VM.
- **Publisher, offer, SKU**: the three names that, with a version, identify an image.
- **LTS**: long-term support, a release that gets security updates for several years.
- **Admin username**: the first account on the VM, created at deployment.
- **AMI**: Amazon Machine Image, the AWS term for a VM image.

## Lesson 2: SSH keys instead of passwords

Once Jamal's VM exists, someone has to sign in to it, and that someone is you. Linux servers are managed from a text terminal, and the program that carries that terminal across the network is **Secure Shell (SSH)**. It listens on TCP port 22, encrypts everything that passes through it and checks who you are before it lets you in. The question is how it checks. This lesson explains why a pair of keys beats a password, how the pair works, and how to create, install and look after one.

### Why passwords fail on an internet-facing server

A password is something a person can remember, which means a program can guess it. The moment a Linux server has a public address, automated tools start trying common names and common passwords against port 22, thousands of times a day. Most of those attempts fail, but a single weak password on a single account is enough. A password also travels from your keyboard to the server, so anything that captures it on the way, or that you reuse elsewhere, puts the server at risk.

A key pair removes both problems. There is nothing short and memorable to guess, and your secret never leaves your computer.

### How a key pair works

An SSH key is not one file but a **pair** that are created together and are mathematically linked. One half is the **private key**, which stays on your computer. The other is the **public key**, which you give to the server. What the public key locks, only the private key can open.

Signing in follows these steps. You connect and say which user you want to be. The server looks in that user's `~/.ssh/authorized_keys` file for your public key. If it finds it, the server sends a random challenge that can only be answered correctly by someone holding the matching private key. Your SSH program signs the challenge with the private key and sends the answer back. The server checks the answer against the public key and lets you in. At no point does the private key cross the network, so there is nothing for an eavesdropper to capture.

This is why the two halves are treated so differently. The public key is safe to share: put it in a ticket, a wiki or an email, because on its own it only lets the server recognise you. The private key is a secret as strong as a password. Never email it, never paste it into a chat or a ticket, and never commit it to a Git repository. Protect it with a **passphrase**, a password that encrypts the private key file, so that a stolen laptop does not hand over access to every server.

### Key types and where the key goes in the cloud

The two common key types are **Ed25519** and **RSA**. Ed25519 keys are short, fast and a good default. If you need RSA, for example for an older system, use a long key such as 4096 bits. Azure accepts RSA keys of at least 2048 bits and Ed25519 keys, and it does not accept other types such as ECDSA, so a key made with `ssh-keygen -t ecdsa` cannot be used on an Azure VM.

In Azure you supply the public key when you create the VM, and Azure writes it into the administrator's `~/.ssh/authorized_keys` file. On AWS you choose a key pair when you launch an EC2 instance, and AWS places the public key on the image's default user. Either way, the private key stays with you.

### The first connection and host keys

Authentication goes both ways. Your key proves who you are to the server, but how do you know you reached the right server and not an impostor? Each server has its own **host key**. The first time you connect, SSH shows the server's host key **fingerprint**, a short summary of it, and asks you to confirm. If you answer yes, it saves the key in your `known_hosts` file. On every later connection it compares what the server presents with what it saved. If the fingerprint changes, SSH stops with a loud warning, because that may mean someone is intercepting the connection. A rebuilt server legitimately has a new key, so you remove the old entry and trust the new one, but only after you are sure why it changed.

### File permissions and key management

SSH is strict about file permissions. If other users on your computer can read your private key file, SSH refuses to use it and prints a warning, because a key that others can read is no longer secret. On Linux and macOS, the file should be readable by you only.

Keys also need managing like any other credential. Give each person a key of their own so you can tell who did what and remove one person without disturbing the rest. When someone leaves the team, delete their public key from every `authorized_keys` file. Never share one private key between colleagues. Large organisations go further and replace long-lived keys with short-lived certificates or with Microsoft Entra sign-in, which Lesson 6 covers.

### In practice

- Create a key pair with a passphrase, on your own computer. The `-C` option adds a comment, so you can tell the key apart later:

```bash
ssh-keygen -t ed25519 -C "jamal.okafor@contoso.example"
```

This writes `id_ed25519` (private) and `id_ed25519.pub` (public) into `~/.ssh`.

- Use an existing public key when you create the VM, instead of generating one:

```bash
az vm create \
  --resource-group rg-dev-test --name vm-dev-test-weu-001 \
  --image Canonical:ubuntu-24_04-lts:server:latest \
  --admin-username azureuser \
  --authentication-type ssh \
  --ssh-key-values ~/.ssh/id_ed25519.pub
```

- On the server, check that password login is switched off. The first command shows the effective value and the second shows where it is set. You want `passwordauthentication no`:

```bash
sudo sshd -T | grep -i passwordauthentication
sudo grep -ri passwordauthentication /etc/ssh/sshd_config /etc/ssh/sshd_config.d/
```

- Replace a lost key without rebuilding the VM, using the VM access extension (an administrator action, so record it in the ticket):

```bash
az vm user update --resource-group rg-dev-test --name vm-dev-test-weu-001 \
  --username azureuser --ssh-key-value ~/.ssh/id_ed25519.pub
```

- Check the permissions on the private key, which should be readable only by you:

```bash
ls -l ~/.ssh/id_ed25519
chmod 600 ~/.ssh/id_ed25519
```

`-rw-------` in the listing means only the owner can read and write the file.

### Common mistakes
- Sharing one private key between several people.
- Storing a private key in a Git repository, a chat message or a ticket.
- Creating a key with no passphrase on a laptop that is not encrypted.
- Pasting the private key instead of the public one (the public file ends in `.pub`).
- Turning password authentication back on "to make it easier".

### Key ideas
- A key pair has a private half that stays with you and a public half that goes on the server.
- The server tests that you hold the private key, which never crosses the network.
- Protect the private key with a passphrase and correct permissions; give each person their own key.
- The host key fingerprint and `known_hosts` protect you from connecting to an impostor server.

### Key terms
- **SSH**: Secure Shell, an encrypted protocol for remote command-line access, on TCP port 22.
- **Private key**: the secret half of a key pair, kept on your computer.
- **Public key**: the shareable half of a key pair, placed on the server.
- **authorized_keys**: the file that lists the public keys allowed to sign in as a user.
- **Passphrase**: a password that protects a private key file.

## Lesson 3: Cloud-init and custom data

A new VM from an Ubuntu image is a blank machine: the operating system and nothing else. Jamal's web server needs a web server program, a test page and current packages before anyone can use it. You could sign in and type those commands, but you would repeat the same typing for the next server, make slightly different mistakes each time, and have no record of what was done. **cloud-init** is the standard tool that solves this. It reads a text file you supply and applies it on the machine's very first boot, so the server arrives already configured.

### What cloud-init does and when

Cloud-init is software built into the major Linux cloud images, including Ubuntu. During the first boot, before anyone has signed in, it asks the cloud platform for the instructions that belong to this VM and carries them out. On Azure the instructions come from the **custom data** you attach when you create the VM. AWS calls the same thing **user data**.

The key fact is that cloud-init runs **once**, at first boot. If you change the custom data later on a running VM, nothing happens, because the first boot is over. This shapes how you use it. Cloud-init is for building servers that start out right. Changing a server that already exists is a job for other tools, such as configuration management or patching services, or for building a fresh VM from an improved file.

### The cloud-config file

Cloud-init accepts several input formats, and it decides which one you used by looking at the first line. The most readable is **cloud-config**, a YAML file whose first line is exactly `#cloud-config`. YAML is a plain text format that uses indentation to show structure, so a space in the wrong place changes the meaning, and tabs are not allowed for indentation. If the first line is missing or misspelled, cloud-init does not treat the file as configuration and silently ignores it. A script that starts with `#!/bin/bash` also works, but cloud-config is easier to read, check and reuse.

Cloud-config is declarative: you describe the end state and cloud-init chooses the method. Some of the most common keys are these. `package_update` refreshes the package lists, and `package_upgrade` installs available updates. `packages` lists software to install, and cloud-init uses the distribution's own package manager, so the same list works on Ubuntu and Red Hat. `users` creates accounts. `write_files` creates files with given content. `runcmd` runs shell commands once the rest is done, and is the place to start services or run anything that has no key of its own. The cloud-init documentation lists every key.

### Walking through the example

Jamal's server needs nginx, a web server program, and a page that says what the machine is. The file in the examples below does three things. It refreshes the package lists and installs updates, it installs the `nginx` package, and it writes the text of the test page into `/var/www/html/index.html`. You describe what you want, and when the VM boots cloud-init works through its own fixed order of stages to do it, so you do not control the order of items across keys. When it finishes, the machine is a working web server. Nobody typed anything on it.

Because the file is plain text, it can be stored in source control, reviewed by a colleague and reused for the next server. That is the first step towards **infrastructure as code**, which means describing your infrastructure in files that people can read, compare and rerun, rather than in a series of clicks that nobody recorded.

### Limits and risks

Custom data is passed to the VM as Base64-encoded text (the Azure CLI encodes your file for you), and it cannot exceed 64 KB, so large jobs should have the file download and run a script instead. For a single VM you also cannot change the custom data after the VM exists. More important is that custom data is **not a safe place for secrets**: Microsoft advises against storing sensitive data in it, and a copy is kept on the VM itself (on Linux under `/var/lib/waagent`), so treat it as readable by anyone who can reach the VM. Do not put a password, a token or a private key in it. Give the VM a managed identity and let it fetch secrets from a key vault instead (Module 14).

Finally, a mistake in the file may not stop the VM from being created. Azure reports the VM as running even if a package name was misspelled or a command failed, because the VM did boot. Cloud-init's own logs say what actually happened, so check them every time. Microsoft's documentation notes, for example, that if a `runcmd` script fails, cloud-init still reports that provisioning succeeded, because the module itself ran.

### Checking the result

Once connected over SSH, `cloud-init status --wait` blocks until cloud-init has finished and then reports `status: done` or `status: error`. The output of the commands cloud-init ran is in `/var/log/cloud-init-output.log`, and the detailed log, with `WARNING` and `ERROR` lines, is `/var/log/cloud-init.log`. To catch typing errors before you spend money on a VM, `cloud-init schema --config-file` validates the file against the format. Run it first on your own computer or in WSL, and a missing colon or a misspelled key shows up in seconds, instead of after the VM has been created and billed for an hour. If the VM is already running and you are unsure whether cloud-init ran at all, `cloud-init status --long` also prints any errors it recorded.

### In practice

- Write a small cloud-config file, `cloud-init.yaml`, that updates the packages, installs `nginx` and writes a test page:

```yaml
#cloud-config
package_update: true
package_upgrade: true
packages:
  - nginx
write_files:
  - path: /var/www/html/index.html
    content: |
      Dev test server, built with cloud-init.
```

- Create the VM with the file as custom data:

```bash
az vm create \
  --resource-group rg-dev-test --name vm-dev-test-weu-001 \
  --image Canonical:ubuntu-24_04-lts:server:latest \
  --admin-username azureuser \
  --generate-ssh-keys \
  --custom-data cloud-init.yaml
```

- Once connected, wait for cloud-init to finish and check the result:

```bash
cloud-init status --wait
sudo cat /var/log/cloud-init-output.log
```

- Check a file against the cloud-init schema before you use it (this needs cloud-init installed, for example on the VM or in WSL):

```bash
cloud-init schema --config-file cloud-init.yaml
```

- If something failed, the main log is `/var/log/cloud-init.log`. Look for lines with `WARNING` or `ERROR`.

### Common mistakes
- Leaving off the first line, `#cloud-config`, so the file is ignored.
- Indenting YAML with tabs, or getting the indentation wrong.
- Putting a password or a token in custom data.
- Expecting a change to the file to apply to a VM that is already running.
- Not checking `cloud-init status` and the logs, and assuming the VM is configured.

### Key ideas
- Cloud-init configures a Linux VM on its first boot from the custom data (Azure) or user data (AWS) you supply.
- A cloud-config file is YAML that must begin with `#cloud-config`.
- It runs once; later changes need another tool or a new VM.
- Custom data is not for secrets, and success of the VM creation does not prove the configuration worked: read the logs.

### Key terms
- **cloud-init**: the tool that configures a cloud Linux VM on first boot.
- **Custom data / user data**: the text supplied to a VM at creation, on Azure and AWS.
- **cloud-config**: the YAML format used by cloud-init, starting with `#cloud-config`.
- **First boot**: the first start of a new VM, when cloud-init runs.
- **Infrastructure as code**: describing infrastructure in files that can be reviewed and reused.

## Lesson 4: Users, sudo and updates

The web server is running. Now Jamal's colleague Sofia Patel needs to sign in to look at its logs, and two weeks later a security update will be released for the web server software. Both situations are your job. The cloud provider secures the hardware and the platform, but the guest operating system, which means its accounts and its patches, belongs to you (Module 2). This lesson covers who gets in, how they get administrator rights, and how to keep the machine up to date.

### Why you do not sign in as root

Every Linux system has a **root** account that can do anything, including deleting the system. Working as root all the time is dangerous because a single typing mistake runs with full power, and it is poor for accountability because nobody can tell who was at the keyboard. So the normal practice is to sign in as an ordinary user and to use **sudo** ("superuser do") in front of a single command that needs more rights. Sudo asks the system whether this user may run the command as root, runs it if so, and writes a line in the log. You get a record of who did what, which a shared root login cannot give.

The administrator that Azure creates, such as `azureuser`, is already allowed to use sudo, normally without being asked for a password. That is convenient and makes the account's key very valuable, so protect it as the master key to the server.

### One account per person

Create a separate account for each person who needs the server. Shared accounts hide who made a change and cannot be removed for one person without affecting the others. For Sofia, you create an account with no password, because she will sign in with her key. You then put her public key in her `~/.ssh/authorized_keys` file. SSH refuses to use that file if its permissions are loose, so the `.ssh` folder must be accessible to her only and the key file must be readable only by her, and both must belong to her, not to the administrator who created them. The commands below do this.

Whether she gets administrator rights is a separate decision. On Ubuntu, members of the `sudo` group may use sudo, so adding her to that group makes her an administrator, and leaving her out makes her an ordinary user. The ticket should say which she needs. A service, such as a program that runs a website, should have its own account with no login shell, so that a flaw in the service cannot be used to open a terminal.

This is least privilege, which Module 9 introduced, applied to Linux. If someone needs to run only one or two privileged commands, such as restarting the web server, a rule in the **sudoers** configuration can allow exactly those and nothing more. Edit that configuration with `visudo`, never with an ordinary editor. A syntax error in the sudoers file can lock everyone out of administrator rights, and `visudo` checks the syntax before it saves.

### Why and how to patch

Software has flaws, and some are found after release. Vendors publish fixes as **updates**, and attackers study each fix to learn what was broken. A server that is not updated stays vulnerable to a flaw that everyone now knows about. That is why patching is the most important routine habit on a server, and why "it is only a test server" is no excuse: a compromised test server can be used to attack the rest of your network.

On Ubuntu and Debian the package manager is `apt`, and updating is two steps that are easy to confuse. `apt update` downloads the current list of available packages and versions but installs nothing. `apt upgrade` then installs the newer versions. On the Red Hat family of distributions, `dnf upgrade` does both. Some updates only take effect after a restart, a new kernel being the usual example. On Ubuntu the file `/var/run/reboot-required` appears when a reboot is waiting.

### Automating updates

Typing updates by hand does not scale. **Unattended upgrades** is an Ubuntu feature that installs security updates automatically in the background. It is installed by default on Ubuntu Server, runs daily, applies only the security sources unless you change its configuration in `/etc/apt/apt.conf.d/50unattended-upgrades`, and does not reboot the machine by default, so a pending reboot still needs a person or a setting. For fleets, Azure has **Azure Update Manager**, which assesses what is missing on many Windows and Linux VMs and can schedule installation from one place. AWS offers **Systems Manager Patch Manager** for the same purpose. Lesson 6 returns to this.

Automation does not remove the need for care. Test updates on a non-production server first, schedule production updates in an agreed **maintenance window** when a restart will not hurt users, and take a snapshot of the disks before a large change so you can go back (Module 21).

### In practice

- Create a user for a colleague with their key, and give them sudo rights only if the ticket says so:

```bash
sudo adduser --disabled-password --gecos "" sofia
sudo mkdir -p /home/sofia/.ssh
echo "ssh-ed25519 AAAA...example sofia.patel@contoso.example" | sudo tee /home/sofia/.ssh/authorized_keys
sudo chown -R sofia:sofia /home/sofia/.ssh
sudo chmod 700 /home/sofia/.ssh
sudo chmod 600 /home/sofia/.ssh/authorized_keys
sudo usermod -aG sudo sofia
```

`--disabled-password` means she cannot sign in with a password, and `usermod -aG sudo` adds her to the `sudo` group. Leave that last line out for an ordinary user.

- Apply the available updates:

```bash
sudo apt update
sudo apt upgrade -y
```

- Check whether a reboot is needed. If the file does not exist, `ls` reports an error, which means no reboot is waiting:

```bash
ls /var/run/reboot-required
```

- Turn on automatic security updates on Ubuntu:

```bash
sudo apt install unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades
```

- See who has used sudo recently:

```bash
sudo journalctl _COMM=sudo --since "1 day ago"
```

### Common mistakes
- Using a shared account, so nobody knows who made a change.
- Giving everyone full sudo rights.
- Editing the sudoers file with a normal editor and breaking it. Use `visudo`.
- Never patching, because "it is only a test server".
- Updating a production server in the middle of the working day without a window.

### Key ideas
- Sign in as a normal user and use sudo for single privileged commands; sudo is logged.
- Give each person an account and a key of their own, and grant sudo only where needed.
- Patching is the main habit: `apt update` refreshes the list, `apt upgrade` installs, and some updates need a reboot.
- Automate with unattended upgrades, Azure Update Manager or AWS Patch Manager, but test and schedule.

### Key terms
- **root**: the all-powerful administrator account on Linux.
- **sudo**: a command that runs another command with elevated rights, and logs it.
- **sudoers**: the configuration that says who may use sudo and for which commands.
- **apt**: the package manager for Debian and Ubuntu.
- **Unattended upgrades**: automatic installation of updates without a person running the command.

## Lesson 5: Connecting from Windows

You manage Linux from the laptop you already have, and for many administrators that laptop runs Windows. Until a few years ago that meant installing a separate program to open an SSH session. Windows now includes what you need, and the ticket for Jamal's server asks for something specific: Sofia must be able to sign in from her Windows laptop, using a key, and nobody else may reach the server. This lesson shows how to connect, how to test when it fails, and how to choose a route to the server that does not expose it to the internet.

### The tools Windows already has

Windows 10 (build 1809 and later), Windows 11 and Windows Server 2019 and later provide the **OpenSSH client** as an optional feature that is often already installed. In PowerShell or Windows Terminal, the `ssh` command works as it does on Linux, with the same options. If the command is missing, add the client under **Optional features**, or from an elevated PowerShell with `Add-WindowsCapability -Online -Name OpenSSH.Client~~~~0.0.1.0`. The same package provides `ssh-keygen` to make keys, `scp` and `sftp` to copy files over SSH, and `ssh-agent`.

Your keys live in a hidden folder named `.ssh` in your user profile, which PowerShell refers to as `$env:USERPROFILE\.ssh`. You make a key pair with `ssh-keygen` exactly as in Lesson 2, and you connect by naming the key with `-i`, the user and the address: `ssh -i <key> azureuser@10.30.1.4`. Older tools are still around: **PuTTY**, a long-standing Windows SSH program, uses its own `.ppk` key format, and you convert keys to move them in and out of it. For new work, Windows Terminal with OpenSSH is simpler, because the instructions you read for Linux apply unchanged.

### Typing the passphrase once

A key with a passphrase is safer, but typing the passphrase for every connection and every file copy is tiring. The **ssh-agent** service solves this: you load the key into it once, with `ssh-add`, it keeps the unlocked key in memory, and the SSH programs ask it for signatures. The service is disabled by default on Windows, so from an elevated PowerShell, because changing a service needs administrator rights, you set it to start automatically and start it. Microsoft's guidance uses the automatic start type so that the agent is back after a restart. The agent never exposes the key itself, only signatures, so the key stays protected.

### When the connection fails

When a connection does not work, work from the network upwards, because the error from SSH can be misleading. First ask: can my laptop reach port 22 on that address at all? `Test-NetConnection` with `-Port 22` tries to open a connection, and `TcpTestSucceeded : True` means the network path and the NSG allow it. If it says `False`, the problem is the route, a firewall or an NSG rule, and no amount of fiddling with keys will help. If the port is open but SSH says `Permission denied (publickey)`, the key or the username is wrong. Check that you are using the private key, not the `.pub` file, and the username for that image. Azure uses the administrator name you chose when you created the VM. AWS Ubuntu images use `ubuntu`, and Amazon Linux uses `ec2-user`. If SSH says `UNPROTECTED PRIVATE KEY FILE`, the permissions on your key are too wide, and the `icacls` command in the examples removes access for everyone but you.

A subtle trap is testing with a password after password sign-in was turned off. A refusal is then correct behaviour, not a fault, and it is in fact proof that your hardening works.

### Choosing how to reach the server

Opening port 22 to the whole internet gets you connected fastest and is the worst answer. There are better routes, in this order of preference.

**Azure Bastion** is a managed service in your virtual network that lets you open an SSH session from the Azure portal or, on the Standard tier or higher with native client support turned on, from your own SSH client with `az network bastion ssh`, without giving the VM a public IP address at all. The VM still needs its SSH port open to the Bastion subnet. If you sign in to Bastion with a private key from a local file, Microsoft says the key must be in the older format that begins `-----BEGIN RSA PRIVATE KEY-----`, so check the key format if Bastion rejects an Ed25519 key. A **VPN** to the virtual network gives your laptop an address inside the network, so you connect to the VM's private address, as with `10.30.1.4` in the examples. Both keep the SSH port off the internet. The last choice is a public IP address with an NSG rule that allows port 22 only from your own address. It works, but your address can change, and the rule needs removing when the job is done.

**Windows Subsystem for Linux (WSL)** is something else: it runs a real Linux environment on your laptop, which is a good place to practise commands and to run tools such as `cloud-init schema`, but it is not a server.

### Closing the ticket

Finish the work by checking each requirement from the ticket and writing down the evidence: key sign-in works, password sign-in is refused, updates are applied and the VM is tagged. Put the connection details in the ticket, meaning the host name or address, the username, which key is authorised and how the network access is controlled. Never put the private key there. A reviewer who reads the ticket later should be able to see, without asking you, that the server was reachable only by the people named, and that it was reachable only in the ways you chose. That is the difference between a server that works and a server you can prove is set up as requested.

### In practice

- Check that the OpenSSH client is available, and see its version:

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
ssh -V
```

- Create a key and connect with it:

```powershell
ssh-keygen -t ed25519 -C "jamal.okafor@contoso.example"
ssh -i $env:USERPROFILE\.ssh\id_ed25519 azureuser@10.30.1.4
```

- Test that port 22 is reachable before you blame the key:

```powershell
Test-NetConnection -ComputerName 10.30.1.4 -Port 22
```

- Start the agent and load your key (this needs an elevated PowerShell to change the service):

```powershell
Get-Service ssh-agent | Set-Service -StartupType Automatic
Start-Service ssh-agent
ssh-add $env:USERPROFILE\.ssh\id_ed25519
```

- Copy a file to the server, and fix a key permissions warning if SSH shows one:

```powershell
scp -i $env:USERPROFILE\.ssh\id_ed25519 .\notes.txt azureuser@10.30.1.4:/home/azureuser/
icacls $env:USERPROFILE\.ssh\id_ed25519 /inheritance:r /grant:r "$($env:USERNAME):(R)"
```

- Finish the ticket by checking each requirement: key sign-in works, password sign-in is refused, updates are applied and the VM is tagged. Write down the evidence.

### Common mistakes
- Saving the private key in a shared folder or a synced folder.
- Testing with a password after it was turned off, then thinking the VM is broken.
- Opening port 22 to `Any` to get connected quickly.
- Using the `.pub` file where the private key is needed.
- Using the wrong username for the image: Azure uses the name you chose, while AWS Ubuntu images use `ubuntu` and Amazon Linux uses `ec2-user`.

### Key ideas
- Windows includes the OpenSSH client, so `ssh`, `scp` and `ssh-keygen` work as on Linux.
- ssh-agent holds an unlocked key so you type the passphrase once.
- Troubleshoot from the network up: test port 22 first, then key and username.
- Prefer Bastion or a VPN to a public IP; if you must use one, restrict port 22 to your own address.

### Key terms
- **OpenSSH client**: the SSH program built into modern Windows.
- **ssh-agent**: a service that holds an unlocked private key for your session.
- **scp / sftp**: file copy tools that run over SSH.
- **WSL**: Windows Subsystem for Linux, a Linux environment on Windows.
- **known_hosts**: the file that stores the host keys of servers you have connected to.

## Lesson 6: Entra sign-in for Linux VMs and patch orchestration

Jamal's test went well, and the company now wants the same design for ten production web servers and a team of twelve engineers. With SSH keys, every engineer's public key has to be copied onto every server, which is 120 placements to track. When an engineer leaves, someone must remember to remove their key from each of the ten machines, and nobody is told if one was missed. Patching has the same scaling problem: ten servers updated by hand drift apart. Azure has two features that address both problems: signing in to Linux with Microsoft Entra ID, and having Azure orchestrate the patching.

### Signing in with Microsoft Entra ID

Microsoft Entra ID is the identity service you met in Module 10. **Entra sign-in for Linux VMs** lets people connect over SSH using their Entra identity instead of a local account and a per-server key. Behind the scenes it uses OpenSSH certificates: after you sign in to Entra, Azure issues you a short-lived SSH certificate, which the VM accepts because it trusts Entra. There is nothing to copy onto the servers and nothing long-lived to steal.

Access is decided by Azure roles (Module 11). Two built-in roles control who may sign in. **Virtual Machine Administrator Login** lets a person sign in with administrator rights and use sudo without any further prompt. **Virtual Machine User Login** lets them sign in as a regular user without sudo. You assign a role at the VM, resource group, subscription or management group scope. Microsoft recommends the resource group or higher, which avoids hitting the limit on role assignments per subscription, and its steps assign the role on the resource group that holds the VM and its network interface, public IP address and similar resources. When an engineer leaves and their account is disabled, or when you remove them from the group that holds the role, access disappears from every server at once.

An important detail is that being Owner or Contributor on a VM does not allow you to sign in to it. Microsoft separates the people who control machines from the people who can log in to them on purpose, and the separation is audited.

Because the sign-in goes through Entra, the policies from Module 13 apply to SSH too: Conditional Access can demand multifactor authentication for the application called Azure Linux VM Sign-In.

### What the VM needs

The feature needs three things on the VM. A **system-assigned managed identity** (Module 14), the VM extension called **AADSSHLoginForLinux**, which installs the software that checks the certificate, and outbound access over port 443 to the Microsoft endpoints it uses, including the sign-in service and the Azure instance metadata address. If the VM sits behind a restrictive firewall, outbound rules must allow them. Microsoft publishes the list of supported distributions, which covers current Ubuntu, Debian, Red Hat, SUSE and others, so check it before relying on the feature. A client needs the Azure CLI with its `ssh` extension, which you add with `az extension add --name ssh`. The portal option **Login with Microsoft Entra ID** on the Management tab sets up the identity and the extension for you. On an existing VM the extension needs a running VM agent and at least 1 GB of memory, or its installation fails.

Keep a fallback. Leave one local administrator account with an SSH key stored securely, because if sign-in breaks, for example when the identity is disabled, you still need a way in. Removing the local account in the same change that enables Entra sign-in is a classic way to lock yourself out.

### Letting Azure orchestrate the patching

For updates, **automatic VM guest patching** lets Azure assess and install critical and security patches for you. When you set the VM's **patch mode** to `AutomaticByPlatform`, Azure checks the VM for missing patches every few days and installs them during the VM's off-peak hours, in its own time zone. The point of the word orchestration is the order: Azure follows availability-first rules, so VMs in different availability zones are not patched at the same time, and VMs in one availability set are patched one update domain at a time. A bad update therefore cannot take down every server simultaneously, because health is checked as it goes.

There are limits worth knowing. It works only for VMs created from the platform images on Microsoft's supported list, not custom images, and it installs only patches classified as critical or security. The Ubuntu 24.04 `server` image used in this module is on that list, but always check the list for the exact publisher, offer and SKU you deploy. If you need other classes of patches, or a schedule of your own with a fixed maintenance window, use **Azure Update Manager**, which also reports on missing patches across a fleet. Assessment, which is looking for what is missing, and installation are separate: you can assess every day and install only inside a window. Some patches need a reboot, so choose a window that your users can tolerate and test on a small group first.

On AWS the same goals are reached with different services. **EC2 Instance Connect** and **Systems Manager Session Manager** replace long-lived key distribution for sign-in: Instance Connect pushes a temporary public key to the instance metadata, where it stays for 60 seconds, and Session Manager opens a shell through the Systems Manager service without opening port 22 at all. **Systems Manager Patch Manager** schedules and reports patching across many instances in the same spirit as Azure Update Manager. The names differ, but the design question is the same: tie access to a central identity, and patch in controlled groups.

### In practice

- Create the VM with a managed identity, enable the extension, and assign a role to an engineer group. The identity is required, so the first command includes `--assign-identity`:

```bash
az vm create \
  --resource-group rg-web-prod --name vm-web-01 \
  --image Canonical:ubuntu-24_04-lts:server:latest \
  --assign-identity --admin-username azureuser --generate-ssh-keys

az vm extension set \
  --publisher Microsoft.Azure.ActiveDirectory \
  --name AADSSHLoginForLinux \
  --resource-group rg-web-prod --vm-name vm-web-01

az role assignment create \
  --role "Virtual Machine Administrator Login" \
  --assignee-object-id <group-object-id> --assignee-principal-type Group \
  --scope $(az vm show -g rg-web-prod -n vm-web-01 --query id -o tsv)

az ssh vm --resource-group rg-web-prod --name vm-web-01
```

`az ssh vm` fetches the short-lived certificate and opens the session. You must be signed in with `az login` first.

- Alternatively, tick **Login with Microsoft Entra ID** when creating the VM in the portal, which adds the extension and identity for you.
- Turn on automatic guest patching by adding `--patch-mode AutomaticByPlatform` to `az vm create`, and check results under Azure Update Manager. Enablement can take a few hours because it happens in the VM's off-peak time.

### Common mistakes
- Turning on Entra sign-in and removing the local fallback account in the same step.
- Assigning Administrator Login to everyone when most people need User Login.
- Patching every VM in the same window, so a bad update affects the whole service.
- Assuming patching is on because the OS has an updater, when the VM's patch mode was never set.

### Key ideas
- Entra sign-in replaces per-server keys with short-lived certificates, authorised by Azure roles.
- It needs a system-assigned managed identity, the AADSSHLoginForLinux extension and outbound access; keep a local fallback account.
- Administrator Login gives sudo, User Login does not; Owner or Contributor alone does not allow sign-in.
- `AutomaticByPlatform` patches critical and security updates in an availability-first order; Update Manager adds schedules and other classes.

### Key terms
- **Entra sign-in for Linux**: signing in over SSH with a Microsoft Entra identity, authorised by Azure roles.
- **Virtual Machine Administrator Login**: the Azure role that grants sign-in with sudo rights.
- **Patch orchestration**: letting Azure schedule, order and install updates across VMs.
- **Maintenance window**: an agreed time when updates and reboots may happen.

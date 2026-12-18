# Module 20: Deploying Linux Virtual Machines

Most servers in the cloud run Linux, and many Windows administrators meet their first one through a ticket like "I need a test server". The skills are different from Windows: there is no password and no remote desktop. You sign in with a key over SSH, you configure the machine on first boot with a text file, and you keep it patched from the command line. This module shows how to deploy a Linux VM in Azure safely, with the AWS equivalents named along the way.

## Lesson 1: Creating a Linux VM

A Linux VM is built from the same parts as a Windows VM: a subscription, a resource group, a region, a size, an image, a disk and a network interface (Modules 18 and 19). The image and the sign-in method are what change.

### Key ideas
- Choose the image from a trusted publisher. For Ubuntu in Azure the publisher is `Canonical`, with offers such as `ubuntu-24_04-lts`. Red Hat, SUSE, Debian and others publish their own. Pick a **long-term support (LTS)** release that is still supported, and check the vendor's support dates.
- An image is identified by four values: **publisher**, **offer**, **SKU** and **version**. Using `latest` as the version gives the newest build of that SKU at creation time.
- A Linux VM is usually cheaper than a Windows VM of the same size, because there is no Windows licence in the price. Some distributions, such as Red Hat and SUSE, add a subscription charge to the hourly price.
- The same size, region and quota rules apply as for Windows. Prefer a Generation 2 image with **Trusted launch** where the image supports it.
- You choose an **administrator username** and an **authentication type**: an SSH public key or a password. Use a key (Lesson 2). Some names, such as `root` and `admin`, are not allowed as the Azure administrator username.
- Creation also makes a managed OS disk, a network interface and, unless you say otherwise, a public IP address and a network security group (NSG). As with Windows, take care that port 22 is not open to the whole internet.
- Add **tags** (`owner`, `costcentre`) at creation so the cost has an owner from day one (Module 7).
- The AWS equivalent is launching an **EC2 instance** from an **Amazon Machine Image (AMI)** with a **key pair**, an **instance type** and a **security group**.

### In practice
- List the Ubuntu images that Canonical publishes, to find the exact offer and SKU name before you use it:

```bash
az vm image list --publisher Canonical --offer ubuntu-24_04-lts --all --output table
```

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

- Read the output. It includes the public IP address if one was created, the private IP address and the power state.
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

### Key terms
- **Image**: a template of an operating system used to create a VM.
- **Publisher, offer, SKU**: the three names that, with a version, identify an image.
- **LTS**: long-term support, a release that gets security updates for several years.
- **Admin username**: the first account on the VM, created at deployment.
- **AMI**: Amazon Machine Image, the AWS term for a VM image.

## Lesson 2: SSH keys instead of passwords

**Secure Shell (SSH)** is how you manage Linux servers remotely, on TCP port 22. Passwords are guessed by automated attacks all day. An SSH key pair is far harder to guess, and it is the normal way to sign in to a cloud Linux server.

### Key ideas
- An SSH key is a **pair**: a **private key** that stays on your computer and a **public key** that you put on the server. The server uses the public key to check that you hold the private key, and the private key never crosses the network.
- The public key is safe to share. The private key is a secret: protect it like a password, never email it, never commit it to a repository, and use a **passphrase** on it.
- Common key types are **Ed25519** and **RSA**. Ed25519 keys are short and a good default. Where RSA is needed, use at least 3072 bits. Check the current Azure documentation for the key types and sizes it accepts.
- Azure puts the public key in the administrator's `~/.ssh/authorized_keys` file on the VM. On AWS, you pick a key pair when you launch an EC2 instance, and AWS puts the public key on the default user.
- When you choose SSH key authentication in Azure, **password authentication is turned off** for SSH on the VM. You can confirm it on the server: the setting `PasswordAuthentication no` means passwords are refused.
- The first time you connect, SSH shows the server's **host key fingerprint** and asks you to trust it. It saves the answer in `known_hosts`, and warns you if the fingerprint later changes.
- SSH refuses a private key file that other users can read, so the file permissions matter.
- Keys need managing like any other credential. Use a separate key per person, remove a key from `authorized_keys` when someone leaves, and do not share one private key with a team.
- In larger organisations, keys are replaced by short-lived certificates or by **Microsoft Entra sign-in** to Linux VMs, which ties access to roles (Module 11).

### In practice
- Create a key pair with a passphrase, on your own computer:

```bash
ssh-keygen -t ed25519 -C "jamal.okafor@contoso.example"
```

- Use an existing public key when you create the VM, instead of generating one:

```bash
az vm create \
  --resource-group rg-dev-test --name vm-dev-test-weu-001 \
  --image Canonical:ubuntu-24_04-lts:server:latest \
  --admin-username azureuser \
  --authentication-type ssh \
  --ssh-key-values ~/.ssh/id_ed25519.pub
```

- On the server, check that password login is switched off. The first command shows the effective value and the second shows where it is set:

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

### Common mistakes
- Sharing one private key between several people.
- Storing a private key in a Git repository, a chat message or a ticket.
- Creating a key with no passphrase on a laptop that is not encrypted.
- Pasting the private key instead of the public one (the public file ends in `.pub`).
- Turning password authentication back on "to make it easier".

### Key terms
- **SSH**: Secure Shell, an encrypted protocol for remote command-line access, on TCP port 22.
- **Private key**: the secret half of a key pair, kept on your computer.
- **Public key**: the shareable half of a key pair, placed on the server.
- **authorized_keys**: the file that lists the public keys allowed to sign in as a user.
- **Passphrase**: a password that protects a private key file.

## Lesson 3: Cloud-init and custom data

A new VM is a blank machine. **cloud-init** is the standard tool that configures a Linux cloud VM on its **first boot**, from a text file you supply when you create it. It is how you install packages, create users and write files without logging in by hand.

### Key ideas
- Cloud-init is built into the major Linux cloud images, including Ubuntu. Azure passes your file to the VM as **custom data**. AWS calls the same thing **user data**.
- The most readable format is a **cloud-config** file: YAML that starts with the exact line `#cloud-config`. A script that starts with `#!/bin/bash` also works, but cloud-config is easier to read and reuse.
- Common cloud-config keys include `package_update`, `package_upgrade`, `packages`, `users`, `write_files` and `runcmd`. See the cloud-init documentation for the full list.
- Cloud-init runs **once**, at the first boot. Changing the custom data on a running VM does not apply it again. Use cloud-init to build servers that start out right, and other tools to change them later.
- Custom data is **not a safe place for secrets**. Anyone who can read the VM's configuration, or sometimes anyone on the VM, can read it. Put secrets in a key vault and give the VM a managed identity (Module 14).
- The size limit for Azure custom data is 64 KB before encoding. For larger jobs, have the file download and run a script.
- Because the file is text, it can be kept in source control, reviewed and reused. That is the first step towards **infrastructure as code**.
- A mistake in the file may not stop the VM from being created. The VM can be running and still be half configured, so always check the logs.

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

### Key terms
- **cloud-init**: the tool that configures a cloud Linux VM on first boot.
- **Custom data / user data**: the text supplied to a VM at creation, on Azure and AWS.
- **cloud-config**: the YAML format used by cloud-init, starting with `#cloud-config`.
- **First boot**: the first start of a new VM, when cloud-init runs.
- **Infrastructure as code**: describing infrastructure in files that can be reviewed and reused.

## Lesson 4: Users, sudo and updates

A running Linux server needs the right accounts and current patches. Both are your job: the cloud provider secures the hardware, but the guest operating system is yours (Module 2).

### Key ideas
- You do not sign in as **root**. You sign in as a normal user and use **sudo** to run a single command with root's rights. Sudo commands are logged, which gives a record of who did what.
- The administrator that Azure creates, such as `azureuser`, can use sudo, normally without being asked for a password, so protect that account with its key. Another user you add gets only the access you give.
- Create a **separate account for each person**, and add them to the `sudo` group only if they need administrator rights. Give a service its own account without a login shell.
- Least privilege (Module 9) applies on Linux: use groups and specific `sudoers` rules for specific commands, and edit sudoers with `visudo`, which checks the syntax before saving.
- To let a person sign in, put their public key in `~/.ssh/authorized_keys` for their account, with the right permissions.
- **Patching** is the main habit. On Ubuntu and Debian, use `apt update` then `apt upgrade`. On Red Hat family systems, use `dnf upgrade`. The `update` step refreshes the list of packages, and the `upgrade` step installs them.
- Some updates need a **reboot**, such as a new kernel. On Ubuntu, the file `/var/run/reboot-required` appears when one is waiting.
- **Unattended upgrades** can install security updates by themselves. In Azure, **Azure Update Manager** can assess and schedule updates for many VMs, Windows and Linux, from one place. On AWS, **Systems Manager Patch Manager** does the same.
- Test updates on a non-production server first, schedule a maintenance window for production, and take a snapshot before a large change (Module 21).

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

- Apply the available updates:

```bash
sudo apt update
sudo apt upgrade -y
```

- Check whether a reboot is needed:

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

### Key terms
- **root**: the all-powerful administrator account on Linux.
- **sudo**: a command that runs another command with elevated rights, and logs it.
- **sudoers**: the configuration that says who may use sudo and for which commands.
- **apt**: the package manager for Debian and Ubuntu.
- **Unattended upgrades**: automatic installation of updates without a person running the command.

## Lesson 5: Connecting from Windows

Many cloud administrators work from Windows laptops. Windows now includes what you need to manage Linux servers, so you do not need extra software to follow the earlier lessons.

### Key ideas
- Current versions of Windows 10, Windows 11 and Windows Server include the **OpenSSH client**. In PowerShell or Windows Terminal, the `ssh` command works as it does on Linux. If it is missing, add the optional feature **OpenSSH Client**.
- Your keys live in `$env:USERPROFILE\.ssh\`. Create them with `ssh-keygen`, as in Lesson 2.
- If SSH says the private key permissions are too open, remove access for other users with `icacls`.
- The **ssh-agent** service remembers an unlocked key for the session, so you type the passphrase once. It is disabled by default and can be set to start manually.
- **PuTTY** and its `.ppk` key format are still common. Windows Terminal with OpenSSH is simpler, and the `ssh` options are the same as on Linux.
- To reach the VM you need a route to it and an NSG that allows port 22 from your address only. The better routes are **Azure Bastion**, which supports SSH sessions, or a **VPN** to the virtual network. A public IP address with a narrow rule is the last choice (see Module 19).
- **Windows Subsystem for Linux (WSL)** gives you a Linux shell on your laptop. It is useful for practising Linux commands, but it is not a server.
- For file transfer, `scp` and `sftp` use the same SSH keys and the same port.
- Save the connection details for the ticket: the host name or address, the username, the key used and how access is controlled. Never put the private key in the ticket.

### In practice
- Check that the OpenSSH client is available, and see its version:

```powershell
Get-WindowsCapability -Online -Name 'OpenSSH.Client*'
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
Set-Service -Name ssh-agent -StartupType Manual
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

### Key terms
- **OpenSSH client**: the SSH program built into modern Windows.
- **ssh-agent**: a service that holds an unlocked private key for your session.
- **scp / sftp**: file copy tools that run over SSH.
- **WSL**: Windows Subsystem for Linux, a Linux environment on Windows.
- **known_hosts**: the file that stores the host keys of servers you have connected to.

## Lesson 6: Entra sign-in for Linux VMs and patch orchestration

SSH keys work, but they pile up: every engineer's public key ends up on every server, and nobody notices when someone leaves. Two Azure features reduce that work: signing in with Microsoft Entra ID, and letting Azure orchestrate patching.

### Key ideas
- **Microsoft Entra ID sign-in for Linux VMs** lets users SSH in with their Entra identity instead of a local account and a per-server key. Access is decided by Azure roles, so removing the role removes access everywhere.
- It uses a VM extension, **AADSSHLoginForLinux**, and a system-assigned **managed identity** on the VM. The VM must be able to reach the Entra and Azure endpoints it needs. Check Microsoft's current list of supported Linux distributions before relying on it.
- Two Azure roles control who may sign in: **Virtual Machine Administrator Login** (sign in with sudo rights) and **Virtual Machine User Login** (regular user, no sudo). Assign them at the VM, resource group or subscription scope.
- Users sign in with the Azure CLI, which gets a short-lived certificate for them, or with an SSH client that supports the same flow. Conditional Access and MFA from lessons in module 13 then apply to the SSH login.
- Keep a **local administrator account with an SSH key** as a fallback, stored securely. If Entra sign-in breaks, you still have a way in.
- **Automatic VM guest patching** lets Azure assess and install updates on a schedule, and applies patches to VMs in **availability sets and zones in order**, so not every VM reboots at once. Set the VM's **patch mode** to `AutomaticByPlatform`.
- Patch **assessment** (what is missing) and patch **installation** are separate settings. You can assess every day and install only in a maintenance window using **Azure Update Manager**.
- Classify patches (for example critical and security) and test on a small group first. Reboots can be required, so pick a window users can tolerate.
- AWS reaches the same goals with **EC2 Instance Connect** or **Systems Manager Session Manager** for sign-in, and **Systems Manager Patch Manager** for patching.

### In practice
- Enable the extension and assign a role to an engineer group:

```bash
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

- Alternatively, tick **Login with Microsoft Entra ID** when creating the VM in the portal, which adds the extension and identity for you.
- Turn on automatic guest patching with `--patch-mode AutomaticByPlatform` when creating the VM, and check results under Azure Update Manager.

### Common mistakes
- Turning on Entra sign-in and removing the local fallback account in the same step.
- Assigning Administrator Login to everyone when most people need User Login.
- Patching every VM in the same window, so a bad update affects the whole service.
- Assuming patching is on because the OS has an updater, when the VM's patch mode was never set.

### Key terms
- **Entra sign-in for Linux**: signing in over SSH with a Microsoft Entra identity, authorised by Azure roles.
- **Virtual Machine Administrator Login**: the Azure role that grants sign-in with sudo rights.
- **Patch orchestration**: letting Azure schedule, order and install updates across VMs.
- **Maintenance window**: an agreed time when updates and reboots may happen.

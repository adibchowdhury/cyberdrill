# Module 19: Deploying Windows Virtual Machines in Azure

A Windows server in the cloud is a job most Windows administrators will do many times: a file server, an application server, a domain-joined member server. The steps are the ones you know, but the decisions around them are new. Who can reach the machine, which ports are open, which disks it has and who pays for the Windows licence. This module follows one realistic job from start to finish: a finance team needs a file and application server, and you build it in Azure safely, from the image to the domain join and the licence.

## Lesson 1: Creating a Windows VM

The finance team at a firm called Contoso has asked for a new server to host its reporting application. You already know from Module 18 what a virtual machine is and that its size decides how much CPU and memory it gets. This lesson is about the act of creating one: which values you must supply, which of them you cannot change later, and which extra resources Azure builds for you without being asked. Getting these right at the start saves you from rebuilding the server a month later.

### The values you must decide first

Azure will not create a VM until you have answered a short list of questions, and the answers fall into two groups. The first group says where the VM lives and who owns it. The **subscription** is the billing and access boundary you work in. The **resource group** is the folder that holds the VM and everything attached to it, so that you can manage, tag and delete them together (Module 7). The **region** is the part of the world whose data centres will run the machine. Contoso is based in Europe and its users are there, so you choose West Europe. A region is fixed once the VM exists: to move to another one you build a new VM and copy the data across, so decide with the users' location, legal rules about where data may be stored and the price in mind.

The second group says what the VM is. The **name** identifies it and, for a Windows VM, is limited to 15 characters for the computer name inside Windows, which is the older NetBIOS limit. Azure's resource name can be longer, so a convention such as `vm-fin-prod-weu-001` (workload, environment, region, number, as in Module 7) is useful for the resource but you may need a shorter Windows computer name. The **image** is the template the operating system is copied from. The **size** picks the CPU, memory and disk limits (Module 18). The name and region cannot be changed afterwards; the size can, with a restart.

### Choosing an image

An image is a ready-made disk containing an installed, activated copy of an operating system. Microsoft publishes Windows Server images under the publisher name `MicrosoftWindowsServer`, and each image is identified by four parts: publisher, offer, SKU and version. For Windows Server the offer is `WindowsServer` and the SKU names the release and edition, for example `2022-datacenter-azure-edition` or `2025-datacenter-azure-edition`. The version `latest` means "the newest build of this SKU", which includes the most recent security updates, so a freshly created VM starts close to fully patched.

Two choices in the SKU name matter. **Datacenter** and **Standard** are the editions; on Azure the licence is rented by the hour, so Datacenter is normally the one you see. **Azure Edition** images are built for Azure and support extra features such as hotpatching, which installs some security updates without a reboot. Hotpatching works only on certain SKUs: for Windows Server 2025 the Azure Edition SKUs support it, while for Windows Server 2022 it is the SKUs with `Hotpatch` or `Core` in the name. Check Microsoft's hotpatch page for the current list before you rely on it. Names ending in `-core` install **Server Core**, which has no desktop. A Core server is smaller and has less to attack, but it only offers a command prompt and PowerShell. If your finance team expects to open Remote Desktop and see a normal Windows desktop, you must pick the image with the desktop experience, which has no `-core` in its name. Choose a release Microsoft still supports, and check the current image list rather than copying an old document.

### The local administrator account

When Azure builds the VM it creates one local administrator account, and you supply its username and password. The username can be at most 20 characters, and some usernames such as `administrator` and `admin` are rejected because attackers try them first. In the portal and the Azure CLI the password must be between 12 and 123 characters (Azure PowerShell accepts 8 to 123), and it must meet complexity rules (Microsoft lists lower case letters, upper case letters, a digit and a special character), and a list of well-known weak passwords is refused. Treat these credentials as a way in for emergencies and for the first domain join, not as the account people use daily. Passing the password on a command line puts it in your shell history, so read it from a prompt or a secret store. Module 14 explained why identities managed by Azure are better than stored passwords, and Lesson 4 of this module moves the server to proper domain sign-in.

### What Azure builds around the VM

Creating a VM is really creating a small group of linked resources, and it helps to know them because each one can cost money and each one can be misconfigured. You get a **managed OS disk** holding Windows, which exists independently of the VM and is billed on its own. You get a **network interface (NIC)**, the virtual network card that connects the VM to a subnet and carries its private IP address. Unless you say otherwise the portal also creates a **public IP address**, so the VM can be reached from the internet, and a **network security group (NSG)**, a list of allow and deny rules, and it opens port 3389 for Remote Desktop if you ticked the box. A public IP with RDP open is the most common beginner mistake in Azure, and the next lesson shows how to avoid it.

Also decide on the **availability option**. A single VM in a single zone works but is not highly available, because if that data centre has a problem the VM goes with it. Zones, sets and scale sets are covered in Module 22; for now, remember that "it runs" does not mean "it survives a failure". For security type, use **Trusted launch** with Generation 2 images, which Azure now makes the default state for new Generation 2 VMs, so check that you have not turned it off. It turns on Secure Boot, which stops unsigned boot software, and a **virtual TPM**, a software version of the hardware chip that stores keys and measurements, so the VM can prove it started in a known state.

### Tags and the cost trail

Add tags while you create the VM, not afterwards. A tag is a name and value pair such as `owner=sofia.patel` and `costcentre=FIN-100`. They let finance split the bill and let you find whoever to ask before deleting something. Tags on the VM are not always copied to its disk, NIC and IP address, so a server built without tags leaves a trail of untraceable resources. On AWS the same job is launching an **EC2 instance** from a Windows Server **AMI** (the image), using a **key pair** to decrypt the first administrator password, a **security group** in place of the NSG and an **instance profile** to give the machine an IAM role.

### In practice

You can create the server in the portal, but a command can be reviewed and repeated. This Azure CLI command creates the Contoso server with no public IP address and no open RDP rule. Billing starts the moment it succeeds:

```bash
az vm create \
  --resource-group rg-finance-prod \
  --name vm-fin-prod-weu-001 \
  --image MicrosoftWindowsServer:WindowsServer:2022-datacenter-azure-edition:latest \
  --size Standard_D4s_v5 \
  --admin-username finadmin \
  --admin-password "$ADMIN_PASSWORD" \
  --public-ip-address "" \
  --nsg-rule NONE \
  --tags owner=sofia.patel costcentre=FIN-100
```

`--image` takes the publisher, offer, SKU and version in that order. `--public-ip-address ""` stops Azure creating a public address and `--nsg-rule NONE` stops it adding an RDP rule. `$ADMIN_PASSWORD` is read from a variable, so the secret is not typed into the command. The same job in PowerShell prompts for the credential:

```powershell
$cred = Get-Credential -Message 'Local administrator for the new VM'
New-AzVM -ResourceGroupName rg-finance-prod -Name vm-fin-prod-weu-001 `
  -Location westeurope -Image Win2022AzureEdition `
  -Size Standard_D4s_v5 -Credential $cred
```

Afterwards open the resource group in the portal. You should see the VM, an OS disk, a network interface and an NSG, with your tags on the VM.

### Common mistakes

- Accepting the portal defaults, including a public IP address and an open RDP port.
- Putting the administrator password in a script, a ticket or a chat message.
- Choosing a size or region before checking the quota and availability.
- Leaving out tags and trying to find the owner months later.
- Choosing a Server Core image and then wondering why there is no desktop, or using an unsupported Windows Server version because an old document said so.

### Key ideas

- A VM needs a subscription, resource group, region, name, image, size and an administrator account; the region and name cannot be changed later.
- An image is identified by publisher, offer, SKU and version, and `latest` gives the newest patched build of that SKU.
- Creating a VM also creates an OS disk, a network interface and, by default, a public IP and an NSG.
- Trusted launch, tags and a deliberate availability choice belong in the first deployment, not as afterthoughts.

### Key terms

- **Image**: a template disk from which a VM's operating system is created.
- **Trusted launch**: Generation 2 VM security features, including Secure Boot and a virtual TPM.
- **Azure Edition**: a Windows Server image built for Azure, with features such as hotpatching on supported releases.
- **Server Core**: an installation of Windows Server with no desktop, managed by command line and remote tools.
- **Network security group (NSG)**: a set of allow and deny rules for traffic to a subnet or network interface.

## Lesson 2: Connecting with RDP and Bastion

The server exists. Now the finance administrators need to sign in to it and manage it. Windows servers are managed with **Remote Desktop Protocol (RDP)**, which shows the server's desktop on your screen and listens on TCP port 3389. This lesson is about how you reach that port, because the route you choose decides whether the server is safe. A badly chosen route is the most common way a new cloud server is broken into.

### Why an open RDP port is dangerous

A public IP address is reachable by anyone on the internet, and automated scanners walk through every public address constantly, looking for open remote-access ports. If you have a public IP on the VM and an NSG rule allowing port 3389 from `Any`, that scanning will find it within hours. The scanners then try common usernames and passwords, thousands of times a day. A single weak password, or a leaked one, gives an attacker a full desktop on your server. Remote Desktop also has had serious software flaws from time to time, so even a strong password does not make an exposed port safe.

The principle that follows is simple: management ports should not be reachable from the internet. Instead, you reach the server's **private IP address**, the address from the virtual network's own range, such as 10.20.1.4, which is not routable from outside. The question becomes how an administrator who is not inside that network gets to it. There are four common answers.

### Four ways to reach a private server

The first is **Azure Bastion**, a managed service you place in your virtual network. You open the VM's page in the Azure portal, choose Connect and Bastion, and the desktop appears in your browser tab. The connection from your browser to Bastion uses TLS on port 443, and Bastion then talks RDP to the VM across the private network. The VM never needs a public IP address. Bastion needs its own subnet, which must be named exactly `AzureBastionSubnet`, and for the Basic, Standard and Premium SKUs that subnet must be at least a /26, which gives 64 addresses. Bastion also needs a Standard SKU public IP address of its own; that address belongs to Bastion, not to your VM. Bastion is billed by the hour for as long as it exists, on top of the VM, so it is the right tool for a production network and a poor one to leave running in an idle test subscription. A lighter Developer SKU exists for occasional connections with limits; read the current Bastion page to see exactly what it supports.

The second is a **VPN gateway** or **ExpressRoute** connection (Module 36). These join the office network to the virtual network, so a finance administrator at their desk reaches 10.20.1.4 as if the server were in the next room. This suits an organisation that already has a site-to-site link, and it needs no change on the VM at all.

The third is **just-in-time (JIT) VM access**, a feature of Microsoft Defender for Cloud that needs the Defender for Servers Plan 2 plan. The RDP rule stays closed. When an administrator asks, and is allowed, Defender adds a rule that opens port 3389 for that person's IP address only, for a time they choose, and removes it afterwards. The VM does need a public address for that route, but the port is open only briefly.

The fourth is the last resort: an NSG rule that allows RDP from the internet, but only from one known IP address, with a note of who asked for it and when it will be removed. Never use `Any` as the source. Treat it as a temporary repair, not a design.

Think of the VM as sitting inside a protected network, and of each method above as a different door into it, with Bastion as a guarded reception desk in front of the door.

### Who may sign in

Choosing the route only decides who can reach the sign-in screen. You still decide who can sign in. A shared local administrator password, known to the whole team, means nobody can tell who made a change and everyone must be told when someone leaves. Prefer named accounts, either domain accounts (Lesson 4) or Microsoft Entra accounts, so that sign-ins can be traced to a person and removed when that person leaves. Modules 9 to 13 explain the identity side in detail. On AWS the same pattern uses **Systems Manager Session Manager** and **Fleet Manager** for browser-based access without an open port, and **EC2 Instance Connect Endpoint** to reach instances in private subnets.

### In practice

Create Bastion for the finance network. The three steps are the subnet, the public IP and the Bastion host itself:

```bash
az network vnet subnet create \
  --resource-group rg-finance-prod --vnet-name vnet-fin-prod-weu \
  --name AzureBastionSubnet --address-prefixes 10.20.255.0/26

az network public-ip create \
  --resource-group rg-finance-prod --name pip-bas-fin-prod \
  --sku Standard --allocation-method Static

az network bastion create \
  --resource-group rg-finance-prod --name bas-fin-prod-weu \
  --vnet-name vnet-fin-prod-weu --public-ip-address pip-bas-fin-prod \
  --sku Basic
```

Now open the VM in the portal, choose **Connect**, then **Bastion**, and enter the account. Next, prove that no rule leaves RDP open to the world:

```bash
az network nsg rule list --resource-group rg-finance-prod \
  --nsg-name vm-fin-prod-weu-001-nsg --output table
```

Read the output for any row whose destination port is 3389 or `*` and whose source is `*`, `Any` or `Internet`. If you find one, remove it. From a Windows PC on the office network with a VPN route, this test confirms the private path works:

```powershell
Test-NetConnection -ComputerName 10.20.1.4 -Port 3389
```

`TcpTestSucceeded : True` means the port answered over the private network. From the internet it should fail.

### Common mistakes

- Allowing RDP from `Any` "just for today" and forgetting to remove it.
- Deploying Bastion and also leaving a public IP and open RDP rule on the VM.
- Naming the Bastion subnet anything other than `AzureBastionSubnet`, or making it too small.
- Leaving Bastion running in a test subscription when nobody uses it, so it keeps billing.
- Sharing one local administrator password with the whole team.

### Key ideas

- Management ports should not face the internet; reach the VM through its private IP address.
- Bastion gives browser-based RDP over port 443 without a public IP on the VM, using a dedicated subnet named `AzureBastionSubnet`.
- A VPN or ExpressRoute link and just-in-time access are the other safe routes; a narrow, temporary NSG rule is the last resort.
- Reaching the screen is not the same as being allowed in: use named accounts so sign-ins are traceable.

### Key terms

- **RDP**: Remote Desktop Protocol, used to manage Windows machines remotely, on TCP port 3389.
- **Azure Bastion**: a managed service for browser-based RDP and SSH without a public IP on the VM.
- **Just-in-time access**: opening a management port only for an approved person and time.
- **VPN gateway**: a service that connects a virtual network to an office network or a single user over an encrypted tunnel.
- **Inbound rule**: an NSG or firewall rule that allows or denies traffic coming into a resource.

## Lesson 3: Disks and networking defaults

The portal fills in many settings for you, and they work. A lab server built from the defaults will run. A production server built from them often carries mistakes that show up months later, when a disk fills or an application cannot find the server's address. This lesson goes through the two sets of defaults that most often need changing: how the VM stores data, and how it is addressed on the network.

### The disks a Windows VM comes with

Every Azure VM has a **managed OS disk**. Azure looks after the underlying storage, replicates it and hands you a disk by name, size and type. A Windows Server image gives the OS disk 127 GiB by default. The first rule of server storage carries over from on premises: keep Windows on its own volume and put applications and data somewhere else. If a database fills `C:`, Windows itself runs out of room and may stop working, and you cannot move the data off easily afterwards.

Most sizes also include a **temporary disk**, normally shown as the `D:` drive in Windows. It lives on the physical host that runs your VM and is very fast and free of charge, which is why Azure puts the page file on it. But it is not durable. If the VM is redeployed, moved to another host or stopped and deallocated, its contents are lost. Use it for scratch data and the page file, never for anything you would miss. Some VM sizes have no temporary disk at all.

For real data, attach **data disks**: separate managed disks that you can resize, detach, snapshot and back up independently of the OS disk (Lesson 21 returns to this). For Contoso, a 256 GiB data disk for the finance share keeps the share's life separate from Windows.

### Choosing a disk type

Azure offers several kinds of managed disk, and the choice is a trade between speed and price. From cheapest to fastest: **Standard HDD** (spinning disks, for backups and rarely used data), **Standard SSD** (solid-state, for web servers and light workloads), **Premium SSD** (for production servers and databases), **Premium SSD v2** (for demanding workloads with settings you tune yourself) and **Ultra Disk** (the highest performance, for the most input/output-hungry databases). Speed is measured in **IOPS**, the number of read and write operations per second, and in throughput, how many megabytes per second can move. Two limits apply at once: the disk's own limit, which grows with its size and type, and the VM size's limit. A fast disk on a small VM is held back by the VM, and a large VM with a slow disk is held back by the disk. Match them.

A brand-new data disk arrives **raw**: it has no partition table and no file system, so Windows shows it as unavailable to store files until you initialise it, create a partition and format it. People often think the attach failed when this is the missing step.

### Encryption at rest

Managed disks are encrypted on the storage side by default using keys that Microsoft manages, so a stolen physical drive would be unreadable. If your rules require you to hold the keys yourself, **customer-managed keys** held in Azure Key Vault give that control. **Encryption at host** goes further by also encrypting the temporary disk and the data on its way from the host to storage. Which option you need is a question for your security and compliance team, and the current Microsoft Learn disk encryption pages list exactly what each option covers. Module 42 returns to storage encryption.

### Addresses and the network

The portal places a new VM into a **virtual network** and **subnet** and gives its network interface a **private IP address** from the subnet's range. That address is "dynamic" by default, but in practice it does not change as long as the VM exists, even after a restart. It can change if you delete and recreate the NIC. If another system, such as a backup job or a firewall rule, has the address written down, set it to **static** so it is reserved for that NIC. Better still, give the server a name in **private DNS** and have other systems use the name, so that a change to the address does not break them.

The default NSG rules allow traffic between resources in the same virtual network, allow the Azure load balancer's health probes, and allow outbound traffic to the internet, while denying other inbound traffic from outside. Whatever rules you add, such as an RDP exception, sit on top of these.

Outbound access is changing. Historically a VM with no public IP could still reach the internet using a **default outbound IP** that Azure assigned invisibly. That address was shared, not owned by you and could change. Microsoft is moving away from it: for virtual networks created with API versions released after 31 March 2026, new subnets are private by default, and VMs in them need an explicit outbound method to reach the internet, including Microsoft's own services such as Windows activation and update. The usual explicit method is a **NAT gateway** attached to the subnet, which gives all VMs in it one stable outbound public address. Other options are a load balancer's outbound rules or a public IP address on the VM. Check the current Microsoft Learn page on default outbound access for the dates, because your server's first Windows Update may fail otherwise.

### In practice

Attach a new 256 GiB Premium SSD data disk to the finance VM:

```bash
az vm disk attach \
  --resource-group rg-finance-prod --vm-name vm-fin-prod-weu-001 \
  --name disk-fin-data-001 --new --size-gb 256 --sku Premium_LRS
```

`--new` creates the disk, and `Premium_LRS` means a Premium SSD stored with local redundancy. Then, inside Windows, initialise and format it. The pipeline finds raw disks, makes a GPT partition table, creates a partition using all the space, and formats it NTFS:

```powershell
Get-Disk | Where-Object PartitionStyle -eq 'RAW' |
  Initialize-Disk -PartitionStyle GPT -PassThru |
  New-Partition -AssignDriveLetter -UseMaximumSize |
  Format-Volume -FileSystem NTFS -NewFileSystemLabel 'FinData'
```

Check which data disks Azure says are attached, and their LUN numbers (the slot each disk uses):

```bash
az vm show --resource-group rg-finance-prod --name vm-fin-prod-weu-001 \
  --query "storageProfile.dataDisks[].{name:name,lun:lun,sizeGb:diskSizeGb}" --output table
```

Make the private address static so other systems can rely on it:

```bash
az network nic ip-config update \
  --resource-group rg-finance-prod --nic-name vm-fin-prod-weu-001-nic \
  --name ipconfig1 --private-ip-address 10.20.1.4
```

Finally, apply the same tags to the disk and NIC as to the VM, because they are not always copied across and untagged disks are hard to trace to an owner.

### Common mistakes

- Putting application data on the `C:` or `D:` drive.
- Forgetting to initialise a new data disk, then thinking the attach failed.
- Choosing Premium SSD for a server that does almost nothing, or Standard HDD for a database.
- Letting a VM be given a different private address when other systems have its old address written down.
- Assuming the VM will always have outbound internet access without setting up how.

### Key ideas

- Keep Windows on the OS disk and applications and data on separate data disks.
- The temporary disk is fast but loses its contents when the VM moves, so it is for scratch data only.
- Disk type is a trade between speed and cost, and both the disk and the VM size limit performance.
- New data disks must be initialised, partitioned and formatted inside Windows.
- Reserve a static private IP and use private DNS names; give outbound internet access on purpose.

### Key terms

- **Managed disk**: a disk whose storage Azure manages for you.
- **Data disk**: an extra disk attached to a VM for applications and data.
- **IOPS**: input and output operations per second, a measure of disk speed.
- **Static private IP**: a private address reserved for one NIC.
- **NAT gateway**: a service that gives a subnet a fixed outbound internet address.

## Lesson 4: Joining the VM to a domain

The finance users already sign in to their PCs with a work account and expect to open the new file server with the same account, without a separate password. For that, the server must know who they are, and in a Windows network that is done by **joining a domain**. This is the same task you would do on premises. What changes in Azure is the network between the server and the thing that knows the accounts, and that is where almost every failure comes from.

### What a domain join does

An **Active Directory Domain Services (AD DS)** domain is a directory of users, computers and groups, held on servers called **domain controllers**. Joining a computer to the domain creates a **computer account** for it in the directory and gives the machine a secret that it shares with the domain. After that, the server can ask a domain controller to check a user's sign-in using **Kerberos**, the ticket-based protocol Windows uses, and it can receive **Group Policy**, the settings the administrators push to every machine in an organisational unit. The server then accepts finance users' ordinary sign-ins and lets you grant folder permissions to domain groups instead of local accounts.

Azure offers three ways to give a VM central sign-in. You can join it to an AD DS domain that you run yourself, whether the domain controllers are on premises or in Azure. You can join it to **Microsoft Entra Domain Services**, a managed domain that Microsoft runs for you, with no domain controllers to patch but with fewer administrator rights. Or you can **Microsoft Entra join** it, so people sign in with their cloud accounts and the server does not belong to a traditional domain. The traditional join is the one this lesson follows, because it is what most file servers still use. Entra join is covered at the end.

### The network is the first problem

The VM finds a domain by asking **DNS**. The domain's controllers register special DNS records that say "this server provides Kerberos and LDAP for corp.contoso.com", and a joining computer looks those records up. By default an Azure VM uses Azure's own DNS resolver, which knows nothing about your private domain, so the lookup fails and the join reports that the domain "could not be contacted". This is the usual cause of failed joins.

The fix is to set the virtual network's **DNS servers** to the private IP addresses of your domain controllers, for example 10.20.0.4. A running VM only reads its DNS settings when it starts or renews its network lease, so restart it after changing them. Then make sure the network lets the traffic through. A domain join and sign-in use several ports between the VM and the domain controller, including DNS on port 53, Kerberos on 88, LDAP on 389, SMB on 445 and the RPC endpoint mapper on 135 together with a range of high ports. An NSG or firewall that blocks them breaks the join in confusing ways, so check each rule on the path. If the domain controllers are on premises, the VM also needs a working VPN or ExpressRoute link to them (Module 36), and Module 16 explains how the on-premises directory connects to Entra ID.

### Who may join, and where the computer lands

Adding a computer needs an account with the right to create computer objects in the domain. Do not use a domain administrator for this. Use a delegated account that can create computers in one organisational unit and nothing else, because the password may end up in a script. An **organisational unit (OU)** is a container in the directory used to organise objects and to attach Group Policy. Specify the OU you want when you join. If you do not, Windows places the computer in the default `Computers` container, where almost no policies are linked, and the server runs with none of your standard security settings.

### Checking that it worked

Do not stop at "Welcome to the domain". Check that the clock is correct, because Kerberos rejects tickets if the VM's time differs from the domain controller by more than five minutes. Check that the computer account is in the intended OU in Active Directory Users and Computers. Sign in with a domain account, and run `gpresult /r` on the server to list the policies that applied. Remember too that a domain controller in Azure is still a Windows server that needs patching, backups and monitoring: moving a domain controller to the cloud does not make it look after itself.

### Microsoft Entra join for servers that do not need the old domain

If the server only needs to authenticate users with cloud accounts and does not need Kerberos access to on-premises resources, **Microsoft Entra join** avoids domain controllers completely. You enable a system-assigned managed identity on the VM (Module 14) and then install the **AADLoginForWindows** extension. Guest (B2B) accounts cannot sign in this way, and having Owner or Contributor on the VM does not by itself allow sign-in. Then you give the people who may sign in an Azure role on the VM: **Virtual Machine Administrator Login** for administrators or **Virtual Machine User Login** for ordinary users. A user signs in with their Entra account, and Azure checks their role assignment. Because the role is in Azure, you control sign-in the same way you control other Azure resources (Module 11).

### In practice

Point the virtual network at the domain controller's DNS and restart the VM so it picks the setting up:

```bash
az network vnet update --resource-group rg-finance-prod --name vnet-fin-prod-weu \
  --dns-servers 10.20.0.4
az vm restart --resource-group rg-finance-prod --name vm-fin-prod-weu-001
```

From inside the VM, test that the domain can be found and that LDAP on the controller answers:

```powershell
Resolve-DnsName -Name corp.contoso.com
Test-NetConnection -ComputerName dc01.corp.contoso.com -Port 389
```

If `Resolve-DnsName` fails, the problem is DNS; if it works but the port test fails, look at NSGs and firewalls. Then join the domain and place the computer in the right OU:

```powershell
Add-Computer -DomainName corp.contoso.com `
  -OUPath 'OU=Servers,OU=Cloud,DC=corp,DC=contoso,DC=com' `
  -Credential (Get-Credential) -Restart
```

`-Credential` prompts for the delegated join account and `-Restart` reboots the server, which a join requires. For an Entra-joined server, assign the identity and add the extension:

```bash
az vm identity assign --resource-group rg-finance-prod --name vm-fin-prod-weu-001
az vm extension set --resource-group rg-finance-prod --vm-name vm-fin-prod-weu-001 \
  --publisher Microsoft.Azure.ActiveDirectory --name AADLoginForWindows
```

After the restart, confirm in Active Directory Users and Computers that the account is in the right OU, then run `gpresult /r` on the server.

### Common mistakes

- Leaving the VM on Azure's default DNS, so it cannot find the domain.
- Joining with a powerful domain administrator account and leaving the password in a script.
- Forgetting to restart the VM after changing the DNS servers.
- Placing the computer in the default Computers container, so no policies apply.
- Opening RDP to everyone because the domain sign-in "does not work yet".

### Key ideas

- A domain join creates a computer account and lets the server use Kerberos and Group Policy for domain users.
- Joins fail mainly because of DNS: point the virtual network's DNS servers at the domain controllers and restart the VM.
- The network must allow DNS, Kerberos, LDAP, SMB and RPC between the VM and the domain controller.
- Use a delegated account and a chosen OU, then verify the time, the computer account and applied policy.
- Microsoft Entra join, with the AADLoginForWindows extension and a login role, suits servers that do not need the traditional domain.

### Key terms

- **Domain join**: making a computer a member of an Active Directory domain.
- **Domain controller**: a server that runs AD DS and signs users in.
- **Microsoft Entra join**: joining a device to Entra ID instead of an on-premises domain.
- **Organizational unit (OU)**: a container in Active Directory used to organise objects and apply policy.
- **Managed identity**: an identity Azure manages for a resource (Module 14).

## Lesson 5: Licensing and the Azure Hybrid Benefit

The server is running, reachable and joined to the domain. The last question comes from the finance director, and it is about money: why does a Windows VM cost more than a Linux one of the same size, and can the bill be lower? The answer is the Windows Server licence, and understanding it is the quickest way to cut a cloud Windows bill, provided you stay inside the vendor's rules.

### Where the licence cost comes from

Windows Server is not free software. On premises you buy licences for it, normally counted per physical processor core. In Azure, a Windows VM is **licence included** by default: the hourly price is the price of the computing power plus the price of a Windows Server licence for as long as the VM runs. You never type a product key. The VM activates itself against Azure's own activation service, which is also why a VM with no outbound route may fail to activate (Lesson 3). The licence part of the price is why a Windows VM and a Linux VM of identical size have different bills.

This is convenient when you need a server for two weeks. It is expensive if your company has already paid for Windows Server licences and the VM will run for years, because you are then paying for the same licence twice.

### What the Azure Hybrid Benefit lets you do

The **Azure Hybrid Benefit** lets a company that already owns Windows Server licences use them on Azure. To qualify, you need Windows Server core licences covered by active **Software Assurance**, a Microsoft add-on that includes rights such as using licences in the cloud, or qualifying subscription licences. Software Assurance and those subscriptions come only with certain commercial agreements, so many companies and individuals do not have them. If you qualify, you tell Azure to stop charging for the licence and pay only the base compute rate, which is the same price as a Linux VM of that size.

The benefit is a licensing right, not a technical switch, and that has a consequence people forget. Azure does not check that you own the licences. Setting the licence type on a VM simply stops the licence charge. You are responsible for holding licences that really cover the VM, taking account of the number of cores, the edition, Standard or Datacenter, and how many VMs each licence may cover. The benefit also lasts only while the Software Assurance or subscription term is active. If it lapses and nobody turns the setting off, the company is using Windows without a valid licence, which is what a licensing audit finds. The Microsoft Azure Product Terms for your agreement take precedence over any summary, including this one, so ask your licensing team before you turn it on.

The Hybrid Benefit lowers the hourly price. **Reserved instances** and **savings plans** (Module 8) lower it further in return for a commitment to one or three years of use. They combine, so a server that runs all day for years gets the biggest discount from all of them together. A server that is switched on for a few hours a week gets almost nothing from a reservation, so match the commitment to the server's real use.

### Other licences you still need

The Windows Server licence covers the operating system on the VM. It does not cover the people who connect to it. Windows Server uses **client access licences (CALs)**, which authorise users or devices to use a server's services, such as file shares. Users who open Remote Desktop sessions for more than administration need **RDS CALs** as well. Azure's hourly price does not include either. A finance team of 80 people opening a file server may need 80 CALs, and finding that out during an audit is worse than finding it out now. Licences for software installed on top, such as SQL Server, are separate again.

On AWS the arrangement is similar. A Windows instance's price normally includes the licence ("licence included"), and bringing your own licence has stricter conditions, often requiring **Dedicated Hosts** (physical servers reserved for you) and eligible licences. Check the current AWS licensing guidance before you plan around it.

Licensing records are boring until an auditor asks for them. Keep a note of which VMs use the benefit, who approved it, and which licences back each one. It is also worth separating two things that are easy to confuse: the `costcentre` tag decides which team is charged for the VM, while the licence type decides what is charged. Neither replaces the other.

### In practice

After confirming eligibility, turn on the benefit for the finance VM. `Windows_Server` is the licence type value that tells Azure you are bringing your own Windows Server licence:

```bash
az vm update --resource-group rg-finance-prod --name vm-fin-prod-weu-001 \
  --license-type Windows_Server
```

```powershell
$vm = Get-AzVM -ResourceGroupName rg-finance-prod -Name vm-fin-prod-weu-001
$vm.LicenseType = 'Windows_Server'
Update-AzVM -ResourceGroupName rg-finance-prod -VM $vm
```

Check which VMs in the subscription use the benefit. A blank licence column means the VM pays the licence-included price:

```bash
az vm list --query "[].{name:name,licence:licenseType}" --output table
```

Compare the price with and without the benefit in the **Azure pricing calculator**, and write the region, size, date and licence option in the ticket, because prices change. Add the licence decision to the deployment record: Windows Server version, edition, licence type and who confirmed that the licences exist. Finish the finance ticket with a short access summary: who can reach the server, how (Bastion or VPN), and which accounts and roles.

### Common mistakes

- Turning on Hybrid Benefit without owning the licences, or without checking the rules.
- Forgetting CALs and RDS CALs because "Windows is included".
- Believing the benefit works automatically for on-premises licences without setting the licence type.
- Keeping no record of the licence decision.
- Comparing a Windows price with a Linux price and being surprised at the difference.

### Key ideas

- A Windows VM is licence included by default, so its hourly price covers both compute and the Windows Server licence.
- The Azure Hybrid Benefit removes the licence charge for customers with Software Assurance or qualifying subscription licences, but Azure does not verify ownership.
- Reservations and savings plans stack with the benefit for long-running servers.
- CALs and RDS CALs are not included in the Azure price.
- Record who approved the benefit and which licences back it.

### Key terms

- **Azure Hybrid Benefit**: a way to use eligible on-premises Windows Server licences on Azure to reduce VM cost.
- **Software Assurance**: a Microsoft licensing option that includes rights such as using licences in the cloud.
- **Client access license (CAL)**: a licence that lets a user or device connect to a Windows Server.
- **Licence included**: pricing that includes the operating system licence in the hourly rate.
- **Reserved instance**: a one- or three-year commitment that lowers the hourly rate for a VM.

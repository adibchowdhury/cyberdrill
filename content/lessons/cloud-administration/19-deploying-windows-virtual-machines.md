# Module 19: Deploying Windows Virtual Machines in Azure

A Windows server in the cloud is a job most Windows administrators will do many times: a file server, an application server, a domain-joined member server. The steps are the ones you know, but the decisions around them are new. Who can reach the machine, which ports are open, which disks it has and who pays for the Windows licence. This module walks through deploying a Windows Server VM in Azure safely, from the image to the domain join.

## Lesson 1: Creating a Windows VM

Creating a VM means choosing a few values and letting Azure build the group of resources behind them. The values you choose here are hard or impossible to change later, so choose them with care.

### Key ideas
- You need a **subscription**, a **resource group**, a **name**, a **region**, an **image** and a **size** (see Module 18). Choose the name with your naming convention from Module 7, and add **tags** such as `owner` and `costcentre` at creation, so the cost can be traced from day one.
- For the image, pick a current **Windows Server** release from the `MicrosoftWindowsServer` publisher, such as `2022-datacenter-azure-edition` or `2025-datacenter-azure-edition`. The Azure Edition images are Generation 2 and add Azure-specific features. Avoid versions that Microsoft no longer supports.
- You set a local **administrator account** while creating the VM: a username and a password. The password must meet Azure's complexity rules and length limits, and some usernames, such as `administrator`, are not allowed. Do not use an obvious username, and never put the password in a script you save or share.
- A VM has an **availability option**: no infrastructure redundancy, an **availability zone**, or an **availability set** (see Module 4). One VM in one zone is not highly available, even though it works.
- **Security type** options include **Trusted launch**, which turns on Secure Boot and a virtual TPM. It is the sensible default for Generation 2 images.
- Creating a VM also creates a **managed OS disk**, a **network interface** and, unless you say otherwise, a **public IP address** and a **network security group** (NSG). The public IP and open RDP port are the most common mistakes in this list. Lesson 2 explains how to avoid them.
- The AWS equivalent is launching an **EC2 instance** from a **Windows Server AMI**, with a key pair used to decrypt the first administrator password, a **security group** and an **IAM instance profile**.

### In practice
- Create a VM with no public IP address and no open RDP rule. This command starts billing as soon as it succeeds:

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

- Read the password from a variable or a prompt, not from a line you leave in your shell history. A key vault is a better place for it (see Module 14 for how identities replace stored secrets).
- The same in PowerShell, prompting for the credential:

```powershell
$cred = Get-Credential -Message 'Local administrator for the new VM'
New-AzVM -ResourceGroupName rg-finance-prod -Name vm-fin-prod-weu-001 `
  -Location westeurope -Image Win2022AzureEditionCore `
  -Size Standard_D4s_v5 -Credential $cred
```

- Check the result in the portal: the resource group should now hold the VM, an OS disk, a network interface and an NSG, with your tags on the VM.

### Common mistakes
- Accepting the portal defaults, including a public IP address and an open RDP port.
- Putting the administrator password in a script, a ticket or a chat message.
- Choosing a size or region before checking the quota and availability.
- Leaving out tags and trying to find the owner months later.
- Using an unsupported or end-of-life Windows Server version because an old document said so.

### Key terms
- **Trusted launch**: Generation 2 VM security features, including Secure Boot and a virtual TPM.
- **Azure Edition**: a Windows Server image built for Azure, with features such as hotpatching on supported releases.
- **Local administrator**: the built-in administrator account created with the VM.
- **Availability zone**: a physically separate data centre location inside a region.
- **Network security group (NSG)**: a set of allow and deny rules for traffic to a subnet or network interface.

## Lesson 2: Connecting with RDP and Bastion

Windows servers are managed over **Remote Desktop Protocol (RDP)**, which uses TCP port 3389. An RDP port open to the internet is one of the most attacked things on the internet, so how you connect matters as much as what you deploy.

### Key ideas
- A public IP address with port 3389 open to `Any` will receive password-guessing attempts within hours. Never leave RDP open to the whole internet.
- **Azure Bastion** is a managed service that lets you open an RDP or SSH session to a VM in the browser, over TLS on port 443, with no public IP address on the VM. The VM only needs a private IP address.
- Bastion needs a dedicated subnet named exactly `AzureBastionSubnet`. The Basic, Standard and Premium SKUs need at least a /26 subnet, and Bastion bills by the hour while it exists, in addition to the VM. A Developer SKU also exists for light use, with limits, so check the current Bastion page for what it supports.
- **Just-in-time (JIT) VM access** is a Microsoft Defender for Cloud feature, which keeps the RDP rule closed and opens it for a set time, for your IP address only, when you ask. It needs a paid Defender plan.
- A **VPN gateway** or **ExpressRoute** connection lets the finance team reach the private IP address from the office network, as if the server were on the local LAN (Module 36 covers VPN and private connectivity).
- If you must allow RDP from the internet briefly, restrict the NSG rule's source to one known IP address, set an expiry on the work, and remove the rule afterwards.
- On AWS, **Systems Manager Fleet Manager** and **Session Manager** give browser-based access without an open port, and **EC2 Instance Connect Endpoint** can reach private instances. The idea is the same: no inbound port from the internet.
- Control **who** may sign in as well as how. Use named accounts and, where you can, Microsoft Entra sign-in or a domain, not a shared local administrator password (Modules 9 to 13).

### In practice
- Create a Bastion host. Bastion needs a subnet and a public IP of its own, which belong to Bastion, not the VM:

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

- Open the VM in the portal, choose **Connect**, then **Bastion**, and sign in with the local or domain account.
- See which inbound rules a VM's NSG has, and make sure none says port 3389 from `Any`:

```bash
az network nsg rule list --resource-group rg-finance-prod \
  --nsg-name vm-fin-prod-weu-001-nsg --output table
```

- Test from a Windows client with a private route, using the VM's private IP address:

```powershell
Test-NetConnection -ComputerName 10.20.1.4 -Port 3389
```

### Common mistakes
- Allowing RDP from `Any` "just for today" and forgetting to remove it.
- Deploying Bastion and also leaving a public IP and open RDP rule on the VM.
- Naming the Bastion subnet anything other than `AzureBastionSubnet`, or making it too small.
- Leaving Bastion running in a test subscription when nobody uses it, so it keeps billing.
- Sharing one local administrator password with the whole team.

### Key terms
- **RDP**: Remote Desktop Protocol, used to manage Windows machines remotely, on TCP port 3389.
- **Azure Bastion**: a managed service for browser-based RDP and SSH without a public IP on the VM.
- **Just-in-time access**: opening a management port only for an approved person and time.
- **VPN gateway**: a service that connects a virtual network to an office network or a single user over an encrypted tunnel.
- **Inbound rule**: an NSG or firewall rule that allows or denies traffic coming into a resource.

## Lesson 3: Disks and networking defaults

The portal fills in many defaults for disks and networks. They are fine for a lab and often wrong for a production server, so check each one.

### Key ideas
- Every VM has a **managed OS disk**. A Windows Server image gives a 127 GiB OS disk by default. Keep the OS disk for Windows and install applications and data on separate **data disks**, which you can resize, detach, snapshot and back up on their own.
- Most sizes include a **temporary disk**, usually the `D:` drive on Windows, which holds the page file. Its contents are lost when the VM is moved or deallocated (Module 18). Do not store data there. Some sizes have no temporary disk.
- Disk types, from cheapest: **Standard HDD**, **Standard SSD**, **Premium SSD**, **Premium SSD v2** and **Ultra Disk**. Use Premium SSD for production databases and busy servers, and Standard SSD for light workloads. The size of the disk and the VM size both limit speed (IOPS and throughput).
- New data disks arrive as raw, uninitialised disks. You must **initialise, partition and format** them inside Windows before they can store files.
- By default, a new VM goes into a **virtual network** and **subnet** with a **private IP address** from the subnet's range. The private address is dynamic by default but stays the same while the VM exists, and you can make it static if another system relies on it.
- Disks are **encrypted at rest** with platform-managed keys by default. **Customer-managed keys** and **encryption at host** give more control. Read the current Azure disk encryption page for what each option covers.
- The default NSG rules allow traffic inside the virtual network, from the Azure load balancer, and outbound to the internet, and deny other inbound traffic. Any rule you add, such as RDP, is on top of that.
- Outbound internet access is not guaranteed in the old way. Microsoft is retiring **default outbound access** for new virtual networks, so a VM that needs the internet, for updates or activation, should use a **NAT gateway**, a load balancer or a public IP address on purpose. Check the current Microsoft Learn page for the date and behaviour.
- A server that needs a specific address of its own, such as a file server, should use a static private IP and a **private DNS** name, rather than an address you remember.

### In practice
- Add a 256 GiB Premium SSD data disk to the VM:

```bash
az vm disk attach \
  --resource-group rg-finance-prod --vm-name vm-fin-prod-weu-001 \
  --name disk-fin-data-001 --new --size-gb 256 --sku Premium_LRS
```

- Initialise and format it inside Windows:

```powershell
Get-Disk | Where-Object PartitionStyle -eq 'RAW' |
  Initialize-Disk -PartitionStyle GPT -PassThru |
  New-Partition -AssignDriveLetter -UseMaximumSize |
  Format-Volume -FileSystem NTFS -NewFileSystemLabel 'FinData'
```

- Check the disks Azure attached to the VM:

```bash
az vm show --resource-group rg-finance-prod --name vm-fin-prod-weu-001 \
  --query "storageProfile.dataDisks[].{name:name,lun:lun,sizeGb:diskSizeGb}" --output table
```

- Make the private IP address static, so other systems can rely on it:

```bash
az network nic ip-config update \
  --resource-group rg-finance-prod --nic-name vm-fin-prod-weu-001-nic \
  --name ipconfig1 --private-ip-address 10.20.1.4
```

- Apply the same tags to the disk and NIC as to the VM. Tags are not always copied to every resource automatically, and untagged disks are hard to link back to an owner.

### Common mistakes
- Putting application data on the `C:` or `D:` drive.
- Forgetting to initialise a new data disk, then thinking the attach failed.
- Choosing Premium SSD for a server that does almost nothing, or Standard HDD for a database.
- Letting a VM be given a different private address when other systems have its old address written down.
- Assuming the VM will always have outbound internet access without setting up how.

### Key terms
- **Managed disk**: a disk whose storage Azure manages for you.
- **Data disk**: an extra disk attached to a VM for applications and data.
- **IOPS**: input and output operations per second, a measure of disk speed.
- **Static private IP**: a private address reserved for one NIC.
- **NAT gateway**: a service that gives a subnet a fixed outbound internet address.

## Lesson 4: Joining the VM to a domain

A file server that finance users can open with their normal sign-in has to know who they are. Most Windows servers do that by joining a domain, which is still the same task as on premises, with a few cloud-specific traps.

### Key ideas
- There are three common ways to give a cloud Windows VM central sign-in: join it to an **Active Directory Domain Services (AD DS)** domain that you run, join it to **Microsoft Entra Domain Services** (a managed domain), or **Microsoft Entra join** it so users sign in with Entra ID accounts.
- **AD DS join** is the traditional route. The VM needs a network path to a domain controller, which may be on premises over a VPN or ExpressRoute, or a domain controller VM in Azure. The domain controller's DNS records are what let the VM find the domain.
- DNS is the usual cause of failure. Point the virtual network's **DNS servers** at the domain controllers' private IP addresses. A VM keeps the DNS settings it had at boot, so restart it after changing them.
- The VM must reach the domain controller on the ports the domain needs, including DNS (53), Kerberos (88), LDAP (389), SMB (445) and RPC. Check the NSGs and any firewalls in the path.
- Joining needs an account that is allowed to add computers to the domain. Use a delegated account for joins, not a domain administrator, and place the new computer account in the right **organizational unit (OU)** so that Group Policy applies.
- **Microsoft Entra join** needs the **AADLoginForWindows** extension, a system-assigned managed identity on the VM, and an Azure role for people who sign in: **Virtual Machine Administrator Login** or **Virtual Machine User Login**. It suits servers that do not need Kerberos to on-premises resources.
- Do not assume the cloud removes the need to patch and monitor the domain controllers. A domain controller in Azure is still an AD DS server (see Module 16 for hybrid identity).
- After the join, check the **time**, the **computer account** in Active Directory, and that Group Policy applied.

### In practice
- Point the virtual network at the domain controller's DNS, then restart the VM:

```bash
az network vnet update --resource-group rg-finance-prod --name vnet-fin-prod-weu \
  --dns-servers 10.20.0.4
az vm restart --resource-group rg-finance-prod --name vm-fin-prod-weu-001
```

- Test that the VM can find the domain, from inside the VM:

```powershell
Resolve-DnsName -Name corp.contoso.com
Test-NetConnection -ComputerName dc01.corp.contoso.com -Port 389
```

- Join the domain and put the computer in an OU. The account needs the right to create computer objects there:

```powershell
Add-Computer -DomainName corp.contoso.com `
  -OUPath 'OU=Servers,OU=Cloud,DC=corp,DC=contoso,DC=com' `
  -Credential (Get-Credential) -Restart
```

- For an Entra-joined server, add the extension and assign a sign-in role to the finance group:

```bash
az vm identity assign --resource-group rg-finance-prod --name vm-fin-prod-weu-001
az vm extension set --resource-group rg-finance-prod --vm-name vm-fin-prod-weu-001 \
  --publisher Microsoft.Azure.ActiveDirectory --name AADLoginForWindows
```

- Confirm in Active Directory Users and Computers that the computer account is in the right OU, then run `gpresult /r` on the server.

### Common mistakes
- Leaving the VM on Azure's default DNS, so it cannot find the domain.
- Joining with a powerful domain administrator account and leaving the password in a script.
- Forgetting to restart the VM after changing the DNS servers.
- Placing the computer in the default Computers container, so no policies apply.
- Opening RDP to everyone because the domain sign-in "does not work yet".

### Key terms
- **Domain join**: making a computer a member of an Active Directory domain.
- **Domain controller**: a server that runs AD DS and signs users in.
- **Microsoft Entra join**: joining a device to Entra ID instead of an on-premises domain.
- **Organizational unit (OU)**: a container in Active Directory used to organise objects and apply policy.
- **Managed identity**: an identity Azure manages for a resource (Module 14).

## Lesson 5: Licensing and the Azure Hybrid Benefit

A Windows VM costs more than a Linux VM of the same size because the price includes the Windows Server licence. Understanding that licence is the quickest way to reduce a cloud Windows bill, and to stay inside the vendor's rules.

### Key ideas
- By default, a Windows Server VM is **pay-as-you-go licensed**: the hourly price includes the Windows Server licence, and no product key is needed. Windows activates against Azure's own activation service.
- The **Azure Hybrid Benefit** lets customers who own Windows Server licences with active **Software Assurance**, or a qualifying subscription, use them on Azure and pay only the base compute rate, the same price as a Linux VM of the size. The VM must be tagged with a licence type so Azure knows to stop charging for the licence.
- The benefit is a licensing right, not a technical switch. You are responsible for owning the licences you claim. Core counts, edition (Standard or Datacenter) and the number of VMs a licence covers all affect what you may claim. Read the current Microsoft licensing terms or ask your licensing team before you enable it.
- Hybrid Benefit can be combined with **reserved instances** and **savings plans** (Module 8), and the two together give the biggest saving on a long-running VM.
- On AWS, a Windows instance's price also includes the licence (**licence included**). Bringing your own licence usually needs **Dedicated Hosts** and eligible licences, so the rules are stricter. Check AWS's current guidance.
- Windows Server licensing covers the OS, not **client access licences (CALs)**. Users who connect to the server may need CALs, and RDS sessions need **RDS CALs**. These are not included in the Azure price.
- Keep a record of which VMs use the benefit, who approved it and which licences back it. This is the evidence for an audit.
- Do not confuse licensing with **cost tags**. The `costcentre` tag decides who is charged, and the licence type decides what is charged.

### In practice
- Turn on the benefit for an existing VM, only after confirming eligibility:

```bash
az vm update --resource-group rg-finance-prod --name vm-fin-prod-weu-001 \
  --license-type Windows_Server
```

```powershell
$vm = Get-AzVM -ResourceGroupName rg-finance-prod -Name vm-fin-prod-weu-001
$vm.LicenseType = 'Windows_Server'
Update-AzVM -ResourceGroupName rg-finance-prod -VM $vm
```

- Check which VMs in a subscription use the benefit:

```bash
az vm list --query "[].{name:name,licence:licenseType}" --output table
```

- Compare the price with and without the benefit in the **Azure pricing calculator**, and write down the region, size, date and licence option in the ticket.
- Add the licence decision to the deployment record: Windows Server version, edition, licence type and who confirmed that the licences exist.
- Write a short access summary for the finance application ticket: who can reach the server, how (Bastion or VPN), and which accounts and roles.

### Common mistakes
- Turning on Hybrid Benefit without owning the licences, or without checking the rules.
- Forgetting CALs and RDS CALs because "Windows is included".
- Believing the benefit works automatically for on-premises licences without setting the licence type.
- Keeping no record of the licence decision.
- Comparing a Windows price with a Linux price and being surprised at the difference.

### Key terms
- **Azure Hybrid Benefit**: a way to use eligible on-premises Windows Server licences on Azure to reduce VM cost.
- **Software Assurance**: a Microsoft licensing option that includes rights such as using licences in the cloud.
- **Client access license (CAL)**: a licence that lets a user or device connect to a Windows Server.
- **Licence included**: pricing that includes the operating system licence in the hourly rate.
- **Reserved instance**: a one- or three-year commitment that lowers the hourly rate for a VM.

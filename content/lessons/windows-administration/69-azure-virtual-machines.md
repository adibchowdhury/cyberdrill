# Module 69: Azure Virtual Machines

An **Azure virtual machine (VM)** is a Windows Server that Microsoft runs for you on shared hardware. You still manage the operating system, patches and applications, but you no longer buy servers, rack them or replace failed power supplies. The price is that the server is reachable from the internet unless you decide otherwise, so the choices you make while deploying it (disks, network rules, how you connect) decide whether it is safe. In this module you will deploy a Windows VM, attach and size its disks, control traffic with network security groups, protect it from outages, and connect to it without leaving remote desktop open to the world.

## Lesson 1: Deploy a Windows VM

Contoso, a fictional company, needs a new server to run its monthly reporting application. Ordering hardware would take weeks, and the application will be used for only a few days each month. So the administrator decides to run it as an Azure VM instead. Before clicking anything, they need to know what a VM is made of, what it costs while it sits idle, and which decisions made at deployment time are hard to undo. By the end of this lesson you should be able to name the pieces every Azure VM needs, deploy one from the portal or PowerShell, and explain the difference between a VM that is merely shut down and one that has stopped costing money.

### What a VM needs before it exists

An Azure VM is a software copy of a computer, running on a physical server in a Microsoft datacentre. Azure needs several decisions from you before it can create one. The first is the **subscription**, the agreement that decides which bill the VM's charges go to. The second is a **resource group**, which is a named container for related resources, like a folder. Everything for the reporting application, such as the VM, its disks and its network pieces, can go in one resource group, such as `rg-prod`, so that you can see their cost together, give people permission on them together, and delete them together when they are no longer needed.

The third is the **region**, the geographic area where the VM runs, such as East US. A region is a group of Azure datacentres. Choose one close to the users and one that meets any legal rules about where data must stay, because moving a VM to another region later means redeploying it. Fourth is the **image**, the template the disk is made from. For Contoso it is Windows Server 2022 Datacenter or Windows Server 2025 Datacenter, already installed and ready to start. Last, you create an **administrator account** with a username and password, which you will use to sign in the first time.

### Size and price

The **size** of a VM decides how many virtual CPUs and how much memory it has, and it sets most of the price. Sizes are grouped into families by purpose: general purpose for balanced everyday workloads, compute optimised for processor-heavy work, and memory optimised for databases and caches. Names look cryptic, such as `Standard_D2s_v5`, but they follow a pattern: the letter gives the family, the number the vCPU count, and later letters and the version describe features and generation. For a first deployment, pick a general-purpose size that roughly matches the workload, watch how busy the server really gets, and resize later. Resizing is easy, whereas paying for an oversized machine for months is a waste nobody notices.

### What you pay for, and when

A VM is billed for compute while it is **running**. The important detail is how you stop it. If you shut down from inside Windows, the operating system stops, but Azure still holds the hardware for you, so compute billing continues. If you stop the VM from the Azure portal or with PowerShell or the CLI, Azure **deallocates** it: it releases the hardware, and compute charges stop. Even then, the VM's disks and any static public IP addresses still cost money, because they continue to exist. For Contoso's monthly reporting server, the sensible routine is to deallocate the VM after each reporting run and start it before the next one, which cuts the compute bill to the few days it is actually needed. Before you deallocate, check that nothing depends on a dynamic public address, because a dynamic address is released when the VM is deallocated and a different one is assigned at the next start. A static address, which the command in "In practice" creates, stays the same but keeps costing money.

### Names and repeatability

Names in Azure matter more than they seem, because a resource generally cannot be renamed after creation. Agree a convention with your team, such as a prefix for the type (`vm-`, `rg-`) and then the purpose and environment, so that `vm-report01` in `rg-prod` is instantly recognisable. Also remember that everything you do in the portal can be done with PowerShell or the Azure CLI. Teams use scripts, rather than clicks, for anything they deploy more than once, because a script gives the same result every time and doubles as documentation of what exists. Tags help as well: labels such as `owner=finance` that you attach to resources, so the bill can be split by team and a forgotten server can be traced to the person who made it.

### In practice

- In the Azure portal choose **Create a resource**, then **Virtual machine**. Fill in subscription, resource group, name, region, image, size and the administrator username and password. Review the estimated monthly price shown before you create.
- The same deployment with the Az PowerShell module:

```powershell
Connect-AzAccount
New-AzResourceGroup -Name rg-prod -Location eastus
$cred = Get-Credential
New-AzVM -ResourceGroupName rg-prod -Name vm-report01 -Location eastus `
    -Image Win2022AzureEdition -Size Standard_D2s_v5 -Credential $cred
```

`Connect-AzAccount` signs you in. `New-AzResourceGroup` creates the container. `Get-Credential` asks for the administrator name and password and stores them in `$cred` so the password does not appear in the script. `New-AzVM` then creates the VM. Because you gave only the basics, it also creates default networking resources: a virtual network, a public IP address (static by default) and a network security group that opens TCP ports 3389 (Remote Desktop) and 5985 (WinRM) for a Windows VM. Those open ports are a risk, and lessons 3 and 5 show how to filter and close them. `Win2022AzureEdition` is one of the short image names the cmdlet accepts, here Windows Server 2022 Azure Edition, a Datacenter image built for Azure.

- Check the result and the power state:

```powershell
Get-AzVM -ResourceGroupName rg-prod -Name vm-report01 -Status
```

The status section shows two entries: the provisioning state (whether creation succeeded) and the power state, such as `VM running` or `VM deallocated`.

- Stop billing for compute when the server is not needed:

```powershell
Stop-AzVM -ResourceGroupName rg-prod -Name vm-report01 -Force
```

`Stop-AzVM` deallocates the VM by default. Start it again with `Start-AzVM`.

### Common mistakes

- Putting every resource in one resource group, so nothing can be cleaned up or given permissions separately.
- Choosing a very large size "to be safe" and paying for it for months.
- Shutting down inside Windows and assuming billing has stopped.
- Using a weak administrator password because it "is only for setup".

### Key ideas

- A VM needs a subscription, resource group, region, image, size and administrator account.
- The size sets most of the price; start modest and resize later.
- Compute billing stops only when the VM is deallocated from Azure, not when you shut Windows down.
- Disks and public IP addresses keep costing money while the VM is deallocated.
- Use naming conventions and scripts so deployments are repeatable.

### Key terms

- **Resource group**: a container that holds related Azure resources so they can be managed together.
- **Region**: a geographic area made up of Azure datacentres.
- **Image**: the template an operating system disk is created from.
- **VM size**: the combination of virtual CPUs and memory a VM has, which sets its price.
- **Deallocated**: stopped from Azure so that compute charges end.
- **Subscription**: the billing agreement and boundary for Azure resources.

## Lesson 2: Managed disks

Contoso's reporting server is running, and the administrator saves the first data export to the D: drive because it has plenty of space. A month later the VM is moved to different hardware during platform maintenance, and the export is gone. That D: drive was a temporary disk, and Azure never promised to keep it. A VM stores everything on virtual disks, and understanding which disk is which, what each one survives, and what it costs is the difference between a safe server and a lost month of work. By the end of this lesson you should be able to name the three kinds of disk a VM can have, choose a disk type, and add a data disk and format it.

### The three kinds of disk

In Azure, the disks you add to a VM are **managed disks**: you choose a type and a size, and Azure handles the storage behind them, including where the data physically lives. A VM can have up to three kinds of disk, although the temporary disk is not itself a managed disk. The **OS disk** holds Windows itself and is created from the image you chose. It is the C: drive. Most VMs also get a **temporary disk**, shown as D: on many sizes, which sits on local storage in the physical host. The temporary disk is fast and free, but its contents can be lost during a maintenance event, when you redeploy the VM, and when you stop (deallocate) it, so it is suitable only for things you can recreate, such as scratch files and cache. A normal restart of the VM keeps its contents. Some newer VM sizes have no temporary disk at all. The third kind is the **data disk**, which you add yourself. A data disk is a managed disk that persists independently of the VM, so it survives restarts and moves, and it is where the application's data belongs. Each VM size limits how many data disks it can have.

### Choosing a disk type

Disks come in several types that trade cost against speed. The speed that matters is how many input and output operations per second a disk can do, and how many megabytes per second it can transfer. **Standard HDD** is the cheapest and slowest, suited to backups and rarely used data. **Standard SSD** is a step up and suits light workloads such as small web servers. **Premium SSD** suits production servers and databases that need steady, low-latency performance. **Premium SSD v2** is a newer type that lets you set size and performance separately. **Ultra Disk** is for the most demanding workloads, such as large transaction databases. Choose the type from what the workload needs, not from what sounds safest. Also remember that a disk's speed depends on its size and on the VM size, since each VM size caps the total disk throughput it can use, so a fast disk on a small VM may not perform as expected. For Contoso's reporting server, a Standard SSD data disk is probably enough, but a busy database server would justify Premium SSD.

### Durability is not backup

Managed disks are stored by Azure in several copies, so a hardware failure in the storage does not lose your data. This is **durability**, and it is easy to confuse with backup. The copies are kept up to date continuously, so if someone deletes a file, or ransomware encrypts every file, all the copies change in the same way. A backup is a separate, older, point-in-time copy that you can go back to. Disk replication protects against failed hardware, and backup protects against mistakes and attacks; you need both, and the cloud backup module covers the second.

### Encryption and resizing

Managed disks are encrypted at rest by default with keys that Microsoft manages, so data on the physical media is unreadable if the media is ever removed. If your policy requires you to control the keys, Azure offers customer-managed keys, and an option called encryption at host that also encrypts the temporary disk and caches. A disk can be made larger, usually after you deallocate the VM or on supported types while it is running, but it cannot be made smaller. Plan sizes with that in mind: starting at 128 GiB and growing is easy, while shrinking a disk that was made too large means creating a new one and copying the data.

### Using a new disk inside Windows

Attaching a disk in Azure is like plugging a blank drive into a physical server: Windows sees raw, uninitialised storage. You must initialise it, create a partition and format it, using the same tools you learned in the storage modules, before you can save anything on it. A common surprise is attaching a disk and finding no new drive letter in File Explorer, which simply means this step has not been done. Do the work from an elevated PowerShell session on the VM, or use Disk Management, and give the volume a label so that the next administrator knows what it holds.

### In practice

- Add a 128 GiB Premium SSD data disk to the VM:

```powershell
$vm = Get-AzVM -ResourceGroupName rg-prod -Name vm-report01
$cfg = New-AzDiskConfig -Location eastus -CreateOption Empty -DiskSizeGB 128 -SkuName Premium_LRS
$disk = New-AzDisk -ResourceGroupName rg-prod -DiskName vm-report01-data1 -Disk $cfg
$vm = Add-AzVMDataDisk -VM $vm -Name vm-report01-data1 -ManagedDiskId $disk.Id -Lun 0 -CreateOption Attach
Update-AzVM -ResourceGroupName rg-prod -VM $vm
```

The first line reads the VM. `New-AzDiskConfig` describes an empty 128 GiB Premium disk (`Premium_LRS` means locally redundant Premium SSD), and `New-AzDisk` creates it. `Add-AzVMDataDisk` attaches it at logical unit number 0, and `Update-AzVM` applies the change to the VM.

- Inside Windows the new disk arrives raw. Initialise and format it:

```powershell
Get-Disk | Where-Object PartitionStyle -eq 'RAW' |
    Initialize-Disk -PartitionStyle GPT -PassThru |
    New-Partition -AssignDriveLetter -UseMaximumSize |
    Format-Volume -FileSystem NTFS -NewFileSystemLabel "Data"
```

Each command passes its result to the next: find raw disks, give them a GPT partition table, create one partition that uses all the space, and format it as NTFS.

### Common mistakes

- Storing data or the page file settings you care about on the temporary disk.
- Choosing Premium SSD for every disk, including ones nobody uses.
- Treating disk replication as a backup. Daily backup is a separate setting (see the cloud backup module).
- Forgetting to format a new data disk and wondering why Windows shows no drive.

### Key ideas

- A VM has an OS disk, usually a temporary disk and optional data disks.
- The temporary disk can lose its contents when the VM moves hosts, is redeployed or is deallocated, so never store data there.
- Disk types run from Standard HDD to Ultra Disk; choose by the workload's input and output needs.
- Replication is durability, not backup.
- Disks are encrypted at rest by default and can be enlarged but not shrunk.

### Key terms

- **Managed disk**: a virtual disk whose storage Azure manages for you.
- **OS disk**: the disk that holds Windows.
- **Data disk**: an added managed disk that keeps application data and persists independently.
- **Temporary disk**: local, fast storage that can be lost when the VM changes host or is deallocated.
- **Premium SSD**: a managed disk type for production workloads needing steady performance.
- **Encryption at rest**: encrypting stored data so that the raw media is unreadable.

## Lesson 3: Networking and security groups

The reporting server needs to be reachable by Contoso's finance team and by nobody else. On a physical network that is the job of a firewall at the edge of the office. In Azure the same job is done by a **network security group**, and the default behaviour is surprisingly relaxed if you do not take care at deployment. In this lesson you will learn how a VM is connected to a virtual network, how the rules that filter traffic are evaluated, and how to open only what the application needs. By the end you should be able to read a rule list and say which traffic will be allowed.

### The pieces of a VM's network

A VM connects through a **virtual network (VNet)**, a private network inside Azure that only your resources can use. You choose its address range, written in CIDR form, such as `10.20.0.0/16`. The range is divided into **subnets**, smaller ranges such as `10.20.1.0/24` that group resources with similar needs, for example one for web servers and one for databases. A **network interface** is the virtual network card that attaches the VM to a subnet and gives it a private IP address, such as `10.20.1.4`. Choose ranges that do not overlap with your office network if you might connect the two later, because overlapping address ranges cannot be routed between.

A **public IP address** is separate and optional. A VM that has none cannot be reached directly from the internet, which is the safest default for most servers. If an application does not need to be public, do not give it a public address, and use the secure connection methods in lesson 5 to manage it.

### How a network security group decides

A **network security group (NSG)** is the firewall. It holds a list of **rules**, and each rule has a name, a **priority**, a direction (inbound or outbound), a source, a destination, a protocol, a port or port range, and an action to allow or deny. Priorities are numbers from 100 to 4096, and rules are checked in order from the lowest number to the highest. As soon as traffic matches a rule, the decision is made and no further rules are read. That is why priority matters: a broad "allow everything" rule at priority 100 beats a specific "deny" at 200.

An NSG is **stateful**: if inbound traffic is allowed, the reply goes back out automatically, and you do not write a matching outbound rule. Changes also apply to new connections only, so a connection that was already open stays open after you remove the rule that allowed it. Keep that in mind when you close a rule in an emergency: end existing sessions as well.

### The default rules

Every NSG starts with default rules with very high numbers, 65000 and above, so that your own rules always come first. For inbound traffic the defaults allow traffic from inside the same virtual network, allow Azure's load balancer health checks, and then deny everything else. For outbound traffic they allow traffic inside the virtual network and to the internet, and deny the rest. You cannot delete these rules, but you can override them with rules of a lower number. The practical effect is that a VM behind a default NSG accepts nothing from the internet until you add an allow rule, which is exactly what you want, and also means every allow rule you add is a hole you chose to open.

### Least privilege and service tags

Apply **least privilege**: open only the ports the application needs, from only the sources that need them. Instead of allowing a port from anywhere, allow it from the finance team's subnet or office address. To keep rules readable, use **service tags**: names such as `Internet` and `VirtualNetwork` that stand for large groups of addresses, and which Azure keeps up to date for you. An NSG can be attached to a subnet, to a single network interface, or both. When both are present, traffic must be allowed by both, so check both when something unexpectedly fails. A useful habit is to attach the NSG to the subnet, so every VM added later is covered, and to use interface-level NSGs only for exceptions. Name rules for what they do, such as `Allow-HTTPS-Internet`, so the list reads like a policy. When a connection fails, test from the other side too: a rule that allows a port is no help if Windows Firewall inside the VM blocks it, so check both layers.

### In practice

- Allow HTTPS from the internet to a web server, but nothing else:

```powershell
$rule = New-AzNetworkSecurityRuleConfig -Name Allow-HTTPS -Priority 100 -Direction Inbound `
    -Access Allow -Protocol Tcp -SourceAddressPrefix Internet -SourcePortRange * `
    -DestinationAddressPrefix * -DestinationPortRange 443
New-AzNetworkSecurityGroup -ResourceGroupName rg-prod -Location eastus -Name nsg-report01 -SecurityRules $rule
```

The first command defines a rule in memory: priority 100, inbound, allow, TCP, from the `Internet` service tag, any source port, any destination, destination port 443. The second creates an NSG with that rule. Attach the NSG to a subnet or network interface afterwards for it to take effect.

- For an internal reporting server, allow its application port only from the office subnet (`10.10.0.0/24` in this made-up example) and skip the public IP entirely.
- Review the rules that actually apply with **Effective security rules** on the network interface in the portal. It combines the subnet and interface NSGs into the list Azure really uses.

### Common mistakes

- Opening RDP (TCP 3389) to `Any` "just for a moment". Automated scanners find it within minutes.
- Allowing a whole port range when one port is needed.
- Forgetting priorities, so a broad allow rule sits above a specific deny.
- Attaching a public IP by habit when nothing needs one.

### Key ideas

- A VM sits in a subnet of a virtual network through a network interface; a public IP is optional.
- NSG rules are read from the lowest priority number up, and the first match wins.
- NSGs are stateful, and rule changes affect new connections only.
- Default rules deny inbound traffic from the internet; you add allow rules for what is needed.
- Use least privilege and service tags, and remember a subnet NSG and an interface NSG both apply.

### Key terms

- **Virtual network**: a private network in Azure that you define.
- **Subnet**: a smaller address range within a virtual network.
- **Network interface**: the virtual network card that connects a VM to a subnet.
- **NSG**: a network security group, the rule list that filters traffic.
- **Priority**: the number that sets the order rules are checked, lowest first.
- **Service tag**: a name that stands for a group of IP addresses managed by Azure.

## Lesson 4: Availability options

Contoso's finance team asks a reasonable question: what happens if the reporting server is down on the last day of the quarter? The honest answer starts with the fact that hardware fails and that Microsoft regularly patches the platform that hosts your VM. A single VM with no protection can be restarted or unavailable while that happens. **Availability options** decide how much of it your users notice, and how much extra you pay to hide it. By the end of this lesson you should be able to explain the difference between an availability set and an availability zone, say why one VM can never be highly available, and match a design to what the business can tolerate.

### What can go wrong

Two kinds of event take a VM offline. **Planned maintenance** is Microsoft updating the host servers, which sometimes needs your VM to be paused or restarted. **Unplanned failures** are things like a failed server, a failed rack of servers, or a power or cooling fault in a datacentre. Different protections cover different sizes of failure, so it helps to think from the smallest to the largest: one server, one rack, one datacentre and one region. Planned maintenance is announced, and Azure often moves a VM without a restart, but you should not rely on that for a server whose users would notice.

### Availability sets

An **availability set** is a grouping of VMs inside one datacentre that tells Azure to spread them out. Azure places the VMs on different **fault domains**, which are separate racks with their own power and network, so one rack failing does not take them all. It also spreads them across **update domains**, groups that Azure restarts one at a time during maintenance. So an availability set protects against a rack failure and against maintenance, but not against losing the whole datacentre. Microsoft recommends two or more VMs in an availability set to qualify for its 99.95% SLA. There is no charge for the set itself, only for the VMs.

### Availability zones

An **availability zone** is a physically separate location within a region, made of one or more datacentres, with its own power, cooling and network. A region that supports zones has at least three. If you put two VMs in different zones, the loss of an entire datacentre leaves the other VM running. Not every region has zones, so check the region you picked in lesson 1. Remember that a VM placed in a zone stays in that zone, and a VM that is not placed in any zone is called regional, with no promise about which datacentre holds it. Zones protect against more than sets do, but they cost the same, and often they are the better choice where they exist.

### Why two VMs and a load balancer

Here is the point that surprises people: one VM in a zone is still one VM. Spreading protection needs at least **two VMs** running the same workload, and something in front of them that sends users only to healthy ones. That something is a **load balancer**, a service that distributes incoming traffic between the VMs and stops sending to one that fails its health check. Without it, users who bookmarked one VM's address stay stuck on it. The application must also be designed to run on two servers, so state such as uploaded files lives somewhere both can reach.

### The SLA and the cost

Microsoft publishes a **service level agreement (SLA)**: a promised uptime percentage, with credits if it is missed. The percentage depends on the design. A single VM using Premium SSD disks has a lower guaranteed uptime than two or more VMs in an availability set or across zones. Look up the current figures on Microsoft's SLA page instead of memorising them, because they change. Higher availability costs more because you pay for each extra VM. The sensible method is to ask the business how long the system may be down and what an hour of downtime costs, and to design to that answer.

### Availability is not recovery

Do not confuse these ideas. Availability keeps the service running through hardware faults. It does nothing if someone deletes data, because both VMs delete it. That needs backups. And it does not help if a whole region is lost, which needs disaster recovery: a copy of the workload in another region, for example with Azure Site Recovery, which replicates VMs to a second location you can fail over to. Site Recovery is a separate service with its own cost, so decide whether the business needs it for each system, not for every VM by default.

### In practice

- Ask the business how long the reporting server can be down. If a few hours is fine, one VM plus daily backup may be enough. If it must stay up during Azure maintenance, use two VMs in an availability set or two zones with a load balancer.
- Choose the zone at deployment time. It cannot simply be changed later without redeploying:

```powershell
New-AzVM -ResourceGroupName rg-prod -Name vm-web01 -Location eastus -Zone 1 `
    -Image Win2022AzureEdition -Size Standard_D2s_v5 -Credential $cred
```

`-Zone 1` places the VM in the first availability zone of the region. A second VM in zone 2 completes the pair.

### Common mistakes

- Believing two VMs in the same availability set also survive a datacentre outage.
- Putting two VMs in different zones but forgetting the load balancer, so users still hit only one.
- Paying for zone redundancy for a test server nobody depends on.
- Assuming availability features replace backups.

### Key ideas

- Planned maintenance and unplanned failures both take single VMs offline.
- Availability sets spread VMs across racks and maintenance groups in one datacentre.
- Availability zones are separate datacentres in a region and survive the loss of one.
- Redundancy needs at least two VMs plus a load balancer.
- The SLA depends on the design; higher availability costs more.
- Availability is not backup and not disaster recovery.

### Key terms

- **Availability set**: a group of VMs spread across fault and update domains in one datacentre.
- **Availability zone**: a physically separate datacentre inside an Azure region.
- **Fault domain**: a group of hardware sharing power and network, such as a rack.
- **Load balancer**: a service that spreads traffic across healthy VMs.
- **SLA**: the uptime Microsoft promises for a service, with credits if missed.

## Lesson 5: Connect securely

To manage vm-report01 the administrator must sign in to it. The obvious method is to give the VM a public IP address, open TCP port 3389 for Remote Desktop Protocol (RDP) and connect from home. It works, and it is also the most attacked doorway on the internet. This lesson explains why a public RDP port is dangerous and walks through three better ways to connect: Azure Bastion, a VPN, and just-in-time access. By the end you should be able to choose one for a given server and check that the dangerous path is really closed.

### Why a public RDP port is a problem

Automated scanners test every public address for an open RDP port, continuously, and within minutes of a VM appearing with port 3389 open the system log fills with failed sign-in attempts from strangers guessing passwords. Any password that is weak will eventually be guessed, and any unpatched flaw in Windows remote desktop can be used without a password at all. A successful intruder on a server often goes on to install ransomware, which is why this is among the most common ways organisations are breached. Changing the RDP port number to something unusual does not help, since scanners check every port.

### Option 1: Azure Bastion

**Azure Bastion** is a managed service that you deploy into your virtual network. It gives you an RDP or SSH session through the Azure portal, over HTTPS (TLS on port 443), and it connects to the VM over the private network. The VM needs no public IP and no open RDP port, so scanners find nothing. Bastion comes in several tiers: Developer, a free shared option for testing that supports one VM at a time; Basic; Standard, which adds features such as connecting with the RDP client already on your computer; and Premium. For the dedicated tiers, you create a subnet named exactly `AzureBastionSubnet`, of size /26 or larger. Bastion is billed from when it is deployed, whether you use it or not, so it suits teams that connect regularly. The dedicated tiers need their own public IP address (a Premium deployment can be made private-only without one), but that belongs to the Bastion service, not to your VM, and the VM stays private. For a lab with one VM, the free Developer tier may be enough; for production use, pick a dedicated tier.

### Option 2: a VPN

A **virtual private network (VPN)** joins your network to the Azure VNet through an encrypted tunnel. A point-to-site VPN connects one administrator's computer, and a site-to-site VPN connects the whole office. Once connected, you reach the VM by its private IP address, such as `10.20.1.4`, with the ordinary Remote Desktop client, exactly as if it were in the next room. A VPN suits an organisation that needs access to many servers and will use it daily. It needs a gateway subnet and a VPN gateway in the VNet, which cost money every hour they exist, and a client or office device that supports the tunnel type.

### Option 3: just-in-time access

**Just-in-time (JIT) VM access** is a feature of Microsoft Defender for Cloud. The NSG keeps the RDP rule closed. When an administrator needs to connect, they request access to a specific VM for a set time from their current IP address. If approved, Azure opens the rule for that address only, and closes it when the time ends. This keeps a public IP possible but exposes it for minutes, not forever. It requires the Defender for Servers Plan 2 of Defender for Cloud, so check cost and licensing.

### Protect the accounts too

Whatever the path, secure the people. Turn on **multifactor authentication** for accounts that can sign in to Azure, so a stolen password alone is useless. Conditional access policies, set up in Microsoft Entra ID, can add rules such as blocking sign-ins from countries where you have no staff. Use a named administrator account for each person instead of one shared one, so that logs show who did what. When a person leaves the team, remove their account, and nothing else needs to change; with a shared password, every system would need a new one. And keep the audit trail: the Azure activity log records who changed the VM or its network rules, and the Windows event logs record who signed in to the operating system. Review both regularly, and set an alert for sign-ins at unusual hours, since an attacker rarely keeps office hours.

### In practice

- Deploy Bastion in a subnet named exactly `AzureBastionSubnet`, then use **Connect** on the VM and choose **Bastion**. Afterwards check that the VM has no public IP and no `Allow-RDP` rule:

```powershell
(Get-AzVM -ResourceGroupName rg-prod -Name vm-report01).NetworkProfile.NetworkInterfaces
Get-AzPublicIpAddress -ResourceGroupName rg-prod
```

The first command shows which network interfaces the VM uses, and the second lists public addresses in the resource group. If the list contains an address attached to the VM, find out why.

- Over a VPN, connect with the private address:

```cmd
mstsc /v:10.20.1.4
```

`mstsc` is the Remote Desktop client, and `/v:` names the computer to connect to.

- Test that RDP from the internet is really blocked by trying to reach the old public address (if there was one). It should time out. Test the secure path first, then remove the old one, so you never lock yourself out.

### Common mistakes

- Leaving the temporary "allow RDP from Any" rule in place after deployment.
- Changing the RDP port number and calling it secure. Scanners find any open port.
- Sharing one administrator password between several people.
- Not testing the secure path before removing the old one, and locking yourself out.

### Key ideas

- A public RDP port is scanned and attacked constantly and leads to ransomware.
- Bastion gives browser-based RDP or SSH over HTTPS with no public IP on the VM.
- A VPN lets you reach the VM by its private IP address.
- JIT access opens the RDP rule briefly for one approved address.
- Add multifactor authentication, named accounts and audit logs.

### Key terms

- **Azure Bastion**: a managed service that gives RDP or SSH to VMs over HTTPS without exposing them.
- **VPN gateway**: the Azure component that terminates VPN tunnels into a virtual network.
- **Just-in-time access**: opening a management port for a short, approved time.
- **Private IP address**: an address reachable only inside the network or through a VPN.
- **Multifactor authentication**: sign-in that needs more than a password.

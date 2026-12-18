# Module 60: Azure Virtual Machines

An **Azure virtual machine (VM)** is a Windows Server that Microsoft runs for you on shared hardware. You still manage the operating system, patches and applications, but you no longer buy servers, rack them or replace failed power supplies. The price is that the server is reachable from the internet unless you decide otherwise, so the choices you make while deploying it (disks, network rules, how you connect) decide whether it is safe. In this module you will deploy a Windows VM, attach and size its disks, control traffic with network security groups, protect it from outages, and connect to it without leaving remote desktop open to the world.

## Lesson 1: Deploy a Windows VM

A VM does not float on its own. It lives inside a **resource group** (a folder for related resources) in a **region** (a group of Azure datacentres), and it needs a network and a disk before it can start.

### Key ideas
- Every VM needs: a **subscription** (who pays), a **resource group**, a **region**, an **image** (for example Windows Server 2022 or 2025 Datacenter), a **size** (how many virtual CPUs and how much memory) and an **administrator account** you create at deployment.
- The **size** sets the price. Sizes are grouped in families (general purpose, compute optimised, memory optimised). Start with a general-purpose size that matches the workload, and resize later if needed.
- A VM is billed while it is **running**. A VM that is **stopped (deallocated)** from the portal or CLI stops compute charges, but its disks and public IP addresses still cost money. Shutting down from inside Windows does not deallocate it.
- Names matter. Resource names in Azure follow a convention your team agrees on (for example `vm-report01` in `rg-prod`), because they cannot easily be changed later.
- Everything you click in the portal can also be done with PowerShell or the Azure CLI, which is how teams make deployments repeatable.

### In practice
- In the Azure portal choose **Create a resource**, then **Virtual machine**. Fill in subscription, resource group, name, region, image, size and the administrator username and password.
- The same deployment with the Az PowerShell module:

```powershell
Connect-AzAccount
New-AzResourceGroup -Name rg-prod -Location eastus
$cred = Get-Credential
New-AzVM -ResourceGroupName rg-prod -Name vm-report01 -Location eastus `
    -Image Win2022Datacenter -Size Standard_D2s_v5 -Credential $cred
```

- Check the result and the power state:

```powershell
Get-AzVM -ResourceGroupName rg-prod -Name vm-report01 -Status
```

### Common mistakes
- Putting every resource in one resource group, so nothing can be cleaned up or permissioned separately.
- Choosing a very large size "to be safe" and paying for it for months.
- Shutting down inside Windows and assuming billing has stopped.
- Using a weak administrator password because it "is only for setup".

### Key terms
**Resource group**, **region**, **image**, **VM size**, **deallocated**, **subscription**.

## Lesson 2: Managed disks

A VM stores everything on virtual disks. In Azure these are **managed disks**: you choose a type and a size, and Azure handles the storage accounts behind them.

### Key ideas
- Every VM has an **OS disk** that holds Windows. Most VMs also get a small **temporary disk** (the D: drive on many sizes) that is **wiped when the VM moves hosts**. Never keep data there.
- Data that must survive goes on **data disks** you add yourself. Each VM size limits how many data disks it can have.
- Disk types trade cost against speed. **Standard HDD** is cheapest and slowest, **Standard SSD** suits light workloads, **Premium SSD** suits production servers and databases, and **Ultra Disk** is for the most demanding workloads. Choose by how much input and output the workload needs.
- Managed disks are replicated inside Azure, so a hardware failure does not lose the data. That is durability, not a backup: deleting a file or encrypting it with ransomware is copied faithfully.
- Disks are encrypted at rest by default with platform-managed keys. Options such as customer-managed keys or encryption at host exist if policy demands them.
- A disk can be resized upward. Shrinking is not supported.

### In practice
- Add a 128 GiB Premium SSD data disk to the VM:

```powershell
$vm = Get-AzVM -ResourceGroupName rg-prod -Name vm-report01
$cfg = New-AzDiskConfig -Location eastus -CreateOption Empty -DiskSizeGB 128 -SkuName Premium_LRS
$disk = New-AzDisk -ResourceGroupName rg-prod -DiskName vm-report01-data1 -Disk $cfg
$vm = Add-AzVMDataDisk -VM $vm -Name vm-report01-data1 -ManagedDiskId $disk.Id -Lun 0 -CreateOption Attach
Update-AzVM -ResourceGroupName rg-prod -VM $vm
```

- Inside Windows the new disk arrives raw. Initialise and format it, as you did in the storage modules:

```powershell
Get-Disk | Where-Object PartitionStyle -eq 'RAW' |
    Initialize-Disk -PartitionStyle GPT -PassThru |
    New-Partition -AssignDriveLetter -UseMaximumSize |
    Format-Volume -FileSystem NTFS -NewFileSystemLabel "Data"
```

### Common mistakes
- Storing data or the page file settings you care about on the temporary disk.
- Choosing Premium SSD for every disk, including ones nobody uses.
- Treating disk replication as a backup. Daily backup is a separate setting (see the cloud backup module).
- Forgetting to format a new data disk and wondering why Windows shows no drive.

### Key terms
**Managed disk**, **OS disk**, **data disk**, **temporary disk**, **Premium SSD**, **encryption at rest**.

## Lesson 3: Networking and security groups

A VM connects through a **virtual network (VNet)** split into **subnets**. A **network interface** attaches the VM to a subnet and gives it a private IP address. A **network security group (NSG)** is the firewall that decides which traffic reaches it.

### Key ideas
- A VNet uses a private address range you choose, such as `10.20.0.0/16`, carved into subnets such as `10.20.1.0/24`. Plan ranges that do not overlap with your office network if you will connect the two later.
- A **public IP address** is optional. A VM without one cannot be reached directly from the internet, which is the safest default for most servers.
- An NSG contains **rules**, each with a **priority** (lower number is evaluated first), source, destination, port, protocol and **allow** or **deny**. The first matching rule wins.
- Default rules allow traffic inside the VNet and outbound internet access, and deny other inbound traffic. You add rules only for what is needed.
- An NSG can attach to a subnet or to a single network interface. Use **least privilege**: open only the ports the application needs, from only the sources that need them.
- **Service tags** such as `Internet` or `VirtualNetwork` stand in for large groups of addresses, so rules stay readable.

### In practice
- Allow HTTPS from the internet to a web server, but nothing else:

```powershell
$rule = New-AzNetworkSecurityRuleConfig -Name Allow-HTTPS -Priority 100 -Direction Inbound `
    -Access Allow -Protocol Tcp -SourceAddressPrefix Internet -SourcePortRange * `
    -DestinationAddressPrefix * -DestinationPortRange 443
New-AzNetworkSecurityGroup -ResourceGroupName rg-prod -Location eastus -Name nsg-report01 -SecurityRules $rule
```

- For an internal reporting server, allow its application port only from the office subnet (`10.10.0.0/24` in a made-up example) and skip the public IP entirely.
- Review the rules that actually apply with **Effective security rules** on the network interface in the portal.

### Common mistakes
- Opening RDP (TCP 3389) to `Any` "just for a moment". Automated scanners find it within minutes.
- Allowing a whole port range when one port is needed.
- Forgetting priorities, so a broad allow rule sits above a specific deny.
- Attaching a public IP by habit when nothing needs one.

### Key terms
**Virtual network**, **subnet**, **network interface**, **NSG**, **priority**, **service tag**.

## Lesson 4: Availability options

Hardware fails and Microsoft patches the platform that hosts your VM. **Availability options** decide how much of that you notice.

### Key ideas
- **Planned maintenance** and **unplanned failures** both happen. A single VM with no protection can restart or be unavailable while that happens.
- An **availability set** spreads VMs across separate racks (fault domains) and maintenance groups (update domains) inside one datacentre. It protects against a rack failure or a maintenance event, not against losing the whole datacentre.
- An **availability zone** is a physically separate datacentre inside a region, with its own power, cooling and network. Placing VMs in two or three zones protects against a whole-datacentre outage. Not every region has zones.
- Redundancy needs at least **two VMs** running the same workload behind a **load balancer**, which sends traffic only to healthy machines. One VM placed in a zone is still one VM.
- The Azure **SLA** (uptime percentage) depends on the setup: a single VM with Premium SSD disks has a lower guaranteed uptime than two or more VMs across zones. Check Microsoft's current published SLA figures instead of memorising them.
- Higher availability costs more: you pay for each extra VM. Match the design to what the business can tolerate.
- Availability is not recovery. Losing data to a mistake needs backups, and losing a region needs disaster recovery (Azure Site Recovery).

### In practice
- Ask the business how long the reporting server can be down. If a few hours is fine, one VM plus daily backup may be enough. If it must stay up during Azure maintenance, use two VMs in an availability set or two zones.
- Choose the zone at deployment time (it cannot simply be changed later without redeploying):

```powershell
New-AzVM -ResourceGroupName rg-prod -Name vm-web01 -Location eastus -Zone 1 `
    -Image Win2022Datacenter -Size Standard_D2s_v5 -Credential $cred
```

### Common mistakes
- Believing two VMs in the same availability set also survive a datacentre outage.
- Putting two VMs in different zones but forgetting the load balancer, so users still hit only one.
- Paying for zone redundancy for a test server nobody depends on.
- Assuming availability features replace backups.

### Key terms
**Availability set**, **availability zone**, **fault domain**, **load balancer**, **SLA**.

## Lesson 5: Connect securely

You must log on to manage a VM, but the usual method, RDP over the public internet, is also the most attacked.

### Key ideas
- A public RDP port invites constant password guessing and any unpatched Windows flaw. Attackers use it to get in and deploy ransomware.
- **Azure Bastion** is a managed service that gives you an RDP or SSH session through the Azure portal over HTTPS (TCP 443). The VM needs no public IP and no open RDP port.
- A **VPN** (point-to-site for one admin, site-to-site for the whole office) joins your network to the VNet, so you reach the VM by its **private IP address**.
- **Just-in-time (JIT) VM access**, part of Microsoft Defender for Cloud, keeps the RDP rule closed and opens it for one approved IP address for a limited time on request.
- Whatever the method, turn on **multifactor authentication** for the accounts that can sign in to Azure, and use named administrator accounts instead of a shared one.
- Keep an audit trail: Azure activity logs record who changed the VM, and Windows event logs record who logged on.

### In practice
- Deploy Bastion in a subnet named exactly `AzureBastionSubnet`, then use **Connect** on the VM and choose **Bastion**. Check the VM has no public IP and no `Allow-RDP` rule:

```powershell
(Get-AzVM -ResourceGroupName rg-prod -Name vm-report01).NetworkProfile.NetworkInterfaces
Get-AzPublicIpAddress -ResourceGroupName rg-prod
```

- Over a VPN, connect with the private address:

```cmd
mstsc /v:10.20.1.4
```

- Test that RDP from the internet is really blocked by trying to reach the old public address (if there was one). It should time out.

### Common mistakes
- Leaving the temporary "allow RDP from Any" rule in place after deployment.
- Changing the RDP port number and calling it secure. Scanners find any open port.
- Sharing one administrator password between several people.
- Not testing the secure path before removing the old one, and locking yourself out.

### Key terms
**Azure Bastion**, **VPN gateway**, **just-in-time access**, **private IP address**, **multifactor authentication**.

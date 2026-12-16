# Module 18: Virtual Machine Fundamentals

A virtual machine is the most familiar thing you can rent in the cloud: a server you log in to, with an operating system you manage. It is also the resource most likely to be the wrong size, left running or paid for twice. This module explains what a cloud VM is made of, how sizes and families work, where images come from, which states cost money, and how to match a size to a workload.

## Lesson 1: What a cloud VM is

A cloud virtual machine is a software-defined computer that runs on a provider's physical server. To you it looks like a normal server: it has CPUs, memory, disks, a network card and an operating system.

### Key ideas
- A **hypervisor** is software that splits one physical host into many isolated virtual machines. Azure runs on a hypervisor based on Hyper-V. AWS EC2 runs on the **Nitro** system, which uses a lightweight hypervisor based on KVM plus dedicated hardware for networking and storage.
- Many customers share each physical host, but the hypervisor keeps their machines separated. Dedicated hosts exist for customers who need a physical server to themselves, and they cost more.
- Under the **shared responsibility model**, the provider runs the physical host, the hypervisor and the data centre. You run everything inside the VM: the operating system, patches, software, accounts and firewall settings. A VM is an **IaaS** (infrastructure as a service) resource.
- A VM is not one resource. In Azure it is a group: the VM itself, an **OS disk**, optional **data disks**, a **network interface** (NIC), usually a **public IP address**, and a **network security group** (NSG), all inside a **virtual network**. AWS has an **EC2 instance** with **EBS volumes**, a network interface, an optional public IP address and **security groups** inside a **VPC**.
- A VM has a **size** (how many virtual CPUs and how much memory), an **image** (the operating system it starts from) and a **region** (where it runs). The size and image are what you choose most often.
- A **vCPU** is a virtual CPU, normally one hardware thread on the host. Two vCPUs are not two full physical servers.
- Virtual machines are billed by time while they use compute capacity, with disks and other parts billed separately (see Module 8).

### In practice
- List the VMs in a subscription with the Azure CLI:

```bash
az vm list --output table
```

- Or with PowerShell and the Az module:

```powershell
Get-AzVM | Select-Object Name, ResourceGroupName, Location,
    @{n='Size';e={$_.HardwareProfile.VmSize}}
```

- List EC2 instances in the current AWS region:

```bash
aws ec2 describe-instances \
  --query "Reservations[].Instances[].[InstanceId,InstanceType,State.Name]" \
  --output table
```

- When you create a VM in the Azure portal, look at the extra resources it creates in the resource group. Each one can be billed, and deleting only the VM may leave them behind.

### Common mistakes
- Treating the VM as a single resource and forgetting its disks, IP address and NIC.
- Assuming the provider patches the operating system inside an IaaS VM. You do.
- Thinking a vCPU is a whole physical core.
- Putting a VM in a different region from the users and data it serves without a reason.

### Key terms
- **Virtual machine (VM)**: a software-defined computer running on a provider's host.
- **Hypervisor**: the software that shares a physical host between isolated VMs.
- **IaaS**: infrastructure as a service. You rent machines, networks and storage and manage the software.
- **vCPU**: a virtual CPU assigned to a VM.
- **OS disk**: the disk holding the VM's operating system.

## Lesson 2: VM sizes and families

A size is a fixed package of vCPUs, memory, disk throughput and network speed. Providers group sizes into families built for different kinds of work.

### Key ideas
- Azure sizes are named like `Standard_D4s_v5`. Read the name in parts: `D` is the **family**, `4` is the number of vCPUs, lower-case letters such as `s` mark features (`s` means the size supports Premium SSD storage) and `v5` is the hardware generation. AWS names look like `m7i.large`: `m` is the family, `7` the generation, `i` the processor type and `large` the size within the family.
- **General purpose** sizes balance CPU and memory. Azure has the D family and AWS has the M family. They suit web servers, small databases and most first workloads.
- **Burstable** sizes (Azure B-series, AWS T-series) run at a low baseline and save up **credits** while idle, then spend them during bursts. They are cheap and good for lightly used servers, but a VM that needs steady high CPU will run out of credits and slow down.
- **Compute optimized** sizes have more CPU for each gigabyte of memory (Azure F, AWS C). They suit batch processing, build servers and busy web front ends.
- **Memory optimized** sizes have more memory for each vCPU (Azure E and M, AWS R and X). They suit databases, caches and in-memory analytics.
- **Storage optimized** sizes have very fast local disks (Azure L, AWS I and D). They suit large databases and log processing.
- **GPU** sizes (Azure N, AWS G and P) carry graphics processors for rendering and machine learning.
- Within a family, sizes usually double each step: `D2`, `D4`, `D8` have 2, 4 and 8 vCPUs, with memory growing in proportion, and the price roughly doubling too.
- Not every size is available in every region, and each subscription has a **vCPU quota** for each region and family. A new subscription often starts with a low quota, so a request for a large size can fail until you ask for an increase.

### In practice
- See which sizes a region offers and their CPU and memory:

```bash
az vm list-sizes --location westeurope --output table
```

```powershell
Get-AzVMSize -Location westeurope |
    Where-Object { $_.Name -like 'Standard_D*s_v5' } |
    Select-Object Name, NumberOfCores, MemoryInMB
```

- Check how much of your quota you have used in a region:

```bash
az vm list-usage --location westeurope --output table
```

- Compare a few sizes with the same two vCPUs. A `Standard_D2s_v5` has 8 GiB of memory, a `Standard_E2s_v5` has 16 GiB and a `Standard_F2s_v2` has 4 GiB. Same CPU count, very different jobs. On AWS the same pattern is `m5.large` (8 GiB), `r5.large` (16 GiB) and `c5.large` (4 GiB).
- Always confirm the numbers on the provider's current size pages. Sizes, generations and prices change, and newer generations are usually better value than older ones.

### Common mistakes
- Choosing by vCPU count alone and ignoring memory.
- Putting a steady, busy workload on a burstable size because it looks cheap.
- Choosing a size in a hurry and finding it is not offered in the region, or not allowed by the quota.
- Choosing an old generation out of habit when a newer one costs the same or less.

### Key terms
- **Size (SKU)**: a fixed combination of vCPUs, memory and other limits for a VM.
- **Family**: a group of sizes built for a type of workload, such as general purpose or memory optimized.
- **Burstable**: a size that runs at a low baseline and uses saved credits for short bursts.
- **Quota**: the limit on how many vCPUs a subscription can use in a region.
- **Generation**: the version of hardware a size runs on, such as `v5`.

## Lesson 3: Images and the marketplace

An image is the template a VM starts from. It holds an operating system and sometimes software, and it decides what you get on first boot.

### Key ideas
- In Azure, an image is identified by four values: **publisher**, **offer**, **SKU** and **version**. Together they form a URN such as `Canonical:ubuntu-24_04-lts:server:latest`. Use `latest` for the newest version, or a fixed version number to get the same image every time.
- In AWS an image is an **AMI** (Amazon Machine Image). An AMI belongs to one region, so the same operating system has a different AMI id in each region.
- The **marketplace** is the catalogue of images. It holds the providers' own images (Windows Server, Ubuntu, Red Hat) and third-party ones such as firewalls and databases. Some marketplace images add a software licence charge to the hourly price.
- **Windows images** include the Windows Server licence in the hourly VM price, which is why a Windows VM costs more than the same Linux VM. If you already own licences with Software Assurance, the Azure Hybrid Benefit can reduce this (Module 19).
- A **custom image** is one you build yourself, from a VM you have configured. In Azure, an **Azure Compute Gallery** stores and shares custom image versions across regions. In AWS you create your own AMI from an instance.
- Prefer a provider-maintained, up-to-date image. Marketplace images from unknown publishers can contain unwanted software, so check the publisher.
- An image starts out as a snapshot in time. A VM created from last year's image needs updates as soon as it boots.
- Azure has Generation 1 and Generation 2 VMs. Generation 2 uses UEFI and supports newer features such as Secure Boot. Choose Generation 2 unless an old workload needs Generation 1.

### In practice
- Search the Azure catalogue by publisher and find the Windows Server images:

```bash
az vm image list --publisher MicrosoftWindowsServer --all --output table
az vm image list-skus --location westeurope --publisher MicrosoftWindowsServer --offer WindowsServer --output table
```

- Create a Linux VM from a named image. This command will start billing as soon as it succeeds:

```bash
az vm create \
  --resource-group rg-shop-dev \
  --name vm-shop-dev-weu-001 \
  --image Canonical:ubuntu-24_04-lts:server:latest \
  --size Standard_B2s \
  --admin-username azureuser \
  --generate-ssh-keys
```

- Find the newest Amazon Linux AMI in your current region without copying an id from a web page:

```bash
aws ssm get-parameter \
  --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \
  --query Parameter.Value --output text
```

- After creating a VM from an image, apply updates before you put the server to work.

### Common mistakes
- Copying an AMI id from a blog post or another region. It will not exist in your region.
- Using `latest` for a production template, so a rebuild next month produces a slightly different server.
- Picking a marketplace image from an unfamiliar publisher.
- Forgetting that a paid marketplace image adds software charges on top of the VM price.

### Key terms
- **Image**: the template a VM is created from.
- **URN**: Azure's four-part image name: publisher, offer, SKU and version.
- **AMI**: an Amazon Machine Image, the AWS equivalent of an image.
- **Marketplace**: the catalogue of images and software from the provider and other publishers.
- **Compute Gallery**: the Azure service for storing and sharing custom images.

## Lesson 4: VM states and what you pay for

A VM can be in several states, and the state decides which parts of the bill keep running. Knowing the difference between stopped and deallocated saves real money.

### Key ideas
- An Azure VM has a **provisioning state** (creating, succeeded, failed) and a **power state**. The power states you meet most are **Running**, **Stopped** and **Stopped (deallocated)**.
- **Stopped** means the operating system has shut down, but Azure still holds the compute hardware for you. **Compute is still billed.** This is what you get if you shut down from inside Windows or Linux.
- **Stopped (deallocated)** means the compute hardware has been released. **Compute billing stops.** The portal Stop button and `az vm deallocate` do this. `Stop-AzVM` in PowerShell also deallocates by default.
- Whatever the state, the **disks keep billing**, and so do reserved IP addresses and snapshots. Only deleting the disk stops the disk charge.
- A deallocated VM may get a different public IP address when it starts again, unless the address is static. It may also be placed on different hardware, and anything on the **temporary disk** is lost.
- AWS works differently. A **stopped** EC2 instance does not bill for compute, but its EBS volumes do. An instance that is **terminated** is deleted, and its volumes are deleted too if they were set to delete on termination. Data on an **instance store** volume is lost when the instance stops.
- Both clouds bill VM compute by the second while it runs, though services have minimum charge periods, so check the pricing page for the exact rule.
- **Resizing** a VM changes its size. In Azure it restarts the VM, and if the new size is not on the same hardware cluster the VM must be deallocated first.
- **Deleting** is permanent. Deleting an Azure VM does not always delete the disk, NIC and public IP address with it, so check the resource group afterwards for leftovers.

### In practice
- Check a VM's power state:

```bash
az vm get-instance-view --resource-group rg-shop-dev --name vm-shop-dev-weu-001 \
  --query "instanceView.statuses[?starts_with(code,'PowerState')].displayStatus" --output tsv
```

```powershell
Get-AzVM -ResourceGroupName rg-shop-dev -Name vm-shop-dev-weu-001 -Status |
    Select-Object Name, PowerState
```

- Stop compute billing for a VM you do not need tonight, then start it again in the morning:

```powershell
Stop-AzVM  -ResourceGroupName rg-shop-dev -Name vm-shop-dev-weu-001 -Force
Start-AzVM -ResourceGroupName rg-shop-dev -Name vm-shop-dev-weu-001
```

- Azure can do this on a schedule: the **auto-shutdown** setting on a VM deallocates it at a set time each day, which is a cheap way to control development servers.
- Find disks that no VM is using. They keep billing:

```bash
az disk list --query "[?managedBy==null].[name,resourceGroup,diskSizeGb]" --output table
```

### Common mistakes
- Shutting down from inside the operating system and believing the bill stopped.
- Deallocating a server and being surprised that its public IP address changed.
- Deleting a VM and leaving its disk, public IP and NIC to bill every month.
- Deallocating a production VM during working hours because it "looked idle".
- Keeping data on the temporary disk.

### Key terms
- **Power state**: whether an Azure VM is running, stopped or stopped (deallocated).
- **Deallocated**: compute is released and no longer billed, while disks still cost money.
- **Temporary disk**: fast local storage on an Azure VM that is not kept across deallocation or moves.
- **Instance store**: AWS local storage that is lost when the instance stops.
- **Auto-shutdown**: a schedule that deallocates a VM at a set time.

## Lesson 5: Choosing the right size

Picking a size is a small decision with a large effect. Too small and users complain; too large and the money is wasted every hour of every month.

### Key ideas
- Start with the workload, not the price list. Write down what it does: how many users, how much data, whether load is steady or comes in bursts, and what happens if it is slow.
- Translate the workload into **CPU**, **memory**, **disk speed** and **network** needs. A web front end is mostly CPU. A database is mostly memory and disk. A nightly batch job is CPU for a short time.
- Match the need to a family: web servers to general purpose, databases and caches to memory optimized, batch and build jobs to compute optimized, and very light or idle servers to burstable sizes.
- **Right-sizing** means changing a VM's size to match measured use. Measure first: Azure Monitor records **Percentage CPU** for every VM, and AWS CloudWatch records `CPUUtilization`. Memory is not visible from outside the VM by default, so it needs an agent or the operating system's own tools.
- A VM that averages under about 10 to 20 per cent CPU over a few weeks, with low memory use, is probably oversized. A VM that sits above 80 per cent most of the time is probably undersized. Treat these as starting points to investigate, not rules.
- **Over-sizing** wastes money and hides problems. **Under-sizing** causes slow pages, timeouts and failed jobs. Cloud makes the first mistake cheap to fix: you can resize later, so start modestly, measure and adjust.
- Combine the size with the pricing options from Module 8. Steady, long-running VMs suit reservations or savings plans, interruptible jobs suit spot, and a short test should stay pay-as-you-go.
- Do not forget the licence: a Windows VM costs more than the same size running Linux.
- Always estimate cost with the provider's **pricing calculator** (the Azure pricing calculator or the AWS Pricing Calculator), using the region and operating system you will really use, and write down the figure and the date, because prices change.
- The cloud tells you when it thinks you are wrong. **Azure Advisor** and **AWS Compute Optimizer** recommend smaller or larger sizes from real usage.

### In practice
- Worked example for the three workloads in a typical sizing ticket:
  - A **web server** for a small company site with a few hundred visits a day: 2 vCPUs, 4 to 8 GiB. A general purpose size such as `Standard_D2s_v5`, or a burstable `Standard_B2s` if traffic is light.
  - A **database** for a line-of-business app: memory matters more than CPU, so a memory optimized size such as `Standard_E4s_v5` (4 vCPUs, 32 GiB), with a Premium SSD data disk.
  - A **nightly batch job** that runs for an hour: a compute optimized size such as `Standard_F4s_v2`, run on spot capacity or started by a schedule and deallocated afterwards, so you pay for one hour a day.
- Check the numbers against the current size list before you write them in a ticket.
- Resize a VM once measurements show it is the wrong size:

```bash
az vm list-vm-resize-options --resource-group rg-shop-dev --name vm-shop-dev-weu-001 --output table
az vm resize --resource-group rg-shop-dev --name vm-shop-dev-weu-001 --size Standard_D2s_v5
```

- Warn users first, because the VM restarts during a resize.
- A good sizing record has one row for each workload: the workload, CPU and memory needed, the chosen size, the monthly cost from the calculator with its date, and the reason in one sentence.

### Common mistakes
- Choosing the biggest size "to be safe" and never reviewing it.
- Choosing the cheapest size and finding out at launch.
- Sizing from a guess instead of from measurements of a similar system.
- Leaving a one-off large test VM running after the test.
- Comparing prices for different regions or operating systems.
- Quoting a monthly cost without saying which region, operating system and date it came from.

### Key terms
- **Right-sizing**: changing a VM's size to match what it really uses.
- **Over-sizing**: choosing more capacity than the workload needs.
- **Under-sizing**: choosing too little capacity, so the workload runs slowly.
- **Pricing calculator**: the provider's tool for estimating the monthly cost of a design.
- **Azure Advisor**: Azure's tool that recommends changes, including resizing, from real usage.

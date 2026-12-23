# Module 18: Virtual Machine Fundamentals

A virtual machine is the most familiar thing you can rent in the cloud: a server you log in to, with an operating system you manage. It is also the resource most likely to be the wrong size, left running or paid for twice. This module explains what a cloud VM is made of, how sizes and families work, where images come from, which states cost money, and how to match a size to a workload. One example runs through all five lessons. Northwind, a small online shop, has three jobs that need servers: a web server, a database and a nightly batch job, and you have been asked to say what each one should run on.

## Lesson 1: What a cloud VM is

When Tom, Northwind's project manager, asks for "a server for the web shop", he is describing something he can picture: a box with a processor, some memory, a disk, a network cable and an operating system on it. In the cloud you can have exactly that without buying or installing any hardware, and you can have it in a few minutes. This lesson explains what you are really getting, what the provider looks after and what remains your job, and why one "server" in the portal is in fact a group of separate resources that are billed separately.

### A computer made of software

A cloud **virtual machine (VM)** is a software-defined computer that runs on a physical server in the provider's data centre. From inside, it looks and behaves like a normal server. It has CPUs, memory, disks, a network card and an operating system, and you sign in to it with Remote Desktop or SSH like any other. The difference is below the surface: the processor and memory it sees are slices of a much larger machine.

The slicing is done by a **hypervisor**, software that divides one physical host into many isolated virtual machines. Each VM believes it has its own hardware, and the hypervisor makes sure one VM cannot read another's memory or disk. Azure runs its VMs on a hypervisor based on Microsoft's Hyper-V. AWS runs EC2 on the Nitro system, which uses a lightweight hypervisor based on KVM together with dedicated hardware cards that handle networking and storage. You never need to manage a hypervisor, but it explains two things you will meet. Many customers share each physical host, though their VMs are kept apart. And for customers who must not share, for example because of licensing or compliance rules, providers sell **dedicated hosts**, a whole physical server for you alone, at a higher price.

### Whose job is what

Module 2 introduced the shared responsibility model, and a VM is where it is easiest to see. A VM is an **IaaS** resource, infrastructure as a service. The provider runs the physical hardware, the hypervisor and the data centre. You run everything inside the machine: the operating system and its patches, the software you install, the user accounts, and the firewall settings on the operating system. If a Windows VM is not updated, that is not the provider's fault, because the provider cannot see inside. This is the main cost of choosing a VM over a managed service, and the reason a forgotten, unpatched VM is a common way into a company.

### One server is several resources

The surprise for most beginners is that a "VM" in the portal is not a single resource. In Azure, creating a virtual machine creates a group of resources, each with its own line on the bill:

| Part | What it does | In Azure | In AWS |
| --- | --- | --- | --- |
| The machine | CPU and memory | Virtual machine | EC2 instance |
| Boot disk | Holds the operating system | OS disk | Root EBS volume |
| Extra disks | Hold data | Data disks | Extra EBS volumes |
| Network card | Connects it to the network | Network interface (NIC) | Network interface |
| Public address | Lets the internet reach it | Public IP address | Public or Elastic IP |
| Firewall | Allows or blocks traffic | Network security group (NSG) | Security group |
| Network | The private network around it | Virtual network | VPC |

All of these sit in one region, and in Azure normally in one resource group (module 7). Knowing the list matters later, in lesson 4, because deleting only the machine can leave the disk, address and network card behind, still billing. It also explains why a VM that "does nothing" can still cost money: the machine may be off, but the disk that stores its data and the address that reserves its place on the internet are separate resources with their own prices.

### The three choices you make most

Whenever you create a VM you decide a **size**, an **image** and a **region**. The size says how many virtual CPUs and how much memory the machine has, and lesson 2 covers it. The image is the template it starts from, which means the operating system and any software, and lesson 3 covers that. The region is where in the world it runs, which affects price, speed for users and any legal rules about where data may live (module 4).

A word on one unit: a **vCPU** is a virtual CPU. On most sizes it corresponds to one hardware thread on the host, not a whole physical processor. So two vCPUs are noticeably less than two full servers, and you should not assume the numbers compare directly with a physical machine you used to own. As module 8 explained, a VM is billed by the time it uses compute capacity, and disks and addresses are billed separately.

### Describing a workload before you size it

Tom's request is the start of a sizing job, and the first step is to turn it into something you can act on. For each of the three workloads, write down what it does and what it needs. The web server serves pages to customers all day. The database stores orders and must answer quickly. The batch job runs for an hour at night to produce reports. At this point you do not need to name a size. You need a clear sentence per workload, because every later decision follows from it, and lesson 5 turns these descriptions into choices.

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

- The `@{n=...;e=...}` part builds a custom column called Size from the hardware profile, because the size is nested inside each VM object and is not shown by default.
- List EC2 instances in the current AWS region:

```bash
aws ec2 describe-instances \
  --query "Reservations[].Instances[].[InstanceId,InstanceType,State.Name]" \
  --output table
```

- The `--query` option uses a JMESPath expression to pull out the three fields you care about, and `--output table` lays them out for reading.
- When you create a VM in the Azure portal, look at the extra resources it creates in the resource group. Each one can be billed, and deleting only the VM may leave them behind.

### Common mistakes

- Treating the VM as a single resource and forgetting its disks, IP address and NIC.
- Assuming the provider patches the operating system inside an IaaS VM. You do.
- Thinking a vCPU is a whole physical core.
- Putting a VM in a different region from the users and data it serves without a reason.

### Key ideas

- A cloud VM is a software-defined computer carved from a physical host by a hypervisor.
- The provider runs the hardware and hypervisor, and you run the operating system and everything on it.
- A VM is a group of resources, namely the machine, disks, network card, address, firewall and network, and each may be billed.
- You choose a size, an image and a region for every VM.
- A vCPU is a virtual CPU, usually one hardware thread, not a whole server.

### Key terms

- **Virtual machine (VM)**: a software-defined computer running on a provider's host.
- **Hypervisor**: the software that shares a physical host between isolated VMs.
- **IaaS**: infrastructure as a service. You rent machines, networks and storage and manage the software.
- **vCPU**: a virtual CPU assigned to a VM.
- **OS disk**: the disk holding the VM's operating system.

## Lesson 2: VM sizes and families

Northwind's web server and its database both need "two processors", yet one costs far more than the other and neither can swap places with the other. The reason is that a size is not just a processor count. It is a fixed package of virtual CPUs, memory, disk speed and network speed, and providers group the packages into families built for different kinds of work. Choosing well starts with reading the names, knowing the families, and understanding the limits that can stop you getting a size at all.

### Reading a size name

Sizes have names, and the names carry information once you know how to read them. An Azure size looks like `Standard_D4s_v5`. The `D` is the **family**. The `4` is the number of vCPUs. Lower-case letters add features, and `s` means the size supports Premium SSD storage. The `v5` is the hardware **generation**. An AWS size looks like `m7i.large`. The `m` is the family, `7` is the generation, `i` identifies the processor type, and `large` is the size within the family.

Two practical points follow. A newer generation is usually better value than an older one, with more performance for a similar or lower price, so choosing an old generation from habit is a quiet waste. And within a family, sizes step up in regular jumps: `D2`, `D4` and `D8` have two, four and eight vCPUs, with memory growing in proportion and the price roughly doubling each time.

### The families

The families differ in how much memory they give for each vCPU and in what they are optimised for.

| Family | Built for | Azure | AWS |
| --- | --- | --- | --- |
| General purpose | Balanced CPU and memory: web servers, small databases | D | M |
| Burstable | Light, occasional load | B | T |
| Compute optimised | More CPU per GiB: batch jobs, build servers | F | C |
| Memory optimised | More memory per vCPU: databases, caches | E and M | R and X |
| Storage optimised | Very fast local disks | L | I and D |
| GPU | Graphics and machine learning | N | G and P |

General purpose is the sensible first choice for most workloads, since it balances processing and memory. Compute optimised sizes are for work that burns CPU but needs little memory. Memory optimised sizes suit anything that keeps a lot of data in memory, which is what a database does to run fast. You can see the pattern with the same two vCPUs. An Azure `Standard_D2s_v5` has 8 GiB of memory, a `Standard_E2s_v5` has 16 GiB and a `Standard_F2s_v2` has 4 GiB. The AWS equivalents are `m5.large` with 8 GiB, `r5.large` with 16 GiB and `c5.large` with 4 GiB. Same CPU count, three different jobs.

### Burstable sizes and credits

Burstable sizes deserve a closer look because they look like a bargain and sometimes are not. A burstable VM, such as the Azure B-series or the AWS T-series, has a low **baseline** level of CPU that it may use all the time. While it runs below that baseline it saves up **credits**, and when load rises it spends them to run faster for a while. A server that is idle most of the day and busy for a few minutes, such as a small internal website, is a good fit and costs little. But a server that needs steady high CPU spends its credits and then is held back to its baseline, so it becomes slow with no obvious error. Choosing a burstable size for a busy workload because it is cheap is a classic mistake. You can spot it in the metrics: Azure shows a credits-remaining chart for burstable sizes, and a line that falls to zero while CPU sits at the baseline means the server is being held back.

### Limits that can block you

Two limits can stop a request even when you have chosen well. Not every size is available in every region, and a size popular with other customers can be out of capacity at the moment you ask. And each subscription has a **vCPU quota**, a cap on how many vCPUs it may use in a region, counted per family and in total. A new subscription often starts with a low quota, so a request for a large size can fail with a quota error until you ask the provider to raise the limit. That request takes time, so check quota before a project deadline and not on the day.

### Applying this to Northwind

The web server mostly needs a balanced machine, so it points at general purpose. The database needs memory above all, so it points at memory optimised. The batch job needs CPU for a short time, so it points at compute optimised. Lesson 5 turns those directions into specific sizes and prices. For now, notice that you can already choose a family, which is most of the decision, from one sentence about what a workload does. Getting the family wrong is the expensive error: a database on a compute optimised size runs short of memory however many vCPUs you add, and you pay for processors it cannot use.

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

- The first command lists every size in the region. The second filters the list to one family and generation, and shows cores and memory in megabytes.
- Check how much of your quota you have used in a region:

```bash
az vm list-usage --location westeurope --output table
```

- The output has a current value and a limit for each family and for total regional vCPUs. When the current value is close to the limit, the next VM will fail to create.
- Always confirm the numbers on the provider's current size pages. Sizes, generations and prices change, and newer generations are usually better value than older ones.

### Common mistakes

- Choosing by vCPU count alone and ignoring memory.
- Putting a steady, busy workload on a burstable size because it looks cheap.
- Choosing a size in a hurry and finding it is not offered in the region, or not allowed by the quota.
- Choosing an old generation out of habit when a newer one costs the same or less.

### Key ideas

- A size is a package of vCPUs, memory, disk and network limits, and the name encodes family, count, features and generation.
- Families trade CPU, memory and speed for different workloads: general purpose, burstable, compute, memory, storage and GPU.
- Two sizes with the same vCPU count can have very different memory.
- Burstable sizes save credits while idle and slow down when the credits run out.
- Region availability and vCPU quota can block a request, so check them early.

### Key terms

- **Size (SKU)**: a fixed combination of vCPUs, memory and other limits for a VM.
- **Family**: a group of sizes built for a type of workload, such as general purpose or memory optimised.
- **Burstable**: a size that runs at a low baseline and uses saved credits for short bursts.
- **Quota**: the limit on how many vCPUs a subscription can use in a region.
- **Generation**: the version of hardware a size runs on, such as `v5`.

## Lesson 3: Images and the marketplace

A new VM is not a blank machine. The moment it first boots it already has an operating system, and often more, because it was copied from a template. That template is the image, and it decides what you get on first boot, what the machine costs and how much work you must do before it is safe to use. This lesson explains how images are named, where they come from, how licences change the bill, and how to estimate what a VM will cost, which is a task in this module's project.

### What an image is

An **image** is a template holding an operating system and sometimes pre-installed software. When you create a VM, the provider copies the image onto the new VM's OS disk and boots it. Two VMs made from the same image start identical, which is why images are also how teams build many servers that match.

In Azure, an image is identified by four values: the **publisher**, the **offer**, the **SKU** and the **version**. Together they form an address, and you can write the full address in one string, for example `Canonical:ubuntu-24_04-lts:server:latest`. Here Canonical is the publisher, `ubuntu-24_04-lts` is the offer, `server` is the SKU and `latest` is the version. Using `latest` gives you the newest version at creation time, and a fixed version number gives you exactly the same image every time. In AWS, an image is an **AMI**, an Amazon Machine Image. An AMI belongs to one region, so the same operating system has a different AMI ID in each region, and an ID copied from somewhere else will simply not exist where you are.

### Where images come from

The **marketplace** is the catalogue of images and software. It holds the images that the providers and their partners maintain, such as Windows Server, Ubuntu and Red Hat, and third-party products such as firewalls and databases. Some marketplace images add a software licence charge on top of the hourly VM price, so always look at the price shown.

You can also make a **custom image**: configure a VM the way you want it, with software installed and settings applied, and capture it as an image to create many identical machines. In Azure, an **Azure Compute Gallery** stores and shares custom image versions across regions and subscriptions. In AWS you create your own AMI from an instance. Custom images save time, but they age: an image captured last year is a snapshot of last year, so a VM made from it needs updates as soon as it boots. The same is true of marketplace images, which are refreshed regularly but not at the moment you use them. Apply updates before you put any new server to work.

### Trust the publisher

The marketplace is open to many publishers, and an image is the thing that runs with full control of your new machine. Prefer images from the operating system's own vendor or a well-known publisher, check the publisher name in the details, and avoid unfamiliar images that promise a ready-made product. An image from an unknown source can contain software you did not choose and cannot see, such as a background program that sends data out or a weak administrator account. Because you cannot easily inspect a machine image from outside, trust is the main protection. If a product is only available from a small publisher, read reviews, check how recently the image was updated, and try it first in an isolated development subscription, not next to production data.

### Licences and the bill

The image changes the price. A **Windows image** includes the Windows Server licence in the hourly VM price, which is why a Windows VM costs more than a Linux VM of the same size. Linux distributions such as Ubuntu carry no charge in this way, though some commercial distributions do. If your company already owns Windows Server licences with Software Assurance, the **Azure Hybrid Benefit** lets you use them in Azure and removes that part of the charge, which module 19 covers. When you estimate cost, you must therefore state the operating system as well as the size.

### Estimating the cost of a VM

Every number in the bill comes from a few choices you have now met: the size, the operating system in the image, the region and the pricing option (module 8). To estimate a cost before you create anything, use the provider's **pricing calculator**, the Azure pricing calculator or the AWS Pricing Calculator. Choose the region, the operating system and the size you will really use, add the disks, and read the monthly figure. Write down the figure with the date, because prices change. Remember what the calculator may not include on its own: the data disks, the public IP address and the outgoing network traffic are each billed separately.

### Generation 1 and Generation 2

Azure VMs come in two generations of virtual hardware, and an image is built for one of them. Generation 2 uses UEFI firmware and supports newer features such as Secure Boot (with trusted launch) and larger disks. Choose Generation 2 unless an old workload requires Generation 1, because new features arrive there first. The generation is part of the image SKU you pick, so it is a choice you make when you select the image, and it is awkward to change afterwards. Many Windows Server and Linux SKUs have a Generation 2 variant whose name says `g2`, so look for it in the SKU list.

### In practice

- Search the Azure catalogue by publisher and find the Windows Server images:

```bash
az vm image list --publisher MicrosoftWindowsServer --all --output table
az vm image list-skus --location westeurope --publisher MicrosoftWindowsServer --offer WindowsServer --output table
```

- The first command lists images and versions. The second lists the SKUs of one offer in a region, so you can choose which edition and generation you want. Both can be slow and long.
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

- `--image` takes the four-part address, `--size` the size from lesson 2, and `--generate-ssh-keys` creates a key pair for sign-in if you have none, so no password is needed.
- Find the newest Amazon Linux AMI in your current region without copying an ID from a web page:

```bash
aws ssm get-parameter \
  --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \
  --query Parameter.Value --output text
```

- The parameter is a public value that AWS keeps up to date, so the command prints the correct AMI ID for your region.
- After creating a VM from an image, apply updates before you put the server to work.

### Common mistakes

- Copying an AMI ID from a blog post or another region. It will not exist in your region.
- Using `latest` for a production template, so a rebuild next month produces a slightly different server.
- Picking a marketplace image from an unfamiliar publisher.
- Forgetting that a paid marketplace image adds software charges on top of the VM price.
- Quoting a cost without the operating system, region and date.

### Key ideas

- An image is the template a VM starts from, and it decides the operating system and any pre-installed software.
- An Azure image is named by publisher, offer, SKU and version, and an AWS AMI belongs to one region.
- The marketplace holds provider and third-party images, and custom images let you build your own, which age and need updates.
- Windows images include a licence charge, and Linux images usually do not.
- Estimate cost with the pricing calculator, stating size, operating system, region and date.

### Key terms

- **Image**: the template a VM is created from.
- **URN**: Azure's four-part image name: publisher, offer, SKU and version.
- **AMI**: an Amazon Machine Image, the AWS equivalent of an image.
- **Marketplace**: the catalogue of images and software from the provider and other publishers.
- **Compute Gallery**: the Azure service for storing and sharing custom images.

## Lesson 4: VM states and what you pay for

On Friday evening a developer at Northwind shuts down a test VM from inside Windows, sees the screen go dark and goes home, certain that the meter has stopped. On Monday the bill shows a full weekend of compute charges for it. This is one of the most common surprises in the cloud, and it comes from a single fact: a VM can be switched off in more than one way, and only some of them stop the charge. This lesson explains the states, which parts of the bill follow each, and how to find the costs that keep running unseen.

### Two kinds of state

An Azure VM has a **provisioning state**, which says whether the platform's work of creating or changing it succeeded or failed, and a **power state**, which says what it is doing now. The power states you meet most are **Running**, **Stopped** and **Stopped (deallocated)**. The difference between the last two is where the money is.

**Stopped** means the operating system has shut down, but Azure is still holding the compute hardware reserved for you, so that the VM can start again immediately. Because the hardware is reserved, **compute is still billed**. This is the state you get if you shut down from inside Windows or Linux. **Stopped (deallocated)** means the compute hardware has been released. **Compute billing stops.** The Stop button in the Azure portal does this, as does `az vm deallocate`, and `Stop-AzVM` in PowerShell also deallocates by default.

### What keeps billing in every state

Compute is only one part of the bill. Whatever the power state, the **disks keep billing**, because the data on them is stored for you. So do reserved public IP addresses and snapshots. Only deleting the disk stops the disk charge. A deallocated VM costs much less than a running one, but not nothing, which is why a long list of deallocated test VMs still shows up in a cost report. A 128 GiB disk on a VM nobody has used for six months costs the same every month as on the day it was busy. If you are sure the data is no longer needed, take a snapshot or delete the disk. If you are not sure, ask the owner, and record the answer.

### What changes when it starts again

Deallocating has side effects that surprise people. A deallocated VM may be placed on different physical hardware when it starts. Public addresses behave differently by type. The old Basic SKU public IP could be dynamic, and a dynamic address was released on deallocation, so the VM could come back with a new one; Microsoft retired the Basic SKU on 30 September 2025. A Standard SKU public IP, the kind you create now, is always static, so the VM keeps its address, and that address keeps billing while the VM is deallocated. And anything on the **temporary disk**, fast local storage on the host that Azure attaches to many sizes, is lost, because that disk belongs to the hardware the VM leaves. Never keep data you need on the temporary disk. Keep it on a data disk.

### AWS does it differently

AWS uses different words and slightly different rules. A **stopped** EC2 instance does not bill for compute, but its EBS volumes continue to bill, so it resembles Azure's deallocated state. An instance that is **terminated** is deleted, and its volumes are deleted along with it if they were set to delete on termination, which is the default for the root volume. Data on an **instance store** volume, the local disk attached to the host, is lost when the instance stops, much like the Azure temporary disk. Both providers charge for running compute per second, though some services have a minimum charge period, so check the pricing page for the exact rule on your size and system.

### Resize and delete

**Resizing** changes the size of an existing VM. In Azure it restarts the VM, and if the new size is not available on the hardware cluster where the VM is, the VM must be deallocated first, so warn users before you do it. **Deleting** is permanent. A frequent leak is that deleting an Azure VM from some tools does not delete its disk, network interface and public IP address, so you must check the resource group afterwards and remove the leftovers, or delete the whole group when everything inside it belongs together.

### Saving money with states

Understanding states gives you cheap, safe savings. A development or test server that nobody uses at night can be deallocated each evening and started in the morning, which stops compute charges for those hours. Azure's **auto-shutdown** setting does this on a schedule, and it is one of the simplest cost controls to apply to development machines. A server that runs only a nightly job can be started by a schedule and deallocated afterwards, so you pay for one hour a day, not twenty-four. A production server that customers use should not be deallocated just because it looked idle: stopping it takes the shop offline.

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

- The CLI command asks for the instance view and keeps only the status whose code begins with `PowerState`. Look for `VM running`, `VM stopped` or `VM deallocated`. If a VM says `VM stopped`, it is still costing compute money.
- Stop compute billing for a VM you do not need tonight, then start it again in the morning:

```powershell
Stop-AzVM  -ResourceGroupName rg-shop-dev -Name vm-shop-dev-weu-001 -Force
Start-AzVM -ResourceGroupName rg-shop-dev -Name vm-shop-dev-weu-001
```

- `-Force` skips the confirmation prompt. The disks and any static address stay billed.
- Find disks that no VM is using. They keep billing:

```bash
az disk list --query "[?managedBy==null].[name,resourceGroup,diskSizeGb]" --output table
```

- A disk whose `managedBy` value is empty is not attached to any VM. Check with its owner and then delete it or snapshot it.

### Common mistakes

- Shutting down from inside the operating system and believing the bill stopped.
- Assuming a deallocated VM costs nothing, when its disks and its static public IP address still bill.
- Deleting a VM and leaving its disk, public IP and NIC to bill every month.
- Deallocating a production VM during working hours because it "looked idle".
- Keeping data on the temporary disk.

### Key ideas

- An Azure VM has a provisioning state and a power state, and only Stopped (deallocated) stops compute billing.
- Shutting down from inside the operating system leaves the VM in the Stopped state, which still bills for compute.
- Disks, reserved addresses and snapshots bill in every state.
- Deallocation wipes the temporary disk, and it releases a dynamic public IP address, though a Standard SKU address stays.
- On AWS a stopped instance stops compute billing but keeps EBS charges, and terminate deletes the instance.
- Auto-shutdown and schedules cut the cost of development and batch servers.

### Key terms

- **Power state**: whether an Azure VM is running, stopped or stopped (deallocated).
- **Deallocated**: compute is released and no longer billed, while disks still cost money.
- **Temporary disk**: fast local storage on an Azure VM that is not kept across deallocation or moves.
- **Instance store**: AWS local storage that is lost when the instance stops.
- **Auto-shutdown**: a schedule that deallocates a VM at a set time.

## Lesson 5: Choosing the right size

Picking a size is a small decision with a large effect. Too small and users complain about slow pages and failed jobs. Too large and the money is wasted every hour of every month, quietly, because nobody complains about a server that is fast. This lesson brings the module together by turning Northwind's three workload descriptions into sizes and costs, and by showing how to check the choice against real measurements later. It is the working method for this module's project.

### Start with the workload, not the price list

The mistake most beginners make is to open the size list and look for something that seems reasonable. Start instead by writing what the workload does: how many users it serves, how much data it holds, whether the load is steady or arrives in bursts, and what happens if it is slow. Then translate that into four needs: **CPU**, **memory**, **disk speed** and **network**. A web front end spends most of its effort on CPU. A database leans on memory, so it can keep the data it needs close, and on fast disks. A nightly batch job needs a lot of CPU, but only for a short time.

With the needs written, choose the family from lesson 2: web servers to general purpose, databases and caches to memory optimised, batch and build jobs to compute optimised, and very light or mostly idle servers to burstable sizes. Choose the number of vCPUs and amount of memory last, within the family.

### Northwind's three workloads

Take the three workloads from Tom's ticket in turn. The first is a **web server** for a small shop with a few hundred visits a day. It needs about two vCPUs and four to eight GiB of memory. A general purpose size such as `Standard_D2s_v5` fits. If traffic is really light and arrives in short peaks, a burstable `Standard_B2s` costs less, with the risk that heavy days exhaust its credits.

The second is a **database** for the order system. Here memory matters more than CPU, so a memory optimised size such as `Standard_E4s_v5`, with four vCPUs and 32 GiB, is a sensible choice, together with a Premium SSD data disk so that reads and writes are fast. The third is a **nightly batch job** that runs for an hour. It wants CPU for that hour, so a compute optimised size such as `Standard_F4s_v2` fits. Better still, start it on a schedule and deallocate it afterwards, so that you pay for one hour a day, or run it on spot capacity, which module 8 introduced, if the job can be interrupted and restarted. These sizes are examples. Check the numbers against the provider's current size list before you put them in a ticket.

### Measure, then right-size

A first choice is an informed guess. **Right-sizing** is the habit of changing a VM's size to match what it really uses. To do it you need measurements. Azure Monitor records **Percentage CPU** for every VM, and AWS CloudWatch records `CPUUtilization`. Memory is not visible from outside the VM by default, so it needs a monitoring agent or the operating system's own tools.

Use the figures as starting points to investigate, not rules. A VM that averages under about 10 to 20 per cent CPU over a few weeks, with low memory use, is probably oversized. A VM that stays above about 80 per cent most of the time is probably undersized. The cloud will also make suggestions: **Azure Advisor** and **AWS Compute Optimizer** recommend smaller or larger sizes from real usage. Treat them as leads and then check the workload before acting, because a monthly job can look idle for twenty-nine days.

### Over-sizing and under-sizing

Both mistakes have costs. **Over-sizing** wastes money and hides problems, because everything runs fast and nobody investigates. **Under-sizing** causes slow pages, timeouts and failed jobs, and it costs you in complaints. The cloud makes the first mistake cheap to fix, because you can resize later, so a sound approach is to start modestly, measure, and adjust. Reserve your caution for workloads that are hard to restart or whose failure is expensive. For a database holding the only copy of the orders, size up and watch it closely. For a web server behind a load balancer, which can be replaced in minutes, a first guess that is a little small is easy to correct. Match the care you take to the cost of being wrong, and do not treat every server as equally delicate.

### Put a price on it

A size is only half of a recommendation. Combine it with the pricing options from module 8: steady, long-running VMs suit reservations or savings plans, interruptible jobs suit spot, and a short test should stay pay-as-you-go. Do not forget the licence, because a Windows VM costs more than the same size running Linux. Then estimate the monthly cost with the pricing calculator (lesson 3), using the region and operating system you will really use. Write down the figure and the date.

### Recording the decision

A sizing ticket is answered with a record, not a sentence. Make one row per workload with the workload, the CPU and memory it needs, the size you chose, the monthly cost from the calculator with its date, and the reason in a single sentence. The reason is what makes the record useful in six months, when someone asks why the database has 32 GiB or whether the web server could be smaller. It also makes your work reviewable: Tom, or a colleague, can disagree with a stated reason and say what has changed, which is better than disagreeing with a bare number. Add a line saying when to review the choice, for example after the first month of real measurements.

### In practice

- Resize a VM once measurements show it is the wrong size:

```bash
az vm list-vm-resize-options --resource-group rg-shop-dev --name vm-shop-dev-weu-001 --output table
az vm resize --resource-group rg-shop-dev --name vm-shop-dev-weu-001 --size Standard_D2s_v5
```

- The first command lists the sizes this VM can move to without being deallocated. The second applies the change. Warn users first, because the VM restarts during a resize.
- Read the CPU history of a VM before deciding. In the Azure portal open the VM, choose Metrics and chart Percentage CPU over the last thirty days. Look at the average and at the peaks, and note when the peaks happen.
- A good sizing record, for the Northwind web server, reads: web server, two vCPUs and 8 GiB, `Standard_D2s_v5` on Linux in West Europe, monthly cost from the calculator on a stated date, reason: balanced CPU and memory for a site with light, steady traffic.

### Common mistakes

- Choosing the biggest size "to be safe" and never reviewing it.
- Choosing the cheapest size and finding out at launch.
- Sizing from a guess instead of from measurements of a similar system.
- Leaving a one-off large test VM running after the test.
- Comparing prices for different regions or operating systems.
- Quoting a monthly cost without saying which region, operating system and date it came from.

### Key ideas

- Start from what the workload does and turn it into CPU, memory, disk and network needs.
- Match the need to a family, then choose the count and memory within it.
- Right-sizing changes a VM's size to match measured use, with Azure Monitor or CloudWatch for evidence.
- Over-sizing wastes money quietly, and under-sizing hurts users, and resizing later is cheap.
- Combine size, operating system and pricing option, and cost it with the calculator.
- Record the workload, need, size, cost with date and reason.

### Key terms

- **Right-sizing**: changing a VM's size to match what it really uses.
- **Over-sizing**: choosing more capacity than the workload needs.
- **Under-sizing**: choosing too little capacity, so the workload runs slowly.
- **Pricing calculator**: the provider's tool for estimating the monthly cost of a design.
- **Azure Advisor**: Azure's tool that recommends changes, including resizing, from real usage.

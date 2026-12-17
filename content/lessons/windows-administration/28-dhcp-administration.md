# Module 28: DHCP Administration

## Lesson 1: Scopes

Every device on a network needs an IP address, a subnet mask, a gateway and DNS servers. Typing those into hundreds of devices by hand does not work. **DHCP** (Dynamic Host Configuration Protocol) hands them out automatically. On Windows Server, the **DHCP Server** role does this job, and its basic building block is the **scope**.

### Key ideas
- A **scope** is a range of addresses for one subnet, plus the settings that go with them. You create one scope for each subnet the server serves.
- A scope has a start address, an end address, a subnet mask and a name. For a /24 subnet such as `10.20.33.0`, the mask is `255.255.255.0`. The **scope ID** is the subnet's network address, here `10.20.33.0`.
- A new scope does nothing until it is **activated**.
- In an Active Directory domain, a DHCP server must be **authorized** in AD before it hands out addresses. This stops someone plugging in a rogue DHCP server and breaking the network. The server's own role installation does not do this for you.
- DHCP uses broadcasts, and routers do not pass broadcasts. A server on one subnet can still serve another subnet if the router has a **DHCP relay** (called an IP helper on Cisco devices) that forwards requests to the server.
- Keep addresses for servers, printers and network gear outside the dynamic range, or tie them to a reservation (lesson 3). Do not guess which addresses are free.

### In practice
- Install the role, then authorize the server in Active Directory (run as a domain admin):

```powershell
Install-WindowsFeature DHCP -IncludeManagementTools
Add-DhcpServerInDC -DnsName "HQ-DHCP01.harborline.local" -IPAddress 10.20.30.12
Get-DhcpServerInDC
```

- The role adds two local groups, **DHCP Administrators** and **DHCP Users**. The server manager notification offers to create the matching security groups in the domain. You can do the same from PowerShell with `Add-DhcpServerSecurityGroup`, then restart the DHCP Server service.
- Create and check a scope for a new floor:

```powershell
Add-DhcpServerv4Scope -Name "Floor3" -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0 -State Active
Get-DhcpServerv4Scope
Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.33.0
```

- Do the same in the **DHCP** console (Tools in Server Manager): right-click **IPv4**, choose **New Scope**, and follow the wizard.

### Common mistakes
- Creating a scope on an unauthorized server in a domain, then wondering why no client gets an address.
- Making the scope range cover the gateway or a server's static address.
- Forgetting the relay on the router for a subnet that has no DHCP server on it.
- Running two DHCP servers with overlapping scopes and no plan.

### Key terms
- **DHCP**: the service that assigns IP configuration automatically.
- **Scope**: a range of addresses for one subnet, with its settings.
- **Authorization**: registering a DHCP server in Active Directory so it is allowed to answer.
- **DHCP relay**: a router feature that forwards DHCP broadcasts to a server on another subnet.

## Lesson 2: Leases

DHCP does not give an address away for good. It **leases** it: the client may use the address for a set time, then must renew it. Leases let a network reuse addresses when devices leave, and they let you change settings without visiting every machine.

### Key ideas
- A new client gets an address in four steps, often called **DORA**: the client broadcasts a **Discover**, a server answers with an **Offer**, the client sends a **Request** for that offer, and the server sends an **Acknowledgement**.
- The default lease for a wired scope on Windows Server is **8 days**. A shorter lease frees addresses sooner, and a longer lease means less traffic and a longer time to ride out a server outage.
- A client first tries to renew at **50%** of the lease (it asks the same server directly). If that fails, it tries any server at **87.5%** (a broadcast). If the lease expires, the client must stop using the address.
- A client that cannot reach any DHCP server gives itself an **APIPA** address in `169.254.0.0/16`. Seeing a `169.254.x.x` address is the classic sign that DHCP is not working for that device.
- Choose the lease to match the network. Offices with fixed desks suit long leases. Guest Wi-Fi, where devices come and go all day, suits a few hours. A scope that is nearly full is a reason for a shorter lease or a larger range.
- The server keeps a record of active leases: the client's IP, MAC address, name and lease expiry.

### In practice
- Set the lease duration for a scope, here 8 days:

```powershell
Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -LeaseDuration 8.00:00:00
```

- See who holds which addresses:

```powershell
Get-DhcpServerv4Lease -ScopeId 10.20.33.0
Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.33.0
```

- On a client, show the current lease, and force a release and renewal:

```cmd
ipconfig /all
ipconfig /release
ipconfig /renew
```

- `ipconfig /all` shows whether DHCP is enabled, the DHCP server's address, and when the lease was obtained and when it expires.

### Common mistakes
- Setting a very long lease on a busy guest network and running out of addresses.
- Setting a very short lease on a large office network, which adds constant renewal traffic.
- Ignoring a `169.254.x.x` address on a client instead of checking the cable, the VLAN, the relay and the server.
- Releasing the lease on a remote machine over the network that depends on it, and losing the connection.

### Key terms
- **Lease**: the time a client may use an address before it must renew.
- **DORA**: Discover, Offer, Request, Acknowledgement.
- **Renewal**: the client asking to extend its lease, at 50% of the lease time.
- **APIPA**: the `169.254.0.0/16` address a client picks when it finds no DHCP server.

## Lesson 3: Reservations and exclusions

Some devices need the same address every time, but you still want to manage that address in one place. Two tools handle this. An **exclusion** removes addresses from the pool. A **reservation** ties one address to one device.

### Key ideas
- An **exclusion range** is a block of addresses inside a scope that the server will never lease. Use it for devices with a static address configured on the device itself, such as network gear, so DHCP cannot hand the same address to someone else.
- A **reservation** links an address to a device's **MAC address**. Whenever that device asks for an address, it gets that one. The device is still using DHCP, so it also picks up new gateway or DNS settings automatically.
- Printers, IP phones' management interfaces, and small servers are good reservation candidates. Reservations are easier to manage than static addresses typed on each device, because the list is in one place.
- Put reserved addresses inside the scope's range, and keep them out of any exclusion range so the plan is simple to read.
- A reservation needs the exact MAC address. A wrong digit means the device simply gets an ordinary lease.
- Document each reservation: which device, which port or location, and who asked for it.

### In practice
- Exclude a block at the start of the range for static devices:

```powershell
Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.100 -EndRange 10.20.33.110
```

- Reserve addresses for three printers (MAC addresses are examples):

```powershell
Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.120 -ClientId "00-15-5D-01-02-03" -Name "PRN-3F-01" -Description "Floor 3 printer, east"
Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.121 -ClientId "00-15-5D-01-02-04" -Name "PRN-3F-02"
Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.122 -ClientId "00-15-5D-01-02-05" -Name "PRN-3F-03"
Get-DhcpServerv4Reservation -ScopeId 10.20.33.0
```

- Find a printer's MAC address on its label, its network settings page, or in the lease table with `Get-DhcpServerv4Lease` after it connects once.
- Power-cycle the printer, then check that it holds the reserved address.

### Common mistakes
- Reserving an address that a device already uses as a static address.
- Mistyping the MAC address.
- Putting printers in the dynamic pool and relying on luck, so the printer's address changes and the print queue stops working.
- Excluding so many addresses that the pool runs out for ordinary devices.

### Key terms
- **Exclusion range**: addresses inside a scope that the server never leases.
- **Reservation**: a fixed address assigned to one MAC address.
- **MAC address**: the hardware address that identifies a network card.
- **Static address**: an address typed on the device itself rather than leased.

## Lesson 4: DHCP options

An address alone is not enough for a device to work. It also needs to know its gateway and where to find DNS. DHCP carries this through **options**, extra values sent along with the lease.

### Key ideas
- Each option has a number. The common ones are **003 Router** (the default gateway), **006 DNS Servers**, **015 DNS Domain Name**, and **051 Lease Time**. There are also options for time servers, boot files and more.
- Options can be set at several levels: **server**, **scope**, **policy** and **reservation**. The most specific level wins, so a reservation overrides the scope, and the scope overrides the server.
- Put options that are the same for every subnet (such as DNS servers and the domain name) at the server level. Put options that differ per subnet (the router) at the scope level.
- Give clients **two DNS servers**, so name resolution survives one server going down. In a domain, clients should use the domain's own DNS servers, not a public one.
- A client usually keeps the options it was given until the lease renews, so changing an option takes effect at each client's next renewal. Run `ipconfig /renew` to apply it sooner.
- Options such as 066 and 067 point devices to a boot server for network installs. They are used by Windows deployment, in a later module.

### In practice
- Set the options for the new floor:

```powershell
Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 -Router 10.20.33.1 -DnsServer 10.20.30.10,10.20.30.11 -DnsDomain "harborline.local"
Get-DhcpServerv4OptionValue -ScopeId 10.20.33.0
```

- Set a server-wide option that applies to every scope without its own value:

```powershell
Set-DhcpServerv4OptionValue -DnsServer 10.20.30.10,10.20.30.11 -DnsDomain "harborline.local"
```

- Check on a client with `ipconfig /all`: the default gateway, DNS servers and DNS suffix should match.
- If a client has an address but cannot browse, or cannot reach names, look at the router and DNS options first.

### Common mistakes
- Forgetting the router option, so clients get an address but cannot leave their subnet.
- Pointing DNS at the wrong servers, or at a single server.
- Changing an option and testing before clients have renewed.
- Setting an option at the server level and forgetting a scope-level value overrides it.

### Key terms
- **DHCP option**: an extra value, such as gateway or DNS, sent with a lease.
- **Option 003**: the default gateway (Router).
- **Option 006**: the DNS servers.
- **Scope options**: options that apply to one scope and override server options.

## Lesson 5: DHCP failover

If the only DHCP server goes down, devices keep working until their leases run out, and then new devices and renewals fail. Because DHCP is so basic, it needs a plan for a failed server. Windows Server includes **DHCP failover**, which lets two servers share a scope.

### Key ideas
- **Failover** links two DHCP servers, which share lease information for the scopes you choose. Windows Server supports **two** servers in a relationship.
- **Load balance** mode (the default) has both servers answer clients, usually splitting the load 50/50. If one fails, the other serves everyone.
- **Hot standby** mode has one **active** server and one **standby** server. The standby only takes over when the active server is unavailable, and it holds a small percentage of addresses in reserve (5% by default) for new clients while it is the only one working.
- Choose load balance for two servers in the same site. Choose hot standby when one server sits in another site, or is only meant as a backup.
- The two servers must be able to reach each other. A **shared secret** (a password) can protect their messages. The relationship has a **maximum client lead time (MCLT)**, with a default of one hour, which limits how far apart the two servers' lease records can drift.
- Failover replaces the older **split-scope** method, which divided a range 80/20 between two servers that did not share lease records.
- Failover copies scopes, leases, reservations and options between the partners. Configuration changes made on one server are not copied unless you replicate them.

### In practice
- Configure load-balance failover for the new floor's scope with a partner server:

```powershell
Add-DhcpServerv4Failover -ComputerName "HQ-DHCP01" -PartnerServer "HQ-DC01" -Name "HQ-DHCP01-HQ-DC01" -ScopeId 10.20.33.0 -LoadBalancePercent 50 -SharedSecret "UseALongRandomSecret"
Get-DhcpServerv4Failover
```

- For hot standby instead, use `-ServerRole Active` (or `Standby`) and `-ReservePercent 5` in place of `-LoadBalancePercent`.
- After changing options or reservations on one server, copy them to the partner:

```powershell
Invoke-DhcpServerv4FailoverReplication -ComputerName "HQ-DHCP01" -ScopeId 10.20.33.0
```

- Both servers must have the DHCP role installed and be authorized in Active Directory. In the DHCP console, right-click the scope and choose **Configure Failover** to use the wizard.
- Test it: stop the DHCP Server service on one server, release and renew a client's lease, and confirm the other server answers.

### Common mistakes
- Setting up failover but never testing it.
- Leaving the shared secret blank or weak.
- Making changes on one server and assuming the partner has them.
- Trying to put one scope under more than one failover relationship.

### Key terms
- **DHCP failover**: two servers sharing a scope and its leases.
- **Load balance**: both servers answer clients.
- **Hot standby**: one server answers, the other waits.
- **MCLT**: maximum client lead time, which limits lease drift between partners.

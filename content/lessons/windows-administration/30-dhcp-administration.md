# Module 30: DHCP Administration

## Lesson 1: Scopes

Every device on a network needs an IP address, a subnet mask and usually a gateway and DNS servers. Typing those into hundreds of machines is slow and error-prone, so the **Dynamic Host Configuration Protocol (DHCP)** hands them out automatically. On Windows Server, the **DHCP Server role** does this job. The first thing you create on it is a **scope**.

### Key ideas
- A **scope** is a range of IP addresses for one subnet that the server may lend to clients. It has a name, a start and end address, a subnet mask and a lease duration. One scope serves one subnet.
- A client without an address talks in four steps, often called **DORA**: **Discover** (a broadcast asking for a server), **Offer** (a server proposes an address), **Request** (the client asks for that address) and **Acknowledge** (the server confirms). Because the first message is a broadcast, a server only hears clients on its own subnet unless a **relay agent** (an IP helper on the router) forwards the request.
- In an Active Directory domain, a DHCP server must be **authorized** before it will hand out addresses. This stops someone plugging in a rogue DHCP server. A server that is not a domain member does not need authorization in the same way, but it should not be added to a production network without a plan.
- A scope is created **inactive** or **active**. A scope hands out nothing until it is active.
- The range you give a scope is the **pool**. Keep the addresses of routers, servers and other static devices outside the pool, or protect them with exclusions (Lesson 3).

### In practice
- Install the role and its management tools, then authorize the server in Active Directory (run from an account with the rights to do so):

```powershell
Install-WindowsFeature DHCP -IncludeManagementTools
Add-DhcpServerInDC -DnsName "HQ-DC01.harborline.local" -IPAddress 10.20.30.10
Get-DhcpServerInDC
```

- On a server that was set up through Server Manager, finish the **post-install configuration**, which creates the local `DHCP Administrators` and `DHCP Users` groups. From PowerShell:

```powershell
Add-DhcpServerSecurityGroup
Restart-Service DHCPServer
```

- Create the scope for the new floor and check it:

```powershell
Add-DhcpServerv4Scope -Name "Floor3" `
    -StartRange 10.20.33.100 -EndRange 10.20.33.250 `
    -SubnetMask 255.255.255.0 -State Active
Get-DhcpServerv4Scope
```

- The same job is in the **DHCP** console (`dhcpmgmt.msc`): right-click **IPv4**, choose **New Scope**, and follow the wizard.

### Common mistakes
- Creating a scope and forgetting to activate it, then wondering why clients self-assign addresses.
- Putting the router's address or a server's static address inside the pool with no exclusion, so the server hands it to a second device.
- Forgetting the relay agent when the clients are on a different subnet from the DHCP server.
- Making the pool exactly as big as the number of devices. Leave spare addresses for growth and guests.

### Key terms
- **DHCP**: the protocol that gives clients an address and settings automatically.
- **Scope**: a range of addresses for one subnet, plus its settings.
- **DORA**: Discover, Offer, Request, Acknowledge.
- **Authorization**: the step that lets a DHCP server in a domain hand out addresses.
- **Relay agent**: a router feature that forwards client broadcasts to a DHCP server on another subnet.

## Lesson 2: Leases

DHCP does not give an address away forever. It **leases** it: the client may use the address for a set time, and must renew to keep it. Leases let the server take addresses back from devices that have left, so the pool does not run dry.

### Key ideas
- A **lease** is a time-limited loan of an address. The default lease on a Windows DHCP scope is **8 days**.
- A client tries to **renew** at **50%** of the lease time by asking the server that gave it the lease. If that fails, it tries to **rebind** with any DHCP server at **87.5%**. If the lease expires, the client must stop using the address and start again with Discover.
- **Short leases** suit places where devices come and go, such as guest Wi-Fi: addresses return to the pool quickly. **Long leases** suit stable wired networks, where devices stay put and you want fewer renewals.
- If a client cannot get an address at all, Windows gives itself an **APIPA** address in `169.254.0.0/16`. Seeing a `169.254.x.x` address on a PC usually means it could not reach a DHCP server.
- The server records leases in its database. An **expired** lease stays in the list for a time before the address is reused, which helps the server remember who last had it.

### In practice
- Set a lease length when you create the scope, or change it later:

```powershell
Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -LeaseDuration 8.00:00:00
```

- The format is `days.hours:minutes:seconds`, so `0.04:00:00` is four hours.
- See who has what, and how many addresses are free:

```powershell
Get-DhcpServerv4Lease -ScopeId 10.20.33.0
Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.33.0
```

- On a client, ask for a fresh lease, and look at the result:

```cmd
ipconfig /release
ipconfig /renew
ipconfig /all
```

- `ipconfig /all` shows the DHCP server address, when the lease was obtained and when it expires.

### Common mistakes
- Using a long lease on a busy guest network, so addresses run out even though few devices are connected.
- Using a very short lease everywhere, which makes constant renewal traffic and leaves clients stranded if the server is down for an hour.
- Reading a `169.254.x.x` address as a DHCP server that is "giving bad addresses". It means the client did not get an answer at all.
- Deleting a lease and expecting the client to drop the address at once. The client keeps using it until it next renews or is restarted.

### Key terms
- **Lease**: a time-limited loan of an IP address to a client.
- **Renew and rebind**: the client's attempts, at 50% and 87.5% of the lease, to keep its address.
- **APIPA**: the `169.254.0.0/16` address a Windows client gives itself when DHCP fails.
- **Lease duration**: how long a lease lasts before the client must renew.

## Lesson 3: Reservations and exclusions

Some devices need the same address every time, and some addresses must never be handed out. **Exclusions** and **reservations** cover those two cases without turning off DHCP for the device.

### Key ideas
- An **exclusion range** is a block of addresses inside the scope that the server will not lend. Use it for devices with static addresses that fall inside the pool's range.
- A **reservation** ties one IP address to one client, identified by its **MAC address**. The client still uses DHCP and receives its options, but always gets the same address.
- A reservation is easier to manage than a static address typed on the device. If you change the DNS servers or the gateway, the device picks it up from DHCP, and the address plan stays in one place.
- Reservations suit printers, network scanners and anything other devices find by address. Servers and network equipment are often given static addresses instead, and kept outside the pool.
- A reservation's address must belong to the scope's subnet. A reservation in a **failover** relationship replicates to the partner (Lesson 5).

### In practice
- Exclude the addresses you want to keep for yourself:

```powershell
Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 `
    -StartRange 10.20.33.100 -EndRange 10.20.33.110
```

- Reserve an address for a printer. The client ID is the printer's MAC address:

```powershell
Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 `
    -IPAddress 10.20.33.120 -ClientId "00-11-22-33-44-55" `
    -Name "PRN-F3-01" -Description "Floor 3 printer"
Get-DhcpServerv4Reservation -ScopeId 10.20.33.0
```

- Find a device's MAC address from a lease you already have:

```powershell
Get-DhcpServerv4Lease -ScopeId 10.20.33.0 | Select-Object IPAddress, ClientId, HostName
```

- If the printer already holds a normal lease, it keeps that address until it renews. Power-cycle it or renew its lease to get the reserved one.

### Common mistakes
- Typing the MAC address wrongly. The reservation then never matches and the printer gets a normal address.
- Reserving an address that another device already uses through a static setting.
- Forgetting exclusions for static devices inside the pool range, which creates duplicate-address conflicts.
- Using the device's IP address as its identity. A reservation is matched on the MAC address.

### Key terms
- **Exclusion range**: addresses inside a scope that the server will not lend.
- **Reservation**: a permanent match of one IP address to one MAC address.
- **Client ID**: the value the reservation matches on, normally the MAC address.
- **Address conflict**: two devices using the same address.

## Lesson 4: DHCP options

An address alone is not enough for a client to work. It also needs to know where the router is, which DNS servers to ask and which domain it belongs to. DHCP carries these as **options**, sent along with the lease.

### Key ideas
- An option has a number and a value. The common ones are **003 Router** (default gateway), **006 DNS Servers** and **015 DNS Domain Name**. Others include **044/046** for WINS, and **066/067** for network boot.
- Options can be set at several levels: **server** (all scopes), **scope** (one subnet), **policy** (clients that match a rule) and **reservation** (one client). If the same option is set in more than one place, the **more specific level wins**: reservation over policy over scope over server.
- Because every subnet has a different router, **003 Router** is almost always set per scope. DNS servers and the domain name are often the same everywhere, so they suit the server level.
- Options only affect clients when they get or renew a lease. Changing an option does not push it to a client mid-lease: clients pick the new value at their next renewal.
- A **DHCP policy** matches clients by things such as vendor class, user class or MAC address range, and gives those clients different options or a different range.

### In practice
- Set the options for the new floor on the scope:

```powershell
Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 `
    -Router 10.20.33.1 `
    -DnsServer 10.20.30.10,10.20.30.11 `
    -DnsDomain harborline.local
Get-DhcpServerv4OptionValue -ScopeId 10.20.33.0
```

- Set an option for every scope on the server by leaving out `-ScopeId`:

```powershell
Set-DhcpServerv4OptionValue -DnsServer 10.20.30.10,10.20.30.11
```

- Check on a client that it received them:

```cmd
ipconfig /all
```

- Look for **Default Gateway**, **DNS Servers** and **Connection-specific DNS Suffix**. A client that can reach local devices but not the internet is often missing its router option.

### Common mistakes
- Setting the right options on the server level and then finding a scope-level value hiding them.
- Pointing clients at DNS servers that do not hold the domain's records, so domain sign-in fails even though the network is up.
- Forgetting that an option change reaches clients only at renewal. Test with `ipconfig /renew`.
- Giving every scope the same router address. A router is on the same subnet as its clients.

### Key terms
- **DHCP option**: a numbered setting sent to the client with its lease.
- **Option 003, 006, 015**: router, DNS servers and DNS domain name.
- **Option level**: server, scope, policy or reservation, where the most specific wins.
- **DHCP policy**: a rule that gives matching clients different settings.

## Lesson 5: DHCP failover

If the only DHCP server stops, clients keep their addresses until their leases run out, then fall back to `169.254.x.x` addresses and lose the network. Production networks therefore run two DHCP servers. **DHCP failover**, built into Windows Server 2012 and later, lets two servers share one scope.

### Key ideas
- In a **failover relationship** two servers hold the same scope, lease data and settings. They keep each other up to date over the network.
- **Load balance** mode: both servers answer clients, by default 50% each, and either one takes over fully if the other fails. Use it when both servers are in the same place.
- **Hot standby** mode: one **active** server answers every client, and a **standby** server takes over only if the active one fails. A small share of the pool, **5% by default**, is reserved for the standby so it can offer new leases right away. Use it for a branch office with a backup at head office.
- Failover is for **IPv4** scopes. An older option, **split scope**, divides one subnet's range between two independent servers, but nothing keeps them in sync.
- The two servers authenticate each other with a **shared secret**, and the relationship uses a **maximum client lead time** (MCLT, 1 hour by default) that controls how far ahead one server may extend a lease without telling the partner.
- Scope changes made on one server must be copied across with a **replication** step, or they will not exist on the partner.

### In practice
- Create a load-balance failover for the scope with a partner server:

```powershell
Add-DhcpServerv4Failover -ComputerName "HQ-DC01" `
    -PartnerServer "HQ-DC02" -Name "Floor3-Failover" `
    -ScopeId 10.20.33.0 -LoadBalancePercent 50 `
    -SharedSecret "UseALongRandomSecret"
```

- For hot standby, give a server role and a reserve share instead:

```powershell
Add-DhcpServerv4Failover -ComputerName "HQ-DC01" `
    -PartnerServer "HQ-DC02" -Name "Floor3-Standby" `
    -ScopeId 10.20.33.0 -ServerRole Active -ReservePercent 5 `
    -SharedSecret "UseALongRandomSecret"
```

- Look at the relationship, and push settings you changed to the partner:

```powershell
Get-DhcpServerv4Failover
Invoke-DhcpServerv4FailoverReplication -ComputerName "HQ-DC01" -ScopeId 10.20.33.0
```

- The partner server must be installed and authorized as a DHCP server before you create the relationship. The two servers talk on TCP port 647, so a firewall between them must allow it.

### Common mistakes
- Setting up failover and then editing options on only one server, and never replicating.
- Choosing hot standby for two servers in the same room, which leaves one idle for no reason.
- Leaving the two servers' clocks out of step. Failover depends on both servers agreeing on the time.
- Treating failover as a backup. It does not protect the server's configuration from a bad change: replication copies the mistake too.

### Key terms
- **DHCP failover**: two servers sharing one scope so clients keep getting addresses if one fails.
- **Load balance**: both servers answer clients, by default half each.
- **Hot standby**: one active server and one standby that takes over on failure.
- **MCLT**: the maximum time one server may extend a lease beyond what its partner knows about.
- **Split scope**: an older method that divides a range between two unsynchronised servers.

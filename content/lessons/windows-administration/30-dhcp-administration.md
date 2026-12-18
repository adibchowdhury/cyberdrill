# Module 30: DHCP Administration

## Lesson 1: Scopes

Every device on a network needs an IP address, and typing one into hundreds of machines is slow and error-prone. **DHCP** (Dynamic Host Configuration Protocol) hands addresses out automatically. On Windows Server the DHCP Server role does this, and the unit you manage is the **scope**: a range of addresses for one subnet.

### Key ideas
- A **scope** defines a start address, an end address, a subnet mask and a lease duration for one subnet. One scope serves one subnet.
- The server only gives out addresses from the pool you define. Anything in the subnet outside the pool, such as the router and servers with fixed addresses, is left alone.
- Clients find a server with a broadcast, so a DHCP server only hears clients on its own subnet. For other subnets, a router or switch must act as a **DHCP relay agent** and forward the requests to the server.
- In an Active Directory domain, a DHCP server must be **authorized** in AD before it will lease addresses. This stops someone plugging in an unauthorized server and handing out wrong settings. Authorization needs an account with the right permission, such as Enterprise Admins.
- A new scope is **inactive** until you activate it. A scope that was created but never activated is a common reason clients get no address.
- Install the role from Server Manager (**Add Roles and Features > DHCP Server**), or with PowerShell.

### In practice
- Install the role, authorize the server in Active Directory:
  ```powershell
  Install-WindowsFeature DHCP -IncludeManagementTools
  Add-DhcpServerInDC -DnsName HQ-DC01.harborline.local -IPAddress 10.20.30.10
  Get-DhcpServerInDC
  ```
- Create and activate a scope for the third floor:
  ```powershell
  Add-DhcpServerv4Scope -Name "Floor3" -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0 -State Active
  Get-DhcpServerv4Scope
  ```
- See how full a scope is:
  ```powershell
  Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.33.0
  ```
- Open the console with `dhcpmgmt.msc` to see scopes, leases and options in one tree.

### Common mistakes
- Making the pool too small. If every address is leased, new devices get nothing. Plan for growth and for phones, tablets and guests.
- Overlapping scopes on two servers without a failover plan, which can hand out the same address twice.
- Forgetting to authorize the server, or forgetting the relay on other subnets.
- Putting servers with fixed addresses inside the pool without excluding them.

### Key terms
- **DHCP**: the protocol and service that gives out IP settings automatically.
- **Scope**: the range of addresses and settings for one subnet.
- **Authorization**: registering a DHCP server in Active Directory so it may serve clients.
- **Relay agent**: a device that forwards DHCP broadcasts to a server on another subnet.

## Lesson 2: Leases

DHCP does not give an address away for ever. It **leases** it for a set time, then the client must renew or give it up. Understanding the lease cycle explains most DHCP behaviour you will see on a help desk.

### Key ideas
- A new client goes through four steps, often called **DORA**: **Discover** (a broadcast asking for a server), **Offer** (a server proposes an address), **Request** (the client accepts one offer), **Acknowledge** (the server confirms the lease).
- The lease has a duration. The default for a Windows DHCP scope is 8 days, which suits an office of fixed desktops. Use shorter leases, such as hours, for guest Wi-Fi where devices come and go.
- At **50 percent** of the lease the client tries to renew with the server that gave it the address. At about **87.5 percent** it tries any server. If the lease ends with no renewal, the client must stop using the address.
- A client with no lease and no server reachable gives itself an address in `169.254.0.0/16` (APIPA). Seeing one means DHCP did not answer.
- A lease is stored on the server as an active lease record, with the client's MAC address, hostname and expiry time.
- You can delete a lease on the server. The client keeps using its address until it next renews, so delete it and also release and renew on the client.

### In practice
- On a client, see the lease and refresh it:
  ```powershell
  ipconfig /all
  ipconfig /release
  ipconfig /renew
  ```
  The `/all` output shows the DHCP server, **Lease Obtained** and **Lease Expires**.
- On the server, list active leases and find one by name:
  ```powershell
  Get-DhcpServerv4Lease -ScopeId 10.20.33.0
  Get-DhcpServerv4Lease -ScopeId 10.20.33.0 | Where-Object HostName -like "*PC04*"
  ```
- Remove a lease that should not exist:
  ```powershell
  Remove-DhcpServerv4Lease -ScopeId 10.20.33.0 -IPAddress 10.20.33.120
  ```
- Change a scope's lease time:
  ```powershell
  Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -LeaseDuration (New-TimeSpan -Hours 8)
  ```

### Common mistakes
- Setting very long leases on a network with many short-lived devices, so the pool fills with addresses nobody uses.
- Setting very short leases for no reason, which adds traffic and makes outages hit sooner.
- Fixing a "no address" problem by giving the client a static address, when the real fault is the scope, relay or cable.
- Forgetting that deleting a lease on the server does not change the client.

### Key terms
- **Lease**: the time-limited right to use an address.
- **DORA**: Discover, Offer, Request, Acknowledge, the four DHCP messages.
- **Renewal**: the client asking to keep its address before the lease ends.
- **APIPA**: the automatic `169.254.x.x` address used when DHCP fails.

## Lesson 3: Reservations and exclusions

Some addresses must be predictable, such as printers and network devices. DHCP has two tools for this. A **reservation** ties one address to one device. An **exclusion** removes a block of addresses from the pool so DHCP never gives them out.

### Key ideas
- A **reservation** links an IP address to a device's **MAC address**. The device still uses DHCP, but it gets the same address every time. It also keeps the device's settings, such as DNS and gateway, managed in one place.
- An **exclusion** is a range inside the scope that the server will not lease. Use it for devices that have a fixed address typed in by hand, such as servers, switches or a static printer.
- The difference: a reservation is for a device that uses DHCP, an exclusion is for addresses DHCP must stay away from.
- Prefer reservations over typing static addresses on printers. If the network changes, you edit the reservation and not the device.
- A reservation address should be inside the scope's range, and not inside an exclusion.
- Record every reservation with a name and description, such as the device's room or asset tag, so the next administrator understands it.

### In practice
- Exclude the first addresses in the third-floor scope, so they stay free for fixed devices:
  ```powershell
  Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.100 -EndRange 10.20.33.110
  Get-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0
  ```
- Reserve addresses for printers. Find the printer's MAC address on its label or its configuration page:
  ```powershell
  Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.120 -ClientId "00-1A-2B-3C-4D-5E" -Name "F3-PRN01" -Description "Floor 3 printer"
  Get-DhcpServerv4Reservation -ScopeId 10.20.33.0
  ```
- After adding a reservation, restart the printer or renew its lease so it takes the reserved address.

### Common mistakes
- Typing a MAC address wrongly, so the reservation never matches the device.
- Reserving an address that another device already has leased, causing a conflict until that lease expires.
- Using a static address inside the pool without an exclusion, so DHCP may hand the same address to someone else.
- Reserving by a Wi-Fi MAC address when the device uses a different one on the cable. A device can have several MAC addresses.

### Key terms
- **Reservation**: a fixed address for one MAC address, given through DHCP.
- **Exclusion**: a range DHCP does not lease.
- **MAC address**: the hardware address of a network adapter.
- **Address conflict**: two devices using the same address.

## Lesson 4: DHCP options

A lease gives a client more than an address. **Options** carry the rest of the settings: the default gateway, the DNS servers, the DNS suffix and others. Setting options correctly is what makes a new device work with no hand configuration.

### Key ideas
- Options are identified by numbers. The ones you set most often: **003 Router** (default gateway), **006 DNS Servers**, **015 DNS Domain Name** (the connection-specific suffix).
- Options can be set at several levels: the **server**, the **scope**, a **reservation**, or a **policy**. A more specific level overrides a more general one. Set shared values, such as DNS servers, at server level, and per-subnet values, such as the router, at scope level.
- The router (gateway) is always set per scope, because each subnet has its own gateway.
- Windows clients that are domain-joined need the DNS servers to be the domain's DNS servers, so they can find domain controllers. Public DNS addresses on a domain-joined client are a classic fault.
- Changing an option does not change devices that already have a lease. They pick up the new value when they renew, or after `ipconfig /renew`.
- DHCP can register clients' names in DNS for you, using a DHCP service account for DNS credentials. Check the **DNS** tab in the scope properties if names are not updating.
- Option 066 and 067 are used for network boot and PXE. They matter for deployment, covered later in the path.

### In practice
- Set the options for the third-floor scope:
  ```powershell
  Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 -Router 10.20.33.1 -DnsServer 10.20.30.10,10.20.30.11 -DnsDomain harborline.local
  Get-DhcpServerv4OptionValue -ScopeId 10.20.33.0
  ```
- Set a value for the whole server, which applies to every scope that does not override it:
  ```powershell
  Set-DhcpServerv4OptionValue -DnsServer 10.20.30.10,10.20.30.11 -DnsDomain harborline.local
  ```
- Check on a client that the options arrived:
  ```powershell
  ipconfig /renew
  Get-NetIPConfiguration
  ```
  Look for the correct gateway, DNS servers and DNS suffix.

### Common mistakes
- Forgetting the router option, so clients can talk locally but not leave the subnet.
- Setting the wrong DNS servers on one scope, so only that floor cannot sign in to the domain.
- Expecting existing clients to change at once after an option edit.
- Using a different router address than the one on the actual router interface.

### Key terms
- **DHCP option**: an extra setting, such as the gateway or DNS server, sent with a lease.
- **Option 003**: the default gateway (router).
- **Option 006**: the DNS server addresses.
- **Option 015**: the DNS domain name given to the client.

## Lesson 5: DHCP failover

If the only DHCP server is down, no new device gets an address and existing clients lose theirs when their leases end. **DHCP failover** lets two Windows Server DHCP servers share a scope, so the service keeps running when one of them fails.

{{visual:dhcp-failover-partner}}

### Key ideas
- Failover (Windows Server 2012 and later) links two servers as **partners**. They replicate scope settings and lease information, so either can answer.
- **Load-balance mode** (active-active): both servers answer clients, normally splitting the work 50/50. If one goes down, the other takes over all of it.
- **Hot standby mode** (active-passive): one server is active and the other only takes over if the active server is unreachable. This suits a remote site with a standby server at head office.
- The **maximum client lead time** (MCLT) sets how long the surviving server waits before taking over the whole address range.
- A **shared secret** can be set so that the two servers authenticate each other.
- Failover protects the service from a server outage. It does not protect against a bad scope or option, which replicates to both servers, so changes still need care.
- The older "split scope" method (80/20 of the range on two servers) works without failover but needs manual care. Failover is the preferred approach.
- Back up DHCP regularly. `Backup-DhcpServer` saves the configuration.

### In practice
- Configure load-balance failover between the two servers for the third-floor scope:
  ```powershell
  Add-DhcpServerv4Failover -ComputerName HQ-DC01 -PartnerServer HQ-DC02 -Name "HQ-DC01-HQ-DC02" -ScopeId 10.20.33.0 -LoadBalancePercent 50 -SharedSecret "<choose-a-secret>"
  Get-DhcpServerv4Failover
  ```
  Use your own value for the shared secret, and do not store it in notes or scripts.
- Check that the partner has the scope and the leases:
  ```powershell
  Get-DhcpServerv4Scope -ComputerName HQ-DC02
  Invoke-DhcpServerv4FailoverReplication -ComputerName HQ-DC01 -ScopeId 10.20.33.0
  ```
- Back up the configuration:
  ```powershell
  Backup-DhcpServer -Path D:\Backup\DHCP
  ```
- Test it in a lab: stop the DHCP Server service on one server (`Stop-Service DHCPServer`), release and renew a client, then confirm the client still gets an address from the partner.

### Common mistakes
- Assuming failover is working without checking the partner state and a test client.
- Editing options on one server and not checking that they replicated.
- Choosing hot standby for a site where both servers should share the work, or the other way round.
- Leaving old, unauthorized or duplicate DHCP servers on the network, such as a small office router handing out its own addresses.

### Key terms
- **DHCP failover**: two servers sharing one scope so service continues if one fails.
- **Load-balance mode**: both servers answer clients.
- **Hot standby mode**: one server answers and the other waits.
- **Partner**: the other server in a failover relationship.

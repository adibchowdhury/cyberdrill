# Module 30: DHCP Administration

## Lesson 1: Scopes

Every device on a network needs an IP address, and the settings that go with it, before it can talk to anything. Typing those into hundreds of laptops, phones and printers is slow, and one typing mistake can put two devices on the same address and break both. **DHCP**, the Dynamic Host Configuration Protocol, hands out addresses automatically. On Windows Server the DHCP Server role does this job, and the unit you manage is the **scope**. By the end of this lesson you will know what a scope is, how a client's request reaches the server, why a server must be authorized, and how to create and activate a scope for a subnet.

### The problem DHCP solves

Imagine Harborline's third floor. About sixty people work there, each with a laptop and a phone, and there are a few printers. Without DHCP, someone would have to choose an unused address for each device, write down which is which, and type the address, subnet mask, gateway and DNS servers into every device. When someone moves desks or brings in a tablet, the work starts again. People make mistakes, and the mistakes are hard to find, because a duplicated address causes intermittent failures rather than a clear error message.

With DHCP, a device simply asks the network for its settings when it connects. A DHCP server owns a list of addresses and keeps track of who has which, so duplicates do not happen and nobody has to maintain a spreadsheet.

### What a scope is

A **scope** is the set of addresses and settings that a DHCP server may offer for one subnet. It has a name, a first and last address (the **pool**), a subnet mask, and a lease duration, which you will meet in the next lesson. One scope serves exactly one subnet, so a network with five subnets needs five scopes.

For the third floor, which uses the subnet `10.20.33.0/24`, you might create a scope called `Floor3` with the pool `10.20.33.100` to `10.20.33.250` and the mask `255.255.255.0`. The server only ever gives out addresses from that pool. Everything else in the subnet is left alone: the router at `10.20.33.1`, or a server with a fixed address at `10.20.33.10`. This matters, because DHCP does not scan the network for addresses already in use. It trusts that you set up the pool to avoid them, and the third lesson shows you how to protect addresses inside the pool.

### How a client reaches the server

A device that has just joined a network has no address, so it cannot send a normal message to a server. It sends a **broadcast**, which is a message addressed to everyone on the local network, saying in effect "I need an address, is there a DHCP server here?" The next lesson walks through the full exchange.

A broadcast does not cross a router, so a server in the head office would never hear a client on the third floor if they are in different subnets. There are two ways round it. You could put a DHCP server on every subnet, which is a lot of servers. More usually you configure a **DHCP relay agent** on the router or layer 3 switch. It listens for broadcasts on its subnet and forwards them to the DHCP server as a normal message, adding its own address on that subnet. The server uses that address to decide which scope to pick from, so the relay's address must lie in the scope's subnet. When a floor of clients receives no address and the scope looks fine, a missing or wrong relay setting is one of the first things to check.

### Authorization and activation

Two safeguards sit between installing the role and giving out addresses.

First, in an Active Directory domain, a DHCP server must be **authorized**: registered in the directory by an administrator before it will lease addresses. Without this, anybody could plug in a server, or even a home router, and hand out wrong gateways or DNS servers, which could silently redirect users' traffic. An unauthorized Windows DHCP server detects the situation and stays quiet. Authorizing needs an account with the right permission in the directory, which keeps the decision with a trusted person.

Second, a scope must be **active** before it answers clients. An inactive scope offers nothing. The `Add-DhcpServerv4Scope` cmdlet creates a scope active unless you pass `-State InActive`, but a scope you create in the DHCP console starts inactive until you choose Activate, and administrators often leave it inactive while they finish its options. A scope that was never activated is a common reason clients get no address, so make a habit of checking its state.

### Planning the pool

Choose the pool size before you create the scope. Count the devices that will use it today and add generous room for growth: phones, tablets, guests and devices that connect and disconnect. A `/24` subnet has 254 usable addresses, so reserve the low addresses for routers and servers and use the rest as the pool. If the pool is too small, new devices get nothing, and the failure looks like a network fault rather than a planning fault. A useful habit is to check the scope statistics each quarter and to enlarge the pool when use passes about 80 percent. If you cannot enlarge it, because the subnet itself is full, the fix is a bigger subnet or a shorter lease, not a longer wait.

### In practice

Install the role and authorize the server in Active Directory:

```powershell
Install-WindowsFeature DHCP -IncludeManagementTools
Add-DhcpServerInDC -DnsName HQ-DC01.harborline.local -IPAddress 10.20.30.10
Get-DhcpServerInDC
```

The first line installs the role and its management tools. The second registers the server in the directory by its DNS name and IP address. The third lists the servers that are authorized, so you can confirm yours is among them.

Create and activate a scope for the third floor:

```powershell
Add-DhcpServerv4Scope -Name "Floor3" -StartRange 10.20.33.100 -EndRange 10.20.33.250 -SubnetMask 255.255.255.0 -State Active
Get-DhcpServerv4Scope
```

`-State Active` is the default, so the scope is live in one step; write `-State InActive` instead if you want to set its options first. `Get-DhcpServerv4Scope` lists every scope and its state.

To see how full a scope is:

```powershell
Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.33.0
```

The output includes the number of addresses in use, free and the percentage in use. A figure creeping towards 100 percent is your cue to enlarge the pool. For a visual tree of scopes, leases and options, open the console with `dhcpmgmt.msc`.

### Common mistakes

- Making the pool too small. If every address is leased, new devices get nothing. Plan for growth and for phones, tablets and guests.
- Overlapping scopes on two servers without a failover plan, which can hand out the same address twice.
- Forgetting to authorize the server, or forgetting the relay on other subnets.
- Putting servers with fixed addresses inside the pool without excluding them.

### Key ideas

- A scope is the pool of addresses and settings for one subnet, and the server only leases from the pool.
- Clients find a server by broadcast, so other subnets need a relay agent that forwards requests.
- A server must be authorized in Active Directory, and a scope must be active, before clients get addresses.
- Size the pool for growth, and check usage with the scope statistics.

### Key terms

- **DHCP**: the protocol and service that gives out IP settings automatically.
- **Scope**: the range of addresses and settings for one subnet.
- **Pool**: the addresses in a scope that the server may lease.
- **Authorization**: registering a DHCP server in Active Directory so it may serve clients.
- **Relay agent**: a device that forwards DHCP broadcasts to a server on another subnet.

## Lesson 2: Leases

DHCP does not give an address away for ever. It **leases** it, like renting a room: the client may use the address for a set time, and then it must renew the agreement or give the address back. Understanding the lease cycle explains most of the DHCP behaviour you will meet on a help desk, from a laptop that has no address after a long holiday to a printer that suddenly changes address. In this lesson you will follow a client from first connection to renewal, learn how to choose a lease length, and learn how to look at and change leases.

### Why leases exist

If addresses were handed out for good, every device that ever connected would keep an address for ever, including the visitor's phone from last year. The pool would slowly fill with addresses that nobody uses. A lease puts a clock on each address, so unused ones return to the pool automatically. The clock also means that a change you make on the server, such as a new gateway, reaches every client within a known time. Leases also protect you from mistakes: if a laptop is switched off, lost or thrown away, nobody has to remember to free its address, because the server reclaims it when the lease runs out.

### Getting a lease: the four steps

When a client first connects, it goes through four steps, often called **DORA** after the first letters.

1. **Discover.** The client has no address, so it broadcasts a message asking whether any DHCP server is available.
2. **Offer.** A server that hears it picks a free address from the matching scope and proposes it, together with the lease time and other settings. If two servers exist, the client may receive two offers.
3. **Request.** The client chooses one offer and broadcasts a request for it. The broadcast also tells other servers that their offers were declined.
4. **Acknowledge.** The server records the lease and confirms it. Only now may the client use the address.

All four steps normally take a fraction of a second, which is why you rarely notice them.

Each step is a separate message, and knowing the order helps when you troubleshoot. If a client shows repeated Discover messages and no Offer arrives, the problem is between the client and the server: a cable, a relay, an inactive scope or an unauthorized server. If an Offer comes back but the client never reaches Acknowledge, look at whether another server is also answering, or whether the pool is exhausted.

### Renewing a lease

The lease has a duration, and the default for a new scope on Windows Server is 8 days. That suits an office of desktops and laptops that come back every morning. The client does not wait for the lease to end. At **50 percent** of the lease, it asks the same server that gave it the address to extend it, which usually works at once. If that server cannot be reached, the client keeps trying, and at about **87.5 percent** of the lease it broadcasts to any server it can find. If the lease ends and no server has agreed to renew, the client must stop using the address.

This timing explains a common surprise. If your DHCP server goes down on a Friday evening, nothing seems wrong, because clients with half their lease left will not need it until much later. Trouble starts when many of them reach the renewal times at once, and it shows first among devices that have just been turned on. A longer lease gives you more time to repair a server before users notice.

### Choosing a lease length

Match the lease to how devices behave. In an office where laptops return to the same desk, 8 days is sensible: renewal traffic is low and a short outage goes unnoticed. For guest Wi-Fi in a café or a lobby, where a device visits for an hour and never returns, use a lease of a few hours, so that addresses come back quickly. A long lease on a busy guest network is a classic reason a pool runs dry, even though only a handful of devices are connected at once.

### What a client with no lease does

If a client has no lease and no server answers, Windows gives itself an address in `169.254.0.0/16`, using a feature called **APIPA** (Automatic Private IP Addressing). The address lets the computer talk to other computers on the same subnet, but not to anything beyond the local network. When a user reports "the network does not work", and `ipconfig` shows an address starting with 169.254, you know that DHCP did not answer: look at the cable, the relay, the scope and the server, in that order.

### What the server remembers

For every active lease, the server stores a record with the address, the client's MAC address (the hardware address of its network card), its host name and the time the lease expires. These records let you answer the question "who has this address?" You can delete one on the server, but the client does not know. It keeps using the address until its next renewal, when the server tells it no. So after removing a lease, also release and renew on the client if you need an immediate change.

### In practice

On a client, view and refresh the lease:

```powershell
ipconfig /all
ipconfig /release
ipconfig /renew
```

`ipconfig /all` shows the DHCP server, **Lease Obtained** and **Lease Expires**. `/release` gives the address back and `/renew` starts a new DORA exchange. An address starting `169.254` after `/renew` means no server answered.

On the server, list the active leases and find one by name:

```powershell
Get-DhcpServerv4Lease -ScopeId 10.20.33.0
Get-DhcpServerv4Lease -ScopeId 10.20.33.0 | Where-Object HostName -like "*PC04*"
```

Remove a lease that should not exist, and change the scope's lease time:

```powershell
Remove-DhcpServerv4Lease -ScopeId 10.20.33.0 -IPAddress 10.20.33.120
Set-DhcpServerv4Scope -ScopeId 10.20.33.0 -LeaseDuration (New-TimeSpan -Hours 8)
```

The new lease time applies to leases handed out or renewed from now on, not to those already running.

### Common mistakes

- Setting very long leases on a network with many short-lived devices, so the pool fills with addresses nobody uses.
- Setting very short leases for no reason, which adds traffic and makes outages hit sooner.
- Fixing a "no address" problem by giving the client a static address, when the real fault is the scope, relay or cable.
- Forgetting that deleting a lease on the server does not change the client.

### Key ideas

- A client gets a lease through Discover, Offer, Request and Acknowledge.
- It renews at 50 percent of the lease with its own server and at about 87.5 percent with any server.
- Choose long leases for stable desks and short leases for guests.
- An address starting 169.254 means the client got no answer from DHCP.

### Key terms

- **Lease**: the time-limited right to use an address.
- **DORA**: Discover, Offer, Request, Acknowledge, the four DHCP messages.
- **Renewal**: the client asking to keep its address before the lease ends.
- **APIPA**: the automatic `169.254.x.x` address used when DHCP fails.

## Lesson 3: Reservations and exclusions

Most devices do not care which address they have, as long as it works. Some do. A printer that people have installed by its address, a switch that you manage remotely, or a server that other systems call by IP address must stay at the same address. DHCP offers two tools to deal with this. A **reservation** ties one address to one device. An **exclusion** takes a block of addresses out of the pool so that DHCP never hands them out. By the end of this lesson you will know which one to use, and how to avoid the address conflicts that arise when you choose wrongly.

### The problem: predictable addresses

Think about the third-floor printer `F3-PRN01`. If it takes whatever address DHCP offers, the address can change when its lease expires and another device takes the free one. Everybody who installed the printer by its address now finds that it has vanished. One answer is to type a static address into the printer. That works until the network changes, for example when the subnet is renumbered, and then someone has to visit every printer with a screwdriver and a notebook.

The better answer is to let the printer keep using DHCP but guarantee that it always gets the same address. That is a reservation.

### Reservations: a fixed address through DHCP

A **reservation** links an IP address to a device's **MAC address**, the unique hardware address of its network adapter. When a device with that MAC address asks for a lease, the server always gives it the reserved address, and no other device can get it. Because the device still uses DHCP, it also receives the gateway, the DNS servers and every other option from the server. If the network changes, you edit the reservation and the options in one place, and the printer follows when it next renews.

You find the MAC address on a label on the device, on its configuration page, or in the DHCP server's lease list after the device has connected once. A good habit is to name every reservation and describe it, for example with the room or asset tag, so that the next administrator knows what `10.20.33.120` is.

### Exclusions: addresses DHCP must stay away from

An **exclusion** is a range inside the scope that the server will not lease. You need it for devices whose address was typed in by hand, such as a server, a switch or a printer set to a static address. DHCP does not look to see whether an address is in use before leasing it, so if a static device sits inside the pool and is not excluded, the server may give its address to a laptop. Then two devices share one address, and both suffer intermittent drops until someone notices.

A tidy design avoids the issue. Keep the pool as one block, for example `.100` to `.250`, and use the addresses outside it for static devices. If static devices must sit inside the range, exclude them. Write the plan down: for the third floor, `.1` to `.9` for network equipment, `.10` to `.99` for servers and printers, and `.100` to `.250` for the DHCP pool. Anyone reading that plan can see at once where a new device belongs, and the address tells you what kind of device it is.

### Choosing between them

The difference comes down to one question: does the device use DHCP? If yes, and you want it to have a stable address, use a **reservation**. If the device does not ask DHCP for anything because it has a manually typed address, use an **exclusion**, or place it outside the pool. A reservation address should be inside the scope's range. Keep it out of any exclusion range, to avoid doubt about whether the server will use it.

Prefer reservations to typed static addresses for printers and similar equipment, because they are changed centrally. There are exceptions: infrastructure that DHCP itself depends on, such as the DHCP server, the domain controllers and the router, should have static addresses, since a device that is needed to hand out addresses cannot wait for one.

A reservation also has a few practical effects. The reserved address is held for that device even while it is switched off, so the address is not available for anyone else. The server does not check that the device really is a printer: anything presenting that MAC address gets the address, so a replacement printer needs its reservation updated with the new MAC address, or it will get an ordinary pool address instead.

### In practice

Exclude the first addresses so they stay free for fixed devices:

```powershell
Add-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0 -StartRange 10.20.33.100 -EndRange 10.20.33.110
Get-DhcpServerv4ExclusionRange -ScopeId 10.20.33.0
```

Reserve an address for a printer, using its MAC address:

```powershell
Add-DhcpServerv4Reservation -ScopeId 10.20.33.0 -IPAddress 10.20.33.120 -ClientId "00-1A-2B-3C-4D-5E" -Name "F3-PRN01" -Description "Floor 3 printer"
Get-DhcpServerv4Reservation -ScopeId 10.20.33.0
```

`-ClientId` is the MAC address, written with hyphens. The second command lists the reservations so you can check the spelling. After adding a reservation, restart the printer or renew its lease so that it takes the reserved address. If another device holds a lease on that address, the printer cannot get it until that lease ends or you remove it with `Remove-DhcpServerv4Lease`.

### Common mistakes

- Typing a MAC address wrongly, so the reservation never matches the device.
- Reserving an address that another device already has leased, causing a conflict until that lease expires.
- Using a static address inside the pool without an exclusion, so DHCP may hand the same address to someone else.
- Reserving by a Wi-Fi MAC address when the device uses a different one on the cable. A device can have several MAC addresses.

### Key ideas

- A reservation gives a DHCP client the same address every time, and it still receives all the other settings.
- An exclusion keeps DHCP away from addresses that are set by hand.
- Use a reservation when the device uses DHCP and an exclusion when it does not.
- Name each reservation so that the next administrator knows what it is.

### Key terms

- **Reservation**: a fixed address for one MAC address, given through DHCP.
- **Exclusion**: a range DHCP does not lease.
- **MAC address**: the hardware address of a network adapter.
- **Address conflict**: two devices using the same address.

## Lesson 4: DHCP options

An address and a mask are not enough for a device to be useful. To reach another subnet it needs the address of a router. To open a web page it needs a DNS server to turn names into addresses. To find the domain it needs to know the domain's DNS suffix. A lease carries all of these extras as **options**. Setting them correctly is what lets a new device work with no hand configuration. In this lesson you will learn the options that matter most, how they are layered so that a general value can be overridden, and why changing one does not immediately change every device.

### What an option is

An option is one named setting that the server includes with a lease, and each one has a number defined by the DHCP standard. Three are set on almost every network. **Option 003, Router** is the default gateway: the address a device sends traffic to when the destination is outside its own subnet. Without it, a device can talk to its neighbours but cannot leave the subnet, and the symptoms are an internal server that works while every internet page fails. **Option 006, DNS Servers** lists the DNS servers the device should use. **Option 015, DNS Domain Name** is the connection-specific DNS suffix, which lets a user type `fileserver` rather than `fileserver.harborline.local`.

### Where options are set

Options can be set at several levels. At the **server** level they apply to every scope. At the **scope** level they apply to one subnet. A **reservation** can carry its own values for one device, and a **policy** can apply options to a group of devices that match a rule, such as a vendor. A more specific level overrides a more general one, so a reservation beats a scope, and a scope beats the server.

Use this layering to put each value where it belongs. DNS servers are usually the same everywhere, so set them once at the server level. The router is different on every subnet, because each subnet has its own gateway, so it must always be set per scope. If you set a router at the server level, every subnet except one would be told to send traffic to a gateway that is not on its network.

### Getting DNS right in a domain

A domain-joined Windows computer finds its domain controllers by asking DNS. That works only when the DNS server it uses hosts the domain's records, which means the DNS servers in option 006 must be the domain's own DNS servers, typically the domain controllers. If you give clients a public DNS address instead, they can still browse the internet, but they cannot find a domain controller and so cannot sign in to the domain or apply Group Policy. It is a classic fault, particularly when a scope is copied from a home-style template.

DHCP can also register clients' names in DNS on their behalf, so that other devices can look them up. When names are not appearing, open the **DNS** tab of the scope or server properties to check the setting, and make sure the server has credentials permitted to update DNS.

### When changes reach clients

Options travel with the lease. A device only learns of a change when it next contacts the server, so after you edit an option, devices with a lease already running keep the old values until they renew. With an 8-day lease, that could take days. To test a change on one device, run `ipconfig /renew` on it. For a large change, such as moving DNS servers, plan to leave the old servers running until the longest lease has passed.

A worked example shows how the layers combine. At Harborline, the server-level setting gives every scope the two DNS servers and the suffix `harborline.local`. The `Floor3` scope adds the router `10.20.33.1`. The printer reservation for `F3-PRN01` adds nothing, so the printer gets the server and scope values. If you later need that printer to use a different DNS server, you set it on the reservation only, and every other device keeps the common value. Always set a value at the broadest level that is correct, because every extra override is one more place to look when something is wrong.

Two further options matter for deployment. Options 066 and 067 give a boot server name and a boot file so that machines can start over the network. The path covers them in the deployment lessons.

### In practice

Set the options for the third-floor scope:

```powershell
Set-DhcpServerv4OptionValue -ScopeId 10.20.33.0 -Router 10.20.33.1 -DnsServer 10.20.30.10,10.20.30.11 -DnsDomain harborline.local
Get-DhcpServerv4OptionValue -ScopeId 10.20.33.0
```

This gives the router (003), two DNS servers (006) and the domain suffix (015). The second line lists what is set so you can check the result.

Set a value for the whole server, which applies to every scope that does not override it:

```powershell
Set-DhcpServerv4OptionValue -DnsServer 10.20.30.10,10.20.30.11 -DnsDomain harborline.local
```

Then check on a client that the options arrived:

```powershell
ipconfig /renew
Get-NetIPConfiguration
```

Look for the correct gateway, DNS servers and DNS suffix. If the gateway is wrong, compare it with the address on the real router interface.

### Common mistakes

- Forgetting the router option, so clients can talk locally but not leave the subnet.
- Setting the wrong DNS servers on one scope, so only that floor cannot sign in to the domain.
- Expecting existing clients to change at once after an option edit.
- Using a different router address than the one on the actual router interface.

### Key ideas

- Options carry the gateway, DNS servers and suffix with each lease.
- A reservation overrides a scope, a scope overrides the server. Put shared values on the server and per-subnet values on the scope.
- Domain-joined clients need the domain's own DNS servers.
- Existing clients get new values only when they renew.

### Key terms

- **DHCP option**: an extra setting, such as the gateway or DNS server, sent with a lease.
- **Option 003**: the default gateway (router).
- **Option 006**: the DNS server addresses.
- **Option 015**: the DNS domain name given to the client.

## Lesson 5: DHCP failover

A single DHCP server is a single point of failure. If it goes down, new devices get no address, and existing clients lose theirs as their leases run out. Planning for this used to mean splitting scopes by hand. Windows Server 2012 and later offer **DHCP failover**, which lets two servers share one scope and its leases so that the service keeps running if either one fails. In this lesson you will learn how the two servers work together, the two modes, what the main settings mean, and what failover does not protect against.

### The problem with one server

Back at Harborline, imagine the DHCP server for the head office fails on a Monday morning. Laptops that connected on Friday still hold leases and carry on, but anything that is turned on for the first time, or whose lease has just expired, gets nothing. People see "no network" and the help desk phone rings.

Before failover, administrators split each scope between two servers, giving one 80 percent of the pool and the other 20 percent, with no shared knowledge of who held what. This works, but it needs manual care, wastes addresses, and gives no shared view of leases. Failover replaces it.

### How failover works

In a failover relationship, the two servers are **partners**. They keep a TCP connection (port 647) open and share lease information over it, so each server always knows what the other has handed out. The scope settings are copied to the partner when you create the relationship. After that, a change you make to a scope's settings stays on the server where you made it until you replicate it. Either can answer a client, and either can renew a lease that the other issued.

Two modes cover the common designs.

In **load-balance mode** (active-active) both servers answer clients. By default they split requests 50/50, and the choice is made from a hash of the client's MAC address, so the two never answer the same request. If one server goes down, the other takes over all of it. This suits a site with two servers of equal standing, such as a pair of domain controllers at the head office.

In **hot standby mode** (active-passive) one server is active and answers everything. The other only takes over when the active one cannot be reached. It also holds a reserve of the free addresses, 5 percent by default, which it can use to give new leases to new clients while it waits. This suits a branch office where the local server is the active one and a server at head office is the standby, because the head office server is not asked to serve branch clients day to day.

{{visual:dhcp-failover-partner}}

Follow the diagram to see which partner answers in each mode and how the other takes over after a failure.

### What happens when a partner is lost

If a server cannot reach its partner, it does not immediately assume the partner is dead, since the partner might still be running while only the link has failed. It enters a state called **communication interrupted** and continues to serve what it safely can, and it renews leases for clients that belong to its partner. While the partner is out of contact, a server that renews a lease belonging to its partner's clients grants only a short one, lasting the **maximum client lead time (MCLT)**, which is 1 hour by default, instead of the full lease time, so that it never commits more than it can safely guarantee without the partner's knowledge. After an administrator declares the partner down, or after the **state switch interval** if automatic state transition has been enabled (it is off by default), the server waits for the MCLT to pass and then takes over the whole address range. The MCLT is a safety margin, so that two servers never lease the same address.

In practice you will usually leave the defaults unless you have a reason. Setting a **shared secret** makes the two servers authenticate each other, which prevents an impostor from joining the relationship.

### What failover does not do

Failover protects the service against a server outage. It does not protect against a mistake. A wrong option, a deleted scope or a badly sized pool is copied to the partner as soon as you replicate it, so both servers then share the error. Review changes carefully, test them on one scope before applying them everywhere, and keep backups. `Backup-DhcpServer` saves the server's configuration and leases to a folder.

Failover also does not fix a rogue DHCP server. A small office router plugged into the network and handing out its own addresses competes with yours, whatever your failover design.

### In practice

Set up load-balance failover for the third-floor scope between two servers:

```powershell
Add-DhcpServerv4Failover -ComputerName HQ-DC01 -PartnerServer HQ-DC02 -Name "HQ-DC01-HQ-DC02" -ScopeId 10.20.33.0 -LoadBalancePercent 50 -SharedSecret "<choose-a-secret>"
Get-DhcpServerv4Failover
```

`-LoadBalancePercent 50` gives each server half of the clients. For hot standby you would give `-ServerRole Active` and `-ReservePercent 5` instead. Use your own value for the shared secret, and do not store it in notes or scripts. The cmdlet asks you to confirm when you give a shared secret, because the secret may travel unencrypted during remote management; `-Force` skips that question.

Check that the partner has the scope and the leases, and push a fresh copy of the configuration:

```powershell
Get-DhcpServerv4Scope -ComputerName HQ-DC02
Invoke-DhcpServerv4FailoverReplication -ComputerName HQ-DC01 -ScopeId 10.20.33.0
```

Back up the configuration:

```powershell
Backup-DhcpServer -Path D:\Backup\DHCP
```

Finally, test it in a lab. Stop the DHCP Server service on one server with `Stop-Service DHCPServer`, then release and renew a client and confirm that it still receives an address from the partner.

### Common mistakes

- Assuming failover is working without checking the partner state and a test client.
- Editing options on one server and not checking that they replicated.
- Choosing hot standby for a site where both servers should share the work, or the other way round.
- Leaving old, unauthorized or duplicate DHCP servers on the network, such as a small office router handing out its own addresses.

### Key ideas

- Failover links two servers as partners that replicate scope settings and leases.
- Load-balance mode shares clients between both servers. Hot standby keeps one waiting in reserve.
- The MCLT stops the surviving server from reusing addresses too early.
- Failover protects against a server failing, but a bad setting copies to both servers, so keep backups.

### Key terms

- **DHCP failover**: two servers sharing one scope so service continues if one fails.
- **Load-balance mode**: both servers answer clients.
- **Hot standby mode**: one server answers and the other waits.
- **Partner**: the other server in a failover relationship.
- **MCLT**: the maximum client lead time, the safety interval before a server takes over the whole range.

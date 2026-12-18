# Module 10: DHCP

Every device on a network needs an IP address, a subnet mask, a default gateway and a DNS server before it can do anything useful. Typing those into hundreds of devices by hand does not scale, so networks use the Dynamic Host Configuration Protocol (DHCP) to hand them out automatically. This module covers how a client gets an address, how a server's scopes are built, what else DHCP can tell a client, how requests cross routers, and how to troubleshoot when a device gets no address.

## Lesson 1: The DHCP process (DORA)

A device that has just plugged in has no IP address and knows nothing about the network. It cannot send a normal unicast to a server it has never heard of, so DHCP starts with broadcasts.

{{visual:dhcp-dora}}

### Key ideas
- DHCP for IPv4 is defined in RFC 2131. The client uses **UDP port 68** and the server uses **UDP port 67**.
- A new client goes through four steps, remembered as **DORA**:
  1. **Discover**: the client broadcasts "is there a DHCP server?" from source `0.0.0.0` to destination `255.255.255.255`.
  2. **Offer**: a server replies with an address and settings it is willing to lease.
  3. **Request**: the client broadcasts which offer it accepts. Because this is a broadcast, any other server that made an offer sees that its offer was not chosen.
  4. **Acknowledge** (ACK): the server confirms the lease and the client starts using the address.
- The address is **leased**, not given. The lease has a duration, and the client must renew it. At **50%** of the lease (called T1) the client asks the same server to renew, by unicast. At **87.5%** (T2) it broadcasts to any server. If the lease runs out, the client must stop using the address.
- A server can answer with a **NAK** (negative acknowledgement) if the client asks for an address that is not valid on that network, for example after moving to a different subnet. The client then starts again with Discover.
- If no server answers, Windows falls back to an **APIPA** address in `169.254.0.0/16`. It lets devices on the same link talk to each other but gives no gateway, so there is no access beyond the local network.

### In practice
- On a Windows client, see whether an address came from DHCP, who gave it and when the lease ends:

```powershell
ipconfig /all
```

Look for "DHCP Enabled", "DHCP Server", "Lease Obtained" and "Lease Expires".

- Release the address and ask for a new one:

```powershell
ipconfig /release
ipconfig /renew
```

- To see DORA for yourself, capture on the client's port with Wireshark and filter on `dhcp`. You will see the four packets, and the client's MAC address in each.

### Common mistakes
- Treating an address starting `169.254` as "an address from the network". It means the client did **not** get one.
- Running `ipconfig /renew` and expecting it to fix a client that is on the wrong VLAN or cannot reach a server. Renewing repeats the same broadcast and fails the same way.
- Forgetting that a lease is temporary. A device that disappears for longer than the lease may come back with a different address.

### Key terms
- **DHCP**: a protocol that assigns IP settings to clients automatically.
- **DORA**: Discover, Offer, Request, Acknowledge.
- **Lease**: the time a client may keep an address before renewing.
- **APIPA**: Automatic Private IP Addressing, the `169.254.0.0/16` fallback address.

## Lesson 2: Scopes, exclusions and reservations

A DHCP server does not hand out addresses at random. An administrator defines **scopes**: the pools of addresses the server may lease for each subnet.

### Key ideas
- A **scope** describes one subnet: a start and end address, a subnet mask, a lease duration and the options to give out. A server can hold many scopes, one per subnet it serves.
- An **exclusion** removes addresses from the pool. Use exclusions for addresses that are configured by hand, such as the gateway, switches, printers and servers, so the server never gives them to someone else. Leaving them out of the scope range has the same effect.
- A **reservation** ties one address to one device, identified by its MAC address (or a client identifier). The device still uses DHCP and gets all the options, but always gets the same address. It is the usual way to give a printer or a camera a fixed address without configuring the device itself.
- **Lease duration** is a trade-off. Long leases mean less renewal traffic and addresses that rarely change. Short leases return unused addresses to the pool quickly, which suits guest Wi-Fi where devices come and go. Windows Server's default is 8 days; Cisco IOS's default is 1 day.
- A scope must hold more addresses than the devices that will use it. A `/24` has 254 usable addresses, and if 250 devices live there the pool is nearly empty.
- On Windows Server, a DHCP server in an Active Directory domain must be **authorized** in AD before it answers clients. This stops an unapproved server being set up by accident.

### In practice
- A Windows Server scope for a new floor, with an exclusion for fixed devices and a reservation for a printer:

```powershell
Add-DhcpServerv4Scope -Name "Floor 3" -StartRange 10.20.30.11 -EndRange 10.20.30.250 `
  -SubnetMask 255.255.255.0 -LeaseDuration 8.00:00:00
Add-DhcpServerv4ExclusionRange -ScopeId 10.20.30.0 -StartRange 10.20.30.200 -EndRange 10.20.30.210
Add-DhcpServerv4Reservation -ScopeId 10.20.30.0 -IPAddress 10.20.30.50 `
  -ClientId "aa-bb-cc-dd-ee-ff" -Name "Floor3-Printer"
Add-DhcpServerInDC      # authorize this server in Active Directory
```

- The same idea on a Cisco router acting as the DHCP server:

```text
Router(config)# ip dhcp excluded-address 10.20.30.1 10.20.30.10
Router(config)# ip dhcp pool FLOOR3
Router(dhcp-config)# network 10.20.30.0 255.255.255.0
Router(dhcp-config)# default-router 10.20.30.1
Router(dhcp-config)# lease 3
```

- Check what the server has handed out: `Get-DhcpServerv4Lease -ScopeId 10.20.30.0` on Windows, `show ip dhcp binding` on IOS.

### Common mistakes
- Putting the gateway or a static server inside the pool without excluding it. Two devices end up with one address.
- Making a scope too small. Devices that cannot get a lease fall back to `169.254.x.x`.
- Entering a reservation with the wrong MAC address. The device ignores the reservation and takes an ordinary address.
- Building a scope on a server that is not authorized in Active Directory, then wondering why it never answers.

### Key terms
- **Scope**: the range of addresses and settings a server offers for one subnet.
- **Exclusion**: addresses in a range that the server must not lease.
- **Reservation**: a fixed address tied to one device's MAC address.
- **Authorization**: AD approval for a Windows DHCP server to operate.

## Lesson 3: DHCP options

An address alone is not enough. A client also needs to know where the gateway and the DNS servers are. DHCP carries those extras as **options**.

### Key ideas
- Each option has a number. The most important ones:
  - **1**: subnet mask
  - **3**: router (the default gateway)
  - **6**: DNS servers
  - **15**: DNS domain name
  - **42**: NTP (time) servers
  - **51**: lease time
  - **66 and 67**: TFTP server name and boot file name, used for network booting
  - **150**: TFTP server address, a Cisco option used to point IP phones at their configuration server
- Options can be set at several levels. On Windows Server, **scope options** apply to one scope, **server options** apply to every scope, and a reservation can carry its own values. The most specific level wins.
- The client sends a **parameter request list** (option 55) naming the options it wants. The server answers with those it has.
- **Option 82** (relay agent information) is added by a relay or switch to say which port or relay a request came through. It is used by servers that make decisions based on location.
- If an option is wrong, the client still gets an address but behaves badly. A wrong option 3 means no access beyond the subnet. A wrong option 6 means "the internet is down" even though the client can ping addresses.

### In practice
- Set the gateway, DNS servers and domain for a Windows scope:

```powershell
Set-DhcpServerv4OptionValue -ScopeId 10.20.30.0 -Router 10.20.30.1 `
  -DnsServer 10.20.10.5,10.20.10.6 -DnsDomain "corp.example.com"
```

- And on Cisco IOS:

```text
Router(dhcp-config)# dns-server 10.20.10.5 10.20.10.6
Router(dhcp-config)# domain-name corp.example.com
Router(dhcp-config)# option 150 ip 10.20.10.20
```

- Confirm what the client actually received with `ipconfig /all`, and compare it with what you configured.

### Common mistakes
- Setting options on the wrong scope, or at the server level while a scope option overrides them.
- Pointing clients at a DNS server they cannot reach from their VLAN.
- Forgetting the domain name option, so short names such as `fileserver` no longer resolve.

### Key terms
- **Option**: an extra setting delivered with a lease, identified by number.
- **Scope option**: an option that applies to one scope only.
- **Parameter request list**: the options a client asks for.
- **Option 82**: relay agent information added on the path to the server.

## Lesson 4: DHCP relay across subnets

Discover is a broadcast, and routers do not forward broadcasts. A client in one subnet cannot reach a DHCP server in another unless something helps.

### Key ideas
- Without help, you would need a DHCP server on every subnet. A **DHCP relay agent** avoids that: a router or Layer 3 switch listens for DHCP broadcasts on the client's subnet and forwards them as **unicast** to a DHCP server elsewhere.
- The relay writes its own interface address into the request's **giaddr** (gateway IP address) field. The server uses giaddr to pick the **scope** that matches the client's subnet, and sends its reply back to that address.
- The relay then passes the reply to the client. The client never knows the server is somewhere else.
- On Cisco devices the relay is configured with **`ip helper-address`**, on the interface facing the clients. By default, this command also forwards several other UDP broadcast services, not only DHCP.
- The server needs a scope for each relayed subnet, and a route back to the relay's address. If either is missing, the clients get nothing.
- For resilience, a server pair can be configured in **DHCP failover** (Windows Server supports this), or the relay can point at two servers.

### In practice
- A router interface for the Floor 3 VLAN, relaying to a DHCP server at `10.20.10.10`:

```text
Router(config)# interface GigabitEthernet0/0.30
Router(config-subif)# encapsulation dot1Q 30
Router(config-subif)# ip address 10.20.30.1 255.255.255.0
Router(config-subif)# ip helper-address 10.20.10.10
```

- On the server, the scope for `10.20.30.0/24` must exist. The server matches giaddr `10.20.30.1` to it.
- Verify from the router with `show running-config interface GigabitEthernet0/0.30`, and from the server by checking that the scope's lease count rises when a client on that VLAN connects.

### Common mistakes
- Putting `ip helper-address` on the interface facing the server instead of the interface facing the clients.
- Creating the relay but not the scope. The server receives the request, has no scope for that giaddr and stays silent.
- Forgetting that the server needs a return route to the client subnet.
- Pointing the helper at a server in a subnet that a firewall blocks on UDP 67.

### Key terms
- **Relay agent**: a device that forwards DHCP broadcasts to a server in another subnet.
- **giaddr**: the field holding the relay's address, used to choose the scope.
- **ip helper-address**: the Cisco command that turns an interface into a relay.
- **DHCP failover**: two servers sharing a scope so that one can take over from the other.

## Lesson 5: Troubleshoot DHCP failures

Most DHCP problems show up the same way: a device has a `169.254.x.x` address, the wrong settings, or an address that conflicts with another device. Work from the client outwards.

### Key ideas
- **Start at the client.** Read `ipconfig /all`. Is DHCP enabled? Is the address `169.254.x.x`? Which server gave the lease? Do the gateway and DNS match what you expect?
- **No address at all:**
  - The cable, port or VLAN is wrong, so the broadcast never reaches the server or relay.
  - There is no relay on the client's subnet, or the relay points at the wrong server.
  - The server is down, not authorized (Windows in AD) or has no scope for that subnet.
  - The scope is **exhausted**: every address is leased.
- **Wrong settings:** a wrong scope option, or a **rogue DHCP server** answering first. A rogue server is often a home router someone plugged into the office network. Look at "DHCP Server" in `ipconfig /all`: if it is not your server, you have found it.
- **Address conflicts:** a static device uses an address inside the pool without an exclusion. Windows reports a duplicate address, and the client can decline the lease.
- **Defence:** on Cisco switches, **DHCP snooping** marks the ports that lead to the real server as trusted and drops DHCP server replies on every other port, which stops rogue servers.
- Change one thing at a time and test after each change.

### In practice
- Client-side checks:

```powershell
ipconfig /all
ipconfig /release
ipconfig /renew
```

- Server-side checks on Windows:

```powershell
Get-DhcpServerv4ScopeStatistics -ScopeId 10.20.30.0
Get-DhcpServerv4Lease -ScopeId 10.20.30.0
Get-DhcpServerInDC
```

- Router and switch checks on Cisco IOS:

```text
Router# show ip dhcp pool
Router# show ip dhcp binding
Router# show ip dhcp conflict
Switch(config)# ip dhcp snooping
Switch(config)# ip dhcp snooping vlan 30
Switch(config-if)# ip dhcp snooping trust
```

- Capture with Wireshark on the client port. If you see Discovers but no Offers, the problem is between the client and a server. If Offers arrive but the client never sends a Request, look at the client.

### Common mistakes
- Replacing cables and rebooting before checking the address the client actually has.
- Assuming the server is at fault when the VLAN on the access port is wrong.
- Enabling DHCP snooping without marking the uplink toward the server as trusted. Every client then fails.
- Not looking at "DHCP Server" in `ipconfig /all`, and missing a rogue server.

### Key terms
- **Scope exhaustion**: no free addresses left in a scope.
- **Rogue DHCP server**: an unapproved server that answers clients.
- **DHCP snooping**: a switch feature that blocks server replies from untrusted ports.
- **Address conflict**: two devices trying to use the same IP address.

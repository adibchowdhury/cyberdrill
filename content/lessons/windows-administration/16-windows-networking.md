# Module 16: Windows Networking

## Lesson 1: TCP/IP and the OSI model in practice

Every network problem you meet on a Windows machine sits somewhere between the cable and the application. The **OSI model** (seven layers) and the **TCP/IP model** (four layers) are two ways to name those places. Their value is practical: they tell you which tool to reach for and what to test next.

### Key ideas
- The OSI model has seven layers: Physical, Data Link, Network, Transport, Session, Presentation and Application. The TCP/IP model groups them into four: Link, Internet, Transport and Application.
- On a Windows machine the layers map to things you can see:
  - **Link (OSI 1 and 2):** the network adapter, its driver, its MAC address and the cable or Wi-Fi.
  - **Internet (OSI 3):** the IP address, subnet mask, default gateway and routes.
  - **Transport (OSI 4):** TCP and UDP, and the port numbers that identify a service.
  - **Application (OSI 5 to 7):** DNS, HTTP, SMB, RDP and the programs that use them.
- Data is wrapped as it goes down the stack: application data, then a segment (TCP) or datagram (UDP), then an IP packet, then a frame on the wire.
- Troubleshoot **bottom-up**: is the adapter connected, does it have a valid address, can it reach the gateway, can it reach a remote address, can it resolve names, does the service answer. Stop at the first layer that fails.
- A **protocol** is an agreed set of rules. A **port** is a number between 0 and 65535 that selects a service on a host, for example 53 for DNS, 80 for HTTP, 443 for HTTPS, 445 for SMB file sharing and 3389 for Remote Desktop.

### In practice
- Check the link layer first:
  ```powershell
  Get-NetAdapter | Select-Object Name, Status, LinkSpeed, MacAddress
  ```
- Check the Internet layer: your address, gateway and DNS in one view.
  ```powershell
  Get-NetIPConfiguration
  ```
- Check the Transport layer by testing a specific port on a remote host:
  ```powershell
  Test-NetConnection -ComputerName 10.20.30.20 -Port 445
  ```
  `TcpTestSucceeded : True` means the port accepted a TCP connection. `False` with a working ping usually means a firewall or a stopped service.
- See which ports your own server is listening on and which process owns them:
  ```powershell
  Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
  ```
- Check the Application layer by asking for a name: `Resolve-DnsName www.example.com`.

### Common mistakes
- Starting with the application ("the website is down") and never checking the adapter or the address.
- Treating a failed ping as proof that a host is down. Windows Firewall blocks inbound ping (ICMP echo) by default on many profiles.
- Mixing up the models. Use OSI numbers ("a layer 3 problem") only when you mean the specific layer, and remember that real protocols do not always fit neatly.
- Testing only one layer and stopping there.

### Key terms
- **OSI model**: a seven-layer reference model for describing network functions.
- **TCP/IP model**: the four-layer model that matches how the Internet protocols are built.
- **Port**: a number that identifies a service on a host.
- **Packet**: a unit of data at the IP layer.
- **Encapsulation**: wrapping data in a header at each layer as it moves down the stack.

## Lesson 2: IPv4 addressing and subnetting

An **IPv4 address** is a 32-bit number written as four decimal **octets**, such as `10.20.30.20`. Every address has two parts: a network part and a host part. The **subnet mask** says where the split is. Subnetting is the skill of dividing a network into planned ranges, and it is the first step of any network change.

### Key ideas
- A mask like `255.255.255.0` is written in **CIDR** (prefix) notation as `/24`: the first 24 bits are the network, the last 8 are the host. `255.255.255.128` is `/25`, and `255.255.255.252` is `/30`.
- A subnet with *h* host bits holds 2^h addresses, but two are reserved: the **network address** (all host bits 0) and the **broadcast address** (all host bits 1). That leaves 2^h - 2 usable hosts. A `/24` has 254 usable hosts, a `/25` has 126 and a `/30` has 2.
- For `10.20.30.0/24`: network address `10.20.30.0`, usable range `10.20.30.1` to `10.20.30.254`, broadcast `10.20.30.255`.
- Two hosts can talk directly only when their addresses fall in the same subnet. Anything else goes through the **default gateway**.
- **Private ranges** (RFC 1918) are not routed on the Internet: `10.0.0.0/8`, `172.16.0.0/12` and `192.168.0.0/16`.
- An address starting `169.254` is an **APIPA** (automatic private IP) address. Windows gives itself one when DHCP fails, and it means the machine could not get a real address.
- `127.0.0.1` is the loopback address: it always means "this machine".
- Good address plans give each kind of device its own block, so a glance at an address tells you what it is. Reserve fixed ranges for servers and printers, and a separate pool for DHCP.

### In practice
- A worked plan for the new office network `10.20.30.0/24`:

  | Range | Use |
  |---|---|
  | `10.20.30.1` | Default gateway (router) |
  | `10.20.30.10` to `10.20.30.29` | Servers, including the two DNS servers `.10` and `.11` |
  | `10.20.30.30` to `10.20.30.49` | Printers |
  | `10.20.30.100` to `10.20.30.199` | DHCP pool for workstations |
  | Everything else | Spare, kept for growth |

- To find the subnet of a host, compare it with the mask bit by bit. `10.20.30.130/25`: the mask `255.255.255.128` splits the last octet at 128, so the host is in `10.20.30.128/25`, whose range is `.129` to `.254` and whose broadcast is `.255`.
- To split a `/24` into four equal subnets, borrow 2 host bits, giving four `/26` networks of 62 hosts each, starting at `.0`, `.64`, `.128` and `.192`.
- Show the current address and mask:
  ```powershell
  Get-NetIPAddress -AddressFamily IPv4 | Select-Object InterfaceAlias, IPAddress, PrefixLength
  ```
- `ipconfig /all` shows the same thing in the older format, including the mask, whether DHCP is enabled and when the lease ends.
- Keep DHCP-assigned and fixed addresses from overlapping. A DHCP **exclusion** or a fixed range outside the pool prevents two devices from getting the same address.

### Common mistakes
- Using the network or broadcast address for a device.
- Assigning an address in a different subnet from the gateway, so the host cannot leave its own network.
- Typing the wrong mask: `255.255.0.0` on one host and `255.255.255.0` on its neighbours causes confusing, one-sided failures.
- Putting a fixed address inside the DHCP pool, which later causes an address conflict.
- Ignoring a `169.254.x.x` address, which always signals a DHCP or cabling problem.

### Key terms
- **Subnet mask**: marks which bits of an address are the network and which are the host.
- **CIDR notation**: a prefix length such as `/24` that replaces the dotted mask.
- **Subnet**: one IP network, a block of addresses that share a prefix.
- **Broadcast address**: the last address in a subnet, which reaches every host in it.
- **APIPA**: a `169.254.0.0/16` address a Windows host assigns itself when no DHCP server answers.

## Lesson 3: IPv6 basics

**IPv6** is the successor to IPv4. Its addresses are 128 bits long, which removes the shortage of addresses. Windows has IPv6 turned on by default, so you meet it on every server, even on networks that are built around IPv4.

### Key ideas
- An IPv6 address is 8 groups of 4 hexadecimal digits separated by colons, for example `2001:0db8:0000:0000:0000:0000:0000:0001`. You can drop leading zeros in a group, and replace **one** run of all-zero groups with `::`. The address above becomes `2001:db8::1`. The range `2001:db8::/32` is reserved for documentation.
- The prefix length works like CIDR. A normal LAN subnet is a `/64`: 64 bits of network and 64 bits of interface identifier.
- Common address types:
  - **Link-local** `fe80::/10`: automatically on every interface, used only on the local link, never routed.
  - **Global unicast** `2000::/3`: routable on the Internet, the equivalent of a public IPv4 address.
  - **Unique local** `fc00::/7` (in practice `fd00::/8`): private addresses, the rough equivalent of RFC 1918.
  - **Multicast** `ff00::/8`: one sender, a group of receivers. IPv6 has no broadcast; multicast does that job.
  - **Loopback** `::1`.
- Hosts normally configure themselves. With **SLAAC** (stateless address autoconfiguration) a host builds its address from the prefix a router advertises. With **DHCPv6** a server hands out addresses or extra settings.
- Windows runs IPv4 and IPv6 side by side (**dual stack**). When a name has both kinds of address, Windows prefers IPv6 by default.
- Link-local addresses need a **zone ID** to say which interface to use, such as `fe80::1%12`, where `12` is the interface index.

### In practice
- Show IPv6 addresses:
  ```powershell
  Get-NetIPAddress -AddressFamily IPv6 | Select-Object InterfaceAlias, IPAddress, PrefixLength
  ```
- Force a ping to use IPv6 or IPv4:
  ```cmd
  ping -6 ::1
  ping -4 www.example.com
  ```
- Check whether the IPv6 binding is on for an adapter:
  ```powershell
  Get-NetAdapterBinding -Name "Ethernet" -ComponentID ms_tcpip6
  ```
- Leave IPv6 **enabled** unless you have a specific, tested reason. Microsoft recommends against disabling it: some Windows components expect it, and the supported way to make Windows prefer IPv4 is to change the prefix policy, not to turn the protocol off. If you must change it, document it and test.

### Common mistakes
- Disabling IPv6 to "fix" a problem without finding the cause. The problem usually moves somewhere else.
- Using `::` twice in one address. It can replace only one run of zeros, otherwise the address is ambiguous.
- Forgetting the `%interface` zone ID when pinging a link-local address.
- Assuming a `fe80::` address is a configuration error. Every interface has one.
- Forgetting that firewalls and DNS records need IPv6 rules too: an AAAA record with no matching firewall rule looks like a flaky service.

### Key terms
- **IPv6**: the 128-bit version of the Internet Protocol.
- **Link-local address**: an automatic `fe80::/10` address valid on one network segment only.
- **SLAAC**: a method where hosts build their own IPv6 address from a router's advertised prefix.
- **Dual stack**: running IPv4 and IPv6 together on the same interface.
- **AAAA record**: the DNS record type that maps a name to an IPv6 address.

## Lesson 4: Gateways and routing

A host only knows how to reach its own subnet directly. Everything else goes to the **default gateway**, a router that forwards the traffic on. Windows decides where to send every packet using its **routing table**.

{{visual:windows-static-route}}

### Key ideas
- For each packet, Windows picks the route with the **longest matching prefix** (the most specific one). If nothing more specific matches, the **default route** `0.0.0.0/0` sends it to the gateway.
- A route has a destination prefix, a **next hop** (the router to hand the packet to, or "on-link" for the local subnet), an interface and a **metric**. When two routes tie on prefix length, the lower metric wins.
- The gateway must be on the same subnet as the host. A gateway of `10.20.30.1` is invalid for a host at `10.20.31.5/24`.
- Windows normally gives each adapter an **automatic metric** based on link speed, so a faster connection is preferred. You can set a fixed metric when you need to control which adapter is used.
- A server with two network cards normally gets **one** default gateway only. A second default gateway on another adapter produces unpredictable routing. Use static routes for the other network instead.
- A **static route** is a manual entry such as "reach `10.50.0.0/16` through the router at `10.20.30.254`".

### In practice
- Show the routing table:
  ```powershell
  Get-NetRoute -AddressFamily IPv4 | Sort-Object DestinationPrefix
  ```
  or the classic form: `route print -4`.
- Show only the default route:
  ```powershell
  Get-NetRoute -DestinationPrefix 0.0.0.0/0
  ```
- Add a static route that persists across restarts:
  ```powershell
  New-NetRoute -DestinationPrefix 10.50.0.0/16 -InterfaceAlias "Ethernet" -NextHop 10.20.30.254
  ```
  In cmd, the equivalent needs `-p` to be persistent: `route -p add 10.50.0.0 mask 255.255.0.0 10.20.30.254`.
- Remove a route: `Remove-NetRoute -DestinationPrefix 10.50.0.0/16 -Confirm:$false`.
- Trace the path to a destination and see where it stops:
  ```cmd
  tracert -d 8.8.8.8
  ```
  The first hop should be your gateway. If the trace dies at hop 1, the problem is on your side of the router.
- Test in order: ping the gateway, then a remote IP address, then a name. A ping to a remote IP address that works while a name fails points to DNS, not routing.

### Common mistakes
- Setting the wrong gateway, or a gateway outside the host's subnet.
- Leaving a default gateway on a second adapter, such as a storage or backup network, so the server sends Internet traffic the wrong way.
- Forgetting persistence. A route added with `route add` and no `-p` vanishes at restart.
- Believing "it pings" means the routing is right. Replies also need a route back to the sender.
- Changing the routing table on a remote server and cutting off your own connection.

### Key terms
- **Default gateway**: the router a host uses for any destination outside its own subnet.
- **Routing table**: the list of routes Windows uses to choose where to send each packet.
- **Next hop**: the next router on the path to a destination.
- **Metric**: a cost value used to choose between routes that match equally well.
- **Static route**: a route you add by hand.

## Lesson 5: Configure network adapters

A **network adapter** is the hardware or virtual device that connects a machine to a network. Configuring one means giving it an address, a gateway and DNS servers, either automatically from DHCP or by hand. Servers almost always use a fixed address, so you need to set it correctly and in a way you can repeat.

### Key ideas
- Windows names adapters `Ethernet`, `Ethernet 2`, `Wi-Fi` and so on. Give them clear names when a server has more than one, for example `Production` and `Backup`.
- An adapter is configured with **DHCP** (the address is leased from a server) or **static** (you type it). Servers, printers and network devices use static addresses so other devices can always find them. Workstations use DHCP.
- A static configuration needs four values: an IP address, a prefix length (mask), a default gateway and DNS servers. Missing the gateway or DNS is the most common reason a freshly configured server "half works".
- Settings live in the adapter's **properties** (open `ncpa.cpl`, the Network Connections window), in **Settings > Network & internet**, or in PowerShell with the `NetTCPIP` and `NetAdapter` cmdlets. PowerShell is the right choice on Server Core and when you must repeat a setup.
- The adapter's **driver** must be working (see Module 15). A device with a yellow triangle in Device Manager has no network.
- Disabling and enabling an adapter is a quick way to restart its network stack, but never do it over a remote session without a way back in.

### In practice
- List adapters and rename one:
  ```powershell
  Get-NetAdapter
  Rename-NetAdapter -Name "Ethernet" -NewName "Production"
  ```
- Give the file server `HQ-FS01` its fixed address, as the office plan specifies. If the adapter is currently on DHCP, switch that off first, otherwise the command can fail because an address and gateway already exist:
  ```powershell
  Set-NetIPInterface -InterfaceAlias "Production" -Dhcp Disabled
  Remove-NetRoute -InterfaceAlias "Production" -DestinationPrefix 0.0.0.0/0 -Confirm:$false
  New-NetIPAddress -InterfaceAlias "Production" -IPAddress 10.20.30.20 `
    -PrefixLength 24 -DefaultGateway 10.20.30.1
  ```
  (If no default route exists yet, `Remove-NetRoute` reports an error you can ignore.)
- Switch an adapter back to DHCP, and clear the fixed DNS servers:
  ```powershell
  Set-NetIPInterface -InterfaceAlias "Production" -Dhcp Enabled
  Set-DnsClientServerAddress -InterfaceAlias "Production" -ResetServerAddresses
  ```
  You may also need to remove the old fixed address with `Remove-NetIPAddress`.
- Check the result and confirm the machine can reach its gateway:
  ```powershell
  Get-NetIPConfiguration -InterfaceAlias "Production"
  Test-NetConnection 10.20.30.1
  ```
- With DHCP, `ipconfig /release` and `ipconfig /renew` give up and request a lease again.
- Use the settings in the GUI when you only need a single change: `ncpa.cpl`, right-click the adapter, **Properties**, **Internet Protocol Version 4 (TCP/IPv4)**, **Properties**.
- Before leaving any change, check that the new address is not already used: from another machine, `ping 10.20.30.20` should get no reply *before* you assign it.

### Common mistakes
- Entering the gateway but no DNS servers, so pinging IP addresses works and names fail.
- Typing an address that is already in use, which causes an IP conflict warning on both machines.
- Typing the gateway on the wrong adapter of a multi-homed server.
- Setting a static address inside the DHCP pool.
- Changing the address of a server you are connected to remotely, which drops your session. Prepare to reconnect on the new address.
- Leaving old fixed settings behind after switching to DHCP.

### Key terms
- **Network adapter**: the physical or virtual interface that connects a machine to a network.
- **DHCP**: a service that leases addresses and settings to clients automatically.
- **Static address**: an address you set by hand that does not change.
- **Interface alias**: the name Windows uses for an adapter, such as `Ethernet`.
- **Lease**: the time a DHCP client may use an address before it must renew it.

## Lesson 6: DNS client settings

Computers talk by IP address, people use names. The **DNS client** on every Windows machine turns a name such as `hq-fs01.contoso.local` into an address by asking the DNS servers set on its adapter. A wrong DNS setting breaks sign-in, file shares and almost everything else, even when the network itself is fine.

### Key ideas
- Each adapter has a **preferred** DNS server and optional **alternate** servers. The client asks the first one and tries the next only if it gets no answer. In a domain, list the domain's DNS servers (usually the domain controllers), not a public resolver.
- The **DNS suffix** is the domain name added to a short name. With the suffix `contoso.local`, typing `hq-fs01` searches for `hq-fs01.contoso.local`. The **suffix search list** gives several suffixes to try in order.
- The client keeps a **DNS cache** of recent answers, including failed lookups. A cached wrong or outdated answer can keep a problem alive after the record is fixed.
- A **hosts file** at `C:\Windows\System32\drivers\etc\hosts` maps names to addresses and is checked before DNS. It is a common hidden cause of "this one machine goes to the wrong place".
- Common record types: **A** (name to IPv4), **AAAA** (name to IPv6), **CNAME** (alias), **MX** (mail) and **PTR** (address to name, used for reverse lookups).
- DHCP can hand out the DNS servers with the address, so most workstations need no manual DNS setting.

### In practice
- Set the two DNS servers from the office plan on the server's adapter:
  ```powershell
  Set-DnsClientServerAddress -InterfaceAlias "Production" `
    -ServerAddresses 10.20.30.10, 10.20.30.11
  ```
- Check what an adapter uses now:
  ```powershell
  Get-DnsClientServerAddress -AddressFamily IPv4
  ```
- Test a lookup against a specific server, which separates a client problem from a server problem:
  ```powershell
  Resolve-DnsName hq-fs01.contoso.local -Server 10.20.30.10
  Resolve-DnsName contoso.local -Type MX
  ```
  The older tool is `nslookup hq-fs01.contoso.local 10.20.30.10`.
- Inspect and clear the cache:
  ```powershell
  Get-DnsClientCache
  Clear-DnsClientCache
  ```
  The classic commands are `ipconfig /displaydns` and `ipconfig /flushdns`.
- Set the suffix search list for the whole machine:
  ```powershell
  Set-DnsClientGlobalSetting -SuffixSearchList @("contoso.local")
  ```
- Work out where a name problem is: if `ping 10.20.30.20` works and `ping hq-fs01` fails, the network is fine and the problem is name resolution. Check the DNS servers, the suffix, the hosts file and the cache, in that order.

### Common mistakes
- Pointing a domain-joined computer at a public DNS server such as an ISP's resolver. It cannot find the domain's records, and domain sign-in fails.
- Setting the DNS servers on the wrong adapter, or on only one of two adapters.
- Forgetting to flush the cache after fixing a record.
- Editing the hosts file for a quick fix and forgetting about it.
- Listing a DNS server that is down as the only entry. Add an alternate where one exists.
- Reading a successful `nslookup` as proof the client works: `nslookup` bypasses the hosts file and parts of the client resolver, while applications do not. Compare it with `Resolve-DnsName` and a real connection attempt.

### Key terms
- **DNS client**: the Windows service that resolves names to addresses.
- **DNS suffix**: the domain name appended to a short host name.
- **DNS cache**: the local store of recent DNS answers.
- **Hosts file**: a local text file of name-to-address entries checked before DNS.
- **A record / AAAA record**: DNS records that map a name to an IPv4 or IPv6 address.

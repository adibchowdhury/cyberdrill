# Module 34: Advanced Networking: Bonding, VLANs, Bridges and nftables

Production servers rarely have one plain network port. This module covers joining NICs into a bond for resilience, carrying several networks over one cable with VLANs, connecting virtual machines with bridges, steering traffic with policy routing, filtering and translating it with nftables, and tuning the kernel's network stack.

## Lesson 1: Bonding modes and teaming status

A server with one network card depends on four things staying healthy: the card, the cable, the switch port and the switch. If any of them fails, the server vanishes from the network, and so does every service on it. **Bonding** is the Linux answer. It combines two or more network interfaces into one logical interface, so the server survives a failed link and, in some modes, uses both links at once. By the end of this lesson you will be able to choose a bonding mode, build a bond, read its status and prove that failover works.

### What a bond is

Picture a database server called `db01` with two network cards, `ens33` and `ens34`, each cabled to a switch. Without bonding you would give each card its own address and clients would have to know both. With bonding you create a new interface called `bond0`, make the two cards its members, and put the IP address `192.168.10.30` on `bond0` alone. Applications and clients only ever see `bond0`. Which physical card carries a given packet is the driver's business.

The member cards are called **ports** in this lesson; the kernel documentation and older text often call them slaves, and you will see that word in command names and in `/proc` output. Whichever word you meet, it means a physical interface that belongs to a bond.

{{visual:bond-failover}}

Follow the diagram from the healthy state to the failure: traffic flows through one port, the link goes down, and the bond moves the traffic to the other port without the address or the applications changing.

### Choosing a mode

The **mode** decides how traffic is shared between ports and what happens when one fails. Seven modes exist, numbered 0 to 6, and two of them cover almost every real server.

`active-backup` (mode 1) keeps one port carrying all traffic while the other waits. If the active port fails, the waiting one takes over. This mode needs nothing special from the switch, so the two ports can even go to two different switches. That is why it is the safe default, and it is what you would choose for `db01`. The cost is that you pay for a second port that normally carries nothing.

`802.3ad` (mode 4), also called **LACP** after the Link Aggregation Control Protocol, uses both ports at once. The server and the switch exchange messages to agree which ports form one aggregated link, so the switch ports must be configured as an LACP group (often called a port-channel) as well. Traffic is spread by a hash of addresses and ports, which means any one conversation stays on one link. A single file transfer therefore never exceeds the speed of one port, but many clients together can use both.

The remaining modes serve special cases. `balance-rr` (0) sends packets round-robin and can deliver them out of order, which TCP handles badly. `balance-xor` (2), `broadcast` (3), `balance-tlb` (5) and `balance-alb` (6) are rarely used on new servers. When in doubt, use `active-backup`; use `802.3ad` only when you control the switch configuration.

### Noticing that a link has failed

A bond can only react to a failure it notices. The option `miimon` sets how often, in milliseconds, the driver checks the link state of each port. `miimon=100` means ten checks a second, so a dead cable is noticed within about a tenth of a second. A value of zero turns link monitoring off. Set it explicitly in your configuration rather than relying on a default, so that anyone reading the configuration can see the failure detection is on. Without it, a port whose cable is pulled may look healthy to the bond, and traffic keeps being sent into a dead link.

### Reading the bond's status

The kernel publishes everything about a bond in a text file, `/proc/net/bonding/bond0`. It shows the mode, which port is currently active in `active-backup`, and for each port the link state (`MII Status: up` or `down`) and a count of how many times it has failed. For LACP it also shows the partner, meaning the switch at the other end. A partner address of all zeros means negotiation has not happened, which usually means the switch is not configured for LACP. The status file is the first thing to read in any bonding problem.

On Red Hat family systems you may meet **teaming** (`teamd`), an alternative design. Red Hat has deprecated it in favour of bonding, so build new systems with bonding and use `teamdctl team0 state` only to inspect a team that already exists.

### In practice

- Create an active-backup bond with NetworkManager, add two ports, and give it an address:

```bash
sudo nmcli connection add type bond con-name bond0 ifname bond0 \
  bond.options "mode=active-backup,miimon=100" \
  ipv4.method manual ipv4.addresses 192.168.10.30/24 ipv4.gateway 192.168.10.1
sudo nmcli connection add type ethernet slave-type bond con-name bond0-port1 ifname ens33 master bond0
sudo nmcli connection add type ethernet slave-type bond con-name bond0-port2 ifname ens34 master bond0
sudo nmcli connection up bond0
```

The first command creates the bond and its address; the next two attach each card as a port; the last brings it up. The `slave-type` and `master` keywords are the older names. The RHEL 9 documentation writes the same commands as `type ethernet port-type bond ... controller bond0`, so use the form your NetworkManager version documents.

- Read the status:

```bash
cat /proc/net/bonding/bond0
ip -br link show master bond0
```

Look for `Bonding Mode: fault-tolerance (active-backup)`, `Currently Active Slave:`, and `MII Status: up` for each port.

- Prove failover, with a ping running so you can see whether packets are lost:

```bash
ping 192.168.10.1 &
sudo ip link set ens33 down
grep -E 'Currently Active|MII Status' /proc/net/bonding/bond0
sudo ip link set ens33 up
```

The active port should change to `ens34`, and the ping should lose at most a packet or two. Pulling the cable, or disabling the switch port, is a more honest test than `ip link set`.

- For LACP, change the option to `mode=802.3ad,miimon=100,lacp_rate=fast`, match it on the switch, then confirm the `Partner Mac Address` is not `00:00:00:00:00:00`.

### Common mistakes

- Using LACP on the server with no matching port-channel on the switch, so the links never aggregate.
- Leaving out `miimon`, so failures are not noticed.
- Configuring an address on a port as well as on the bond.
- Expecting 2 Gbit/s for a single TCP stream with LACP. Hashing keeps one flow on one link.
- Putting both ports on the same switch and believing the bond protects against a switch failure.

### Key ideas

- A bond joins several NICs into one interface that carries the IP address.
- `active-backup` needs no switch support and is the safe default; `802.3ad` uses both links and needs a matching switch configuration.
- LACP spreads conversations, not single flows.
- `miimon` makes the driver notice failed links.
- `/proc/net/bonding/bond0` is where to read mode, active port and link state.
- Test failover by really taking a link down.

### Key terms

- **Bond**: a logical interface made of several NICs.
- **Port (slave)**: a physical interface that belongs to a bond.
- **active-backup**: a mode where one port works and the other waits.
- **LACP (802.3ad)**: the standard protocol that negotiates link aggregation with the switch.
- **miimon**: the interval at which the driver checks link state.

## Lesson 2: VLAN subinterfaces and Linux bridges

One cable and one network card often need to serve several separate networks, and virtual machines on a server need to appear on the real network as if they were physical computers. Two features solve these problems. A **VLAN** splits one physical network into separate broadcast domains, and a **bridge** acts like a virtual switch inside the server. After this lesson you will be able to create a VLAN interface, build a bridge for virtual machines, and avoid the lockout that bridging a remote server invites.

### Why VLANs exist

A **broadcast domain** is the set of devices that receive each other's broadcast messages, in practice everything on one switch network. Companies split networks for security and tidiness: staff computers, servers and phones each get their own. The old way was a separate switch and a separate cable for each. A **VLAN**, a virtual LAN, does it with one set of equipment. The standard, **802.1Q**, inserts a small tag into each Ethernet frame holding a VLAN number from 1 to 4094. Switches use the number to keep VLANs apart.

A switch port in **access** mode belongs to one VLAN and carries its frames without tags, which is how an ordinary desktop is connected. A port in **trunk** mode carries several VLANs at once with tags, which is how a switch connects to another switch or to a server that needs several networks.

### VLAN interfaces on Linux

For a server to use a trunk, Linux creates a **subinterface** for each VLAN on top of the physical card. By convention VLAN 20 on `ens33` is called `ens33.20`. Frames sent through it are tagged 20 on their way out, and only frames tagged 20 are delivered to it on the way in. The subinterface has its own IP address and routes, like a physical card; for example `10.20.0.5/24` for the server's address on VLAN 20. The parent `ens33` must be up but usually needs no address of its own. The same pattern works on a bond: a VLAN on `bond0` is `bond0.20`.

For this to work, the switch port must be a trunk that allows VLAN 20. If it is an access port, or does not allow that VLAN, nothing works and the server reports no error: the frames simply never arrive. When a new VLAN interface cannot reach anything, check the switch port first. A VLAN interface also cannot have a larger MTU than its parent, because the parent carries the frames.

### What a bridge does

A **bridge**, such as `br0`, joins interfaces at layer 2, the Ethernet layer. Like a small switch, it learns which MAC address lives behind which port and forwards frames only where needed. Its main use is virtualisation. A virtual machine has a virtual network card; attach that card to `br0` together with the physical `ens33`, and the VM sits on the real network with its own MAC and IP address, as though it were plugged into the same switch as the host.

There is one rule you must remember: when a physical card joins a bridge, **the IP address moves to the bridge**. The card becomes a plain port with no address, and the host reaches the network through `br0`. Leaving the address on the card breaks networking.

Bridges can run the **spanning tree protocol** (STP), which detects loops and blocks a port to stop frames circulating forever. NetworkManager turns STP on for bridges it creates, and a new port then waits some seconds, listening and learning, before it forwards. That delay surprises people who expect an instant link. If a virtual machine cannot get a DHCP address in its first seconds after starting, this delay is the first thing to suspect. Turn STP off only when you are sure no loop is possible.

### Looking at what you built

Three commands show the structure. `bridge link` lists bridge ports and their state, so you can see that `ens33` is a port of `br0` and whether it is forwarding yet. `bridge vlan show` lists VLAN membership on bridge ports, which matters when one bridge carries several VLANs. `ip -d link show ens33.20` prints details, including the VLAN id the interface carries; if the id differs from the number in the name, the name is misleading and the interface is carrying the wrong network. Use these before and after every change, and keep a note of the result, so that you can tell what you broke.

### In practice

- Create VLAN 20 with an address, then check that the id is right:

```bash
sudo nmcli connection add type vlan con-name vlan20 ifname ens33.20 dev ens33 id 20 \
  ipv4.method manual ipv4.addresses 10.20.0.5/24
ip -d link show ens33.20
```

- The same with iproute2, which is lost at reboot and is useful for testing:

```bash
sudo ip link add link ens33 name ens33.20 type vlan id 20
sudo ip address add 10.20.0.5/24 dev ens33.20
sudo ip link set ens33.20 up
```

- Build a bridge for virtual machines and move the card into it:

```bash
sudo nmcli connection add type bridge con-name br0 ifname br0 \
  ipv4.method manual ipv4.addresses 192.168.10.30/24 ipv4.gateway 192.168.10.1
sudo nmcli connection add type bridge-slave con-name br0-port1 ifname ens33 master br0
sudo nmcli connection up br0
bridge link
```

- Do this at the console or with out-of-band access. Moving the address from the card to a bridge over SSH drops your own session, and if anything is wrong you cannot get back in.

### Common mistakes

- Creating a VLAN interface when the switch port is an access port or does not allow that VLAN, so nothing works and nothing reports an error.
- Leaving the address on the physical NIC after adding it to a bridge.
- Creating a loop between two bridge ports with no STP.
- Forgetting that a VLAN interface has its own MTU limit: the parent's MTU is the ceiling.
- Changing a remote server's only interface over SSH with no rollback.

### Key ideas

- A VLAN tag (1 to 4094) separates networks that share cables and switches.
- Trunk ports carry tagged VLANs; access ports carry one untagged VLAN.
- A Linux VLAN is a subinterface such as `ens33.20` with its own address.
- A bridge is a software switch; virtual machines attach to it to join the real LAN.
- The IP address belongs on the bridge, not on the card inside it.
- STP prevents loops but delays a new port.

### Key terms

- **VLAN**: a virtual LAN, a separate layer 2 network identified by a tag.
- **802.1Q**: the standard for VLAN tagging.
- **Trunk**: a switch port that carries multiple tagged VLANs.
- **Bridge**: a software switch that joins interfaces at layer 2.
- **STP**: spanning tree protocol, which prevents switching loops.

## Lesson 3: Policy routing with ip rule and multiple tables

Normal routing looks only at the destination address: to reach `8.8.8.8`, take the default route. That is fine for a host with one network connection. It fails for a server with two, because replies can leave by the wrong door. **Policy routing** can also look at the source address and other fields, and this lesson shows how to use it to fix the commonest multi-network problem. You will be able to read a routing policy, add a second routing table and test which route a packet would take.

### The problem: replies leave the wrong way

Take a server with two network cards. `ens33` is `192.168.10.30` on the main network with gateway `192.168.10.1`. `ens34` is `192.168.20.5` on a second network, such as a different internet link, with gateway `192.168.20.1`. The server has one default route, and it points at `192.168.10.1`.

A client at `203.0.113.9` sends a request to `192.168.20.5`, and it arrives on `ens34`. The server now builds the reply. Its routing table has just one default route, so the reply leaves through `ens33` with the source address `192.168.20.5`. The first gateway or a firewall sees a packet claiming to come from a network that is not behind that interface and drops it. The client never gets an answer. This is **asymmetric routing**: the request came in one way and the reply went out another. It looks like a firewall fault, and it is a routing one.

### Several tables and the rules that choose them

Linux does not have one routing table but many. `ip route` shows the usual one, called `main`. There are 252 others you can number from 1 to 252, plus the special `default` (253), `main` (254) and `local` (255). The file `/etc/iproute2/rt_tables`, or a copy under `/usr/share/iproute2/` on newer distributions, gives numbers friendly names, and you can add your own, such as `100 isp2`.

Which table is searched is decided by the **routing policy database**, a list of rules shown by `ip rule show`. The kernel reads them in order of priority, lowest number first, and the first rule whose conditions match and whose table contains a route wins. Three rules exist already: priority 0 sends everything to `local`, priority 32766 to `main`, and 32767 to `default`. Your own rules take priorities between 1 and 32765, so they come before `main`. You can see the effect with `ip route get`: it asks the kernel which route a packet would use and prints the table and interface chosen. A rule can match `from` (source address), `to`, `iif` (incoming interface), `fwmark` (a mark set by the firewall) or `tos`, and says which table to use.

### The fix

The cure for our server has two parts. First, build a table called `isp2` that has its own routes: one for the connected network `192.168.20.0/24` and a default route through `192.168.20.1`. Second, add a rule: "traffic whose source is `192.168.20.5` uses table `isp2`." Now a reply from that address consults `isp2`, leaves through `ens34`, and returns by the path the request used. Everything else still uses `main`.

Two details cause most failures. The new table needs its own connected-network route as well as a default route, or the gateway is unreachable. And the rule needs a priority below 32766, or `main` is consulted first and your rule is never reached.

### Reverse path filtering

The kernel has another check that looks like a routing fault. With `rp_filter` on, it drops a packet that arrives on an interface which is not the one it would use to reach the packet's source. Mode 1, strict, drops asymmetric traffic; mode 2, loose, only requires that the source is reachable by some interface. Strict mode is good protection against forged addresses, but on a multi-homed server it can discard legitimate traffic. Check it with `sysctl net.ipv4.conf.all.rp_filter`, and when packets seem to vanish with no firewall rule responsible, suspect it. The setting exists per interface as well as under `all`, and the kernel uses the larger of the two values, so check both before deciding it is not the cause.

### Making it permanent

Routes and rules added with `ip` disappear at reboot. NetworkManager can store them in the connection (`ipv4.route-table` and `ipv4.routing-rules`), and netplan has `routing-policy:` and a `table:` key for routes. Use whichever your distribution uses, and check its documentation for the exact keys. After a reboot, repeat `ip rule show` and `ip route show table isp2`: if the rule and the routes are missing, they were never stored in the permanent configuration. This is the most common reason a fix that worked yesterday has stopped working today.

### In practice

- Show the current rules and tables:

```bash
ip rule show
ip route show table main
```

The default output lists the three built-in rules with their priorities.

- Send traffic from the second interface's address out through its own gateway:

```bash
echo "100 isp2" | sudo tee -a /etc/iproute2/rt_tables
sudo ip route add 192.168.20.0/24 dev ens34 src 192.168.20.5 table isp2
sudo ip route add default via 192.168.20.1 dev ens34 table isp2
sudo ip rule add from 192.168.20.5/32 table isp2 priority 100
```

- Test it, from the second address and from the first:

```bash
ip route get 8.8.8.8 from 192.168.20.5
ip route get 8.8.8.8
ip route show table isp2
```

The first should say `dev ens34` and the second should still use the main table's default route.

- Persist with NetworkManager (set the table, then the rule, then reapply):

```bash
sudo nmcli connection modify ens34 ipv4.route-table 100 \
  +ipv4.routes "0.0.0.0/0 192.168.20.1 table=100" \
  +ipv4.routing-rules "priority 100 from 192.168.20.5 table 100"
sudo nmcli connection up ens34
```

### Common mistakes

- Adding a route to a table but no rule that selects the table.
- Forgetting the connected-network route in the new table, so the gateway is unreachable.
- Using a rule priority that is higher than `main`'s 32766, so it is never reached.
- Not noticing `rp_filter` drops, which look like a firewall problem.
- Adding rules with `ip` and expecting them after a reboot.

### Key ideas

- Linux keeps several routing tables; `ip route` shows `main`.
- `ip rule` picks the table, lowest priority number first.
- Replies leaving by the wrong interface are asymmetric routing.
- The fix is a second table plus a `from` rule for the second address.
- `ip route get ... from ...` tests the choice without sending traffic.
- `rp_filter` can drop asymmetric packets; manual `ip` changes are not saved.

### Key terms

- **Routing table**: a list of routes. Linux supports many.
- **Routing policy rule**: a rule that chooses which table to use for a packet.
- **Asymmetric routing**: a reply leaving by a different path than the request arrived on.
- **rp_filter**: reverse path filtering, which drops packets with an unexpected input interface.
- **Multi-homed**: a host with more than one network connection.

## Lesson 4: nftables in depth: tables, chains, sets and NAT

A server on the internet needs rules about which traffic it accepts, and a server that shares a connection needs to rewrite addresses. **nftables** is the modern Linux framework for both. It replaces iptables, ip6tables, arptables and ebtables with one tool, `nft`, and one syntax, and firewalld and ufw use it underneath on current systems. In this lesson you will learn how a ruleset is organised, write a small host firewall that uses a set, set up address translation, and avoid locking yourself out.

### Tables, chains and rules

An nftables ruleset has three levels. A **rule** is one test and one action, such as "TCP destination port 22: accept". A **chain** is an ordered list of rules. A **table** holds chains and has an address family that says what kind of traffic it sees: `ip` (IPv4), `ip6`, `inet` (IPv4 and IPv6 together), `arp`, `bridge` or `netdev`. For ordinary filtering use `inet`, which saves writing everything twice.

Chains come in two kinds. A **base chain** is attached to a **hook**, a point in the path a packet takes through the kernel: `prerouting` (just after arrival), `input` (for packets addressed to this machine), `forward` (for packets passing through), `output` (from this machine) and `postrouting` (just before leaving). It is declared with a type, a hook and a priority, for example `type filter hook input priority filter; policy drop;`. A **regular chain** has no hook and runs only when another rule jumps to it with `jump` or `goto`.

### Verdicts and the default policy

Rules in a chain are tested in order, from the first line down, and the order you write them is the order they run. A terminal verdict such as `accept` or `drop` ends the evaluation of that chain. A packet that matches nothing gets the chain's **policy**. With `policy drop` on the input chain, everything not allowed explicitly is refused, which is the secure way to build a firewall: you list what is permitted instead of guessing what is dangerous.

That makes the order of the first rules vital. Before anything else, accept traffic that belongs to connections already allowed (`ct state established,related accept`) and traffic on the loopback interface. Without them the server cannot receive replies to its own requests. Also allow SSH before you load a `policy drop` ruleset on a remote machine, or your session ends and you cannot reconnect.

### Sets

Imagine blocking forty addresses. Forty separate rules are slow to read and slow to maintain. A **set** holds many values and is matched in one rule: `ip saddr @blocked drop`. A set has a type, such as `ipv4_addr` or `inet_service`; `flags interval` lets it hold ranges and prefixes like `203.0.113.0/24`; and `timeout` lets entries expire by themselves. You can add and delete elements on a running system without reloading the rules, which is how scripts and tools feed blocklists into the firewall.

### NAT

**Network address translation** rewrites addresses in passing packets. Rules for it live in chains of type `nat`. **Masquerade**, on the `postrouting` hook, replaces the private source address of clients with the server's own outgoing address, so machines on `10.0.0.0/24` can reach the internet through the server. **DNAT**, on the `prerouting` hook, rewrites the destination, so a connection to a public port is delivered to a machine inside. NAT through a server also requires the kernel to forward packets at all: `net.ipv4.ip_forward=1`. Without it the rules load but nothing is forwarded, and clients see timeouts that look like a broken internet link. Because masquerade works out the translation at the moment a connection starts, the server remembers each translated flow in the conntrack table, so replies find their way back to the right client; the next lesson looks at that table.

### Saving and checking rules

`nft list ruleset` shows everything loaded. `nft -c -f file` checks a file without applying it, so run it before loading. Rules loaded by hand live only in memory. To keep them, save them in `/etc/nftables.conf` on Debian and Ubuntu, or `/etc/sysconfig/nftables.conf` on Red Hat family systems, and enable the `nftables` service so they are loaded at boot.

If the machine also runs firewalld or ufw, do not edit nftables by hand. They own their tables and will overwrite or conflict with yours. Docker and Kubernetes add rules too, so `nft flush ruleset`, which deletes all of them, is a command to avoid on such machines.

### In practice

- A small host firewall with a set, in `/etc/nftables.conf`:

```text
table inet filter {
  set blocked {
    type ipv4_addr
    flags interval
    elements = { 203.0.113.0/24 }
  }

  chain input {
    type filter hook input priority filter; policy drop;
    ct state established,related accept
    iif "lo" accept
    ip saddr @blocked drop
    tcp dport 22 accept
    tcp dport { 80, 443 } accept
    icmp type echo-request accept
  }
}
```

Read it top to bottom: replies and loopback pass, the blocklist is dropped, SSH and web ports are allowed, ping is allowed, and everything else falls to the drop policy.

- Check, load, and view it:

```bash
sudo nft -c -f /etc/nftables.conf
sudo nft -f /etc/nftables.conf
sudo nft list ruleset
```

- Add and remove a set element on the running system:

```bash
sudo nft add element inet filter blocked { 198.51.100.7 }
sudo nft delete element inet filter blocked { 198.51.100.7 }
```

- Share a connection with masquerade:

```bash
sudo sysctl -w net.ipv4.ip_forward=1
sudo nft add table ip nat
sudo nft add chain ip nat postrouting '{ type nat hook postrouting priority srcnat; }'
sudo nft add rule ip nat postrouting oifname "ens33" masquerade
```

- Enable at boot:

```bash
sudo systemctl enable --now nftables
```

### Common mistakes

- Setting `policy drop` without allowing established connections or your own SSH session, and locking yourself out.
- Running `nft flush ruleset` on a machine managed by firewalld, Docker or Kubernetes, which removes their rules too.
- Loading rules at runtime and never saving them, so they vanish at reboot.
- Forgetting `ip_forward`, so NAT rules exist but forwarding does not happen.
- Mixing iptables-legacy and nftables rules on one machine and getting surprising results.
- Using the `ip` family for a rule intended to cover IPv6 as well.

### Key ideas

- A ruleset is tables containing chains containing rules.
- Base chains attach to hooks; the policy handles unmatched packets.
- Accept established traffic, loopback and SSH before a `policy drop` goes live.
- Sets match many addresses or ports in one rule and can change at runtime.
- Masquerade and DNAT are NAT chains and need `ip_forward`.
- Check with `nft -c -f`, save in the distribution's file, and do not fight firewalld or ufw.

### Key terms

- **nftables**: the Linux kernel's packet filtering and NAT framework.
- **Table, chain, rule**: the three levels of an nftables ruleset.
- **Hook**: the point in the packet path where a base chain runs.
- **Set**: a collection of addresses, ports or other values matched in one rule.
- **Masquerade**: source NAT that uses the outgoing interface's address.

## Lesson 5: Kernel network tuning, conntrack and ss -tin

When a busy server drops connections or transfers are slow, the answer is often in the kernel's counters and limits. The skill is to read those numbers before changing anything, so that you fix the real bottleneck instead of copying a tuning list from the internet. In this lesson you will learn what the main network limits are, how connection tracking can fill up, how `ss -tin` shows the health of one connection, and how to change a setting and keep it.

### Reading and changing kernel settings

The kernel exposes its parameters under `/proc/sys`, and `sysctl` reads and writes them. `sysctl net.core.somaxconn` prints one value. `sudo sysctl -w net.core.somaxconn=4096` changes it immediately, but only until reboot. To keep a change, put it in a file under `/etc/sysctl.d/`, such as `/etc/sysctl.d/90-network.conf`, and apply every such file with `sudo sysctl --system`. Always note the old value before changing it, so you can go back. A file in `/etc/sysctl.d/` is read in name order and a later file can override an earlier one, which is why the numeric prefix such as `90-` matters, and `sysctl -a | grep name` shows the value actually in force, whichever file set it. Some network settings, such as the conntrack ones, exist only once the module that provides them is loaded, so a setting that is rejected at boot may simply have been applied too early.

### The limits that matter on a busy server

`net.core.somaxconn` caps the length of a listening socket's **accept queue**, the connections that have finished the handshake and wait for the application to call `accept`. If the queue is full, new connections are dropped or refused. The application must also request a large backlog in its own configuration; raising the kernel limit alone does nothing for a program that asks for 128. The kernel default is 4096 since Linux 5.4 and was 128 before.

`net.ipv4.ip_local_port_range` gives the source ports used for outgoing connections, by default 32768 to 60999. A proxy or load balancer making thousands of connections to one backend can use them all and then fail to connect.

The socket buffer settings, `net.core.rmem_max` and `wmem_max` and the three-value `net.ipv4.tcp_rmem` and `tcp_wmem` (minimum, default, maximum), limit how much data can be in flight. They matter on long, fast links, where a small buffer holds throughput down. `net.ipv4.tcp_congestion_control` selects the algorithm that decides how fast to send; `reno` is always available. The default is chosen when the kernel is built, and `cubic` is the usual choice on common distributions, so check yours with `sysctl net.ipv4.tcp_congestion_control`. `bbr` is available only if the kernel provides it.

### Connection tracking

Stateful firewalls and NAT need to remember each connection, so the kernel keeps a **conntrack** table with one entry per flow. The table has a limit, `net.netfilter.nf_conntrack_max`, and `nf_conntrack_count` shows how full it is. The kernel adds each entry to its lookup table twice, once for the original direction and once for the reply direction, but the limit counts entries, not directions. When the table fills, the kernel logs `nf_conntrack: table full, dropping packet`, new connections fail, and connections already tracked keep working. That pattern, old sessions fine and new ones failing, is the signature to recognise.

The `conntrack` tool, from the `conntrack` or `conntrack-tools` package, lists entries with `conntrack -L`, counts them with `conntrack -C` and prints statistics with `conntrack -S`. Rising `drop` or `insert_failed` counters mean the table is under pressure. Raising the limit costs memory, so first ask why there are so many flows: a scan, a misbehaving client or a short-lived flood is a different problem from genuine load.

### Looking at one connection with ss

`ss` shows socket state. `ss -s` gives a summary of counts. Adding `-tin` (TCP, internal information, numeric) shows detail for each connection: `rtt`, the round-trip time; `cwnd`, the **congestion window**, which is how much data TCP allows in flight; `retrans`, how many segments had to be sent again; and `send`, the estimated rate. A high `retrans` count means packets are being lost on the path. A small `cwnd` usually follows losses, because TCP slows down when it sees them.

For a listening socket, the columns mean something different. `ss -ltn` shows `Recv-Q`, the current length of the accept queue, and `Send-Q`, its maximum. A `Recv-Q` close to `Send-Q` means the application is not accepting fast enough.

### Looking beyond the sockets

Retransmissions are not always the network's fault. `ip -s link show ens33` prints errors, drops and overruns for the card. `ethtool -S ens33` shows driver counters. `nstat -az TcpExtListenOverflows TcpExtListenDrops` counts accept queue overflows. A bad cable or an overloaded application can look like a network problem, so check these before blaming the path.

Change one thing at a time, measure again, and keep notes. Tuning lists copied from the internet are written for other workloads, and some settings reduce reliability.

### In practice

- Look before you change:

```bash
sysctl net.core.somaxconn net.ipv4.ip_local_port_range net.ipv4.tcp_congestion_control
ss -s
ip -s link show ens33
```

- Check the conntrack table's headroom:

```bash
cat /proc/sys/net/netfilter/nf_conntrack_count
cat /proc/sys/net/netfilter/nf_conntrack_max
sudo conntrack -S
sudo dmesg | grep -i conntrack
```

Count close to max, or a `table full` message, means the limit is the problem.

- Raise the limit persistently once you have evidence:

```bash
echo 'net.netfilter.nf_conntrack_max = 262144' | sudo tee /etc/sysctl.d/90-conntrack.conf
sudo sysctl --system
```

- Inspect established TCP connections to a service port:

```bash
ss -tin state established '( sport = :443 )'
```

Look for high `retrans:` values and low `cwnd`.

- Find listen queue overflows:

```bash
nstat -az TcpExtListenOverflows TcpExtListenDrops
ss -ltn
```

### Common mistakes

- Increasing limits with no measurement to show they were the problem.
- Setting a value with `sysctl -w` and never putting it in `/etc/sysctl.d/`.
- Raising `nf_conntrack_max` without enough memory, or without asking why there are so many flows.
- Blaming the network for retransmissions caused by an overloaded application or a faulty NIC or cable. Check interface errors too.
- Forgetting that the application must also request a larger backlog or buffer.

### Key ideas

- `sysctl -w` changes a setting until reboot; `/etc/sysctl.d/` plus `sysctl --system` keeps it.
- A full accept queue drops new connections; the application must ask for a big enough backlog.
- A full conntrack table breaks new connections while old ones work.
- `ss -tin` shows `rtt`, `cwnd` and `retrans` per connection; `ss -ltn` shows queue lengths.
- Check interface errors and application load before blaming the network.
- Change one setting at a time and measure.

### Key terms

- **sysctl**: the interface for reading and setting kernel parameters.
- **conntrack**: the kernel's connection tracking table.
- **Accept queue**: connections that completed the handshake and wait for the application to accept them.
- **Congestion window (cwnd)**: how much data TCP allows in flight.
- **Retransmission**: a TCP segment sent again because it was lost or not acknowledged.

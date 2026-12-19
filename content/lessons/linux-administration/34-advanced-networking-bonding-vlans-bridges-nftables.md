# Module 34: Advanced Networking: Bonding, VLANs, Bridges and nftables

Production servers rarely have one plain network port. This module covers joining NICs into a bond for resilience, carrying several networks over one cable with VLANs, connecting virtual machines with bridges, steering traffic with policy routing, filtering and translating it with nftables, and tuning the kernel's network stack.

## Lesson 1: Bonding modes and teaming status

A single NIC, cable or switch port is a single point of failure. **Bonding** combines two or more network interfaces into one logical interface so the server survives a failed link, and in some modes uses both links at once.

{{visual:bond-failover}}

### Key ideas
- The Linux **bonding** driver creates an interface such as `bond0` made of **ports** (older text calls them slaves). Applications and IP addresses use `bond0` and never see the individual NICs.
- The **mode** decides how traffic is spread and how failure is handled:
  - `active-backup` (mode 1): one port carries traffic and another waits. On failure, the standby takes over. It needs no switch configuration, so it is the safest default and what a database server on two ordinary switch ports uses.
  - `802.3ad` (mode 4, **LACP**): both ports carry traffic, spread by a hash of addresses and ports. The switch ports must be configured as an LACP port-channel too. One conversation still uses one link.
  - `balance-rr` (mode 0), `balance-xor` (2), `broadcast` (3), `balance-tlb` (5) and `balance-alb` (6) exist for special cases. Round-robin can reorder packets, so it is rarely right for TCP.
- `miimon=100` makes the driver check link state every 100 ms. Without link monitoring, a failed port may never be detected.
- The kernel reports everything in `/proc/net/bonding/bond0`: the mode, the currently active port in active-backup, each port's link status and its failure count, and for LACP the partner's details.
- **Teaming** (`teamd`) was an alternative bonding design on RHEL-family systems. Red Hat deprecated it and recommends bonding, so build new configurations with bonding. Use `teamdctl team0 state` only to read an existing team.
- Test failover by taking one link down, ideally from the switch side or by pulling a cable. `ip link set ens34 down` also works for a test, and the bond should switch ports within the miimon interval.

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

- Read the status:

```bash
cat /proc/net/bonding/bond0
ip -br link show master bond0
```

Look for `Bonding Mode: fault-tolerance (active-backup)`, `Currently Active Slave:`, and `MII Status: up` for each port.

- Prove failover:

```bash
ping 192.168.10.1 &
sudo ip link set ens33 down
grep -E 'Currently Active|MII Status' /proc/net/bonding/bond0
sudo ip link set ens33 up
```

- For LACP, change the option and match the switch (`mode=802.3ad,miimon=100,lacp_rate=fast`), then confirm the `Partner Mac Address` is not `00:00:00:00:00:00`.

### Common mistakes
- Using LACP on the server with no matching port-channel on the switch, so the links never aggregate.
- Leaving out `miimon`, so failures are not noticed.
- Configuring an address on a port as well as on the bond.
- Expecting 2 Gbit/s for a single TCP stream with LACP. Hashing keeps one flow on one link.
- Putting both ports on the same switch and believing the bond protects against a switch failure.

### Key terms
- **Bond**: a logical interface made of several NICs.
- **Port (slave)**: a physical interface that belongs to a bond.
- **active-backup**: a mode where one port works and the other waits.
- **LACP (802.3ad)**: the standard protocol that negotiates link aggregation with the switch.
- **miimon**: the interval at which the driver checks link state.

## Lesson 2: VLAN subinterfaces and Linux bridges

A **VLAN** splits one physical network into separate broadcast domains, and a **bridge** acts like a virtual switch inside the server.

### Key ideas
- An 802.1Q **VLAN** tags each Ethernet frame with a number from 1 to 4094. A switch port in **trunk** mode carries several tagged VLANs, and a port in **access** mode carries one untagged VLAN.
- On Linux, a VLAN is a subinterface of a parent, named by convention `ens33.20` for VLAN 20. The parent interface must be up, and the switch port must be a trunk that allows that VLAN.
- The VLAN interface gets its own IP address and routes, exactly like a physical NIC. The parent usually needs no address.
- A **bridge** such as `br0` joins interfaces at layer 2. It learns MAC addresses and forwards frames between its ports, like a small switch. Virtual machines and containers attach their virtual NICs to a bridge so they appear on the physical LAN.
- To bridge a physical NIC, the **IP address moves to the bridge**. The NIC itself becomes a port with no address.
- Bridges can run **spanning tree protocol** (STP) to prevent loops. NetworkManager enables it by default for bridges it creates, which delays a new port by a few seconds while it listens and learns. Turn it off only if you are sure there is no loop.
- Show the structure with `bridge link` (ports and their state), `bridge vlan show` (VLAN membership on bridge ports) and `ip -d link show` (the VLAN id in the details).
- A VLAN on top of a bond works the same way: put the VLAN on `bond0`, giving `bond0.20`.

### In practice
- Create a VLAN 20 interface with an address:

```bash
sudo nmcli connection add type vlan con-name vlan20 ifname ens33.20 dev ens33 id 20 \
  ipv4.method manual ipv4.addresses 10.20.0.5/24
ip -d link show ens33.20
```

- The same with iproute2, lost at reboot:

```bash
sudo ip link add link ens33 name ens33.20 type vlan id 20
sudo ip address add 10.20.0.5/24 dev ens33.20
sudo ip link set ens33.20 up
```

- Build a bridge for virtual machines and move the NIC into it:

```bash
sudo nmcli connection add type bridge con-name br0 ifname br0 \
  ipv4.method manual ipv4.addresses 192.168.10.30/24 ipv4.gateway 192.168.10.1
sudo nmcli connection add type bridge-slave con-name br0-port1 ifname ens33 master br0
sudo nmcli connection up br0
bridge link
```

- Do this at the console or with out-of-band access: moving the address from the NIC to a bridge over SSH can lock you out.

### Common mistakes
- Creating a VLAN interface when the switch port is an access port or does not allow that VLAN, so nothing works and nothing reports an error.
- Leaving the address on the physical NIC after adding it to a bridge.
- Creating a loop between two bridge ports with no STP.
- Forgetting that a VLAN interface has its own MTU limit: the parent's MTU is the ceiling.
- Changing a remote server's only interface over SSH with no rollback.

### Key terms
- **VLAN**: a virtual LAN, a separate layer 2 network identified by a tag.
- **802.1Q**: the standard for VLAN tagging.
- **Trunk**: a switch port that carries multiple tagged VLANs.
- **Bridge**: a software switch that joins interfaces at layer 2.
- **STP**: spanning tree protocol, which prevents switching loops.

## Lesson 3: Policy routing with ip rule and multiple tables

Normal routing looks only at the destination address. **Policy routing** can also look at the source address or other fields, which is what a server needs when it has two networks and replies must leave by the interface the request arrived on.

### Key ideas
- Linux keeps several **routing tables**. The usual one is `main`, which is what `ip route` shows. Others are numbered 1 to 252, with 253 `default`, 254 `main` and 255 `local`. Names are listed in `/etc/iproute2/rt_tables` (or `/usr/share/iproute2/` on newer distributions), and you can add your own, such as `100 isp2`.
- **`ip rule`** decides which table is searched, in priority order, lowest number first. The built-in rules are priority 0 (`local`), 32766 (`main`) and 32767 (`default`).
- A rule matches fields such as `from`, `to`, `iif`, `fwmark` and `tos`, and points at a table. Add your own with a priority between 0 and 32766.
- The classic problem is **asymmetric routing** on a multi-homed server. A request arrives on `ens34` from network B, but the single default route sends the reply out of `ens33`, where the firewall drops it. The fix is a rule saying "traffic from B's address uses table B", with its own default route.
- `rp_filter` (reverse path filtering) may drop packets that arrive on an interface that is not the route back to their source. In `strict` mode (1) asymmetric flows are dropped, `loose` (2) is more tolerant. Check `sysctl net.ipv4.conf.all.rp_filter`.
- `ip route get <dest> from <src>` shows which route the kernel would pick for a particular source. It is the best test.
- Rules and routes added with `ip` disappear at reboot. NetworkManager can keep them in the connection (`ipv4.route-table`, `ipv4.routing-rules`), and netplan has `routing-policy:` and `routes: table:`. Check each tool's documentation for the exact keys.

### In practice
- Show the current rules and tables:

```bash
ip rule show
ip route show table main
```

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

### Key terms
- **Routing table**: a list of routes. Linux supports many.
- **Routing policy rule**: a rule that chooses which table to use for a packet.
- **Asymmetric routing**: a reply leaving by a different path than the request arrived on.
- **rp_filter**: reverse path filtering, which drops packets with an unexpected input interface.
- **Multi-homed**: a host with more than one network connection.

## Lesson 4: nftables in depth: tables, chains, sets and NAT

**nftables** is the modern Linux packet filtering framework, replacing iptables, ip6tables, arptables and ebtables with one tool and one syntax. Firewalld and ufw use it underneath on current systems.

### Key ideas
- The structure is **table**, then **chain**, then **rule**. A table has an address family: `ip`, `ip6`, `inet` (both IPv4 and IPv6), `arp`, `bridge` or `netdev`. Use `inet` for most filtering.
- A **base chain** attaches to a kernel **hook** with a type, a hook and a priority, for example `type filter hook input priority filter; policy drop;`. Common hooks are `prerouting`, `input`, `forward`, `output` and `postrouting`. A **regular chain** has no hook and is reached with `jump` or `goto`.
- The **policy** is what happens to packets no rule matched. `policy drop` on input means anything not explicitly allowed is dropped. Always allow established traffic and loopback before that, and allow SSH before you apply it remotely.
- **Sets** hold many values and are matched in one rule, which is faster and easier to read than dozens of rules. A set has a type (`ipv4_addr`, `inet_service`) and optionally `flags interval` for ranges and CIDR prefixes, and `timeout` for automatic expiry. You can add and remove elements at runtime without reloading.
- **NAT** lives in chains of type `nat`. **Masquerade** (source NAT) on the `postrouting` hook lets private-addressed clients reach the Internet through the server. **DNAT** on `prerouting` forwards a public port to an internal machine. The server also needs forwarding enabled: `net.ipv4.ip_forward=1`.
- Rules are evaluated in order, and the first terminal verdict (`accept`, `drop`) ends the evaluation of that chain. Counters (`counter`) and `log` help debugging.
- `nft list ruleset` shows everything that is loaded. `nft -c -f file` checks a file without applying it. To persist, save the rules in `/etc/nftables.conf` (Debian and Ubuntu) or `/etc/sysconfig/nftables.conf` (RHEL), and enable the `nftables` service.
- On a system that also runs firewalld or ufw, do not edit rules by hand. They own their tables and will overwrite or conflict with yours.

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

### Key terms
- **nftables**: the Linux kernel's packet filtering and NAT framework.
- **Table, chain, rule**: the three levels of an nftables ruleset.
- **Hook**: the point in the packet path where a base chain runs.
- **Set**: a collection of addresses, ports or other values matched in one rule.
- **Masquerade**: source NAT that uses the outgoing interface's address.

## Lesson 5: Kernel network tuning, conntrack and ss -tin

When a busy server drops connections or transfers are slow, the answer is often in the kernel's counters and limits. Measure first, then change one setting at a time.

### Key ideas
- **`sysctl`** reads and changes kernel parameters under `/proc/sys`. Runtime changes with `sysctl -w` are lost at reboot. Put permanent settings in a file under `/etc/sysctl.d/`, such as `/etc/sysctl.d/90-network.conf`, and load them with `sudo sysctl --system`.
- Common network settings:
  - `net.core.somaxconn`: the maximum length of a listening socket's accept queue. A busy server with a full queue drops new connections. The application also has to ask for a large backlog.
  - `net.ipv4.ip_local_port_range`: the range of source ports for outgoing connections. A busy proxy can run out.
  - `net.core.rmem_max`, `net.core.wmem_max`, `net.ipv4.tcp_rmem` and `net.ipv4.tcp_wmem`: socket buffer sizes, which limit throughput on long, fast links.
  - `net.ipv4.tcp_congestion_control`: the congestion algorithm, for example `cubic` (the common default) or `bbr`, if the kernel provides it.
- **conntrack** is the connection tracking table that stateful firewalls and NAT depend on. Each flow takes an entry. When it is full, the kernel logs `nf_conntrack: table full, dropping packet` and new connections fail while old ones keep working. Compare `net.netfilter.nf_conntrack_count` with `net.netfilter.nf_conntrack_max`.
- The `conntrack` tool (package `conntrack` or `conntrack-tools`) lists entries (`conntrack -L`), counts them (`conntrack -C`) and shows statistics (`conntrack -S`). A rise in `drop` or `insert_failed` counters is a sign of trouble.
- **`ss`** shows socket state. `ss -s` is a summary. `ss -tin` shows TCP sockets with internal information: `rtt` (round trip time), `cwnd` (congestion window), `retrans` (retransmissions), `send` (estimated rate) and the buffer sizes. A lot of retransmissions points at loss on the path.
- Other places to look: `ip -s link show ens33` (errors, drops, overruns), `ethtool -S ens33` (driver counters), and `nstat -az` or `netstat -s` style counters for TCP listen overflows.
- Change one thing at a time, record the previous value, and measure again. Copied "performance tuning" lists from the Internet often reduce reliability.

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

For a listening socket, `Recv-Q` is the current accept queue length and `Send-Q` is its maximum.

### Common mistakes
- Increasing limits with no measurement to show they were the problem.
- Setting a value with `sysctl -w` and never putting it in `/etc/sysctl.d/`.
- Raising `nf_conntrack_max` without enough memory, or without asking why there are so many flows.
- Blaming the network for retransmissions caused by an overloaded application or a faulty NIC or cable. Check interface errors too.
- Forgetting that the application must also request a larger backlog or buffer.

### Key terms
- **sysctl**: the interface for reading and setting kernel parameters.
- **conntrack**: the kernel's connection tracking table.
- **Accept queue**: connections that completed the handshake and wait for the application to accept them.
- **Congestion window (cwnd)**: how much data TCP allows in flight.
- **Retransmission**: a TCP segment sent again because it was lost or not acknowledged.

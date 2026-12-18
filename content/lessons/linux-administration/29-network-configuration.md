# Module 29: Network Configuration

A server that cannot be reached is a server that does not exist to its users. This module teaches you to read a Linux machine's network state, then change it the way each distribution expects: NetworkManager on Red Hat family systems, Netplan on Ubuntu, and `ip` for quick tests. You will set static addresses, gateways and routes, and make them survive a reboot.

## Lesson 1: Inspecting networking with ip

Before you change anything, look at what is there. The `ip` command from the iproute2 package replaced the old `ifconfig`, `route` and `arp` tools.

### Key ideas
- A **network interface** is a connection point, such as `eth0`, `ens33`, `enp0s3` or `wlp2s0`. Modern systemd systems use predictable names that encode the hardware location, so the name differs from machine to machine.
- `lo` is the loopback interface, `127.0.0.1`. It always exists and only talks to the local machine.
- `ip address` (short form `ip a`) shows each interface with its state (`UP` or `DOWN`), its MAC address (`link/ether`) and its IPv4 (`inet`) and IPv6 (`inet6`) addresses with the prefix length, such as `192.168.10.20/24`.
- `ip link` shows layer 2 details. `LOWER_UP` means a cable or virtual link is present, which is different from having an address.
- `ip route` shows the routing table. The line starting `default via` is the **default gateway**, where traffic goes when no more specific route matches.
- `ip neigh` shows the neighbour (ARP) table, which maps IP addresses on the local network to MAC addresses.
- `ss` shows sockets, `ss -tulpn` lists listening TCP and UDP ports with the owning process. It replaced `netstat`.
- Changes made with `ip` apply instantly but are **not persistent**: they vanish at reboot or when the network service restarts.

### In practice
- Look at addresses in brief form, then the routes:

```bash
ip -br address
ip route
```

- Ask which route and source address the kernel would use for a destination:

```bash
ip route get 8.8.8.8
```

- Temporarily add an address to test (it is lost at reboot):

```bash
sudo ip address add 192.168.10.99/24 dev ens33
sudo ip address del 192.168.10.99/24 dev ens33
```

- List what is listening:

```bash
ss -tulpn
```

### Common mistakes
- Using `ifconfig` on a modern system where it is not installed, instead of learning `ip`.
- Assuming the interface is called `eth0`.
- Reading `UP` as "connected". An interface can be `UP` with no carrier or no address.
- Making a change with `ip`, seeing it work, and never making it persistent.

### Key terms
- **Interface**: a network connection point, physical or virtual.
- **iproute2**: the package that provides `ip` and `ss`.
- **Loopback**: the `lo` interface for local-only traffic.
- **Default gateway**: the router used for destinations with no specific route.
- **Neighbour table**: the cache of IP to MAC address mappings.

## Lesson 2: Configuring with NetworkManager (nmcli)

NetworkManager is the default network service on RHEL, Rocky Linux, AlmaLinux, Fedora and Ubuntu Desktop. You control it with `nmcli`.

### Key ideas
- NetworkManager separates a **device** (the interface, such as `ens33`) from a **connection** (a saved profile of settings, such as `Wired connection 1`). A profile is applied to a device.
- `nmcli device status` lists devices and the connection each one uses. `nmcli connection show` lists the saved profiles.
- On Red Hat family systems, profiles are stored as keyfiles in `/etc/NetworkManager/system-connections/`. Older RHEL releases used `ifcfg-*` files in `/etc/sysconfig/network-scripts/`; RHEL 9 uses keyfiles by default.
- `nmcli connection modify` changes a profile but does not apply it. `nmcli connection up <name>` applies it.
- Key properties include `ipv4.method` (`auto` for DHCP, `manual` for static), `ipv4.addresses`, `ipv4.gateway` and `ipv4.dns`.
- `nmtui` is a text menu front end for the same settings, useful when you do not remember the options.
- Changes made through `nmcli` are persistent by default, because they edit the saved profile.

### In practice
- See devices and profiles:

```bash
nmcli device status
nmcli connection show
```

- Set a static address on an existing profile, then apply it:

```bash
sudo nmcli connection modify "ens33" ipv4.method manual \
  ipv4.addresses 192.168.10.20/24 \
  ipv4.gateway 192.168.10.1 \
  ipv4.dns "192.168.10.2"
sudo nmcli connection up "ens33"
```

- Switch the profile back to DHCP:

```bash
sudo nmcli connection modify "ens33" ipv4.method auto ipv4.addresses "" ipv4.gateway ""
sudo nmcli connection up "ens33"
```

### Common mistakes
- Running `modify` and forgetting `connection up`, so nothing changes until a reboot.
- Setting `ipv4.addresses` while `ipv4.method` is still `auto`.
- Using the device name where the profile name is needed, or the reverse, when they differ.
- Applying a change over SSH with the wrong gateway and locking yourself out. Use the console for risky changes.

### Key terms
- **NetworkManager**: the service that manages network devices and connections.
- **nmcli**: the command-line client for NetworkManager.
- **Connection profile**: a saved set of network settings.
- **Keyfile**: the file format NetworkManager uses to store profiles.
- **ipv4.method**: whether the address is `auto` (DHCP) or `manual` (static).

## Lesson 3: Netplan on Ubuntu

Ubuntu Server describes networking in YAML files under `/etc/netplan/`. Netplan reads them and hands the result to a back end, `systemd-networkd` on servers or NetworkManager on desktops.

### Key ideas
- Configuration files live in `/etc/netplan/` and end in `.yaml`. Files are read in alphabetical order and later files override earlier ones. A cloud image may already have one, such as `50-cloud-init.yaml` or `00-installer-config.yaml`.
- The `renderer` key picks the back end: `networkd` or `NetworkManager`.
- YAML is strict about **spaces**. Indent with spaces, never tabs, and keep the same indentation for items at the same level.
- Under `ethernets:` each interface has its own block with `dhcp4`, `addresses`, `routes` and `nameservers`.
- Recent Netplan versions deprecate the `gateway4` key. Use a `routes:` entry with `to: default` and `via:` instead.
- `netplan try` applies the configuration and rolls it back automatically after a timeout (120 seconds by default) unless you confirm. `netplan apply` applies it permanently with no safety net.
- Netplan files may contain secrets such as Wi-Fi passwords, so current versions warn if the file is readable by others; keep it at mode `600`.
- Cloud-init can regenerate the network configuration on boot. On cloud images you may need to disable that for your edit to last.

### In practice
- A static address file, saved as `/etc/netplan/01-static.yaml`:

```yaml
network:
  version: 2
  renderer: networkd
  ethernets:
    ens33:
      dhcp4: false
      addresses:
        - 192.168.10.20/24
      routes:
        - to: default
          via: 192.168.10.1
      nameservers:
        addresses: [192.168.10.2]
```

- Test safely, then apply:

```bash
sudo chmod 600 /etc/netplan/01-static.yaml
sudo netplan try
sudo netplan apply
```

- Check the result:

```bash
ip -br address
ip route
resolvectl status ens33
```

### Common mistakes
- Using tabs, or inconsistent indentation, and getting a YAML parse error.
- Leaving an old `50-cloud-init.yaml` that still enables DHCP on the same interface.
- Using `netplan apply` over SSH when a mistake would cut the session. Prefer `netplan try`.
- Writing `192.168.10.20` without the prefix length.

### Key terms
- **Netplan**: Ubuntu's YAML-based network configuration layer.
- **Renderer**: the back end Netplan generates configuration for.
- **systemd-networkd**: the lightweight systemd network manager used on servers.
- **netplan try**: applies a configuration with an automatic rollback.
- **YAML**: an indentation-based data format.

## Lesson 4: Static addresses, gateways and routes

A static address is only useful if the whole configuration around it is right. This lesson ties the pieces together and adds routes beyond the default.

### Key ideas
- A complete static IPv4 setup needs four things: an **address with prefix length**, a **default gateway** inside the same subnet, **DNS servers**, and a **search domain** if you use short names.
- The gateway must be reachable directly. A gateway of `192.168.20.1` on a `192.168.10.0/24` interface cannot work without another route to it.
- Choose a static address outside the DHCP scope, or reserve it on the DHCP server. Two machines with the same address cause intermittent, confusing failures. `arping -D` or `ip neigh` can reveal a conflict.
- A **static route** sends traffic for a specific network through a specific next hop. For example, send `10.50.0.0/16` through a router at `192.168.10.254`.
- Routing is decided by the **longest prefix match**: the most specific matching route wins, and the default route is the least specific.
- A machine only forwards packets for others if IP forwarding is enabled (`net.ipv4.ip_forward=1`). A normal server leaves it off.
- A server with more than one interface should normally have only **one default route**. Multiple defaults cause traffic to leave the wrong way.

### In practice
- Add a persistent route with NetworkManager:

```bash
sudo nmcli connection modify "ens33" +ipv4.routes "10.50.0.0/16 192.168.10.254"
sudo nmcli connection up "ens33"
```

- The same route in Netplan, added under the interface:

```yaml
      routes:
        - to: default
          via: 192.168.10.1
        - to: 10.50.0.0/16
          via: 192.168.10.254
```

- A temporary route for testing, which does not survive reboot:

```bash
sudo ip route add 10.50.0.0/16 via 192.168.10.254
ip route get 10.50.1.10
```

### Common mistakes
- A wrong prefix length, such as `/16` where the network is `/24`.
- A gateway outside the subnet.
- Choosing an address that DHCP also hands out.
- Adding a route with `ip route add` and expecting it to persist.

### Key terms
- **Prefix length**: the number of network bits in an address, such as `/24`.
- **Static route**: a manually configured path to a network.
- **Next hop**: the router that receives traffic for a route.
- **Longest prefix match**: the rule that the most specific route wins.
- **IP forwarding**: allowing the kernel to route packets between interfaces.

## Lesson 5: Persistent configuration and testing

Changing the config is half the job. The other half is proving it works and that it will still work after a reboot.

### Key ideas
- Test in layers, from the bottom up: interface and address (`ip -br a`), the local network, the gateway, a remote IP address, then a name.
- Ping the gateway first, then an outside IP such as `1.1.1.1`, then a hostname. If the IP works but the name fails, the fault is DNS, not routing.
- `ping -c 4` limits the count. `ip route get <ip>` shows the path chosen. `tracepath` or `traceroute` shows where packets stop.
- A configuration that works until reboot was probably applied with `ip` only, or an old profile or cloud-init file takes over at boot.
- Always know your **rollback**. Keep a console or out-of-band access for remote servers, use `netplan try`, and keep a copy of the old file.
- Record what you changed in the ticket: old settings, new settings and test results.
- After the change, a **reboot test** is the real proof for a server that must come back unattended. Schedule it in a safe window.

### In practice
- A bottom-up test sequence:

```bash
ip -br address
ping -c 2 192.168.10.1
ping -c 2 1.1.1.1
ping -c 2 example.com
```

- Verify the persistent setting rather than only the live state:

```bash
nmcli -f ipv4.method,ipv4.addresses,ipv4.gateway connection show "ens33"
cat /etc/netplan/*.yaml
```

- After the reboot, confirm the same address and default route:

```bash
sudo reboot
# after login
ip -br address
ip route | grep default
```

### Common mistakes
- Testing only with a name, so a DNS problem is mistaken for a network problem.
- Skipping the reboot test.
- Changing a remote server's address over SSH with no rollback plan.
- Not recording the previous settings.

### Key terms
- **Persistent configuration**: settings stored on disk that survive a reboot.
- **Reboot test**: restarting to prove a setting is permanent.
- **Rollback**: returning to the previous working configuration.
- **Out-of-band access**: a console path that works when the network does not.
- **Layered troubleshooting**: testing from the physical layer upward.

## Lesson 6: systemd-networkd, MTU and proving a path MTU problem

Some servers, especially minimal images and containers hosts, are configured by `systemd-networkd` rather than NetworkManager. Whichever tool you use, one fault shows up everywhere: small packets work, large ones silently vanish. That is usually an MTU problem, and you can prove it with a few commands.

### Key ideas
- **systemd-networkd** is the network manager that ships with systemd. It reads plain-text files from `/etc/systemd/network/`. A `.network` file has a `[Match]` section that picks interfaces (for example `Name=ens33`) and a `[Network]` section that sets `Address=`, `Gateway=` and `DNS=`. Ubuntu's netplan can use it as its renderer (`renderer: networkd`), so on a netplan server the files are generated for you under `/run/systemd/network/`.
- `networkctl` is its command line. `networkctl list` shows each link and whether it is `configured`, and `networkctl status ens33` shows the addresses, gateway, DNS and which `.network` file matched. After editing a file, run `sudo networkctl reload`, or restart the `systemd-networkd` service.
- The **MTU** (maximum transmission unit) is the largest IP packet an interface will send without fragmenting it. Standard Ethernet is **1500** bytes. Jumbo frames (often 9000) need every device on the path to agree. Tunnels and VPNs such as WireGuard, GRE and IPsec add headers, so the usable MTU inside them is smaller.
- **Path MTU** is the smallest MTU on the whole route. Hosts find it with **path MTU discovery**: they send packets with the **Don't Fragment** (DF) bit set, and a router that cannot forward one drops it and returns an ICMP "fragmentation needed" message (type 3, code 4) that carries the smaller MTU. If a firewall blocks that ICMP message, the sender never learns, and large packets disappear. This is called a **PMTU black hole**.
- The classic symptom: ping works, DNS works, TCP connections start and a small web page loads, but a large download, an SSH session that hangs after login, or a TLS handshake with a big certificate stalls.
- In networkd the MTU is set in the `[Link]` section of the `.network` file with `MTUBytes=`. In NetworkManager it is `802-3-ethernet.mtu`, and in netplan it is `mtu:`.

### In practice
- A static address with networkd, in `/etc/systemd/network/10-ens33.network`:

```ini
[Match]
Name=ens33

[Network]
Address=192.168.10.20/24
Gateway=192.168.10.1
DNS=192.168.10.53
```

```bash
sudo networkctl reload
networkctl status ens33
```

- Set a smaller MTU persistently by adding this to the same file, then reload:

```ini
[Link]
MTUBytes=1400
```

- Check the MTU the interface has now (it is the number after `mtu`):

```bash
ip link show ens33
```

- Prove a path MTU problem with pings that may not be fragmented. The ICMP and IP headers add 28 bytes, so a payload of 1472 makes a 1500-byte packet:

```bash
ping -c 2 -M do -s 1472 192.0.2.10
ping -c 2 -M do -s 1372 192.0.2.10
```

If the first fails and the second works, the path cannot carry 1500 bytes. A router that does answer reports it, for example `Frag needed and DF set (mtu = 1400)`. If the large ping just times out with no message, suspect a black hole where ICMP is being filtered. Binary-search the payload size to find the largest that works, then add 28 to get the path MTU.

- Let the tool walk the path for you:

```bash
tracepath -n 192.0.2.10
```

`tracepath` prints the `pmtu` it discovers at each hop and where it drops.

- Test a fix temporarily before making it permanent. This is lost at reboot:

```bash
sudo ip link set dev ens33 mtu 1400
```

### Common mistakes
- Testing only with default `ping`, whose small packets always fit, and concluding the network is fine.
- Forgetting the 28 bytes of headers when converting between a ping payload size and an MTU.
- Setting jumbo frames on one server but not on the switch ports or the other end, which breaks large transfers only.
- Blocking all ICMP on a firewall. Fragmentation-needed messages must be allowed or path MTU discovery fails.
- Running two network managers on the same interface, for example NetworkManager and systemd-networkd, so they overwrite each other's settings.
- Changing the MTU with `ip link set` and assuming it will survive a reboot.

### Key terms
- **systemd-networkd**: the systemd service that configures interfaces from `.network` files.
- **networkctl**: the command that shows and reloads networkd's state.
- **MTU**: the largest packet an interface sends without fragmenting it, 1500 bytes on standard Ethernet.
- **Path MTU**: the smallest MTU along the route to a destination.
- **Don't Fragment (DF)**: an IP flag telling routers to drop the packet rather than split it.
- **PMTU black hole**: a path where the "fragmentation needed" ICMP message is filtered, so large packets vanish without explanation.

# Module 29: Network Configuration

A server that cannot be reached is a server that does not exist to its users. This module follows one machine, db01, a database server that has just been installed and must be given a fixed place on the office network. You learn to read a Linux machine's network state, then to change it the way each distribution expects: NetworkManager on Red Hat family systems, Netplan on Ubuntu, `systemd-networkd` on minimal servers, and `ip` for quick tests. You will set static addresses, gateways and routes, make them survive a reboot and track down a fault that only affects large packets.

## Lesson 1: Inspecting networking with ip

Someone reports that db01 cannot reach the backup server. Before you change a single setting, you need to see what db01 believes about its own network, because most network problems turn out to be a wrong address, a missing route or an interface that is not really up. This lesson teaches the `ip` command, which prints that state. By the end you can read an interface listing, find the default gateway, ask the kernel which way a packet would leave, list the ports a server is listening on and explain why a change made with `ip` disappears at the next reboot.

### Interfaces and their names

A **network interface** is a connection point between the machine and a network. It can be a physical network card or a virtual device created by software. Each has a name. On older systems the first card was `eth0`, but current systemd-based distributions build names from where the hardware sits, so you will see `ens33` (a virtual machine card on slot 33), `enp0s3` (PCI bus 0, slot 3) or `wlp2s0` (wireless). Never assume `eth0`; list the interfaces and read the real names.

One interface exists on every machine: `lo`, the **loopback** interface with the address `127.0.0.1`. Traffic sent to it never leaves the machine, which is how programs on the same server talk to each other over the network stack, for example a web application reaching a database on `localhost`.

The command that does the listing is `ip`, from the `iproute2` package. It replaced the older `ifconfig`, `route` and `arp` tools, which are often not installed any more, so learn `ip` rather than hunting for them.

### Reading addresses and links

`ip address`, which you can shorten to `ip a`, prints every interface. For each one you see its state, its **MAC address** (the hardware address, shown after `link/ether`), and its addresses. An IPv4 address appears after `inet` with its **prefix length**, the number of bits that identify the network, for example `192.168.10.20/24`. The `/24` says the first 24 bits are the network, so the other machines on this local network are `192.168.10.1` to `192.168.10.254`. IPv6 addresses appear after `inet6`. For a compact view, `ip -br address` prints one line per interface.

Two states are easy to confuse. `ip link` shows layer 2 details, which are about the link itself and not about addresses. The flag `UP` means the administrator has enabled the interface. The flag `LOWER_UP` means the link actually has a signal, such as a plugged-in cable or a connected virtual switch. An interface can be `UP` and still have no carrier, and it can have carrier but no address. When a server is unreachable, check these three things in order: is it up, does it have a link, does it have the right address.

### Routes and the default gateway

Having an address lets db01 talk to machines on its own network. To reach anything else, it needs a route. `ip route` prints the **routing table**, the list of rules the kernel follows to decide where to send each packet. A line like `192.168.10.0/24 dev ens33 proto kernel scope link src 192.168.10.20` says that the local network is reached directly through `ens33`. The line that starts with `default via`, for example `default via 192.168.10.1 dev ens33`, is the **default gateway**. It names the router that receives all traffic for which no more specific rule exists, which in practice means everything outside the local network, including the internet. If this line is missing, db01 can talk to its neighbours but nothing beyond.

You can ask the kernel to show its decision for one destination: `ip route get 8.8.8.8` prints the route it would use, the gateway and the source address it would put on the packet. This is the quickest way to answer "which way does this traffic go?".

### Neighbours and listening ports

Before a machine sends a packet to another one on the same network, it must know that machine's MAC address. It learns it by asking "who has this IP address?" and remembers the answer in the **neighbour table**, also called the ARP table. `ip neigh` shows it. An entry marked `FAILED` or `INCOMPLETE` for your gateway means db01 cannot even find the router on the local network, which points to a cable, VLAN or address problem and not to routing.

The last piece is `ss`, which replaced `netstat`. `ss -tulpn` lists the ports on which the server is listening: `t` and `u` select TCP and UDP, `l` listening sockets, `p` the owning process and `n` numbers instead of names. If db01's database should listen on port 5432 but `ss` does not show it, no firewall or route change will help.

### Why these changes do not last

Everything you can set with `ip`, such as adding an address or a route, takes effect immediately, and is held only in the running kernel. Nothing is written to disk. When the machine restarts, or the network service is restarted, those changes vanish and the saved configuration takes over again. This is useful for testing, because you can try something and undo it by rebooting, but it means a fix made with `ip` alone is only temporary. The following lessons cover how to make configuration permanent.

### In practice

- Look at addresses in brief form, then the routes. On db01 you expect an address in `192.168.10.0/24` and a default route through `192.168.10.1`:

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

- List what is listening and which process owns each port:

```bash
ss -tulpn
```

### Common mistakes

- Using `ifconfig` on a modern system where it is not installed, instead of learning `ip`.
- Assuming the interface is called `eth0`.
- Reading `UP` as "connected". An interface can be `UP` with no carrier or no address.
- Making a change with `ip`, seeing it work, and never making it persistent.

### Key ideas

- An interface is a connection point. Names such as `ens33` come from the hardware location, and `lo` is the local-only loopback at `127.0.0.1`.
- `ip address` shows state, MAC address and addresses with prefix length. `ip link` shows the link layer, where `LOWER_UP` means a link is present.
- `ip route` shows the routing table, and the `default via` line is the default gateway. `ip route get` shows the choice for one destination.
- `ip neigh` shows the IP to MAC cache, and `ss -tulpn` shows listening ports. Changes made with `ip` are lost at reboot.

### Key terms

- **Interface**: a network connection point, physical or virtual.
- **iproute2**: the package that provides `ip` and `ss`.
- **Loopback**: the `lo` interface for local-only traffic.
- **Default gateway**: the router used for destinations with no specific route.
- **Neighbour table**: the cache of IP to MAC address mappings.

## Lesson 2: Configuring with NetworkManager (nmcli)

db01 was installed with DHCP, which means its address came from a server and can change. A database server needs a fixed address, because other machines are configured to connect to it. On Red Hat Enterprise Linux, Rocky Linux, AlmaLinux and Fedora, and on Ubuntu Desktop, the service that stores and applies network settings is **NetworkManager**, and the command you use to control it is `nmcli`. By the end of this lesson you can list devices and profiles, give a profile a static address, switch it back to DHCP and avoid the two mistakes that most often leave a change unapplied.

### Devices and connections are different things

NetworkManager keeps two ideas apart. A **device** is the interface itself, such as `ens33`. A **connection**, or **connection profile**, is a saved bundle of settings: the addressing method, the address, the gateway, the DNS servers and more. A profile is applied to a device. The separation matters because the names do not always match. A device is `ens33` while the profile may be called `Wired connection 1` or `ens33`, and several profiles can exist for one device, with only one active at a time.

Two commands show the situation. `nmcli device status` lists each device, its type, its state and the connection it currently uses. `nmcli connection show` lists the saved profiles. Start with them, so you use the right name in later commands. A frequent source of confusion is a machine installed from a cloud or virtual machine image, where the profile has a generic name such as `System ens33` or `cloud-init ens3`. The name is just a label, and `nmcli` accepts it in quotes. If you want clearer names, `nmcli connection modify "System ens33" connection.id lan0` renames a profile.

Profiles are stored in files. On RHEL 9 and recent Fedora they are **keyfiles** in `/etc/NetworkManager/system-connections/`. Older releases used `ifcfg-*` files under `/etc/sysconfig/network-scripts/`, a format that is deprecated, so do not copy older tutorials that edit those files by hand on a current system.

### Changing a profile

`nmcli connection modify` edits a saved profile. It does not touch the running interface, which surprises many beginners. The change takes effect only when you re-activate the profile with `nmcli connection up <name>`. Because the edit goes into the saved file, it is **persistent**: it survives a reboot, which is the opposite of changes made with `ip`.

Settings are named by property. The ones you need most are `ipv4.method`, which is `auto` for DHCP or `manual` for a static address, `ipv4.addresses` for the address with its prefix length, `ipv4.gateway`, and `ipv4.dns` for the name servers. A static configuration needs `ipv4.method manual` as well as the address, because with `auto` NetworkManager still asks a DHCP server for an address, so the profile does not describe a static setup. Give db01 the address `192.168.10.20/24`, the gateway `192.168.10.1` and the DNS server `192.168.10.2`:

```bash
sudo nmcli connection modify "ens33" ipv4.method manual \
  ipv4.addresses 192.168.10.20/24 \
  ipv4.gateway 192.168.10.1 \
  ipv4.dns "192.168.10.2"
sudo nmcli connection up "ens33"
```

To go back to DHCP, set the method to `auto` and clear the static values, then bring the connection up again. Clearing the values matters: if you leave an old address in the profile while switching to `auto`, the machine can end up with both the DHCP address and the leftover one, and that mix is hard to diagnose later. Adding more than one address or DNS server is also possible. A plus sign before the property, as in `+ipv4.dns 192.168.10.3`, appends to the list, while a minus sign removes an entry, so you do not have to retype the values you want to keep.

### Text menu and safe habits

If you cannot remember the property names, `nmtui` is a text menu for the same settings. It reads and writes the same profiles, so you can mix it with `nmcli`. For a quick look at what a profile holds, `nmcli connection show "ens33"` prints every property.

The biggest risk is working over SSH. When you apply a static configuration, the running connection is dropped and rebuilt. If the gateway or the prefix is wrong, db01 comes back unreachable and your session is gone. For anything risky on a remote server, use the console, schedule a reboot as a rollback, or have someone ready to fix it locally.

### Back to db01

After the change, check the result in two places. `ip -br address` shows the live state, and `nmcli -f ipv4.method,ipv4.addresses,ipv4.gateway connection show "ens33"` shows the saved profile. If the live state is right but the profile is not, the change would vanish at the next re-activation, and if the profile is right but the live state is old, you forgot `connection up`. A third check is to reboot in a quiet window and look again, because it proves that the saved profile alone is enough to rebuild the setup. Note the old values from `nmcli connection show "ens33"` before you start, so you can restore them if the new ones fail.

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

### Key ideas

- NetworkManager separates a device (the interface) from a connection (a saved profile applied to it). `nmcli device status` and `nmcli connection show` list them.
- Profiles are stored as keyfiles in `/etc/NetworkManager/system-connections/` on current Red Hat family systems.
- `nmcli connection modify` edits the saved profile and `nmcli connection up` applies it. Edits made this way persist across reboots.
- A static setup needs `ipv4.method manual` with an address, gateway and DNS. `nmtui` is a menu front end for the same settings.

### Key terms

- **NetworkManager**: the service that manages network devices and connections.
- **nmcli**: the command-line client for NetworkManager.
- **Connection profile**: a saved set of network settings.
- **Keyfile**: the file format NetworkManager uses to store profiles.
- **ipv4.method**: whether the address is `auto` (DHCP) or `manual` (static).

## Lesson 3: Netplan on Ubuntu

The next server in the rack, web02, runs Ubuntu Server, and there is no `nmcli` profile to edit. Ubuntu describes its network in YAML text files under `/etc/netplan/`. A tool called **Netplan** reads these files and generates the real configuration for a back end, which on servers is `systemd-networkd` and on desktops is NetworkManager. By the end of this lesson you can write a Netplan file with a static address, a default route and DNS servers, test it without risking a lockout, and avoid the problems that come from YAML and from cloud-init.

### How Netplan is organised

Netplan configuration lives in `.yaml` files in `/etc/netplan/`. Netplan reads all of them in alphabetical order, and when the same setting appears in two files, the later file overrides the earlier one. That is why files start with numbers. Fresh Ubuntu installs usually contain one already, for example `00-installer-config.yaml` from the installer or `50-cloud-init.yaml` on cloud images, and you must look at what exists before you add a second file, or the two may conflict.

The key `renderer` selects the back end: `networkd` for `systemd-networkd` or `NetworkManager`. A server normally uses `networkd`, and a desktop that already runs NetworkManager keeps that one, so you rarely change the renderer on an existing machine. Mixing the two on one interface is a mistake, since each back end would try to configure the same device. Netplan itself does not configure the network. It translates your file into the back end's format, which is why the change is only complete when the back end has applied it.

### YAML and its strict indentation

YAML describes structure by indentation. Its rules are strict: indent with spaces, never tabs, and use the same amount of indentation for items at the same level. A single tab or a misplaced space gives a parse error and nothing is applied. Items in a list start with a dash, for example the list of addresses. Read an example from the top: the file has a `network:` section with a `version: 2`, then the `renderer`, then `ethernets:`, and below that one block for each interface, named with the interface name.

Each interface block can carry `dhcp4` (true or false), `addresses` (a list, each with its prefix length), `routes` and `nameservers`. The default gateway is a route whose destination is `default`:

```yaml
network:
  version: 2
  renderer: networkd
  ethernets:
    ens33:
      dhcp4: false
      addresses:
        - 192.168.10.30/24
      routes:
        - to: default
          via: 192.168.10.1
      nameservers:
        addresses: [192.168.10.2]
```

You may find older guides that use `gateway4: 192.168.10.1`. Recent Netplan versions deprecate that key, so use the `routes:` form shown above.

### Applying a configuration safely

Netplan has two commands to apply a file. `netplan apply` applies it at once and permanently, with no safety net. `netplan try` applies the configuration and then waits, by default for 120 seconds, for you to press Enter. If you do not confirm, because the change cut off your session, it **rolls back** automatically to the previous settings. Always use `netplan try` for remote servers. The first run is also a syntax check, since Netplan rejects a file it cannot parse.

File permissions matter as well. Netplan files may contain secrets such as Wi-Fi passwords, so recent versions warn when a file is readable by other users. Set the mode with `sudo chmod 600 /etc/netplan/01-static.yaml`.

### Cloud images and cloud-init

On cloud images, a service called cloud-init can write its own Netplan file, `50-cloud-init.yaml`, and regenerate it on every boot. Your edit to that file may then be overwritten at the next restart. Either disable cloud-init's network handling, by creating `/etc/cloud/cloud.cfg.d/99-disable-network-config.cfg` containing `network: {config: disabled}`, or put your settings in a file that does not get regenerated. The second choice is the safer one when the server is rebuilt from the cloud provider's image regularly, because the provider's metadata is then still the source of truth for things such as the address assigned to the instance. Check the result after a reboot, not only after the apply.

### Back to web02

For web02, create `/etc/netplan/01-static.yaml` with the contents shown above, restrict its permissions, run `sudo netplan try`, and confirm. Then check the live state with `ip -br address` and `ip route`, and the DNS servers it received with `resolvectl status ens33`. If an old `50-cloud-init.yaml` still sets `dhcp4: true` on the same interface, the interface may end up with both a static and a DHCP address, so remove or disable the older file. A good habit is to read every file in `/etc/netplan/` before you change anything, since the effective configuration is the merge of all of them in order, and the file you did not look at may be the one that wins. If the result is not what you expect, `sudo netplan get` prints the merged configuration as Netplan sees it, which is faster than reading each file in turn, and `sudo netplan generate` checks the files without applying them.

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

### Key ideas

- Netplan reads YAML files in `/etc/netplan/` in alphabetical order, and later files override earlier ones. The `renderer` chooses `networkd` or `NetworkManager`.
- YAML needs spaces for indentation, never tabs. An interface block holds `dhcp4`, `addresses`, `routes` and `nameservers`.
- The default gateway is a route with `to: default`, since `gateway4` is deprecated.
- `netplan try` rolls back unless confirmed, while `netplan apply` has no safety net. Keep the file at mode `600` and watch for cloud-init overwriting it.

### Key terms

- **Netplan**: Ubuntu's YAML-based network configuration layer.
- **Renderer**: the back end Netplan generates configuration for.
- **systemd-networkd**: the lightweight systemd network manager used on servers.
- **netplan try**: applies a configuration with an automatic rollback.
- **YAML**: an indentation-based data format.

## Lesson 4: Static addresses, gateways and routes

db01 now has an address, but the backup server is on a different network, `10.50.0.0/16`, behind a second router at `192.168.10.254`. The default gateway sends traffic to `192.168.10.1`, and that router does not know the way. This lesson explains how the pieces of a static setup fit together and how to add a route for a specific network. By the end you can name everything a complete static configuration needs, choose an address that will not clash, explain how the kernel chooses between routes, and add a persistent route in both NetworkManager and Netplan.

### What a complete static setup contains

A static IPv4 configuration is more than an address. It needs four things. The first is the **address with its prefix length**, which tells the machine its own number and the size of its local network. The second is a **default gateway**, the router to use for everything outside that network. The third is one or more **DNS servers**, the machines that turn names such as `backup01.example.com` into addresses. The fourth, if you want to type short names, is a **search domain**, which is appended to a short name before it is looked up.

The gateway must be directly reachable. A gateway of `192.168.20.1` on an interface with the address `192.168.10.20/24` cannot work, because `192.168.20.1` is not inside the local network, and the machine has no way to send a packet there. Most "the static setup does not work" tickets come from a wrong prefix, such as `/16` where the network is `/24`, or from a gateway outside the subnet.

### Choosing an address that is free

Pick a static address outside the range the DHCP server hands out, or reserve it on the DHCP server for db01's MAC address. If two machines have the same address, each one works for a while and then fails, because the network sends replies to whichever machine answered the last ARP question. The result is intermittent and puzzling. `arping -D -I ens33 192.168.10.20` sends a duplicate address check and reports whether anyone else answers, and `ip neigh` can show a MAC address that is not yours for that IP.

### How the kernel chooses a route

When db01 sends a packet, the kernel scans the routing table for the entry whose network contains the destination address. If several entries match, it uses the one with the longest prefix, the most specific one. This is the **longest prefix match**. For a destination of `10.50.1.10`, the entry `10.50.0.0/16` matches, and so does the default route `0.0.0.0/0`, which matches everything. The `/16` is longer, so it wins. The default route is simply the least specific route there can be, used only when nothing else matches.

A **static route** adds one of those specific entries by hand. It states: for traffic to this network, send it to this **next hop**, a router that is reachable on a directly connected network. For db01, the route is `10.50.0.0/16 via 192.168.10.254`. The next hop must be on the local subnet, for the same reason as the gateway.

### Things to avoid

A server with several interfaces should normally have only one default route. If two interfaces each bring their own, traffic leaves through whichever the kernel prefers, which is often the wrong one for a given service, and replies can go out a different interface than the request arrived on. Set the gateway on one interface and use specific static routes for the others.

IP forwarding, the ability to pass packets from one interface to another, is a separate setting. A normal server leaves `net.ipv4.ip_forward` at 0, since it is not a router. Enable it only on machines that are meant to route, such as a gateway or a VPN host.

### Persistent routes

Use the tool that owns the configuration, so the route is saved. With NetworkManager, add it to the profile and re-activate it. With Netplan, add another entry under `routes:`. With `ip route add`, the route works immediately but disappears at reboot, which makes it good for a test and wrong as a fix. After any change, `ip route get 10.50.1.10` shows which route the kernel would use for an address in the remote network. If the output now says `via 192.168.10.254`, the route is in place. Finally ping an address in the remote network. A reply proves more than the route table does, since it shows that the next-hop router really knows the way and that the reply can travel back, which needs a route on the far side as well.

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

### Key ideas

- A complete static setup has an address with prefix length, a default gateway in the same subnet, DNS servers and optionally a search domain.
- Choose an address outside the DHCP scope or reserve it, because duplicate addresses cause intermittent failures.
- The most specific matching route wins (longest prefix match), and the default route is the least specific.
- A static route sends a network through a next hop on the local subnet. Keep one default route per server and enable IP forwarding only on routers.

### Key terms

- **Prefix length**: the number of network bits in an address, such as `/24`.
- **Static route**: a manually configured path to a network.
- **Next hop**: the router that receives traffic for a route.
- **Longest prefix match**: the rule that the most specific route wins.
- **IP forwarding**: allowing the kernel to route packets between interfaces.

## Lesson 5: Persistent configuration and testing

You changed db01's configuration, and `ip -br address` shows the right address. That is not yet proof of anything. It may be a change that only exists in the running kernel, an old profile may take over at the next boot, or the address may be right while the gateway is not. Changing the configuration is half the job; the other half is proving that it works now and will still work tomorrow. By the end of this lesson you can test a network from the bottom up, tell a DNS fault from a routing fault, keep a way back from a risky change and prove with a reboot that the configuration is permanent.

### Test from the bottom up

Networks are built in layers, and a fault in a lower layer makes everything above it fail. So test in order, and stop at the first step that fails, because that is where the fault is. First check the local interface and address with `ip -br address`: is it up, and is the address correct? Second, ping the default gateway, `ping -c 2 192.168.10.1`. If this fails, the problem is on the local network: the cable, the VLAN, the address or the prefix. The option `-c 2` sends two packets and stops.

Third, ping a public address by number, such as `ping -c 2 1.1.1.1`. If the gateway answers but this does not, the problem lies beyond the local network: a missing default route, a firewall, or the provider. Fourth, ping a name, `ping -c 2 example.com`. If the number works and the name does not, the fault is DNS and not routing, and you should check the `nameservers` or `ipv4.dns` setting. This ordering is why testing only with a name is a mistake: a DNS fault looks identical to a dead network.

Two tools help when a step fails. `ip route get <address>` shows the path the kernel chooses, and `tracepath` or `traceroute` prints each router along the way, so you can see where the packets stop.

### Check what is saved, not only what runs

A working live state proves nothing about the saved configuration. Read the saved settings directly: on a NetworkManager system, `nmcli -f ipv4.method,ipv4.addresses,ipv4.gateway connection show "ens33"`, and on Ubuntu, `cat /etc/netplan/*.yaml`. If the live addresses differ from the saved ones, something was changed with `ip`, or another file or profile overrides your edit, such as an old cloud-init file. When a setting "works until reboot", look for exactly this. The same applies to DNS: `resolvectl status` on systems that use `systemd-resolved`, or the contents of `/etc/resolv.conf`, show which name servers are really in use, which may differ from the ones you wrote in the profile if DHCP supplied others on a second interface.

### Have a way back

Before changing the network of a remote server, decide how you will recover if the change cuts you off. Keep access that does not depend on the network, called **out-of-band access**: a virtual console in the hypervisor, a server's management controller, or a person at the keyboard. Use `netplan try`, which reverts by itself. Keep a copy of the old file or write down the old values, so rolling back means restoring known settings and not remembering them. For a change you cannot test with `netplan try`, a simple safety net is a scheduled reboot or a command that restores the old file after ten minutes, which you cancel once you have confirmed the new settings work. Tell the people who use the server before you start, so a short interruption is not a surprise.

### Prove it with a reboot

For a server that must come back by itself, a **reboot test** is the real proof. After the reboot, log in and check the same things: the address, the default route, the DNS and a ping to the gateway. Do this in a maintenance window, not on a busy afternoon. Then record the work in the ticket: the old settings, the new settings, the commands used and the results of each test. The next person who has to troubleshoot db01, which may be you in six months, will rely on that note. Include the exact commands you ran to test, such as the pings and the route lookup, so a later reader can repeat them and compare. If something differs after a later change, such as an updated image or a new switch, that record tells you immediately what "working" looked like. It also lets a colleague review the change without logging in to db01 to find out what was done.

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

### Key ideas

- Test in layers: interface and address, the gateway, a remote IP address, then a name. The first failing step shows where the fault is.
- If an IP address works but a name does not, the fault is DNS. `ip route get` and `tracepath` show where packets go and stop.
- Compare the live state with the saved configuration. A fix that disappears at reboot was probably made with `ip` or is overridden by another file.
- Keep out-of-band access, use `netplan try`, keep the old settings, run a reboot test and record the change.

### Key terms

- **Persistent configuration**: settings stored on disk that survive a reboot.
- **Reboot test**: restarting to prove a setting is permanent.
- **Rollback**: returning to the previous working configuration.
- **Out-of-band access**: a console path that works when the network does not.
- **Layered troubleshooting**: testing from the physical layer upward.

## Lesson 6: systemd-networkd, MTU and proving a path MTU problem

db01's backup job now reaches `backup01`, and a ping works, but the job stalls halfway through a large transfer, while small files copy without trouble. This pattern, where small packets succeed and large ones silently vanish, has a classic cause: the packet size. Along the way you also meet `systemd-networkd`, the network manager used on minimal servers and container hosts, and the one Netplan generates configuration for. By the end of this lesson you can configure an interface with `systemd-networkd`, explain what an MTU is, prove with a few `ping` commands that a path cannot carry full-sized packets and set a smaller MTU permanently.

### Configuring with systemd-networkd

`systemd-networkd` is a network manager that ships with systemd. It is lighter than NetworkManager and reads plain text files from `/etc/systemd/network/`. A `.network` file has a `[Match]` section that selects the interfaces it applies to, for example `Name=ens33`, and a `[Network]` section that holds the settings: `Address=`, `Gateway=` and `DNS=`. When Netplan uses `networkd` as its renderer, it generates files like these for you under `/run/systemd/network/`, so you rarely write them by hand on Ubuntu, but on a minimal image you do.

The command line tool is `networkctl`. `networkctl list` shows each link and whether it is `configured`, and `networkctl status ens33` shows the addresses, gateway, DNS and which `.network` file matched the interface. After you edit a file, run `sudo networkctl reload`, or restart the `systemd-networkd` service, so that it reads your change. Do not run networkd and NetworkManager on the same interface, because each will try to manage it and overwrite the other's settings.

### What the MTU is

Data crosses a network in packets, and each link has a maximum size of packet it can carry without splitting it. That maximum is the **MTU**, the maximum transmission unit. On standard Ethernet it is **1500 bytes**. Some data centre networks use jumbo frames, often 9000 bytes, but only if every device on the path is configured for them. Tunnels such as WireGuard, GRE and IPsec VPNs add their own headers around each packet, so the usable MTU inside the tunnel is smaller than 1500.

The **path MTU** is the smallest MTU along the whole route between two machines. The sender does not know it in advance, so it uses **path MTU discovery**. It sends packets with the **Don't Fragment** (DF) flag set. A router that cannot forward such a packet because the next link is too small drops it and sends back an ICMP message, "fragmentation needed" (type 3, code 4), which states the smaller MTU. The sender then reduces its packet size and carries on.

### Why large packets vanish

Path MTU discovery depends on that ICMP message getting back. Some firewalls block all ICMP, treating it as harmless noise or a risk. Then the sender never receives the message, keeps sending big packets, and every one of them is dropped without any error. This is a **PMTU black hole**. The symptoms are distinctive: ping works, DNS works, a TCP connection opens, a small web page loads, but a large download stalls, an SSH session freezes after login when output gets larger, or a TLS handshake hangs when the server's certificate is big. Small packets fit, large ones do not.

### Proving it

You can prove the problem by sending pings that are not allowed to fragment. `ping -M do -s 1472 192.0.2.10` sets the DF flag with `-M do` and a payload of 1472 bytes with `-s`. The ICMP and IP headers add 28 bytes, so the packet is exactly 1500 bytes. If that fails but a smaller one works, for example `-s 1372`, the path cannot carry 1500. A router that responds will say so, for example `Frag needed and DF set (mtu = 1400)`. If the large ping just times out with no message, suspect a black hole where ICMP is filtered. Find the largest payload that works by trying values between the two, and add 28 to get the path MTU. `tracepath -n 192.0.2.10` automates this: it prints the path MTU it discovers at each hop and where packets stop.

### Setting the MTU

Test a fix first with `sudo ip link set dev ens33 mtu 1400`. It takes effect at once and is lost at reboot, so it is safe to try. If it solves the problem, make it permanent in whichever tool owns the interface: `MTUBytes=1400` in the `[Link]` section of the `.network` file, `mtu: 1400` in Netplan, or the `802-3-ethernet.mtu` property in NetworkManager. The better long-term fix is to allow ICMP "fragmentation needed" messages through every firewall on the path, so discovery works.

### In practice

- A static address with networkd, in `/etc/systemd/network/10-ens33.network`:

```ini
[Match]
Name=ens33

[Network]
Address=192.168.10.20/24
Gateway=192.168.10.1
DNS=192.168.10.2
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

If the first fails and the second works, the path cannot carry 1500 bytes. Binary-search the payload size to find the largest that works, then add 28 to get the path MTU.

- Let the tool walk the path for you:

```bash
tracepath -n 192.0.2.10
```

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

### Key ideas

- `systemd-networkd` reads `.network` files in `/etc/systemd/network/`, with `[Match]` and `[Network]` sections. `networkctl` shows its state and reloads it, and Netplan can generate its files.
- The MTU is the largest packet an interface sends without fragmenting it, 1500 bytes on standard Ethernet. The path MTU is the smallest MTU along the route.
- Path MTU discovery relies on the ICMP "fragmentation needed" message. If it is filtered, large packets vanish in a PMTU black hole while small ones work.
- Prove it with `ping -M do -s <size>` (payload plus 28 bytes of headers) or `tracepath`. Set the MTU persistently in the tool that owns the interface.

### Key terms

- **systemd-networkd**: the systemd service that configures interfaces from `.network` files.
- **networkctl**: the command that shows and reloads networkd's state.
- **MTU**: the largest packet an interface sends without fragmenting it, 1500 bytes on standard Ethernet.
- **Path MTU**: the smallest MTU along the route to a destination.
- **Don't Fragment (DF)**: an IP flag telling routers to drop the packet rather than split it.
- **PMTU black hole**: a path where the "fragmentation needed" ICMP message is filtered, so large packets vanish without explanation.

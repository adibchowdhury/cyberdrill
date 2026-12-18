# Module 20: Link Aggregation

One cable between two switches is a single point of failure and a ceiling on speed. Link aggregation bundles several physical links into one logical link, so you get more capacity and the bundle survives the loss of a cable. This module covers why you aggregate links, how LACP and static bundles differ, how to configure and verify a bundle, how traffic is spread across its members, and how to find the mismatches that stop a bundle from forming.

## Lesson 1: Why aggregate links

An uplink that is full or fragile is a common cause of complaints. Bundling links is the standard fix that does not need new, faster hardware.

### Key ideas
- **Link aggregation** combines two or more physical Ethernet links between the same two devices into one **logical link**. The standard is IEEE 802.1AX (earlier published as 802.3ad). Cisco calls a bundle an **EtherChannel**, and the logical interface a **port-channel**. Other vendors use names such as LAG, bond, trunk group or `ae` interface (Junos).
- A bundle gives **more bandwidth**: four 1 Gb/s links carry up to 4 Gb/s in total. It also gives **redundancy**: if one member fails, the others keep carrying traffic and the logical link stays up, usually within a fraction of a second.
- Spanning tree (Module 19) treats the bundle as **one link**. Without a bundle, STP would block all but one of several parallel links. With one, all the members can forward at once.
- Bundles are normally used between switches (access to distribution, distribution to core), and also from switches to servers, firewalls and hypervisors.
- A bundle is not a faster single link. It adds capacity for many conversations at once, but one conversation still uses one member (Lesson 4).

### In practice
- Look at utilisation on the congested uplink first. If a 1 Gb/s link sits at 90% during the working day, adding a second and third cable and bundling them is often cheaper than buying 10 Gb/s optics and ports.
- Plan the cabling before you configure anything: which ports on each side, the same speed on all of them, and the same two devices at both ends.
- Many designs use a bundle for every uplink and run the bundle as a trunk (Module 17), so that all VLANs travel across it.

### Common mistakes
- Expecting a single large file transfer to use all the links. It will not (Lesson 4).
- Bundling links without a plan for the failure case. If a bundle's two links are the only path and both run through the same patch panel or conduit, one cut still takes the network down.
- Forgetting that more links means more ports used on both switches. Count the ports before you promise the capacity.

### Key terms
- **Link aggregation (LAG)**: combining several physical links into one logical link.
- **EtherChannel**: Cisco's name for a link bundle.
- **Port-channel**: the logical interface that represents a bundle on Cisco devices.
- **Member link**: one physical port in a bundle.
- **IEEE 802.1AX**: the standard that defines link aggregation and LACP.

## Lesson 2: LACP and static bundles

The two ends of a bundle have to agree that they form one. They can agree by exchanging messages (LACP) or by both being told to (a static bundle).

### Key ideas
- **LACP (Link Aggregation Control Protocol)** is the open standard in IEEE 802.1AX. The two switches exchange LACP messages (LACPDUs) over each member link, check that the other end is the same device, and add the link to the bundle only when both agree. It also notices when a link goes bad in a way the physical link light does not show.
- **PAgP (Port Aggregation Protocol)** is the older Cisco-proprietary equivalent. Use LACP unless you are joining old Cisco-only equipment: it works between vendors.
- A **static bundle** (`mode on` on Cisco) has no negotiation. The switch just puts the ports in the bundle. It is simple, but a wrong cable or a configuration mistake on the far end is not detected, and can cause loops or lost traffic.
- LACP modes:
  - `active`: the port starts LACP negotiation.
  - `passive`: the port waits and replies only if the other side starts it.
- Which pairs form a bundle:

| One side | Other side | Bundle forms? |
|---|---|---|
| active | active | Yes |
| active | passive | Yes |
| passive | passive | No: neither side starts |
| on | on | Yes (static) |
| on | active or passive | No: static does not talk LACP |

- PAgP uses `desirable` and `auto` in the same way as LACP's `active` and `passive`. Do not mix PAgP with LACP on the same bundle.
- On a Cisco switch, up to **8 links** in an LACP bundle forward at once. The standard design for a normal uplink is two to four links.

### In practice
- Choose `mode active` on both ends. It forms reliably, and a mismatch is visible instead of silent.
- Reserve `mode on` for equipment that cannot run LACP, and say so in the documentation for that bundle.
- Servers and hypervisors do the same job with a different name. On Linux the mode is `802.3ad` (also called mode 4) in the bonding driver, and it must match an LACP-enabled port-channel on the switch.

### Common mistakes
- Setting both ends to `passive`. Nothing starts the negotiation, so the bundle never comes up.
- Mixing `on` on one side with `active` on the other. This is one of the most common bundle failures.
- Using PAgP modes on a switch whose partner supports only LACP.

### Key terms
- **LACP**: the standard protocol that negotiates a bundle.
- **LACPDU**: the frame LACP uses to exchange information between the two ends.
- **PAgP**: Cisco's older, proprietary negotiation protocol.
- **Static bundle**: a bundle formed with no negotiation protocol (`mode on`).
- **Active and passive**: LACP modes that start or only answer negotiation.

## Lesson 3: Configure a link aggregation group

On Cisco IOS the steps are: pick the member ports, give them the same settings, and add them to a channel group. The logical port-channel interface then carries the shared settings.

### Key ideas
- Every member must match: **speed, duplex, switchport mode, access VLAN or trunk settings (allowed VLANs and native VLAN)**. If one member differs, it does not join, or the bundle is suspended.
- The number after `channel-group` identifies the port-channel on that switch only. It does not need to match the number on the other switch, though using the same number makes the network easier to manage.
- Configuration you apply to the `Port-channel` interface (for example `switchport mode trunk`) is applied to all members. Configure the shared settings on the port-channel, not on each port.
- A bundle can be a Layer 2 trunk or access link, or a routed **Layer 3 EtherChannel**: use `no switchport` on the port-channel and give it an IP address.
- **Members must be on the same pair of devices**, with one exception. Bundling to two different switches needs a multi-chassis technology (stacking, Cisco VSS or vPC, or vendor MLAG) that makes the two switches act as one for the bundle.

### In practice
- Build a two-link LACP trunk from an access switch to its distribution switch. On the access switch:

```
ACC1(config)# interface range GigabitEthernet1/0/47 - 48
ACC1(config-if-range)# switchport mode trunk
ACC1(config-if-range)# channel-group 1 mode active
ACC1(config-if-range)# exit
ACC1(config)# interface Port-channel1
ACC1(config-if)# switchport trunk allowed vlan 10,20,30
```

- Repeat on the distribution switch, using its own ports and `channel-group 1 mode active`. The switches create `Port-channel1` automatically when the first member is added.
- Do the work in a quiet window and add the cables, or enable the ports, only after both ends are configured. A half-configured bundle can cause a loop or drop traffic.
- Verify, as the next lesson also uses:

```
ACC1# show etherchannel summary
ACC1# show interfaces trunk
ACC1# show lacp neighbor
```

- In `show etherchannel summary`, `Po1(SU)` means the port-channel is Layer 2 and in use. Each member shows `(P)`, meaning it is bundled in the port-channel.
- The same work on a Junos switch uses an `ae` interface:

```
set chassis aggregated-devices ethernet device-count 2
set interfaces ge-0/0/0 gigether-options 802.3ad ae0
set interfaces ge-0/0/1 gigether-options 802.3ad ae0
set interfaces ae0 aggregated-ether-options lacp active
set interfaces ae0 unit 0 family ethernet-switching interface-mode trunk
```

- A Linux server using LACP, for comparison (the switch ports must be in an LACP port-channel):

```
ip link add bond0 type bond mode 802.3ad
ip link set eth0 down
ip link set eth0 master bond0
ip link set eth1 down
ip link set eth1 master bond0
ip link set bond0 up
```

### Common mistakes
- Configuring the members individually and differently, then wondering why one is left out.
- Changing the trunk's allowed VLANs on one member port, or on the physical ports instead of the port-channel.
- Cabling and enabling the ports before the other end is ready.
- Forgetting to save the configuration with `copy running-config startup-config` (Module 14).

### Key terms
- **channel-group**: the interface command that adds a port to a bundle.
- **Port-channel interface**: where shared settings for the bundle are configured.
- **Layer 3 EtherChannel**: a bundle used as a routed link with an IP address.
- **MLAG, vPC, VSS**: technologies that let a bundle end on two switches that act as one.
- **`ae` interface**: the Junos name for an aggregated Ethernet interface.

## Lesson 4: How traffic is balanced

A bundle does not send each frame out of the next link in turn. The switch chooses a link using a hash of fields in the frame, so that every frame in one conversation takes the same link.

{{visual:bundle-hashing}}

### Key ideas
- The switch computes a **hash** from chosen fields of each frame and uses the result to pick a member link. Fields that can go into the hash: source and destination MAC address, source and destination IP address, and source and destination TCP or UDP port.
- The same conversation always produces the same hash, so it always takes the same link. This keeps the frames of one conversation **in order**. Spreading one conversation across links could reorder them.
- So **one flow never uses more than one member link**. Four 1 Gb/s links do not give a single transfer 4 Gb/s. They give four times the capacity to many different flows.
- The result can be **uneven**. If the hash input has little variety (for example, everything goes to one server MAC address), most traffic may land on one link while others sit idle.
- The hash fields are set for the whole switch on many Cisco platforms. The choices and the default depend on the model, so check yours. IP and port-based hashes spread traffic best on routed and server-heavy networks, and MAC-based hashing suits pure Layer 2 networks.
- Each direction is balanced independently. The switch at the other end chooses the link for the traffic coming back.

### In practice
- Show the current method and which link a flow would use:

```
SW1# show etherchannel load-balance
SW1# test etherchannel load-balance interface Port-channel1 ip 192.0.2.10 198.51.100.20
```

- Change the method for the whole switch:

```
SW1(config)# port-channel load-balance src-dst-ip
```

- The available keywords vary by platform. Some models also include Layer 4 ports, for example `src-dst-mixed-ip-port`. Use `port-channel load-balance ?` to see yours.
- Compare the byte counters of the member ports with `show interfaces <port> | include rate` to see whether the balance is reasonable.
- If one link is always full and another is idle, change the hash to include more fields, or add flows that differ in the hashed fields.

### Common mistakes
- Promising a user that a backup or file copy will now run at the combined speed.
- Using a hash that only includes the MAC address on a link to a router or firewall. All traffic then has one source and one destination MAC address, and uses one link.
- Assuming the traffic is split exactly evenly. Hashing is statistical.
- Changing the method on one switch and assuming the other end changes too. Each side makes its own decision.

### Key terms
- **Load balancing**: spreading traffic across the member links of a bundle.
- **Hash**: a value computed from frame fields that selects a member link.
- **Flow**: all the frames in one conversation, such as one TCP connection.
- **Frame reordering**: frames of one conversation arriving out of order, which the hash approach avoids.
- **Polarisation**: uneven balance where most traffic lands on one member.

## Lesson 5: Troubleshoot bundle mismatches

Most bundle problems are two ends that disagree about something. The switch usually tells you which end and what.

### Key ideas
- Start with the status flags in `show etherchannel summary`:
  - `P`: bundled in the port-channel (healthy).
  - `I`: stand-alone, not bundled.
  - `s`: suspended, usually because the port or the other end does not match.
  - `D`: down.
  - `H`: hot standby (more members than the maximum, so this one waits).
  - `w`: waiting to be aggregated.
  - Port-channel flags `SU` mean Layer 2 and in use. `RU` means Layer 3 and in use. `SD` means Layer 2 and down.
- Common causes, in the order to check them:
  1. Physical link problems: bad cable, wrong port, port shut down.
  2. Mode mismatch: `on` against `active`/`passive`, or `passive` against `passive`.
  3. Members that do not match: speed, duplex, trunk or access mode, allowed VLANs, native VLAN.
  4. Different partner devices, for example two cables from one switch going to two different switches.
  5. A port left out of the `channel-group`, or the `channel-group` configured with the wrong number on one side.
- Spanning tree can help or hurt. Cisco's EtherChannel misconfiguration guard can **err-disable** ports when it sees what looks like a one-sided bundle, which protects against loops.

### In practice
- A working order for a ticket:

```
SW1# show etherchannel summary
SW1# show etherchannel 1 detail
SW1# show lacp neighbor
SW1# show interfaces status
SW1# show logging | include EC|CHANNEL|PM
```

- `show lacp neighbor` shows the other side's system ID and the port state. If it shows no neighbor, the other end is not sending LACP: it is down, in static mode, or not part of a bundle.
- Compare the member ports side by side with `show running-config interface <port>`. Look for a single differing line.
- Logs usually name the problem, for example a message that a port is suspended because of a mismatched speed, or that the channel is misconfigured.
- Fix the setting on the physical members or the port-channel interface so all agree, then check that the flags change to `P`. If a port is err-disabled, `shutdown` and `no shutdown` it after fixing the cause.
- Test failure handling: with the bundle healthy, unplug one member and confirm that traffic keeps flowing and that the summary shows the port as down while the port-channel stays `SU`.

### Common mistakes
- Replacing cables again and again when the port-channel flag already shows a configuration mismatch.
- Fixing one end only. Both ends have to agree.
- Removing a port from the group and re-adding it with settings that differ from its peers.
- Not testing failover. A bundle that has never lost a link in testing may not behave as expected when it first does.

### Key terms
- **Suspended port (`s`)**: a port that is kept out of the bundle because of a mismatch.
- **Stand-alone port (`I`)**: a port that is not part of any bundle.
- **Err-disabled**: a port shut down by the switch after a violation.
- **Mode mismatch**: two ends set to modes that cannot form a bundle.
- **Failover test**: removing one member on purpose to confirm the rest carry the traffic.

## Lesson 6: Multi-chassis link aggregation

A normal bundle ends on a single switch, so that switch is still a single point of failure. Multi-chassis link aggregation lets one device bundle links to two different switches and still see one logical partner.

### Key ideas
- **Multi-chassis link aggregation (MLAG)** lets two switches present themselves as one device to a downstream switch, server or firewall. The downstream device builds an ordinary port-channel, with some member links going to each switch.
- If one chassis fails or is rebooted, the bundle keeps running over the links to the other switch. This gives device-level redundancy as well as link-level redundancy.
- Vendors use different names: **vPC** (virtual PortChannel) on Cisco Nexus, **VSS** on some Cisco Catalyst platforms, **MLAG** on Arista, Cumulus and others. Stacking, such as StackWise, achieves a similar result by making several switches one logical unit.
- The two peers synchronize over a **peer link** and check each other's health over a separate **keepalive** path. Both are essential.
- The downstream device needs no special feature. It runs standard LACP, and both peers use the same LACP system ID so it believes it is talking to one switch.
- **Split brain** happens when the peers lose both the peer link and the keepalive and each acts as if the other is dead. Good designs make the keepalive independent, and the protocol disables ports on one peer to avoid loops.
- Because the two switches form a loop-free design without Spanning Tree blocking links, all uplinks can carry traffic.

### In practice
- A common design is two top-of-rack or distribution switches as an MLAG pair, with servers and access switches each connected to both.
- A sketch of the Cisco Nexus vPC setup on one peer:

```
feature lacp
feature vpc
vpc domain 10
  peer-keepalive destination 192.0.2.2 source 192.0.2.1 vrf management
interface port-channel1
  switchport mode trunk
  vpc peer-link
interface port-channel20
  switchport mode trunk
  vpc 20
interface Ethernet1/10
  channel-group 20 mode active
```

The second peer gets the mirror configuration, and the downstream device bundles its two links with LACP.
- Verify with `show vpc` and `show port-channel summary`. Look for the peer status, the keepalive status and consistency checks passing.
- Plan upgrades one peer at a time, and check the bundle is up through the other peer before you touch the second.

### Common mistakes
- Running the keepalive over the peer link, so one failure removes both.
- Configuration that differs between peers, such as VLANs or port settings, which can suspend the bundle.
- Assuming MLAG removes the need for a tested failover. Reboot one peer in a maintenance window and watch.
- Mixing vendors' MLAG features. They are not interoperable between vendors.

### Key terms
- **MLAG / vPC**: two switches acting as one partner for a bundle.
- **Peer link**: the link between the two peers that carries synchronization and some traffic.
- **Peer keepalive**: a separate path used to confirm the other peer is alive.
- **Split brain**: both peers acting as active because they cannot see each other.
- **Dual-homed**: connected to two switches for redundancy.

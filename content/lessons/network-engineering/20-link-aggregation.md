# Module 20: Link Aggregation

One cable between two switches is a single point of failure and a ceiling on speed. Link aggregation bundles several physical links into one logical link, so you get more capacity and the bundle survives the loss of a cable. This module covers why you aggregate links, how LACP and static bundles differ, how to configure and verify a bundle, how traffic is spread across its members, and how to find the mismatches that stop a bundle from forming.

## Lesson 1: Why aggregate links

Picture a small office with forty staff on the second floor. Their access switch, ACC1, connects to the distribution switch in the comms room with one 1 Gb/s cable. On a quiet morning nobody notices. By mid-afternoon people are uploading to the file server, a video call is running in every meeting room, and the help desk gets tickets saying "the network is slow". When you look at ACC1's uplink, it is running at 95% of its capacity. A few weeks later someone trips over a patch lead, and the whole floor loses the network at once. This lesson is about one fix for both problems, and about why that fix is often cheaper than buying faster hardware.

### Two problems with a single uplink

A single cable between two switches has two weaknesses. The first is **capacity**. Every device on ACC1 that talks to something outside the floor shares that one 1 Gb/s link. When the combined demand is higher than the link can carry, frames queue up in the switch, and when the queue is full the switch drops them. Users feel this as slow file copies and choppy calls.

The second weakness is **fragility**. The link is a single point of failure: a bad cable, a failed port or a loose connector cuts off everything behind it. You might think the answer is simply to run a second cable. But if you plug a second cable between the same two switches, you create a loop. In Module 19 you saw that Spanning Tree Protocol (STP) deals with loops by blocking all but one of the redundant links. So the second cable would be there as a spare, carrying nothing until the first one failed, and even then the failover would take time while spanning tree recalculated.

### The idea: many cables, one logical link

**Link aggregation** solves this by joining two or more physical Ethernet links between the same pair of devices into one **logical link**. The standard that defines it is IEEE 802.1AX. You will also see it called 802.3ad, which is the name it had when it was part of the 802.3 Ethernet standard. Vendors use their own names for the same idea. Cisco calls a bundle an **EtherChannel** and the logical interface a **port-channel**. Other vendors say LAG (link aggregation group), bond, trunk group, or `ae` interface on Juniper Junos. Each physical cable in the bundle is a **member link**.

The key point is that the rest of the network sees one link, not several. Spanning tree treats the bundle as a single connection, so it does not see a loop and does not block anything. All the member links forward traffic at the same time.

Picture several member links running between the same two switches, appearing to everything else as one pipe, with traffic from different conversations spread across the members. How the switch decides which member to use is the subject of Lesson 4, where a diagram shows it.

### What you get: bandwidth and redundancy

Bundling gives you two benefits. The first is more **bandwidth**. Four 1 Gb/s links in a bundle can carry up to 4 Gb/s in total. For ACC1, adding a second and a third cable and bundling all three takes the uplink from 1 Gb/s to 3 Gb/s without buying any new switches.

The second benefit is **redundancy**. If one member fails, the switch notices that the port is down, removes it from the bundle and sends everything over the remaining members. The logical link itself stays up. In practice this recovery is very fast, typically well under a second, because the switch only has to change which member it chooses for each conversation. There is no spanning tree recalculation. Users on a video call may notice a short glitch, but the call survives.

This is why many designs bundle every uplink: access to distribution, distribution to core, and links from switches to busy servers, firewalls and hypervisors. The bundle is usually configured as a trunk (Module 17), so every VLAN crosses it.

### What a bundle does not do

Be careful not to promise more than a bundle can deliver. A bundle is not one faster cable. It adds capacity for many conversations running at once, but any single conversation, such as one file copy, travels over one member link and is limited to that member's speed. You will see exactly why in Lesson 4. If your problem is a single backup job that is too slow, three 1 Gb/s cables will not help it. A 10 Gb/s link will.

A bundle also adds no protection against a failure that hits all the cables together. If your three cables run through the same patch panel and the same conduit, one cut, or one failed switch at either end, still takes everything down. Lesson 6 covers bundles that end on two switches to protect against the second case.

Finally, a bundle uses up ports on both switches. Three uplinks to the distribution layer means three ports there too, so count the ports on both sides before you promise the capacity.

### In practice

- Check utilisation on the congested uplink first. If a 1 Gb/s link sits near 90% during working hours, adding two cables and bundling them is often cheaper than buying 10 Gb/s optics and ports.
- Plan the cabling before you configure anything: which ports on each switch, the same speed on every member, and both ends connecting to the same two devices.
- Run the finished bundle as a trunk if it carries several VLANs, as you configured in Module 17.

### Common mistakes

- Expecting one large file transfer to use all the links. It will not (Lesson 4).
- Bundling links with no plan for the failure case. If both cables run through the same patch panel or conduit, one cut still takes the network down.
- Forgetting that more links means more ports used on both switches.

### Key ideas

- Link aggregation joins several physical links between the same two devices into one logical link, defined by IEEE 802.1AX.
- Cisco calls the bundle an EtherChannel and its logical interface a port-channel; other vendors use LAG, bond or `ae`.
- A bundle adds bandwidth and survives the loss of a member link without a spanning tree recalculation.
- Spanning tree sees the bundle as one link, so all members forward at once.
- One conversation still uses only one member link.

### Key terms

- **Link aggregation (LAG)**: combining several physical links into one logical link.
- **EtherChannel**: Cisco's name for a link bundle.
- **Port-channel**: the logical interface that represents a bundle on Cisco devices.
- **Member link**: one physical port in a bundle.
- **IEEE 802.1AX**: the standard that defines link aggregation and LACP.

## Lesson 2: LACP and static bundles

Suppose you have cabled three links between ACC1 and the distribution switch DS1, and configured both ends to treat them as a bundle. What stops a mistake, like one cable accidentally landing on a third switch, from creating a loop or sending traffic into the void? The answer depends on whether the two ends simply trust their configuration or actively talk to each other. This lesson compares the two approaches and explains the modes you will configure.

### Why the two ends need to agree

A bundle only works if both switches treat the same set of cables as one logical link. If ACC1 thinks three ports are one link, but DS1 treats them as three separate ports, then frames can arrive on one member and be forwarded back out on another. To DS1 that looks like a loop, and the result can be a broadcast storm or the same MAC address appearing on different ports.

There are two ways to reach agreement. The switches can **negotiate**, exchanging messages over the member links until both are satisfied, or an administrator can **force** the bundle on both ends and trust that both are right.

### LACP: negotiating a bundle

The **Link Aggregation Control Protocol (LACP)** is the standard way to negotiate. It is part of IEEE 802.1AX, so it works between different vendors. Over every member link, each switch sends small messages called **LACPDUs** (LACP data units). A message says who the sender is, using a system priority and its MAC address, and which port it is sending from. When a switch receives a LACPDU, it learns who is at the other end of that cable.

A link is added to the bundle only when the two ends agree that this cable connects the same two systems as the other members. So if one cable is accidentally plugged into a third switch, the LACPDUs show a different partner, and the switch keeps that port out of the bundle instead of letting it cause trouble. LACP keeps sending messages, which also lets it notice a link that has stopped working properly even when the port light is still green. By default the messages go out every 30 seconds (a "slow" rate), or every second with the "fast" option.

### Active and passive modes

On each port you choose an LACP mode:

- `active`: the port starts negotiation by sending LACPDUs.
- `passive`: the port stays quiet and only replies if it hears LACPDUs from the other side.

Think of it as a conversation. An active port walks up and says hello; a passive port waits to be spoken to and then answers. Two active ports both say hello and carry on happily. One active and one passive also works, because the passive side hears the greeting and replies. Two passive ports will each wait for the other to speak first, so nothing ever happens, and the bundle never forms even though the cables and the settings look correct. Because a passive port never speaks first, the two-passive case is easy to miss. The table shows which pairings work.

| One side | Other side | Bundle forms? |
| --- | --- | --- |
| active | active | Yes |
| active | passive | Yes |
| passive | passive | No: neither side starts |
| on | on | Yes (static) |
| on | active or passive | No: a static port does not talk LACP |

### Static bundles

The alternative is a **static bundle**. On Cisco this is `mode on`. No messages are exchanged. The switch simply puts the ports into the bundle and starts using them. It is simple and works with equipment that cannot run LACP. The danger is that nothing checks the other end. If one cable is in the wrong port, or the far end was configured differently, the switch does not notice, and you can get loops or lost traffic. If one end is static and the other runs LACP, the LACP end hears nothing back and refuses to bundle.

### PAgP, the older Cisco protocol

Before LACP existed, Cisco created its own protocol, the **Port Aggregation Protocol (PAgP)**. It plays the same role, with modes called `desirable` (like active) and `auto` (like passive). Because PAgP is Cisco-only, a Cisco switch running PAgP cannot form a bundle with a switch from another vendor, and the two protocols cannot be mixed in one bundle. You will still meet PAgP on older all-Cisco networks, so recognise the `desirable` and `auto` keywords when you see them, but for anything new, use LACP.

### How many links and who is in charge

LACP lets each switch put ports in its bundle, up to a platform limit. On Cisco Catalyst switches you can configure up to 16 ports in an LACP bundle, but only up to eight forward at once; the rest wait as hot standby (Lesson 5). Most real uplinks use two to four, because beyond that you are usually better off moving to a faster link. When the two switches disagree about which ports belong in the bundle, the switch with the lower system priority (default 32768, and then the lower system ID, which is derived from its MAC address) decides which ports are active, so you will rarely need to touch this setting. It is worth knowing that the decision exists, because it explains why a bundle with more cables than the limit puts the extra ones on standby instead of failing outright.

A last point about speed: every member of an LACP bundle should run at the same speed. LACP will not mix a 1 Gb/s port with a 10 Gb/s port in one bundle, and trying to do so is one of the member mismatches you will troubleshoot in Lesson 5.

### In practice

- Set `channel-group <number> mode active` on both ends. A bundle forms reliably, and a mismatch shows up as a port that stays out of the bundle instead of failing silently.
- Reserve `mode on` for equipment that cannot run LACP, and write that into the documentation for that bundle.
- Servers and hypervisors do the same job with a different name. On Linux the bonding mode is `802.3ad`, also called mode 4, and it needs a switch port-channel running LACP.
- Check negotiation with `show lacp neighbor` on a Cisco switch. It lists the partner's system ID for each member, which is how you confirm that all cables go to the device you expect.

### Common mistakes

- Setting both ends to `passive`. Nobody starts the negotiation, so the bundle never comes up.
- Using `on` on one side and `active` on the other. This is among the most common bundle failures.
- Using PAgP modes when the partner supports only LACP.

### Key ideas

- A bundle works only if both ends agree on which cables belong to it.
- LACP negotiates the bundle with LACPDUs, checks the partner on every link, and keeps checking while the bundle is up.
- At least one side must be `active` for LACP to start; two `passive` ends never form a bundle.
- A static bundle (`mode on`) does no checking and cannot be combined with LACP on the other end.
- PAgP is Cisco's older protocol; prefer LACP.

### Key terms

- **LACP**: the standard protocol that negotiates a bundle.
- **LACPDU**: the frame LACP uses to exchange information between the two ends.
- **PAgP**: Cisco's older, proprietary negotiation protocol.
- **Static bundle**: a bundle formed with no negotiation protocol (`mode on`).
- **Active and passive**: LACP modes that start or only answer negotiation.

## Lesson 3: Configure a link aggregation group

You now know what a bundle is and how the two ends agree. This lesson builds one. The task is the one from Lesson 1: bundle two uplinks from the access switch ACC1 to the distribution switch DS1, as an LACP trunk carrying VLANs 10, 20 and 30. The same steps apply on other platforms, and the end of the lesson shows how Junos and Linux do it.

### The pattern: members first, shared settings on the port-channel

On a Cisco IOS switch there are two kinds of interface involved. The **physical interfaces** are the cables. The **port-channel interface** is the logical interface that stands for the whole bundle. When you add a physical port to a bundle with the `channel-group` command, the switch creates the matching `Port-channel` interface automatically if it does not exist.

The number after `channel-group` only identifies the port-channel on that one switch. It does not have to match the number on the other end, but using the same number on both makes the network easier to read and document.

Settings you apply to the port-channel interface, such as the trunk mode and allowed VLANs, are copied to every member. So the working method is: put the ports in the group, then configure the shared settings once on the port-channel instead of on every port.

### What members must have in common

For a port to join and stay in a bundle, it has to match the others in the same bundle. The switch compares speed, duplex, whether the port is access or trunk, the access VLAN or the trunk's allowed VLANs, and the native VLAN. If one port differs, the switch will not add it, or it suspends it. That is a safety measure: a port with different settings could carry traffic that the rest of the bundle would handle wrongly. In Lesson 5 you will see how this appears in the output.

### Building the LACP trunk

Before you type anything, write down the plan: ACC1 ports 47 and 48 go to DS1 ports 1 and 2, both pairs at 1 Gb/s full duplex, carrying VLANs 10, 20 and 30. Having the plan on paper lets you check each end against it later. On ACC1, select both ports, set them to trunk, and join them to channel group 1 in `active` mode:

```
ACC1(config)# interface range GigabitEthernet1/0/47 - 48
ACC1(config-if-range)# switchport mode trunk
ACC1(config-if-range)# channel-group 1 mode active
ACC1(config-if-range)# exit
ACC1(config)# interface Port-channel1
ACC1(config-if)# switchport trunk allowed vlan 10,20,30
```

The first part of the command (`interface range ... - 48`) applies the following lines to both ports. `switchport mode trunk` makes each port a trunk. `channel-group 1 mode active` puts them in port-channel 1 using LACP. Then you move to `Port-channel1`, which now exists, and set the allowed VLANs there. On some switch models you must also set the trunk encapsulation first with `switchport trunk encapsulation dot1q`; the model decides.

Repeat the same on DS1 with its own ports and `channel-group 1 mode active`. Do the work in a quiet period, and connect the cables, or enable the ports, only after both ends are configured. A half-configured bundle is a good way to cause a loop.

### Verifying

Three commands tell you whether it worked:

```
ACC1# show etherchannel summary
ACC1# show interfaces trunk
ACC1# show lacp neighbor
```

In `show etherchannel summary`, look at the line for `Po1`. The flags `(SU)` mean it is a Layer 2 port-channel and in use. Each member port is listed with `(P)`, meaning it is bundled in the port-channel. `show interfaces trunk` shows the port-channel as a trunk with the VLANs you allowed. `show lacp neighbor` lists the partner for each member, which proves that every cable reaches the switch you expect. If a member you configured is missing from the summary, or `Po1` shows `SD` (down), go straight to Lesson 5.

### Layer 3 bundles

A bundle does not have to be a switch trunk. You can also make a **Layer 3 EtherChannel**: on the port-channel interface, use `no switchport` and assign an IP address, and the bundle becomes a routed link between two devices instead of a Layer 2 trunk. The members then carry routed packets, not VLAN-tagged frames. This is common between the distribution and core layers, where you want the extra capacity without spanning tree or VLANs getting involved at all. Cisco's configuration steps create the port-channel interface first, give it `no switchport` and the IP address, and then put `no switchport` and `channel-group` on each member port. The member ports carry no IP address of their own: the address belongs to the port-channel.

### The same job on other platforms

On Juniper Junos, the logical interface is an `ae` interface, and you tell the device how many exist:

```
set chassis aggregated-devices ethernet device-count 2
set interfaces ge-0/0/0 gigether-options 802.3ad ae0
set interfaces ge-0/0/1 gigether-options 802.3ad ae0
set interfaces ae0 aggregated-ether-options lacp active
set interfaces ae0 unit 0 family ethernet-switching interface-mode trunk
```

On a Linux server, a bond made with the `iproute2` tools does the same job. The switch ports it plugs into must be in an LACP port-channel:

```
ip link add bond0 type bond mode 802.3ad
ip link set eth0 down
ip link set eth0 master bond0
ip link set eth1 down
ip link set eth1 master bond0
ip link set bond0 up
```

Each interface is taken down before it can be added to the bond, and the bond itself is brought up last. These commands do not survive a reboot; a real server keeps the bond in its network configuration files. The point to take away is that the three platforms need the same three ingredients: member ports, a logical interface, and LACP switched on at both ends.

### In practice

- After building the bundle, unplug one cable and run `show etherchannel summary` again. The member should drop out while `Po1` stays `SU`. Plug it back and watch it return to `P`.
- Save the configuration with `copy running-config startup-config` (Module 14), or the bundle will vanish at the next reboot.

### Common mistakes

- Configuring each member by hand with different settings, then wondering why one is left out.
- Changing allowed VLANs on a physical port instead of on the port-channel.
- Cabling and enabling the ports before the other end is ready.
- Forgetting to save the configuration.

### Key ideas

- Add ports to a bundle with `channel-group`; the switch creates the `Port-channel` interface.
- Configure shared settings on the port-channel, not on each member.
- All members must match in speed, duplex, mode and VLAN settings.
- Verify with `show etherchannel summary`: `(SU)` for the port-channel and `(P)` for each member.
- A bundle can also be a routed Layer 3 link.

### Key terms

- **channel-group**: the interface command that adds a port to a bundle.
- **Port-channel interface**: where shared settings for the bundle are configured.
- **Layer 3 EtherChannel**: a bundle used as a routed link with an IP address.
- **`ae` interface**: the Junos name for an aggregated Ethernet interface.
- **Bond**: the Linux name for an aggregated interface.

## Lesson 4: How traffic is balanced

You have built the three-link bundle between ACC1 and DS1, and a user complains that her backup to the file server still runs at 1 Gb/s, even though the bundle is 3 Gb/s. Meanwhile, when you look at the ports, one member is busy and another is nearly idle. Both observations come from how a bundle chooses a link, which is what this lesson explains.

### Why frames are not sent in rotation

The obvious way to use three links would be to send the first frame on link 1, the second on link 2, the third on link 3, and repeat. That is called round robin, and it has a serious flaw. The frames of one conversation, such as a single download, would travel over different cables, each with slightly different delay. They could arrive out of order at the other end. TCP can cope with reordering, but it slows down when it happens, and some applications handle it badly. Switches therefore avoid it.

### How the hash chooses a link

Instead, the switch computes a **hash** for each frame. A hash is a number calculated from chosen fields in the frame, the same way every time. The switch then uses that number to pick one member link. The fields it can use are the source and destination MAC address, the source and destination IP address, and the source and destination TCP or UDP port.

{{visual:bundle-hashing}}

In the diagram, follow one conversation. Every frame in it has the same addresses and ports, so every frame produces the same hash and takes the same member. A different conversation, with different addresses or ports, produces a different hash and may take a different member. This is the central rule: **a conversation (a flow) always uses one member link**. It keeps the frames of a flow in order, and it is why the user's backup cannot go faster than one member. Three 1 Gb/s links give three times the capacity to many different flows, not three times the speed to one.

Here is the hash at work with real numbers. Suppose two users, at 192.0.2.10 and 192.0.2.11, both copy files to the server at 198.51.100.20. Their source IP addresses differ, so the two copies produce different hashes, and the switch may place them on different members, each running at up to 1 Gb/s. Add a third user and the same thing happens again, although two of the three may share a member. The total throughput of the bundle is therefore best seen as capacity for many users together. A single user will never see more than 1 Gb/s.

### Why the result can be uneven

A hash spreads traffic only if the inputs vary. Suppose the bundle connects a switch to a router, and the hash uses MAC addresses only. Every frame going toward the internet has the same source MAC address behind the switch's side and the same destination MAC address, the router's. Every frame produces the same hash, so everything lands on one member while the others sit idle. This is sometimes called polarisation.

The fix is to hash on fields that vary: IP addresses, or IP addresses plus TCP or UDP ports. Even then, hashing is statistical. With only a handful of large flows, two of them can land on the same member by chance, and you will not see a perfectly even split.

### Each direction decides for itself

The two switches choose independently. ACC1 picks the member for traffic going to DS1, and DS1 picks the member for traffic coming back. Changing the hash method on one switch does not change the other. A server that sends little and receives much can use a different method on each end. This also means that when you tune balancing, you must think about both directions: the file server's replies to users, which are most of the traffic, are balanced by the server's own switch, not by ACC1. If DS1 hashes poorly, adding variety on ACC1 will not fix it.

### Checking and changing the method

On many Cisco switches the load-balancing method is set for the whole switch, and what you can choose depends on the model. To see the current method (on the Catalyst 9300 the default is `src-mac`, which is one reason a MAC-only hash often looks uneven):

```
SW1# show etherchannel load-balance
```

Some older Catalyst platforms can also tell you which member a flow would use, without sending any traffic, with a command like this:

```
SW1# test etherchannel load-balance interface Port-channel1 ip 192.0.2.10 198.51.100.20
```

Cisco documents this command in an old tech note for the Catalyst 3750 and 6500 families, but not in the current Catalyst 9300 command reference, and users report that newer IOS XE switches reject it. If yours says `Invalid input`, rely on `show etherchannel load-balance` and the per-member traffic rates instead.

To change the method, for example to source and destination IP address:

```
SW1(config)# port-channel load-balance src-dst-ip
```

Use `port-channel load-balance ?` to list the keywords your model accepts. Some include Layer 4 ports. As a rule, IP-based or IP-and-port-based hashing spreads traffic best on routed and server-heavy networks, while MAC-based hashing suits a purely Layer 2 network with many hosts.

### In practice

- Compare the traffic rate on each member with `show interfaces GigabitEthernet1/0/47 | include rate`. A large difference may be normal, or a sign that your hash lacks variety.
- If one link is always full and the others are idle, change to a hash with more fields, or look at whether most traffic is between the same two hosts.
- When a user asks why a transfer is not faster after you added links, explain that one flow uses one member, and suggest running several transfers in parallel.

### Common mistakes

- Promising a user that a single file copy or backup will run at the combined speed.
- Using a MAC-only hash on a link to a router or firewall, so almost everything uses one link.
- Assuming the traffic is split evenly.
- Changing the method on one switch and assuming the other end changes too.

### Key ideas

- A switch picks a member link by hashing fields from each frame.
- Frames of one flow always use the same member, which keeps them in order.
- One flow can never use more than one member's speed.
- Poor variety in the hashed fields causes uneven balance.
- Each direction is balanced independently by the sending switch.

### Key terms

- **Load balancing**: spreading traffic across the member links of a bundle.
- **Hash**: a value computed from frame fields that selects a member link.
- **Flow**: all the frames in one conversation, such as one TCP connection.
- **Frame reordering**: frames of one conversation arriving out of order, which the hash approach avoids.
- **Polarisation**: uneven balance where most traffic lands on one member.

## Lesson 5: Troubleshoot bundle mismatches

A ticket arrives: "The new bundle between ACC1 and DS1 is up, but we only get one link of speed." You run `show etherchannel summary` and one port shows `(s)` instead of `(P)`. Nearly all bundle problems are two ends that disagree about something, and the switch usually tells you what. This lesson teaches you to read what it says and work through the causes in a sensible order.

### Reading the flags

Everything starts with `show etherchannel summary`. Each port and each port-channel carries flags in brackets.

| Flag | Meaning |
| --- | --- |
| P | Bundled in the port-channel (healthy) |
| I | Stand-alone, not bundled |
| s | Suspended, usually because the port or the far end does not match |
| D | Down |
| H | Hot standby (more members than the maximum, so this one waits) |
| w | Waiting to be aggregated |

For the port-channel itself, the first letter says whether it is Layer 2 (`S`) or Layer 3 (`R`), and the second says whether it is in use (`U`) or down (`D`). So `SU` is a Layer 2 port-channel in use, `SD` a Layer 2 port-channel that is down, and `RU` a Layer 3 port-channel in use. A healthy trunk bundle shows `Po1(SU)` with every member marked `(P)`. The flags tell you where to look. A single `s` means that one port is the problem: the switch has looked at it, found that it does not match the others, and kept it out on purpose. A port-channel in `SD` with all members `D` or `I` usually means nothing is negotiating at all, so look at the modes and the physical links. A member with `I` while its partner is bundled often means the far end is not sending LACP.

Back to the ticket. You see `Gi1/0/47(P)` and `Gi1/0/48(s)`. The bundle exists and carries traffic over port 47 only, which matches the complaint. Because one member is `s` and the other is healthy, the cable and the modes are probably fine, and you should compare the two ports' settings. This kind of reading, from flag to likely cause, is the skill the lesson is meant to build.

### Causes, in the order to check them

Work from the simplest cause to the most complicated. Doing it in order saves time because the simple causes are by far the most common, and each step rules out a whole class of problem before you look at the next. The same order works for a bundle that never came up and for one that worked yesterday and stopped today.

1. **The physical link.** A bad cable, a wrong port or a port that was shut down. Check `show interfaces status` for each member before anything else.
2. **A mode mismatch.** `on` against `active` or `passive`, or `passive` against `passive`. Compare the `channel-group` lines on both ends.
3. **Members that differ.** Speed, duplex, trunk or access mode, allowed VLANs or native VLAN. One port with a different setting is suspended.
4. **The wrong partner.** Two cables from one switch that end on two different switches. LACP spots this, because the partner IDs differ.
5. **Wrong group on one side.** A port forgotten in the `channel-group`, or a number mistyped.

Cisco switches also protect against mismatched bundles. The Catalyst 9300 guide says misconfigured ports are suspended to prevent loops, and some platforms can go further and put a port into the **err-disabled** state, meaning the switch shut it down to protect the network (the EtherChannel misconfiguration guard, which is configured with spanning tree). Check which behaviour your model has with `show logging`.

### Using the commands

A sensible order for a ticket:

```
SW1# show etherchannel summary
SW1# show etherchannel 1 detail
SW1# show lacp neighbor
SW1# show interfaces status
SW1# show logging | include EC|CHANNEL|PM
```

`show etherchannel 1 detail` lists each member with its state and LACP partner details. `show lacp neighbor` shows what the other side is sending. If it shows no neighbour for a port, the far end is not sending LACPDUs: the cable or port is down, the other end is static, or the other end is not in a bundle at all. `show logging` often names the problem directly, for example that a port was suspended because of a mismatched speed.

To find the single differing line, compare the members side by side:

```
SW1# show running-config interface GigabitEthernet1/0/47
SW1# show running-config interface GigabitEthernet1/0/48
```

### Fixing it

Make the setting the same on every member, and on the port-channel, at both ends. Then run `show etherchannel summary` again until the flag becomes `P`. If a port is err-disabled, fix the cause first and then run `shutdown` followed by `no shutdown` on it to bring it back. Changing the setting on only one end does not help, because a bundle exists only when both ends agree. In the ticket above, the comparison of the two running configurations shows that port 48 was left as an access port while port 47 is a trunk. Setting it to `switchport mode trunk`, and checking that the summary changes to `(P)`, closes the ticket. If you had changed the port-channel's allowed VLANs and the member still refused, you would check that the change really reached the members and that the same change was made on DS1.

### Testing failure on purpose

A bundle you have never seen fail is a bundle you do not know. When the bundle is healthy and you have a maintenance window, unplug one member. Traffic should keep flowing, the summary should show that port as down, and `Po1` should stay `SU`. Plug it in again and confirm it returns to `P`. Do this for each member in turn, ideally while a continuous `ping` runs from a device behind the bundle, so you can see how many replies are lost when a link drops. One or two lost replies is normal; a long gap means the bundle is not doing what you designed it to do, and you want to find that out in a maintenance window, not during an outage.

Failover also matters at the other end of the lifetime of a bundle. When you add a new member later, add it the same way as the first ones, with the same settings, so that the bundle grows without anyone having to restart the other members.

### In practice

- Tick off the order: cable, mode, member settings, partner, group number. Most tickets end at step two or three.
- When the logs show a port suspended, fix the setting and watch for the change to `P` before telling the user it is done.
- Write down the final working configuration for both ends in the ticket, so the next engineer can compare against it.

### Common mistakes

- Replacing cables again and again when the flags already show a configuration mismatch.
- Fixing only one end of the bundle.
- Removing a port from the group and re-adding it with settings that differ from the others.
- Never testing failover.

### Key ideas

- `show etherchannel summary` flags tell you which port is healthy (`P`), suspended (`s`), stand-alone (`I`) or down (`D`).
- Check the physical link first, then the mode, then the member settings, then the partner.
- `show lacp neighbor` shows whether the other end is speaking LACP at all.
- Both ends must be fixed, and err-disabled ports need `shutdown` and `no shutdown` after the cause is gone.
- Test failover by removing one member on purpose.

### Key terms

- **Suspended port (`s`)**: a port that is kept out of the bundle because of a mismatch.
- **Stand-alone port (`I`)**: a port that is not part of any bundle.
- **Err-disabled**: a port shut down by the switch after a violation.
- **Mode mismatch**: two ends set to modes that cannot form a bundle.
- **Failover test**: removing one member on purpose to confirm the rest carry the traffic.

## Lesson 6: Multi-chassis link aggregation

A bundle protects you from a cable failing. It does not protect you from a switch failing, because every member ends on the same two switches. If DS1 loses power or needs a reboot for a software upgrade, the whole bundle goes down with it, and so does everything attached below. This lesson shows how to remove that last single point of failure.

### The idea: two switches pretending to be one

**Multi-chassis link aggregation (MLAG)** lets two separate switches present themselves to a downstream device as one switch. The downstream device, such as an access switch or a server, builds an ordinary port-channel, but some of its member links go to one switch and some to the other. From its point of view it is talking to a single partner, so it needs no special feature. It just runs standard LACP, and it does not know, or need to know, that two switches stand behind the partner it sees.

Suppose ACC1 has two uplinks: one to DS1 and one to DS2, where DS1 and DS2 form an MLAG pair. If DS1 fails, ACC1 loses one member and keeps working over the link to DS2. This is redundancy for the whole device, not just for a cable.

### Different names, same goal

Vendors call this by different names. On Cisco Nexus switches it is **vPC** (virtual PortChannel). On some Cisco Catalyst platforms it is **VSS** (Virtual Switching System), where two chassis become one logical switch. Arista, Cumulus Linux and others call it MLAG. **Stacking**, such as Cisco StackWise, reaches a similar result by physically joining several switches into one logical unit. The technologies are not interoperable between vendors, so both peers must come from the same family. Only the downstream device is vendor-neutral: a Cisco vPC pair can serve an Arista switch or a Linux server, as long as that device speaks standard LACP. This is why MLAG is popular in data centres, where racks of servers connect to a pair of top-of-rack switches.

### How the two peers stay in step

For the two switches to act as one, they must share information. They do this over two connections.

The **peer link** is a high-speed link, itself usually a bundle, between the two switches. It carries synchronisation messages, such as MAC address tables, and it can carry traffic that has to cross from one peer to the other.

The **peer keepalive** is a separate, lightweight path used only to check that the other peer is alive. It should not run over the peer link. Both peers also present the same LACP system ID to downstream devices, which is how a downstream switch believes it is talking to one partner.

### Split brain

Imagine the peer link fails, and the keepalive is carried over the same path so it fails too. Each switch then thinks the other is dead and both start acting as the sole active device. This is **split brain**. Both would forward traffic for the same bundles, which can cause loops and duplicated addresses. A good design makes the keepalive independent of the peer link, for example over the management network, and the protocol has a rule for which peer keeps its ports up and which shuts its downstream ports down when the peer link is lost.

### Why it simplifies the network

With plain bundles to two separate switches, spanning tree would block one of the paths. With MLAG, the downstream device sees one logical link, so there is no loop for spanning tree to break and every uplink carries traffic. You get both capacity and device-level redundancy. Spanning tree still runs as a safety net against cabling mistakes, but in normal operation it has nothing to block on those links. Compared with the design in Lesson 1, where one switch is still a single point of failure, this removes the last weakness: a cable, a port or a whole switch can fail without the floor losing its network.

There is a cost. The pair is more complex to configure and upgrade than two independent switches, and the two peers depend on each other's configuration being consistent. For a small office a single bundle is usually enough; MLAG earns its place where an outage on one switch must not be noticed.

### A sketch of a vPC configuration

On a Cisco Nexus switch, one peer looks like this:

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

`vpc domain 10` names the pair, and `peer-keepalive` gives the addresses the two peers use to check each other, here over the management VRF. `port-channel1` is the peer link, marked with `vpc peer-link`. `port-channel20` is the bundle to a downstream device, marked `vpc 20`; the other peer uses the same `vpc 20` on its own port toward the same device, which is how the two are tied together. The second switch gets a mirror configuration with the keepalive addresses swapped. The downstream device simply bundles its two links with LACP.

### In practice

- Use `show vpc` and `show port-channel summary` on Nexus to check the peer status, the keepalive and the consistency checks.
- Upgrade one peer at a time. Confirm the bundles are up through the other peer before you touch the second.
- Keep VLANs and port settings identical on both peers; MLAG compares them.

### Common mistakes

- Running the keepalive over the peer link, so one failure removes both.
- Configuration that differs between peers, which can suspend the bundle.
- Assuming MLAG removes the need to test failover. Reboot one peer in a maintenance window and watch.
- Mixing vendors' MLAG features.

### Key ideas

- MLAG lets two switches act as one partner for a bundle, giving device-level redundancy.
- The downstream device runs ordinary LACP and needs nothing special.
- The peer link synchronises the pair; the separate keepalive confirms the peer is alive.
- Split brain happens when each peer thinks the other is dead.
- Names differ by vendor: vPC, VSS, MLAG, stacking.

### Key terms

- **MLAG / vPC**: two switches acting as one partner for a bundle.
- **Peer link**: the link between the two peers that carries synchronisation and some traffic.
- **Peer keepalive**: a separate path used to confirm the other peer is alive.
- **Split brain**: both peers acting as active because they cannot see each other.
- **Dual-homed**: connected to two switches for redundancy.

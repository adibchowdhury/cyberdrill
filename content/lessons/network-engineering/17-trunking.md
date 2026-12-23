# Module 17: Trunking

VLANs only help if they can span more than one switch. A building has several switches on different floors, and Finance staff on floor 1 and floor 3 must share VLAN 10. You cannot run a separate cable for every VLAN, so switches use a trunk: one link that carries many VLANs at once. This module covers how 802.1Q tags frames, how to configure trunk ports, what the native VLAN is, how to limit which VLANs a trunk carries, and why you should turn off automatic trunk negotiation.

## Lesson 1: 802.1Q tagging

In Module 16 you split one switch into separate VLANs, so that Finance and Staff traffic cannot mix. That works neatly on one switch, but a real building has several. Suppose the Finance team sits on floors 1 and 3, each floor has its own switch, and the two switches are joined by a single cable. Frames from Finance and from Staff now travel down that one cable together. When they arrive, the second switch must know which VLAN each frame belongs to, or it cannot keep the VLANs apart. This lesson explains how a switch marks each frame with its VLAN, what that mark contains and where it exists. By the end you should be able to describe a tagged frame and say which devices ever see the tag.

### The problem on a shared link

Think of the cable between the two switches as a motorway lane shared by traffic for several companies. Every vehicle must carry a label saying which company it belongs to, otherwise the depot at the far end cannot sort the vehicles into the right yards. A switch faces the same problem. A plain Ethernet frame has no field that says "VLAN 10", so something must be added to it before it goes onto a link shared by several VLANs.

You could avoid the problem by running one cable per VLAN, with one port at each end for each VLAN. That works for two VLANs, but with ten VLANs and four floors it means dozens of cables and ports, and every new VLAN means more cabling. The standard solution is to share one link and label the frames.

### The 802.1Q tag

The label is defined by **IEEE 802.1Q**. When a switch sends a frame onto a shared link, it inserts a 4-byte **tag** into the Ethernet frame, between the source MAC address and the EtherType field. The tag has four parts:

| Field | Size | Purpose |
| --- | --- | --- |
| TPID (tag protocol identifier) | 16 bits | Always `0x8100` for a standard VLAN tag. It tells the receiver "a VLAN tag follows" |
| PCP (priority code point) | 3 bits | A priority from 0 to 7, used for quality of service |
| DEI (drop eligible indicator) | 1 bit | Marks a frame that may be dropped first when the link is congested |
| VLAN ID | 12 bits | The number of the VLAN the frame belongs to |

The VLAN ID is the part that matters most for this module. Twelve bits can hold 4,096 values. The values 0 and 4095 are reserved, which is why usable VLANs run from 1 to 4094, the range you met in Module 16. The other fields support priority handling, which later modules on voice and quality of service use.

Adding the tag makes the frame 4 bytes longer. The standard Ethernet maximum of 1518 bytes becomes 1522 bytes for a tagged frame. Modern switches accept this without trouble, though a very old device with a hard 1518-byte limit may drop tagged frames.

### Where tags exist

A link that carries tagged frames for many VLANs is called a **trunk**. A link that carries one VLAN with no tags is an access link, and a port on it is an **access port**, which Module 16 covered. This difference tells you where tags exist: only on the links between network devices. A PC plugged into an access port never sees a tag, because it does not know about VLANs at all.

Follow a frame through the diagram: it enters the first switch untagged on an access port, gets its tag as it leaves on the trunk, and loses it again where it leaves the second switch on an access port.

{{visual:vlan-tagging}}

In words: a Finance PC in VLAN 10 sends an ordinary frame. Switch A receives it on an access port that belongs to VLAN 10, so it knows the VLAN from the port, not from the frame. To send it across the trunk, switch A adds a tag with VLAN ID 10. Switch B receives the tagged frame and reads the ID. It forwards the frame only to VLAN 10 ports, never to VLAN 20 ports, and removes the tag before delivering it to the destination PC. The same trunk may carry a Staff frame tagged 20 immediately afterwards, and the two never mix.

### Where trunks are used

Switch-to-switch links are the most common trunks. Trunks also connect a switch to a router that routes between VLANs (Module 18), and to some servers and wireless access points that need to be in several VLANs at once. In every case, one end of the link must tag frames and the other must understand the tags.

Older Cisco switches also support a Cisco-proprietary trunk format called **ISL**. It is obsolete. Modern switches use 802.1Q only, and some do not accept an `encapsulation` command at all because there is nothing to choose.

### In practice

- A frame from a Finance PC in VLAN 10 arrives on an access port untagged. When switch A sends it over the trunk to switch B, it adds a tag with VLAN ID 10. Switch B reads the tag, forwards the frame only to VLAN 10 ports, and removes the tag before delivering it.
- A packet capture on a trunk (Module 66) shows the tag as `802.1Q Virtual LAN, ID: 10`. If you capture on a PC's own access port, you will not see the tag, because the switch removes it before delivery. This is a quick way to tell whether a port is a trunk or an access port.

```
Ethernet II, Src: aa:bb:cc:00:00:01, Dst: aa:bb:cc:00:00:02
802.1Q Virtual LAN, PRI: 0, DEI: 0, ID: 10
Internet Protocol Version 4, Src: 10.10.10.21, Dst: 10.10.10.30
```

### Common mistakes

- Thinking the PC adds the tag. On a normal access port the switch does it.
- Forgetting the extra 4 bytes when a device on the path has a strict 1518-byte frame limit.
- Confusing an access port carrying a voice VLAN with a trunk. It is still an access port (Module 16).

### Key ideas

- A shared link between switches needs a label on each frame so the far switch knows its VLAN.
- 802.1Q inserts a 4-byte tag with a TPID of `0x8100`, a 3-bit priority, a 1-bit DEI and a 12-bit VLAN ID.
- The 12-bit ID gives usable VLANs 1 to 4094, and tagging raises the maximum frame from 1518 to 1522 bytes.
- Tags exist only on trunks between network devices; end devices on access ports never see them.
- ISL is an obsolete Cisco format; modern switches use 802.1Q.

### Key terms

- **802.1Q**: the IEEE standard for VLAN tagging on Ethernet.
- **Tag**: the 4 bytes added to a frame to identify its VLAN.
- **TPID**: the tag protocol identifier, `0x8100` for a standard VLAN tag.
- **Trunk**: a link that carries traffic for multiple VLANs.
- **Access port**: a switch port that carries a single VLAN, untagged.

## Lesson 2: Configure trunk ports

Once you know that a trunk carries tagged frames, setting one up is simple: you tell each end of the cable to be a trunk, and then check that they agree. The difficulty is not the command but the checking, because a trunk that is half configured does not fail loudly. Users on one floor simply cannot reach their servers on another, and you have to work out why. In this lesson you configure a trunk between two switches, read its status, and learn the faults that account for most trunk problems. By the end you should be able to build a trunk, prove it works and say where to look when it does not.

### Making a port a trunk

Take two switches, SW1 on floor 1 and SW2 on floor 3, joined by a cable between port GigabitEthernet1/0/48 on each. On Cisco IOS, one interface command makes a port an unconditional trunk: `switchport mode trunk`. You enter it on both switches, because each end is configured separately and nothing makes the other end follow. It also helps to add a `description` so the next engineer knows what the port is for.

Some switches, mostly older Layer 3 models, support both ISL and 802.1Q, and then need `switchport trunk encapsulation dot1q` before the mode command. Most current models support only 802.1Q and reject that command with an error, which is normal.

The physical side must also be right. The ports at each end must negotiate the same speed and duplex and the cable must be good. A trunk is a Layer 2 link, so the ports do not need IP addresses. People who have just learnt about routers often try to put an IP address on a trunk port. A port with an IP address is a routed port, which does not carry VLANs and is not a trunk.

### The VLAN must exist at both ends

By default a trunk carries all VLANs, 1 to 4094. But a frame crosses and is delivered only if the VLAN also exists on the switch at the far end. Imagine you create VLAN 150, the Guests VLAN, on SW1 and put a guest PC on it, but you forget to create it on SW2. The trunk carries the tagged frame to SW2, which has no VLAN 150 and cannot deliver it anywhere. This is a very common cause of "the VLAN works on one floor but not the other". The fix is to create the VLAN on every switch that needs it.

### Reading the trunk's state

A trunk does not appear in `show vlan brief`, which lists VLANs and their access ports. To see trunks, use `show interfaces trunk`. It prints several tables, in this order: the trunking ports with their mode, encapsulation, status and native VLAN, then the VLANs allowed on the trunk, then those both allowed and existing on the switch, and finally those in the spanning tree forwarding state. The key words to look for are `trunking` in the Status column and your VLAN numbers in the "allowed and active" row. A second command, `show interfaces <port> switchport`, shows the administrative and operational modes of one port, which lets you spot a port that you configured as a trunk but that is not operating as one.

### Testing the result

A configuration is not proven until traffic flows. Put a PC in VLAN 10 on SW1 and another in VLAN 10 on SW2, with addresses in the same subnet, and ping from one to the other. If the ping works, the trunk, the VLAN and the tagging are all right. If it fails, check in this order: is the trunk up at both ends, does VLAN 10 exist on both switches, and are both PCs on VLAN 10 access ports?

Other vendors do the same job with different words, and the ideas carry over unchanged. A trunk is still a link with tagged frames, and the VLANs must still exist at both ends. In Junos on switches that use the ELS software, a port is set to `interface-mode trunk` and the VLANs it carries are listed as members. Arista EOS is nearly the same as IOS.

A final point on terms, since the words are easy to mix up: you may see several physical cables between two switches bundled into one logical link. That is a different feature, called link aggregation, covered in Module 20, and it can itself be a trunk.

### In practice

- Configure the trunk on both switches. The port name is an example. The `description` line labels the port, and `end` returns to privileged mode before you save:

```
SW1# configure terminal
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# description Trunk to SW2 Gi1/0/48
SW1(config-if)# switchport mode trunk
SW1(config-if)# end
SW1# copy running-config startup-config
```

- Do the same on SW2. Then check. The Status column should read `trunking`, and the VLANs you need should appear in the "allowed and active" list:

```
SW1# show interfaces trunk
Port        Mode         Encapsulation  Status        Native vlan
Gi1/0/48    on           802.1q         trunking      1

Port        Vlans allowed on trunk
Gi1/0/48    1-4094

Port        Vlans allowed and active in management domain
Gi1/0/48    1,10,20,99,150

Port        Vlans in spanning tree forwarding state and not pruned
Gi1/0/48    1,10,20,99,150
```

The exact layout varies by model and version.
- Junos (ELS software) configures a trunk like this:

```
set interfaces xe-0/0/47 unit 0 family ethernet-switching interface-mode trunk
set interfaces xe-0/0/47 unit 0 family ethernet-switching vlan members [ FINANCE STAFF ]
```

- Test across the trunk: a PC in VLAN 10 on SW1 should ping a PC in VLAN 10 on SW2, with both in the same subnet.

### Common mistakes

- Configuring only one end of the link as a trunk. The other end stays an access port and traffic for other VLANs is dropped.
- Creating a VLAN on only one switch, so the trunk has nowhere to deliver its frames on the other.
- Looking for the trunk in `show vlan brief`. Use `show interfaces trunk` and `show interfaces <port> switchport`.
- Using an IP address on the trunk port and expecting it to carry VLANs. A routed port is not a trunk.

### Key ideas

- `switchport mode trunk` on both ends makes an unconditional 802.1Q trunk on Cisco IOS.
- Some older switches need `switchport trunk encapsulation dot1q` first; newer ones reject it.
- A trunk is a Layer 2 link and needs no IP addresses.
- A VLAN's traffic crosses only if the VLAN exists on both switches.
- Check with `show interfaces trunk`, then prove it with a ping between two hosts in the same VLAN.

### Key terms

- **`switchport mode trunk`**: the Cisco command that makes a port an unconditional 802.1Q trunk.
- **`show interfaces trunk`**: the command that lists trunk ports, their native and allowed VLANs.
- **Encapsulation**: the trunking format in use, 802.1Q on modern switches.
- **Trunk port**: a switch port that carries tagged frames for several VLANs.

## Lesson 3: The native VLAN

The last lesson ended with a trunk in which every frame carried a tag. In fact, 802.1Q allows one exception: a single VLAN on each trunk whose frames cross without a tag. This exception exists for historical reasons, such as devices that did not understand tags, and it still shows up in every Cisco trunk you will build. It is also the source of a classic fault, in which the two ends of a trunk disagree about which VLAN is untagged. In this lesson you learn what the native VLAN is, what goes wrong when the ends differ, and the standard way to set it up. By the end you should be able to find and fix a native VLAN mismatch.

### What "native" means

The **native VLAN** is the VLAN whose frames cross an 802.1Q trunk **untagged**. On Cisco switches it is VLAN 1 by default. When a switch sends a frame belonging to the native VLAN onto the trunk, it sends it with no tag. And when a switch receives an untagged frame on a trunk, it has no tag to read, so it assumes the frame belongs to the native VLAN configured on that port.

This is where the danger lies. The receiving switch does not learn the native VLAN from the sender: it uses its own setting. So both ends must be configured with the same native VLAN, or the frames end up in the wrong place.

### What a mismatch does

Suppose SW1 has native VLAN 1 on its trunk port and SW2 has native VLAN 999. A host in VLAN 1 on SW1 sends a frame. SW1 sends it across the trunk untagged, because VLAN 1 is its native VLAN. SW2 receives an untagged frame and assumes it belongs to its own native VLAN, 999. The frame has just moved from VLAN 1 to VLAN 999, and the two VLANs are now joined at that point, even though they should be separate.

This is a **native VLAN mismatch**. It breaks the separation you built with VLANs, and it can be abused by an attacker who wants to reach a VLAN they should not. Cisco switches notice it by exchanging CDP, the Cisco Discovery Protocol, with their neighbour. They write a native VLAN mismatch warning to the log, and Cisco notes that a mismatch can cause spanning-tree loops (Module 19). Treat such a message as a fault to fix and not as a harmless warning.

### Choosing a safe native VLAN

Because the native VLAN is the one place where untagged frames are accepted into a VLAN, it should not be a VLAN that matters. The recommended practice is to set the native VLAN on every trunk to a VLAN that nobody uses: it has no hosts, no routing and no IP addresses. VLAN 999 is a common choice, and Module 16 used the same number for parked ports. Then even if an untagged frame does cross, it lands in a VLAN that leads nowhere.

Some platforms can go further and tag the native VLAN as well, with a command such as `vlan dot1q tag native` on many Cisco switches, so that every frame on the trunk carries a tag and untagged frames are dropped. If you use that, use it on both ends and on every switch that is part of the path.

Not every device uses a native VLAN. Some vendors' trunks tag every VLAN, and some IP phones, wireless access points and servers expect one untagged VLAN on their trunk. For those devices, check the documentation before you change the native VLAN.

### Why you should not depend on the native VLAN

The native VLAN is a tagging convention and not a security feature. Treating it as a special, protected VLAN is a mistake. A mismatch is a fault, and a native VLAN that is also used by real hosts only makes the leak worse. The safest design uses a native VLAN with nothing in it, keeps real traffic in tagged VLANs, and makes sure both ends match.

When a trunk has just been built and some VLANs work while others do not, the native VLAN is worth checking, because a mismatch affects only the untagged traffic and leaves the tagged VLANs working, which makes the fault look puzzling. `show interfaces trunk` has a "Native vlan" column for each port, and the numbers at both ends must be identical.

### In practice

- Create a dedicated native VLAN and apply it to the trunk on both switches. The `name` is only a label:

```
SW1(config)# vlan 999
SW1(config-vlan)# name NATIVE-UNUSED
SW1(config-vlan)# exit
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# switchport trunk native vlan 999
```

- Check it with `show interfaces trunk`. The `Native vlan` column should read 999 on both ends.
- A mismatch warning looks something like this. The wording here is illustrative and differs by platform and version, but it names the port, the native VLAN it has (1) and the one the neighbour reports (999):

```
Native VLAN mismatch discovered on GigabitEthernet1/0/48 (1), with SW2 GigabitEthernet1/0/48 (999).
```

### Common mistakes

- Leaving the native VLAN at 1 on some trunks and 999 on others.
- Setting the native VLAN to a VLAN that has users or routing.
- Changing the native VLAN at one end of a live trunk and not the other, which breaks the link until both ends match.
- Assuming the native VLAN is a security feature. It is a tagging convention, and a mismatch is a fault.

### Key ideas

- The native VLAN is the one VLAN whose frames cross an 802.1Q trunk untagged; on Cisco it is VLAN 1 by default.
- A switch treats untagged frames on a trunk as belonging to its own configured native VLAN, so both ends must match.
- A mismatch moves frames into the wrong VLAN, breaks separation and is logged through CDP.
- Use an unused VLAN, such as 999, as the native VLAN on every trunk.
- Some devices expect an untagged VLAN on their trunk, so check before changing it.

### Key terms

- **Native VLAN**: the VLAN carried untagged on an 802.1Q trunk.
- **Native VLAN mismatch**: the two ends of a trunk using different native VLANs.
- **Untagged frame**: a frame with no 802.1Q tag.
- **CDP**: Cisco Discovery Protocol, which reports a native VLAN mismatch.

## Lesson 4: Allowed VLAN lists

A new trunk carries every VLAN from 1 to 4094, whether or not the switch at the other end has any use for them. That is convenient on the first day and a nuisance later. The uplink to a wiring cabinet that only serves the Finance team has no reason to carry the VLAN for the warehouse scanners. This lesson shows how to limit a trunk to the VLANs it needs, why that is good practice, and how one badly typed command can take down a whole building. By the end you should be able to set and change an allowed list safely and use `show interfaces trunk` to confirm it.

### Why limit a trunk

The **allowed VLAN list** says which VLANs a trunk may carry. Because the default is all of them, limiting it is a deliberate step, and it brings three benefits.

The first is security. A VLAN that does not need to cross a link should not be reachable through it. If a guest VLAN is not on the trunk to the server room, nothing in the guest VLAN can reach the server room through that trunk, even if someone misconfigures a port. The second is smaller broadcast reach: a broadcast frame travels only over links that carry its VLAN, so limiting the list keeps broadcasts away from switches that never needed them. The third is less work and a smaller failure surface for spanning tree (Module 19), which runs for each VLAN on a trunk.

### Setting the list, and the command that replaces it

On Cisco IOS the command is `switchport trunk allowed vlan`, and it has a trap. Given a list, it **replaces** whatever list was there before. So `switchport trunk allowed vlan 10,20,99` sets the list to exactly those three VLANs and drops all others. To change the list without replacing it, use one of the keywords `add`, `remove`, `all` or `except`: `switchport trunk allowed vlan add 30` adds VLAN 30 to the current list, and `switchport trunk allowed vlan remove 20` takes VLAN 20 out.

The trap causes real outages. An engineer who wants to add VLAN 30 types `allowed vlan 30` instead of `allowed vlan add 30`. The list is now only VLAN 30, so every other VLAN stops crossing the trunk, including the management VLAN, which means the engineer loses access to the switch at the far end as well. Two habits help. Read the command back before you press Enter, and make trunk changes from the console or with a plan for undoing them, as Module 71 describes for change control.

One more detail: if you want untagged traffic to cross, the native VLAN must be in the allowed list too. Removing it from the list stops untagged user traffic from crossing, so do that only on purpose.

### Checking what actually works

A VLAN can be allowed and still not work. `show interfaces trunk` shows the progression. The first table lists the VLANs allowed on the trunk. The second lists those that are both allowed and active, meaning they also exist on this switch. The third lists those that are in the spanning tree forwarding state and not pruned. A VLAN that falls out of the second table is allowed but missing on the switch, and one that is absent from the third is blocked by spanning tree or pruning.

When a VLAN works on one switch and not across the trunk, work through the same questions each time. Does the VLAN exist on both switches? Is it in the allowed list at both ends? Is it in the "allowed and active" list? Does the trunk show `trunking`? In most cases one of these answers is no, and the first two take seconds to check.

### VTP and pruning

You may meet **VTP**, the VLAN Trunking Protocol. It is Cisco's way of copying VLAN definitions from one switch to the others, so that you create a VLAN once. It also has a **pruning** feature that stops a VLAN's traffic being sent on trunks that do not need it. The danger is that a switch with a higher revision number can overwrite the VLAN database on every other switch, deleting VLANs. For this reason many networks set VTP to `transparent` or `off` and create VLANs by hand. Check your platform and your organisation's standard before using it.

### In practice

- Allow only Finance, Staff, voice and management VLANs on the uplink. This sets the list to exactly these four:

```
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# switchport trunk allowed vlan 10,20,99,150
```

- Add the guest VLAN later without disturbing the others:

```
SW1(config-if)# switchport trunk allowed vlan add 30
```

- Verify:

```
SW1# show interfaces trunk
Port        Vlans allowed on trunk
Gi1/0/48    10,20,30,99,150
```

- If a VLAN works on one switch but not across the trunk, work through the checklist in the previous section.

### Common mistakes

- Using `allowed vlan` without `add` and wiping out the existing list.
- Allowing a VLAN on one end of the trunk and not the other.
- Leaving "all VLANs" on every trunk, so a rarely used VLAN reaches switches that never needed it.
- Forgetting the management VLAN in the list and losing remote access to the far switch.

### Key ideas

- The allowed VLAN list limits what a trunk carries; the default is all VLANs.
- Limiting it improves security, narrows broadcast reach and reduces spanning tree work.
- `allowed vlan <list>` replaces the list; use `add`, `remove`, `all` or `except` to change it.
- Always keep the management VLAN in the list.
- `show interfaces trunk` shows allowed, allowed and active, and forwarding VLANs.

### Key terms

- **Allowed VLAN list**: the VLANs a trunk is permitted to carry.
- **Pruning**: stopping a VLAN's traffic from being sent over trunks that do not need it.
- **VTP**: the Cisco protocol that distributes VLAN definitions between switches.
- **Allowed and active**: allowed on the trunk and also existing on the switch.

## Lesson 5: Trunk negotiation and why to disable it

In the earlier lessons you made a trunk by typing a command on each end. Cisco switches can also decide to form a trunk by themselves, using a protocol that talks to the neighbour and agrees on the mode. That sounds helpful, and it is how a trunk sometimes appears without anyone configuring it. It is also a security weakness, because a stranger can use it. This lesson explains how the negotiation works, why two ports sometimes fail to form a trunk, and the setting that removes the risk. By the end you should be able to harden a switch so that no port can become a trunk without you saying so.

### How DTP negotiates

**DTP**, the Dynamic Trunking Protocol, is Cisco-proprietary. Two directly connected switch ports exchange DTP frames and agree on whether to become a trunk. Whether a port takes part depends on its mode, set with `switchport mode`:

| Mode | Behaviour |
| --- | --- |
| `access` | Always an access port, with no negotiation |
| `trunk` | Always a trunk, and it still sends DTP frames unless you turn them off |
| `dynamic desirable` | Actively asks the other end to form a trunk |
| `dynamic auto` | Becomes a trunk only if the other end asks |

On many Cisco switches the default for a port is one of the dynamic modes, so a port you never configured may be willing to negotiate. The table also explains a common puzzle. If both ends are set to `dynamic auto`, each waits for the other to ask, so no trunk forms, and the link stays an access link. If either end is `desirable` or `trunk`, a trunk forms.

### The risk: switch spoofing

Now consider who can connect something to a port. A user port left in a dynamic mode listens for DTP. An attacker who plugs a laptop, or another switch, into that port and makes it send DTP frames asking for a trunk will turn the port into a trunk. The attacker now receives traffic for many VLANs and can send frames into them. This is **VLAN hopping** by switch spoofing. Module 21 and Module 50 cover related attacks and their defences.

The attack depends entirely on the port being willing to negotiate. A port with no ability to become a trunk cannot be turned into one.

### The fix: fixed modes and no negotiation

The standard hardening has three parts. Set every user port to `switchport mode access`, which can never become a trunk. Set every real trunk to `switchport mode trunk`. And on the trunks add `switchport nonegotiate`, which stops them sending DTP frames at all. The last command is only accepted on ports that are fixed as `access` or `trunk`, not on dynamic ones, so you set the mode first.

Other vendors do not use DTP: their ports are configured explicitly, so there is nothing to disable. This also means that a neighbour that does not speak DTP, such as a firewall, a server or a non-Cisco switch, needs its trunk configured explicitly on both sides. Do not depend on negotiation with it, because it will not answer.

### A worked example

The Finance team moves from floor 1 to floor 3, and you want to be sure the switches will not surprise you. SW1 serves floor 1 and SW2 serves floor 3, joined by a cable on port 48. Port 1 on SW2 is a user port that nobody configured, so it is in the default dynamic mode. A contractor plugs in a laptop running a tool that sends DTP frames asking for a trunk. SW2 sees a `desirable` request and its port, being in `dynamic auto`, agrees. The port becomes a trunk, and the laptop can now receive tagged frames for every VLAN that the port allows, which by default is all of them.

Now repeat the story after hardening. Port 1 is set to `switchport mode access`, which never negotiates, so the laptop's DTP frames are ignored and the port stays an access port in VLAN 10. Port 48, the real trunk, is set to `switchport mode trunk` with `switchport nonegotiate`, so it sends no DTP and is not affected by anything a neighbour says. The attack fails at the first step. The cost of the protection is two commands and a little discipline, which is why it appears in almost every security baseline.

A second, less dramatic example shows the other side. You build a trunk between a Cisco switch and a firewall from another vendor, and you set the Cisco port to `dynamic desirable`, expecting it to negotiate. The firewall does not speak DTP and never answers, so the Cisco port stays an access port, and only the native VLAN works. Setting `switchport mode trunk` on the Cisco side, and the matching tagged-VLAN setup on the firewall, fixes it.

### Auditing existing switches

On switches you inherit, look for ports that are still in a dynamic mode. `show interfaces switchport` prints the administrative mode of every port, and you search it for `dynamic auto` or `dynamic desirable`. You can also read `show running-config` and look for ports that have no `switchport mode` line, because those are on the default. Fix each one you find, and unused ports should be put into an unused VLAN and shut down as well, as Module 21 explains.

### In practice

- Harden a real trunk and a user port. The first block fixes the trunk and turns DTP off, and the second sets the range of user ports to access:

```
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport nonegotiate
SW1(config-if)# exit
SW1(config)# interface range GigabitEthernet1/0/1 - 24
SW1(config-if-range)# switchport mode access
```

- Check the negotiation state. `Negotiation of Trunking: Off` confirms that DTP is disabled on the trunk:

```
SW1# show interfaces GigabitEthernet1/0/48 switchport
Administrative Mode: trunk
Operational Mode: trunk
Negotiation of Trunking: Off
```

- Audit a switch for ports still in a dynamic mode, as described above, then fix each one.
- This module's project asks you to build trunks between the floors and fix a mismatch. A short checklist: both ends set to `trunk`, the same native VLAN, the VLANs created on both switches, the VLANs in the allowed list, and `nonegotiate` set.

### Common mistakes

- Leaving user ports in the default dynamic mode.
- Setting both ends of a link to `dynamic auto` and wondering why no trunk forms.
- Using `switchport nonegotiate` on a port that is not set to a fixed mode.
- Expecting DTP to work with a non-Cisco device.

### Key ideas

- DTP lets Cisco ports negotiate a trunk, depending on the `switchport mode` setting.
- Two `dynamic auto` ports do not form a trunk; `desirable` or `trunk` at either end does.
- A port that negotiates can be turned into a trunk by an attacker, which allows VLAN hopping.
- Set user ports to `access`, real trunks to `trunk`, and add `nonegotiate` on trunks.
- Configure trunks explicitly with non-Cisco neighbours.

### Key terms

- **DTP**: Dynamic Trunking Protocol, which negotiates trunks between Cisco ports.
- **`dynamic auto` / `dynamic desirable`**: modes that let a port become a trunk through negotiation.
- **`switchport nonegotiate`**: turns off DTP frames on a port.
- **VLAN hopping**: an attack that gets traffic into a VLAN the attacker should not reach, here by switch spoofing.

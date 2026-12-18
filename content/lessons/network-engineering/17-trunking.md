# Module 17: Trunking

VLANs only help if they can span more than one switch. A building has several switches on different floors, and Finance staff on floor 1 and floor 3 must share VLAN 10. You cannot run a separate cable for every VLAN, so switches use a trunk: one link that carries many VLANs at once. This module covers how 802.1Q tags frames, how to configure trunk ports, what the native VLAN is, how to limit which VLANs a trunk carries, and why you should turn off automatic trunk negotiation.

## Lesson 1: 802.1Q tagging

A single cable between two switches carries frames from many VLANs. The receiving switch must know which VLAN each frame belongs to, so the sender marks each frame.

{{visual:vlan-tagging}}

### Key ideas
- **IEEE 802.1Q** defines VLAN tagging. The sending switch inserts a 4-byte **tag** into the Ethernet frame, between the source MAC address and the EtherType field.
- The tag holds four parts: a 16-bit **TPID** (always `0x8100` for a standard VLAN tag), a 3-bit **priority** field (PCP, used for quality of service), a 1-bit **DEI** (drop eligible), and the 12-bit **VLAN ID**. The 12-bit ID is why usable VLANs run from 1 to 4094 (see Module 16).
- Adding the tag makes the frame 4 bytes longer. The standard Ethernet maximum of 1518 bytes grows to 1522 bytes, and modern switches handle this without trouble.
- A **trunk** is a link that carries tagged frames for many VLANs. An **access port** (Module 16) carries one VLAN, untagged.
- Tags exist only on the links between network devices. A PC on an access port never sees a tag: the switch adds the tag when the frame leaves on a trunk and removes it when the frame leaves on an access port.
- Trunks join switches to switches, switches to routers (for inter-VLAN routing, Module 18), and switches to some servers and access points.
- Some older Cisco switches also support a Cisco-proprietary trunk format called ISL. It is obsolete. Modern switches use 802.1Q only, and some do not accept an `encapsulation` command at all.

### In practice
- A frame from a Finance PC in VLAN 10 arrives on an access port untagged. When switch A sends it over the trunk to switch B, it adds a tag with VLAN ID 10. Switch B reads the tag, forwards the frame only to VLAN 10 ports, and removes the tag before delivering it to the destination PC.
- A packet capture on a trunk (Module 66) shows the tag as `802.1Q Virtual LAN, ID: 10`. If you capture on a PC's own access port, you will not see the tag.

```
Ethernet II, Src: aa:bb:cc:00:00:01, Dst: aa:bb:cc:00:00:02
802.1Q Virtual LAN, PRI: 0, DEI: 0, ID: 10
Internet Protocol Version 4, Src: 10.10.10.21, Dst: 10.10.10.30
```

### Common mistakes
- Thinking the PC adds the tag. On a normal access port the switch does it.
- Forgetting the extra 4 bytes when a device on the path has a strict 1518-byte frame limit.
- Confusing an access port carrying a voice VLAN with a trunk. It is still an access port (Module 16).

### Key terms
- **802.1Q**: the IEEE standard for VLAN tagging on Ethernet.
- **Tag**: the 4 bytes added to a frame to identify its VLAN.
- **TPID**: the tag protocol identifier, `0x8100` for a standard VLAN tag.
- **Trunk**: a link that carries traffic for multiple VLANs.

## Lesson 2: Configure trunk ports

Setting up a trunk takes one mode command on each end, plus a check that both ends agree.

### Key ideas
- On Cisco IOS, `switchport mode trunk` makes a port an unconditional trunk. Set it on both switches.
- Some switches, mostly older Layer 3 models, need `switchport trunk encapsulation dot1q` before the mode command because they support both ISL and 802.1Q. Many current models support only 802.1Q and reject that command.
- The ports at each end must be in the same speed and duplex state and the cable must connect them. Trunks are Layer 2 links, so the two ends need no IP addresses.
- A trunk carries every VLAN by default (1 to 4094), but traffic for a VLAN crosses it only if that VLAN exists on **both** switches. A VLAN created on one switch but not on the other is a very common cause of "VLAN works on one floor but not the other".
- A trunk is not listed in `show vlan brief`. Use `show interfaces trunk` instead.
- On a link between two switches, the same trunk may be built with several physical cables bundled together. That is a different feature (Module 20).

### In practice
- Configure the trunk on both switches. The port name is an example:

```
SW1# configure terminal
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# description Trunk to SW2 Gi1/0/48
SW1(config-if)# switchport mode trunk
SW1(config-if)# end
SW1# copy running-config startup-config
```

- Do the same on SW2. Then check:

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

The exact layout varies by model and version. Make sure the VLANs you need appear in the "allowed and active" list.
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

### Key terms
- **`switchport mode trunk`**: the Cisco command that makes a port an unconditional 802.1Q trunk.
- **`show interfaces trunk`**: the command that lists trunk ports, their native and allowed VLANs.
- **Encapsulation**: the trunking format in use, 802.1Q on modern switches.
- **Trunk port**: a switch port that carries tagged frames for several VLANs.

## Lesson 3: The native VLAN

One VLAN on a trunk is allowed to cross without a tag. Both ends of the trunk must agree which one it is, or traffic goes to the wrong place.

### Key ideas
- The **native VLAN** is the VLAN whose frames cross an 802.1Q trunk **untagged**. On Cisco switches it is VLAN 1 by default.
- When a switch receives an untagged frame on a trunk, it assumes the frame belongs to the native VLAN configured on that port. That is why both ends must use the same native VLAN.
- If the two ends differ, frames from one VLAN are placed into another VLAN on the far side. This is a **native VLAN mismatch**. Cisco switches detect it with CDP and log `%CDP-4-NATIVE_VLAN_MISMATCH`, and spanning tree may also report an inconsistency (Module 19).
- The mismatch can silently leak traffic between VLANs, which breaks the separation you built and can be abused by attackers.
- Recommended practice is to set the native VLAN on every trunk to an unused VLAN that has no hosts and no routing, for example VLAN 999 (Module 16 uses 999 for parking ports).
- Some platforms can also tag the native VLAN (`vlan dot1q tag native` on many Cisco switches), so that every frame on the trunk carries a tag. If you use it, use it on both ends.
- Not every device uses a native VLAN. Some vendors' trunks tag every VLAN, and a few IP phones, access points and servers expect an untagged VLAN on their trunk. Check the device documentation.

### In practice
- Create a dedicated native VLAN and apply it to the trunk on both switches:

```
SW1(config)# vlan 999
SW1(config-vlan)# name NATIVE-UNUSED
SW1(config-vlan)# exit
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# switchport trunk native vlan 999
```

- Check it with `show interfaces trunk`. The `Native vlan` column should read 999 on both ends.
- A mismatch message looks like this (the text varies slightly by version):

```
%CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet1/0/48 (1), with SW2 GigabitEthernet1/0/48 (999).
```

### Common mistakes
- Leaving the native VLAN at 1 on some trunks and 999 on others.
- Setting the native VLAN to a VLAN that has users or routing.
- Changing the native VLAN at one end of a live trunk and not the other, which breaks the link until both ends match.
- Assuming the native VLAN is a security feature. It is a tagging convention, and a mismatch is a fault.

### Key terms
- **Native VLAN**: the VLAN carried untagged on an 802.1Q trunk.
- **Native VLAN mismatch**: the two ends of a trunk using different native VLANs.
- **Untagged frame**: a frame with no 802.1Q tag.
- **CDP**: Cisco Discovery Protocol, which reports a native VLAN mismatch.

## Lesson 4: Allowed VLAN lists

By default a trunk carries every VLAN. That is more than most links need, and it is worth limiting.

### Key ideas
- The **allowed VLAN list** says which VLANs a trunk may carry. The default is all (1 to 4094).
- Reasons to limit it:
  - **Security**: a VLAN that is not needed on a link should not be reachable through it.
  - **Smaller broadcast reach**: broadcasts from a VLAN reach only the switches that carry that VLAN.
  - **Smaller spanning tree**: fewer VLANs means less work and a smaller failure surface (Module 19).
- On Cisco IOS, `switchport trunk allowed vlan <list>` **replaces** the list. To change it safely, use `add`, `remove`, `all` or `except`:
  - `switchport trunk allowed vlan 10,20,99` sets the list to exactly those VLANs.
  - `switchport trunk allowed vlan add 30` adds VLAN 30 to the existing list.
  - `switchport trunk allowed vlan remove 20` removes VLAN 20.
- The native VLAN must also be in the allowed list if you want untagged traffic to cross.
- A common outage: an engineer types `allowed vlan 30` instead of `allowed vlan add 30`, and every other VLAN stops crossing the trunk, including the management VLAN. Test changes at a console or with a rollback plan (Module 71).
- To list the VLANs that are actually working, read the "allowed and active" and "forwarding and not pruned" sections of `show interfaces trunk`.
- **VTP** (VLAN Trunking Protocol) can copy VLAN definitions between Cisco switches and also has a pruning feature. A wrong VTP setup can overwrite a VLAN database on all switches, so many networks set VTP to `transparent` or `off`. Check your platform before you use it.

### In practice
- Allow only Finance, Staff, voice and management VLANs on the uplink:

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

- If a VLAN works on one switch but not across the trunk, work through this list: does the VLAN exist on both switches, is it in the allowed list on both ends, is it in the "allowed and active" list, and does the trunk show `trunking`?

### Common mistakes
- Using `allowed vlan` without `add` and wiping out the existing list.
- Allowing a VLAN on one end of the trunk and not the other.
- Leaving "all VLANs" on every trunk, so a rarely used VLAN reaches switches that never needed it.
- Forgetting the management VLAN in the list and losing remote access to the far switch.

### Key terms
- **Allowed VLAN list**: the VLANs a trunk is permitted to carry.
- **Pruning**: stopping a VLAN's traffic from being sent over trunks that do not need it.
- **VTP**: the Cisco protocol that distributes VLAN definitions between switches.
- **Allowed and active**: allowed on the trunk and also existing on the switch.

## Lesson 5: Trunk negotiation and why to disable it

Cisco switches can decide on their own to form a trunk. That convenience is a risk you can switch off.

### Key ideas
- **DTP** (Dynamic Trunking Protocol) is Cisco-proprietary. It lets two directly connected switch ports agree to become a trunk. It is on by default in the `dynamic auto` and `dynamic desirable` modes on many Cisco switch ports.
- The modes behave like this:
  - `switchport mode access`: always an access port, no negotiation.
  - `switchport mode trunk`: always a trunk. It still sends DTP frames unless you turn them off.
  - `switchport mode dynamic desirable`: actively asks the other end to form a trunk.
  - `switchport mode dynamic auto`: becomes a trunk only if the other end asks. Two `auto` ports together stay as access ports, which is a common reason a trunk "does not come up".
- The risk is that anyone who connects a device that speaks DTP to a port left in a dynamic mode can turn it into a trunk and receive traffic from many VLANs. This is sometimes called **VLAN hopping** by switch spoofing. Module 21 and Module 50 cover related attacks.
- The standard fix is to set every port to a fixed mode: `switchport mode access` for user ports and `switchport mode trunk` for real trunks, with `switchport nonegotiate` on the trunks to stop DTP frames. Other vendors do not use DTP at all: ports are configured explicitly.
- `switchport nonegotiate` is only allowed on ports that are fixed as `access` or `trunk`, not in a dynamic mode.
- A neighbour that does not support DTP (a firewall, a server, a non-Cisco switch) needs the trunk configured explicitly on both sides. Do not rely on negotiation.

### In practice
- Harden a real trunk and a user port:

```
SW1(config)# interface GigabitEthernet1/0/48
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport nonegotiate
SW1(config-if)# exit
SW1(config)# interface range GigabitEthernet1/0/1 - 24
SW1(config-if-range)# switchport mode access
```

- Check the negotiation state:

```
SW1# show interfaces GigabitEthernet1/0/48 switchport
Administrative Mode: trunk
Operational Mode: trunk
Negotiation of Trunking: Off
```

- Audit a switch for ports still in a dynamic mode. Run `show interfaces switchport` and check the Administrative Mode line for `dynamic auto` or `dynamic desirable` (or search `show running-config` for ports with no `switchport mode` line), then fix each one.
- This module's project asks you to build trunks between the floors and fix a mismatch. A short checklist: both ends set to `trunk`, the same native VLAN, the VLANs created on both switches, the VLANs in the allowed list, and `nonegotiate` set.

### Common mistakes
- Leaving user ports in the default dynamic mode.
- Setting both ends of a link to `dynamic auto` and wondering why no trunk forms.
- Using `switchport nonegotiate` on a port that is not set to a fixed mode.
- Expecting DTP to work with a non-Cisco device.

### Key terms
- **DTP**: Dynamic Trunking Protocol, which negotiates trunks between Cisco ports.
- **`dynamic auto` / `dynamic desirable`**: modes that let a port become a trunk through negotiation.
- **`switchport nonegotiate`**: turns off DTP frames on a port.
- **VLAN hopping**: an attack that gets traffic into a VLAN the attacker should not reach, here by switch spoofing.

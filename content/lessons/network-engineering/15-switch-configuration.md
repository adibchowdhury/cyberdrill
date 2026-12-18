# Module 15: Switch Configuration

A new switch forwards frames the moment you plug it in, but it is not ready for work. It has no name, no secure remote access and no record of what each port is for. This module takes a new Cisco IOS access switch from the box to service: first setup, a management address with SSH, interface settings, reading port status and errors, and saving and verifying the result. It builds on the CLI habits in Module 14. Commands are for Cisco IOS on Catalyst switches; port names and a few defaults differ by model and software version, and other vendors use different syntax for the same ideas.

## Lesson 1: Initial switch setup

A factory-default switch has no hostname (it shows `Switch>`), no passwords and an empty configuration. Connect to the console port and make it safe and recognisable before it joins the network.

### Key ideas
- Give the switch a **hostname** that follows your naming scheme, so you always know which device a prompt belongs to.
- Protect privileged EXEC with `enable secret`, which stores a hash. The older `enable password` stores the password readable or only weakly obscured, so avoid it.
- A **login banner** states that access is for authorised users only. It is a policy notice, not security by itself.
- `service password-encryption` only applies a weak, reversible obfuscation (type 7) to line passwords. Do not treat it as protection; use `secret` commands where you can.
- By default the switch tries to resolve mistyped commands as hostnames, which makes typos hang. `no ip domain-lookup` stops that.
- Set the clock, so log messages have correct timestamps (Module 12 covers NTP).

### In practice
```text
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW2-FL2-01
SW2-FL2-01(config)# enable secret UseALongUniquePassphrase
SW2-FL2-01(config)# no ip domain-lookup
SW2-FL2-01(config)# banner motd #Authorized access only. Activity is logged.#
SW2-FL2-01(config)# end
SW2-FL2-01# clock set 14:30:00 15 December 2026
SW2-FL2-01# show version
```
`show version` reports the software version, uptime, model, serial number and memory. Record the model and serial number in your inventory.

### Common mistakes
- Leaving the default `Switch` hostname, so several devices look identical in a terminal.
- Using a short or reused enable secret.
- Believing `service password-encryption` makes a configuration safe to share.

### Key terms
- **Hostname**: the name the device uses for itself, shown in its prompt.
- **Enable secret**: the hashed password that protects privileged EXEC mode.
- **Banner**: text shown to anyone who connects, used for legal and policy notices.

## Lesson 2: Management access and SSH

A layer 2 switch does not need an IP address to switch frames, but you need one to manage it remotely. It goes on a **switch virtual interface (SVI)**, a virtual interface for a VLAN. Telnet sends everything in clear text, so use SSH.

### Key ideas
- The management address is configured on an SVI such as `interface vlan 1`. On a new switch this interface starts administratively down, so it needs `no shutdown`.
- Production networks use a dedicated management VLAN rather than VLAN 1. You will create VLANs in Module 16.
- A layer 2 switch has no routing table. `ip default-gateway` gives it a next hop so you can manage it from other subnets.
- SSH needs a hostname and a domain name, because the RSA key pair is named after them. Generate a key of 2048 bits or more and use SSH version 2.
- Users are defined locally with `username ... secret`, and the **VTY lines** (the virtual terminals for remote logins) are told to use them and to accept only SSH.

### In practice
```text
SW2-FL2-01(config)# interface vlan 1
SW2-FL2-01(config-if)# ip address 192.168.1.2 255.255.255.0
SW2-FL2-01(config-if)# no shutdown
SW2-FL2-01(config-if)# exit
SW2-FL2-01(config)# ip default-gateway 192.168.1.1
SW2-FL2-01(config)# ip domain-name lab.example
SW2-FL2-01(config)# crypto key generate rsa modulus 2048
SW2-FL2-01(config)# ip ssh version 2
SW2-FL2-01(config)# username netadmin secret AnotherLongPassphrase
SW2-FL2-01(config)# line vty 0 15
SW2-FL2-01(config-line)# login local
SW2-FL2-01(config-line)# transport input ssh
```
Test from another host with `ssh netadmin@192.168.1.2` and check the device with `show ip ssh`. Some switch models have fewer VTY lines than 0 to 15; use the range your device shows in `show running-config`.

### Common mistakes
- Forgetting `no shutdown` on the SVI, so the address never works.
- Skipping `ip domain-name`, so key generation fails or uses the wrong name.
- Leaving `transport input` at its default, which can allow Telnet.
- Locking yourself out by applying VTY restrictions over a remote session before you have tested SSH.

### Key terms
- **SVI**: a virtual interface that gives a switch an IP address in a VLAN.
- **VTY lines**: the virtual terminal lines used for Telnet and SSH sessions.
- **Default gateway (switch)**: the router address a layer 2 switch uses to reply to other subnets.

## Lesson 3: Interface configuration

Each physical port has its own settings. Clear descriptions and consistent settings make a switch easy to operate and audit.

### Key ideas
- Port names show the media type and position, such as `GigabitEthernet0/1` or, on stacked or modular models, `GigabitEthernet1/0/1`. Check `show ip interface brief` for the names on your switch.
- `interface range` applies the same commands to many ports at once.
- A **description** says what is connected (`description uplink to CORE-1 g1/0/1`). It appears in status output and saves guesswork during an outage.
- An **access port** carries one VLAN for an end device: `switchport mode access`, then `switchport access vlan <id>`. Trunks are covered in Module 17.
- **Speed and duplex** should normally stay on auto-negotiation. Hard-coding both ends is only for old devices that cannot negotiate, and both ends must then match.
- Unused ports should be shut down so nobody can plug in unnoticed (more in Module 21).

### In practice
```text
SW2-FL2-01(config)# interface range gigabitethernet 0/1 - 20
SW2-FL2-01(config-if-range)# switchport mode access
SW2-FL2-01(config-if-range)# switchport access vlan 10
SW2-FL2-01(config-if-range)# exit
SW2-FL2-01(config)# interface gigabitethernet 0/24
SW2-FL2-01(config-if)# description uplink to CORE-1
SW2-FL2-01(config-if)# exit
SW2-FL2-01(config)# interface range gigabitethernet 0/21 - 23
SW2-FL2-01(config-if-range)# description unused
SW2-FL2-01(config-if-range)# shutdown
```
Putting a port in VLAN 10 before the VLAN exists on the switch leaves the port with no working VLAN. On many Catalyst models IOS creates VLAN 10 when you assign it, but you should create and name VLANs on purpose (Module 16).

### Common mistakes
- Setting speed on one end and leaving the other on auto.
- Typing commands on `interface range` with the wrong port numbers.
- Leaving unused ports enabled in the default VLAN.

### Key terms
- **Access port**: a switch port that carries traffic for a single VLAN.
- **Interface range**: a CLI feature that applies configuration to several ports.
- **Auto-negotiation**: the process where two ends agree on speed and duplex.

## Lesson 4: Interface status and errors

When a user says "the network is down", the switch port is often the first thing to check. Two commands give most of the answer.

### Key ideas
- `show ip interface brief` lists each interface with its IP address (if any), **Status** (the physical layer) and **Protocol** (the data link layer).
- `show interfaces status` is the best overview for a switch: description, status, VLAN, duplex, speed and media type for each port.
- Common states: `connected` (link up), `notconnect` (no cable or no device), `disabled` (administratively shut down) and `err-disabled` (the switch shut the port down because of a violation or error).
- `show interfaces <port>` shows counters. **CRC** errors and **runts** point to bad cabling, bad ports or a duplex mismatch. **Giants** are frames larger than the allowed size. **Late collisions** on a full-duplex link almost always mean a duplex mismatch.
- A few errors on an old counter mean little. Look for counters that keep increasing. `clear counters` resets them so you can watch from a known point.

### In practice
```text
SW2-FL2-01# show interfaces status
Port      Name               Status       Vlan  Duplex  Speed Type
Gi0/1                        connected    10    a-full  a-1000 10/100/1000BaseTX
Gi0/21    unused             disabled     1     auto    auto  10/100/1000BaseTX
Gi0/24    uplink to CORE-1   connected    trunk a-full  a-1000 10/100/1000BaseTX
SW2-FL2-01# show interfaces gigabitethernet 0/1
SW2-FL2-01# show interfaces counters errors
SW2-FL2-01# show logging
```
The `a-` prefix in the Duplex and Speed columns means the value was auto-negotiated. To recover an err-disabled port, first fix the cause (check `show logging`), then run `shutdown` followed by `no shutdown` on the interface.

### Common mistakes
- Re-enabling an err-disabled port without finding out why it was disabled.
- Reading old error counts as a current fault.
- Replacing a switch when a patch cable is the problem. Swap the cable first.

### Key terms
- **err-disabled**: a state in which the switch shuts a port down automatically after detecting a problem.
- **CRC error**: a frame whose checksum failed, usually from a bad cable or interference.
- **Duplex mismatch**: one end uses full duplex and the other half duplex, causing collisions and slow transfers.

## Lesson 5: Save and verify the configuration

Changes you type go into the **running configuration**, which lives in RAM. If the switch loses power before you save, they are gone (Module 14).

### Key ideas
- Save with `copy running-config startup-config`. `write memory` does the same.
- Check what the switch will boot with using `show startup-config`, and compare it with `show running-config`.
- Filters make long output manageable: `show running-config | section interface` shows interface blocks, `| include` shows matching lines.
- Verification means testing the result, not only reading the configuration: ping the gateway from the switch, connect over SSH from a workstation, and check that the right ports are `connected` in the right VLANs.
- Keep a backup copy of the finished configuration off the device, as in Module 14.

### In practice
```text
SW2-FL2-01# copy running-config startup-config
Destination filename [startup-config]?
Building configuration...
[OK]
SW2-FL2-01# show running-config | section line vty
SW2-FL2-01# ping 192.168.1.1
SW2-FL2-01# show ip ssh
SW2-FL2-01# show interfaces status
```
Work through a checklist before you hand the switch over: hostname, secrets and banner, management address and gateway, SSH only, port descriptions, unused ports shut down, configuration saved and backed up.

### Common mistakes
- Finishing the job without saving, then losing the work at the next power cut.
- Saving a broken configuration. Verify first, then save.
- Not testing SSH from a second session before closing the console session.

### Key terms
- **Running configuration**: the active configuration stored in RAM.
- **Startup configuration**: the saved configuration the device loads at boot.
- **Verification**: testing that the device behaves as intended after a change.

## Lesson 6: Switch stacking and chassis redundancy

One switch is one point of failure, and a wiring closet with six access switches means six things to configure and manage. **Stacking** joins several fixed switches so they act as one device, and **chassis redundancy** protects a modular switch by doubling its critical parts.

### Key ideas
- A **stack** is a group of identical-family switches joined by dedicated stack cables, usually in a ring. The whole stack has **one management IP address, one configuration file and one control plane**. You configure it once, not once per switch.
- One member is the **active** switch (the older "stack master"). It runs the control plane and holds the configuration. Another member is the **standby** and takes over if the active switch fails. The rest are **members**. The active switch is chosen by **priority** (a higher number wins; the usual range is 1 to 15), with tie-breakers such as the lowest MAC address.
- Each member has a **switch number**. It appears in interface names: `GigabitEthernet2/0/5` is port 5 of the second switch in the stack, where a single switch would be `GigabitEthernet1/0/5`.
- The ring keeps working if one cable or one member fails: traffic goes the other way round, at reduced stack bandwidth. A member that loses its stack cables on both sides splits the stack.
- Members normally need compatible software versions. A switch with a different version can sit in a "version mismatch" state until it is updated.
- **Chassis redundancy** is the modular-switch version. A chassis can hold two **supervisor** modules and two power supplies. With **stateful switchover (SSO)**, the standby supervisor keeps a copy of the state and takes over quickly. Some designs join two whole chassis into one logical switch (Cisco calls these VSS or StackWise Virtual, depending on the platform).
- Redundancy inside one device does not replace redundancy between devices. Both switches in a stack share one power circuit, room and software bug unless you design otherwise. Uplinks from different members (one cable per switch) keep a link up if a single member fails.

### In practice
Commands and limits depend on the platform, so check the vendor documentation for the exact model. On Cisco Catalyst stacks the common ones are:
```text
SW2-FL2-01# show switch
Switch/Stack Mac Address : 0000.5e00.5301
                                           H/W   Current
Switch#  Role     Mac Address     Priority Version  State
---------------------------------------------------------
*1       Active   0000.5e00.5301     15     V01     Ready
 2       Standby  0000.5e00.5302     14     V01     Ready
 3       Member   0000.5e00.5303      1     V01     Ready

SW2-FL2-01# show switch stack-ports
SW2-FL2-01(config)# switch 1 priority 15
SW2-FL2-01(config)# switch 3 renumber 2
```
The output above is illustrative; exact columns vary by software version. On a modular chassis, `show module` lists the line cards and supervisors, and `show redundancy` reports the supervisor state. Give the switch you want as active the highest priority and set it before you boot the stack, since a changed priority takes effect at the next election. Renumbering a member changes its interface names, so interface configuration that referred to the old number no longer matches.

### Common mistakes
- Stacking switches of different families or with incompatible software and expecting them to join.
- Leaving priorities at the default, so a different switch becomes active after every reboot.
- Plugging every uplink into one member. If that member fails, the whole closet is cut off.
- Forgetting that adding or renumbering a member changes interface names in the configuration and in monitoring tools.
- Treating a stack as a backup of the switch's configuration. It is one device: save the configuration and keep a copy off the device (Lesson 5).

### Key terms
- **Stack**: several switches joined by stack cables to work as one logical switch.
- **Active / standby / member**: the stack roles: runs the control plane / ready to take over / forwards traffic.
- **Switch priority**: the value that decides which member becomes active.
- **Supervisor module**: the control-plane card of a modular chassis.
- **SSO (stateful switchover)**: a standby supervisor takes over while keeping the active one's state.

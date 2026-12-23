# Module 15: Switch Configuration

A new switch forwards frames the moment you plug it in, but it is not ready for work. It has no name, no secure remote access and no record of what each port is for. This module takes a new Cisco IOS access switch from the box to service: first setup, a management address with SSH, interface settings, reading port status and errors, saving and verifying the result, and finally stacking several switches into one. It builds on the command line habits from Module 14 and on the switching ideas from Module 3. One switch runs through the whole module: an access switch for the second floor, named `SW2-FL2-01`, managed at `192.168.1.2`, with the router at `192.168.1.1`, staff computers in VLAN 10, and an uplink to a core switch called `CORE-1`. Commands are for Cisco IOS on Catalyst switches; port names and a few defaults differ by model and software version, and other vendors use different syntax for the same ideas.

## Lesson 1: Initial switch setup

Take a switch out of its box and connect a console cable. The prompt reads `Switch>`. There is no password, the name is generic and nothing in the configuration says who owns it or what it is for. Yet if you plug it into the office network now, it will already forward traffic for anyone who connects. This lesson covers the first minutes of work on a new switch: making it recognisable, protecting administrative access, and avoiding a few default behaviours that waste time. By the end you should be able to take a factory-default switch to a safe, named starting point.

### Starting from a blank switch

A factory-default switch has an empty configuration. You reach it through the **console port**, a dedicated management port that needs a console cable and a terminal program on your laptop, because the switch has no network address yet. The prompt `Switch>` means **user EXEC mode**, where you can look at a few things but change nothing. Typing `enable` moves you to **privileged EXEC mode**, shown as `Switch#`, which lets you see everything and save files. From there, `configure terminal` enters **global configuration mode**, shown as `Switch(config)#`, where commands change the device. Module 14 covered these modes; if the prompts look unfamiliar, revisit it before continuing.

Everything you type in configuration mode goes into the **running configuration**, which lives in memory and is lost at power-off unless you save it. Lesson 5 covers saving. For now, keep in mind that nothing in this lesson survives a restart until you do.

### A hostname that tells you where you are

The first change is the **hostname**, the name the switch uses for itself, which appears in its prompt. A fresh switch is called `Switch`, so if you have six of them open in six terminal windows they all look identical, and running a command on the wrong one is easy. Choose a naming scheme before you build and apply it to every device. In our example `SW2-FL2-01` reads as "switch, second floor, number one"; the exact pattern does not matter as long as it is consistent and tells an engineer at 3 a.m. which box they are on.

### Protecting privileged mode

Anyone who reaches privileged EXEC mode can change or erase the configuration, so protect it. The command `enable secret` sets the password for it and stores it as a **hash**, a one-way scrambled form that cannot be turned back into the password. There is an older command, `enable password`, which stores the text readable or only weakly disguised in the configuration; avoid it. Choose a long passphrase, not a short word, and do not reuse it on other devices.

You may also see `service password-encryption`. It applies a weak, reversible scrambling called **type 7** to passwords such as those on console and VTY lines. Anyone with the configuration file can reverse type 7 in seconds with freely available tools, so it only stops someone reading a password over your shoulder. Do not treat it as protection, and never conclude that a configuration with type 7 passwords is safe to post online or email. Where a command offers `secret`, use that instead.

### Banners and other small settings

A **banner** is text shown to anyone who connects. The usual one, `banner motd` (message of the day), states that access is for authorised users only and that activity is logged. A banner is a policy notice, not a lock: its value is mostly that nobody can later claim they did not know access was restricted. Ask your organisation's legal or security team for the approved wording rather than inventing it; do not describe the company or the network in the banner, because that helps an attacker.

Another default is worth turning off. When you mistype a command, the switch assumes you meant a hostname and tries to look it up with DNS, so a typo such as `shwo` makes the console freeze for a minute while it waits. The command `no ip domain-lookup` stops that. Finally, set the clock so log messages carry correct timestamps. A manual `clock set` is fine for now; Module 12 explains how NTP keeps clocks correct afterwards.

### Why the order of these steps matters

The steps above are in a deliberate order. You name the switch first because SSH keys in lesson 2 are built from the hostname. You protect privileged mode before anything else, because from that moment on a stranger who reaches the console can no longer change settings. The banner and DNS setting come next because they are quick and affect every session afterwards. Doing the clock last is natural: it is an exec command, not part of the saved configuration, and many switches lose a manually set time at a reboot until NTP takes over. A common habit is to write the first-day steps on a one-page checklist and tick them off for every new switch, so that the third switch of the day is configured exactly like the first.

### In practice

- Name the switch, set the secret, switch off the DNS lookup, add the banner, and set the time. Notice that the prompt changes as soon as the hostname is applied:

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

The `#` characters mark the start and end of the banner text; any character that does not appear in the text works. `show version` reports the software version, how long the switch has been running, the model, the serial number and the memory. Record the model and serial number in your inventory straight away: you will need them for support calls and warranty claims.

### Common mistakes

- Leaving the default `Switch` hostname, so several devices look identical in a terminal.
- Using a short or reused enable secret.
- Believing `service password-encryption` makes a configuration safe to share.
- Writing the banner as a friendly welcome. It should say that access is restricted.

### Key ideas

- Console access comes first, and changes go into the running configuration in memory.
- Set a clear hostname from a naming scheme, and protect privileged mode with `enable secret`.
- Type 7 password encryption is reversible and is not security.
- A banner is a policy notice; `no ip domain-lookup` avoids freezing on typos; set the clock for useful logs.

### Key terms

- **Hostname**: the name the device uses for itself, shown in its prompt.
- **Enable secret**: the hashed password that protects privileged EXEC mode.
- **Banner**: text shown to anyone who connects, used for legal and policy notices.
- **Console port**: the direct management port used for first setup.
- **Hash**: a one-way scrambled form of a password that cannot be reversed.

## Lesson 2: Management access and SSH

Once the switch is installed in the closet on the second floor, you do not want to carry a laptop and a console cable every time you need to change a port. You want to connect from your desk. For that the switch needs an IP address and a secure way to log in. This lesson shows how to give a switch a management address, why that address lives on a special virtual interface, and how to allow logins over SSH while refusing Telnet.

### Why a switch needs an address at all

A layer 2 switch moves frames by MAC address and has no need for an IP address to do that job. Module 3 covered how it learns which port each MAC address sits behind. But you cannot reach a device over the network without an IP address, because your SSH program connects to an IP address. So the switch gets one purely for management. It does not appear in the switching of user traffic.

Because the physical ports of a layer 2 switch do not carry IP addresses, the address goes on a **switch virtual interface**, or **SVI**. This is a virtual interface that represents a VLAN inside the switch. The SVI for VLAN 1 is `interface vlan 1`. Give it an address and mask and the switch can be reached by any host in that VLAN. On a new switch this interface starts administratively down, so you must also enter `no shutdown`, or the address will never respond.

### Which VLAN, and how replies leave the subnet

On a lab switch or a first-day setup, using VLAN 1 is fine. In production, networks normally use a dedicated management VLAN instead, so management traffic is separated from users; Module 16 shows how to create one. The SVI belongs to whichever VLAN you choose, and the port you connect your laptop to must be in that same VLAN.

The switch also needs to know where to send replies to hosts outside its own subnet. A layer 2 switch has no routing table. The command `ip default-gateway` gives it a single next-hop address, here the router at `192.168.1.1`, so that you can manage it from a workstation on a different subnet. Without it, you can reach the switch only from inside its own subnet, which is a common source of "I can ping it from here but not from my desk".

### Why SSH and not Telnet

Telnet and SSH both give you a remote command line, but Telnet sends everything in clear text, including your username and password, to anyone who can capture the traffic. **SSH** encrypts the whole session. For SSH to work, the switch needs a pair of cryptographic keys, called an **RSA key pair**, and it names them after its hostname and domain name. That is why `ip domain-name` must be set before you generate the keys, and why the hostname must already be changed from the default. Generate a modulus of 2048 bits or more, and tell the switch to use SSH **version 2**, which is the current and safer one.

Next come users and the login lines. A local user is created with `username ... secret`, which stores a hash like the enable secret. The **VTY lines** are virtual terminals, the "doors" through which remote sessions enter the switch; most Catalyst switches offer 16 numbered 0 to 15. Two commands set them up. `login local` tells the lines to check the local user list. `transport input ssh` makes them accept SSH only and refuse Telnet. Without the second command, the default on many versions may still allow Telnet.

### A worked example of the first login

Put it together for `SW2-FL2-01`. You plug your laptop into a staff port in VLAN 1 and give it the address `192.168.1.50` with mask `255.255.255.0`. Your SSH program opens a connection to `192.168.1.2`. The frames travel inside the VLAN to the switch's own SVI, which answers. The switch offers its RSA public key, your client and the switch agree on an encrypted session, and the switch asks for a user name. It checks `netadmin` against its local list because of `login local`, and then shows `SW2-FL2-01>`. At no point was the password sent readable. Later, if you sit on a different subnet, your packets reach the switch through the router, and the switch's replies leave through the address set with `ip default-gateway`. If either direction is missing, the session simply times out, which is why both the SVI address and the gateway must be right.

### In practice

- Configure the address and gateway, then SSH. Read each group as one idea: reachability first, keys second, access control last:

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

- Test from another host with `ssh netadmin@192.168.1.2`, then check the device's side with `show ip ssh`, which reports whether SSH is enabled and which version is in use. Some switch models have fewer VTY lines than 0 to 15; use the range your device shows in `show running-config`.
- Do the test from a second window before you close the console session, so a mistake does not lock you out.

### Common mistakes

- Forgetting `no shutdown` on the SVI, so the address never works.
- Skipping `ip domain-name`, so key generation fails or uses the wrong name.
- Leaving `transport input` at its default, which can allow Telnet.
- Locking yourself out by applying VTY restrictions over a remote session before you have tested SSH.
- Putting the SVI in a VLAN that no port is assigned to, so nothing can reach it.

### Key ideas

- The management address belongs on an SVI, which needs `no shutdown`; a layer 2 switch needs `ip default-gateway` to answer other subnets.
- Production networks use a dedicated management VLAN, covered in Module 16.
- SSH needs a hostname, a domain name and an RSA key of at least 2048 bits, and should use version 2.
- Local users plus `login local` and `transport input ssh` on the VTY lines allow SSH and refuse Telnet.

### Key terms

- **SVI**: a virtual interface that gives a switch an IP address in a VLAN.
- **VTY lines**: the virtual terminal lines used for Telnet and SSH sessions.
- **Default gateway (switch)**: the router address a layer 2 switch uses to reply to other subnets.
- **SSH**: an encrypted protocol for remote command line access.
- **RSA key pair**: the cryptographic keys the switch generates so it can identify itself and encrypt SSH.

## Lesson 3: Interface configuration

A 24-port switch has 24 doors, and each one leads somewhere different: a staff computer, a printer, an access point, the uplink to the core. If none of them is labelled, a fault means tracing cables by hand. Each port has its own settings, and consistent, documented settings make a switch easy to run and easy to audit. This lesson shows how to name ports, configure many at once, set them up for end devices, and leave unused ones safe.

### How ports are named

Port names show the type of media and the position. A single fixed switch usually has names such as `GigabitEthernet0/1`: type, then slot or module number, then port number. Stackable and modular models use three numbers, as in `GigabitEthernet1/0/1`, where the first number is the switch in the stack, covered in lesson 6. You can abbreviate in the command line (`gi0/1`), but always check the exact names on your switch with `show ip interface brief` instead of guessing, since the names differ by model.

### Doing many ports at once

An access switch has many identical ports, so configuring them one at a time is slow and invites mistakes. The command `interface range gigabitethernet 0/1 - 20` selects ports 1 to 20, and every command you type afterwards is applied to all of them. This is a time saver, but a typo in the range can change the wrong ports, so read the range back before you press Enter and check the result with `show running-config`. If a range contains ports that should be configured differently, such as an uplink, take them out of the range and configure them separately, as the example below does with port 24.

### Descriptions and access ports

A **description** is free text attached to a port, such as `description uplink to CORE-1 g1/0/1`. It shows in status output and makes an outage much quicker to diagnose, because the engineer reading `show interfaces status` sees what was connected without opening the cabling records. Describe uplinks, servers, access points and anything unusual; for ordinary user ports, a consistent short description is enough.

An **access port** is a port that belongs to exactly one VLAN and connects an end device such as a computer. Two commands set it up. `switchport mode access` fixes the port as an access port instead of letting it negotiate, and `switchport access vlan 10` places it in VLAN 10. Anything plugged in lands in that VLAN. The other kind of port, a trunk, carries several VLANs between switches; trunks are the subject of Module 17. A VLAN that does not exist on the switch gives the port nowhere to go, so create and name VLANs on purpose first (Module 16). On many Catalyst models IOS will create the VLAN for you the moment you assign a port to it, but relying on that makes it easy to end up with undocumented VLANs.

### What a configured access port does

Follow one staff computer to see the result. Anna's PC is plugged into port 5, which is in VLAN 10. When the PC sends its first frame, the switch records Anna's MAC address against port 5 in VLAN 10, exactly as Module 3 described. A frame from Anna to a printer in VLAN 10 is delivered only inside that VLAN. Traffic that must leave VLAN 10 goes up the uplink to the router. The PC itself knows nothing about VLANs, because the switch adds and removes any VLAN information. This is why one command on the port, `switchport access vlan 10`, is enough to move a user from one department's network to another's, with no change on the computer.

### Speed, duplex and unused ports

Two connected ports must agree on **speed** (10, 100 or 1000 Mb/s and above) and **duplex** (whether both ends can send at the same time, "full", or must take turns, "half"). Normally they work this out between themselves with **auto-negotiation**, and you should leave both sides on auto. Setting speed and duplex by hand is only for old equipment that cannot negotiate, and then you must set both ends the same way. A common fault is setting one end by hand and leaving the other on auto: the auto end cannot see what the other end chose and may fall back to half duplex, which causes poor performance (lesson 4 shows how to spot it).

Finally, ports with nothing connected should be switched off with `shutdown`, and ideally placed in an unused VLAN. An enabled, unused port in the default VLAN is an open door for anyone who plugs in a laptop. Module 21 covers port security in depth.

### In practice

- Configure staff ports 1 to 20, describe the uplink, and disable unused ports 21 to 23:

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

- The `exit` between blocks returns to global configuration so that the next `interface` command applies to different ports. Confirm what you did with `show running-config | section interface` or `show interfaces status`.
- Port 24 here would also need to be configured as a trunk if it carries several VLANs; Module 17 does that.

### Common mistakes

- Setting speed on one end and leaving the other on auto.
- Typing commands on `interface range` with the wrong port numbers.
- Leaving unused ports enabled in the default VLAN.
- Assigning ports to a VLAN that was never created or documented.

### Key ideas

- Port names encode media, slot and number; check them with `show ip interface brief`.
- `interface range` applies one set of commands to many ports, so check the range.
- Descriptions document what each port connects to; an access port carries one VLAN.
- Leave speed and duplex on auto unless an old device forces otherwise, and shut down unused ports.

### Key terms

- **Access port**: a switch port that carries traffic for a single VLAN.
- **Interface range**: a CLI feature that applies configuration to several ports.
- **Auto-negotiation**: the process where two ends agree on speed and duplex.
- **Duplex**: whether a link can send and receive at the same time (full) or must alternate (half).
- **Description**: a text label on an interface saying what it connects to.

## Lesson 4: Interface status and errors

A user calls the help desk: "my computer cannot reach anything". Before you look at their computer, the application or the server, you can learn a great deal from the switch port it plugs into. Is the link up at all? Is it in the right VLAN? Is it slow because of errors? Two commands answer most of those questions. This lesson shows how to read port status, what the states mean, and how to interpret error counters so you can tell a bad cable from a bad configuration.

### Two layers of "up"

`show ip interface brief` lists every interface with its IP address if it has one, a **Status** column and a **Protocol** column. They report different layers. **Status** is the physical layer: is there a cable and a live device at the other end, or has an administrator shut the port down? **Protocol** is the data link layer: is the interface operating properly with what it found? A port whose Status is `up` and Protocol is `up` is working. `up` and `down` suggests a mismatch in how the two ends are configured. Status `down` points at the cable, the other end or the port being off.

For a switch, a better overview is `show interfaces status`, which prints one line per port: the description, the state, the VLAN, the duplex, the speed and the media type. It is the first command to run on any switch with a fault, because a single screen shows which ports are connected, in which VLANs, and whether anything is running at an odd speed.

### The states you will meet

A port in state **connected** has a link. **notconnect** means nothing is detected: no cable, the other device is off, or the cable is damaged. **disabled** means an administrator shut it down with `shutdown`, which is deliberate and is what you want on unused ports. And **err-disabled** means the switch itself shut the port down because it detected a violation or fault, such as too many devices on a port-security port, a switching loop, or a link that kept going up and down. An err-disabled port stays off until someone fixes the cause and resets it, which is why finding the cause matters.

### Reading the error counters

`show interfaces gigabitethernet 0/1` prints details and counters for one port. Several of the counters are worth knowing. A **CRC** error means a received frame arrived damaged, because its checksum did not match, which usually points to a faulty cable, a dirty connector, interference or a failing port. **Runts** are frames shorter than the minimum allowed; **giants** are larger than the allowed maximum. Both often come from a duplex mismatch or a faulty network card. **Late collisions** are a sign that one end of the link is running half duplex while the other runs full duplex, the **duplex mismatch** from lesson 3; the half-duplex side sees them, and the symptom users report is a link that works but is very slow, especially under load.

One caution: counters accumulate from the last restart or reset. A few errors on a port that has run for months mean little. What matters is whether the numbers keep growing. Run `clear counters`, wait, and run the command again: a counter that rises by thousands in minutes is a live fault, and one that stays at zero is not.

### Working through a complaint

Put the tools in order. A user on port 5 says the network is slow. First run `show interfaces status` and read the line for Gi0/5: is it `connected`, in VLAN 10, with a sensible speed and duplex? If it shows `a-half` or `a-100` instead of gigabit, suspect the cable or the other end. Next read the counters on that port and clear them, then ask the user to repeat the slow task and read them again. If the errors rise, swap the patch cable and, if it persists, try another port. If the counters stay clean, the switch port is healthy and the problem lies elsewhere, such as the application, the server or the uplink. Ruling out the port in two minutes is itself a useful result.

### Fixing an err-disabled port

When a port is err-disabled, do not just switch it back on. Read `show logging` first. The log entry names the reason, for example "psecure-violation" or "bpduguard". If you re-enable without removing the cause, the port goes down again, and in the case of a loop you may have taken part of the network down in the meantime. After you have fixed the cause, enter `shutdown` and then `no shutdown` on the interface to bring it back. Some networks also turn on automatic recovery for one cause at a time, for example `errdisable recovery cause bpduguard`, which re-enables a port after a timer (the interval is set with `errdisable recovery interval`, 300 seconds by default), but that only suits causes that fix themselves, and you should still read the log to learn that it happened.

### In practice

- Start with the overview. Look at the Status and VLAN columns:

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

- The `a-` prefix in the Duplex and Speed columns means the value was negotiated automatically; `a-full` and `a-1000` mean full duplex at 1000 Mb/s. A port showing `a-half` or `a-10` when you expected gigabit often has a poor cable.
- A scenario: the user on port Gi0/5 reports slow file copies. `show interfaces gigabitethernet 0/5` shows input errors and CRC counts climbing. You replace the patch cable first, since it is cheap and quick, clear the counters and the numbers stay at zero. The cable was the fault.
- To recover an err-disabled port, first fix the cause (check `show logging`), then run `shutdown` followed by `no shutdown` on the interface.

### Common mistakes

- Re-enabling an err-disabled port without finding out why it was disabled.
- Reading old error counts as a current fault.
- Replacing a switch when a patch cable is the problem. Swap the cable first.
- Forgetting that `notconnect` can simply mean the user's computer is switched off.

### Key ideas

- Status shows the physical layer and Protocol the data link layer; `show interfaces status` is the best single overview.
- States: connected, notconnect, disabled (shut down by you) and err-disabled (shut down by the switch).
- CRC errors, runts, giants and late collisions point to cabling, ports or duplex mismatch.
- Judge counters by whether they keep growing; `clear counters` gives a clean starting point.

### Key terms

- **err-disabled**: a state in which the switch shuts a port down automatically after detecting a problem.
- **CRC error**: a frame whose checksum failed, usually from a bad cable or interference.
- **Duplex mismatch**: one end uses full duplex and the other half duplex, causing collisions and slow transfers.
- **Runt / giant**: a frame smaller or larger than the allowed size.
- **Late collision**: a collision detected late in transmission, a typical sign of a duplex mismatch.

## Lesson 5: Save and verify the configuration

You have spent an hour on `SW2-FL2-01`: hostname, secrets, SSH, ports. Then a cleaner unplugs the power strip. When the switch restarts, it is back to a blank `Switch>` prompt, and the hour is gone. This lesson explains why that happens, how to save, and, equally important, how to prove the configuration works before you walk away. It ends with a checklist you can use to hand over any switch.

### Two configurations

A Cisco switch keeps two configurations. The **running configuration** is the one the switch is using right now, held in RAM, which empties when power is lost. Every command you type goes into it immediately, with no "apply" step. The **startup configuration** is a saved copy in non-volatile memory that the switch loads when it boots. Nothing connects the two automatically: unless you copy the running configuration to the startup configuration, your work exists only until the next restart. Module 14 introduced this idea.

You save with `copy running-config startup-config`. The shorter `write memory` does the same. The switch asks you to confirm the file name, and you press Enter to accept it; when it finishes you see `[OK]`. To see what the switch will boot with, run `show startup-config`, and compare it with `show running-config` to find unsaved changes.

### What it looks like when you forget

Many engineers have learned this the hard way, so it is worth picturing. You configure ten ports and a trunk during the evening change window, test them and go home. The next morning a power blip restarts the closet. The switch loads the startup configuration, which still has the blank defaults from before you started, and every user in the building is unable to connect, because the ports are in the wrong VLAN. Nothing is wrong with the hardware; the work was only ever in memory. Making `copy running-config startup-config` the last command of every change, after the test, is a habit that prevents this. A reminder in the change ticket helps: "saved: yes" next to "tested: yes".

### Reading long configurations

A real configuration can run to hundreds of lines. Output filters let you pull out only what you need by adding a pipe after any `show` command. `show running-config | section interface` prints only the interface blocks, `| section line vty` prints the remote access settings and `| include ip default-gateway` shows only lines containing that text. These filters make it practical to check one fact on a big configuration, and they are the quickest way to confirm that a change really went in.

### Verification means testing, not reading

Reading the configuration tells you what you typed. It does not tell you the switch works. **Verification** means testing the result as a user or administrator would. From the switch, ping the gateway with `ping 192.168.1.1` to prove the management address and gateway are right. From a workstation, open an SSH session to `192.168.1.2`, and confirm that Telnet is refused. Run `show interfaces status` to check that the right ports are `connected` and in the right VLANs, and plug in a test computer in a staff port to confirm it receives an address and reaches the network.

Order matters. Verify first, then save. If you save a broken configuration, such as one that locks you out of remote access, the problem survives the restart. If you test first and find the fault, you can fix it, or even reload the switch without saving to throw the mistake away. For risky changes over a remote session, many engineers also schedule a reload as a safety net before starting, and cancel it after the change is proven.

### Rolling back a bad change

Sometimes the test shows that the change is wrong. If you have not saved, the quickest way back is `reload`, which restarts the switch and loads the startup configuration, discarding everything since the last save. Say `no` when the switch asks whether to save the changes first. This is the reason to verify before you save, and to keep a copy of the previous working configuration before any large change, so that you can restore it by hand if the switch has already been saved in a bad state.

### Backups and handover

A configuration that exists only on the switch is lost if the switch fails. Keep a backup copy of the finished configuration off the device, in the place your organisation uses, as described in Module 14. Finally, go through a checklist so nothing is forgotten. A sensible one covers the hostname, the secrets and banner, the management address and gateway, SSH only, port descriptions, unused ports shut down, the time source, the configuration saved and backed up, and the inventory record updated.

### In practice

- Save, then confirm the saved result and the key settings:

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

- A successful ping prints `!!!!!` and a success rate of 100 percent. A row of dots means the packets got no answer: check the SVI status, the gateway address and the VLAN of the port you connected.
- Compare configurations before you finish. If `show running-config` and `show startup-config` differ, you have unsaved changes, and the switch will not remember them.

### Common mistakes

- Finishing the job without saving, then losing the work at the next power cut.
- Saving a broken configuration. Verify first, then save.
- Not testing SSH from a second session before closing the console session.
- Keeping the only copy of the configuration on the switch.

### Key ideas

- The running configuration is in RAM and changes at once; the startup configuration is saved and loaded at boot.
- Save with `copy running-config startup-config` or `write memory`.
- Use `| section`, `| include` and similar filters to inspect large configurations.
- Verify by testing the switch's behaviour, then save, then back up, then hand over with a checklist.

### Key terms

- **Running configuration**: the active configuration stored in RAM.
- **Startup configuration**: the saved configuration the device loads at boot.
- **Verification**: testing that the device behaves as intended after a change.
- **Output filter**: a pipe option such as `| section` that shows only part of a command's output.

## Lesson 6: Switch stacking and chassis redundancy

One switch in a wiring closet is one point of failure, and a closet with six access switches means six management addresses, six configurations and six things to keep at the same software version. It is also awkward when you want a link that survives the loss of one switch. **Stacking** joins several fixed switches so they act as one device. **Chassis redundancy** protects a modular switch by doubling its critical parts. This lesson explains how each works, how roles are chosen, and where they stop protecting you.

### How a stack works

A **stack** is a group of switches from the same product family joined by dedicated stack cables, usually in a ring, so that each switch connects to two neighbours. The whole stack behaves as one device with **one management IP address, one configuration file and one control plane**, the part of the switch that makes decisions such as learning addresses and running protocols. You configure it once, and the stack of six switches looks like a single large switch with many ports.

Within the stack, each switch has a role. One member is the **active** switch, which runs the control plane and holds the configuration; older documentation calls it the stack master. Another is the **standby**, ready to take over if the active switch fails. The rest are **members**, which forward traffic and follow instructions. The active switch is chosen by an election. Each member has a **priority**, a number where a higher value wins (the usual range is 1 to 15), and when priorities are equal the election looks at other criteria: a switch that is already active keeps the role, then the one that started up fastest, and finally the lowest MAC address. The default priority is 1. Each member also has a **switch number**, which appears in interface names: `GigabitEthernet2/0/5` is port 5 of the second switch in the stack, where a single switch would be `GigabitEthernet1/0/5`.

### What survives a failure

The ring is what makes a stack resilient. If one cable fails, traffic goes the other way around the ring, at reduced bandwidth between members. If a member fails, the rest keep working, though its ports go down. If the active switch fails, the standby takes over, and the stack continues with the same configuration. A member that loses its stack cables on both sides is cut off, and a stack that is cut in two places can split into separate stacks with the same configuration, which is a serious fault to avoid.

Members normally need compatible software versions. A switch with a different version can sit in a "version mismatch" state, joined but not forwarding, until it is updated or the stack is told to bring it to the right version. Check software versions before adding a used switch.

### Chassis redundancy

Larger switches are **modular**: a chassis, or box, with slots for line cards that carry the ports, one or two **supervisor** modules that run the control plane, and power supplies. A chassis can hold two supervisors and two power supplies. With **stateful switchover (SSO)**, the standby supervisor keeps a continuously updated copy of the active supervisor's state, so if the active one fails, the standby takes over within moments, and traffic continues with little or no interruption. Some designs go one step further and join two whole chassis into one logical switch. Cisco calls this VSS or StackWise Virtual, depending on the platform.

### Adding and removing members

Stacks grow with the closet. When you add a switch, power it off first, cable it into the ring, and power it on. It joins as a member, takes the stack's configuration for its ports and, if it has no configuration for that switch number yet, simply starts with defaults. Because the existing members keep forwarding, users on them are not disturbed, but if the new switch has a different software version it will not forward until that is fixed. To remove a member, shut down or remove its ports from the configuration plan first, then take it out, and expect a short loss of any uplinks that ran through it. Planning these changes for a quiet time is sensible, because even a brief ring break reduces stack bandwidth.

### What redundancy inside one device does not do

Redundancy inside a device protects against a failed part, not against everything. Both switches of a stack probably share one power circuit, one room and one software version, so a power cut, a fire or a software bug takes down the whole stack together. A stack is also one configuration: a mistake you make is applied to every member at once. To get real protection, design the connections as well as the box. Run uplinks from different members, one cable per switch to the core, so that a single member failing does not isolate the closet. And plan power so that members use more than one circuit if the site allows it.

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

- The output above is illustrative; exact columns vary by software version. The asterisk marks the switch you are logged in to, and the Role column shows who is active. `show switch stack-ports` reports the state of each stack cable.
- On a modular chassis, `show module` lists the line cards and supervisors, and `show redundancy` reports the supervisor state.
- Give the switch you want as active the highest priority, and set it before you boot the stack: a changed priority does not remove the role from a switch that is already active, so it decides the outcome at the next election, for example after a reload. Renumbering a member takes effect after a restart and changes its interface names, so interface configuration that referred to the old number no longer matches.

### Common mistakes

- Stacking switches of different families or with incompatible software and expecting them to join.
- Leaving priorities at the default, so which switch becomes active depends on start-up time and MAC address and not on your plan.
- Plugging every uplink into one member. If that member fails, the whole closet is cut off.
- Forgetting that adding or renumbering a member changes interface names in the configuration and in monitoring tools.
- Treating a stack as a backup of the switch's configuration. It is one device: save the configuration and keep a copy off the device (lesson 5).

### Key ideas

- A stack is several switches joined by stack cables into one logical device with one address, one configuration and one control plane.
- Roles are active, standby and member, chosen by priority; the switch number appears in interface names.
- The ring survives one cable or member failure; versions must be compatible.
- Modular chassis add redundant supervisors (SSO) and power, but redundancy inside one device does not replace redundancy between devices.

### Key terms

- **Stack**: several switches joined by stack cables to work as one logical switch.
- **Active / standby / member**: the stack roles: runs the control plane / ready to take over / forwards traffic.
- **Switch priority**: the value that decides which member becomes active.
- **Supervisor module**: the control-plane card of a modular chassis.
- **SSO (stateful switchover)**: a standby supervisor takes over while keeping the active one's state.

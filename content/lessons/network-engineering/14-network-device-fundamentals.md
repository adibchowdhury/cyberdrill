# Module 14: Network Device Fundamentals

Routers, switches and firewalls have no screen or desktop. You manage them through a command-line interface (CLI), and what they do is controlled by a configuration file. This module teaches the habits every network engineer needs before touching a real device: how to move around the CLI, the difference between the configuration a device is running and the one it will boot with, a safe basic setup, backups, and firmware upgrades. Examples use Cisco IOS, whose style is shared by many vendors; other platforms use different commands for the same ideas.

## Lesson 1: Navigate a network device CLI

You connect to a device through its **console port** (a direct serial or USB cable, which works even when the network does not) or remotely over SSH (Module 13). Either way you land at a prompt, and the prompt tells you what you are allowed to do.

### Key ideas
- Cisco IOS has **modes**, shown in the prompt:
  - **User EXEC** (`Router>`): limited, mostly viewing commands.
  - **Privileged EXEC** (`Router#`): all `show` commands, plus `copy`, `reload` and the way into configuration. Reach it with `enable`.
  - **Global configuration** (`Router(config)#`): changes that affect the whole device. Reach it with `configure terminal`.
  - **Sub-modes** such as interface (`Router(config-if)#`) or line (`Router(config-line)#`) change one part of the device.
- `exit` goes back one level and `end` (or `Ctrl+Z`) returns straight to privileged EXEC.
- The CLI helps you: press **Tab** to complete a command, **?** to list what can come next, and use shortened commands as long as they are unambiguous (`sh run` for `show running-config`).
- `show` commands read state and are safe. Put `no` in front of a configuration command to remove it.
- Other vendors differ. Juniper's Junos has operational and configuration modes and uses `show` and `set`; Arista EOS is very close to IOS.

### In practice
- Move through the modes:

```text
Router> enable
Router# configure terminal
Router(config)# interface GigabitEthernet0/0
Router(config-if)# exit
Router(config)# end
Router#
```

- Useful first commands:

```text
Router# show version
Router# show ip interface brief
Router# show running-config
Router# show interfaces GigabitEthernet0/0
```

- To connect to the console from a laptop, use a terminal program such as PuTTY, or `screen` on Linux and macOS. The common console setting is 9600 baud, 8 data bits, no parity, 1 stop bit.

### Common mistakes
- Typing a configuration command at the wrong prompt. Check the prompt before pressing Enter.
- Running a `show` command that returns a long page and giving up. Press Space for the next page or `q` to stop.
- Using `reload` on a remote device without being sure it will come back.

### Key terms
- **CLI**: command-line interface, the text interface to a network device.
- **Console port**: a local management port used when the network is unavailable.
- **Privileged EXEC**: the IOS mode that allows all `show` commands and entry to configuration.
- **Global configuration mode**: the IOS mode for changes that affect the whole device.

## Lesson 2: Running vs startup configuration

A device keeps two configurations, and mixing them up causes some of the most common surprises in networking.

{{visual:running-startup-config}}

### Key ideas
- The **running configuration** (`running-config`) is held in RAM. It is what the device is doing now, and every command you type changes it **immediately**.
- The **startup configuration** (`startup-config`) is stored in non-volatile memory (NVRAM on classic IOS). It is what the device loads when it **boots**.
- Changes are **not saved automatically**. If you reboot without saving, the device returns to its startup configuration and your changes are lost.
- Save with `copy running-config startup-config` (shortened `copy run start`, or `write memory`).
- A device with no startup configuration boots into **setup** with a default configuration.
- Other platforms behave differently. Junos holds changes in a **candidate configuration** until you `commit` them, and can roll back to earlier committed versions.

### In practice
- Compare what is running with what is saved:

```text
Router# show running-config
Router# show startup-config
Router# show archive config differences
```

The last command needs the IOS configuration archive feature to be set up.

- Save your work:

```text
Router# copy running-config startup-config
Destination filename [startup-config]?
Building configuration...
[OK]
```

- Throw away unsaved changes by reloading, only when you are sure that is what you want:

```text
Router# reload
```

### Common mistakes
- Making changes, seeing them work, and never saving. The device runs fine until the next power cut.
- Saving a configuration that is **half finished or wrong**, then losing the last working copy. Back up before major changes.
- Saving while troubleshooting. A temporary test change then becomes permanent after the next reboot.

### Key terms
- **Running configuration**: the active configuration in RAM.
- **Startup configuration**: the saved configuration loaded at boot.
- **NVRAM**: memory that keeps its contents without power.
- **Candidate configuration**: Junos's pending changes, applied by `commit`.

## Lesson 3: Basic device setup

A new device, or a freshly reset one, needs a few settings before it is safe to put on a network. A baseline configuration is the same on every device, so it is worth knowing by heart.

### Key ideas
- Give the device a **hostname** so you can tell devices apart in a prompt and in logs.
- Secure privileged mode with an **enable secret**, which is stored as a hash. The older `enable password` is weaker and should not be used.
- Create local **user accounts** and require them on the console and VTY lines.
- Allow **SSH, not Telnet**, for remote access (Module 13). This needs a hostname, a domain name and an RSA key pair.
- Give the management interface (on a switch, an SVI such as `interface vlan 1`, preferably on a dedicated management VLAN) an **IP address** and a **default gateway**.
- Add a login **banner** that warns unauthorized users, and set up **time** and **logging** (Module 12).
- Passwords must not stay in clear text in the configuration. `service password-encryption` only applies weak reversible encoding to passwords such as line passwords; it is not strong protection.

### In practice
- A baseline for a switch (the password is a placeholder):

```text
Switch> enable
Switch# configure terminal
Switch(config)# hostname SW1
SW1(config)# enable secret Use-A-Strong-Secret-1
SW1(config)# username admin secret Use-A-Strong-Secret-2
SW1(config)# ip domain-name lab.example
SW1(config)# crypto key generate rsa modulus 2048
SW1(config)# ip ssh version 2
SW1(config)# line console 0
SW1(config-line)# login local
SW1(config-line)# exit
SW1(config)# line vty 0 15
SW1(config-line)# login local
SW1(config-line)# transport input ssh
SW1(config-line)# exit
SW1(config)# banner motd #Authorized access only#
SW1(config)# interface vlan 1
SW1(config-if)# ip address 192.168.1.2 255.255.255.0
SW1(config-if)# no shutdown
SW1(config-if)# exit
SW1(config)# ip default-gateway 192.168.1.1
SW1(config)# end
SW1# copy running-config startup-config
```

- Check the result:

```text
SW1# show ip interface brief
SW1# show ip ssh
SW1# show running-config | section line vty
```

### Common mistakes
- Setting `login` on the VTY lines without creating any user, which locks out remote access.
- Trying to generate the RSA key before setting a hostname and domain name. IOS refuses.
- Leaving the default `enable` access with no password, or reusing one password everywhere.
- Forgetting `no shutdown` on a switch's management interface, so it stays down.
- Locking yourself out of a remote device while changing its management address. Do it from the console or keep a way back.

### Key terms
- **Hostname**: the device's name, shown in the prompt and in logs.
- **Enable secret**: the hashed password for privileged EXEC mode.
- **VTY lines**: virtual terminal lines that accept remote logins.
- **SVI**: a switch virtual interface, the IP interface of a VLAN.
- **Banner**: text shown to anyone who connects.

## Lesson 4: Back up and restore configurations

A device that has failed, been replaced or been misconfigured is recovered from its backup. If you do not have one, you rebuild from memory.

### Key ideas
- Back up the configuration **before every change** and **on a schedule**, and keep copies somewhere other than the device itself.
- Common ways to copy: **TFTP** (simple but unauthenticated and unencrypted), **FTP**, **SCP** (over SSH, encrypted) and **HTTPS**. Prefer SCP or another encrypted method (Module 13).
- To restore, copy the file to the device. Copying a file **into the running configuration merges** it with what is there, and does not replace it. Copying into the startup configuration replaces it, and takes effect on the next reload.
- A configuration file contains secrets: hashed passwords, community strings (Module 12) and keys. Treat backups as sensitive and restrict who can read them.
- Backup tools can fetch configurations from many devices automatically and show what changed between versions. Without one, changes made outside the change process go unnoticed.
- A backup is only useful if it has been **tested**: restore one on a lab device from time to time.

### In practice
- Copy the running configuration to an SCP server (placeholder address and user):

```text
R1# copy running-config scp://backup@192.0.2.10/r1-confg.txt
```

- Copy a saved configuration back as the startup configuration and reload:

```text
R1# copy scp://backup@192.0.2.10/r1-confg.txt startup-config
R1# reload
```

- On a Linux backup host, keep dated copies:

```bash
mkdir -p ~/netbackups/$(date +%F)
scp backup@192.0.2.1:r1-confg.txt ~/netbackups/$(date +%F)/
```

- Check the saved file compared with the live state:

```text
R1# show archive config differences
```

### Common mistakes
- Backing up only to the device's own flash. When the device dies, so does the backup.
- Sending backups with TFTP across an untrusted network, so the configuration, with its hashes and community strings, can be read by anyone.
- Restoring into the running configuration and expecting an exact copy. It merges with whatever is already there, so old commands remain.
- Never testing a restore.

### Key terms
- **Backup**: a saved copy of a configuration, held off the device.
- **SCP**: secure copy, file transfer over SSH.
- **Merge**: adding commands to the existing running configuration instead of replacing it.
- **Rollback**: returning to a previous configuration.

## Lesson 5: Upgrade device firmware safely

A device's operating system (called firmware, or the software image) is updated to fix bugs and security flaws. A failed upgrade can leave a device unable to boot, so it is done carefully.

### Key ideas
- Check the **current version** and read the vendor's **release notes**: does the new version support your hardware, and does it need an intermediate upgrade step or change any behavior?
- Download the image only from the vendor's own site and **verify its checksum** (such as the SHA-512 or SHA-256 value the vendor publishes). An image from a different source may be tampered with.
- Check there is **enough free space** in flash for the image, and keep the existing image there until the new one works.
- Back up the configuration (Lesson 4) first.
- Plan a **maintenance window** and a rollback. For redundant pairs, upgrade one device at a time so the network keeps working.
- Make sure you can reach the device even if the upgrade fails: have console access ready, especially for remote sites.
- After the upgrade, verify that interfaces, routing and key services are as before, then record the change.

### In practice
- See what is running and what space there is:

```text
R1# show version
R1# show flash:
R1# dir flash:
```

- Copy the new image to flash and verify it. The file name is an example:

```text
R1# copy scp://backup@192.0.2.10/c2900-universalk9-mz.SPA.bin flash:
R1# verify /md5 flash:c2900-universalk9-mz.SPA.bin
```

Compare the result with the checksum the vendor publishes. On newer software, `verify` can also use SHA-512 (`verify /sha512`).

- Tell the device which image to boot, save and reload on a classic IOS router:

```text
R1# configure terminal
R1(config)# boot system flash:c2900-universalk9-mz.SPA.bin
R1(config)# end
R1# copy running-config startup-config
R1# reload
```

Many newer platforms (for example IOS XE with install mode) use a different upgrade procedure. Follow the vendor's documentation for your model.

### Common mistakes
- Upgrading in the middle of the working day with no maintenance window.
- Skipping the checksum, or taking the file from a non-official source.
- Deleting the old image before the new one has been shown to work, so there is nothing to fall back to.
- Upgrading both devices of a redundant pair at once.
- Not having console access when the device does not come back up.

### Key terms
- **Firmware / software image**: the operating system a device runs.
- **Checksum**: a value computed from a file, used to check it was not damaged or changed.
- **Flash**: the storage that holds the device's software image.
- **Maintenance window**: a planned period during which disruptive changes are allowed.
- **Rollback plan**: the steps to return to the previous version if the change fails.

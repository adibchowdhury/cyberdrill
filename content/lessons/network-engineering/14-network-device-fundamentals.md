# Module 14: Network Device Fundamentals

Routers, switches and firewalls have no screen or desktop. You manage them through a command-line interface (CLI), and what they do is controlled by a configuration file. This module teaches the habits every network engineer needs before touching a real device: how to move around the CLI, the difference between the configuration a device is running and the one it will boot with, a safe basic setup, backups, and firmware upgrades. Examples use Cisco IOS, whose style is shared by many vendors; other platforms use different commands for the same ideas.

## Lesson 1: Navigate a network device CLI

A server has a desktop, a browser and a settings app. A router or switch in a cabinet has none of those: it is a small computer with ports, and the only way to see what it is doing or to change it is to type commands. An engineer who cannot move comfortably around that command line cannot do any of the work in the rest of this course. This lesson shows how you reach a device, what the different prompts mean, and the shortcuts that make the CLI quick to use. By the end you should be able to connect to a device, find the right mode for a task and look at its state without changing anything.

### Reaching the device

There are two ways to get a prompt. The first is the **console port**, a physical port on the device that you connect to your laptop with a cable (older devices use a serial cable, many newer ones a USB cable). The console works even when the network does not, because it does not depend on any IP address or configuration. That makes it the way you set up a brand new device and the way you recover one that has lost its network settings. On the laptop you use a terminal program, for example PuTTY on Windows, or `screen` on Linux and macOS. The usual console settings on Cisco devices are 9600 baud, 8 data bits, no parity and 1 stop bit.

The second way is remote access over the network, normally SSH, which Module 13 covered. It is how you manage devices day to day, because you do not have to walk to the cabinet. It depends on the device already having a working management address, which the third lesson sets up. If you change that address carelessly you cut off your own connection, so a console cable is the safety net.

### Modes: the prompt tells you what you can do

Cisco IOS is organised in **modes**, and the prompt shows which one you are in. A command that works in one mode is rejected in another, which is the most common reason a beginner sees "Invalid input".

When you first connect you are in **user EXEC mode**, with a prompt that ends in `>`, such as `Router>`. It allows only a few viewing commands. Typing `enable` takes you to **privileged EXEC mode**, whose prompt ends in `#` (`Router#`). Here all the `show` commands work, along with `copy`, `reload` and the way into configuration, so devices normally ask for a password at this step.

To change settings, type `configure terminal` from privileged mode. The prompt becomes `Router(config)#`, which is **global configuration mode**: commands here change the device as a whole, such as its name or its default gateway. Some commands move you deeper into a **sub-mode** that changes one part of the device. Typing `interface GigabitEthernet0/0` gives `Router(config-if)#`, where every command applies to that one interface, and `line vty 0 15` gives `Router(config-line)#`, for the remote-login lines.

To move back, `exit` goes up one level and `end` (or pressing `Ctrl+Z`) returns straight to privileged mode from any depth. It is a good habit to read the prompt before you press Enter, because a command typed in the wrong sub-mode may do something you did not intend, such as changing the wrong interface.

### Working quickly with help

The CLI helps you type. Press **Tab** after the first few letters of a command and it completes the word. Type `?` at any point to list what could come next: alone at a prompt it lists the commands for that mode, and after a partial command it lists the options that fit. You may also shorten any word as long as it stays unambiguous, so `sh run` means `show running-config` and `conf t` means `configure terminal`. If a shortened word fits more than one command, IOS answers "Ambiguous command", and you type a few more letters.

Long output is shown a page at a time, with `--More--` at the bottom. Space shows the next page, Enter shows one more line, and `q` stops. You can also filter output by adding a pipe and a keyword: `show running-config | section line vty` prints only the part you care about, and `| include` shows only the lines containing a word.

### Reading and changing, safely

Commands that begin with `show` only read the state of the device, so they are safe to run at any time, and you will use them far more than you use configuration commands. To remove a setting, type the same configuration command with the word `no` in front: `no shutdown` brings an interface up and `shutdown` turns it down.

Other vendors differ in the details. Juniper's Junos separates an operational mode from a configuration mode and uses `set` to change settings. Arista's EOS looks almost the same as IOS. The ideas of modes, `show` for reading and a configuration mode for changing carry across, and you will quickly learn the commands of a second vendor once you have the first.

### In practice

- You are asked to check an unfamiliar switch. Move through the modes, from the user prompt up to configuration and back out:

```text
Router> enable
Router# configure terminal
Router(config)# interface GigabitEthernet0/0
Router(config-if)# exit
Router(config)# end
Router#
```

- These are good first commands on any device. `show version` gives the software version, how long it has been running and the model. `show ip interface brief` lists each interface with its IP address and whether it is up. `show running-config` prints the whole active configuration, and `show interfaces` gives the detail and error counters for one interface:

```text
Router# show version
Router# show ip interface brief
Router# show running-config
Router# show interfaces GigabitEthernet0/0
```

- To connect to the console from a laptop, start the terminal program and select the serial port with 9600 baud, 8 data bits, no parity and 1 stop bit.

### Common mistakes

- Typing a configuration command at the wrong prompt. Check the prompt before pressing Enter.
- Running a `show` command that returns a long page and giving up. Press Space for the next page or `q` to stop.
- Using `reload` on a remote device without being sure it will come back.

### Key ideas

- You reach a device through its console port, which works without a network, or remotely over SSH.
- IOS has modes shown in the prompt: user EXEC (`>`), privileged EXEC (`#`), global configuration and sub-modes such as interface.
- `exit` goes up one level and `end` returns to privileged EXEC.
- Tab, `?` and shortened commands save typing, and a pipe filters output.
- `show` commands only read; `no` in front of a command removes a setting.

### Key terms

- **CLI**: command-line interface, the text interface to a network device.
- **Console port**: a local management port used when the network is unavailable.
- **Privileged EXEC**: the IOS mode that allows all `show` commands and entry to configuration.
- **Global configuration mode**: the IOS mode for changes that affect the whole device.
- **Sub-mode**: a configuration mode for one part of a device, such as an interface.

## Lesson 2: Running vs startup configuration

A device's behaviour is controlled by its configuration, a list of commands that describe its name, its interfaces, its routes and so on. A surprise that catches nearly every new engineer is that the device holds two copies of that list, and typing a command changes only one of them. You may fix a fault, see that it works, go home, and find the fault back after a power cut. This lesson explains the two copies, how they relate, and how to keep them in step. By the end you should be able to say where each lives, what a reboot does to each and how to save your work.

### Two configurations, two places

The **running configuration** is the one the device is using right now. It lives in RAM, the fast memory that loses its contents when power goes off. Every command you type in configuration mode changes the running configuration immediately, with no confirmation and no "apply" button. If you shut an interface down, it goes down at once.

The **startup configuration** is a copy stored in non-volatile memory, which keeps its contents without power. On classic IOS devices that memory is called NVRAM. The device reads the startup configuration only once, when it boots, and copies it into RAM to become the running configuration. After that, the two are separate and nothing keeps them in step.

Look at the diagram and follow the arrows: commands go into the running configuration, a save copies it to the startup configuration, and a boot copies the startup configuration back to the running one.

{{visual:running-startup-config}}

### Saving and what a reboot does

Because changes are never saved automatically, you must save them yourself. The command is `copy running-config startup-config`, which is often shortened to `copy run start`, and `write memory` does the same. Until you run it, the work exists only in RAM.

Think through what a reboot then does. If you saved, the device boots with your changes. If you did not, it boots with the startup configuration as it was, and everything you typed since is gone. This is actually useful when you make a mistake: if you configured something badly and have not saved, a reload returns the device to its last saved state. And a device with no startup configuration at all boots with a default, empty configuration and offers a setup dialogue.

Both behaviours are why you should decide on purpose when to save. Save when a change is finished and tested. Do not save a half-finished change, because the next reboot will make it permanent. Do not save while you troubleshoot with temporary changes, such as turning off a rule to see if it is the cause, because you will forget to undo them.

### Comparing the two copies

When someone asks "is this device configured the way it was yesterday?", compare the two copies. `show running-config` prints the active one and `show startup-config` prints the saved one. If they differ, someone has changed the device and not saved, or saved something other than what you see. The command `show archive config differences` does the comparison for you: with no arguments it compares the running configuration with the startup configuration and lists the lines that were added or removed. A quick habit is to run both `show` commands before you leave a device: if the saved copy is missing something you added, you have unsaved work, and if the running copy is missing something that is saved, someone has removed it since the last save.

### A worked example

You are asked to turn on a port for a new printer. At 10:00 you type `interface GigabitEthernet0/5` and then `no shutdown` on switch SW1, and the printer comes up. At 10:30 you try a different cable on port 6 and, by mistake, shut that port down while testing. You never save. At 11:00 a power cut restarts the switch. When it boots, it reads the startup configuration, which is from last week. The printer port is down again, because your 10:00 change was never saved. Port 6 is up again, so the test change disappeared on its own, which was good luck.

Now change one detail. If you had typed `copy running-config startup-config` at 10:45, the printer port would have survived the outage, but so would the shut-down port 6, and a user plugged into it would have lost network access after the next reboot. The fix is to save only when the running configuration is exactly what you want to keep. Check it with `show running-config` first, then save.

### Other platforms save differently

Not every vendor follows this pattern. Junos keeps your edits in a **candidate configuration**, which does nothing until you type `commit`, at which point it becomes active. Junos also keeps earlier committed versions, so you can roll back to one. That avoids the "I forgot to save" problem and adds a different one, forgetting to commit. The lesson is to learn how each platform you manage handles saving, not to assume it works like IOS. Check the vendor's documentation the first time you use a new platform, before you change anything that matters.

### In practice

- Compare what is running with what is saved:

```text
Router# show running-config
Router# show startup-config
Router# show archive config differences
```

The last command lists the lines that differ between the running and the startup configuration.

- Save your work after a tested change. IOS asks for the file name and offers the default, so you press Enter:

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

### Key ideas

- The running configuration is in RAM, is what the device does now and changes with every command.
- The startup configuration is in non-volatile storage and is read only at boot.
- Nothing is saved automatically; `copy running-config startup-config` saves.
- A reboot without saving discards changes, and a save makes them survive.
- Junos uses a candidate configuration and `commit` instead.

### Key terms

- **Running configuration**: the active configuration in RAM.
- **Startup configuration**: the saved configuration loaded at boot.
- **NVRAM**: memory that keeps its contents without power.
- **Candidate configuration**: Junos's pending changes, applied by `commit`.

## Lesson 3: Basic device setup

A new switch comes out of the box with no name, no passwords and no management address. If you simply plug it in, anyone who reaches it can configure it, and you cannot tell it apart from the other grey boxes in the cabinet. Before a device goes onto a production network it needs a small baseline of settings. The same baseline goes onto every device, so it is worth understanding rather than copying. By the end of this lesson you should be able to explain what each setting is for, enter the baseline on a switch and check that it worked.

### Identity and access

The first setting is the **hostname**, the device's name. It appears in the prompt and in log messages, so a log line saying `SW1` tells you which switch has a problem. Without a hostname you cannot generate the SSH keys described below.

Next come the passwords. The **enable secret** protects privileged EXEC mode, and it is stored as a hash, a one-way scramble that cannot be turned back into the password. The older `enable password` command stores the password in a weak form and should not be used. Then create **local user accounts** with `username admin secret ...`, and tell the console and VTY lines to require them with `login local`. The **VTY lines** are the virtual terminals that accept remote logins, usually numbered 0 to 15.

A common mistake is to set `login local` on the VTY lines before creating a user. Nobody can then log in remotely, and you need the console to repair it.

The command `service password-encryption` is often mentioned, so know what it is. It applies a weak, reversible encoding to passwords that are stored as plain text, such as line passwords. Free tools reverse it, so it keeps casual onlookers from reading a password over your shoulder and is no protection against someone who has the configuration file. Use `secret` commands for real passwords.

### Remote access with SSH, not Telnet

Telnet sends everything, including passwords, as readable text, which Module 13 explained. Allow SSH only. The device needs three things before it can create the keys that SSH uses: a hostname, a domain name (`ip domain-name lab.example`) and an RSA key pair, made with `crypto key generate rsa modulus 2048`. Then `ip ssh version 2` limits the device to the current version of the protocol, and `transport input ssh` on the VTY lines refuses Telnet. The key size matters: 2048 bits is a sensible minimum today, and the command takes a few seconds on a small device.

### The management address

To be reached over the network, the device needs an IP address of its own. A router uses an interface. A switch passes frames between its ports without an address, so it gets one on a **switch virtual interface (SVI)**, the IP interface that belongs to a VLAN. In this example it is `interface vlan 1`. In a real network you would use a dedicated management VLAN, so ordinary users cannot reach the management interface. The SVI starts shut down, so it needs `no shutdown`. A switch also needs `ip default-gateway`, which tells it where to send management traffic that has to leave its own subnet, just like the default gateway on a PC.

### Locking yourself out

Management settings are the one part of a configuration where a mistake can cut you off from the device. Suppose you connect over SSH and change the SVI address from `192.168.1.2` to `192.168.2.2`. The moment you press Enter, the address your session is using no longer exists, your connection freezes, and you cannot reach the device to correct it. The same happens if you set `login local` before creating a user, or `transport input ssh` before the SSH keys exist.

Two habits prevent this. Make management changes from the console, where nothing depends on the address you are changing. If you must change them remotely, test the new settings from a second session before you close the first, and only save the configuration once the new session works. Because nothing was saved, a reload from the console or even a power cycle brings back the old, working configuration.

### The finishing touches

A login **banner** is a message shown to anyone who connects. A warning such as "Authorized access only" is a standard legal and policy step: it states that use is restricted. Do not put the company name, the device's role or a friendly welcome in it. Finally, set the clock and send logs to a central server as Module 12 described, so that events on the device can be matched with events elsewhere.

Save the finished configuration with `copy running-config startup-config`, as lesson 2 explained, or the whole setup disappears at the next reboot.

### In practice

- Here is a baseline for a switch. The passwords are placeholders, so use your own strong ones:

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

- Check the result. `show ip interface brief` shows the SVI is up with its address, `show ip ssh` shows that SSH is enabled and which version, and the last command prints only the VTY part of the configuration:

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

### Key ideas

- A baseline gives every device a name, protected access, a management address and a warning banner.
- Use `enable secret` and `username ... secret`, which store hashes; `service password-encryption` is weak.
- SSH needs a hostname, a domain name and an RSA key, and `transport input ssh` blocks Telnet.
- A switch's management address belongs on an SVI, with `no shutdown` and a default gateway.
- Save with `copy running-config startup-config` once the setup works.

### Key terms

- **Hostname**: the device's name, shown in the prompt and in logs.
- **Enable secret**: the hashed password for privileged EXEC mode.
- **VTY lines**: virtual terminal lines that accept remote logins.
- **SVI**: a switch virtual interface, the IP interface of a VLAN.
- **Banner**: text shown to anyone who connects.

## Lesson 4: Back up and restore configurations

Suppose a switch fails at 2 a.m. and you must put a new one in its place. Without a copy of the old configuration, you rebuild from memory: every VLAN, every port setting, every password. With a copy, you load a file and are done in minutes. A device that has failed, been replaced or been misconfigured is recovered from its backup. This lesson shows how to make backups, where to keep them, and how to restore one without surprises. By the end you should be able to copy a configuration to a server, restore it and explain why some methods are better than others.

### When and where to back up

Back up before every change, so you can return to the last working state, and also on a schedule, so that changes made by someone else are caught. The copy must live somewhere other than the device. A backup in the device's own flash memory is lost with the device, which is the very failure you are protecting against.

Backups are only useful if they work. Restore one to a lab device now and then, because you do not want to find out during an outage that the file is empty or incomplete.

### How to copy the file

The configuration is copied with the `copy` command, to or from a file server. The server protocol matters because the file is sensitive. **TFTP** is the simplest and is common in labs, but it has no password and no encryption, so anyone on the path can read the file. **FTP** has a password, but it is sent as readable text. **SCP** runs over SSH and is encrypted, so it is the right default, and HTTPS is also an option on newer devices. Module 13 explained these protocols.

The configuration file contains hashed passwords, SNMP community strings (Module 12) and keys. Treat backups like credentials: store them on a server with restricted access, and never send them over TFTP across a network you do not trust.

### Restoring: merge or replace

The direction and destination of the `copy` command decide what happens. If you copy a file **into the running configuration**, IOS **merges** it: each line in the file is applied as a command, on top of what is already there. Commands in the old configuration that are not in the file stay. So you do not get an exact copy, and you might keep an old setting that you wanted removed.

If you copy a file **into the startup configuration**, the file replaces it. Nothing changes at once, because the device is still running the old configuration. The new one takes effect at the next `reload`. That is the way to make a device match the backup exactly. For a replacement device, you first give it a management address from the console, then fetch the file, as in the example below.

### Replacing a failed device

Walk through the 2 a.m. failure. Switch SW1 has died, and you have an identical spare in a box. The spare has no configuration, so it has no management address and cannot fetch anything over the network. You connect to its console, give it the baseline from the previous lesson (a hostname, a user, a management address on the same subnet as the old switch, and SSH), and check that it can reach the backup server with `ping`. Then you fetch SW1's last backup into the startup configuration and reload. The spare boots as SW1, with the same VLANs, port settings and passwords as the failed switch. Finally you move the cables across, port for port, and check that the interfaces come up.

Two things go wrong here if you did not prepare. If the backup is a week old, any change made since then is missing, which is why backups run on a schedule and before every change. And if nobody kept the notes on which cable goes into which port, you spend the night tracing cables. Label ports and cables, and keep that record with the backups.

### Keeping history

Keep more than the latest backup. Save each version with a date in its name, as in the Linux example below, and keep several weeks. A mistake that went unnoticed for two days has already been copied into the latest backup, and you need an older version to go back to. Pair the files with the change record, so that each version has a reason, and remember that old backups contain old passwords: delete them when their retention period ends, and restrict who can read them while they exist.

### Backups at scale

With dozens of devices you cannot make copies by hand. Backup tools log into each device on a schedule, download its configuration and keep every version. They can show what changed between two versions and who may have changed it. This catches changes made outside the approved process, which are invisible otherwise. Many tools can also send an alert when a configuration changes, so a change made at 3 a.m. is noticed in the morning instead of weeks later when something breaks.

### In practice

- Copy the running configuration to an SCP server. The address and user are placeholders:

```text
R1# copy running-config scp://backup@192.0.2.10/r1-confg.txt
```

- Restore a saved file as the startup configuration and reload, which replaces the old configuration:

```text
R1# copy scp://backup@192.0.2.10/r1-confg.txt startup-config
R1# reload
```

- On a Linux backup host, keep dated copies. The first line creates a folder named for today's date, and the second copies the file into it:

```bash
mkdir -p ~/netbackups/$(date +%F)
scp backup@192.0.2.1:r1-confg.txt ~/netbackups/$(date +%F)/
```

- Compare the saved configuration with the live state:

```text
R1# show archive config differences
```

### Common mistakes

- Backing up only to the device's own flash. When the device dies, so does the backup.
- Sending backups with TFTP across an untrusted network, so the configuration, with its hashes and community strings, can be read by anyone.
- Restoring into the running configuration and expecting an exact copy. It merges with whatever is already there, so old commands remain.
- Never testing a restore.

### Key ideas

- Back up before each change and on a schedule, and keep copies off the device.
- Prefer SCP or another encrypted method; TFTP and FTP expose the file.
- Backups contain secrets, so protect them.
- Copying into the running configuration merges; copying into the startup configuration replaces it at the next reload.
- A backup you have never restored is untested.

### Key terms

- **Backup**: a saved copy of a configuration, held off the device.
- **SCP**: secure copy, file transfer over SSH.
- **Merge**: adding commands to the existing running configuration instead of replacing it.
- **Rollback**: returning to a previous configuration.

## Lesson 5: Upgrade device firmware safely

A network device runs an operating system, called firmware or the software image, and it has bugs and security flaws like any other software. Vendors publish new versions, and a flaw in a router that faces the internet is a risk you must close. But an upgrade is one of the riskier jobs in the trade: a failed upgrade can leave a device that does not boot, and a remote device then needs a trip to the site. This lesson sets out how to upgrade carefully. By the end you should be able to prepare an upgrade, verify the image and describe how you would recover if it failed.

### Prepare before touching the device

Start by finding what the device runs now (`show version`) and reading the vendor's **release notes** for the new version. They tell you whether the version supports your hardware, whether you must upgrade through an intermediate version first and which behaviours have changed. An upgrade that skips a required step can fail or break features.

Download the image only from the vendor's own site, and check its **checksum**: a value computed from the file, which the vendor publishes. If your computed value matches, the file is complete and has not been altered. An image from another source, or a damaged download, is a real way to lose a device or to install something hostile. Vendors publish checksums such as MD5, SHA-256 or SHA-512, and you should use the strongest one they offer.

Then make sure the device has room. `show flash:` or `dir flash:` shows the free space. Keep the old image in flash until the new one has been proven, because it is your way back. Take a configuration backup first, as the previous lesson described.

### Plan the change

An upgrade usually needs a reload, so the device is offline for several minutes. Schedule a **maintenance window**, a planned period in which disruptive changes are allowed, and tell the people affected. Write down a **rollback plan**: the steps to return to the old version if the new one fails.

Where devices come in redundant pairs, such as two routers sharing a role, upgrade one at a time, confirm it is healthy, and only then do the second. If you do both at once you take the service down.

Make sure you can still reach the device if it does not come back. At a remote site that means console access, for example a console server or someone on site, ready before you start.

### Copy, verify, boot

You copy the image to flash with `copy` from a server, preferably over SCP. Then verify it with `verify /md5 flash:<file>` and compare the result with the vendor's published value. On newer software, `verify /sha512` is available for stronger checks. A mismatch means you stop and download again.

On a classic IOS router you then tell the device which image to boot with `boot system flash:<file>`, save the configuration, and `reload`. Many newer platforms, for example those running IOS XE in install mode, use a different procedure with their own commands, so for your model always follow the vendor's upgrade guide.

### How upgrades fail

Most failed upgrades come from a short list of causes, each of which the preparation above prevents. A truncated copy fills the flash or stops halfway, and the device cannot load the image: the free-space check and the checksum catch this. An image for the wrong model or feature set is accepted by the copy command and refused at boot. A configuration command that the new version no longer understands is rejected at startup, so part of the configuration is missing after the reload, and the release notes warn about this. A power cut during the reload can corrupt a device, so a site with unreliable power should have a battery backup.

When a device does not boot, the console is what you have. Many devices drop to a recovery prompt that lets you point at the old image, which is still in flash because you did not delete it. That is why the old image stays until the new one has worked for a while. Without console access and the old image, a failed upgrade at a remote site means a courier and a replacement device.

### After the upgrade

When the device is back, check that it did what it did before. Look at `show version` to confirm the new version, then check that interfaces are up, routing neighbours have re-formed and the services users rely on work. Record the change, with the old and new versions, in your change log so the next engineer knows, and keep the output of `show version` before and after as evidence. Only after a day or so of normal operation should you delete the old image.

### In practice

- See what is running and what space there is:

```text
R1# show version
R1# show flash:
R1# dir flash:
```

- Copy the new image to flash and verify it. The file name is an example, and the output of `verify` must equal the vendor's checksum:

```text
R1# copy scp://backup@192.0.2.10/c2900-universalk9-mz.SPA.bin flash:
R1# verify /md5 flash:c2900-universalk9-mz.SPA.bin
```

On newer software, `verify` can also use SHA-512 (`verify /sha512`).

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

### Key ideas

- Read the release notes, check free space and back up the configuration before you start.
- Download only from the vendor and verify the checksum.
- Use a maintenance window, a rollback plan and console access, and upgrade redundant pairs one at a time.
- Tell the device which image to boot, save, reload, then verify the version and the services.
- Keep the old image until the new one is proven.

### Key terms

- **Firmware / software image**: the operating system a device runs.
- **Checksum**: a value computed from a file, used to check it was not damaged or changed.
- **Flash**: the storage that holds the device's software image.
- **Maintenance window**: a planned period during which disruptive changes are allowed.
- **Rollback plan**: the steps to return to the previous version if the change fails.

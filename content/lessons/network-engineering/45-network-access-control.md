# Module 45: Network Access Control

Network access control (NAC) decides whether a device or user may connect to the network at all, and what it can reach once connected. Without it, anyone who plugs into a wall jack or joins a wireless network can start talking to your servers. This module covers why access control at the edge matters, how 802.1X and RADIUS authenticate devices, MAC authentication bypass for devices that cannot log in, posture checks, and how to roll NAC out without locking people out. Examples use Cisco IOS syntax and invented values. Addresses come from private ranges and the documentation range `192.0.2.0/24`, and the shared secret is only a placeholder. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

The examples follow one invented office, Brightwater Clinic, with about 200 staff. Staff devices use VLAN 20 (`10.10.20.0/24`), printers use VLAN 30, servers sit in VLAN 40, visitors get VLAN 50, and VLAN 99 is a repair network for devices that are not up to date. Two RADIUS servers answer at `192.0.2.10` and `192.0.2.11`.

## Lesson 1: Why network access control

Think of a switch port as a front door. The cable in the wall behind it leads straight into the clinic's network, and by default the door has no lock. This lesson explains why that is a problem, what a lock at the door looks like, and which parts of the network play which role. By the end you should be able to name the three roles in any NAC design and explain why identifying a device is a different job from deciding what it may do.

### The unlocked wall jack

Brightwater Clinic has a meeting room on the second floor. A wall jack in that room is wired to a port on the access switch, which is the switch that end devices plug into. The port is enabled and assigned to VLAN 20, the staff VLAN. A VLAN is a way to split one physical switch into separate logical networks, so VLAN 20 is the network that staff laptops, and the file servers they use, can talk across.

Now a visitor, a contractor or a cleaner with a laptop plugs into that jack. The switch does not ask who they are. The laptop sends a request for an address, the DHCP server in VLAN 20 hands it one such as `10.10.20.87`, and within seconds the stranger sits on the staff network. They can scan for file servers, try default passwords and attack machines that were never meant to be reachable from outside. Nothing in the building's locked doors or the firewall at the internet edge helps, because the visitor is already inside.

The same weakness exists on wireless. If the clinic's Wi-Fi uses one shared password that every employee knows, then anyone who has ever been told it, including people who left the company a year ago, can join. The password identifies nobody. You cannot tell which person or device is connected, and you cannot remove one person without changing the password for everyone.

### Putting the check at the point of connection

Network access control moves the check to the moment a device connects. The port stays closed to normal traffic until the device has proved who or what it is. Only then does the network open the door, and it opens it to a place the identity is allowed to go. The two steps have separate names, and keeping them apart helps when you troubleshoot.

**Authentication** answers "who are you?" It proves that a user, a computer or another device is what it says it is, with a certificate, a username and password, or a recorded hardware address. **Authorization** answers "what are you allowed to do?" Once Brightwater's switch knows a laptop is Priya's company laptop, authorization decides it belongs in VLAN 20, and a visitor's laptop that cannot be authenticated might be sent to VLAN 50, which reaches only the internet. A single identity can be authorized differently on different days. The nurse's laptop might get the clinical VLAN in the morning and be moved to a repair network in the afternoon if it falls behind on updates.

### The three roles

Almost every NAC design has three parts, and learning their names makes every vendor's documentation easier to read.

The **supplicant** is the device that asks for access: a laptop, a phone or a printer, or the software on it that handles the request. The **authenticator** is the network device the supplicant is plugged into, which is the switch port or the wireless access point. It is the gatekeeper, and it enforces the decision. The **authentication server** holds the rules and the list of identities. In practice it is a RADIUS server, which a later lesson explains in detail.

The authenticator is deliberately not clever. It does not know that Priya works in the billing office or that her laptop's certificate is valid. It passes the supplicant's credentials to the authentication server, waits for the answer and then opens or keeps closed the port accordingly. That separation is what lets a company manage the access rules in one central place, instead of typing them into every switch.

### What the network can do with the answer

NAC is not only "allow" or "block". The answer can be graded. The authenticator might allow full access, place the device in a restricted VLAN, apply a short access list that only permits a few destinations, or refuse the connection altogether. For Brightwater this means one wall jack can serve a clinician, a printer and a visitor, and each gets a different network without anyone touching the switch configuration. Later lessons show how the server tells the switch which VLAN and list to use.

### Where NAC fits, and where it does not

NAC controls who connects. It does not watch what they do afterwards. A trusted laptop that picks up malware at a coffee shop will authenticate perfectly well on Monday morning, and NAC alone will let it in. That is why NAC works together with other controls: firewalls and segmentation limit what a connected device can reach, monitoring notices strange behaviour, and endpoint protection stops the malware. Think of NAC as a good lock on the front door, not a replacement for the alarm and the internal doors.

There is also a free first step. Ports that nobody uses can simply be turned off with the `shutdown` command in the interface configuration. A disabled port cannot be abused, and it takes a minute to do. NAC is for the ports people really use.

### In practice

The meeting-room jack, before and after NAC:

- **Before.** A visitor plugs in, receives `10.10.20.87` in VLAN 20 and can browse the file server at `10.10.40.5`.
- **After.** The port stays closed. A company laptop authenticates with its certificate and is placed in VLAN 20. A visitor's laptop cannot authenticate, so the switch either leaves the port blocked or puts it in VLAN 50 with internet-only access.

To shut an unused port on a Cisco switch, enter configuration mode for it and disable it:

```text
interface GigabitEthernet1/0/24
 description Unused - disabled
 shutdown
```

The description line records why the port is off, so the next engineer does not turn it on without asking.

### Common mistakes

- Assuming the office is physically secure so wall jacks do not need protection. Cleaners, visitors, contractors and printers all connect to ports.
- Forgetting wireless and remote sites. A branch office with open ports is as exposed as a headquarters.
- Treating NAC as a replacement for firewalls and segmentation. It controls who connects, not what they do afterwards.
- Leaving spare ports enabled in the staff VLAN "just in case".

### Key ideas

- A live port in a normal VLAN gives any device that plugs in a place on the network.
- NAC checks identity at the point of connection, and authentication (who) is separate from authorization (what they may reach).
- The supplicant asks, the authenticator enforces, and the authentication server decides.
- The answer can be graded: full access, a restricted VLAN, a limited access list or no access.
- NAC is one layer. Combine it with segmentation, monitoring and endpoint protection, and shut down ports nobody uses.

### Key terms

- **Network access control (NAC)**: controlling which devices and users may connect to the network and what they can reach.
- **Supplicant**: the device or software that asks to connect.
- **Authenticator**: the switch or access point that enforces the decision.
- **Authentication server**: the system, usually RADIUS, that checks identity and returns the policy.
- **Authorization**: deciding what an authenticated identity may access.

## Lesson 2: 802.1X and RADIUS

The previous lesson described a gate at every port. The standard that builds that gate is IEEE 802.1X, and the protocol that carries the questions to a central server is RADIUS. This lesson walks through what really happens when a laptop is plugged in: the closed port, the identity exchange, the relay to the server and the port opening. By the end you should be able to read a basic 802.1X configuration, follow an authentication step by step, and know which problems cause failures.

### A port that starts closed

IEEE 802.1X is the standard for port-based network access control. On an 802.1X port, the authenticator treats the port as unauthorized from the moment the link comes up. In that state it drops almost everything the device sends. On a Cisco switch the only traffic it accepts is the authentication conversation itself, which is carried in **EAPOL** frames (EAP over LAN), plus the CDP and spanning tree frames that the switch needs. EAP stands for Extensible Authentication Protocol, and the "over LAN" part means the messages travel inside ordinary Ethernet frames between the laptop and the switch, before the laptop has an IP address.

That detail explains a lot. Because the laptop is not allowed to send IP traffic yet, it cannot ask for an address, and it cannot reach a server on its own. Everything has to go through the switch, which is why the switch must act as a relay.

### Why EAP, and what it carries

EAP is a framework rather than a single method. It defines how the messages are shaped and exchanged, and it leaves the actual proof of identity to **EAP methods** that plug into it. The switch does not need to understand them. It does not read the password or check the certificate. It relays EAP messages unchanged between the laptop and the authentication server, which does the understanding. The big advantage is that a company can change from one method to another by updating the laptops and the server, without upgrading its switches.

The common methods differ in what they prove. **EAP-TLS** uses a digital certificate on the laptop and another on the server, and each side checks the other. It is the strongest and most common choice for company-owned devices, because there is no password to steal or guess, although it needs a certificate on every device. **PEAP** first builds an encrypted TLS tunnel using the server's certificate, then sends a username and password through the tunnel, so it needs a certificate only on the server. **EAP-TTLS** works in a similar way to PEAP. Whichever method the company picks, the laptop must be set up to use it and to trust the certificate of the authentication server.

### How RADIUS connects the switch and the server

The switch talks to the authentication server with **RADIUS**, the Remote Authentication Dial-In User Service. The name is a leftover from dial-up modems, but the protocol is still the standard way for network devices to ask a central server about identity. It is defined in RFC 2865, and it runs over UDP. Authentication and authorization use port 1812, and accounting uses port 1813. Older systems used ports 1645 and 1646, which clashed with another service, so you may meet them on legacy equipment.

The switch and the server share a **secret**, a long string configured on both. The secret protects the link between them, because RADIUS uses it to hide sensitive fields and to prove messages came from a known device. If the two secrets do not match, requests fail, and the server will not answer a device whose address is not registered as a client. A long random secret, different for each device or group of devices, is good practice.

The server replies to each request in one of three ways. **Access-Accept** means the user or device is allowed. **Access-Reject** means no. **Access-Challenge** means the server needs more from the client, which is how the many messages of an EAP exchange are carried. An Access-Accept can include attributes, which are extra values such as the VLAN the port should join.

### Following one login

{{visual:dot1x-eap-exchange}}

Follow the diagram from left to right while reading this walk-through for Priya's laptop. Watch the first arrow, where her data is dropped because the port is closed, then the two exchanges that follow: EAP between the laptop and the switch, and RADIUS between the switch and the server. The last arrow, which reaches the file server, appears only after the port opens.

1. The link comes up. The switch sends an EAP request asking for the identity, or the laptop announces itself first with an EAPOL-Start message.
2. The laptop answers with its identity, for example `priya.laptop.brightwater.example` (an invented name).
3. The switch wraps that answer in a RADIUS Access-Request and sends it to `192.0.2.10`.
4. The server replies with an Access-Challenge that starts the chosen method, for example EAP-TLS. The switch passes it to the laptop.
5. The laptop and the server exchange several more messages through the switch, proving their certificates to each other.
6. The server sends Access-Accept, with an attribute naming VLAN 20. The switch marks the port authorized, places it in VLAN 20 and tells the laptop the login succeeded.
7. Only now can the laptop ask for an address and reach the file server.

The server's reply is where authorization happens. Because the answer carries a VLAN or access list, the same wall jack can put one person in the staff VLAN and a contractor somewhere else.

### Accounting and wireless

RADIUS also does **accounting**. If the switch is configured for it, it sends start and stop records that say which device connected, to which port and for how long. These records answer audit questions such as "what was plugged into the second-floor meeting room last Tuesday?".

Wireless networks use the same ideas. In WPA2-Enterprise and WPA3-Enterprise, the access point plays the authenticator, and each user or device logs in through 802.1X and RADIUS instead of sharing one Wi-Fi password. When a person leaves the company, you disable their account and their access ends, with no change for anyone else.

### In practice

A basic 802.1X configuration on a Cisco IOS access switch. The first block defines the RADIUS server and the authentication methods. The second enables 802.1X on a port. Command names vary between IOS releases and platforms, so check your release.

```text
aaa new-model
radius server RAD1
 address ipv4 192.0.2.10 auth-port 1812 acct-port 1813
 key Replace-With-A-Long-Random-Secret
!
aaa authentication dot1x default group radius
aaa authorization network default group radius
aaa accounting dot1x default start-stop group radius
dot1x system-auth-control
!
interface GigabitEthernet1/0/10
 switchport mode access
 switchport access vlan 20
 authentication port-control auto
 dot1x pae authenticator
 spanning-tree portfast
```

The first block says: use RADIUS for 802.1X logins and for the authorization that follows, and send accounting records. `dot1x system-auth-control` turns 802.1X on for the whole switch. On the port, `authentication port-control auto` makes the port start closed and open only after a successful login, and `dot1x pae authenticator` makes the switch act as the authenticator. `spanning-tree portfast` lets the port start forwarding quickly once authorized.

Useful checks afterwards:

```text
show authentication sessions
show authentication sessions interface GigabitEthernet1/0/10
show dot1x all
```

The session output shows the method used, the status (authorized or unauthorized), the MAC address and the VLAN or policy that was applied. When someone says "my port does not work", this is the first command to run.

### Common mistakes

- Switch and server disagree on the shared secret, so every request fails.
- The switch's address is not registered as a client on the RADIUS server, which ignores the requests.
- Clients do not trust the server's certificate, or the certificate has expired, so PEAP and EAP-TLS fail.
- A firewall between the switch and the server blocks UDP 1812 and 1813.
- Not configuring a fallback if the RADIUS server is down, so every port stops working.
- Clocks that are out of step, which breaks certificate validation.

### Key ideas

- An 802.1X port starts unauthorized and passes only EAPOL until the login succeeds.
- EAP carries the login. The switch relays it and does not understand the method.
- EAP-TLS proves identity with certificates on both sides. PEAP uses a server certificate and a password.
- RADIUS carries the exchange between switch and server, with UDP 1812 and 1813 and a shared secret.
- The server answers Accept, Reject or Challenge, and an Accept can carry the VLAN or access list.
- Accounting records who connected where, and wireless Enterprise modes use the same design.

### Key terms

- **802.1X**: the IEEE standard for port-based network access control.
- **EAP**: a framework for authentication methods carried over the network.
- **EAPOL**: EAP encapsulated in Ethernet frames between supplicant and authenticator.
- **RADIUS**: the protocol the authenticator uses to ask a server to authenticate and authorize.
- **EAP-TLS**: an EAP method that uses certificates on both sides.
- **VLAN assignment**: the server telling the switch which VLAN to use for the session.

## Lesson 3: MAC authentication bypass

802.1X assumes the device can take part in the conversation, and a lot of equipment cannot. A receptionist's printer has no login screen. Neither does a badge reader, a door controller or a security camera. If the clinic closed every port until 802.1X succeeded, these devices would be disconnected and someone would have to leave the building and turn the policy off. This lesson shows the standard workaround, MAC authentication bypass, why it is weaker, and how to limit the risk.

### Using the hardware address as the identity

Every network card has a **MAC address**, a hardware address such as `00:00:5E:00:53:10` that appears in each Ethernet frame the device sends. **MAC authentication bypass**, or MAB, lets the switch use that address as the device's identity when the device cannot run an 802.1X supplicant.

A MAB port still starts closed. The switch first waits to see whether the device starts an 802.1X conversation. If no EAPOL message arrives within the timeout, the switch gives up on 802.1X and learns the MAC address from the first frame the device sends. It then sends a RADIUS Access-Request to the server, using the MAC address as the username and, normally, as the password too. Cisco switches mark these requests with the Service-Type "Call Check" so that the server can tell them apart from real logins. The server looks up the address in its list of known devices or device groups. If it finds the address, it replies with Access-Accept and a policy. If not, it rejects, and the port stays closed or the device falls into a guest network.

So MAB reuses everything from the previous lesson: the same authenticator, the same server and the same kind of answer. Only the proof of identity is weaker.

### Why MAB is weaker

A MAC address is not a secret. It is sent in clear text on the local link in every frame, and anyone with a laptop on the same cable or a wireless sniffer can read it. Most operating systems also let the user change the address their network card reports. An attacker who learns the address of an approved printer can unplug it and set their own laptop to use the same address. This is **MAC spoofing**, and the switch cannot tell the difference. For this reason, MAB should be thought of as proof that a device used a known address and nothing more.

The defence is to limit what a MAB device is allowed to do. Brightwater places printers in VLAN 30 and applies an access list that allows them to talk to the print server at `10.10.40.5` and nothing else. If someone replaces the printer with a laptop using the printer's address, the laptop gets exactly the printer's access: it can reach the print server and nothing more. The attacker gains little, and the design limits the damage by itself. Devices that use MAB should never receive the same access as a managed laptop that proved itself with a certificate.

### Knowing what the device is

Writing every address into a server by hand is fine for ten printers and painful for five hundred devices. Many NAC products add **profiling**, which means guessing the type of a device from what it reveals. The first three bytes of a MAC address identify the manufacturer, DHCP requests contain options that differ between a camera and a phone, and the traffic itself has patterns. If a device behaves like an IP phone, the server can apply the phone policy automatically.

Profiling is a helpful hint and not a proof. A knowledgeable attacker can imitate a printer's address, DHCP options and traffic, so the answer should lead to a limited policy and not to broad trust. It is still valuable for deciding what is plugged in and spotting a laptop where a printer should be.

### Keeping the list true

MAB is only as good as the list behind it. When equipment is retired, lost or stolen, its entry must be removed, or the address keeps working for anyone who copies it. Printers are replaced under warranty and cameras move between buildings, so an old list quietly fills with addresses nobody can explain. A practical approach is to tie additions to the help desk or purchasing process, record who owns each device and review the list at fixed times. The server should accept only addresses that are in the list. A policy that accepts any address defeats the purpose.

### What to do with devices that fail everything

Some devices fail 802.1X and are also not in the MAB list: a visitor's laptop, a personal phone, a new printer nobody registered. The design must decide in advance what happens. The two common choices are a **guest VLAN**, which gives internet access only, and blocking the port. The choice depends on the site. A reception area may use a guest VLAN, while a server room blocks everything unknown. Whichever you choose, write it down and test it with a spare laptop, because the first time the rule is exercised should not be when a real visitor arrives with a deadline.

### In practice

Add MAB to a port like the one in the previous lesson. The port tries 802.1X first and then falls back to MAB:

```text
interface GigabitEthernet1/0/11
 switchport mode access
 switchport access vlan 20
 authentication order dot1x mab
 authentication priority dot1x mab
 authentication port-control auto
 mab
 dot1x pae authenticator
 spanning-tree portfast
```

`authentication order dot1x mab` sets the sequence the switch tries. `authentication priority` decides which method wins if both succeed, so a real 802.1X login beats a MAC match. `mab` turns MAC authentication on for the port.

On the RADIUS server, the printer with address `00:00:5E:00:53:10` belongs to the group "Printers". The policy for that group returns VLAN 30 and an access list that allows only the print server `10.10.40.5`. To confirm it worked, read the session on the switch:

```text
show authentication sessions interface GigabitEthernet1/0/11
```

The method will be listed as `mab`, and the VLAN as 30. If the printer takes a long time to come online after a reboot, the cause is often the 802.1X timeout: the switch spends time waiting for a supplicant that does not exist before it tries MAB. With the default timers (30 seconds between requests and two repeats) this can take about 90 seconds, so tune the timers or put MAB first on ports that serve mainly printers.

### Common mistakes

- Putting MAB devices in the staff VLAN because "it is easier".
- Letting MAB succeed for any MAC address, which defeats the point.
- Not keeping the device list current, so retired or stolen equipment stays approved.
- Waiting too long for the 802.1X timeout, so printers and phones are slow to come up after a reboot.
- Believing MAB proves identity. It proves only that a device used a known address.

### Key ideas

- MAB is a fallback for devices that cannot run an 802.1X supplicant.
- The switch learns the MAC address from the first frame and asks the RADIUS server whether it is allowed.
- A MAC address can be read and copied, so MAB is weaker than certificates or passwords.
- Limit MAB devices to the VLAN and access list their job needs, so a spoofed address gains little.
- Profiling helps identify device types, but it is a hint. Keep the approved list current.
- Decide in advance what happens to devices that fail both methods.

### Key terms

- **MAC authentication bypass (MAB)**: using a device's MAC address as its identity when it cannot run 802.1X.
- **MAC spoofing**: setting a device to use another device's MAC address.
- **Profiling**: guessing a device's type from its observable behaviour.
- **Guest VLAN**: a restricted VLAN for devices that fail authentication.
- **Authentication order**: the sequence of methods a port tries.

## Lesson 4: Device posture checks

A valid login proves who a device is. It does not prove the device is safe. Priya's laptop may have the right certificate and still be running an operating system that has not been patched for three months, or have its antivirus switched off. If it joins the staff network, it may become the way malware reaches the file servers. A posture check adds a second question after "who are you?": "are you in good enough shape to be here?". This lesson explains what a posture check looks at, how the result changes the access a device gets, and how to keep the rules from becoming a source of outages.

### What posture means

**Posture** is the current security state of a device. Typical things to check are that the operating system is a supported version with recent updates, that endpoint protection is running with current definitions, that the disk is encrypted and that the host firewall is on. A company chooses the list to match its risks. A clinic that stores patient records will insist on disk encryption, because a lost laptop is a likely cause of a data breach.

The network cannot see these things on its own, so something on or about the device has to report them. Some NAC products use a small **agent**, a program installed on the device that collects the facts and sends them to the NAC server. Others read the state from a device management system the company already runs, or rely on a certificate that is issued only to managed, compliant devices. A device with no agent and no such certificate cannot report anything, and the policy must say what happens to it. Often it is treated as a guest.

### Posture decides the policy

After the check, the NAC server chooses a policy based on the result. A **compliant** device gets normal access. A **non-compliant** device is not simply refused, because that would leave a user with a broken laptop and no way to fix it. Instead the server places it in a **remediation VLAN**, here VLAN 99, from which it can reach only what is needed to repair itself: the update servers, the antivirus console and a web page that explains the problem in plain words. A device that cannot be assessed at all is handled by its own rule, for example guest access.

Consider Priya's laptop. It authenticates with its certificate, and the NAC server finds that updates are three months behind. The server returns a policy that puts the port in VLAN 99. Priya opens her browser and sees a page that says her laptop needs updates and starts the update tool. When the installation finishes, the agent reports again, the server finds the laptop compliant and the port moves to VLAN 20. She never needed to call the help desk.

### Changing a session that is already running

The last step in that story, moving the port after the laptop is repaired, needs something extra. The switch has already applied VLAN 99, and it does not ask the server again by itself. **Change of authorization**, or **CoA**, lets the server push a change to a session that is already active. It is defined in RFC 5176, and the switch listens on UDP port 3799 for messages from the server. The server can use CoA to tell the switch to re-authenticate the session, move it to a different policy or disconnect it, for instance when a device falls out of compliance halfway through the day.

A VLAN change has a side effect. The laptop received an address in VLAN 99 and, unless something prompts it, it will keep that address after the port moves to VLAN 20, where it does not work. Two common fixes are to have the server tell the switch to bounce the port, which briefly drops the link so the laptop asks for a new address, or to do remediation with an access list instead of a separate VLAN, so the address never changes. The access-list approach avoids the problem completely, and many designs choose it for that reason.

### Posture is a snapshot

A passed check describes the device at one moment. A laptop that is compliant at 9:00 can be infected at 9:05 or have its antivirus turned off at 9:10. Reassessing at intervals, or when the agent reports a change, narrows the gap, but nothing closes it completely. For the same reason, posture data is only as trustworthy as the device reporting it. Software running on a compromised machine can sometimes lie about its own state. Posture checks reduce risk and catch ordinary neglect, and they work best alongside the controls that watch behaviour on the network.

### Making rules people can live with

Strict posture rules can create outages. If the policy demands the newest patch on the day it is released, a large part of the staff is blocked each month for little gain. Give non-critical items a grace period, require urgent fixes quickly, and always keep a way for blocked users to repair their own devices. Name an owner for the policy, because rules that nobody maintains become wrong over time and start blocking legitimate work. Test changes on a small group, such as the IT department, before applying them to everyone.

### In practice

The commands depend on the platform and the IOS release. Two that show what a port has been given:

```text
show authentication sessions interface GigabitEthernet1/0/10 details
show access-session interface GigabitEthernet1/0/10
```

In the first, look at the status, the VLAN and any access list name or downloaded list. For a laptop in remediation you would expect VLAN 99 and a restrictive list. On the server side, check the log entry for that laptop, which names the posture rule that failed. For example "OS updates older than 30 days" tells the help desk what to fix.

For a switch to accept CoA messages from the server it needs to be told which server may send them. On Cisco IOS this is done with a dynamic-authorization block:

```text
aaa server radius dynamic-author
 client 192.0.2.10 server-key Replace-With-A-Long-Random-Secret
```

Without this, the server's attempt to move the port is ignored, and the laptop stays in VLAN 99 after it has been repaired.

### Common mistakes

- Quarantining users with no way to fix the problem. A remediation VLAN must reach the update servers.
- Enforcing posture on day one for everyone, which causes widespread outages.
- Trusting the posture data without protecting its source. An attacker who controls the device can sometimes fake the report, so combine posture with other controls.
- Forgetting devices that cannot run an agent, such as printers and medical equipment, and not giving them their own policy.
- Allowing the remediation VLAN to reach too much, which makes it a back door.

### Key ideas

- Posture is the security condition of a device, such as patch level, protection software and disk encryption.
- An agent, a management system or a managed-device certificate reports it. Devices that cannot report need their own policy.
- A non-compliant device goes to a remediation network where it can fix itself. It is not simply blocked.
- CoA, defined in RFC 5176, lets the server change a running session, but a VLAN change needs a new address, so a port bounce or an access-list approach may be needed.
- A posture result is a snapshot that can be faked. Keep rules proportionate, with an owner and a test group.

### Key terms

- **Posture**: the security state of a device, such as patch level and protection software.
- **Remediation VLAN**: a restricted network where a non-compliant device can fix its problems.
- **Change of authorization (CoA)**: a RADIUS message that changes an existing session.
- **Compliance**: meeting the checks the policy requires.
- **Agent**: software on the device that reports its state.

## Lesson 5: Roll out NAC without outages

NAC that works well in a lab can still lock the whole office out on the day it is switched on. The technology is rarely the cause. The usual causes are devices nobody knew about, a single server that goes down and users nobody warned. This lesson describes how engineers introduce NAC in stages, so that the network learns what is connected before it starts saying no.

### Learn before you enforce

The first job is to find out what is really on the network. Brightwater's engineers collect the MAC address tables from the switches and the leases from the DHCP server, and sort the devices into groups: laptops that can run 802.1X, printers, phones, cameras and badge readers that need MAB, and things nobody can identify. The last group is the important one, because each unidentified device is something that would break on the first day of enforcement. Someone has to find out what it is, who owns it and whether it should be connected at all.

### Three stages of enforcement

The rollout uses a sequence of modes, each stricter than the last. In **open mode**, which Cisco documents as monitor mode, the port runs the full authentication process and logs the result, but traffic is allowed whether or not it succeeds. Nobody is blocked, and you can read the log to see who would have been. A failure in open mode is a note on a to-do list. In closed mode it would be a person who cannot work.

**Low-impact mode** is the middle step. Before authentication the port applies a small access list that permits only what a device needs to start up, such as DHCP, DNS and the RADIUS-related traffic. After a successful login, the server sends a wider policy. It gives some protection without the risk of a fully closed port. **Closed mode** is the final step: nothing passes until the device is authorized. This is the secure state, and only worth entering after the earlier stages showed few failures.

### Roll out by area

Do not switch on the whole building at once. Start with the IT department's own floor, where the people understand what is happening and can report problems precisely. Fix what the logs show: certificates that fail validation, MAC addresses missing from the list, devices in the wrong VLAN. When the log has been clean for a decent period, such as two weeks, move that area to closed mode and begin open mode on the next. By the time the last floor is switched, the team has seen most of the failures that exist.

### Plan for the server being unreachable

Every login depends on the RADIUS server, so its failure is the biggest risk. Use at least two servers, ideally in different locations, and test the failover. Then decide what a port does when no server answers. Switches can be configured with a **critical** or fail-open policy that places devices in a defined VLAN when all servers are unreachable, so people can keep working in a limited way and phones and access points stay up. These choices are trade-offs. A fail-open policy keeps the office working, and it also means that during an outage the door is less well guarded. Decide the balance deliberately, write it down and test it.

Some devices should never depend on a login at all. Access points, voice phones and core infrastructure must come up on their own after a power cut, when no person is around to fix anything. Give them their own policy or an exception before you enforce.

### Host modes and phones behind computers

Many desks have one cable to the wall, an IP phone on the cable and a computer plugged into the phone. That means two devices share one switch port, and the switch must be told how to treat them. **Single-host** mode lets one device authenticate on the port. **Multi-domain** mode allows one device in the data VLAN and one in the voice VLAN, which fits the phone-and-PC desk. **Multi-auth** mode authenticates each device separately, however many there are. **Multi-host** authenticates the first device and then lets others through without checking, which is convenient and weak. Choosing the wrong mode is a classic cause of "the phone works but the computer does not".

### People, help desk and rollback

The best technical plan fails if the help desk cannot read the logs. Teach the team how to find a failed session on the switch and on the server, and what each failure reason means. Give staff notice of the date and the way to get help. Schedule the change for a quiet period and keep extra staff available. Finally, write down and test exactly how to return a port, a switch or a whole area to open mode. An untested rollback is a hope, and nobody wants to find that out during an outage.

### In practice

For the 200-person office with two floors, the plan could run like this:

1. Inventory the devices from the MAC tables and DHCP logs. Group them into laptops for 802.1X, and printers, phones and cameras for MAB.
2. Enable 802.1X and MAB in open mode on the IT floor. Read `show authentication sessions` and the RADIUS logs each day and fix failures such as bad certificates, missing MAC entries and wrong VLANs.
3. After two weeks of clean logs, change the IT floor to closed mode and move on to the second floor in open mode.
4. Keep two RADIUS servers in different locations and test by turning one off for an hour at a quiet time.

A port left in open mode on purpose looks like this:

```text
interface GigabitEthernet1/0/12
 switchport mode access
 switchport access vlan 20
 authentication open
 authentication order dot1x mab
 authentication port-control auto
 authentication host-mode multi-domain
 mab
 dot1x pae authenticator
```

`authentication open` is the line that allows traffic before and despite authentication. `authentication host-mode multi-domain` allows a phone and a computer on the same port. Removing `authentication open` later moves the port toward closed mode, so make that change one area at a time.

### Common mistakes

- Turning on closed mode everywhere on the first day.
- Having one RADIUS server and no plan for when it fails.
- Forgetting access points, phones, cameras and other infrastructure that must come up without a person logging in.
- Never leaving open mode, so the network is monitored but not protected.
- No documented rollback, or a rollback nobody has tested.
- Skipping the help desk briefing, so the first reports of "I cannot connect" have no one who can read the logs.

### Key ideas

- Learn what is on the network first, and find an owner for every unknown device.
- Move through open, low-impact and closed modes, one area at a time.
- Use two or more RADIUS servers, test failover and decide what ports do when no server answers.
- Exempt infrastructure that must start without a person, and choose the host mode to fit phone-and-PC desks.
- Prepare the help desk, announce the change and have a tested rollback.

### Key terms

- **Open mode**: a port that authenticates and logs but allows traffic regardless of the result.
- **Closed mode**: a port that allows no traffic until the device is authorized.
- **Low-impact mode**: limited access before authentication, wider access after.
- **Failover**: switching to a backup server when the first does not answer.
- **Rollback**: returning to the previous working configuration.

## Lesson 6: Dynamic VLAN and downloadable ACL assignment

Earlier lessons said that the server's answer can place a device in a particular VLAN or apply a particular access list. This lesson shows how that is done. Instead of fixing a VLAN on every access port by hand, the engineer configures the port once and the RADIUS server decides, at login, which network each device lands in. By the end you should be able to explain the three VLAN attributes in an Access-Accept, the difference between a downloadable and a named ACL, and why an address problem can follow a VLAN change.

### One port, several outcomes

Without NAC, `switchport access vlan 20` fixes a port in the staff VLAN, and the only way to connect a printer to that wall jack is to change the configuration. When engineers move desks, they change configurations constantly. With dynamic assignment, the port is configured only as an access port, and the VLAN in its configuration acts as a default. When a device logs in, the server's Access-Accept names the VLAN, and the switch places that session in it. The same wall jack puts Priya's laptop in VLAN 20, the lobby printer in VLAN 30 and an unknown device in VLAN 50.

The server picks the answer by running down its policy rules. Those rules can look at who the user is, which directory group they belong to, what kind of device it is, which posture result it received, or which switch and port it came through. The first rule that matches supplies the VLAN. This is why writing a few clear rules is better than one huge rule: when a laptop lands in the wrong VLAN, the engineer needs to find the rule that matched.

### How the VLAN travels in RADIUS

Three RADIUS attributes carry a VLAN. They were defined for tunnels, which is an old naming accident, and RFC 3580 explains how to reuse them for 802.1X. The server includes all three in the Access-Accept: `Tunnel-Type = VLAN (13)`, `Tunnel-Medium-Type = 802 (6)` and `Tunnel-Private-Group-ID`, which holds the VLAN ID or name. The first two say "this is a VLAN on an IEEE 802 network", and the third says which one. A staff laptop's answer might carry the value 20 in the last attribute.

The VLAN named in the answer must exist on the switch. If the server returns VLAN 20 and the access switch has never been told about VLAN 20, authorization fails, or the port falls back to a default, depending on the platform. A mismatch between a VLAN name used on the server and a different name on the switch causes the same trouble. Many outages caused by "dynamic VLANs not working" come from one of these two mismatches.

### Controlling traffic with access lists

A VLAN decides which network a device is on. An **access list**, or ACL, decides which traffic from that device the switch will permit. There are two ways for the server to apply one. A **downloadable ACL** (dACL) carries the actual list of permit and deny lines to the switch. The server sends the list's name in the Access-Accept, the switch asks the server for the contents, and then it applies the list to that session only. This keeps the list in a single place, so a change on the server reaches every switch. On Cisco switches this uses a vendor-specific attribute, and the switch has to be configured to send and accept those attributes, which differs between IOS versions.

The simpler alternative is a **named ACL**. The server returns only the name of a list, using the `Filter-Id` attribute or a vendor attribute, and the list must already be configured on the switch. This works on more platforms and needs no download, but each switch needs its own copy of the list, so keeping them identical is the engineer's job.

Using an access list for the repair network of the previous lesson avoids a second problem. If the policy says "this laptop may reach only the update servers", the device stays in VLAN 20 and keeps its address. When the CoA arrives it just swaps the restrictive list for a broad one.

### Why addresses matter after a change

A device gets its address from DHCP in whichever VLAN it was placed in when it connected. With 802.1X that normally works smoothly, because the laptop cannot ask for an address until authorization is complete, so it asks in the right VLAN. The trouble appears when the VLAN changes during a running session. The device still holds an address from the old VLAN, which is useless in the new one, and many operating systems will not notice. The server can tell the switch to bounce the port, or the design can avoid VLAN changes mid-session. Include this in your testing: a posture change test that moves a device between VLANs should always check that the device gets a new address.

### Planning the fallbacks

Authentication can fail in different ways, and the switch can place the device in a chosen VLAN for each. A **guest VLAN** is for devices that have no supplicant and send nothing. An authentication-failure VLAN is for devices that tried and failed. A **critical** VLAN is for the case where the RADIUS server cannot be reached. Without configuration these cases leave the port closed, which is secure but may stop people working. With configuration, the engineer decides in advance what each failure means and how much a device may reach. Test each case, particularly the unreachable-server one, by turning off the server in a quiet hour.

### In practice

A switch must be told to accept authorization from the RADIUS server. A common Cisco IOS sketch (syntax varies between platforms and versions, so check your documentation):

```text
aaa new-model
aaa authentication dot1x default group radius
aaa authorization network default group radius
!
vlan 20
 name STAFF
vlan 30
 name PRINTERS
vlan 50
 name GUEST
```

`aaa authorization network default group radius` is the line that lets the switch act on the VLAN and ACL values in the answer. The `vlan` blocks create the VLANs the server can name.

The server's Access-Accept for a staff laptop might carry:

```text
Tunnel-Type             = VLAN
Tunnel-Medium-Type      = 802
Tunnel-Private-Group-ID = 20
```

To see what a port was given, use:

```text
show authentication sessions interface GigabitEthernet1/0/5 details
```

The output shows the authentication method, the user or MAC address, and the VLAN and ACL applied. When a user lands in the wrong VLAN, compare this output with the policy that matched on the RADIUS server.

### Common mistakes

- Returning a VLAN ID that does not exist on the access switch.
- Using a VLAN name on the server and a different name on the switch.
- Forgetting that a client must renew its address after a VLAN change.
- Writing a dACL that blocks DNS or DHCP, so the device cannot even start to remediate.
- Making one huge policy instead of a few clear ones, so no one can tell why a device landed where it did.
- Not testing the fallback behaviour when the RADIUS server is unreachable.

### Key ideas

- The server's Access-Accept can place each session in a VLAN, so one port serves staff, printers and guests.
- Three attributes carry the VLAN: `Tunnel-Type` 13, `Tunnel-Medium-Type` 6 and `Tunnel-Private-Group-ID` with the VLAN.
- The VLAN must exist on the switch, and names must match on both sides.
- A downloadable ACL comes from the server. A named ACL is a list already on the switch, selected by name.
- A VLAN change mid-session needs a new address, which is why access-list remediation is often simpler.
- Plan the guest, failure and critical fallbacks and test each one.

### Key terms

- **Dynamic VLAN assignment**: the authentication server telling the switch which VLAN to use for a session.
- **Tunnel-Private-Group-ID**: the RADIUS attribute that carries the VLAN ID or name.
- **dACL**: an access list sent by the authentication server and applied to a session on the switch.
- **Filter-Id**: a RADIUS attribute naming an ACL already configured on the switch.
- **Fallback VLAN**: the VLAN used when authentication fails or the server is unreachable.

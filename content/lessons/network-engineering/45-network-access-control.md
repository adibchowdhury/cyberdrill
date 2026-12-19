# Module 45: Network Access Control

Network access control (NAC) decides whether a device or user may connect to the network at all, and what it can reach once connected. Without it, anyone who plugs into a wall jack or joins a wireless network can start talking to your servers. This module covers why access control at the edge matters, how 802.1X and RADIUS authenticate devices, MAC authentication bypass for devices that cannot log in, posture checks, and how to roll NAC out without locking people out. Examples use Cisco IOS syntax and invented values. Addresses come from private ranges and the documentation range `192.0.2.0/24`, and the shared secret is only a placeholder. Other vendors use different syntax for the same ideas, so check your product's documentation before you type a command on a real device.

## Lesson 1: Why network access control

NAC puts a gate at the point where a device connects, a switch port or a wireless access point, and asks "who or what are you?" before it allows traffic.

### Key ideas
- **A live network port is an open door.** If a switch port is enabled and sits in a normal VLAN, any device plugged into it gets an address and can start scanning. The same goes for a wireless network with a shared password that everyone knows.
- **NAC authenticates before it authorizes.** Authentication proves identity (a user, a computer or a device). Authorization decides what that identity may do, such as which VLAN or access list applies.
- **The enforcement point is the switch or access point.** It is called the authenticator. It does not decide alone: it passes the request to an authentication server and applies the answer.
- **Three roles appear in most designs.** The supplicant is the device asking for access. The authenticator is the switch or access point. The authentication server, usually a RADIUS server, holds the policy.
- **NAC can respond in different ways.** It can allow full access, place a device in a restricted VLAN, apply a downloadable access list, or deny access completely.
- **NAC is one layer, not the whole defence.** It stops unknown devices from joining. It does not stop a trusted laptop from being infected, which is why it is combined with segmentation, monitoring and endpoint protection.
- **Disabling unused ports is the simple version.** Shutting down ports nobody uses (`shutdown`) costs nothing and removes the easiest way in. NAC is for ports that people really use.

### In practice
A meeting room has a wall jack that anyone can use. Without NAC, a visitor plugs in a laptop, receives an address in the staff VLAN (for example `10.10.20.0/24`) and can reach file servers. With NAC, the switch port stays closed to normal traffic until the laptop authenticates. A company laptop with the right credentials or certificate is placed in the staff VLAN. A visitor's laptop that cannot authenticate is either blocked or placed in a guest VLAN that only reaches the internet.

### Common mistakes
- Assuming the office is physically secure so wall jacks do not need protection. Cleaners, visitors, contractors and printers all connect to ports.
- Forgetting wireless and remote sites. A branch office with open ports is as exposed as a headquarters.
- Treating NAC as a replacement for firewalls and segmentation. It controls who connects, not what they do afterwards.
- Leaving spare ports enabled in the staff VLAN "just in case".

### Key terms
- **Network access control (NAC)**: controlling which devices and users may connect to the network and what they can reach.
- **Supplicant**: the device or software that asks to connect.
- **Authenticator**: the switch or access point that enforces the decision.
- **Authentication server**: the system, usually RADIUS, that checks identity and returns the policy.
- **Authorization**: deciding what an authenticated identity may access.

## Lesson 2: 802.1X and RADIUS

IEEE 802.1X is the standard for port-based network access control. It lets a switch port or wireless association stay closed until the device proves who it is. RADIUS is the protocol that carries the proof to the server.

{{visual:dot1x-eap-exchange}}

### Key ideas
- **A port starts unauthorized.** Until authentication succeeds, an 802.1X port passes only EAPOL (Extensible Authentication Protocol over LAN) frames, plus a few other frames if configured. All other traffic is dropped.
- **EAP carries the login.** The Extensible Authentication Protocol is a framework that supports different methods. The switch does not understand the method. It relays EAP messages between the supplicant and the server.
- **Common EAP methods differ in what they prove.** EAP-TLS uses a certificate on both the client and the server, and is the strongest and most common choice for company devices. PEAP wraps a username and password inside a TLS tunnel built with the server's certificate. EAP-TTLS is similar to PEAP.
- **RADIUS connects the switch to the server.** The switch sends an Access-Request, and the server answers with Access-Accept, Access-Reject or Access-Challenge. RADIUS is defined in RFC 2865 and uses UDP, with authentication and authorization on port 1812 and accounting on port 1813. Older systems used ports 1645 and 1646.
- **The server returns attributes.** An Access-Accept can carry the VLAN to place the port in, an access list name, or other policy. This is how the same wall jack can put one user in the staff VLAN and another in a different one.
- **The shared secret protects the switch-to-server link.** The switch and server share a secret that must match and should be long and random.
- **Accounting records sessions.** RADIUS accounting logs when a device connected, to which port and for how long, which helps with audits and investigations.
- **Wireless uses the same ideas.** WPA2-Enterprise and WPA3-Enterprise use 802.1X and RADIUS in place of a shared password, so each user or device has its own credentials.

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

Useful checks afterwards:

```text
show authentication sessions
show authentication sessions interface GigabitEthernet1/0/10
show dot1x all
```

The session output shows the method used, the status (authorized or unauthorized), the MAC address and the VLAN or policy that was applied.

### Common mistakes
- Switch and server disagree on the shared secret, so every request fails.
- The switch's address is not registered as a client on the RADIUS server, which ignores the requests.
- Clients do not trust the server's certificate, or the certificate has expired, so PEAP and EAP-TLS fail.
- A firewall between the switch and the server blocks UDP 1812 and 1813.
- Not configuring a fallback if the RADIUS server is down, so every port stops working.
- Clocks that are out of step, which breaks certificate validation.

### Key terms
- **802.1X**: the IEEE standard for port-based network access control.
- **EAP**: a framework for authentication methods carried over the network.
- **EAPOL**: EAP encapsulated in Ethernet frames between supplicant and authenticator.
- **RADIUS**: the protocol the authenticator uses to ask a server to authenticate and authorize.
- **EAP-TLS**: an EAP method that uses certificates on both sides.
- **VLAN assignment**: the server telling the switch which VLAN to use for the session.

## Lesson 3: MAC authentication bypass

Many devices cannot run 802.1X: printers, cameras, badge readers, building controllers and some phones. MAC authentication bypass (MAB) lets the switch use the device's MAC address as its identity instead.

### Key ideas
- **MAB is a fallback for devices without a supplicant.** The switch first waits for an 802.1X exchange. If none arrives within a timeout, it takes the MAC address from the first frame the device sends and asks the RADIUS server whether it is allowed.
- **The MAC address is both username and password.** The server looks it up in a list of known devices or a group. If it is found, the server returns Access-Accept with a policy.
- **MAB is weaker than 802.1X.** A MAC address is sent in clear text on the local link and is easy to copy. An attacker who learns the address of an approved printer can set their own device to use it (MAC spoofing).
- **So limit what MAB devices can reach.** Place them in a dedicated VLAN or apply an access list that allows only what the device needs, such as the print server. Do not give a MAB device the same access as a managed laptop.
- **Profiling helps.** Some NAC products guess the type of a device from things such as its MAC vendor prefix, DHCP options and traffic patterns, and assign policy by type. Profiling is a hint and can also be fooled, so combine it with limited access.
- **Devices can be listed in advance.** Maintain an inventory of approved MAC addresses, and remove entries when equipment is retired.
- **Guest and unknown devices need a plan.** A common design places devices that fail both 802.1X and MAB in a guest VLAN with internet-only access, or blocks them.

### In practice
Add MAB to the port from the previous lesson. The port tries 802.1X first, then falls back to MAB:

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

On the RADIUS server, a printer with the MAC address `00:00:5E:00:53:10` is in the group "Printers", and the policy for that group returns VLAN 30 (a printer VLAN) with an access list that allows only the print server `10.10.40.5`. If someone unplugs the printer and plugs in a laptop using the same MAC address, the laptop gets the printer's access and nothing more, so the damage is limited by design.

### Common mistakes
- Putting MAB devices in the staff VLAN because "it is easier".
- Letting MAB succeed for any MAC address, which defeats the point.
- Not keeping the device list current, so retired or stolen equipment stays approved.
- Waiting too long for the 802.1X timeout, so printers and phones are slow to come up after a reboot.
- Believing MAB proves identity. It proves only that a device used a known address.

### Key terms
- **MAC authentication bypass (MAB)**: using a device's MAC address as its identity when it cannot run 802.1X.
- **MAC spoofing**: setting a device to use another device's MAC address.
- **Profiling**: guessing a device's type from its observable behaviour.
- **Guest VLAN**: a restricted VLAN for devices that fail authentication.
- **Authentication order**: the sequence of methods a port tries.

## Lesson 4: Device posture checks

Authentication says who a device is. A posture check asks whether the device is in a healthy state before it gets access: patched, protected and managed.

### Key ideas
- **Posture means current condition.** Typical checks are that the operating system is supported and patched, endpoint protection is running with up-to-date definitions, the disk is encrypted, and a firewall is on.
- **A client agent or management system reports it.** Some NAC products use a small agent on the device. Others read data from a device management system or from a certificate issued only to managed devices. A device with no agent and no certificate cannot report posture, and policy decides what happens to it.
- **The result drives the policy.** A compliant device gets normal access. A non-compliant device can be moved to a remediation VLAN where it can reach only update servers, so it can fix itself. A device that cannot be assessed can be treated as a guest.
- **Posture is a point-in-time check.** A device that passes at 9:00 can be infected at 9:05. Reassessing at intervals, or when something changes, narrows that gap.
- **Change of authorization (CoA).** RADIUS CoA, defined in RFC 5176, lets the server tell the switch to change an active session, for example to move a device to a restricted VLAN when it falls out of compliance, without waiting for the device to reconnect.
- **Policies need an owner.** Posture rules that nobody maintains soon block legitimate work. Decide who updates them, and test changes on a small group first.
- **Keep the rules proportionate.** Requiring a specific patch the same day it is released will block many users for little gain. Use a short grace period for non-critical items.

### In practice
A laptop connects and authenticates with a certificate. The NAC server checks its posture and finds that the operating system is three months behind on updates. The server returns a policy that places the laptop in a remediation VLAN, `VLAN 99`, with an access list allowing only the update servers and a web page explaining what to do. After the laptop installs the updates, it reports again as compliant, the server sends a CoA, and the switch moves the port to the staff VLAN. The user did not need to call the help desk. Useful checks on the switch:

```text
show authentication sessions interface GigabitEthernet1/0/10 details
show access-session interface GigabitEthernet1/0/10
```

Which commands exist depends on the platform and IOS release.

### Common mistakes
- Quarantining users with no way to fix the problem. A remediation VLAN must reach the update servers.
- Enforcing posture on day one for everyone, which causes widespread outages.
- Trusting the posture data without protecting its source. An attacker who controls the device can sometimes fake the report, so combine posture with other controls.
- Forgetting devices that cannot run an agent, such as printers and medical equipment, and not giving them their own policy.
- Allowing the remediation VLAN to reach too much, which makes it a back door.

### Key terms
- **Posture**: the security state of a device, such as patch level and protection software.
- **Remediation VLAN**: a restricted network where a non-compliant device can fix its problems.
- **Change of authorization (CoA)**: a RADIUS message that changes an existing session.
- **Compliance**: meeting the checks the policy requires.
- **Agent**: software on the device that reports its state.

## Lesson 5: Roll out NAC without outages

NAC that works in a lab can still lock out the whole office on the day it is turned on. A careful rollout builds knowledge first and enforces last.

### Key ideas
- **Start with visibility.** Before blocking anything, learn what is on the network: which devices, which ports, which MAC addresses, and which of them can run 802.1X.
- **Monitor mode comes first.** Cisco IOS calls this open mode. The port authenticates and logs the result, but traffic is allowed whether or not it succeeds. You see who would have been blocked without blocking anyone.
- **Move in stages.** Open mode, then low-impact mode (a limited access list before authentication, which expands after success), then closed mode, where nothing passes until the device is authorized.
- **Roll out by area, not all at once.** Start with the IT department's own floor or a single branch, fix what you find, then expand.
- **Prepare for the failure of the server.** Deploy at least two RADIUS servers and test failover. Decide what a port does if no server answers. Critical authentication or a fail-open policy can keep users working in a limited way, and critical devices such as phones and access points may need an exception.
- **Plan for exceptions and the help desk.** Some devices will not authenticate. Have a process for adding them, and train the help desk on the commands and logs that show why a port failed.
- **Have a rollback.** Know exactly how to return a port, a switch or an area to open mode, and test it before you need it.
- **Communicate.** Tell users when changes happen and how to get help. Time the switch to a quiet period and keep staff on hand.

### In practice
A 200-person office with two floors:

1. Inventory the devices from the switches' MAC address tables and DHCP logs. Group them into laptops that can use 802.1X, and printers, phones and cameras that need MAB.
2. Enable 802.1X and MAB in open mode on the IT floor. Read `show authentication sessions` and the RADIUS logs each day and fix failures: bad certificates, missing MAC entries, wrong VLANs.
3. After two weeks with a clean log, switch the IT floor to closed mode and move on to the second floor in open mode.
4. Keep two RADIUS servers in different locations and test by turning one off during a quiet hour.

A port left in open mode on purpose looks like this:

```text
interface GigabitEthernet1/0/12
 switchport mode access
 switchport access vlan 20
 authentication open
 authentication order dot1x mab
 authentication port-control auto
 mab
 dot1x pae authenticator
```

Removing `authentication open` later moves the port to closed mode, so make that change one area at a time.

### Common mistakes
- Turning on closed mode everywhere on the first day.
- Having one RADIUS server and no plan for when it fails.
- Forgetting access points, phones, cameras and other infrastructure that must come up without a person logging in.
- Never leaving open mode, so the network is monitored but not protected.
- No documented rollback, or a rollback nobody has tested.
- Skipping the help desk briefing, so the first reports of "I cannot connect" have no one who can read the logs.

### Key terms
- **Open mode**: a port that authenticates and logs but allows traffic regardless of the result.
- **Closed mode**: a port that allows no traffic until the device is authorized.
- **Low-impact mode**: limited access before authentication, wider access after.
- **Failover**: switching to a backup server when the first does not answer.
- **Rollback**: returning to the previous working configuration.

## Lesson 6: Dynamic VLAN and downloadable ACL assignment

Once a device is authenticated, NAC can decide where it lands. Instead of configuring a fixed VLAN on every access port, the RADIUS server tells the switch which VLAN or ACL to apply for that user or device. The same port can put a laptop in the staff VLAN, a printer in the printer VLAN and an unknown device in a guest VLAN.

### Key ideas
- **Dynamic VLAN assignment.** The RADIUS Access-Accept message carries attributes that name a VLAN. The three standard ones are `Tunnel-Type = VLAN (13)`, `Tunnel-Medium-Type = 802 (6)` and `Tunnel-Private-Group-ID = <VLAN ID or name>`.
- **Policy decides the VLAN.** The RADIUS or NAC server chooses the value from your rules, for example directory group, device type or posture result.
- **The VLAN must exist on the switch.** If the switch does not have the VLAN the server returned, authorization fails or the port falls back to a default, depending on the platform.
- **Downloadable ACLs (dACLs).** The server can also send an access list that the switch applies to that session, for example a short list that lets a non-compliant device reach only the remediation server. On Cisco switches this uses a vendor-specific attribute, and the switch must be configured to request and accept it.
- **Named ACLs.** A simpler alternative is for the server to return the name of an ACL that already exists on the switch, using the `Filter-Id` attribute or a vendor attribute. The switch must have that ACL configured.
- **Other methods.** Some designs use security group tags (SGTs) instead of VLANs and ACLs to apply policy. This lesson covers the VLAN and ACL methods.
- **Fallback VLANs.** Switches can place a device in a specific VLAN when it fails authentication, or when the RADIUS server is unreachable, so you can decide the outcome in advance.
- **Address changes.** When a device moves to a different VLAN after authentication, it must get an address for that VLAN. A device that keeps its old address will not work in the new VLAN.

### In practice
A switch needs to be told to accept authorization from the RADIUS server. A common Cisco IOS sketch (syntax varies between platforms and versions, so check your documentation):

```text
aaa new-model
aaa authentication dot1x default group radius
aaa authorization network default group radius
!
vlan 20
 name STAFF
vlan 30
 name PRINTERS
```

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

### Key terms
- **Dynamic VLAN assignment**: the authentication server telling the switch which VLAN to use for a session.
- **Tunnel-Private-Group-ID**: the RADIUS attribute that carries the VLAN ID or name.
- **dACL**: an access list sent by the authentication server and applied to a session on the switch.
- **Filter-Id**: a RADIUS attribute naming an ACL already configured on the switch.
- **Fallback VLAN**: the VLAN used when authentication fails or the server is unreachable.

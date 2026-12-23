# Module 37: Wireless Security

Wi-Fi sends frames through the air, so anyone in range can capture them. Wireless security is what makes those frames unreadable to everyone except the right device, and what proves that device, and the network it joins, are who they claim to be. This module covers the WPA2 and WPA3 standards, the choice between a shared passphrase and per-user sign-in, how 802.1X and RADIUS work, how rogue and evil twin access points are found, and how guest devices are kept apart. Examples use private addresses, invented names and placeholder secrets. Vendor settings differ, so check your vendor's documentation.

## Lesson 1: WPA2 and WPA3

Radio waves do not stop at the office wall. A laptop in the car park, or an attacker in the café across the road, can record every frame your access point (AP) sends. Wi-Fi security exists so that a recording of those frames is useless: the traffic is encrypted, and only a device that proves it knows the right secret receives the keys. This lesson explains how WPA2 and WPA3, the two standards in use today, agree on those keys, where each one is weak, and how to choose and check settings on a real network. Throughout, imagine a small office with a network named `Office-Staff`.

### Why Wi-Fi needs its own encryption

On a wired switch port, an outsider has to plug in to see your traffic. On Wi-Fi, the "cable" is the air, so there are two separate jobs. The first is **authentication**: deciding which devices may join. The second is **encryption**: scrambling each frame so that someone who records it cannot read it. A good standard does both and, importantly, gives every client its own **session keys**, the temporary encryption keys used for one connection. If every device used the same key all the time, anyone who obtained it could read everyone's traffic.

Older standards failed at this. **WEP**, the first Wi-Fi security, used a weak scheme that can be broken in minutes, and the original **WPA** was a stop-gap built on the same hardware, using an encryption method called TKIP that is now deprecated. Neither should be enabled anywhere. When a scan shows an SSID offering WEP, WPA or TKIP, that network is effectively unprotected.

### How WPA2 protects traffic

WPA2 is defined in the IEEE 802.11i standard. It encrypts data with **CCMP**, a mode of the AES cipher that both scrambles each frame and adds a check value so that tampering is detected. The interesting part is how the client and the AP agree on keys without ever sending them through the air.

In **WPA2-Personal**, the office picks one passphrase, say 8 to 63 characters long, and types it into the AP and every device. Each side runs the passphrase together with the network name (the SSID) through a slow, repeated scrambling function called a key-derivation function. The result is a 256-bit value called the **PMK** (pairwise master key). The PMK is never transmitted; it is the shared secret.

When a laptop connects, the AP and laptop run a **4-way handshake**: four short messages in which each side sends a random number and proves it holds the same PMK. From the PMK and the two random numbers, each computes fresh session keys. Because the random numbers differ every time, every connection gets different session keys even though the passphrase never changes. The follow-along in order is: the laptop asks to join, the AP and laptop exchange the four messages, both derive the session keys, and from then on frames are encrypted with CCMP.

### The weakness of a shared passphrase

The handshake messages travel over the air, so an attacker can capture them. The attacker cannot decrypt anything from them directly, but they can take the captured handshake home and try passphrases one by one: derive a PMK from each guess, and check whether it matches the handshake. This is an **offline guessing attack**. It needs no further contact with your AP, so you never see it and cannot rate-limit it. Its speed depends only on the attacker's hardware.

That makes passphrase quality the whole defence. A random passphrase of 20 or more characters is impractical to guess. `AcmeLtd2026` falls quickly. A second consequence is that anyone who knows the passphrase and captures another person's handshake can derive that person's session keys and read their traffic. In a shared-passphrase network, every person who knows the passphrase can eavesdrop on every other.

There was also a flaw in the handshake itself. In 2017 researchers published the **KRACK** attack, which tricked a client into reinstalling a key it had already used, allowing frames to be decrypted. It was fixed by software updates on clients and APs, which is why keeping both patched matters even when the passphrase is strong.

### What WPA3 changes

WPA3 (introduced by the Wi-Fi Alliance in 2018) removes the offline guessing weakness. **WPA3-Personal** replaces the passphrase-to-key step with **SAE** (Simultaneous Authentication of Equals), a password-authenticated key exchange. Both sides still know the same password, but they use it to run an exchange in which every guess an attacker makes requires a live conversation with the AP. Capturing the exchange gives nothing to guess offline. SAE also provides **forward secrecy**: even if someone records traffic today and learns the password next year, the recorded sessions stay unreadable, because the session keys cannot be recomputed from the password alone.

WPA3 also makes **PMF** (Protected Management Frames, IEEE 802.11w) mandatory. Management frames, such as the one that says "you are disconnected", used to be unauthenticated, so anyone could forge them. PMF signs them. WPA2 can use PMF as optional or required.

Two related options are worth knowing. **WPA3-Enterprise** can run an optional 192-bit security mode for high-security networks. **OWE** (Opportunistic Wireless Encryption, RFC 8110, marketed as **Enhanced Open**) encrypts an open network that has no password. It stops passive recording, but it does not prove that the network is the one you meant to join.

### Moving from WPA2 to WPA3

Not every device supports WPA3, so networks migrate in stages. **Transition mode** lets WPA2 and WPA3 clients share one SSID. It keeps old devices working, but any client that joins using WPA2 is still open to the offline attack above, so transition mode is a temporary state. The usual plan: turn on transition mode, find out which devices still connect with WPA2, replace or update them, then switch to WPA3 only. Note that the 6 GHz band requires WPA3 or OWE, so devices that support only WPA2 cannot join SSIDs there.

### In practice

Check what a Windows laptop negotiated. The `netsh wlan show interfaces` command prints the state of the Wi-Fi adapter, and the `Authentication` and `Cipher` lines tell you the security in use:

```powershell
netsh wlan show interfaces
```

`WPA2-Personal` with `CCMP` is typical of older networks; `WPA3-Personal` means SAE.

On Linux with NetworkManager, list nearby networks with their security and channel:

```bash
nmcli -f SSID,SECURITY,CHAN dev wifi list
```

On an AP running `hostapd`, WPA3-Personal looks like the following (the password is a placeholder):

```text
ssid=Office-Staff
wpa=2
wpa_key_mgmt=SAE
rsn_pairwise=CCMP
ieee80211w=2
sae_password=change-this-long-random-passphrase
```

`wpa_key_mgmt=SAE` selects SAE instead of a pre-shared key, and `ieee80211w=2` makes PMF required. For a migration, transition mode uses `wpa_key_mgmt=WPA-PSK SAE` with `ieee80211w=1` (PMF optional).

### Common mistakes

- Leaving WPA or TKIP enabled "for old devices", which lowers the security of the whole SSID.
- Using a short or guessable WPA2 passphrase, such as the company name and a year.
- Assuming WPA3 fixes a weak password in WPA2 transition mode. Clients that join with WPA2 are still open to offline guessing.
- Not patching APs and clients, so known handshake flaws stay open.
- Believing an encrypted network is trusted. Encryption protects the radio link, not the devices on it.

### Key ideas

- Wi-Fi security must authenticate devices and encrypt frames with per-client session keys.
- WEP, WPA and TKIP are broken or deprecated and should be off.
- WPA2 uses CCMP (AES) and a 4-way handshake built from a PMK that comes from the passphrase.
- A captured WPA2 handshake allows offline passphrase guessing, so passphrase strength is the defence.
- WPA3-Personal uses SAE, which stops offline guessing and adds forward secrecy; PMF is required.
- Transition mode eases migration but keeps WPA2 weaknesses reachable.

### Key terms

- **WPA2**: the long-standing Wi-Fi security standard, using AES-CCMP and a 4-way handshake.
- **WPA3**: the newer standard that adds SAE, required PMF and forward secrecy.
- **PMK**: the pairwise master key, the shared secret the session keys are derived from.
- **SAE**: the key exchange in WPA3-Personal that resists offline password guessing.
- **PMF**: protection for management frames (IEEE 802.11w).
- **OWE**: encryption for an open network with no password.

## Lesson 2: Personal vs Enterprise authentication

Every Wi-Fi security mode comes in two forms, **Personal** and **Enterprise**. They use the same encryption underneath. What differs is how a device proves it is allowed on, and that choice shapes how you manage access for as long as the network exists. Picture an office of 80 people with one Wi-Fi passphrase on the whiteboard, and ask what happens when one person leaves.

### How Personal mode works and where it stops working

Personal mode uses a single **pre-shared key (PSK)**: one passphrase that every device is given. It needs no extra server, which is why it is the default at home and in very small offices.

The trouble is that the passphrase says "someone who knows this secret", never "this particular person". The network cannot tell users apart. If a contractor leaves, they still know the passphrase and can join from the car park. The only way to remove them is to change the passphrase on every AP and every device, which in an 80-person office means touching 80 laptops and a pile of phones. Worse, as Lesson 1 showed, under WPA2-Personal anyone who knows the passphrase can read another client's traffic after capturing its handshake. In practice the secret also spreads: it gets pasted into chats, written on whiteboards and given to visitors.

### How Enterprise mode works

Enterprise mode gives every user or device its own sign-in. Instead of a passphrase on the AP, the AP asks a central **RADIUS** server whether this person may join. The standard that organises this is **802.1X**, covered in the next lesson. For now, the effect matters: each sign-in produces keys that belong only to that connection, so one user cannot read another's traffic, and disabling one account does not affect anyone else.

The leaver scenario now takes one action. You disable the person's account in the directory, and their next attempt to join is refused. Enterprise mode also gives you **accounting**: records of who connected, when, and through which AP, which is invaluable when investigating an incident.

Consider what this changes for day-to-day work. With Personal mode, the help desk's answer to "the Wi-Fi stopped working" is often "the password changed, type it again". With Enterprise mode, the same call is a question about one account: is it locked, has the password expired, did the device certificate lapse? The failure is attached to a person, so it can be investigated and fixed for that person. The log shows which AP rejected them and why, rather than a silent failure to connect.

### EAP methods: how the sign-in itself works

Enterprise sign-in is carried by **EAP**, the Extensible Authentication Protocol. EAP is a framework that carries many different sign-in methods using the same plumbing, so you choose the method that fits your environment. The three you will meet most often are in the table.

| Method | What the user or device presents | Main requirement | Main risk |
| --- | --- | --- | --- |
| **PEAP** (with MSCHAPv2) | Username and password, sent inside a TLS tunnel | A certificate on the RADIUS server | Clients that do not check the server certificate can be tricked into handing over passwords |
| **EAP-TLS** | A certificate on the device and one on the server, no password | A way to issue and distribute certificates (a PKI) | Certificate management effort |
| **EAP-TTLS** | A TLS tunnel carrying another inner method | A server certificate | Inner method choice and configuration |

Think of PEAP as the common compromise: easy to start because people already have passwords, but only as safe as the client's certificate check. **EAP-TLS** is the strongest, because there is no password to steal or guess; the price is that you must be able to create certificates and install them on every device, normally through your device-management tool.

### The middle path and when Personal still fits

Some vendors offer **per-user or per-device PSK**: the same SSID, but each user or device gets a different passphrase, so one can be revoked alone. Names and features differ by vendor, so check yours. It is a useful step when 802.1X is not yet possible, though it is not a full replacement.

Personal mode is still the right tool in some places. Guests, and devices that cannot do 802.1X, such as printers, TVs and many IoT sensors, need a passphrase. The sensible rule is to put those devices on their own VLAN with restricted access, so a leaked passphrase gives an attacker only that small, fenced-off area.

Choosing between the two is a trade of effort against control. Personal mode costs nothing to set up and is the right answer when a handful of trusted people share a small network. Enterprise mode costs a RADIUS server, a certificate and some planning, and pays that back as soon as people join and leave, because access follows accounts instead of a secret everyone knows. A reasonable rule: if you would be unhappy to have to change the passphrase on every device tomorrow, you have outgrown Personal mode for that group of users.

### In practice

A company with 80 staff has one passphrase on a whiteboard. Any local administrator can read it from a laptop that has already joined. This command lists the saved profile and, with `key=clear`, prints the stored key:

```powershell
netsh wlan show profile name="Office-Staff" key=clear
```

It needs an administrator prompt and shows the passphrase under `Key Content`. That is the weakness of a shared key: every device holds the secret in readable form. After moving staff to Enterprise, each person signs in with their own account and no shared secret sits on the laptop.

Plan the move in stages:

1. Stand up a RADIUS server and connect it to your user directory.
2. Create a second SSID for staff with WPA2 or WPA3 Enterprise, and test with a few devices.
3. Move users and devices over, pushing the Wi-Fi profile with a policy or a management tool.
4. Keep the old SSID only for the devices that cannot do 802.1X, on a separate restricted VLAN, and remove it when possible.

### Common mistakes

- Using a PSK for staff because it was quick to set up, and never moving on.
- Choosing PEAP but not telling clients to validate the server certificate, which lets a fake network collect passwords.
- Giving the same Enterprise password to a whole team, which defeats the purpose.
- Putting devices that cannot use 802.1X on the staff VLAN. Give them a restricted VLAN of their own.
- Forgetting to remove a user's account, device certificate or profile when they leave.

### Key ideas

- Personal uses one shared passphrase; it cannot tell users apart and is hard to revoke.
- Enterprise uses 802.1X and RADIUS so each user or device signs in separately and gets its own keys.
- Enterprise adds accounting and lets you disable one credential without touching the others.
- EAP carries the sign-in method: PEAP uses passwords in a tunnel, EAP-TLS uses certificates and is strongest.
- Devices that cannot do 802.1X belong on a restricted VLAN with a passphrase.

### Key terms

- **Personal**: a Wi-Fi mode that uses one shared passphrase.
- **Enterprise**: a Wi-Fi mode that uses 802.1X and RADIUS for per-user sign-in.
- **PSK**: pre-shared key, the shared passphrase.
- **EAP**: the framework that carries sign-in methods in 802.1X.
- **EAP-TLS**: an EAP method that uses certificates on the client and the server.
- **Accounting**: logging who connected, when and from where.

## Lesson 3: 802.1X and RADIUS for Wi-Fi

Lesson 2 said Enterprise Wi-Fi asks a central server who may join. This lesson follows that conversation step by step. The standard that controls it is **802.1X**: a rule that a device may not use a network port, wired or wireless, until it has signed in. The protocol that carries the question and answer between the access point and the central server is **RADIUS**. Understanding who knows what in this chain is the key to troubleshooting it.

### The three roles

802.1X has three parts. The **supplicant** is the client, a laptop or phone with sign-in software. The **authenticator** is the device that guards the door: the AP, or the wireless controller that manages APs (on a wired network it would be a switch). The **authentication server** is the **RADIUS** server, which checks credentials against a directory, or checks a certificate against a certificate authority.

The authenticator never sees whether the password is right. It is a messenger. This is a deliberate design: credentials live in one place, so you change the list of allowed users once, and a stolen AP contains no user data.

### Following one sign-in

Suppose Priya's laptop joins the `Office-Secure` network. Step by step:

First the laptop associates with the AP, which at this point lets only authentication traffic through and blocks everything else. The laptop and AP then exchange EAP messages over the radio link using **EAPOL** (EAP over LAN), and the AP asks the laptop to identify itself. The AP does not understand the answer. It wraps whatever the laptop sends inside a RADIUS `Access-Request` and forwards it to the RADIUS server.

The server and the laptop then continue the EAP method, for example PEAP, passing every message through the AP. When the server needs more from the laptop, such as a password, it replies with an `Access-Challenge`, and the AP relays that to the laptop. RFC 3579 describes how EAP travels inside RADIUS. The AP sits in the middle for the whole conversation, but it only copies messages from one side to the other.

At the end the server answers `Access-Accept` if the credentials are good and `Access-Reject` if not. On success the server and the laptop have each derived a master key from the sign-in. The server hands its copy to the AP, and the AP and laptop use it in the **4-way handshake** from Lesson 1 to create their session keys. The AP now opens the door fully.

That is why each client gets its own keys: they come from its own sign-in, not from anything shared.

### What RADIUS carries

RADIUS (RFC 2865) runs over UDP. Authentication uses **port 1812** and accounting uses **port 1813**; some older equipment still uses 1645 and 1646. The AP is a RADIUS **client** (the server's name for "a device that sends me requests"). The AP and server share a **shared secret**. RFC 2865 uses it to hide the password field and to authenticate the server's replies, and the server uses the sender's address to decide which secret applies, so each AP or controller must be listed on the server. Make the secret long and random, since a short one such as `secret` can be guessed. The secret is never sent over the network.

Notice what the shared secret does and does not protect. It protects the messages between the AP and the server, so a device on the path cannot easily read or forge them. It does not protect the user's credentials from the AP: the credentials are protected by the EAP method's own tunnel, which is why a method like PEAP or EAP-TLS is chosen at all. If a RADIUS server is reachable only across a network you do not control, such as the internet between two offices, add a protected path for the RADIUS traffic as well.

### Putting users in the right VLAN

The `Access-Accept` message can carry **attributes** that tell the AP how to treat the client. The most useful ones assign a VLAN (RFC 3580): `Tunnel-Type` set to VLAN, `Tunnel-Medium-Type` set to 802, and `Tunnel-Private-Group-ID` set to the VLAN ID. With these, one SSID can place staff in VLAN 10, contractors in VLAN 40 and managed printers in VLAN 50, depending on who signed in. Users see one network name, while the network sees different groups. This is how a single SSID, instead of one per department, can still keep contractors away from the finance servers. The server decides using rules you write, such as membership of a directory group, and the VLAN must exist on the AP's switch port or controller, or the client will connect and then have no working network.

### Servers, certificates and TLS

Common RADIUS servers are Microsoft **NPS**, **FreeRADIUS** and Cisco **ISE**. PEAP and EAP-TLS require a certificate on the server, and clients must trust the authority that issued it. This certificate is also what protects users against fake networks, as Lesson 4 explains. Plain RADIUS uses UDP and protects only some fields; **RadSec** (RFC 6614) carries RADIUS inside TLS, which is better across untrusted links. Treat the certificate as a live part of the system: it has an expiry date, and the day it expires every PEAP or EAP-TLS client fails at once, so put the date in a calendar and renew it ahead of time.

### Planning for failure

If the RADIUS server is unreachable, no new client can sign in, and devices that reconnect after sleep or roaming will fail too. Run at least two servers and configure the AP or controller to try both. When the primary stops answering, the AP waits for a timeout and then tries the second, so a failover shows up to users as a short delay instead of an outage. Also check that both servers read the same directory and carry the same list of AP clients, or the backup will reject people the primary accepts.

### In practice

Test the server before you point APs at it. With FreeRADIUS installed, `radtest` sends a test request: user, password, server, port number, shared secret (placeholders here):

```bash
radtest testuser testpass 127.0.0.1 0 testing123
```

`Access-Accept` means user and secret are right. `Access-Reject` means the credentials are wrong; no reply usually means the secret or the client entry is wrong.

On the AP side, `hostapd` points an Enterprise SSID at the server like this:

```text
ssid=Office-Secure
wpa=2
wpa_key_mgmt=WPA-EAP
ieee8021x=1
auth_server_addr=10.20.10.20
auth_server_port=1812
auth_server_shared_secret=change-this-radius-secret
```

When a user cannot connect, work from the client outward: does the device trust the server certificate, is the account enabled, is the AP listed as a RADIUS client with the right secret, and does the server log show the request? The server log usually names the reason for a reject.

### Common mistakes

- Using the same shared secret for every AP and the server, or a short one such as `secret`.
- Letting the server certificate expire, so every client suddenly fails.
- Not adding a new AP or controller as a RADIUS client, so its requests are ignored.
- Running a single RADIUS server with no backup.
- Allowing clients to skip the server certificate check, or to accept any certificate, to "make it work".

### Key ideas

- 802.1X keeps a port closed until sign-in; supplicant, authenticator and authentication server share the work.
- The AP only relays EAP in RADIUS; the server decides.
- RADIUS uses UDP 1812 for authentication and 1813 for accounting, protected by a shared secret.
- Access-Accept attributes can assign a VLAN per user.
- Success yields a master key that leads to per-client session keys.
- Run two RADIUS servers and keep the server certificate valid.

### Key terms

- **802.1X**: the standard for port-based network access control.
- **Supplicant**: the client that wants access.
- **Authenticator**: the device that enforces access, such as an AP.
- **RADIUS**: the protocol that carries authentication and accounting to a central server.
- **Shared secret**: the key an AP and a RADIUS server share to protect their messages.
- **EAPOL**: the way EAP messages travel between a client and an authenticator.

## Lesson 4: Rogue and evil twin access points

You control your own APs, but not every AP in range of your building. Some belong to neighbours and are harmless. Some are plugged into your network by well-meaning staff. A few are set up by attackers to imitate you. This lesson explains the three cases, how they are told apart, and what to do. Take a company called Contoso Ltd (an example name) whose network is called `Contoso-Staff`.

### Three different problems

A **rogue AP** is any AP on or near your network that the organisation did not approve. The label covers two very different situations. A **neighbour's AP** or a personal phone hotspot is visible from your office but is not connected to your wired network. It is mostly a source of radio interference. The serious kind is an AP **plugged into your wired network**, typically a cheap router an employee brought in to get better coverage at their desk. It usually has weak or no security, and anyone nearby can use it to reach your internal systems, bypassing your firewall and sign-in controls.

An **evil twin** is different: an AP an attacker sets up with the same SSID as a real network, often with the same security type, in the hope that your devices join it. Devices remember networks by name, and many connect to whichever copy has the strongest signal. If a laptop joins the twin, the attacker sits in the middle: they can watch traffic, alter it, or show a fake sign-in page to collect passwords.

### Why Enterprise mode resists evil twins

An evil twin is easy against a shared passphrase if the attacker knows or can guess the passphrase, but much harder against Enterprise networks that check the server's certificate. In the 802.1X exchange from Lesson 3, the client demands that the RADIUS server prove its identity with a certificate issued by an authority the client trusts. A twin has no such certificate, so a correctly configured client refuses to send credentials. The protection exists only when the client is configured to validate the certificate. That is why "allow any certificate to make it work" is such a damaging shortcut.

### Forcing clients off: deauthentication

An attacker who wants clients to move to the twin can send forged **deauthentication** frames, management messages that say "you are disconnected", pretending to be your AP. The clients drop off and reconnect, and may pick the stronger fake. **PMF** (Lesson 1) defeats this by authenticating management frames, which is one more reason to require it where devices allow. Without PMF the attack is cheap and needs no password, because the forged frames are simply believed. With PMF the client ignores a disconnect message that is not properly signed, so the attacker cannot push it off the real AP.

### Finding unwanted APs

APs and controllers can scan the air. An AP in monitor mode, or a dedicated sensor, spends all its time listening. A **wireless intrusion prevention system (WIPS)** compares what it hears with a list of your approved APs, identified by their **BSSID** (the MAC address of one AP radio), and sorts everything else into categories such as neighbour, unknown and rogue. Without a list of what is approved, nothing can be called rogue, so keep that inventory current.

The most important test is whether an unknown AP is on your wired network: if its MAC address appears in your switches' address tables, someone plugged it in. You then trace which switch port it is on.

### Responding

Some systems can contain a rogue by sending deauthentication frames to its clients. This disrupts other people's networks and is restricted or illegal in many places, so get approval from your policy owner and legal team before enabling it. The safer response is to find the wired port and disable it, then find the person, and record what happened.

Prevention is cheaper than hunting. Use 802.1X on wired access ports, enable **port security** (limits on which devices may use a port) and disable unused ports, so a rogue AP cannot simply be plugged into a wall socket. Train staff to ask IT for an AP and to report an unknown Wi-Fi name that resembles the company's. People install rogue APs because coverage is poor or a request took too long, so fixing the cause, with enough approved APs and a quick request process, removes much of the temptation.

### In practice

On a Cisco AireOS controller, the rogue list is available from the command line (Catalyst 9800 controllers use `show wireless wps rogue ap summary`; check your software version):

```text
(Cisco Controller) > show rogue ap summary
```

Use the output to find the BSSID, SSID, channel, strongest signal and which AP heard it. A rogue with a strong signal on the same floor as an AP is worth walking to. To check whether it is on your wired network, search your switches for its MAC address:

```text
Switch# show mac address-table address aaaa.bbbb.cccc
```

If it appears on a port, you have a rogue AP plugged in. Note the port, disable it, find the device and record what happened.

From a laptop you can also see the neighbourhood:

```powershell
netsh wlan show networks mode=bssid
```

Two entries with the same SSID, different BSSIDs and one of them not on your approved list need an explanation.

### Common mistakes

- Treating every neighbour's AP as an attack, and ignoring the one plugged into your own switch.
- Having no list of approved APs, so nothing can be labelled "rogue".
- Using containment without approval, and disrupting a neighbouring business.
- Joining Enterprise networks without server certificate validation, which makes an evil twin easy.
- Leaving unused switch ports active and unauthenticated.

### Key ideas

- A rogue AP is unapproved; the dangerous one is plugged into your wired network.
- An evil twin copies your SSID to lure clients.
- Server certificate validation in Enterprise mode, and PMF, are the main client-side defences.
- Detection compares what is heard on the air with an approved list; a MAC address found on a switch port confirms a wired rogue.
- Prefer disabling the switch port over containment, and get approval before any containment.

### Key terms

- **Rogue AP**: an AP the organisation did not authorise.
- **Evil twin**: a malicious AP that copies a real SSID.
- **WIPS**: a system that detects and reports wireless attacks and rogue devices.
- **BSSID**: the MAC address of one AP radio, which identifies it uniquely.
- **Deauthentication attack**: forged frames that disconnect clients from an AP.
- **Port security**: switch settings that limit which devices may use a port.

## Lesson 5: Guest isolation

Visitors expect Wi-Fi, but a visitor's phone is a device you know nothing about. It may be infected, and its owner may be curious. Guest isolation means a guest can reach the internet and nothing else: not staff systems, not other guests, not the equipment that runs the network. This lesson builds that in layers. The example is an office with guest VLAN 30 on 10.20.30.0/24, a staff file server at 10.20.10.5 and AP management addresses in 10.20.99.0/24.

### Why layers

No single control is enough. A separate password protects nothing if the guest network sits on the same VLAN as staff. A VLAN protects nothing if the firewall lets it talk to everything. So isolation is built as four layers, each catching what the previous one misses.

1. **A separate SSID** for guests, so they never share a network with staff.
2. **A separate VLAN and subnet**, so guest traffic is never on the staff network, even on shared cables and switches.
3. **Firewall rules** at the router or firewall. Allow what guests need: DHCP, DNS and the internet. Deny the private address ranges (10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16), which cover every internal network you own. Rule order matters: firewalls usually read rules top to bottom, so a deny placed below an allow-everything rule is never reached.
4. **Client isolation** (also called peer-to-peer blocking) on the AP or controller, which stops guest devices sending frames to each other. Without it, one guest can scan or attack another in the same room.

Walk through what a guest's phone does. It joins the guest SSID and asks for an address, and DHCP hands out something from 10.20.30.0/24 with the gateway and a DNS server. It sends a request for `example.com`; the DNS server answers; the phone connects, and the firewall allows it out to the internet. If the guest tries the staff file server at 10.20.10.5, the packet reaches the firewall, matches the rule that denies private ranges, and is dropped. Each layer has a job in that story. The SSID and VLAN keep the phone away from staff devices on the wire, the firewall decides where the guest subnet may go, and client isolation stops the phone talking to the next guest's phone.

### Protecting the network equipment

Guests must reach the AP and controller only for the traffic needed to run Wi-Fi. They must not reach the AP's management address, which is why management belongs on its own VLAN. Likewise do not let guests use the staff DNS server; give them a public or filtered resolver, so internal names are not exposed.

Three details trip people up. First, "deny private ranges" must come before a general allow, and the allow rule for DNS must name the guest DNS server specifically, otherwise guests can query your internal resolver and learn your internal names. Second, the AP and controller still need some guest-side services, so the allowed list is short but not empty. Third, guest devices should never be given a route to the management VLAN even through a network the guest cannot see directly, because a tunnel or an overlooked rule is enough.

### Protecting the guests' own traffic

An open SSID has no encryption, so anyone nearby can read what a guest sends. Choose **OWE (Enhanced Open)** where devices support it, or a WPA2 or WPA3 Personal passphrase that you rotate and print on a card. A **captive portal**, the page guests complete before they get access, controls who may use the network (for example by accepting terms), but it does not encrypt anything and it is not isolation. A portal is often the first thing people point to when asked how guests are kept safe, yet it works at the web layer after the device is already on your network, so it must sit on top of the VLAN and firewall layers, never in place of them.

### Do not forget IPv6, limits and special cases

If guests receive IPv6 addresses, the firewall rules must cover IPv6 too. Writing only IPv4 rules leaves a gap that guests can use to reach internal IPv6 addresses. Check what your guest network hands out, because many devices prefer IPv6 whenever it is available. Isolation also includes limits: a rate limit per client, a short session length, and logging, within the law and your policy. A rate limit stops one guest from using all the bandwidth, a session timeout forces devices to sign in again, and logs let you answer who was connected if the guest network is misused.

Some devices must be reachable by guests, for example a presentation display in a meeting room. Put it on its own tightly controlled VLAN instead of weakening the guest rules.

### Testing

Isolation that was never tested is only a belief. After every firewall or controller change, test from a device on the guest SSID, and test the failures as well as the successes. It is easy to confirm that guests can browse and forget to confirm that they cannot reach the file server. A firmware update or a controller migration can quietly reset client isolation or move a rule, so keep the test as a short checklist anyone on the team can run. Record the date and device each time, because a record shows when the protection last held.

### In practice

From a laptop joined to the guest SSID, `Test-NetConnection` attempts a connection to a host and port and reports whether it succeeded. Try a staff file server (port 445), an AP management address (SSH, port 22) and the internet (port 443):

```powershell
Test-NetConnection 10.20.10.5 -Port 445
Test-NetConnection 10.20.99.2 -Port 22
Test-NetConnection example.com -Port 443
```

The first two must fail and the last must succeed. Then check peer isolation: join a second device to the guest SSID and ping the first one.

```powershell
ping 10.20.30.55
```

With client isolation on, the ping gets no reply. Record the result with the date and the device you tested from, and repeat it whenever the firewall or controller changes. If a test unexpectedly succeeds, look at the firewall's rule order first.

### Common mistakes

- Relying on a different password to protect staff systems instead of a separate VLAN and firewall rules.
- Turning on the captive portal and assuming guests are now isolated.
- Forgetting client isolation, so a guest's laptop can be scanned by another guest.
- Leaving the AP management address reachable from the guest VLAN.
- Writing IPv4 rules and ignoring IPv6.

### Key ideas

- Isolation has four layers: separate SSID, separate VLAN and subnet, firewall rules, client isolation.
- Deny private ranges and allow only DHCP, DNS and the internet.
- Management addresses and internal DNS stay out of guests' reach.
- Encrypt the guest SSID with OWE or a rotated passphrase; a captive portal does not encrypt.
- Cover IPv6, and test after every change.

### Key terms

- **Guest isolation**: keeping guest devices away from internal systems and from each other.
- **Client isolation**: blocking wireless clients from sending traffic to each other.
- **Captive portal**: a web page guests must complete before they get access.
- **Enhanced Open (OWE)**: encryption for an open Wi-Fi network without a password.
- **Management VLAN**: a separate VLAN for managing APs, switches and controllers.

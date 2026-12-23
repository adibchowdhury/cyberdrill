# Module 25: Wireless Security

Wi-Fi extends the office network through the air, so anyone within radio range can listen to it and try to join it. Defending it means choosing strong security modes, giving each user their own identity, finding access points that should not be there, and keeping visitors away from internal systems. This module covers how Wi-Fi security works, WPA2 and WPA3, 802.1X enterprise authentication, rogue access points, and guest networks with monitoring. It is written for defenders who secure wireless networks they are responsible for.

## Lesson 1: How Wi-Fi security works

Picture a small accounting firm, Northwind Accounting, with an office on the ground floor of a shared building. Its staff use laptops on Wi-Fi, and nobody thinks about the network cable any more. But a cable stays inside the walls, and radio does not. The signal from the firm's wireless network reaches the corridor, the car park and the office next door. This lesson explains how Wi-Fi works well enough to see why that is a security problem, and what the two jobs of Wi-Fi security are. By the end you should be able to read a list of wireless networks and say which ones are protected, which are not, and which popular "protections" are not protections at all.

### The parts of a wireless network

Wi-Fi is the everyday name for the IEEE 802.11 family of standards. Each generation is faster than the last: Wi-Fi 4 (802.11n), Wi-Fi 5 (802.11ac), Wi-Fi 6 and 6E (802.11ax) and Wi-Fi 7 (802.11be). They use radio bands, which are ranges of frequencies: 2.4 GHz, 5 GHz and, from Wi-Fi 6E onwards, 6 GHz. Lower bands reach further through walls, and higher bands carry more data over shorter distances.

A **client** is any device that joins the network, such as a laptop or phone. The device that clients talk to is an **access point**, or AP. It is a radio on one side and a network cable on the other, and it passes traffic between wireless clients and the wired network behind it. Northwind has four APs, one per area of the office.

Two names are easy to confuse. The **SSID** (service set identifier) is the network name people see in the list, such as `Northwind-Staff`. The **BSSID** is the identifier of one particular radio, and it is the MAC address of that AP, the hardware address built into its network interface. Because Northwind uses four APs for one network, `Northwind-Staff` is one SSID but appears with four different BSSIDs. Your phone moves between them as you walk around. This difference matters for defenders: a new BSSID sending your SSID is a clue that someone has set up a copy, and you can only spot it if you know the list of BSSIDs you own.

### Why a radio link needs its own security

On a wired network, an attacker has to plug in. That needs access to the building, a free port, and time to be noticed. On Wi-Fi, every device in range receives every transmission. Nobody has to be invited: a laptop in the car park can capture what the AP sends and what clients send back. Wireless security exists to answer two separate questions about that shared medium.

The first is **authentication**: who is allowed to join? Before the AP lets a device onto the network, the device has to prove it has the right passphrase or the right credentials. The second is **encryption**: once a device has joined, can a nearby listener read its traffic? Encryption scrambles each frame, the unit of data sent over the air, with a key that only the AP and that one client know. Someone capturing the frames sees unreadable data.

The two jobs work together. If the key were the same for every device and everyone knew it, a listener who also knew the passphrase could still read other people's traffic in some modes. Later lessons show how WPA2, WPA3 and 802.1X handle this. For now, remember that a good wireless design does both jobs and does them per user where it can.

### Open networks

An **open** network does neither job. Any device can join, and nothing is encrypted. If you join a coffee-shop network that shows no padlock and no password prompt, everything your device sends in the clear can be read by anybody nearby with a free capture tool. HTTPS still protects the contents of web pages, because that encryption is added by the browser and the website, but the names of sites you visit and most other traffic are exposed.

A newer option called **Opportunistic Wireless Encryption**, or OWE (also sold as Enhanced Open), fixes half of this. A client and the AP agree on a key automatically without any password, so each client's traffic is encrypted separately from everyone else's. It stops a passive listener, but it does not prove which network you joined, so an attacker running a copy of the network can still sit in the middle. OWE is a good choice for a public network. It is not a way to authenticate staff.

### The limits of Wi-Fi encryption

Wi-Fi encryption protects only the radio link between the client and the AP. At the AP the frames are decrypted and sent on over the wired network in whatever form the application used. If a user opens an unencrypted web page, the content travels in the clear from the AP onwards. This is why defenders still insist on HTTPS, encrypted email connections and VPNs on top of wireless security. Wi-Fi security is one layer and does not replace the others.

### Things that look like security but are not

Two measures appear in many setup guides and neither is worth relying on. **Hiding the SSID** stops the AP from announcing its name in regular beacon frames, which are the small broadcasts APs send many times a second to advertise themselves. But clients still have to send the name when they connect, and anyone capturing traffic then sees it. Hidden networks are also worse for your own staff, because devices keep asking for the name wherever they go, which tells everyone nearby what network they use.

**MAC filtering** allows only listed hardware addresses to join. MAC addresses are sent unencrypted in every frame, so an attacker watching traffic learns the allowed addresses and can copy one. Both measures slow down only the careless. Use them, if at all, as housekeeping, never as the lock on the door.

### What a defender does with this

The first job is an inventory. Write down every SSID, its security mode, which VLAN (a separate virtual network on shared equipment) it connects to, and which APs broadcast it. You cannot say that an AP is unauthorised without that list. Then check the real air against it. A site survey shows what is actually visible, and it often shows networks nobody remembers creating.

Distance matters too. The signal from `Northwind-Staff` reaches the car park, so assume a stranger can try to join. That is why the strength of the security mode, and not the thickness of the walls, protects the network. Finally, remember the rule for testing: only measure networks your organisation owns, and only with permission. Capturing or interfering with someone else's wireless traffic is illegal in many countries.

### In practice

Northwind's IT technician wants to know what her laptop can see. On Windows, this lists the networks in range with their BSSIDs, authentication type and encryption:

```powershell
netsh wlan show networks mode=bssid
```

Read each block: the SSID line, the `Authentication` line (for example `WPA2-Personal` or `Open`), the `Encryption` line, and one BSSID entry for every AP radio heard. Four BSSIDs under `Northwind-Staff` is expected. A fifth that nobody can account for is a finding.

To see the connection she is using now, including the cipher the link negotiated:

```powershell
netsh wlan show interfaces
```

On Linux, NetworkManager can list the same information:

```bash
nmcli -f SSID,BSSID,SECURITY,SIGNAL dev wifi list
```

`SECURITY` shows the mode (`WPA2`, `WPA3` or empty for an open network) and `SIGNAL` helps you judge how far away the AP is. Copy the results into your inventory and note any network that is open or that you do not recognise.

### Common mistakes

- Relying on a hidden SSID or a MAC allow list as the main protection.
- Leaving an open network for convenience and putting staff on it.
- Forgetting that signals pass through walls, so the car park and the next building can reach the AP.
- Testing the wireless network of anyone but your own organisation, or without written permission.

### Key ideas

- Wi-Fi is the IEEE 802.11 family. An access point joins wireless clients to the wired network. The SSID is the network name and each AP radio has its own BSSID.
- Security does two jobs: authentication decides who may join and encryption stops listeners reading traffic.
- An open network has no encryption. OWE encrypts without a password but does not prove who is on the network.
- Wi-Fi encryption covers only the radio link. HTTPS and VPNs are still needed beyond it.
- Hidden SSIDs and MAC filters are not real security. An inventory of SSIDs, modes, VLANs and APs is the first defensive step.

### Key terms

- **SSID**: the name of a wireless network.
- **BSSID**: the MAC address of one access point radio.
- **Access point**: a device that connects wireless clients to the wired network.
- **Open network**: a network with no authentication or encryption.
- **OWE**: Opportunistic Wireless Encryption, which encrypts open networks without a password.

## Lesson 2: WPA2, WPA3 and why old modes are unsafe

Northwind's technician opens the router settings for the first time in years and finds a drop-down list of security modes: WEP, WPA, WPA2, WPA2/WPA3 and WPA3. Which one should she pick, and why do the others exist? Wi-Fi security has been rebuilt more than once, because each design was eventually broken. This lesson explains each mode, how a passphrase turns into an encryption key, and what the newest design changes. By the end you should be able to audit a network's security mode and say which setting to choose.

### The broken modes: WEP and WPA with TKIP

**WEP** (Wired Equivalent Privacy) was the original Wi-Fi protection. Its design flaws let an attacker recover the key from captured traffic in minutes, with free tools. No amount of key length fixes it. **WPA**, the next version, was a quick patch that kept the same old hardware working by using an encryption method called **TKIP**. TKIP is now deprecated too, because it has known weaknesses, and WPA3, the current generation certified by the Wi-Fi Alliance (the industry group that certifies Wi-Fi products), disallows outdated legacy protocols like it. Neither mode belongs on a network you defend. If a device can only use them, the right answer is to replace the device, or to isolate it on a separate network with no route to anything important.

### WPA2: the long-standing standard

**WPA2** replaced TKIP with **AES** in a mode called **CCMP**. AES is a strong, widely reviewed encryption algorithm. WPA2 is still found on most networks, and with a good passphrase it is acceptable. It comes in two flavours.

**WPA2-Personal** uses a **pre-shared key** (PSK): one passphrase that everyone types. The passphrase is not used directly as the encryption key. Each time a client joins, the client and the AP run a four-message exchange known as the **four-way handshake**. They combine the passphrase with the network name and some random values to produce a fresh key for that session, and they prove to each other that both know the passphrase without sending it.

Here is the weakness. Anyone within radio range can record that handshake. The recording contains everything needed to test a guess: an attacker tries a candidate passphrase, runs the same calculation, and checks whether the result matches. This is an **offline attack**, because it happens on the attacker's own computer, with no contact with the network, no lockout and no log entry. The attacker is limited only by hardware speed. A short or common passphrase such as `Northwind2020` falls quickly. A random passphrase of 15 or more characters is out of reach in practice. So for WPA2-Personal, the passphrase is the whole defence.

### WPA3: closing the offline-guessing hole

**WPA3** is the current standard, and its Personal mode replaces the PSK exchange with **SAE**, Simultaneous Authentication of Equals. SAE is a password-authenticated key exchange: both sides prove they know the passphrase while exchanging values from which an eavesdropper learns nothing useful. A recorded exchange can no longer be tested against a list of guesses on the attacker's own machine. Each guess requires a live conversation with the AP, which can be slowed down and noticed.

SAE also gives **forward secrecy**. If somebody records traffic today and learns the passphrase next year, they still cannot decrypt the old sessions, because each session key was made from values that were thrown away. With WPA2-Personal, a later-learned passphrase together with a recorded handshake unlocks the session.

WPA3 also makes **Protected Management Frames** (PMF, standardised as IEEE 802.11w) mandatory. Management frames are the housekeeping messages of Wi-Fi, such as "disconnect this client". In older networks they are unsigned, so anyone can forge a disconnect message. That forgery, called a deauthentication attack, is used to kick clients off so they reconnect to a fake network or to force a new handshake that can be recorded. With PMF the client and AP reject forged ones. PMF can also be turned on in WPA2 networks, and it should be wherever clients support it.

### Enterprise modes

Personal modes share one secret among everyone. Staff leave, visitors are told the passphrase, and nobody can tell users apart in logs. **Enterprise** modes (WPA2-Enterprise and WPA3-Enterprise) use 802.1X, the subject of the next lesson, so each person or device has its own credentials and access can be removed for one without touching the rest. WPA3-Enterprise also offers a 192-bit security mode for high-security environments, which fixes stronger algorithms for the encryption and the key exchange. Most organisations do not need it, but government and defence networks often require it. Enterprise modes cost more effort than a passphrase, because you must run the authentication server and manage the certificates or accounts it uses. In exchange, a leaver's access ends when their account does, and the logs show which person connected, not just that someone knew the passphrase.

### Transition modes and WPS

Moving a whole office to WPA3 takes time, because some older devices only speak WPA2. **WPA3 transition mode** lets one SSID accept both. It is a sensible migration step, but the network is only as strong as the weakest client allowed, and an attacker can try to steer a client toward the WPA2 path. Plan to switch the mode off when every device supports WPA3, and move devices that cannot to their own network.

**WPS** (Wi-Fi Protected Setup) was designed so a user could join by pressing a button or entering an eight-digit PIN. The PIN check is flawed: the AP's replies reveal whether the first half of the PIN is right, and the last digit is only a checksum, so the number of guesses needed collapses from about a hundred million to about eleven thousand. The US-CERT advisory on this flaw found no practical fix other than turning off the PIN feature, so turn WPS off on every AP.

### Choosing a mode

Pick the strongest mode that every device on that SSID can use. In order of preference: WPA3-Enterprise, WPA2-Enterprise, WPA3-Personal, WPA2-Personal with a strong passphrase. For a Personal network, use a long random passphrase generated by a password manager, and change it when someone who knew it leaves. Never use TKIP, and never use WEP. The ranking is a guide for the whole SSID, because one old device that supports only a weaker mode can force the entire network down to it. When that happens, the better fix is to move the old device to its own SSID with limited access than to weaken everything for it. Write down the mode you chose and the reason, so the next person who finds the setting does not change it for convenience.

### In practice

Northwind's audit of its SSIDs finds three. `Northwind-Staff` runs WPA2-Personal with the passphrase `Northwind2020`, shared with every employee since 2020. `Northwind-Guest` is open. A printer SSID runs WPA with TKIP because the printer is old. All three are findings: the first needs a strong passphrase now and 802.1X as the target, the second needs OWE or a passphrase and strict isolation (lesson 5), and the third needs the printer moved to a wired port or an isolated network.

To check what a network advertises from a Linux laptop:

```bash
nmcli -f SSID,SECURITY dev wifi list | sort -u
```

`SECURITY` shows values such as `WPA2`, `WPA3` or `WPA2 WPA3` (transition mode). Anything with `WEP`, with only `WPA1`, or with a blank entry needs action.

On Windows, `netsh wlan show interfaces` shows the `Authentication` and `Cipher` of your current connection. `CCMP` is the AES cipher you want to see; `TKIP` or `WEP` means the network should be changed.

### Common mistakes

- Keeping WPA2-TKIP or mixed WPA/WPA2 mode "for an old device" instead of replacing or isolating the device.
- Using one short passphrase that everyone knows and that never changes.
- Leaving WPA3 transition mode on forever.
- Turning off PMF because one old client complained.

### Key ideas

- WEP and WPA with TKIP are broken or deprecated and must not run on any network.
- WPA2 uses AES with CCMP. Its Personal mode can be attacked offline from a recorded handshake, so the passphrase must be long and random.
- WPA3-Personal uses SAE, which stops offline guessing and gives forward secrecy.
- PMF protects management frames from forgery and is required by WPA3.
- Enterprise modes give each user their own credentials. Disable WPS and retire transition mode when you can.

### Key terms

- **WPA2 / WPA3**: the current Wi-Fi security standards.
- **PSK**: pre-shared key, the shared Wi-Fi passphrase.
- **Four-way handshake**: the exchange that creates a session key when a client joins a WPA2 network.
- **SAE**: the WPA3 key exchange that resists offline passphrase guessing.
- **PMF**: Protected Management Frames, which stop forged disconnect messages.
- **WPS**: a quick-pairing feature with a weak PIN design; turn it off.

## Lesson 3: 802.1X and enterprise authentication

When Northwind had twelve staff, one Wi-Fi passphrase worked. Now there are sixty, plus contractors, and last month a laid-off employee still knew the passphrase. Changing it means walking round retyping it on every laptop and phone. A shared secret cannot tell users apart, cannot be taken away from one person, and is known to everyone who ever had it. 802.1X gives every user or device an identity of its own, checked against the company's account directory. This lesson explains how that check works, which methods exist and how to avoid the common deployment errors. By the end you should be able to describe a login step by step and decide between the main methods.

### Three roles in every login

802.1X is a standard for **port-based network access control**: a "port" is anything a device connects through, which can be a switch port or a wireless association. Until the device passes the check, the port only carries the login traffic. The standard defines three roles. The **supplicant** is the client device asking for access. The **authenticator** is the device in the middle that guards the port, which is the AP for Wi-Fi or a switch for a wired socket. The **authentication server** makes the decision, and in practice this is a **RADIUS** server. RADIUS (Remote Authentication Dial-In User Service) is a protocol that lets network devices ask a central server whether a login should be accepted. Authentication requests use UDP port 1812 and accounting messages, which record sessions, use UDP port 1813.

Notice what the AP does not do: it does not decide. It only relays. This means passwords and accounts live in one place, the directory behind the RADIUS server, not in every AP.

### How a login proceeds

Follow Priya, a Northwind accountant, as she joins `Northwind-Staff` for the first time.

1. Her laptop (the supplicant) associates with the AP. The AP lets only 802.1X traffic through and asks the laptop who it is.
2. The laptop answers with an identity, such as `priya@northwind.example`. The AP does not read this closely; it packs the message and forwards it to the RADIUS server.
3. The messages between the laptop and the RADIUS server use **EAP**, the Extensible Authentication Protocol. EAP is a framework that carries many different login methods inside the same envelope. The AP simply passes EAP messages back and forth.
4. The RADIUS server and the laptop run the chosen EAP method. Usually they first set up an encrypted tunnel, then check credentials inside it.
5. If the credentials are valid, the RADIUS server tells the AP "accept". Both sides now also share key material, from which the laptop and the AP derive the key that encrypts the radio link, so each user has a different key.
6. The AP opens the port and Priya's traffic flows.

If the server answers "reject", the AP never lets her through, and the RADIUS log records the attempt. The same sequence runs again, quietly, whenever a device reconnects or moves between APs, which is why a slow or overloaded RADIUS server shows up to users as a slow Wi-Fi login. Understanding the order also helps in troubleshooting: if the laptop never gets to step 2, the problem is the radio link; if it reaches the server and is rejected, look at the account, the certificate or the method, and read the RADIUS log for the stated reason.

### The common EAP methods

**EAP-TLS** uses certificates on both sides. The server proves who it is with a certificate, and the client does the same with its own, issued by the company's certificate authority (CA), the internal service that signs certificates. No password crosses the network, so stolen or guessed passwords are useless. It is the strongest method, and the price is operational: you must issue, renew and revoke a certificate for every device.

**PEAP with MSCHAPv2** builds a TLS tunnel using only the server's certificate, then the user types a username and password inside. It is easy to deploy because it uses existing directory accounts, and for that reason it is very common. Its safety depends on one thing: the client must check the server's certificate. **EAP-TTLS** works similarly, with a tunnel and a choice of inner methods, and is common in some environments and on non-Windows systems.

| Method | Client proves identity with | Strength | Cost |
| --- | --- | --- | --- |
| EAP-TLS | A certificate | Strongest; passwords play no part | Certificates for every device |
| PEAP with MSCHAPv2 | Username and password in a tunnel | Good only if clients validate the server | Low; uses directory accounts |
| EAP-TTLS | Username and password in a tunnel | Similar to PEAP | Moderate |

### Validating the server certificate

An attacker can set up a fake AP with the name `Northwind-Staff` and run a RADIUS server of their own. If a laptop accepts any server certificate, it will happily start the tunnel and hand its username and password hash to the fake. To prevent this, the client must be configured with two facts: which CA it trusts for the RADIUS server, and the exact server name expected in the certificate. Then a fake server fails the check and the connection stops. Push these settings out centrally. On Windows, wireless network policies in Group Policy set the trusted CA and server names, and managed phones can receive the same settings from a device-management tool. The most damaging mistake in 802.1X deployments is leaving users with a prompt that says "connect anyway".

### Assigning networks by identity

RADIUS can send back attributes along with "accept". One of the most useful is a **VLAN assignment**. Finance staff can land in the finance VLAN and contractors in a restricted one, all on the same SSID. Access depends on who you are, not on which network name you picked. The same server can handle wired ports too, so a laptop plugged into a meeting-room socket gets the same checks as one on Wi-Fi. This keeps the number of SSIDs small, which matters because every SSID adds management traffic and uses up radio time, and it means moving someone between departments is a change to their group membership instead of a visit to every device.

### Protecting the RADIUS service

Each AP and the RADIUS server share a **secret**, used to protect parts of their messages. Give each AP or group a long random secret instead of one value copied everywhere for years. Keep the RADIUS server in a protected network segment. Run at least two, because if the only server fails, nobody can join Wi-Fi. Because accounts come from the directory, disabling a leaver's account cuts off their Wi-Fi at the next authentication, and revoking a lost device's certificate does the same for EAP-TLS.

### In practice

A common Windows design: APs act as RADIUS clients of Network Policy Server (NPS, the RADIUS server role in Windows Server), NPS checks accounts in Active Directory, and certificates come from an internal CA. Group Policy deploys the wireless profile with the trusted CA and server name.

You can test a RADIUS server you own with the FreeRADIUS test tool, using a test account only. The documentation address below is a placeholder:

```bash
radtest testuser 'TestPassw0rd!' 192.0.2.10 0 'radius-shared-secret'
```

The arguments are the username, the password, the server, the port index (0 for the default) and the shared secret. `Access-Accept` in the reply means the server approved the login; `Access-Reject` means it refused. Read the RADIUS logs to see who authenticated and why a login failed, and send them to your central log store.

### Common mistakes

- Letting clients accept any server certificate with a "connect anyway" prompt.
- Using the same RADIUS shared secret on every AP for years.
- Running only one RADIUS server, so a failure locks everyone out of Wi-Fi.
- Skipping client-certificate cleanup when a device is lost or retired.

### Key ideas

- 802.1X has a supplicant (client), an authenticator (AP or switch) and an authentication server, normally RADIUS.
- The AP relays EAP messages and allows traffic only when RADIUS accepts. RADIUS uses UDP 1812 for authentication and 1813 for accounting.
- EAP-TLS uses certificates both ways and is the strongest. PEAP and EAP-TTLS use passwords inside a tunnel.
- Clients must validate the server certificate and expected server name, or a fake AP can collect credentials.
- RADIUS can assign a VLAN by identity, and disabling an account removes Wi-Fi access.

### Key terms

- **802.1X**: the standard that controls access per port or per client.
- **RADIUS**: the protocol and server that approve or deny network logins.
- **EAP**: the framework carrying the login exchange.
- **EAP-TLS**: certificate-based login for both sides.
- **Supplicant**: the client in an 802.1X exchange.

## Lesson 4: Rogue access points and wireless attacks defenders watch for

Late on a Friday, a Northwind employee in a meeting room cannot get a good signal, so she plugs a small travel router into the wall socket under the table. It works. She has also, without meaning to, created a new wireless network that attaches straight to the company's wired network, with a password she chose and none of the controls the IT team built. Wireless attacks need physical closeness, not a network connection, so defenders have to watch the radio space as well as the wired side. This lesson describes the main wireless threats in terms of what a defender can see and do about them. It explains attacks only so you can detect and stop them on networks you are responsible for. By the end you should be able to name each threat, say how it is detected, and write a basic response.

### Rogue access points

A **rogue access point** is any AP connected to your network that you have not approved. The meeting-room router is the harmless kind: an employee wanting convenience. The dangerous kind is a small device hidden by an intruder behind a printer or inside a ceiling, giving them a wireless way into the wired network from the car park. Either way the effect is the same. The rogue AP sits behind your firewall's outside edge, ignores your security mode, and gives whoever joins it a path to internal systems. It was never in your inventory, so nothing monitors it.

Do not confuse a rogue with a neighbour's AP. A neighbour's network is visible in the air but is not connected to your wires, and it is not your concern unless it copies your name.

### Evil twins

An **evil twin** is an AP that copies the SSID of a real network to trick clients into connecting to it. Devices usually pick the strongest signal for a known name, so a copy placed near the targets can win. Once clients connect, the attacker can read unencrypted traffic, redirect web requests to fake login pages, or, against an enterprise network that does not validate the server, collect credentials. This is a form of adversary-in-the-middle, technique T1557 in MITRE ATT&CK, the public catalogue of attacker techniques that security teams use to describe and plan defences.

Two things stop evil twins. The first is authentication that proves the network to the client, which is what server-certificate validation in 802.1X does (lesson 3). The second is a user who notices an unexpected certificate warning or login prompt and reports it instead of clicking through.

### Deauthentication attacks

Recall from lesson 2 that Wi-Fi management frames, such as "disconnect", are unsigned in older networks. A **deauthentication attack** sends forged disconnect frames that appear to come from the AP, pushing clients offline. Attackers use it for several purposes: to force clients to reconnect to an evil twin, to force a new handshake that can be recorded, or simply to disrupt work. The defence is **Protected Management Frames**: with PMF enabled, clients and APs ignore a disconnect that is not properly protected. Monitoring can also catch it, because the attack shows up as a spike in disconnect frames for one network.

### Captured handshakes

A recorded WPA2-Personal handshake can be guessed offline against a wordlist of likely passphrases, as lesson 2 explained. You cannot detect this from the network, because the attacker only listens. The defences work in advance: a long random passphrase, WPA3-Personal or, best, 802.1X, where there is no shared passphrase to guess. This is a good example of why defenders audit security modes instead of waiting for an alert. By the time anyone could notice the attack, the attacker has already left with everything needed, and no log on your side shows it happened. A weak passphrase on a network that covers the car park is a risk you only manage by fixing it.

### How defenders find these things

No single tool finds every wireless threat, so use several sources together.

| Source | What it shows |
| --- | --- |
| Controller or cloud management | Lists the APs it sees, marks those that are not its own, and flags those it also sees on your wired network |
| Wireless intrusion prevention system (WIPS) | Dedicated sensors scan every channel for rogue APs, evil twins and floods of disconnect frames |
| Wired-side checks | Unknown devices in switch MAC address tables and DHCP logs; port security or 802.1X on wired ports |
| Walk-throughs | A person with a laptop compares the BSSIDs in the air with the approved inventory |

The wired side matters because a rogue AP has to plug in somewhere. An unexpected device with a consumer-router manufacturer in its MAC address, receiving a DHCP lease from a meeting-room port, is a strong clue. Switch features such as port security (limiting which MAC addresses a port accepts) and 802.1X on wired ports stop unknown devices from getting a working connection at all, and shutting down unused wall ports in public areas removes the opportunity.

### Responding to a rogue device

A good response is written down before it is needed. Record the BSSID, the SSID, the signal strength and where it was seen. Find the wired port it uses from the switch MAC table, then locate the device, remove it or disable the port, and speak to whoever installed it. Then ask the harder question: did anyone connect to it, and what could they reach? Check authentication and DHCP logs for the period it was active and treat any credentials sent through it as exposed.

Wireless defence also needs a policy that staff can follow: a clear rule that nobody may attach their own APs, a simple way to ask for better coverage and a way to report something odd.

### Staying within the law

Everything above applies to your own premises and your own networks. Scanning to list the networks visible to you is normal. Capturing other people's traffic, or sending forged frames to test a network you do not own, is illegal in most places even if you mean no harm. Even on your own network, get written permission before doing active testing, and tell the people who might see the effects. A test that knocks clients off the network at the wrong moment can interrupt a client call or a payroll run, so schedule it, define what is in scope, and keep a record of what you did. Written permission also protects you: it shows that the work was authorised if anyone asks.

### In practice

During a walk-through, Northwind's technician lists networks and compares them with the approved BSSIDs. On Linux:

```bash
nmcli -f BSSID,SSID,CHAN,SIGNAL dev wifi list
```

The command lists each BSSID with its network name, radio channel and signal strength. Any row whose `SSID` is `Northwind-Staff` but whose `BSSID` is not in the inventory needs investigating. A strong signal inside the meeting room points to a device in that room.

On the switch, look up the suspicious device's MAC address in the table to find the port. The command differs by vendor; on Cisco IOS it is:

```text
show mac address-table address 0011.2233.4455
```

The output names the VLAN and port. Shut or lock down that port, then trace the cable.

### Common mistakes

- Never looking at the radio space and only monitoring wired devices.
- Treating an unknown AP in range as a neighbour's without checking that the same SSID is not yours.
- Leaving unused wired wall ports active in public areas.
- Having no process for reporting or removing a rogue device.

### Key ideas

- A rogue AP is an unapproved AP connected to your network. It bypasses your controls and exposes the wired network.
- An evil twin copies your SSID to catch clients. Server-certificate validation and user reports defend against it.
- Deauthentication attacks forge disconnect frames. PMF defeats them.
- Detection combines controller data, WIPS sensors, wired-side checks and walk-throughs against a BSSID inventory.
- Test only your own networks, with written permission.

### Key terms

- **Rogue access point**: an unapproved AP attached to your network.
- **Evil twin**: an AP that imitates a legitimate network name.
- **Deauthentication attack**: sending forged disconnect frames.
- **WIPS**: a wireless intrusion prevention system.
- **Handshake**: the exchange that sets up an encrypted Wi-Fi session.

## Lesson 5: Guest networks and wireless monitoring

A client visits Northwind for a meeting and asks for the Wi-Fi. If the receptionist gives her the staff passphrase, her laptop, which nobody at Northwind has checked, joins the same network as the file server and the tax records. Visitors need an internet connection, not access to your files. A guest network keeps them apart, and monitoring shows when the design is not working. By the end of this lesson you should be able to plan a guest network, test that it really is separate, and decide what wireless logs to collect.

### What makes a network a guest network

A **guest network** is a separate wireless network with its own address range, reachable only through firewall rules that allow the internet and block everything inside the organisation. The key phrase is "firewall rules". A new SSID name alone achieves nothing. If `Northwind-Guest` and `Northwind-Staff` both put devices on the same VLAN, a guest laptop sits beside the file server with only a different label on its network list.

A proper design has three parts. The guest SSID maps to its own **VLAN**, a virtual network that keeps its traffic apart from other traffic on the same switches and APs. That VLAN has its own IP range. The firewall or router between that range and the rest of the organisation then applies the policy: allow guests to reach the internet, deny them access to private address ranges, and allow only the minimum internal services they need, normally DHCP (to get an address) and DNS (to look up names).

### Controls inside the guest network

Separation from staff is the main control, and several smaller ones add safety.

**Client isolation** stops guest devices from talking to each other. A visitor's laptop has no business connecting to another visitor's phone, and isolation prevents malware or probing spreading between them. Most APs have a single setting for it.

A **captive portal** is a web page visitors must pass before getting access. It can show terms of use, accept a voucher code, and record who accepted. Session limits (for example, four hours), bandwidth limits and web filtering for known-bad sites keep the network usable and limit abuse. Use a passphrase or voucher that changes regularly, rather than one printed on a sign for years.

Guest traffic also deserves its own logging at the point where it leaves for the internet, so that if a visitor does something unlawful from your connection, you can show which guest session it came from. Block guests from router and AP management pages, and do not let them use your internal DNS servers. Internal DNS can reveal the names of your servers, and a guest has no need to see them. Give guests a public DNS service or a filtering resolver instead. Also set a sensible lease time on the guest DHCP range and size the range for the busiest day, such as a meeting with fifty visitors, because a pool that fills up looks to users like broken Wi-Fi and produces calls to the help desk.

### Other devices that belong apart

Visitors are not the only unmanaged devices. Printers, smart TVs, badge readers and staff's personal phones are also hard to patch or monitor. Give them their own segments with the same logic: decide what each group needs to reach and allow only that. A smart TV needs the internet, and does not need the finance server. Deciding what each group needs is the real work. Printers, for example, must be reachable by staff laptops but never need to start a connection to them. Rules that describe the minimum are easy to explain and easy to review. Rules that say "allow everything, we will tighten it later" are rarely tightened, and the wide-open segment becomes the weak point an attacker looks for. A compromised smart TV on the staff network is no different from any other untrusted computer, so place it where the damage is limited.

### Monitoring the wireless network

A well-designed network still needs watching. Wireless monitoring means collecting logs from the APs or controller, the RADIUS server and the DHCP server in your central log system, a **SIEM** (security information and event management) tool that gathers logs and raises alerts. Useful signals include:

- Many failed 802.1X logins for one account, which can mean password guessing.
- A new BSSID using one of your SSIDs, which can mean an evil twin or a rogue AP.
- A spike in disconnect frames, which can mean a deauthentication attack.
- A guest client trying to reach internal addresses, which shows either a mistaken firewall rule or someone probing.
- A new SSID or AP appearing that is not in the inventory.

Choose a few alerts you will actually act on rather than a long list nobody reads. Each one should have a stated first step, such as "check the BSSID against the inventory" or "look up the account in the RADIUS log", so whoever receives it at night knows what to do. Tune alerts that fire every day without a cause, because people learn to ignore a noisy alert. A typical office has a few new BSSIDs from neighbours each week, so the alert that matters compares them with your SSID names, not with the whole air. Pair them with a monthly review of new SSIDs, new APs, failed 802.1X logins and guest usage, so drift from the design shows up.

### In practice

Northwind plans its guest network. It uses SSID `Guest-WiFi` on VLAN 30 with subnet 198.51.100.0/24 (a documentation range used here as an example). Firewall rules: allow guest to the internet; deny guest to all private ranges; allow DHCP and DNS only to the services that guests need. Client isolation is on and sessions last four hours.

To test the design, join the guest network with a spare device and try to reach an internal server. In the example the internal server is `192.0.2.50`:

```bash
ping -c 2 192.0.2.50
curl -I https://www.example.com
```

`ping -c 2` sends two echo requests. The first command should fail, which proves the rules block internal access. `curl -I` asks only for the headers of a web page; a response such as `HTTP/2 200` shows the internet works. If the ping succeeds, the separation is broken and the firewall rules need fixing. Test also that a guest cannot reach the AP's management address.

### Common mistakes

- Putting guests on a different SSID but the same network as staff.
- Sharing the staff passphrase "just this once" with a visitor.
- Allowing guests to reach printers and internal DNS.
- Collecting no wireless logs, so there is nothing to look at when something goes wrong.

### Key ideas

- A guest network is a separate VLAN and IP range with firewall rules that allow only the internet. A different SSID alone is not separation.
- Client isolation, a captive portal, session limits and a changing passphrase add safety.
- IoT and personal devices belong on their own segments with only the access they need.
- Monitoring collects AP, RADIUS and DHCP logs in a SIEM and alerts on a few meaningful events.
- Test the separation from a guest device after every change.

### Key terms

- **Guest network**: a separate, restricted network for visitors.
- **VLAN**: a virtual network that separates traffic on shared hardware.
- **Client isolation**: a setting that stops wireless clients reaching each other.
- **Captive portal**: a web page visitors pass through before getting access.
- **SIEM**: a system that collects logs and raises alerts.

# Module 25: Wireless Security

Wi-Fi extends the office network through the air, so anyone within radio range can listen to it and try to join it. Defending it means choosing strong security modes, giving each user their own identity, finding access points that should not be there, and keeping visitors away from internal systems. This module covers how Wi-Fi security works, WPA2 and WPA3, 802.1X enterprise authentication, rogue access points, and guest networks with monitoring. It is written for defenders who secure wireless networks they are responsible for.

## Lesson 1: How Wi-Fi security works

A network cable gives you a natural boundary: to listen to the traffic you must be plugged in, and getting plugged in means getting into the building. Wi-Fi has no such boundary. Every frame is a radio signal, and anyone with a suitable receiver in range, in the car park, the lobby or the next office, can pick it up. This lesson explains the parts of a wireless network, what security has to add on top of the radio, and what it cannot protect. By the end you should be able to describe what protects a wireless link and what does not, and to list the wireless networks around you.

### The parts of a wireless network

Follow one example through the module. Lakeside Accounting has forty staff and an office with three ceiling-mounted **access points** (APs). An access point is the device that connects wireless clients, such as laptops and phones, to the wired network behind it. The firm broadcasts a network named `Lakeside-Staff`. That name is the **SSID** (Service Set Identifier): the label a laptop shows in its list of networks.

An SSID is not a single device. Each of the three APs broadcasts `Lakeside-Staff`, so a laptop can walk down the corridor and move from one AP to the next without the user noticing. What tells the APs apart is the **BSSID**, the MAC address of that AP's radio. One SSID therefore has many BSSIDs, and this matters later: a defender recognises a legitimate network by its BSSIDs, not by its name, because a name can be copied by anyone.

All of this is defined by the IEEE 802.11 family of standards, which the industry sells as Wi-Fi. You will meet the generation names in product sheets: Wi-Fi 4 (802.11n), Wi-Fi 5 (802.11ac), Wi-Fi 6 and 6E (802.11ax) and Wi-Fi 7 (802.11be). They differ in speed and in which radio bands they use: 2.4 GHz, 5 GHz and, from 6E onward, 6 GHz. Newer generations are faster, but the security you configure is a separate choice, covered next.

### What security has to do

Because the radio is shared, wireless security does two separate jobs. **Authentication** decides who may join the network: it answers "is this device or person allowed here?" **Encryption** scrambles the data in the air so that a listener who receives the radio signal sees only noise. Both are needed. Authentication without encryption lets the right people in while anyone nearby reads their traffic. Encryption without proper authentication can leave a network that anyone with the shared password can both join and use to read other users' sessions.

An **open** network does neither. A café that offers Wi-Fi with no password is running an open network: any device may join, and nothing is encrypted, so someone sitting nearby with a laptop can read unprotected traffic from every customer. A newer feature called **OWE** (Opportunistic Wireless Encryption, marketed as Wi-Fi Enhanced Open) encrypts the traffic of each client on an open network without asking for a password. It defeats passive listening, but it does not prove who is on the network or that the access point is genuine, so it improves open networks without making them trusted.

### What Wi-Fi encryption does not cover

The encryption in Wi-Fi protects one thing: the radio link between a client and the access point. When a frame reaches the AP, it is decrypted and sent onward over the wired network as ordinary traffic. From there it is protected only by whatever the application itself uses. A web page fetched over HTTPS stays encrypted all the way to the web server. A request over plain HTTP is readable once it leaves the AP, to anyone who can see that wired segment.

This is why wireless security is one layer, not the whole defence. It also explains a common misunderstanding about the passphrase on a home or small office network: on a network that shares one passphrase, other users who know it may be able to decrypt each other's traffic in some modes, which the next lessons cover. Treat the Wi-Fi password as access to the network, not as a private channel.

### Weak protections people trust

Two habits look like security and are not. The first is hiding the SSID. A hidden network stops advertising its name in the beacon frames that APs broadcast several times a second, but connected clients still send the name in the air whenever they join, so a listener sees it within minutes. Meanwhile, hiding the name makes devices probe for it everywhere they go, which can be worse for privacy. The second is a MAC address allow list, where the AP accepts only listed device addresses. Every frame carries the sender's MAC address in clear text, and an address can be changed in software, so an observer can copy an allowed one.

Neither habit is harmful as a minor tidy-up, but neither stops a determined person, and relying on them leaves real gaps. The controls that count are strong authentication and encryption, which the next three lessons build up.

### Seeing the airspace

Defenders start by knowing what is in the air. On a Windows laptop, this command lists every network in range with each BSSID and its authentication and cipher:

```powershell
netsh wlan show networks mode=bssid
```

The output groups each SSID with its authentication type (such as WPA2-Personal), the encryption (such as CCMP) and the BSSIDs with their signal strengths. A BSSID you do not recognise for your own SSID is worth investigating. To see the connection you are using right now:

```powershell
netsh wlan show interfaces
```

This shows the SSID and BSSID you are connected to, the radio type, the authentication and the cipher. On Linux, NetworkManager's command line does the same job:

```bash
nmcli -f SSID,BSSID,SECURITY,SIGNAL dev wifi list
```

Each row is one access point radio; the `SECURITY` column shows modes such as `WPA2`, `WPA3` or `--` for an open network.

### In practice

- Build a wireless inventory for the office: every SSID, its security mode, the VLAN it maps to and the BSSIDs of the APs that should broadcast it. Everything else you later see in the air is compared with this list.
- Walk the building with a laptop and run the scan command at each floor. Note where your SSID is strong and where it leaks outside, such as the car park.
- Confirm that no SSID shows `Open` or `None` unless you intended it, and ask why for any that does.

### Common mistakes

- Relying on a hidden SSID or a MAC allow list as the main protection.
- Leaving an open network for convenience and putting staff on it.
- Forgetting that signals pass through walls, so the car park and the next building can reach the AP.
- Testing the wireless network of anyone but your own organisation, or without written permission.

### Key ideas

- Wi-Fi is the IEEE 802.11 family of standards; the signal is shared, so security must be added on top.
- An SSID is the network name; a BSSID is the MAC address of one AP radio, so one SSID has many BSSIDs.
- Authentication decides who may join; encryption protects data in the air. Both are needed.
- An open network has no encryption; OWE encrypts it without proving who is on it.
- Wi-Fi encryption protects only the radio link, so applications still need HTTPS.
- Hidden SSIDs and MAC allow lists are not real security.

### Key terms

- **SSID**: the name of a wireless network.
- **BSSID**: the MAC address of one access point radio.
- **Access point**: a device that connects wireless clients to the wired network.
- **Open network**: a network with no authentication or encryption.
- **OWE**: Opportunistic Wireless Encryption, which encrypts open networks without a password.

## Lesson 2: WPA2, WPA3 and why old modes are unsafe

The previous lesson said that a wireless network needs authentication and encryption. Over the years the industry has published several security modes that provide them, and not all have survived. Some old modes can be broken in minutes by a free tool, and they still turn up on forgotten access points and "just for the old printer" SSIDs. This lesson explains the modes in order, how the shared-passphrase design can be attacked, what WPA3 changed, and how to audit what your network offers. You should finish able to rank the modes and justify turning old ones off.

### The history in one line each

**WEP** was the first mode. Its design flaws let an attacker recover the key in minutes after collecting enough traffic, so it provides essentially no protection. **WPA** was an emergency replacement that reused old hardware with an encryption method called TKIP; it is deprecated, and it must not be used. **WPA2**, which uses the AES cipher with a mode called CCMP, replaced both and is still widely deployed. **WPA3** is the current generation. The practical rule is simple: no WEP, no WPA, no TKIP, anywhere.

An access point setting called "WPA/WPA2 mixed mode" turns on TKIP for old clients. It lowers the security of the whole SSID to its weakest member, so a single ancient device can drag the network back to a deprecated mode. The correct response to an old device that only supports TKIP is to replace it or move it to an isolated network, not to weaken the main one.

### Personal and Enterprise

Each of WPA2 and WPA3 comes in two forms. **Personal** mode uses one shared passphrase, which everyone types to join, called a **pre-shared key** (PSK). It is simple, and it suits a home or a small office. **Enterprise** mode uses 802.1X, covered in the next lesson, so each person or device authenticates with their own credentials. The difference matters as soon as someone leaves: with a shared passphrase you must change it for everybody, whereas with Enterprise you disable one account.

### How a WPA2-Personal passphrase gets guessed

When a client joins a WPA2-Personal network, the client and the AP perform a four-message exchange, the **handshake**, to prove that both know the passphrase and to agree on encryption keys for the session. The passphrase itself is never sent. But the handshake messages contain enough material that anyone who captures them can test a guessed passphrase against them on their own computer, with no further contact with the network. This is called an **offline guessing attack**. The attacker's computer tries billions of candidate passphrases per second, with no lockout and nothing in the network's logs to show it happened.

The consequence is blunt: the security of WPA2-Personal is exactly the strength of its passphrase. `Lakeside2024` falls quickly, because dictionary words with a year are the first thing guessed. A random passphrase of 15 or more characters is, in practice, out of reach. That is why this is a rule for defenders: long, random, stored in a password manager, and changed when someone who knew it leaves.

### What WPA3 changed

WPA3-Personal replaces the PSK handshake with **SAE** (Simultaneous Authentication of Equals). SAE lets the client and AP prove they know the passphrase without handing over material that can be tested offline. An attacker who captures an exchange gains nothing to guess against, and every guess must be made live, against the real AP, which is slow and visible. SAE also provides **forward secrecy**: even if someone learns the passphrase later, they cannot decrypt traffic they recorded earlier, because each session's keys are not derived in a way that the passphrase alone reveals.

WPA3 also makes **Protected Management Frames** (PMF, IEEE 802.11w) mandatory. Wi-Fi sends management messages such as "you are disconnected" in the clear and, in older networks, without any check that they came from the AP. An attacker can forge them to knock clients off the network, a deauthentication attack that Lesson 4 returns to. With PMF, those management frames are authenticated, so forged ones are ignored. On WPA2 networks PMF is optional and should be enabled, set to "required" where every client supports it.

WPA3-Enterprise adds an optional 192-bit security mode, with stronger cryptography, aimed at high-security environments such as government networks.

### Migrating without breaking things

You cannot always switch everything to WPA3 on day one, because older devices do not support it. **WPA3 transition mode** lets one SSID accept WPA2 and WPA3 clients together. It is a bridge, not a destination: while it is enabled, an attacker can try to push a client onto the WPA2 side, so the network keeps WPA2's weaknesses for as long as the mode stays on. Remove it once every device on that SSID supports WPA3.

One more feature to turn off: **WPS** (Wi-Fi Protected Setup), a push-button and PIN pairing method. Its PIN scheme has a design flaw that lets an attacker find the PIN far faster than guessing eight digits, so it is a way around a strong passphrase. Disable WPS on every AP.

### In practice

- Rank the modes and choose the strongest one that all devices on the SSID can use: WPA3-Enterprise, WPA2-Enterprise, WPA3-Personal, then WPA2-Personal.
- Audit every SSID the APs broadcast. Any of the following is a finding to fix: open, WEP, WPA or TKIP, WPS enabled, PMF disabled.
- Check what a network advertises from Linux. Each line is an SSID and its mode, for example `Lakeside-Staff  WPA2 802.1X`:

```bash
nmcli -f SSID,SECURITY dev wifi list | sort -u
```

### Common mistakes

- Keeping WPA2-TKIP or mixed WPA/WPA2 mode "for an old device" instead of replacing or isolating the device.
- Using one short passphrase that everyone knows and that never changes.
- Leaving WPA3 transition mode on forever.
- Turning off PMF because one old client complained.

### Key ideas

- WEP and WPA with TKIP are broken or deprecated and must not run anywhere.
- WPA2-Personal can be attacked offline from a captured handshake, so passphrase strength is everything.
- WPA3-Personal uses SAE, which forces guesses to be live, and adds forward secrecy.
- PMF protects management frames and defeats forged disconnects; WPA3 requires it.
- Transition mode and WPS are temporary or unsafe features to remove.
- Enterprise modes give each user their own credentials.

### Key terms

- **WPA2 / WPA3**: the current Wi-Fi security standards.
- **PSK**: pre-shared key, the shared Wi-Fi passphrase.
- **SAE**: the WPA3 key exchange that resists offline passphrase guessing.
- **PMF**: Protected Management Frames, which stop forged disconnect messages.
- **WPS**: a quick-pairing feature with a weak PIN design; turn it off.

## Lesson 3: 802.1X and enterprise authentication

A shared passphrase has three problems that grow with the company. It cannot tell users apart, so the logs say "someone with the key". It cannot be taken away from one person, so when a contractor leaves you must change it on every device. And everyone who ever knew it, including former staff, can still use it until you do. The answer for any organisation of size is to give each person or device their own identity. The standard for that is 802.1X. This lesson explains how it works, how the login travels from the laptop to the directory, and which settings decide whether it is safe.

### The three roles

802.1X is **port-based network access control**: a port, here a wireless association, stays closed until the client proves who it is. It names three roles. The **supplicant** is the client trying to join, such as a laptop. The **authenticator** is the device that controls the door, either a wireless AP or a switch port. The **authentication server** decides who may enter; in practice it is a **RADIUS** server (Remote Authentication Dial-In User Service), a long-standing protocol for approving network logins.

The key point is that the AP does not make the decision. It cannot verify a password or a certificate, and it should not hold the user database. It acts as a relay and a gate. Until the server says yes, the supplicant may exchange only the login messages themselves and nothing else.

### One login, step by step

Take Priya, a bookkeeper at Lakeside, joining `Lakeside-Staff` from her laptop. First, the laptop associates with the AP, and the AP allows only 802.1X login traffic. Second, the AP asks the laptop to identify itself, and the laptop and the RADIUS server begin an exchange using **EAP** (Extensible Authentication Protocol), a framework that carries many different login methods. The AP does not read these messages; it wraps them inside RADIUS messages and forwards them to the server at 192.0.2.10, using UDP port 1812. RADIUS accounting, which records sessions, uses UDP port 1813.

Third, the server checks Priya's credentials against the directory, for example Active Directory. If they are good, it replies with an **Access-Accept**; if not, an **Access-Reject**. Fourth, on accept, the AP opens the connection and the two sides use keys derived from the login to encrypt her traffic. Priya's laptop gets a connection tied to her identity, and the server records the event.

The AP and the RADIUS server prove to each other that they are trusted with a **shared secret**, a long random string configured on both. Use a long random secret per AP or group, never reuse one across the whole estate for years, and keep the RADIUS servers in a protected network segment.

### Choosing an EAP method

EAP is a framework, and the **method** inside it decides how strong the login is.

| Method | How the user proves identity | Strength | Cost to run |
| --- | --- | --- | --- |
| EAP-TLS | A client certificate and a server certificate | Strongest; no password to steal or phish | Needs a way to issue and revoke client certificates |
| PEAP with MSCHAPv2 | A username and password inside a TLS tunnel | Good if clients check the server certificate | Easy: uses existing passwords |
| EAP-TTLS | A password inside a TLS tunnel | Similar to PEAP | Common in some environments |

**EAP-TLS** uses certificates on both sides: the server presents one to the laptop, and the laptop presents one to the server, so there is no password at all to guess or phish. The price is operations: you need an internal certificate authority, a way to put certificates on devices, and a process to revoke them. **PEAP** builds an encrypted TLS tunnel first, then sends the username and password through it. It is much easier to roll out, but its safety rests on one thing: that the client checks the tunnel's server certificate.

### The setting that decides everything

If a client does not validate the RADIUS server's certificate, an attacker can set up a fake AP with the same SSID and their own RADIUS server. The laptop happily starts a PEAP login and hands over the user's password hash. The fix is to configure each client, centrally, with the name of the RADIUS server it must expect and the certificate authority it must trust, and to forbid users from clicking "connect anyway". On Windows, wireless network policies in Group Policy deploy these settings to all domain computers.

### Identity brings other benefits

Because the server knows who logged in, it can return extra information with its answer, such as a **VLAN** assignment: a VLAN is a virtual network that separates traffic on shared hardware, so a finance user can land on the finance VLAN regardless of SSID. And because access is tied to the directory, disabling a leaver's account removes their Wi-Fi access at the next authentication, with no shared passphrase to change. One caution: a device that is already connected stays connected until its session ends or is re-authenticated, so for an urgent removal also disconnect the session on the controller. The logs gain value too, because every login names a person or a machine, which turns a vague "someone on the Wi-Fi" into a name you can investigate.

### In practice

- A typical Windows design: the APs are RADIUS clients of Network Policy Server (NPS), the RADIUS server role in Windows Server, with Active Directory for accounts and certificates from an internal certificate authority.
- Test a RADIUS server you own with the FreeRADIUS test tool, using a test account and a documentation address. The arguments are the user, the password, the server, the NAS port number and the shared secret:

```bash
radtest testuser 'TestPassw0rd!' 192.0.2.10 0 'radius-shared-secret'
```

`Received Access-Accept` means the account and secret are good; `Access-Reject` means the credentials were refused.
- Read the RADIUS log to see who authenticated and why a login failed, and forward it to your central log store.

### Common mistakes

- Letting clients accept any server certificate with a "connect anyway" prompt.
- Using the same RADIUS shared secret on every AP for years.
- Running only one RADIUS server, so a failure locks everyone out of Wi-Fi.
- Skipping client-certificate cleanup when a device is lost or retired.

### Key ideas

- 802.1X gives each user or device its own identity through a supplicant, an authenticator and an authentication server.
- The AP relays EAP messages to the RADIUS server and enforces its decision.
- EAP-TLS uses certificates both ways and is strongest; PEAP is easier but depends on server certificate checks.
- Clients must be told which server certificate to trust.
- RADIUS can assign VLANs, and directory accounts control Wi-Fi access.

### Key terms

- **802.1X**: the standard that controls access per port or per client.
- **RADIUS**: the protocol and server that approve or deny network logins.
- **EAP**: the framework carrying the login exchange.
- **EAP-TLS**: certificate-based login for both sides.
- **Supplicant**: the client in an 802.1X exchange.

## Lesson 4: Rogue access points and wireless attacks defenders watch for

Wireless attacks need physical closeness, not a network connection. A person sitting in a car outside the office does not need to get past the firewall to reach your Wi-Fi, and an employee can create a hole in the network with a router bought for twenty pounds. So defenders must watch the radio space as well as the wired side. This lesson explains the main wireless threats at the level needed to detect and stop them, not to carry them out, and how to build the detection and response around them.

### Rogue access points

A **rogue access point** is any AP connected to your network that you did not approve. The harmless version is an employee who plugs a cheap Wi-Fi router into a wall socket in the meeting room because the signal there is poor. The harmful version is an intruder who hides a small device behind a cabinet. Either way, the rogue sits behind your firewall, bypasses the encryption and authentication you chose, and gives anyone in range a direct path onto the wired network, often with a weak or default password.

Do not confuse this with a neighbouring business's AP. Neighbouring networks appear in every scan, are not connected to your wiring and are not a rogue unless they copy your SSID.

### Evil twins and deauthentication

An **evil twin** is an AP that copies the name of a real network, such as `Lakeside-Staff` or a café's guest SSID, to trick clients into joining it. Once a victim is connected, the attacker sits in the path of their traffic and can read or alter whatever is not otherwise protected, which MITRE ATT&CK catalogues as Adversary-in-the-Middle: Evil Twin (T1557.004). Laptops often join a known SSID automatically, so the attacker only needs a stronger signal.

To help, the attacker may send a **deauthentication attack**: forged disconnect frames that make clients drop the real AP and reconnect, hopefully to the twin. The same trick is used to force a client to repeat the handshake so it can be captured. Protected Management Frames, from the last lesson, cause those forged frames to be ignored, which is why you enable them. 802.1X with server-certificate checking beats the evil twin on enterprise networks, because the fake AP cannot present your server's certificate.

A **captured handshake** against WPA2-Personal can be guessed offline, as Lesson 2 explained. Long passphrases, WPA3 and 802.1X reduce the risk.

### How defenders detect them

No single tool sees everything, so use several sources.

- **Your controller or cloud wireless management** lists every AP it can hear. It marks the ones that are not its own, and many products flag any that are also seen on the wired network, which is the signature of a rogue.
- **Wireless intrusion prevention (WIPS)** sensors scan every channel full time, detect forged disconnects and look-alike SSIDs, and can alert or contain.
- **The wired side** shows rogues even without radio tools: an unknown MAC address in a switch's address table, an unexpected DHCP lease, or a device on a port that should be empty. Switch **port security** or 802.1X on wired ports stops unknown devices connecting at all.
- **Walk-throughs** with a laptop, comparing the BSSIDs you see with the approved inventory from Lesson 1, catch what the others miss.

Each source has a blind spot, which is why they are combined. A controller only hears what its own APs can hear, so a rogue in a distant corner may go unseen. A walk-through is a snapshot: the rogue may be switched off while you pass. The wired side sees only devices that actually plug in, so it cannot find an evil twin that never touches your cables. Together they cover most of the ground, and the aim is that a new radio on your premises is noticed within hours, not months.

### Why the wired side matters most

A rogue AP is dangerous mainly because of where its cable goes. A rogue plugged into a wall port in a quiet corridor lands on whatever VLAN that port belongs to, and if it is the staff VLAN it hands out access to everything staff can reach. This is why wired controls matter to wireless security. If unused ports are disabled, if ports in public areas require 802.1X, and if each port allows only a limited number of MAC addresses, then a stranger's router simply gets no link. The rogue problem is partly solved before any radio scan runs.

### Responding

Treat a suspected rogue as an incident. Record the BSSID, the time, the signal strength and where you saw it. If it is on your premises, locate it by moving until the signal is strongest, or trace its MAC address to a switch port and disable that port. Remove or secure the device, and then review the DHCP and authentication logs to see whether any user connected to it. If the SSID was a copy of yours, tell staff and have the affected users change any password they typed.

Prevention is layered: strong authentication, PMF, staff who know to report an unexpected Wi-Fi prompt, controlled wired ports and regular scans.

### In practice

- Compare what is in the air with your approved list of BSSIDs. On Linux, list them, then check the output against your inventory:

```bash
nmcli -f BSSID,SSID,CHAN,SIGNAL dev wifi list
```

- Search the output for your own SSID. Any BSSID that is not in the inventory needs investigating, because one SSID from an unknown radio is exactly what an evil twin looks like.
- Look up a suspicious MAC address in the switch's address table, find the port, and shut or lock down that port.
- Only scan your own premises and your own networks. Capturing or interfering with other people's wireless traffic is illegal in most places.

### Common mistakes

- Never looking at the radio space and only monitoring wired devices.
- Treating an unknown AP in range as a neighbour's without checking that the same SSID is not yours.
- Leaving unused wired wall ports active in public areas.
- Having no process for reporting or removing a rogue device.

### Key ideas

- A rogue AP is an unapproved AP attached to your network and bypasses your controls.
- An evil twin copies a real SSID; MITRE ATT&CK lists it as T1557.004.
- Forged deauthentication frames push clients off an AP; PMF defeats them.
- Detect with the controller, WIPS sensors, wired-side checks and walk-throughs.
- Respond by locating the device, removing it and reviewing who connected.

### Key terms

- **Rogue access point**: an unapproved AP attached to your network.
- **Evil twin**: an AP that imitates a legitimate network name.
- **Deauthentication attack**: sending forged disconnect frames.
- **WIPS**: a wireless intrusion prevention system.
- **Handshake**: the exchange that sets up an encrypted Wi-Fi session.

## Lesson 5: Guest networks and wireless monitoring

Visitors need the internet, not your file server. A delivery driver, a client in the meeting room and an auditor with a laptop all expect to get online, and each of them brings a device you know nothing about. A well-built guest network gives them what they need and nothing else, and monitoring tells you when something is not working as designed. This lesson explains how to separate guests, what controls to add, and which logs and alerts matter. By the end you should be able to plan and test a guest network.

### Separation is enforced, not named

A **guest network** is a separate SSID mapped to its own VLAN and its own IP range, with firewall rules that let guest traffic reach the internet and nothing inside the organisation. The last part is the whole point, and it is easy to get wrong. A second SSID called `Guest` that uses the same VLAN as staff is not a guest network: it is the same network with a different label, and a visitor on it can reach the file server. Separation exists only where a router or firewall enforces it, so always check the rules, not the name.

For Lakeside, the plan is: SSID `Guest-WiFi`, VLAN 30, subnet 198.51.100.0/24 (a documentation range; use your own). The firewall allows traffic from VLAN 30 to the internet, denies it to every private range used inside the company, and allows only the DNS and DHCP services guests actually need. Devices on VLAN 30 also must not reach the management interfaces of APs, switches or the firewall.

### Keeping guests apart from each other

**Client isolation** is an AP setting that stops wireless clients on the same SSID from talking to each other. Without it, a visitor's infected laptop can probe the phone of the next visitor. With it, each guest can talk only to the gateway. You do not own or manage guest devices, so you must assume some arrive infected or misconfigured, and they may scan the local range for open file shares or old, unpatched services. Client isolation costs nothing and should be on for every guest SSID. Some vendors call it AP isolation or peer-to-peer blocking, so look for those names in the settings.

### Everyday guest controls

Typical controls are practical rather than elaborate. A **captive portal** is a web page that appears before access is granted, where the visitor accepts the terms of use or enters a voucher code. A time limit on each session, such as four hours, and bandwidth limits stop one guest using the whole link. DNS filtering for known-bad sites reduces risk from visitors' devices and protects your internet address's reputation. Use a passphrase or voucher that changes on a schedule, and never share the staff passphrase "just this once".

Guest traffic should have its own logging, so that if misuse is reported from your internet address you can tell whether it came from the guest segment.

### Other devices that belong apart

The same reasoning covers other devices you cannot trust to be managed: printers, TVs, smart speakers and staff phones on personal devices. Give each type its own segment and allow only the traffic that is needed. A printer must be reachable by staff on its printing port; it does not need to reach the internet or the finance server. The reason is the same as for guests: these devices rarely receive security updates, often ship with weak default passwords, and cannot run protection software. If one is compromised, the segment limits what it can reach. Personal phones that staff bring in follow the same logic, so many organisations give them the guest network or a separate "bring your own device" SSID rather than the staff one, unless the phone is enrolled in device management.

### Monitoring the wireless estate

A design that nobody watches decays. Send AP and controller logs, RADIUS logs and DHCP leases to your SIEM. Then alert on events that mean something:

- many failed 802.1X logins for one account, which can mean password guessing;
- a new BSSID broadcasting one of your SSIDs;
- a spike in deauthentication or disconnect frames, which can mean an attack in progress;
- a guest device trying to reach internal addresses, which means a firewall rule is missing or someone is probing.

Review a short monthly report: new SSIDs, new APs, failed logins and guest usage. Surprises in it are your early warning.

Each alert needs a known response, otherwise it becomes noise. A new BSSID with your SSID sends someone to look for a rogue or evil twin. Repeated failed logins on one account lead to a check with its owner and, if needed, a password reset. A guest probing internal ranges should trigger a look at the firewall rules, because either a rule is missing or a visitor's device is hunting for targets. Writing these responses down next to each alert is what turns a pile of logs into monitoring.

### In practice

- Test the guest network from a guest device. The internet must work and internal addresses must fail. Here the first command tries an internal server and should get no reply, and the second should return the web server's headers:

```bash
ping -c 2 192.0.2.50
curl -I https://www.example.com
```

- Confirm client isolation: from one guest device, try to reach another guest device's address, and expect no reply.
- Record the test, with the date, in the wireless inventory so the next administrator knows the design was verified.

### Common mistakes

- Putting guests on a different SSID but the same network as staff.
- Sharing the staff passphrase "just this once" with a visitor.
- Allowing guests to reach printers and internal DNS.
- Collecting no wireless logs, so there is nothing to look at when something goes wrong.

### Key ideas

- A guest network is a separate VLAN and IP range with firewall rules, not just a separate name.
- Client isolation stops guests attacking each other.
- Portals, time limits, bandwidth limits and filtering keep guest use controlled.
- Unmanaged devices belong on their own segments too.
- Send wireless, RADIUS and DHCP logs to the SIEM and alert on new BSSIDs, failed logins and guests reaching internal addresses.

### Key terms

- **Guest network**: a separate, restricted network for visitors.
- **VLAN**: a virtual network that separates traffic on shared hardware.
- **Client isolation**: a setting that stops wireless clients reaching each other.
- **Captive portal**: a web page visitors pass through before getting access.
- **Wireless monitoring**: collecting and reviewing Wi-Fi logs and alerts.

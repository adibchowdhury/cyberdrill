# Module 25: Wireless Security

Wi-Fi extends the office network through the air, so anyone within radio range can listen to it and try to join it. Defending it means choosing strong security modes, giving each user their own identity, finding access points that should not be there, and keeping visitors away from internal systems. This module covers how Wi-Fi security works, WPA2 and WPA3, 802.1X enterprise authentication, rogue access points, and guest networks with monitoring. It is written for defenders who secure wireless networks they are responsible for.

## Lesson 1: How Wi-Fi security works

A wireless network broadcasts radio signals that every device in range can receive. Security has to be added on top, because the medium itself is shared and open.

### Key ideas
- **Wi-Fi** is the family of IEEE 802.11 standards. Common generations are Wi-Fi 4 (802.11n), Wi-Fi 5 (802.11ac), Wi-Fi 6 and 6E (802.11ax) and Wi-Fi 7 (802.11be). They run on the 2.4 GHz, 5 GHz and, with 6E and later, 6 GHz bands.
- An **access point (AP)** connects wireless clients to the wired network. A **SSID** is the network name clients see. A **BSSID** is the radio identifier (a MAC address) of one AP, so one SSID can have many BSSIDs.
- Security does two jobs. **Authentication** decides who may join. **Encryption** protects the data in the air so a nearby listener cannot read it.
- An **open** network has no encryption at all: anyone in range can read the traffic. Enhanced Open (OWE) adds encryption to open networks without a password, but it does not prove who is on the network.
- Wi-Fi encryption protects only the radio link. Once traffic reaches the AP and the wired network, it is protected only by what the applications use, such as HTTPS.
- Hiding the SSID and filtering MAC addresses are not real security. Both names and MAC addresses are visible in the air and are easily copied.

### In practice
- List the networks your laptop can see, with their security mode and BSSIDs (Windows):

```powershell
netsh wlan show networks mode=bssid
```

- Show the connection you are using, including its authentication and cipher:

```powershell
netsh wlan show interfaces
```

- On Linux, list the networks in range and their security:

```bash
nmcli -f SSID,BSSID,SECURITY,SIGNAL dev wifi list
```

- Build a wireless inventory: every SSID, its security mode, its VLAN and the APs that broadcast it.

### Common mistakes
- Relying on a hidden SSID or a MAC allow list as the main protection.
- Leaving an open network for convenience and putting staff on it.
- Forgetting that signals pass through walls, so the car park and the next building can reach the AP.
- Testing the wireless network of anyone but your own organisation, or without written permission.

### Key terms
- **SSID:** the name of a wireless network.
- **BSSID:** the MAC address of one access point radio.
- **Access point:** a device that connects wireless clients to the wired network.
- **Open network:** a network with no authentication or encryption.
- **OWE:** Opportunistic Wireless Encryption, which encrypts open networks without a password.

## Lesson 2: WPA2, WPA3 and why old modes are unsafe

Wi-Fi security modes have improved over time. Some old modes are broken and must be switched off wherever they still exist.

### Key ideas
- **WEP** is broken and can be cracked in minutes. **WPA** with TKIP was a stop-gap and is deprecated. Neither should run on any network.
- **WPA2** uses AES with CCMP and is still widely deployed. **WPA3** is the current standard.
- **Personal** modes use one shared passphrase, called a pre-shared key (PSK). In WPA2-Personal, an attacker who captures the connection handshake can guess the passphrase offline, at whatever speed their hardware allows. A short or common passphrase falls quickly.
- **WPA3-Personal** replaces the PSK exchange with **SAE** (Simultaneous Authentication of Equals). An attacker can no longer capture a handshake and guess offline; each guess needs a live exchange with the network. WPA3 also gives forward secrecy, so recording traffic today and learning the passphrase later does not reveal old sessions.
- **Protected Management Frames (PMF, 802.11w)** protect management traffic such as disconnect messages. They are required by WPA3 and are the defence against forged deauthentication attacks.
- **Enterprise** modes use 802.1X (next lesson) so each user has their own credentials instead of one shared passphrase. WPA3-Enterprise also has a 192-bit security mode for high-security environments.
- **WPA3 transition mode** accepts both WPA2 and WPA3 clients. It is useful during migration, but a client can still be pushed to the weaker mode, so remove it once every device supports WPA3.
- **WPS** (Wi-Fi Protected Setup) PIN pairing has a design flaw that allows the PIN to be guessed. Disable WPS on every AP.

### In practice
- Choose the strongest mode every device on the SSID can use, in this order: WPA3-Enterprise, WPA2-Enterprise, WPA3-Personal, WPA2-Personal.
- Use a long, random passphrase for any Personal network: at least 15 characters, held in a password manager, and changed when someone who knew it leaves.
- Audit the security mode of every SSID your APs broadcast. Any of these is a finding: open, WEP, WPA or TKIP, WPS on.
- On Linux, confirm what a network advertises:

```bash
nmcli -f SSID,SECURITY dev wifi list | sort -u
```

### Common mistakes
- Keeping WPA2-TKIP or mixed WPA/WPA2 mode "for an old device" instead of replacing or isolating the device.
- Using one short passphrase that everyone knows and that never changes.
- Leaving WPA3 transition mode on forever.
- Turning off PMF because one old client complained.

### Key terms
- **WPA2 / WPA3:** the current Wi-Fi security standards.
- **PSK:** pre-shared key, the shared Wi-Fi passphrase.
- **SAE:** the WPA3 key exchange that resists offline passphrase guessing.
- **PMF:** Protected Management Frames, which stop forged disconnect messages.
- **WPS:** a quick-pairing feature with a weak PIN design; turn it off.

## Lesson 3: 802.1X and enterprise authentication

A shared passphrase cannot tell users apart, cannot be revoked for one person, and is known to everyone who ever had it. 802.1X gives each user or device its own identity.

### Key ideas
- **802.1X** is port-based network access control. It has three roles: the **supplicant** (the client device), the **authenticator** (the AP, or a switch port) and the **authentication server**, normally a **RADIUS** server.
- The AP does not decide. It passes the client's **EAP** (Extensible Authentication Protocol) messages to the RADIUS server and allows traffic only when the server says yes. RADIUS authentication uses UDP 1812 and accounting uses UDP 1813.
- Common EAP methods:
  - **EAP-TLS:** the client and the server both present certificates. It is the strongest option and resists stolen passwords, but needs a way to issue and manage client certificates.
  - **PEAP with MSCHAPv2:** a TLS tunnel protects a username and password. It is easier to deploy but depends on clients checking the server certificate.
  - **EAP-TTLS:** a similar tunnel, common in some environments.
- Clients must **validate the RADIUS server certificate** and be told which server name to trust. If they do not, a fake AP with its own RADIUS server can collect credentials.
- RADIUS can return **VLAN assignments** and other attributes, so a user lands in the right network segment by identity, not by SSID.
- Each AP shares a secret with the RADIUS server. Use long random secrets, one per AP or group, and keep the RADIUS server in a protected network.
- Access is tied to the directory. Disabling a leaver's account removes their Wi-Fi access immediately.

### In practice
- A common design for a Windows environment: APs as RADIUS clients, Network Policy Server (NPS) or another RADIUS server, Active Directory for accounts, and certificates from an internal certificate authority.
- Deploy the settings to clients with a policy, so the trusted CA and server name are set for them. On Windows, wireless network policies in Group Policy do this.
- Test a RADIUS server you own with the FreeRADIUS test tool (test account only, documentation addresses):

```bash
radtest testuser 'TestPassw0rd!' 192.0.2.10 0 'radius-shared-secret'
```

- Read the RADIUS log to see who authenticated and why a login failed, and send those logs to your central log store.

### Common mistakes
- Letting clients accept any server certificate with a "connect anyway" prompt.
- Using the same RADIUS shared secret on every AP for years.
- Running only one RADIUS server, so a failure locks everyone out of Wi-Fi.
- Skipping client-certificate cleanup when a device is lost or retired.

### Key terms
- **802.1X:** the standard that controls access per port or per client.
- **RADIUS:** the protocol and server that approve or deny network logins.
- **EAP:** the framework carrying the login exchange.
- **EAP-TLS:** certificate-based login for both sides.
- **Supplicant:** the client in an 802.1X exchange.

## Lesson 4: Rogue access points and wireless attacks defenders watch for

Wireless attacks need physical closeness, not a network connection, so defenders must watch the radio space as well as the wired side. This lesson explains what to detect and how to stop it.

### Key ideas
- A **rogue access point** is any AP connected to your network that you did not approve. An employee may plug in a cheap router for convenience, or an intruder may hide one in a meeting room. It bypasses your security controls and gives wireless access straight into the wired network.
- An **evil twin** is an AP that copies the SSID of a real network to trick clients into connecting. The attacker can then read or change traffic. It is a form of adversary-in-the-middle (MITRE ATT&CK T1557).
- A **deauthentication attack** sends forged disconnect frames to push clients off the network, often to make them reconnect to an evil twin. PMF stops the forged frames from working.
- A **captured handshake** against a WPA2-Personal network can be guessed offline. Long passphrases, WPA3 and 802.1X reduce this risk.
- Detection sources:
  - **Controller or cloud management** that lists the APs it sees, marks the ones that are not its own, and flags the ones seen on your wired network.
  - **Wireless intrusion prevention (WIPS)** sensors that scan every channel.
  - **Wired-side checks:** unknown devices in switch MAC tables or DHCP logs, and switch port security or 802.1X on wired ports.
  - **Walk-throughs** with a laptop, comparing BSSIDs seen against the approved inventory.
- The defence in layers: strong authentication, PMF, user training to report unexpected prompts, wired-port control, and regular scans.

### In practice
- Compare what is in the air with your approved list of BSSIDs (Linux, with your own approved list):

```bash
nmcli -f BSSID,SSID,CHAN,SIGNAL dev wifi list
```

- Check your own SSID for copies. The same SSID seen from a BSSID that is not in the inventory needs investigating.
- Find a suspicious wired device: look up its MAC address in the switch table and shut or lock down the port.
- Write the response: record the BSSID and location, find and remove the device if it is on your premises, and review whether any user connected to it.
- Only scan in your own premises and only for your own networks. Capturing or interfering with other people's wireless traffic is illegal in most places.

### Common mistakes
- Never looking at the radio space and only monitoring wired devices.
- Treating an unknown AP in range as a neighbour's without checking that the same SSID is not yours.
- Leaving unused wired wall ports active in public areas.
- Having no process for reporting or removing a rogue device.

### Key terms
- **Rogue access point:** an unapproved AP attached to your network.
- **Evil twin:** an AP that imitates a legitimate network name.
- **Deauthentication attack:** sending forged disconnect frames.
- **WIPS:** a wireless intrusion prevention system.
- **Handshake:** the exchange that sets up an encrypted Wi-Fi session.

## Lesson 5: Guest networks and wireless monitoring

Visitors need internet access, not access to your files. A guest network keeps them apart, and monitoring shows when the design is not working.

### Key ideas
- A **guest network** is a separate SSID tied to its own VLAN and IP range, with firewall rules that allow internet access and block everything inside the organisation.
- Separation has to be enforced by the firewall or router, not by the SSID name. A different name on the same VLAN is not a guest network.
- **Client isolation** stops guest devices from talking to each other, which limits the spread of malware between visitors' laptops and phones.
- Typical guest controls: a captive portal with terms of use, a time limit on each session, bandwidth limits, and filtering of known-bad sites. Use a passphrase or voucher that changes regularly.
- Guest traffic should leave through the internet connection with its own logging. Do not let guest devices reach DNS and DHCP servers beyond what they need, and block access to management interfaces.
- **IoT and personal devices** (printers, TVs, phones) belong on their own segments too, with the same logic: allow only what is needed.
- **Monitoring** means collecting AP and controller logs, RADIUS logs and DHCP leases in your SIEM and alerting on useful events: many failed logins for one account, a new BSSID using your SSID, a spike in disconnect frames, or a guest client trying to reach internal addresses.

### In practice
- Plan the guest network:
  - SSID `Guest-WiFi`, VLAN 30, subnet 198.51.100.0/24 (documentation range shown).
  - Firewall rules: allow guest to the internet; deny guest to all private ranges; allow only DNS and DHCP to the services guests need.
  - Client isolation on, and a 4-hour session limit.
- Test it from a guest device: the internet works, and a connection to an internal server address fails.

```bash
ping -c 2 192.0.2.50
curl -I https://www.example.com
```

- Add a report to review monthly: new SSIDs, new APs, failed 802.1X logins, and guest usage.

### Common mistakes
- Putting guests on a different SSID but the same network as staff.
- Sharing the staff passphrase "just this once" with a visitor.
- Allowing guests to reach printers and internal DNS.
- Collecting no wireless logs, so there is nothing to look at when something goes wrong.

### Key terms
- **Guest network:** a separate, restricted network for visitors.
- **VLAN:** a virtual network that separates traffic on shared hardware.
- **Client isolation:** a setting that stops wireless clients reaching each other.
- **Captive portal:** a web page visitors pass through before getting access.
- **Wireless monitoring:** collecting and reviewing Wi-Fi logs and alerts.

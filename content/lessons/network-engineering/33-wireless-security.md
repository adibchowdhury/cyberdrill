# Module 33: Wireless Security

Wi-Fi sends frames through the air, so anyone in range can capture them. Wireless security is what makes those frames unreadable to everyone except the right device, and what proves that device, and the network it joins, are who they claim to be. This module covers the WPA2 and WPA3 standards, the choice between a shared passphrase and per-user sign-in, how 802.1X and RADIUS work, how rogue and evil twin access points are found, and how guest devices are kept apart. Examples use private addresses, invented names and placeholder secrets. Vendor settings differ, so check your vendor's documentation.

## Lesson 1: WPA2 and WPA3

WPA2 and WPA3 are the two security standards in use on modern Wi-Fi. Both encrypt traffic between the client and the access point (AP). They differ in how a key is agreed and in what an attacker can do with a captured connection.

### Key ideas
- **WEP** and original **WPA** (which used TKIP) are broken or deprecated. Never use them. Turn them off wherever a device still offers them.
- **WPA2** is based on IEEE 802.11i. It encrypts with **CCMP**, which uses AES. A client and AP agree on fresh session keys with a **4-way handshake**.
- In **WPA2-Personal**, a shared passphrase of 8 to 63 characters is turned into a key (the **PMK**) by running it, together with the SSID, through a key-derivation function. The 4-way handshake then proves that both sides know the same PMK.
- Because the handshake travels over the air, an attacker can capture it and then guess passphrases **offline**, as fast as their hardware allows, with no further contact with the AP. A long, random passphrase makes this impractical. A short or common one does not.
- In 2017 the **KRACK** attack showed a flaw in the WPA2 4-way handshake that let an attacker force a key to be reused. It was fixed with software updates on clients and APs, so keep both patched.
- **WPA3** (Wi-Fi Alliance, 2018) improves on this. **WPA3-Personal** replaces the passphrase-to-key step with **SAE** (Simultaneous Authentication of Equals), a password-authenticated key exchange. An attacker cannot test guesses offline from a captured exchange, and each session has **forward secrecy**: recording traffic now and learning the password later does not reveal old sessions.
- **WPA3-Enterprise** offers an optional 192-bit security mode for high-security networks.
- **PMF** (Protected Management Frames, IEEE 802.11w) protects management frames such as deauthentication from forging. WPA3 requires it. WPA2 can use it as optional or required.
- **Transition mode** lets WPA2 and WPA3 clients share one SSID. It is useful during a migration, but it keeps the WPA2 weaknesses available to anyone who can use them.
- **OWE** (Opportunistic Wireless Encryption, RFC 8110, sold as **Enhanced Open**) encrypts an open network with no password. It protects against passive capture but does not prove which network you joined.
- Devices that use the 6 GHz band must use WPA3 or OWE. Older devices that only support WPA2 cannot join those SSIDs.

### In practice
Check what a Windows laptop negotiated:

```powershell
netsh wlan show interfaces
```

Look at the `Authentication` and `Cipher` lines. `WPA2-Personal` with `CCMP` is typical for older networks. `WPA3-Personal` with `CCMP` or `GCMP-256` means SAE.

On Linux with NetworkManager, list nearby networks and their security:

```bash
nmcli -f SSID,SECURITY,CHAN dev wifi list
```

On an AP running `hostapd`, WPA3-Personal looks like this (the password is a placeholder):

```text
ssid=Office-Staff
wpa=2
wpa_key_mgmt=SAE
rsn_pairwise=CCMP
ieee80211w=2
sae_password=change-this-long-random-passphrase
```

`ieee80211w=2` makes PMF required. A migration plan is to use transition mode first (`wpa_key_mgmt=WPA-PSK SAE` with `ieee80211w=1`), find out which devices cannot use WPA3, replace or update them, and then move to WPA3 only.

### Common mistakes
- Leaving WPA or TKIP enabled "for old devices", which lowers the security of the whole SSID.
- Using a short or guessable WPA2 passphrase, such as the company name and a year.
- Assuming WPA3 fixes a weak password in WPA2 transition mode. Clients that join with WPA2 are still open to offline guessing.
- Not patching APs and clients, so known handshake flaws stay open.
- Believing an encrypted network is trusted. Encryption protects the radio link, not the devices on it.

### Key terms
- **WPA2**: the long-standing Wi-Fi security standard, using AES-CCMP and a 4-way handshake.
- **WPA3**: the newer standard that adds SAE, required PMF and forward secrecy.
- **SAE**: the key exchange in WPA3-Personal that resists offline password guessing.
- **PMF**: protection for management frames (IEEE 802.11w).
- **OWE**: encryption for an open network with no password.

## Lesson 2: Personal vs Enterprise authentication

Every Wi-Fi security mode is either **Personal** or **Enterprise**. The names describe how a device proves it may join, and the choice decides how you manage access for the life of the network.

### Key ideas
- **Personal** mode uses one **pre-shared key (PSK)**, a passphrase everyone uses. It needs no extra server. It suits a home or a small office.
- **Enterprise** mode uses **802.1X** and a **RADIUS** server. Each user or device signs in with its own credential, such as a username and password or a certificate.
- With a shared passphrase, **you cannot tell users apart**. A leaver who knows the passphrase can still join. To remove them you change the passphrase on every AP and every device.
- Under WPA2-Personal, anyone who knows the passphrase and captures another client's handshake can work out that client's session keys and read its traffic. WPA3-Personal removes this.
- In Enterprise mode every client gets its own keys from its own sign-in, so one user cannot read another's traffic, and one credential can be disabled without touching the rest.
- Enterprise mode also gives you **accounting**: logs of who connected, when and from which AP.
- Enterprise sign-in uses **EAP** (Extensible Authentication Protocol) methods. The common ones are:
  - **PEAP** (with MSCHAPv2): a username and password sent inside a TLS tunnel. It is simple but depends on the client checking the server's certificate.
  - **EAP-TLS**: certificates on both the client and the server, with no passwords. It is the strongest, and it needs a way to issue certificates (a PKI) and to push them to devices.
  - **EAP-TTLS**: a TLS tunnel carrying another inner method.
- Some products offer a middle path called **per-device or per-user PSK**, where each user gets a different passphrase on the same SSID. Names and features differ by vendor.
- Use Personal for guests and for devices that cannot do 802.1X, such as printers and many IoT devices, and put them on their own VLAN.

### In practice
A company with 80 staff has one passphrase, written on a whiteboard. Reading it from a laptop that has already joined is easy for any local administrator:

```powershell
netsh wlan show profile name="Office-Staff" key=clear
```

(This needs an administrator prompt and shows the passphrase under `Key Content`.) That is the weakness of a shared key: every device holds the secret in readable form. Moving staff to Enterprise means each person signs in with their own account, and the secret is no longer on the laptop.

Plan the move in stages:

1. Stand up a RADIUS server and connect it to your user directory.
2. Create a second SSID for staff with WPA2 or WPA3 Enterprise, and test with a few devices.
3. Move users and devices over, using a policy or a management tool to push the profile.
4. Keep the old SSID only for the devices that cannot do 802.1X, on a separate restricted VLAN, then remove it when possible.

### Common mistakes
- Using a PSK for staff because it was quick to set up, and never moving on.
- Choosing PEAP but not telling clients to validate the server certificate, which lets a fake network collect passwords.
- Giving the same Enterprise password to a whole team, which defeats the purpose.
- Putting devices that cannot use 802.1X on the staff VLAN. Give them a restricted VLAN of their own.
- Forgetting to remove a user's account, device certificate or profile when they leave.

### Key terms
- **Personal**: a Wi-Fi mode that uses one shared passphrase.
- **Enterprise**: a Wi-Fi mode that uses 802.1X and RADIUS for per-user sign-in.
- **PSK**: pre-shared key, the shared passphrase.
- **EAP**: the framework that carries sign-in methods in 802.1X.
- **EAP-TLS**: an EAP method that uses certificates on the client and the server.

## Lesson 3: 802.1X and RADIUS for Wi-Fi

802.1X is the standard that controls whether a device may use a network port, wired or wireless, until it has signed in. RADIUS is the protocol that carries the answer from a central server.

### Key ideas
- Three roles take part:
  - The **supplicant** is the client device and its software.
  - The **authenticator** is the AP, or the wireless controller, or on a wired network a switch. It controls access but does not know the credentials.
  - The **authentication server** is a **RADIUS** server. It checks the credentials against a directory or a certificate authority.
- Before sign-in the authenticator allows only authentication traffic. The client speaks **EAP over LAN (EAPOL)** to the AP. The AP wraps the EAP messages in RADIUS and passes them on. Everything else is blocked until the server says yes.
- RADIUS (RFC 2865) uses **UDP port 1812** for authentication and **1813** for accounting. Older equipment may use ports 1645 and 1646.
- The main RADIUS messages are `Access-Request` (from the AP), `Access-Challenge` (the server asks for more), `Access-Accept` and `Access-Reject`. RFC 3579 describes how EAP travels inside RADIUS.
- The AP and the RADIUS server share a **shared secret**. It protects the RADIUS messages between them, so use a long random secret per AP group and keep it out of documents that are widely shared.
- On success the server and the client each derive a master key. The server gives it to the AP, and the AP and client use it in the **4-way handshake** to set up the session encryption keys. That is how each client gets keys of its own.
- The RADIUS `Access-Accept` can include **attributes** that tell the AP what to do with the client. The usual ones assign a VLAN: `Tunnel-Type` = VLAN, `Tunnel-Medium-Type` = 802 and `Tunnel-Private-Group-ID` = the VLAN ID (RFC 3580). One SSID can then place staff, contractors and managed devices into different VLANs.
- Common RADIUS servers are Microsoft **NPS**, **FreeRADIUS** and Cisco **ISE**. A server certificate is needed for PEAP and EAP-TLS, and clients must trust the authority that issued it.
- Plain RADIUS runs over UDP and protects only some fields. **RadSec** (RFC 6614) carries RADIUS over TLS, which is better when it crosses untrusted links.
- Plan for the failure of the RADIUS server. Run at least two, and set the AP or controller to use both. If none can be reached, no new client can sign in.

### In practice
Test the server before you point APs at it. With FreeRADIUS installed, a local test of a test account looks like this (the secret and password are placeholders):

```bash
radtest testuser testpass 127.0.0.1 0 testing123
```

A reply of `Access-Accept` means the user and the shared secret are right. `Access-Reject` means the credentials are wrong.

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

When a user cannot connect, work from the client outward: does the device trust the server's certificate, is the account enabled, is the AP listed as a RADIUS client with the right secret, and does the server log show the request. The RADIUS server's log usually names the reason for a reject.

### Common mistakes
- Using the same shared secret for every AP and the server, or a short one such as `secret`.
- Letting the server certificate expire, so every client suddenly fails.
- Not adding a new AP or controller as a RADIUS client, so its requests are ignored.
- Running a single RADIUS server with no backup.
- Allowing clients to skip the server certificate check, or to accept any certificate, to "make it work".

### Key terms
- **802.1X**: the standard for port-based network access control.
- **Supplicant**: the client that wants access.
- **Authenticator**: the device that enforces access, such as an AP.
- **RADIUS**: the protocol that carries authentication and accounting to a central server.
- **Shared secret**: the key an AP and a RADIUS server share to protect their messages.

## Lesson 4: Rogue and evil twin access points

Your own APs are not the only ones in range. A rogue AP is one you did not authorise, and an evil twin is one built to copy yours.

### Key ideas
- A **rogue AP** is any AP on or near your network that the organisation did not approve. Two kinds matter:
  - A **neighbour's AP** or a personal hotspot. It is visible but not connected to your wired network. It is mostly a source of interference.
  - An AP plugged into your wired network, often by a well-meaning employee with a cheap router. It can bypass your controls and give anyone in range a way in.
- An **evil twin** is an AP set up by an attacker with the same SSID as a real network (and often the same security type). Clients that see a stronger signal may connect to it, and the attacker can watch or alter traffic or collect credentials.
- An evil twin is much harder against Enterprise networks that check the server certificate. A client that validates the RADIUS server's certificate will not send credentials to an AP that cannot present it.
- A **deauthentication** attack sends forged management frames to knock clients off the real AP so they reconnect, possibly to the twin. **PMF** (Lesson 1) protects against forged deauthentication.
- **Detection**: controllers and APs scan the air. An AP in monitor mode, or a dedicated sensor, spends all its time listening. A **wireless intrusion prevention system (WIPS)** compares what it hears with a list of your approved APs (their BSSIDs, MAC addresses) and classifies the rest as neighbour, unknown or rogue. A rogue is more serious when its MAC address appears on your wired network.
- **Containment**: some systems can send deauthentication frames to a rogue's clients to push them away. This interferes with other people's networks and is restricted or illegal in many places, so get approval from your policy owner and legal team before turning it on. Tracing the device's wired port and disabling it is the safer response.
- **Prevention on the wired side**: use 802.1X on access ports, **port security** and disable unused ports, so a rogue AP cannot simply be plugged into a wall socket.
- Train staff: ask them to request an AP through IT, and to report an unknown Wi-Fi name that looks like the company's.

### In practice
On a Cisco AireOS controller, the rogue list is available from the command line (Catalyst 9800 controllers use `show wireless wps rogue ap summary`; check your software version):

```text
(Cisco Controller) > show rogue ap summary
```

Use the output to find the BSSID, the SSID, the channel, the strongest signal and which AP heard it. A rogue with a strong signal on the same floor as an AP is worth walking to. To check whether it is on your wired network, search your switches for its MAC address:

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

### Key terms
- **Rogue AP**: an AP the organisation did not authorise.
- **Evil twin**: a malicious AP that copies a real SSID.
- **WIPS**: a system that detects and reports wireless attacks and rogue devices.
- **BSSID**: the MAC address of one AP radio, which identifies it uniquely.
- **Deauthentication attack**: forged frames that disconnect clients from an AP.

## Lesson 5: Guest isolation

Guests need the internet, and nothing else. Isolation makes sure a guest device cannot reach staff systems, other guests or your management network.

### Key ideas
- Isolation works in layers, and each layer catches what the one before misses:
  1. **Separate SSID** for guests.
  2. **Separate VLAN and subnet**, so guest traffic is never on the staff network.
  3. **Firewall rules** at the router or firewall: allow DHCP, DNS and the internet, and deny the private ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16).
  4. **Client isolation** (peer-to-peer blocking) on the AP or controller, so guests cannot reach each other.
- The guest VLAN should reach the AP and controller only for the traffic needed to run Wi-Fi. Guests must not reach the AP's management address, which is another reason management lives on its own VLAN.
- Do not let a guest rely on the staff DNS server. Use a public resolver or a filtered one on the guest side, so internal names are not exposed.
- Secure the guest SSID itself. An open SSID is unencrypted, so anyone nearby can read a guest's traffic. Use **OWE (Enhanced Open)** where devices support it, or a WPA2 or WPA3 Personal passphrase that you rotate. A captive portal shown after joining controls access, but it does not encrypt anything.
- IPv6 needs the same treatment. If guests get IPv6 addresses, the firewall rules must cover IPv6, or a gap appears in your isolation.
- Isolation also means limits: a rate limit per client, a short session length and logging, within the law and your policy.
- Keep devices that must be reachable on the guest network, such as a shared presentation display, on a separate, tightly controlled VLAN instead of weakening guest rules.
- **Test it** after every change. Isolation that was never tested is only a belief.

### In practice
From a laptop joined to the guest SSID (guest VLAN 30, 10.20.30.0/24), check that internal addresses are unreachable and the internet works:

```powershell
Test-NetConnection 10.20.10.5 -Port 445
Test-NetConnection 10.20.99.2 -Port 22
Test-NetConnection example.com -Port 443
```

The first two (a staff file server and an AP management address) must fail and the last must succeed. Then check peer isolation. Join a second device to the guest SSID and try to reach the first one:

```powershell
ping 10.20.30.55
```

With client isolation on, the ping gets no reply. Document the result with the date and the device you tested from, and repeat the test whenever the firewall or controller changes.

If the first test succeeds, look at the firewall's rule order. A deny rule below an allow-all is never reached.

### Common mistakes
- Relying on a different password to protect staff systems instead of a separate VLAN and firewall rules.
- Turning on the captive portal and assuming guests are now isolated.
- Forgetting client isolation, so a guest's laptop can be scanned by another guest.
- Leaving the AP management address reachable from the guest VLAN.
- Writing IPv4 rules and ignoring IPv6.

### Key terms
- **Guest isolation**: keeping guest devices away from internal systems and from each other.
- **Client isolation**: blocking wireless clients from sending traffic to each other.
- **Captive portal**: a web page guests must complete before they get access.
- **Enhanced Open (OWE)**: encryption for an open Wi-Fi network without a password.
- **Management VLAN**: a separate VLAN for managing APs, switches and controllers.

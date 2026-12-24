# Module 39: Wireless Troubleshooting

"The Wi-Fi is broken" is one of the least useful tickets a network engineer receives, because it can mean a dead radio in one laptop, a bad channel plan, a failing roam, or a wired problem behind the access point (AP). This module gives you a method for narrowing the problem down, then covers the four wireless faults you will meet most: roaming failures, client and driver problems, interference and co-channel contention, and slow performance that needs measuring. Commands differ between operating systems and vendors, so the examples show common ones and you should check your own controller's documentation. Examples use invented sites and private or documentation addresses.

## Lesson 1: A wireless troubleshooting method

A user tells you the Wi-Fi is slow. You could reboot the AP, change a channel, update a driver or blame the internet link, and any of those might seem to help for a day. Guessing is slow in wireless because the radio changes from minute to minute, so a fix that coincided with a quiet afternoon looks like a cure. A short, repeatable method replaces guessing. By the end of this lesson you should be able to turn a vague complaint into a defined problem, decide from its scope where to look, and find the exact stage of the connection that fails.

### Define the problem before touching anything

Start by asking three questions. Who is affected: one user, one kind of device, one area of the building, or everybody? What do they see: the network will not connect, it connects but nothing loads, it is slow, or it drops? And when does it happen: since a certain date, at a certain time of day, or only in one place? A report that says "only on the second floor, only since Monday, only for laptops" has already ruled out most of the network.

The answers give the **scope**, and scope tells you where to look. One client with a problem points at the client: its driver, its saved settings or its radio. Many clients in one place point at the AP serving that place, its channel or its coverage. Many clients everywhere point at something they all share: the DHCP server that hands out addresses, DNS that resolves names, the RADIUS server that checks sign-ins on enterprise networks, or the wired uplink out of the building. Deciding the scope first stops you from spending an hour on an AP when the DHCP scope ran out of addresses.

Throughout this lesson a running example is a ticket from meeting room 2: video calls freeze, four people have the problem, all in the same room, and every other room is fine. Four people in one place with different devices already suggests the AP or the radio environment in that room, not the four laptops.

### Follow the connection in order

A wireless client has to pass through a fixed series of stages before it can use the network. It scans to find the network. It **associates**, which means joining the AP's network at Layer 2. It authenticates, using either a shared passphrase or an individual sign-in checked by a RADIUS server. It then obtains an IP address, usually from DHCP, and finally it reaches services such as DNS and the internet. Each stage depends on the one before, so the fault lies at the first stage that does not work.

This turns a blur into a short list of questions. If the client never sees the network, look at the radio, the band or whether the SSID is hidden. If it sees the network but association fails, look at security settings and AP capacity. If association works and authentication fails, the cause is a wrong password, a certificate problem or the RADIUS server. If it authenticates but ends up with no address, DHCP or the VLAN is at fault. If it has an address but cannot reach anything, check the gateway, DNS and the wired path. The same idea tells you to separate wireless from wired: if a laptop plugged into the same VLAN has the same fault, the radio is innocent, and if the AP's own switch port shows errors or the wrong VLAN, fix that first.

### Look from both sides and compare

The client and the network each see part of the truth. The client reports what it sees: the AP it joined, its signal and its data rate. The controller or AP reports the client's signal as received, how many frames had to be repeated, the state the client is in, and often the **reason code** for a disconnect, a number or message saying why the client was refused or removed. A difference between the two views is a clue. If the laptop reports a strong signal but the AP hears it weakly, the laptop's transmitter is the weak side, which is common for phones.

Comparisons find the rest. Try a second device in the same place, the same device in another room, and another SSID or band. Whichever comparison behaves differently shows you where the fault is. Throughout, change one thing at a time and write it down. If you change the channel, the power and the driver in one go and the fault disappears, you do not know which change helped, and you cannot be sure it will not come back.

### In practice

Start on the client. On Windows, this shows the AP the laptop is connected to, its signal, channel and rates:

```powershell
netsh wlan show interfaces
```

Read `SSID`, `BSSID` (the radio MAC address of the AP), `Radio type`, `Channel`, `Receive rate`, `Transmit rate` and `Signal`. The `Signal` figure is a percentage, not dBm; use it as a rough guide only.

Next, check whether the client got an address and can reach the gateway:

```powershell
ipconfig
ping 192.168.20.1
```

An address starting with `169.254.` means the client associated but got no answer from DHCP. That moves the problem from the radio to DHCP or the VLAN. A good address and a failed ping to the gateway points at the VLAN or the wired side.

On the controller, look at the client. On a Cisco Catalyst 9800 controller:

```text
show wireless client summary
show wireless client mac-address aaaa.bbbb.cccc detail
```

The detail output shows the client's state, the AP and radio it uses, its policy profile and its mobility state. For the reasons clients were removed, Cisco's troubleshooting guide points to `show wireless stats client delete reasons`. Controllers from other vendors have equivalents.

A simple record of the meeting room ticket:

```text
Ticket: video calls freeze in meeting room 2
Scope: 4 users, same room, all devices; other rooms fine
Stage that fails: connected, address OK, but heavy retries
Next: check AP in room 2 for channel and utilization (lesson 4)
```

### Common mistakes

- Starting with a fix (reboot the AP, change the channel) before you know the scope.
- Trusting the signal-bar icon. Bars say nothing about noise, retries or data rate.
- Testing only from the engineer's own laptop, which is often newer and stronger than the devices that are failing.
- Changing several settings at once, so a recovery cannot be explained and the fault returns.
- Blaming Wi-Fi when the AP's wired port, VLAN or DHCP scope is the real problem.

### Key ideas

- Define who, what and when first; the scope (one client, one area, everyone) tells you where to look.
- A client passes scan, association, authentication, addressing and service access in order; the first stage that fails is the fault.
- Rule wireless in or out by testing a wired device on the same VLAN.
- Compare the client's view with the controller's view, and use reason codes.
- Change one thing at a time, and compare against a known good device or place.

### Key terms

- **BSSID**: the MAC address of one AP radio for one SSID, which identifies exactly which AP a client is using.
- **Association**: the step where a client joins an AP's network at layer 2.
- **Reason code**: a number or text, sent in a disconnect or logged by a controller, that says why a client was removed or refused.
- **Scope**: how many users, devices and places are affected by a problem.
- **APIPA address**: a `169.254.x.x` address a Windows client gives itself when DHCP does not answer.

## Lesson 2: Roaming problems

Picture a nurse walking down a hospital corridor on a voice call. The handset must leave the first AP and join the next without the call breaking. That hand-over is **roaming**, and when it fails the symptom is a call that freezes or drops at the same spot every time. This lesson explains who decides when to roam, why some devices hold on to a poor AP, how the fast-roaming standards shorten the hand-over, and how to test a roam properly.

{{visual:wifi-roaming-80211r}}

### Who decides to roam

The most important fact is that the client decides, not the network. APs and controllers can give advice, but the device chooses when to leave an AP and which AP to join. Every device and driver has its own thresholds, so one phone model roams neatly while another, on the same network, clings to the old AP. That is why a test with the engineer's laptop proves little about the handsets that fail.

A client that holds on to a distant AP with a weak signal, long after a much better one is available, is called a **sticky client**. It usually comes from two things together: a client that only starts looking for a new AP when its signal is very low, and APs set to high power, so the old AP still sounds acceptable to the client. A power mismatch makes it worse: if the AP shouts much louder than the handset can answer, the handset hears a strong AP and sees no reason to leave, while the AP can barely hear the handset's replies. This is why turning power up to "improve roaming" backfires: bigger cells make clients stick for longer.

### What happens during a roam

A roam is a short sequence. The client picks a new AP and sends it a reassociation request, then has to set up its security keys again so that it can encrypt traffic with the new AP. On a home-style network with a shared passphrase, that takes little time. On an enterprise network using 802.1X, which checks each user individually against a RADIUS server, a full new sign-in during the roam can take long enough to drop a voice call, and the speed of the RADIUS server becomes part of the roaming time.

Three standards exist to shorten the gap. **802.11k** lets the AP give the client a list of nearby APs, a neighbour report, so the client does not need to scan every channel to find the next one. **802.11v** lets the network suggest that a client move to a better AP, which helps with sticky clients, although the client may still ignore the suggestion. **802.11r**, Fast BSS Transition, lets the client set up its keys with the next AP before it moves, so the hand-over takes milliseconds. Watch the diagram for that last point: with 802.11r the key set-up is done in advance rather than after the move. Related methods such as key caching give a smaller improvement without 802.11r.

Support is uneven. Some older clients mishandle 802.11r and fail to connect at all when it is switched on. Many controllers have a mixed or adaptive mode that serves both kinds of client, and the sensible approach is to follow your vendor's advice and test with the devices you really have.

### Problems that are not about the radio

Roaming can fail at Layer 3 even if the radio hand-over is perfect. If the new AP puts the client in a different VLAN or subnet, the client's IP address is no longer valid and its sessions break. The same SSID should therefore map to the same VLAN everywhere a user can walk, or the controller must tunnel the client back to its original network, which is often called a mobility or anchor design. Two other causes produce the same symptom. Coverage gaps and too little overlap between cells mean the client loses the first AP before it can hear the second. And if the APs differ in SSID or security settings, the client treats them as separate networks and will not roam between them at all.

### How to test a roam properly

A roam is hard to judge from a desk, so test it the way the user lives it. Pick a real device, preferably the model that complains, and start something that shows interruptions, such as a call or a continuous ping to the gateway. Walk the real route at walking pace, and note where the client changes AP and how many seconds the call freezes. Then repeat after each change. A roam that takes a second to break a ping might be harmless for web browsing and still be unusable for a voice call, so judge it with the application that matters. If the same spot fails every time, look at the overlap and power of the two APs there. If it fails at random spots, look at the client's thresholds and at the security method.

### In practice

Watch a roam from the client side. On Windows, run this repeatedly while walking, or log it, and see when the `BSSID` changes and what the signal was:

```powershell
netsh wlan show interfaces
```

Windows can also build a report of recent connections and disconnects with their reasons:

```powershell
netsh wlan show wlanreport
```

This writes an HTML report to `C:\ProgramData\Microsoft\Windows\WlanReport\`. On the controller, view the client's current AP and its mobility state:

```text
show wireless client mac-address aaaa.bbbb.cccc detail
```

A worked example for a ticket where calls drop between two rooms:

```text
Observation: handset stays on AP-Room1 at -78 dBm while standing
             next to AP-Room2 (-52 dBm from the controller view)
Cause:       AP-Room1 transmits at its highest power, the handset's roam
             threshold is low, 802.11k/v are off
Fix:         lower AP power so cells are smaller, enable 802.11k and 802.11v,
             test 802.11r with the handset model, confirm both APs share one VLAN
Check:       walk the route again and confirm the BSSID changes near the door
```

Always test a change by walking the real route with the real device while a call or a continuous ping is running:

```powershell
ping -t 192.168.20.1
```

The `-t` option keeps pinging until you stop it. Count the lost replies at each roam. A well-tuned network typically loses few or none.

### Common mistakes

- Turning AP power up to improve roaming. Bigger cells make clients stick longer.
- Enabling 802.11r network-wide without testing, then finding that some older devices cannot connect.
- Mapping the same SSID to different VLANs on different floors.
- Testing roaming with a laptop when the problem is a handset or scanner with a different roaming algorithm.
- Forgetting that 802.1X re-authentication time depends on the RADIUS server, which can be the slow part of a roam.

### Key ideas

- The client decides when and where to roam; the network can only help.
- Sticky clients, caused by low client thresholds and over-powered APs, stay on a weak AP.
- A roam needs reassociation and new keys; 802.1X without fast roaming can be slow enough to break calls.
- 802.11k, 802.11v and 802.11r give a neighbour list, a suggested move and fast key set-up, and need testing with real devices.
- The same SSID needs the same VLAN everywhere, or a mobility design, and cells need enough overlap.

### Key terms

- **Roaming**: a client moving from one AP to another without changing network.
- **Sticky client**: a client that stays on a poor AP when a better one is in range.
- **802.11k / 802.11v / 802.11r**: standards for neighbor lists, network-suggested moves and fast key setup during a roam.
- **Reassociation**: the request a client sends to a new AP when it roams.
- **Mobility / anchor**: a controller feature that keeps a roaming client's IP address by tunnelling it back to its original network.

## Lesson 3: Client and driver issues

Many wireless tickets are about one device, and the cause is on that device. A laptop's Wi-Fi adapter is usually weaker and less configurable than an AP, and it runs software, a driver, written by its maker. Checking the client first can save you from changing a network that was never at fault. This lesson covers the common client-side causes, how to prove that a problem belongs to one device, and the commands that show what the adapter is doing.

### Proving that it is one device

The quickest test is to try a second device in the same spot. If a second device connects and works normally, the first device or its settings are at fault. If both fail, look at the network. This single comparison, from Lesson 1, saves a great deal of effort, so make it your first step for a ticket from one person.

When the fault is on the device, there are three families of cause: the software that drives the adapter, what the adapter is able to do, and what the device has saved about the network.

### Drivers, power saving and hardware limits

The **driver** is the software that lets the operating system control the Wi-Fi adapter. A buggy or outdated one can cause dropped connections, failed roams, poor speeds, or a device that will not see 5 GHz networks. Updating the driver, or sometimes rolling back a recent update, is a normal step. Get drivers from the device maker or the operating system vendor, not from a download site that merely looks helpful.

**Power saving** is another cause. To save battery, an operating system lets the adapter sleep between transmissions, and aggressive settings can cause delays, missed packets or drops, especially on laptops and phones. If a problem appears only on battery, look here.

The adapter also has fixed limits. It may support only 2.4 GHz, only one **spatial stream** (one of the parallel data paths between antennas, where more streams mean higher speed), an older standard, or not WPA3. The AP deals with it according to what it supports, so a legacy device may connect but slowly, and a network that demands 5 GHz or WPA3 will simply not let it join. Simple things matter too: airplane mode, a hardware Wi-Fi switch or a disabled adapter are still common causes, and Linux can block a radio in software or hardware.

### What the device has saved

A device keeps a **profile**, the saved settings for each network. Profiles go stale. A wrong passphrase saved after the password changed makes the device retry again and again, and on an 802.1X network a changed account password in the profile can repeatedly fail and even lock the account in the directory. Forgetting the network and reconnecting often clears the problem.

Certificates add another trap. On an 802.1X network the client checks the server's certificate and the server may check the client's, and both depend on dates. A client with the wrong date or time sees a perfectly good certificate as expired or not yet valid, and authentication fails for a reason that has nothing to do with Wi-Fi. Finally, if the device associates but has no IP address, the problem lies after association: DHCP is not answering, the scope is full, the VLAN is wrong, or the device has a static address from another network.

### Working out whether it is the device or the network

Put the clues together in order. Suppose a sales laptop drops off Wi-Fi every few minutes, but colleagues sitting beside it are fine. The comparison says the laptop is at fault, so look at it. Does it drop only on battery? That suggests power saving. Does it drop after waking from sleep? That suggests a driver that does not resume cleanly. Does it drop only when it roams? Compare its driver date with the other laptops, because a model with an old driver often misbehaves in just this way. If an update fixes it for that model, the same update is likely to help every machine of that type, which is why it is worth recording the driver version in your notes.

A device that cannot join at all gives different clues. If the adapter does not list the band or security mode the network requires, no setting will help, and the network or the device has to change. If the network is listed but authentication fails, check the saved password, the date and time, and the certificate, in that order, before you suspect the RADIUS server. If it joins but gets no address, the same device on another SSID will tell you whether the fault is the device or the VLAN.

### In practice

On Windows, view the adapter and driver details:

```powershell
netsh wlan show drivers
Get-NetAdapter -Name "Wi-Fi" | Format-List Name, Status, DriverVersion, DriverDate
```

`netsh wlan show drivers` lists the supported radio types and security modes, which explains why a device cannot use a certain band or standard. `Get-NetAdapter` shows whether the adapter is up and which driver version and date it uses. Remove a stale profile and reconnect:

```powershell
netsh wlan show profiles
netsh wlan delete profile name="Office-WiFi"
```

Renew the address and flush old DNS data if the client connects but cannot reach anything:

```powershell
ipconfig /release
ipconfig /renew
ipconfig /flushdns
```

`/release` gives up the current address, `/renew` asks DHCP for a new one and `/flushdns` clears the cached name lookups.

On Linux, check whether the radio is blocked, then the link and nearby networks:

```bash
rfkill list
nmcli device wifi list
iw dev wlan0 link
```

`rfkill list` shows whether Wi-Fi is soft-blocked (a software setting) or hard-blocked (a physical switch). `nmcli device wifi list` shows nearby networks with their channel, rate and signal, and `iw dev wlan0 link` shows the AP the adapter is connected to and its signal.

A sample triage for a laptop that connects to Wi-Fi but only on 2.4 GHz:

```text
Check: netsh wlan show drivers  -> radio types supported lists 802.11n only
Cause: very old adapter, no 5 GHz support
Fix:   replace the adapter, or use a USB dual-band adapter; document it
```

### Common mistakes

- Rebooting the AP for a problem that belongs to one laptop.
- Updating a driver from an unofficial site instead of the device maker or the operating system vendor.
- Ignoring the date and time on a client that fails 802.1X authentication.
- Leaving old profiles with a wrong saved password, so the client keeps retrying and may lock a directory account.
- Assuming every device supports the newest security mode or the 5 GHz band.

### Key ideas

- Try a second device in the same place first; if it works, the first device is at fault.
- Drivers, power saving and hardware limits explain drops, missing bands and slow links.
- Stale profiles, wrong saved passwords and wrong clocks stop authentication.
- No address after association points to DHCP, the VLAN or a static address.
- Airplane mode, hardware switches and radio blocks are simple but common.

### Key terms

- **Driver**: the software that lets the operating system control the Wi-Fi adapter.
- **Profile**: the saved settings for one wireless network on a client.
- **Soft block / hard block**: a radio disabled by software or by a physical switch.
- **Spatial stream**: one of the parallel data paths between antennas; more streams can mean higher speed.
- **Power save**: a mode where the adapter sleeps between transmissions to save battery.

## Lesson 4: Interference and co-channel contention

Wi-Fi shares radio spectrum that anyone may use without a licence. That is why it is cheap and everywhere, and also why other transmitters can spoil it. When the meeting room 2 calls freeze, the cause may be the room's own APs, a neighbouring office's network, or a microwave oven. These are different problems with different fixes, and this lesson teaches you to tell them apart. You will need the idea of channels from Module 35: a channel is a slice of the band that an AP and its clients use, and every device on a channel shares it.

{{visual:co-channel-airtime}}

### Contention: a crowded channel, not a noisy one

Wi-Fi is polite. Before a device transmits, it listens, and if the channel is busy it waits its turn. When several APs and their clients are on the same channel and can hear each other, they all take turns in this way. This is **co-channel contention**. Nothing is corrupted, but each device's share of airtime shrinks as more devices join the queue. The result is a slow network where every signal looks strong, which confuses people who expect strong signal to mean good performance. Look at the diagram to see how adding APs on the same channel divides the same time between more users.

The fix is to use different channels for APs that can hear each other, to have fewer APs where there are too many, or to lower power so the cells are smaller and fewer neighbours hear each other. Removing unused SSIDs also helps, because each SSID on an AP sends its own regular management frames, and many SSIDs waste airtime even when nobody is using them.

### Overlapping channels: corruption, not politeness

On the 2.4 GHz band, channels are only 5 MHz apart but a 20 MHz-wide channel is four times that wide, so most channels overlap their neighbours. Only channels 1, 6 and 11 (at 20 MHz, in most regions) do not overlap. If one AP uses channel 3 and another uses channel 6, they cannot hear each other clearly enough to take turns, and their transmissions damage each other. That is **adjacent-channel interference**, and it is worse than sharing a channel, because devices that cannot take turns corrupt each other's frames. Hence the rule to use only 1, 6 and 11 on 2.4 GHz.

Channel width adds a trade-off. A wider channel (40, 80 or 160 MHz) gives a higher peak speed but leaves fewer separate channels, so more APs end up sharing them. In a dense site, 20 or 40 MHz is often better than the largest width. Moving capable devices to 5 GHz or 6 GHz, which have more room, relieves a crowded 2.4 GHz band.

### Noise from things that are not Wi-Fi

Other equipment uses the same radio band: microwave ovens, Bluetooth devices, cordless phones, baby monitors, wireless cameras and faulty electrical equipment. These do not follow Wi-Fi's polite rules. They raise the **noise floor**, the background radio energy that a signal must stand above, and they corrupt frames. The 2.4 GHz band is the most affected.

Part of the 5 GHz band is shared with weather and aviation radar. A rule called **dynamic frequency selection (DFS)** makes an AP leave a channel as soon as it detects radar, so clients lose service for a moment. Frequent unexplained channel changes on DFS channels can mean radar, or a false detection, nearby. Many controllers also use **radio resource management (RRM)** to pick channels and power automatically. It usually works well, but it can choose poorly in awkward layouts and can change a channel at a busy time, so check what it decided.

One further setting is worth knowing about: the **data rate** set. Management frames and the slowest permitted rates take far longer on the air than fast ones, because the same frame is sent more slowly. If an AP allows very low rates, a distant client can join and then consume a large share of airtime for little data, slowing everyone nearby. Disabling the lowest rates makes distant clients roam to a closer AP instead, and frees airtime for the rest.

### Telling them apart

The symptoms overlap, so look at numbers. High **channel utilization**, the share of time the channel is busy, with a high **retry rate**, the share of frames that had to be sent again, and low data rates, points to contention or noise. Slowness that comes and goes with the time of day, or with someone using a nearby device, points to non-Wi-Fi interference. A normal Wi-Fi scan only shows Wi-Fi networks, so to find non-Wi-Fi sources you need a spectrum analyzer, a tool that shows raw radio energy across the band.

### In practice

List the APs a client can hear, with channel and signal. On Linux:

```bash
nmcli -f SSID,CHAN,RATE,SIGNAL device wifi list
```

On Windows:

```powershell
netsh wlan show networks mode=bssid
```

If six APs share channel 6 at similar signal strengths in the same room, you have co-channel contention. On the controller, list each 5 GHz radio's channel and transmit power, then check channel utilization and client counts:

```text
show ap dot11 5ghz summary
show ap dot11 5ghz load-info
```

Look for APs on the same channel close together and for high channel utilization with few clients. Per-AP retry figures are not in these commands, so read retries from the client side or from a capture (Lesson 6). The usual fixes, in order:

```text
1. Remove unused SSIDs and turn off the lowest data rates.
2. Use 1/6/11 only on 2.4 GHz, and prefer 5/6 GHz for capable clients.
3. Reduce channel width (80 -> 40 MHz) where APs are dense.
4. Lower AP power so neighbours share a channel less often.
5. For non-Wi-Fi sources, use a spectrum analyzer, find the device, and
   move it, replace it or move the AP.
```

A worked case: staff report that Wi-Fi in a kitchen is slow at lunchtime only. The 2.4 GHz channel shows high noise between 12:00 and 13:00, matching the microwave. Moving the affected clients to 5 GHz solves it, and the AP near the kitchen is moved away from the microwave.

### Common mistakes

- Treating all slowness as "interference" when it is contention between your own APs.
- Using a custom 2.4 GHz channel plan instead of 1, 6 and 11.
- Setting 80 MHz channels everywhere in a dense building because the speed rating is higher.
- Trying to find a non-Wi-Fi source with a tool that only sees Wi-Fi networks.
- Letting automatic channel and power settings run without ever checking what they picked.

### Key ideas

- Contention is devices on one channel taking turns; it cuts airtime but does not corrupt frames.
- Overlapping channels do corrupt frames, so use 1, 6 and 11 on 2.4 GHz.
- Wider channels give speed but fewer separate channels, so use narrower ones in dense sites.
- Non-Wi-Fi sources raise the noise floor and need a spectrum analyzer to find.
- DFS can move an AP off a channel when it detects radar, and automatic settings should be checked.

### Key terms

- **Co-channel contention**: APs and clients on the same channel sharing its airtime.
- **Adjacent-channel interference**: damage caused by partly overlapping channels.
- **Noise floor**: the background radio energy level, in dBm, that a signal must stand above.
- **Retry rate**: the share of frames that had to be sent again.
- **DFS**: a 5 GHz rule that makes an AP leave a channel when it detects radar.
- **Channel utilization**: the share of time a channel is busy.
- **Spectrum analyzer**: a tool that shows radio energy across a band, including sources that are not Wi-Fi.

## Lesson 5: Measure wireless performance

"Slow Wi-Fi" is a feeling until someone measures it. A measurement tells you whether the fault is the wireless link, the wired network or the service, and it gives you numbers to compare after a fix. This lesson explains which numbers matter, why link speed is not real speed, and how to run a controlled test with ordinary tools. Keep meeting room 2 in mind: calls freeze while other rooms are fine, so you want to measure that room against a healthy one.

### Which numbers matter

Several figures describe a wireless connection. Signal strength in dBm and the signal-to-noise ratio (SNR) describe the radio link. The negotiated data rate is the speed the radio has agreed to use. Channel utilization and retry rate show how crowded and unreliable the air is. And four numbers describe what the user gets: **throughput**, the amount of data actually moved per second, **latency**, the round-trip time of a packet, **jitter**, how much that latency varies from one packet to the next, and **packet loss**, the share of packets that never arrive.

The link speed shown by a client is the best rate the radio could achieve, not what you will get. Real throughput is far lower, because of protocol overhead, shared airtime and repeated frames. Never quote the link speed to a user as the speed of their connection.

Different work cares about different numbers. A download needs throughput. A voice or video call needs low latency, low jitter and almost no loss. A network can pass a speed test and still make calls choppy, which is exactly the meeting room complaint, so the test must match the problem.

### Isolating the wireless part

A good test removes everything except what you want to measure. A speed test on a website measures the wireless link, the building's wired network, the internet link and the test server together, so it tells you little about Wi-Fi. A better approach is to test from a wireless client to a server on the same wired network, and then repeat the same test from a wired client. If the wired test is also slow, the wireless link is not the main cause.

The tool for this is **iperf3**, which measures raw throughput between two hosts. One host runs it as a server and the other as a client, so the result depends on nothing but the path between them. Run the test from several places and from the weakest type of device, at the time of day users complain about. A single test at a quiet time with the engineer's own laptop proves very little. Watch the retry rate and the data rate during the test too: a fast result with a high retry rate will not hold up when more people arrive.

### Reading the results

Interpret the numbers together rather than one at a time. Suppose the iperf3 download is low, the signal is a healthy -58 dBm and the retry rate is high. A strong signal with many retries points to interference or contention, not distance, and Lesson 4 tells you where to look next. If instead the signal is -80 dBm and the data rate is low, the client is too far away, and the answer is coverage. If throughput is low while the signal, rate and retries all look fine, the radio is probably not the problem, and the wired test from the same server tells you whether the bottleneck is in the network behind the AP.

Ping gives a second view. A long ping that shows a steady 3 ms with no loss describes a healthy link. A ping whose minimum is 3 ms but whose maximum swings to 400 ms, with occasional lost replies, describes a link where frames are being retried or the client is scanning or roaming. That variation is the jitter that makes calls stutter even when a download looks fine. Run the ping for a long enough time, a hundred replies or more, to catch a problem that happens only now and then.

### Keep a baseline

Measurements are only useful next to something else. A **baseline** is a set of results taken when the network is healthy: signal, rate, throughput and latency at known places. When a problem appears, you repeat the same tests and the difference shows where to look. After a fix, you repeat them again, which proves that the fix worked, in numbers rather than opinions. Without a baseline, "it feels faster" is all you have. Store the figures with the date, the place and the device used, so that the next engineer can repeat the test exactly.

### In practice

Run a throughput test between a wireless client and a wired server. On the server (here `192.168.10.50`):

```bash
iperf3 -s
```

On the wireless client:

```bash
iperf3 -c 192.168.10.50 -t 30
iperf3 -c 192.168.10.50 -t 30 -R
```

The first command tests upload from the client for 30 seconds; `-R` reverses the direction to test download. `iperf3` listens on TCP port 5201 by default, so the firewall must allow it. Add `-P 4` to run four parallel streams.

Measure latency, loss and jitter-like variation with a long ping while you walk or while the problem happens:

```bash
ping -c 100 192.168.10.1
```

```powershell
ping -n 100 192.168.10.1
```

Read the minimum, average and maximum times and the loss percentage. Large swings between minimum and maximum point to retries, roaming or contention.

On a Cisco 9800, check the AP radios and the client while you test:

```text
show ap dot11 5ghz load-info
show wireless client mac-address aaaa.bbbb.cccc detail
```

Record the result in a table so you can compare after a change:

```text
Location      Device    Signal   Rate     Down     Up      Loss
Room 2, door  Laptop    -58 dBm  866 Mbps 310 Mbps 290 Mbps 0%
Room 2, back  Handset   -72 dBm   72 Mbps  18 Mbps  15 Mbps 3%
After fix     Handset   -62 dBm  144 Mbps  70 Mbps  64 Mbps 0%
```

The figures above are invented, but the shape is typical: the weakest device in the worst spot is the one to fix, and the same test is repeated afterwards.

### Common mistakes

- Using an internet speed test to judge the local wireless link. It also measures the internet connection and the test server.
- Quoting the link rate as the speed.
- Testing once, in a quiet moment, with the engineer's own laptop.
- Not recording a baseline, so no one can say whether a fix helped.
- Running `iperf3` through a firewall that blocks port 5201 and concluding the network is down.

### Key ideas

- Measure signal and SNR, data rate, utilization and retries, plus throughput, latency, jitter and loss.
- Link speed is a ceiling, not the real speed.
- Calls need low latency, jitter and loss; downloads need throughput.
- Test wireless against wired, from several places and devices, at the busy times.
- Keep a baseline so a fix can be proven.

### Key terms

- **Throughput**: the amount of data that actually moves per second.
- **Latency**: the time for a packet to travel to a destination and back.
- **Jitter**: the variation in latency from one packet to the next.
- **Packet loss**: the share of packets that never arrive.
- **Baseline**: a set of measurements from a healthy network, kept for comparison.
- **iperf3**: a tool that measures throughput between two hosts.

## Lesson 6: Read a wireless packet capture

Sometimes signal readings and controller logs cannot explain a fault. A user's handset drops its call in a corridor, the signal looks fine, and the controller says only that the client left. A **packet capture** shows what the client and the AP actually said to each other. A wireless capture records 802.11 frames out of the air, not just the IP packets a wired capture shows, which means it can show the connection steps themselves. This lesson teaches what to capture with, what to look for, and how to read the answer.

### What you need to capture

An ordinary Wi-Fi adapter gives the operating system only the frames addressed to it. To see the conversation between other devices you need an adapter in **monitor mode**, which listens to every frame on a channel, whoever it is for. Some laptops and operating systems cannot do this, so engineers often use a dedicated USB adapter, or an AP set to sniffer mode, which Module 36 introduced.

Two practical limits follow. A capture covers one channel at a time, so you must set the adapter to the channel and width your client and AP use. A capture on channel 36 shows nothing of a client on channel 149, and if the client roams to another channel, your capture goes quiet. And the capture records what the sniffer heard, not what the AP heard, so place the sniffer near the client or AP you are studying.

### The frames that tell the story

Wi-Fi has three kinds of frame. **Management frames** run the network: they discover, join, move and leave it. Control frames manage access to the air. Data frames carry the user's traffic. For connection problems the management frames matter most. A **beacon** is the frame an AP sends regularly to announce its network. Probe requests and responses are used for discovery. Authentication, association, reassociation, disassociation and deauthentication frames show a client joining, moving or being removed.

Those frames carry codes. A response to an association or reassociation request includes a **status code**, defined by the IEEE 802.11 standard: 0 means success and any other number means the AP refused the request. A deauthentication or disassociation frame carries a reason code explaining why the sender ended the connection. Reading these codes against the standard's tables is often the quickest way to find the cause of a failed join or roam.

The capture also holds clues about the quality of the link. Every frame header has a **retry flag**, set when the frame is a repeat because the first copy was not acknowledged. A high share of retries means interference, a weak signal or contention. The **radiotap** header, which the capture software adds to each frame, records the signal strength and data rate it was received at.

### What you cannot read

On a network with encryption, such as WPA2-Personal or WPA3, the contents of data frames are encrypted, so you cannot read the web pages or files. You can still read the frames that set up a connection, such as beacons, probes, authentication and association, because they are sent unencrypted. Disassociation and deauthentication frames are protected only when the network uses protected management frames (PMF, 802.11w), which the Wi-Fi Alliance requires for WPA3 networks, so on those you can see that they were sent but not forge or read them as easily. You can also read the timing and retries. For most troubleshooting the sequence of connection steps and the retries are all you need, and you should not try to read other people's data. Treat captures as sensitive, because they can contain user details, and share them only with approval.

### Putting it together

Take the corridor case. You set a monitor-mode adapter to the channel in use and capture while a colleague walks the route with the handset. You filter for the handset's frames and then for the connection steps. You see the handset send a reassociation request to the second AP, but the response carries a nonzero status code, and the handset then sends a deauthentication frame. The roam failed at the new AP, and the reason is not the radio at all: the AP refused the move, so you now check that AP's security settings and whether the roaming method, such as 802.11r, is configured the same on both. Without the capture, the symptom was only "the call drops in the corridor".

A different capture shows a different story. If the handset sends many frames with the retry flag set, and the radiotap signal reads about -80 dBm, the handset is simply too far from any AP, and the fix is better coverage, not a roaming change.

### In practice

You set a monitor-mode adapter to the channel in use and capture while a colleague walks the same route. In Wireshark you filter on the handset's MAC address, shown here as an invented value:

```text
wlan.addr == aa:bb:cc:dd:ee:ff
```

To see only the connection steps, filter on management frame subtypes. Authentication is subtype 11, association request 0, association response 1, reassociation request 2, reassociation response 3, disassociation 10 and deauthentication 12:

```text
wlan.fc.type_subtype in {0 1 2 3 10 11 12}
```

To look at retries, use:

```text
wlan.fc.retry == 1
```

Compare the share of retried frames with a capture from a healthy moment. Some retries are normal, so the baseline from Lesson 5 is the guide.

### Common mistakes

- Capturing with a normal adapter and concluding that no management frames exist.
- Capturing on the wrong channel and finding nothing.
- Capturing from a laptop far from the client. The capture shows what the sniffer heard, not what the AP heard. Place it close to the client or the AP in question.
- Trying to read encrypted payloads instead of using the management frames and retries.
- Treating every retry as an error. Some retries are normal. Compare the share against a healthy baseline.
- Saving a capture that contains user data and sharing it without approval.

### Key ideas

- A wireless capture needs monitor mode and is tied to one channel at a time.
- Management frames show scanning, joining, moving and leaving; status and reason codes say why a step failed.
- The retry flag and radiotap signal and rate show link quality.
- Data payloads are encrypted, but connection steps and timing are still readable.
- Compare against a healthy capture, and handle captures as sensitive data.

### Key terms

- **Monitor mode**: an adapter mode that captures all frames on a channel, not only those addressed to the device.
- **Management frame**: an 802.11 frame used to discover, join, move or leave a network.
- **Beacon**: a management frame an AP sends regularly to announce its network.
- **Reassociation**: the request a client sends to a new AP while moving.
- **Status code**: a number in a management response that says whether a request succeeded.
- **Retry flag**: a bit in the frame header showing a frame is a retransmission.
- **Radiotap**: a header added by capture software that records radio details such as signal and data rate.

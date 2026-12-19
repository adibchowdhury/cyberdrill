# Module 39: Wireless Troubleshooting

"The Wi-Fi is broken" is one of the least useful tickets a network engineer receives, because it can mean a dead radio in one laptop, a bad channel plan, a failing roam, or a wired problem behind the access point (AP). This module gives you a method for narrowing the problem down, then covers the four wireless faults you will meet most: roaming failures, client and driver problems, interference and co-channel contention, and slow performance that needs measuring. Commands differ between operating systems and vendors, so the examples show common ones and you should check your own controller's documentation. Examples use invented sites and private or documentation addresses.

## Lesson 1: A wireless troubleshooting method

Wireless faults are slow to solve when you guess. A short, repeatable method keeps you from changing three things at once and not knowing which one helped.

### Key ideas
- **Define the problem precisely first.** Ask who is affected (one user, one device type, one area, everyone), what they see (cannot connect, connects with no internet, slow, drops), and when it started or happens. "Only on the second floor, only since Monday, only for laptops" already removes most of the network.
- **Scope decides where to look.** One client points at the client. Many clients in one place point at an AP, its channel or its coverage. Many clients everywhere point at shared services: DHCP, DNS, RADIUS (the authentication server) or the wired uplink.
- **Follow the connection in order.** A wireless client must (1) find the network (scan), (2) associate with an AP, (3) authenticate (a passphrase or 802.1X), (4) get an IP address, then (5) reach services. Find the first stage that fails. Failing at association is a radio or settings problem; failing at authentication is a credential, certificate or RADIUS problem; failing at the IP address is DHCP or a VLAN problem.
- **Separate wireless from wired.** If a wired laptop on the same VLAN also has the problem, the radio is not the cause. If the AP's uplink port shows errors or the wrong VLAN, fix that first.
- **Check both sides.** The client reports what it sees (signal, rate, channel, which AP). The controller or AP reports what it sees (the client's signal, retries, state, and why it was disconnected). Differences between the two are clues.
- **Change one thing at a time**, and write down what you changed. Revert changes that did not help.
- **Compare with a known good.** Try a second device, the same device in another room, and another SSID or band. The comparison that behaves differently shows where the fault is.
- **Use reason codes.** Most controllers record why a client was disconnected or failed (for example an authentication failure, a timeout or a deauthentication). The reason narrows the cause faster than watching signal bars.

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

The detail output shows the client's state, the AP and radio it uses, its signal and SNR, and often the reason for any recent disconnect. Controllers from other vendors have equivalents.

A simple record of one case:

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

### Key terms
- **BSSID**: the MAC address of one AP radio for one SSID, which identifies exactly which AP a client is using.
- **Association**: the step where a client joins an AP's network at layer 2.
- **Reason code**: a number or text, sent in a disconnect or logged by a controller, that says why a client was removed or refused.
- **Scope**: how many users, devices and places are affected by a problem.
- **APIPA address**: a `169.254.x.x` address a Windows client gives itself when DHCP does not answer.

## Lesson 2: Roaming problems

Roaming is what a client does when it moves from one AP to another within the same network. When it fails, the symptom is a call that drops or freezes as someone walks, which is why this module's project is about it.

{{visual:wifi-roaming-80211r}}

### Key ideas
- **The client decides when to roam, not the network.** The AP and controller can help, but the device chooses to leave an AP and which one to join. Different devices and drivers use different thresholds, so one model of phone roams well and another does not on the same network.
- **Sticky clients** hold on to a distant AP with a weak signal long after a much better AP is available. The usual cause is a client that only roams when the signal is very low, combined with APs set to high power so the old one still sounds fine to the client.
- **A roam is a short sequence.** The client sends a reassociation request to the new AP, then must re-establish its security keys. With plain WPA2-Personal that is quick. With WPA2 or WPA3-Enterprise (802.1X), a full re-authentication against a RADIUS server can take long enough to drop a voice call.
- **Fast-roaming standards shorten the gap:**
  - **802.11k** lets the AP give the client a list of nearby APs (a neighbor report), so it does not need to scan every channel.
  - **802.11v** lets the network suggest that a client move to a better AP (BSS transition management).
  - **802.11r** (Fast BSS Transition) lets the client set up its keys with the next AP before it moves, so the handover takes milliseconds. Related methods, such as key caching, give a smaller improvement without 802.11r.
- **Support is uneven.** Some older clients mishandle 802.11r and fail to connect when it is enabled. Many controllers offer an "adaptive" or "mixed" mode that serves both; check what your vendor recommends and test with your real devices.
- **Layer 3 matters.** If the new AP puts the client in a different VLAN or subnet, the client's IP address stops being valid and sessions break. The same SSID should map to the same VLAN everywhere a user can roam, or the controller must tunnel the client back to its original network (often called a mobility or anchor design).
- **Coverage gaps and too little overlap** cause the same symptom: the client loses AP 1 before it can hear AP 2. A design needs enough overlap between neighbouring cells, and the client needs a usable signal from the next AP at the point it decides to move.
- **Power mismatch** makes things worse. If an AP transmits much louder than the clients can answer, the client hears a strong AP and sticks to it, while the AP cannot hear the client's replies.
- **Different SSIDs or security settings** between APs stop roaming entirely: the client treats them as separate networks.

### In practice
Watch a roam from the client side. On Windows, run this repeatedly while walking, or log it, and see when the `BSSID` changes and what the signal was:

```powershell
netsh wlan show interfaces
```

Windows can also build a report of recent connections and disconnects with their reasons:

```powershell
netsh wlan show wlanreport
```

This writes an HTML report to `C:\ProgramData\Microsoft\Windows\WlanReport\`. On the controller, view the client's roaming history and its current AP:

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

Count the lost replies at each roam. A well-tuned network typically loses few or none.

### Common mistakes
- Turning AP power up to improve roaming. Bigger cells make clients stick longer.
- Enabling 802.11r network-wide without testing, then finding that some older devices cannot connect.
- Mapping the same SSID to different VLANs on different floors.
- Testing roaming with a laptop when the problem is a handset or scanner with a different roaming algorithm.
- Forgetting that 802.1X re-authentication time depends on the RADIUS server, which can be the slow part of a roam.

### Key terms
- **Roaming**: a client moving from one AP to another without changing network.
- **Sticky client**: a client that stays on a poor AP when a better one is in range.
- **802.11k / 802.11v / 802.11r**: standards for neighbor lists, network-suggested moves and fast key setup during a roam.
- **Reassociation**: the request a client sends to a new AP when it roams.
- **Mobility / anchor**: a controller feature that keeps a roaming client's IP address by tunnelling it back to its original network.

## Lesson 3: Client and driver issues

A lot of wireless tickets are one device, and the cause is on that device. Because the client's radio is usually weaker and less configurable than an AP, it is worth checking before you change the network.

### Key ideas
- **Drivers and firmware cause many problems.** A buggy or outdated Wi-Fi driver can cause dropped connections, failed roams, slow speeds or a device that will not see 5 GHz networks. Updating (or sometimes rolling back) the driver is a normal step.
- **Power saving can interrupt connections.** Operating systems may let the Wi-Fi adapter sleep to save battery. Aggressive settings can cause delays, missed packets or drops, especially on laptops and phones.
- **Capability limits.** A client may support only 2.4 GHz, only one spatial stream, an older standard, or not WPA3. The AP will treat it according to what it supports, so a legacy device can connect but slowly, and a network that requires WPA3 or 5 GHz only will not let it join.
- **Security mismatches** stop a client at authentication: a wrong passphrase, an expired or untrusted certificate on an 802.1X network, a wrong username, or a changed account password saved in the profile.
- **Stale profiles** can hold old settings. Forgetting the network and reconnecting often clears them.
- **Wrong time or date** can break certificate-based authentication, because a certificate looks expired or not yet valid.
- **No IP address** means the problem is after association: DHCP is not answering, the scope is full, the VLAN is wrong, or the client has a static address from another network.
- **Airplane mode, the hardware switch and disabled adapters** are simple causes that are still common. Linux can also soft- or hard-block a radio.
- **Reproduce on another device.** If a second device in the same spot works, the original device or its configuration is at fault. If both fail, look at the network.

### In practice
On Windows, view the adapter and driver details:

```powershell
netsh wlan show drivers
Get-NetAdapter -Name "Wi-Fi" | Format-List Name, Status, DriverVersion, DriverDate
```

`netsh wlan show drivers` lists the supported radio types and security modes, which explains why a device cannot use a certain band or standard. Remove a stale profile and reconnect:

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

On Linux, check whether the radio is blocked, then the link and nearby networks:

```bash
rfkill list
nmcli device wifi list
iw dev wlan0 link
```

`rfkill list` shows whether Wi-Fi is soft-blocked (a software setting) or hard-blocked (a physical switch). `nmcli device wifi list` shows nearby networks with their channel, rate and signal.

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

### Key terms
- **Driver**: the software that lets the operating system control the Wi-Fi adapter.
- **Profile**: the saved settings for one wireless network on a client.
- **Soft block / hard block**: a radio disabled by software or by a physical switch.
- **Spatial stream**: one of the parallel data paths between antennas; more streams can mean higher speed.
- **Power save**: a mode where the adapter sleeps between transmissions to save battery.

## Lesson 4: Interference and co-channel contention

Wi-Fi shares unlicensed radio spectrum, so other transmitters can degrade it. Two different things get called interference, and they need different fixes.

{{visual:co-channel-airtime}}

### Key ideas
- **Co-channel contention** is not noise. It is several APs and clients on the same channel, all able to hear each other, taking turns. Wi-Fi is polite: each device waits until the channel is quiet before it sends. Nothing is corrupted, but everyone's share of airtime shrinks. Too many APs on the same channel make a network slow even though each signal looks strong.
- **Adjacent-channel interference** happens when nearby channels partly overlap. On 2.4 GHz, only channels **1, 6 and 11** (in the 20 MHz width, in most regions) do not overlap. Using channels such as 3 or 8 overlaps neighbours and corrupts frames, which is worse than sharing a channel because devices cannot take turns.
- **Non-Wi-Fi interference** comes from other devices in the same band: microwave ovens, Bluetooth devices, cordless phones, baby monitors, wireless cameras, and faulty electrical equipment. These do not follow Wi-Fi's polite rules, so they raise the noise floor and corrupt frames. The 2.4 GHz band is the most affected.
- **Symptoms:** high channel utilization, a high retry rate (the same frames sent again), low data rates, slow speeds that vary by time of day, and problems that come and go with a nearby device.
- **Channel width trades speed for room.** Wider channels (40, 80 or 160 MHz) give a higher peak speed but leave fewer non-overlapping channels, so more APs share the same ones. In dense sites, 20 MHz or 40 MHz is often better.
- **DFS channels.** Part of the 5 GHz band is shared with radar and requires **dynamic frequency selection (DFS)**. When an AP detects radar it must leave the channel, so clients briefly lose service. Frequent unexplained channel changes on DFS channels can be a sign of radar or false detection nearby.
- **Radio resource management (RRM).** Many controllers set channels and power automatically. It usually works well, but it can pick poor settings in odd layouts, and it can change channels at busy times. Know whether your network uses it and what it decided.
- **2.4 GHz is crowded and 5 GHz and 6 GHz have more room.** Moving capable clients to 5 GHz or 6 GHz, and turning off low data rates and unneeded SSIDs, frees airtime. Each SSID broadcasts its own management frames, so many SSIDs on one AP waste airtime even with no users.
- **A spectrum analyzer** shows raw energy in the band, and can identify non-Wi-Fi sources that normal Wi-Fi tools cannot see. A normal Wi-Fi scan only shows Wi-Fi networks.

### In practice
List the APs a client can hear, with channel and signal. On Linux:

```bash
nmcli -f SSID,CHAN,RATE,SIGNAL device wifi list
```

On Windows:

```powershell
netsh wlan show networks mode=bssid
```

If six APs share channel 6 at similar signal strengths in the same room, you have co-channel contention. On the controller, check channel use and load for the 5 GHz radios:

```text
show ap dot11 5ghz summary
```

Look for APs on the same channel close together, high channel utilization, and a high share of retries. The usual fixes, in order:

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

### Key terms
- **Co-channel contention**: APs and clients on the same channel sharing its airtime.
- **Adjacent-channel interference**: damage caused by partly overlapping channels.
- **Noise floor**: the background radio energy level, in dBm, that a signal must stand above.
- **Retry rate**: the share of frames that had to be sent again.
- **DFS**: a 5 GHz rule that makes an AP leave a channel when it detects radar.
- **Channel utilization**: the share of time a channel is busy.

## Lesson 5: Measure wireless performance

"Slow Wi-Fi" is a feeling until you measure it. Good measurements tell you whether the problem is the wireless link, the wired network or the service, and give you numbers to compare after a fix.

### Key ideas
- **Measure the right things.** The useful numbers are signal strength (dBm), SNR, the negotiated data rate, channel utilization, retry rate, **throughput** (data actually moved per second), **latency** (round-trip time), **jitter** (variation in latency) and **packet loss**.
- **Data rate is not throughput.** The "link speed" a client shows is the best possible rate on the radio. Real throughput is usually well below it, because of protocol overhead, shared airtime and retries. Do not promise users the link speed.
- **Voice and video care about different numbers than downloads.** A download needs throughput. A call needs low latency, low jitter and almost no loss. A network can pass a speed test and still make calls choppy.
- **Test from several places and devices**, including the weakest device type, at the busy times that users complain about. A single test at a quiet time proves little.
- **Isolate the segment.** Test wireless client to a server on the same wired network, then the same test from a wired client. If the wired test is also slow, the wireless link is not the main cause.
- **Use a controlled test tool.** `iperf3` measures raw throughput between two hosts and does not depend on the internet or a website. One host runs a server, the other a client.
- **Watch the retries and rate during the test.** A fast test with a high retry rate will not hold up when more users arrive.
- **Record a baseline.** Keep results from when the network is healthy, so a later problem can be compared against known good numbers.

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

On a Cisco 9800, check the AP radios and clients while you test:

```text
show ap dot11 5ghz summary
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

### Key terms
- **Throughput**: the amount of data that actually moves per second.
- **Latency**: the time for a packet to travel to a destination and back.
- **Jitter**: the variation in latency from one packet to the next.
- **Packet loss**: the share of packets that never arrive.
- **Baseline**: a set of measurements from a healthy network, kept for comparison.
- **iperf3**: a tool that measures throughput between two hosts.

## Lesson 6: Read a wireless packet capture

When signal readings and controller logs do not explain a problem, a packet capture shows what the client and the access point (AP) actually said to each other. A wireless capture records 802.11 frames from the air, not just the IP packets a wired capture shows.

### Key ideas
- **A wireless capture needs a monitor-mode adapter.** A normal Wi-Fi adapter hands the operating system only the data it is associated to receive. A card in monitor mode listens to every frame on one channel. Some laptops and operating systems cannot do this, and many engineers use a dedicated USB adapter or an AP set to sniffer mode.
- **You capture one channel at a time.** Set the adapter to the channel (and width) your client and AP use. A capture on channel 36 shows nothing of a client on channel 149. If a client roams to another channel, the capture goes quiet.
- **Management frames show the connection steps.** Beacons advertise the network. Probe requests and responses are used for discovery. Authentication, association, reassociation and deauthentication or disassociation frames show a client joining, moving or being removed.
- **Frames carry reason and status codes.** A deauthentication frame includes a reason code and an association response includes a status code. The IEEE 802.11 standard defines them. For example, status code 0 means success, and a nonzero status means the AP refused the request.
- **Retry bits and data rates show trouble.** Each frame header has a Retry flag. A high share of retried frames means the receiver did not acknowledge them, which points to interference, weak signal or contention. The radiotap header added by the capture software records the signal strength and data rate of each frame.
- **Encrypted data frames cannot be read.** On WPA2-Personal and WPA3 networks the payload is encrypted. You can still read the management frames and the timing. To read the data, you need the right keys, and WPA3 and per-session keys make this harder on purpose. For most troubleshooting the connection sequence and the retries are enough.
- **Use a display filter to find the story.** Wireshark filters the capture to the frames you care about.

### In practice
A handset drops its call when its user walks into the corridor. You set a monitor-mode adapter to the channel in use and capture while a colleague walks the same route. In Wireshark you filter on the handset's MAC address, shown here as an invented value:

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

You see the handset send a reassociation request to a new AP, but the response carries a nonzero status code and the handset then sends a deauthentication frame. The roam attempt failed at the new AP. The reason is not in the radio signal: the capture shows the AP refused the move, so you now look at the AP's security settings and at whether the roaming method (such as 802.11r) is configured the same on both APs. Without the capture, the only symptom was "the call drops in the corridor".

A second pattern is a long gap. If the handset sends frames, many of them with the Retry flag set, and the signal strength in the radiotap header reads very low, such as -80 dBm, the handset is simply too far from any AP. This calls for a signal fix, not a roaming change.

### Common mistakes
- Capturing with a normal adapter and concluding that no management frames exist.
- Capturing on the wrong channel and finding nothing.
- Capturing from a laptop far from the client. The capture shows what the sniffer heard, not what the AP heard. Place it close to the client or the AP in question.
- Trying to read encrypted payloads instead of using the management frames and retries.
- Treating every retry as an error. Some retries are normal. Compare the share against a healthy baseline.
- Saving a capture that contains user data and sharing it without approval.

### Key terms
- **Monitor mode**: an adapter mode that captures all frames on a channel, not only those addressed to the device.
- **Management frame**: an 802.11 frame used to discover, join, move or leave a network.
- **Beacon**: a management frame an AP sends regularly to announce its network.
- **Reassociation**: the request a client sends to join a new AP while moving.
- **Status code**: a number in a management response that says whether a request succeeded.
- **Retry flag**: a bit in the frame header showing a frame is a retransmission.
- **Radiotap**: a header added by capture software that records radio details such as signal and data rate.

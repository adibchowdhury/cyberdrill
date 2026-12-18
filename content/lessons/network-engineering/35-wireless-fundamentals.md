# Module 35: Wireless Fundamentals

Wi-Fi is Ethernet without the cable, but the cable was doing a lot of work. A wire gives each link its own private medium. Radio gives everyone in range one shared medium that walls, water, microwave ovens and the neighbour's access point all affect. Most "bad Wi-Fi" tickets come down to the same few physical facts: frequency, distance, channel overlap and signal quality. This module covers radio frequency (RF) basics, the three Wi-Fi bands, channels and channel width, the 802.11 standards and how to read signal strength, noise and signal-to-noise ratio (SNR). Examples use documentation-style values; limits such as allowed channels and power vary by country, so always check the local regulatory domain.

## Lesson 1: Radio frequency basics

A Wi-Fi radio sends data by changing a radio wave, and a radio wave behaves in ways a copper cable never does.

### Key ideas
- **Frequency** is how many wave cycles happen per second, measured in hertz (Hz). Wi-Fi uses gigahertz (GHz) bands, billions of cycles per second. **Wavelength** is the distance of one cycle; higher frequency means shorter wavelength.
- **Power** is measured in milliwatts (mW) but is usually written in **dBm**, a logarithmic scale where 0 dBm is 1 mW. 20 dBm is 100 mW, and negative numbers are fractions of a milliwatt. Received Wi-Fi signals are always negative dBm values, for example -65 dBm.
- Decibels (dB) describe a change in power. Two rules cover most work: **+3 dB roughly doubles power, -3 dB roughly halves it**, and +10 dB is ten times the power.
- As a signal travels it spreads out and weakens. This is **free-space path loss**: for the same frequency, doubling the distance costs about 6 dB.
- A higher frequency loses more power over the same distance and passes through walls worse than a lower one.
- Obstacles change a signal in four main ways: **absorption** (water, people and concrete soak up energy), **reflection** (metal and glass bounce it), **refraction** (it bends passing through a material) and **diffraction** (it bends around edges). Reflection causes **multipath**: copies of the same signal arrive at slightly different times and can interfere with each other.
- Wi-Fi is **half duplex** and shared. Devices on the same channel take turns, using a method called CSMA/CA (carrier sense multiple access with collision avoidance): listen first, send only when the channel is quiet.

### In practice
A client 10 m from an access point (AP) shows -55 dBm. Moving to 20 m in open space loses roughly 6 dB, so about -61 dBm. Put a concrete wall in the way and the same client might see -75 dBm. The physics did not change; the path got worse. When you troubleshoot, ask what lies between the client and the AP before touching any settings.

On a Windows laptop you can see what the radio reports:

```powershell
netsh wlan show interfaces
```

Look at the `Signal` (a percentage), `Radio type`, `Channel` and `Receive rate` lines. On Linux, `iw dev wlan0 link` shows the signal in dBm.

### Common mistakes
- Treating Wi-Fi like a cable: assuming a link that works in one spot will work in the next room.
- Forgetting that the rule of thumb for decibels is logarithmic. A 3 dB change is a doubling, not a small tweak.
- Blaming the internet connection for a problem caused by a weak or noisy radio link.
- Ignoring that people, water, mirrors and metal shelving change coverage.

### Key terms
- **Frequency**: cycles per second of a radio wave, in hertz.
- **dBm**: power relative to 1 milliwatt on a logarithmic scale.
- **Path loss**: the signal weakness caused by distance.
- **Multipath**: reflected copies of a signal arriving at different times.
- **CSMA/CA**: the listen-before-sending method Wi-Fi uses on a shared channel.

## Lesson 2: 2.4 GHz, 5 GHz and 6 GHz bands

Wi-Fi works in three frequency bands. Each trades range against capacity.

### Key ideas
- **2.4 GHz** (about 2.400 to 2.4835 GHz) reaches furthest and goes through walls best, but it is crowded. Bluetooth, cordless phones, baby monitors and microwave ovens (around 2.45 GHz) all share it, and it has very few usable channels.
- **5 GHz** has many more channels and much less interference, but a shorter range and weaker wall penetration than 2.4 GHz. Some 5 GHz channels share spectrum with radar, so APs must use **Dynamic Frequency Selection (DFS)** on them: if the AP hears radar it must leave the channel, which briefly drops clients.
- **6 GHz** (5.925 to 7.125 GHz in the United States, with other ranges in other countries) is the newest band and was opened to Wi-Fi 6E and Wi-Fi 7. Only devices that support those standards can use it, so it is clean of old devices. Its range is shorter than 5 GHz.
- A **dual-band** or **tri-band** AP carries several bands at once, each with its own radio. Many clients are 2.4 GHz only (older IoT devices, printers and sensors), so 2.4 GHz often cannot be switched off.
- **Band steering** is an AP feature that nudges capable clients from 2.4 GHz to 5 GHz or 6 GHz by delaying its replies on the crowded band. The client still makes the final choice.

### In practice
A common office design is to give 5 GHz and 6 GHz to laptops and phones, and keep 2.4 GHz for older devices and for coverage at the edges. Many controllers let you put different SSIDs on different bands. A single SSID on every band is simple for users, but then you rely on band steering rather than control which band a device lands on.

Quick comparison:

```text
Band     Range     Channels      Typical problem
2.4 GHz  longest   few           interference, crowded
5 GHz    medium    many          DFS radar events
6 GHz    shortest  most          needs Wi-Fi 6E/7 clients
```

### Common mistakes
- Disabling 2.4 GHz without checking which devices still need it.
- Assuming 5 GHz or 6 GHz "fixes" a room with weak coverage. A higher band can make a distant client worse.
- Ignoring DFS events when users report short random drops on 5 GHz.
- Quoting channel lists from memory. The allowed channels and power differ by country.

### Key terms
- **2.4 GHz / 5 GHz / 6 GHz**: the three Wi-Fi bands.
- **DFS**: Dynamic Frequency Selection, the rule that moves an AP off a channel when radar is detected.
- **Band steering**: encouraging dual-band clients to use the less crowded band.
- **Wi-Fi 6E**: Wi-Fi 6 extended into the 6 GHz band.

## Lesson 3: Channels and channel width

A band is divided into channels. Which channels you use, and how wide they are, decide how many devices can talk without disturbing each other.

### Key ideas
- A **channel** is a slice of a band. On 2.4 GHz the channel numbers are only 5 MHz apart, yet a standard Wi-Fi channel is 20 MHz wide, so neighbouring numbers overlap heavily. Only channels **1, 6 and 11** do not overlap with each other in the United States, so those are the standard plan. (Other countries allow channels 12 and 13, but 1, 6, 11 remains the usual three.)
- On 5 GHz and 6 GHz the 20 MHz channels are laid out so they do not overlap, giving many more to choose from.
- **Channel width** can be bonded: 20, 40, 80 and 160 MHz, and 320 MHz in the 6 GHz band with Wi-Fi 7. A wider channel carries more data but uses more of the band and picks up more noise (each doubling raises the noise floor by about 3 dB). It also leaves fewer separate channels to share between APs.
- **Co-channel interference** happens when two APs on the same channel hear each other. They are not corrupting each other, they are taking turns, which cuts capacity for everyone. It is the most common cause of slow Wi-Fi in dense offices.
- **Adjacent-channel interference** happens when overlapping channels, for example 2.4 GHz channels 3 and 6, corrupt each other's frames. It is worse than co-channel interference because the devices cannot politely take turns.
- Use **20 MHz channels on 2.4 GHz**. Wider channels leave no room for a clean plan. On 5 GHz, 40 or 80 MHz is common; use 20 or 40 MHz in dense spaces with many APs.
- Controllers can pick channels and power automatically (Cisco calls this RRM, Radio Resource Management). It helps, but a human still has to check the result.

### In practice
Plan a three-AP floor on 2.4 GHz as channels 1, 6 and 11 so that no two neighbouring APs share a channel. For 5 GHz, aim for a pattern where an AP's neighbours use different channels, and lower transmit power so cells do not reach the next AP's cell on the same channel.

Check what channels are around you with a scanner. On Windows:

```powershell
netsh wlan show networks mode=bssid
```

This lists each nearby BSSID with its channel and signal. Count how many networks share your channel.

### Common mistakes
- Setting 2.4 GHz to 40 MHz because "wider is faster". It overlaps with neighbours and usually slows everyone.
- Leaving every AP at maximum power. The AP can then shout further than the client can answer, and cells overlap on the same channel.
- Choosing channels 2, 4 or 9 on 2.4 GHz instead of 1, 6 or 11.
- Trusting auto channel selection without looking at the result.

### Key terms
- **Channel width**: how much spectrum one channel uses (20, 40, 80, 160 or 320 MHz).
- **Co-channel interference**: devices on the same channel sharing airtime.
- **Adjacent-channel interference**: overlapping channels corrupting each other.
- **RRM**: Cisco's automatic channel and power management.

## Lesson 4: Wi-Fi standards

Wi-Fi is the Wi-Fi Alliance's brand name for the IEEE **802.11** family of standards. Each generation raises speed and capacity.

### Key ideas
- The Wi-Fi Alliance gives generations simple numbers. The ones you will meet most:

```text
Wi-Fi name  IEEE standard  Bands            Notable features
Wi-Fi 4     802.11n        2.4, 5 GHz       MIMO, 40 MHz channels
Wi-Fi 5     802.11ac       5 GHz            80/160 MHz, downlink MU-MIMO
Wi-Fi 6     802.11ax       2.4, 5 GHz       OFDMA, better dense-area use
Wi-Fi 6E    802.11ax       2.4, 5, 6 GHz    adds the 6 GHz band
Wi-Fi 7     802.11be       2.4, 5, 6 GHz    320 MHz channels, multi-link operation
```

- Older standards you may still see: 802.11b (2.4 GHz, up to 11 Mbps), 802.11a (5 GHz, up to 54 Mbps) and 802.11g (2.4 GHz, up to 54 Mbps).
- **MIMO** (multiple input, multiple output) uses several antennas to send more than one stream at the same time. **MU-MIMO** serves several clients at once.
- **OFDMA**, introduced in Wi-Fi 6, splits a channel into smaller units so one transmission can carry data for several clients, which helps with many small packets such as chat and IoT traffic.
- Headline speeds are theoretical maximums for the best case: widest channel, most streams, closest distance. Real throughput is a fraction of that, because Wi-Fi is half duplex and has overhead.
- A network is limited by the **slowest and oldest device on the channel**. A legacy client sending slowly uses more airtime than a fast one, so it drags down the others.
- Standards are backwards compatible: a Wi-Fi 6 AP serves Wi-Fi 4 clients, at Wi-Fi 4 speeds.

### In practice
Check which standard a client actually connected with. On Windows, `netsh wlan show interfaces` shows the radio type, for example `802.11ax`. If a new laptop reports `802.11n` while the AP supports Wi-Fi 6, check the band: it may be sitting on 2.4 GHz, or the driver or security settings may have forced a lower mode.

### Common mistakes
- Quoting box speeds, for example "AX3000", as what a user will get.
- Buying new APs and expecting old clients to speed up. The client's radio sets the limit.
- Keeping very old data rates enabled, so a distant legacy client slows the whole channel.
- Mixing up the Wi-Fi name and the IEEE number.

### Key terms
- **802.11**: the IEEE standard family behind Wi-Fi.
- **MIMO / MU-MIMO**: sending several streams, and to several clients, at once.
- **OFDMA**: splitting a channel among clients within one transmission (Wi-Fi 6 and later).
- **Backwards compatible**: newer equipment can talk to older devices.

## Lesson 5: Signal strength, noise and SNR

A client needs a signal that is strong enough and also clearly louder than the background noise. Measure both.

### Key ideas
- **RSSI** (received signal strength indicator) is how strong the AP's signal is at the client, usually shown in dBm. Closer to zero is stronger: -50 dBm is better than -70 dBm. The exact scale of RSSI values differs between vendors, so treat numbers from different devices as approximate.
- The **noise floor** is the background radio energy on the channel, typically around -90 to -95 dBm in a quiet room. Interference from microwave ovens, Bluetooth and other networks raises it.
- **SNR** (signal-to-noise ratio) is signal minus noise, in dB. For example, -65 dBm signal with a -92 dBm noise floor gives an SNR of 27 dB.
- Rough guidelines widely used in design (check your vendor's guidance):
  - Signal of -67 dBm or better for voice and video.
  - Signal of -70 dBm or better for reliable data.
  - Below about -80 dBm connections are unreliable.
  - SNR of 25 dB or more is good; below about 20 dB users see retries and slow speeds.
- The client picks a data rate from the signal quality. A weaker SNR forces a more robust, slower rate, so the same file takes longer and uses more airtime.
- **Retries** and **low data rates** are the signs of a poor link, more than the signal bars on the screen.
- Both sides must hear each other. An AP at high power can be heard at -60 dBm by a phone that cannot be heard back, because the phone transmits with much less power.

### In practice
Walk the problem area with a laptop or a survey tool and record signal, noise and channel at each spot. Present the finding as numbers: "In room B, signal is -78 dBm and noise is -82 dBm because the microwave is on, so SNR is 4 dB." That is a far clearer ticket than "Wi-Fi is bad".

A conference room that drops meetings often shows one of these patterns:

```text
Signal weak (-75 dBm or worse)  -> AP too far, or wall in the way
Signal strong, SNR low          -> interference or a high noise floor
Signal and SNR fine, still slow -> busy channel (co-channel interference)
```

### Common mistakes
- Judging the connection by the signal bars alone.
- Looking at signal without noise, so a strong but noisy link looks healthy.
- Raising AP power to fix a weak client link when the client cannot transmit back.
- Comparing dBm values from different vendors' devices as if they were exact.

### Key terms
- **RSSI**: the received signal strength, shown in dBm.
- **Noise floor**: the background RF energy level.
- **SNR**: signal-to-noise ratio, signal minus noise in dB.
- **Data rate**: the speed the client and AP agree to use, set by link quality.

## Lesson 6: Wi-Fi 6E and Wi-Fi 7

Newer Wi-Fi generations add more spectrum and smarter use of the airtime you have. Knowing what each one adds helps you decide when upgrading access points will fix a problem, and when it will not.

### Key ideas
- **Wi-Fi 6E** is Wi-Fi 6 (802.11ax) extended into the **6 GHz band**. It adds no new protocol features. It adds a large block of clean spectrum, with many more channels than 5 GHz offers.
- Only devices that support 6 GHz can use it. Older Wi-Fi 5 and Wi-Fi 6 clients stay on 2.4 and 5 GHz, so a 6E AP still needs the other bands.
- The 6 GHz band is cleaner because there are no legacy devices on it. Without old 802.11a, b, g and n clients, there are fewer slow transmissions to share the air with.
- 6 GHz has rules of its own. Allowed channels and power depend on the country, and in many regulatory domains an AP must use **low power indoor** (LPI) mode or coordinate with an automated frequency control system for higher power. Check the local rules.
- Wi-Fi 6E and later require **WPA3** on 6 GHz. Open networks there use **Enhanced Open** (OWE), and WPA2-only networks are not allowed. Plan client and authentication support before enabling the band.
- **Wi-Fi 7** is **802.11be**. It works on 2.4, 5 and 6 GHz. Its main features:
  - **320 MHz channels** in 6 GHz, twice the widest channel of Wi-Fi 6 (160 MHz), where regulations allow it.
  - **4096-QAM**, which packs more bits into each symbol when the signal is very clean (a higher data rate over short distances).
  - **Multi-Link Operation (MLO)**, which lets one client use more than one band or channel at once for lower latency and steadier throughput.
  - Improvements to scheduling, such as flexible use of a channel that is partly busy.
- Headline speeds are theoretical maximums with ideal conditions, the widest channels and several antennas. Real throughput is lower and depends on distance, interference and the client.
- Wider channels give faster links but fewer non-overlapping channels, which is why 6 GHz suits wide channels in dense deployments.
- Range is similar to or a little shorter than 5 GHz, because higher frequencies are absorbed more by walls. Do not expect 6 GHz to replace good AP placement.

### In practice
When a customer asks "Should we buy Wi-Fi 7?", ask first what is broken. The upgrade is useful for:
- dense sites where 5 GHz channels are crowded and 6 GHz clients are present
- applications that need low latency, where MLO helps
- new deployments where the AP will stay in service for years

It does little for a site where users have old clients, where coverage holes are the problem, or where the wired uplink is the bottleneck. A Wi-Fi 7 AP on a 1 Gbps uplink cannot deliver more than 1 Gbps in total.

Check what a client actually negotiated, rather than what the box says. On a Windows laptop:

```powershell
netsh wlan show interfaces
```

Look at the radio type (for example 802.11ax or 802.11be), the band and channel, and the receive and transmit rates. A laptop that shows 5 GHz and a low rate has not used 6 GHz, whatever the AP supports.

On the controller or AP, confirm the 6 GHz radio is enabled, the channel width, and which SSIDs use it. Confirm the SSID uses WPA3 and that the clients support it.

### Common mistakes
- Believing that Wi-Fi 6E gives new protocol features. It is Wi-Fi 6 with 6 GHz added.
- Expecting old clients to benefit from a new AP's 6 GHz or Wi-Fi 7 features.
- Using 320 MHz channels in a dense deployment and losing the benefit of channel reuse.
- Forgetting that 6 GHz needs WPA3 and enabling it with a WPA2-only SSID design.
- Judging the upgrade by theoretical speeds on a box instead of the clients' real rates.
- Ignoring the wired uplink, power over Ethernet budget and switch ports when planning faster APs.

### Key terms
- **Wi-Fi 6E**: Wi-Fi 6 operating in the 6 GHz band as well.
- **Wi-Fi 7 (802.11be)**: the standard that adds 320 MHz channels, 4096-QAM and Multi-Link Operation.
- **6 GHz band**: a large block of spectrum for newer Wi-Fi devices only.
- **Multi-Link Operation (MLO)**: a Wi-Fi 7 feature that lets a client use several bands or channels at once.
- **Low power indoor (LPI)**: a 6 GHz mode with limited power for indoor APs.

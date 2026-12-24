# Module 35: Wireless Fundamentals

Wi-Fi is Ethernet without the cable, but the cable was doing a lot of work. A wire gives each link its own private medium. Radio gives everyone in range one shared medium that walls, water, microwave ovens and the neighbour's access point all affect. Most "bad Wi-Fi" tickets come down to the same few physical facts: frequency, distance, channel overlap and signal quality. This module covers radio frequency (RF) basics, the three Wi-Fi bands, channels and channel width, the 802.11 standards and how to read signal strength, noise and signal-to-noise ratio (SNR). Examples use documentation-style values; limits such as allowed channels and power vary by country, so always check the local regulatory domain.

## Lesson 1: Radio frequency basics

When a user says "the Wi-Fi is slow", the cause is very often not the network at all but the radio link between the device and the access point. A cable gives each connection its own private path. Radio gives everyone in range one shared space, and walls, water and other equipment change what happens inside it. This lesson teaches the few physical ideas behind every wireless ticket: frequency, power in dBm, how signals weaken, what obstacles do and why devices must take turns. By the end you should be able to estimate what a change in distance or a wall will do to a signal, and read the numbers a laptop reports.

### Frequency and wavelength

A radio wave is an electric and magnetic field that rises and falls over and over as it travels. **Frequency** is how many complete cycles happen each second, measured in hertz (Hz). Wi-Fi uses gigahertz (GHz), billions of cycles per second: 2.4 GHz means 2.4 billion cycles every second. **Wavelength** is the distance the wave travels during one cycle. The two are linked: the higher the frequency, the shorter the wavelength. At 2.4 GHz a wavelength is about 12.5 cm, and at 5 GHz about 6 cm.

This matters because frequency changes how a signal behaves. Higher frequencies carry more data but weaken faster and are blocked more easily by walls. Lesson 2 builds on this to explain why Wi-Fi has several bands.

### Measuring power: dBm and decibels

Wi-Fi power is tiny. A transmitter might send 100 milliwatts (mW), and a signal arriving at a laptop might be a hundred-millionth of a milliwatt. Writing such numbers would be awkward, so network engineers use **dBm**, a logarithmic scale where 0 dBm equals 1 mW. A transmitter of 100 mW is 20 dBm. Anything weaker than 1 mW is negative, so the signals you read at a client are always negative numbers, for example -65 dBm. The closer to zero, the stronger: -50 dBm is much stronger than -80 dBm.

A **decibel (dB)** describes a change in power rather than a level. Two rules of thumb cover most daily work. A gain of **3 dB roughly doubles** the power and a loss of 3 dB roughly halves it. A change of **10 dB** is ten times the power. So a drop from -60 dBm to -70 dBm means the signal has become ten times weaker, and one from -60 to -63 means half. Because the scale is logarithmic, a few decibels is a big change, which is why 3 dB is not a "small tweak".

### How signals weaken

As a radio wave travels, it spreads out in all directions and the power in any one spot gets smaller. This is **free-space path loss**, and it happens even with nothing in the way. For the same frequency, doubling the distance costs about 6 dB. A client at 10 m from an access point (AP) that sees -55 dBm will see about -61 dBm at 20 m and about -67 dBm at 40 m. A higher frequency loses more power over the same distance, so 5 GHz fades faster than 2.4 GHz.

### What obstacles do

Real buildings add more loss. **Absorption** happens when a material soaks up energy: water, people, concrete and brick are strong absorbers, which is why a full room has worse coverage than an empty one. **Reflection** is when a signal bounces off a surface such as metal or glass. **Refraction** is bending as the wave passes into a different material, and **diffraction** is bending around an edge, so some signal reaches behind a corner.

Reflection has a side effect called **multipath**: the same signal reaches the receiver along several routes, and the copies arrive at slightly different times. They can add up or cancel out, depending on the exact positions. This is why moving a laptop a few centimetres can change the signal, and why a metal shelf can create a dead spot. Modern Wi-Fi uses multipath to its advantage, but it is still a reason not to trust one measurement.

### A shared, half-duplex medium

Cables in a switched network have a private path per device and can send and receive at the same time. Wi-Fi is different. All the devices on a channel share the same radio space, and a radio cannot transmit and listen at the same instant on the same channel, so Wi-Fi is **half duplex**. To avoid talking over each other, devices use **CSMA/CA**, carrier sense multiple access with collision avoidance: a device listens first, sends only when the channel is quiet, and waits a short random time if it is busy. The consequence is that every extra device or neighbouring network on the same channel takes a share of the available **airtime**, and capacity is split between them.

### In practice

A client 10 m from the AP shows -55 dBm. Moving to 20 m in open space loses roughly 6 dB, giving about -61 dBm. Put a concrete wall in the way and the same client may see -75 dBm. The physics did not change; the path got worse. Before touching any setting, ask what lies between the client and the AP.

On a Windows laptop, this command shows what the wireless radio reports:

```powershell
netsh wlan show interfaces
```

Look at the `Signal` line (a percentage, not dBm), the `Radio type`, the `Channel` and the `Receive rate`. On Linux, `iw dev wlan0 link` shows the signal in dBm and the bit rate.

### Common mistakes

- Treating Wi-Fi like a cable: assuming a link that works in one spot will work in the next room.
- Forgetting that decibels are logarithmic. A 3 dB change is a doubling, not a small tweak.
- Blaming the internet connection for a problem caused by a weak or noisy radio link.
- Ignoring that people, water, mirrors and metal shelving change coverage.

### Key ideas

- Frequency is cycles per second; higher frequency means shorter wavelength, more loss and weaker wall penetration.
- dBm measures power against 1 mW; Wi-Fi signals are negative, and closer to zero is stronger.
- +3 dB doubles power, -3 dB halves it, and 10 dB is ten times; doubling distance costs about 6 dB.
- Absorption, reflection, refraction and diffraction change a signal, and reflection causes multipath.
- Wi-Fi is shared and half duplex, so devices take turns using CSMA/CA.

### Key terms

- **Frequency**: cycles per second of a radio wave, in hertz.
- **dBm**: power relative to 1 milliwatt on a logarithmic scale.
- **Path loss**: the signal weakness caused by distance.
- **Multipath**: reflected copies of a signal arriving at different times.
- **CSMA/CA**: the listen-before-sending method Wi-Fi uses on a shared channel.

## Lesson 2: 2.4 GHz, 5 GHz and 6 GHz bands

Why does a laptop sometimes show a strong signal in a far corner of the building and a weak one in a nearby room? Often it is connected on a different band. Wi-Fi works in three frequency bands, and each is a trade between how far it reaches and how much data it can carry. This lesson explains what each band is good and bad at, what DFS is, how a dual-band access point behaves and how to choose a band for a device. By the end you should be able to say which band suits a given client and why.

### Why there is more than one band

A **band** is a range of frequencies set aside for a use. Radio spectrum is limited, and the first band Wi-Fi used, 2.4 GHz, filled up with devices. Later standards added 5 GHz and then 6 GHz. Following lesson 1, lower frequencies travel farther and pass through walls better, and higher ones weaken faster but have more room for separate channels. The three bands are therefore three different compromises. A useful picture is a city with three road types: an old road that reaches every house but is always jammed, a wider road that is quick but does not reach every street, and a brand new road that is empty but only some vehicles may use.

### The 2.4 GHz band

The 2.4 GHz band covers roughly 2.400 to 2.4835 GHz. It has the **longest range** and gets through walls best, which is why a distant room might connect on it when nothing else will. But it is crowded. Bluetooth devices, cordless phones, baby monitors, wireless cameras and microwave ovens (which operate around 2.45 GHz) all share it, and many neighbours' networks too. It also has very few usable channels, so there is little room to avoid trouble. Plenty of older equipment, such as sensors, printers and smart-home gadgets, can use only 2.4 GHz, so the band often cannot be switched off.

### The 5 GHz band

The 5 GHz band has many more channels and much less interference from non-Wi-Fi devices, so it carries more data to more clients. Its range is shorter and walls hurt it more. Part of the band is shared with weather and other radar. The rule is called **Dynamic Frequency Selection (DFS)**: an AP using one of those channels must listen for radar, and if it hears any it must leave the channel within a short time. For the clients, this shows up as a brief drop and reconnect, with nothing visibly wrong. If users on 5 GHz report short random drops, check the AP's log for DFS events, and consider channels that do not use DFS. Some environments, such as buildings near an airport or a weather radar, see these events often, and there the non-DFS channels give steadier service even though there are fewer of them.

### The 6 GHz band

The 6 GHz band, 5.925 to 7.125 GHz in the United States (other countries allow different ranges), was opened to Wi-Fi 6E and Wi-Fi 7. Only devices built for those standards can use it, so it has no old equipment sharing it, and it offers the most channels. Its range is shorter than 5 GHz. Lesson 6 covers its rules. Because the band is new, a client that supports it usually also supports the newest security, and the AP can give it the least crowded air in the building.

### Dual-band, tri-band and band steering

A **dual-band** AP has two radios, usually 2.4 and 5 GHz, and a **tri-band** AP has three. Each radio is a separate network interface with its own channel. A client chooses which band to join, and each one is a separate network from the radio's point of view, and many choose by habit or by signal strength, which tends to favour 2.4 GHz because it reaches further. **Band steering** is an AP feature that tries to move capable clients to the better band by delaying its replies on the crowded one. The client still makes the final choice, so steering is a hint.

Design follows from this. A common office plan gives laptops and phones the 5 and 6 GHz bands, and keeps 2.4 GHz for older devices and for coverage at the edges. Many controllers let you put different SSIDs, the network names, on different bands. A single SSID across all bands is simple for users but leaves the choice of band to the client and to band steering.

### In practice

Here is a quick summary to keep in mind while troubleshooting:

```text
Band     Range     Channels      Typical problem
2.4 GHz  longest   few           interference, crowded
5 GHz    medium    many          DFS radar events
6 GHz    shortest  most          needs Wi-Fi 6E/7 clients
```

When a user reports slow Wi-Fi, check which band the client joined. On Windows, `netsh wlan show interfaces` lists the `Radio type` and `Channel`; a channel number from 1 to 14 is 2.4 GHz, and numbers from 36 upward are 5 GHz, but 6 GHz channels are numbered from 1 again, so also read the `Radio type` and band shown beside the channel. A laptop on 2.4 GHz in a crowded office may be much slower than the same laptop on 5 GHz a few metres away. If a client is stuck on 2.4 GHz where 5 GHz is available, the usual fixes are to move closer, to check that the AP's 5 GHz radio is on, and to review band steering, rather than to change the client.

### Common mistakes

- Disabling 2.4 GHz without checking which devices still need it.
- Assuming 5 GHz or 6 GHz "fixes" a room with weak coverage. A higher band can make a distant client worse.
- Ignoring DFS events when users report short random drops on 5 GHz.
- Quoting channel lists from memory. The allowed channels and power differ by country.

### Key ideas

- Lower frequency means longer range and better wall penetration; higher frequency means shorter range but more channels.
- 2.4 GHz is the farthest-reaching and most crowded band, and old devices still need it.
- 5 GHz has many channels, but DFS channels can cause brief drops when radar is detected.
- 6 GHz is only for Wi-Fi 6E and Wi-Fi 7 devices and has the shortest range.
- Band steering encourages clients to use better bands, but the client decides.

### Key terms

- **2.4 GHz / 5 GHz / 6 GHz**: the three Wi-Fi bands.
- **DFS**: Dynamic Frequency Selection, the rule that moves an AP off a channel when radar is detected.
- **Band steering**: encouraging dual-band clients to use the less crowded band.
- **Wi-Fi 6E**: Wi-Fi 6 extended into the 6 GHz band.

## Lesson 3: Channels and channel width

Two offices in the same building can have identical access points and very different Wi-Fi, because of how the channels were chosen. A band is divided into channels, and which ones you use and how wide they are decide how many devices can talk without disturbing each other. This lesson explains channels, the 1-6-11 plan on 2.4 GHz, what channel width does, and the two kinds of interference. By the end you should be able to plan channels for a small floor and say why a wider channel is not automatically faster.

### What a channel is

A **channel** is a slice of a band that one network uses to communicate. Think of lanes on a motorway: each lane carries traffic, and cars in the same lane must take turns. The width of the lane matters as well.

On 2.4 GHz the channel numbers are spaced 5 MHz apart, but a normal Wi-Fi channel is 20 MHz wide, four times the spacing. Neighbouring channel numbers therefore overlap heavily. In the United States, only channels **1, 6 and 11** do not overlap with each other, so they form the standard plan. Some countries also allow channels 12 and 13, but 1, 6 and 11 are still the usual three. On 5 GHz and 6 GHz, the 20 MHz channels are laid out so they do not overlap, giving many more to choose from.

### Channel width

To carry more data, neighbouring channels can be bonded together into a **wider channel**: 40, 80 or 160 MHz, and 320 MHz in the 6 GHz band with Wi-Fi 7. Compare a wider road. More lanes carry more traffic, but there is less room for other roads. The same trade appears here, in three ways:

- A wider channel carries more data, but it uses more of the band and leaves fewer separate channels to share between neighbouring APs.
- It collects more noise: each doubling of width raises the noise floor by about 3 dB, which reduces the signal-to-noise ratio, a measure you will meet in lesson 5.
- Wide channels at the edge of range are not much faster, because a weaker signal cannot use the fastest rates.

For these reasons, use **20 MHz channels on 2.4 GHz**: with 40 MHz you cannot fit a clean plan. On 5 GHz, 40 or 80 MHz is common in homes and small offices, and 20 or 40 MHz is better in dense spaces with many APs.

### Two kinds of interference

**Co-channel interference** happens when two APs on the same channel are close enough to hear each other. Their frames do not corrupt each other. The devices politely take turns, as CSMA/CA from lesson 1 tells them to. But every device now shares one channel's airtime, so capacity is cut for everybody. It is the most common cause of slow Wi-Fi in dense offices, and it is the cost of reusing a channel nearby. You cannot remove it completely in a busy building, only reduce it by planning channels and power so that APs on the same channel are far apart.

**Adjacent-channel interference** happens when channels overlap without being identical, for example channels 3 and 6 on 2.4 GHz. The devices cannot hear each other as Wi-Fi, so they cannot take turns. They just transmit over each other, and frames are corrupted and resent. This is worse than co-channel interference, which is why the plan sticks to 1, 6 and 11, even though more channel numbers exist.

### Automatic channel selection

Controllers and cloud-managed APs can choose channels and transmit power themselves. Cisco's name for this is **RRM**, Radio Resource Management. It helps, because it reacts to the environment, for example by moving an AP away from a channel that a neighbouring business has started to use. But the result should be checked by a human, as the algorithms can make poor choices, for example putting two APs on neighbouring channels because a third network was loud for a minute. Review the channel and power list after it runs, and look for neighbours on the same channel and for APs with the maximum power set.

### Power and cell size

Channel planning goes together with transmit power. Each AP covers a **cell**, the area where its signal is usable. Using the same channel in two cells that touch makes co-channel interference, which is why a floor plan with a dozen APs and only three channels needs the power turned down, so that two APs on channel 1 are far enough apart to be out of each other's range. Lowering the AP's power makes cells smaller, so the same channel can be reused further away without overlap. A common mistake is to leave all APs at full power, which makes cells overlap, and which also makes clients stay attached to a distant AP because it is still loud.

### In practice

Plan a three-AP floor on 2.4 GHz with channels 1, 6 and 11 so that no two neighbouring APs share a channel. On 5 GHz, arrange the channels so each AP's neighbours use different ones, and lower the transmit power so cells do not reach the next AP's cell on the same channel.

To see what channels are around you, use a scanner. On Windows:

```powershell
netsh wlan show networks mode=bssid
```

The output lists each nearby network's BSSID (the AP's radio MAC address), its channel and its signal strength, which Windows shows as a percentage. Count how many networks share your channel: more than a few on one channel means congestion.

### Common mistakes

- Setting 2.4 GHz to 40 MHz because "wider is faster". It overlaps with neighbours and usually slows everyone.
- Leaving every AP at maximum power. The AP can then be heard further than the client can answer, and cells overlap on the same channel.
- Choosing channels 2, 4 or 9 on 2.4 GHz instead of 1, 6 or 11.
- Trusting automatic channel selection without looking at the result.

### Key ideas

- A channel is a slice of a band; 2.4 GHz channels overlap, and 1, 6 and 11 are the non-overlapping set.
- Wider channels carry more data but use more spectrum, add noise and leave fewer channels.
- Co-channel interference makes devices share airtime; adjacent-channel interference corrupts frames.
- Lower power keeps cells small so channels can be reused.
- Automatic channel planning needs checking by a person.

### Key terms

- **Channel width**: how much spectrum one channel uses (20, 40, 80, 160 or 320 MHz).
- **Co-channel interference**: devices on the same channel sharing airtime.
- **Adjacent-channel interference**: overlapping channels corrupting each other.
- **RRM**: Cisco's automatic channel and power management.

## Lesson 4: Wi-Fi standards

Why does a new laptop on the office Wi-Fi sometimes run no faster than the old one, and what do the names "Wi-Fi 6" and "802.11ax" mean? Each new generation of wireless technology is published as a standard, and each raises speed or capacity in a particular way. This lesson explains what the standards are called, how they differ, the two ideas behind the improvements (MIMO and OFDMA), and why a network is held back by its oldest device. By the end you should be able to read a spec sheet and say what a user will really get.

### Two names for one thing

Wi-Fi is the Wi-Fi Alliance's brand name for products built on the IEEE **802.11** standards. The IEEE, the Institute of Electrical and Electronics Engineers, writes the technical standard, and each version gets a letter code such as 802.11n or 802.11ac. Names like that are hard to remember, so the Alliance gives the recent generations simple numbers. Both names appear on equipment and in tickets, so learn to translate between them. A ticket that says "the 802.11ac devices are slow" and one that says "Wi-Fi 5 devices" describe the same hardware.

| Wi-Fi name | IEEE standard | Bands | Notable features |
| --- | --- | --- | --- |
| Wi-Fi 4 | 802.11n | 2.4, 5 GHz | MIMO, 40 MHz channels |
| Wi-Fi 5 | 802.11ac | 5 GHz (most products also have a 2.4 GHz radio) | 80/160 MHz channels, downlink MU-MIMO |
| Wi-Fi 6 | 802.11ax | 2.4, 5 GHz | OFDMA, better use in dense areas |
| Wi-Fi 6E | 802.11ax | 2.4, 5, 6 GHz | adds the 6 GHz band |
| Wi-Fi 7 | 802.11be | 2.4, 5, 6 GHz | 320 MHz channels, multi-link operation |

Older standards still turn up on legacy devices: 802.11b (2.4 GHz, up to 11 Mbps), 802.11a (5 GHz, up to 54 Mbps) and 802.11g (2.4 GHz, up to 54 Mbps).

### MIMO: several streams at once

A single antenna sends one stream of data. **MIMO**, multiple input multiple output, uses several antennas on each side to send more than one stream of data on the same channel at the same time, which multiplies the speed when the signal is good. Wi-Fi 4 introduced it. **MU-MIMO**, multi-user MIMO, goes further: the AP sends separate streams to several clients at once, instead of serving them one after another. Wi-Fi 5 added it for traffic going down from the AP to the clients, and Wi-Fi 6 extended it.

### OFDMA: sharing one transmission

Before Wi-Fi 6, each transmission belonged to a single client at a time, even if the data was tiny. A burst for a chat message or an IoT sensor used a full slot of airtime. **OFDMA**, orthogonal frequency division multiple access, introduced in Wi-Fi 6, splits a channel into smaller units, so one transmission can carry data for several clients together. It does not make one big download faster. It helps when many devices each send small packets, as in a busy office or classroom.

### Reading a spec sheet: streams and channel width

A device's speed depends on two things you can read from its specification: how many **spatial streams** it has and how wide a channel it can use. Streams are written as a product, such as 2x2, meaning two transmit and two receive antennas working together for two streams. A typical laptop has 2x2 and a typical phone has 2x2 or 1x1. Take a Wi-Fi 5 laptop with two streams on an 80 MHz channel: the standard's top rate for that combination is about 867 Mbps. A Wi-Fi 6 laptop with two streams on 80 MHz reaches about 1,201 Mbps. Neither number is what you will measure, but the comparison shows why more streams or a wider channel raise the ceiling, and why a 1x1 phone is slower than a 2x2 laptop on the same AP.

### Why real speeds are lower

The speed on a box, such as "AX3000", is a total of the best case for each radio: widest channel, the most streams, the client very close. Real throughput is a fraction. Wi-Fi is half duplex and shared, as lesson 1 explained, and a lot of every transmission is overhead. Distance, walls and neighbours reduce it further. Treat headline numbers as a way to compare products, never as a promise to a user. A fair expectation is well under the headline: often half or less of the link rate shows up as actual file-transfer speed, and less again when many devices are active.

### The slowest device sets the pace

Everyone on a channel shares airtime. A device on an old standard, or one far away at a low data rate, needs much longer to send the same amount of data, so it uses more of the shared airtime and leaves less for the others. A single old or distant client can drag the rest of the channel down. Standards are **backwards compatible**, so a Wi-Fi 6 AP serves Wi-Fi 4 clients without trouble, but it serves them at Wi-Fi 4 speeds. Buying new APs does not speed up old client devices, whose radios set their limit. It can still help the whole network, because the new AP serves the modern clients faster and so leaves more airtime for the old ones, but it will not make the old ones fast.

### In practice

Check which standard a client actually connected with. On Windows, `netsh wlan show interfaces` shows the `Radio type`, for example `802.11ax`. If a new laptop reports `802.11n` while the AP supports Wi-Fi 6, the laptop is probably on 2.4 GHz, or its driver or the network's security settings have forced a lower mode. Check the band and channel first.

### Common mistakes

- Quoting box speeds, for example "AX3000", as what a user will get.
- Buying new APs and expecting old clients to speed up. The client's radio sets the limit.
- Keeping very old data rates enabled, so a distant legacy client slows the whole channel.
- Mixing up the Wi-Fi name and the IEEE number.

### Key ideas

- Wi-Fi 4, 5, 6, 6E and 7 are the Alliance's names for 802.11n, ac, ax, ax and be.
- MIMO sends several streams at once; MU-MIMO serves several clients at once.
- OFDMA splits a channel so one transmission carries small data for several clients.
- Headline speeds are theoretical maximums; real speeds are a fraction.
- Slow or old devices use more airtime and reduce performance for the rest of the channel.

### Key terms

- **802.11**: the IEEE standard family behind Wi-Fi.
- **MIMO / MU-MIMO**: sending several streams, and to several clients, at once.
- **OFDMA**: splitting a channel among clients within one transmission (Wi-Fi 6 and later).
- **Backwards compatible**: newer equipment can talk to older devices.

## Lesson 5: Signal strength, noise and SNR

A wireless link works only when the receiver can hear the sender clearly, and that means two things: the signal must be strong enough, and it must be louder than the background noise. Signal bars on a screen hide both. This lesson teaches how to measure signal strength and noise, what SNR is, what values are good, and how to use the numbers to tell a weak signal from a noisy channel from a busy one. By the end you should be able to turn "the Wi-Fi is bad" into numbers and a likely cause.

### Signal strength: RSSI

**RSSI**, the received signal strength indicator, is how strong the AP's signal is where the client is, usually shown in dBm. As lesson 1 explained, numbers closer to zero are stronger: -50 dBm is far better than -70 dBm. One caution: vendors calculate RSSI in slightly different ways, so numbers from different devices are approximate and should not be compared exactly. Windows shows a percentage called Signal instead of dBm, which is a simplified scale, so for real measurements use a tool that shows dBm. As a rough guide, -50 dBm is excellent, -60 good, -70 fair and -80 poor. What matters is how steady the value is while the client stays in one place: a reading that jumps around by 10 dB points to interference or multipath.

### Noise and the noise floor

Even without any Wi-Fi traffic, there is some background radio energy: electronic equipment, other networks, and natural radiation. This is the **noise floor**. In a quiet room it is typically around -90 to -95 dBm. Interference raises it. A microwave oven running, a Bluetooth device or a busy neighbouring network on the channel can lift the noise floor by many dB, and then a signal that was fine becomes hard to pick out. A signal is only useful if it stands out above the noise. Typical sources are microwave ovens, Bluetooth, wireless cameras and cordless phones on 2.4 GHz, and other Wi-Fi networks on the same or an overlapping channel. A neighbouring Wi-Fi network counts as noise for you when you cannot decode it, and as shared airtime when you can.

### Signal-to-noise ratio

**SNR**, signal-to-noise ratio, is the gap between the two: signal minus noise, in dB. A signal of -65 dBm with a noise floor of -92 dBm gives an SNR of 27 dB, because -65 minus -92 is 27. The same signal with the noise floor at -75 dBm, because of interference, gives only 10 dB, and the link will be poor even though the signal "looks" fine.

Design guidelines vary by vendor, so check your vendor's advice, but these figures are widely used:

- a signal of -67 dBm or better for voice and video;
- a signal of -70 dBm or better for reliable data;
- below about -80 dBm, connections are unreliable;
- an SNR of 25 dB or more is good, while below about 20 dB users see retries and slow speeds.

### Why quality sets the speed

A client and an AP do not always use the highest speed. They pick a **data rate** from the quality of the link. A cleaner signal, with high SNR, allows a fast, dense encoding. A weaker one needs a slower, more robust encoding, so the same file takes more time on the air. Because Wi-Fi is shared, that extra airtime comes out of everybody's capacity. A weak client does not just run slowly itself. It slows its neighbours too.

The best signs of a poor link are therefore low data rates and **retries**, frames that had to be sent again. These tell you more than the signal bars on the screen. A tool that shows the data rate and the retry percentage is more useful than one that shows only bars.

### Both sides must hear each other

Wi-Fi is a conversation. An AP may transmit at high power, so the phone reports a strong signal of -60 dBm. But a phone transmits with much less power, so the AP may hear it poorly or not at all. The client then shows full bars and cannot load a page. This is why turning up the AP's power does not repair a weak client: the problem is the way back. The better fix is more APs, closer to the clients, with moderate power.

### Reading the numbers

To find the cause, you need measurements in the place where the problem happens, not at your desk. Walk the problem area with a laptop or a survey tool and write down the signal, noise and channel at each point. Then compare against the patterns: a weak signal points to distance or a wall; a strong signal with low SNR points to interference or a high noise floor; and good numbers with slow speeds point to a busy channel with too many devices sharing airtime. Repeat the measurement at a different time of day, because noise and channel use change, and write the times down so that two readings can be compared fairly.

### In practice

Present findings as numbers: "In room B, signal is -78 dBm and noise is -82 dBm because the microwave is on, so SNR is 4 dB." That is far clearer than "Wi-Fi is bad", and it says what to fix.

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

### Key ideas

- RSSI is signal strength in dBm; closer to zero is stronger.
- The noise floor is the background energy, and interference raises it.
- SNR is signal minus noise in dB; about 25 dB or more is good and below 20 dB causes retries.
- A poor link forces slower data rates and retries, which use shared airtime.
- Both the client and the AP must hear each other, so more AP power does not fix a weak client.

### Key terms

- **RSSI**: the received signal strength, shown in dBm.
- **Noise floor**: the background RF energy level.
- **SNR**: signal-to-noise ratio, signal minus noise in dB.
- **Data rate**: the speed the client and AP agree to use, set by link quality.

## Lesson 6: Wi-Fi 6E and Wi-Fi 7

A customer reads about Wi-Fi 7 and asks whether the office needs it. A good answer depends on what is actually wrong, because newer Wi-Fi adds two different things: more radio spectrum, and smarter use of the airtime you already have. This lesson explains what Wi-Fi 6E and Wi-Fi 7 add, the rules that come with the 6 GHz band, and when an upgrade solves a problem and when it does not. By the end you should be able to give that customer an answer based on evidence.

### Wi-Fi 6E: Wi-Fi 6 with a new band

**Wi-Fi 6E** is Wi-Fi 6 (802.11ax) extended into the **6 GHz band** from lesson 2. The "E" stands for extended. It adds no new protocol features. What it adds is a large block of clean spectrum, with many more channels than 5 GHz offers, so more wide channels can be used side by side without overlapping. In a dense office this is the main benefit, since the same number of APs can each have a clean, wide channel instead of sharing a few crowded ones.

The band is clean for a simple reason: only devices built for 6 GHz can use it, so there are no old 802.11a, b, g or n clients in it. Without slow legacy devices taking long turns on the air, the channel is used more efficiently. The price is that Wi-Fi 5 and older Wi-Fi 6 clients cannot use it at all. They stay on 2.4 and 5 GHz, so a 6E access point still needs those radios and its clients are split across bands.

### The rules of the 6 GHz band

Regulators set rules for 6 GHz that differ by country, so always check the local regulatory domain. In many countries an indoor AP must run in **low power indoor (LPI)** mode, with limited power. Higher power may be allowed only when the AP asks an automated frequency control system, which tells it which channels are free in its location, so it does not disturb existing users of the band.

There is also a security rule. Wi-Fi 6E and later require **WPA3** on 6 GHz. A network that is open there must use **Enhanced Open**, also called OWE, which encrypts traffic without a password, and WPA2-only networks are not allowed. This means you must check that your authentication design and your clients support WPA3 before you enable the band, or the SSID will not appear on 6 GHz.

### Wi-Fi 7: what it adds

**Wi-Fi 7** is the standard **802.11be**. It works on 2.4, 5 and 6 GHz, and its main features are:

- **320 MHz channels** in the 6 GHz band, twice the widest channel of Wi-Fi 6, where local rules allow it;
- **4096-QAM**, which packs more bits into each radio symbol when the signal is very clean, giving a higher data rate at short distances;
- **Multi-Link Operation (MLO)**, which lets one client use more than one band or channel at once, for lower delay and steadier throughput, even if one link is disturbed;
- better scheduling, so that part of a channel that is busy can be skipped while the rest is still used.

Think of MLO this way: a laptop with a link to the 5 GHz radio and another to the 6 GHz radio can send data over whichever is clear at that moment, or over both together, instead of being stuck with one channel that a neighbour has just started using. Each feature has a condition. 4096-QAM needs a very strong, clean signal, so it helps near the AP and does nothing at the far edge. A 320 MHz channel needs a lot of free spectrum, which only 6 GHz offers. MLO needs the client to support it too.

### Planning an upgrade

Before recommending anything, gather facts. Count how many of the clients can actually use 6 GHz or Wi-Fi 7: check the radio type of a sample of devices, and look at the model list for the next refresh cycle. Check the AP's wired uplink and the switch port, since a faster radio is wasted behind a 1 Gbps link, and check the power over Ethernet budget, because newer APs often draw more power and an older switch may not supply enough. Look at whether the current problems come from capacity, from coverage or from interference, because the new standards help with the first and last far more than with coverage. Finally, plan to keep the 2.4 and 5 GHz radios in good order, since most clients will still use them for years.

### Speed, range and channel width

The headline speeds of Wi-Fi 7 products are theoretical maximums with ideal conditions, the widest channels and several antennas. Real throughput depends on distance, interference and the client. Remember the trade from lesson 3: wide channels give faster links but fewer non-overlapping channels, so in a dense deployment with many APs, using 320 MHz everywhere will bring back co-channel interference. Narrower channels, such as 80 or 160 MHz, are often a better choice there.

Range is similar to or a little less than 5 GHz, because higher frequencies are absorbed more by walls. A new standard does not replace good AP placement.

### In practice

When a customer asks "Should we buy Wi-Fi 7?", ask first what is broken. The upgrade is useful for:

- dense sites where 5 GHz channels are crowded and 6 GHz clients are present;
- applications that need low delay, where MLO helps;
- new deployments where the AP will stay in service for years.

It does little where users have old clients, where coverage holes are the problem, or where the wired uplink is the bottleneck: a Wi-Fi 7 AP on a 1 Gbps uplink cannot deliver more than 1 Gbps in total.

Check what a client actually negotiated, instead of what the box says. On a Windows laptop:

```powershell
netsh wlan show interfaces
```

Look at the radio type (for example 802.11ax or 802.11be), the band and channel, and the receive and transmit rates. A laptop that shows 5 GHz and a low rate has not used 6 GHz, whatever the AP supports. On the controller or AP, confirm that the 6 GHz radio is enabled, the channel width, and which SSIDs use it. Confirm that the SSID uses WPA3 and that the clients support it.

### Common mistakes

- Believing that Wi-Fi 6E gives new protocol features. It is Wi-Fi 6 with 6 GHz added.
- Expecting old clients to benefit from a new AP's 6 GHz or Wi-Fi 7 features.
- Using 320 MHz channels in a dense deployment and losing the benefit of channel reuse.
- Forgetting that 6 GHz needs WPA3 and enabling it with a WPA2-only SSID design.
- Judging the upgrade by theoretical speeds on a box instead of the clients' real rates.
- Ignoring the wired uplink, power over Ethernet budget and switch ports when planning faster APs.

### Key ideas

- Wi-Fi 6E is Wi-Fi 6 plus the 6 GHz band, with no new protocol features.
- 6 GHz is clean because only new devices use it, but it has regional power rules and requires WPA3.
- Wi-Fi 7 (802.11be) adds 320 MHz channels, 4096-QAM and Multi-Link Operation.
- Each feature depends on conditions: clean signal, free spectrum and client support.
- An upgrade helps dense, capable-client, low-latency sites, and does little for coverage or uplink problems.

### Key terms

- **Wi-Fi 6E**: Wi-Fi 6 operating in the 6 GHz band as well.
- **Wi-Fi 7 (802.11be)**: the standard that adds 320 MHz channels, 4096-QAM and Multi-Link Operation.
- **6 GHz band**: a large block of spectrum for newer Wi-Fi devices only.
- **Multi-Link Operation (MLO)**: a Wi-Fi 7 feature that lets a client use several bands or channels at once.
- **Low power indoor (LPI)**: a 6 GHz mode with limited power for indoor APs.

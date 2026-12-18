# Module 38: Site Surveys and Planning

A wireless network that was never planned usually shows up as "the Wi-Fi is bad in the back corner" tickets. Radio behaves differently in every building, so the way to a reliable design is to measure and model the space before you buy and mount access points (APs), and to check the result afterwards. This module covers the difference between coverage and capacity, predictive and on-site surveys, channel and power planning, the sources of interference you will meet, and how to document a wireless design so the next engineer can run it. Numbers such as signal targets differ between vendors and client types, so treat the values here as common starting points and check your vendor's design guide. Examples use invented sites and private or documentation addresses.

## Lesson 1: Coverage vs capacity

A site can have signal everywhere and still have slow, unreliable Wi-Fi. That is because coverage and capacity are two separate goals, and a design has to meet both.

### Key ideas
- **Coverage** asks: can a device hear an AP well enough to connect and hold a usable data rate at every place it will be used?
- **Capacity** asks: can the APs carry the traffic of all the devices that will use them at the same time?
- Wi-Fi is a **shared, half-duplex medium**. On one channel, only one device transmits at a time, and every AP and client on that channel within earshot takes a turn. The scarce resource is **airtime**, not signal.
- Signal strength is measured as **RSSI** or signal level in **dBm** (decibels relative to one milliwatt). The numbers are negative: -50 dBm is strong, -67 dBm is a common design target for voice and other real-time traffic, and -80 dBm is weak. Every 3 dB change is a doubling or halving of power, and every 10 dB is a factor of ten.
- Strong signal is not enough on its own. **SNR** (signal-to-noise ratio) is the signal minus the **noise floor** (typically around -90 to -95 dBm in a quiet space). Many designs aim for an SNR of about 25 dB or more. Interference raises the noise floor and lowers SNR even when the signal is strong.
- Signal drops with distance and with obstacles. In free space the loss grows by about 6 dB each time the distance doubles. **5 GHz and 6 GHz signals lose more than 2.4 GHz** at the same distance and are blocked more by walls, which is why the higher bands give smaller cells.
- A lower signal means the client falls back to a **lower data rate**. A slow client takes longer to send the same data, so it uses more airtime and slows everyone else on the channel. One far-away client at a low rate can drag a whole cell down.
- **Cell size** is a design choice. Large cells (high power, few APs) give coverage but poor capacity. Small cells (lower power, more APs) give capacity but need careful channel planning so neighbours do not interfere.
- Capacity planning starts with **who and what will connect**: the number of devices per area, the traffic each one generates (a barcode scanner sends little, a video call sends a lot), the bands and standards the devices support, and how many connect at the same time. A common rule of thumb is a few dozen clients per radio at most, but the right figure depends on the traffic. Vendors publish guidance for their APs.
- **Client capability matters.** A phone or scanner with one antenna and an older standard gets a fraction of the speed a modern laptop gets from the same AP. Plan for the weakest device that has to work, not the best.
- **Roaming** is part of coverage. Cells must overlap enough that a moving client finds the next AP before it loses the current one. A typical target is about 15 to 20 percent overlap, and more for fast-moving clients or voice.

### In practice
Check the signal and rate a Windows laptop has right now:

```powershell
netsh wlan show interfaces
```

Look at the `Signal` line (a percentage), `Receive rate` and `Transmit rate`, `Channel` and `Radio type`. On Linux, `iw` reports the signal in dBm:

```bash
iw dev wlan0 link
```

A quick capacity estimate for an office floor of 60 people, each with a laptop and a phone, is 120 devices. If you plan for no more than about 25 active clients per radio, you need at least five radios on one band in the busy area, and in practice more, because not every device sits where the APs are. A planner turns that into AP positions, and a survey confirms them.

Controllers also show how loaded an AP is. On a Cisco Catalyst 9800 wireless controller, this lists the clients and APs:

```text
show wireless client summary
show ap summary
```

### Common mistakes
- Judging a design by the signal-bar icon alone. Bars measure coverage and say nothing about capacity or noise.
- Turning AP power up to "fix" weak coverage. The AP may reach farther, but the client's much weaker radio cannot answer, so the link is still poor, and the larger cell creates more co-channel interference.
- Planning for the number of users instead of the number of devices.
- Designing for the best device on the network when the scanners, printers or handsets are the weakest.
- Ignoring roaming overlap, which leaves clients stuck on a distant AP.

### Key terms
- **Coverage**: whether a signal strong enough to use reaches the whole area.
- **Capacity**: how much traffic the APs can carry at the same time.
- **Airtime**: the time a channel is available to transmit, shared by all devices on it.
- **RSSI**: a received signal strength figure, usually shown in dBm.
- **SNR**: the difference between signal and noise, in dB.

## Lesson 2: Predictive and on-site surveys

A **wireless site survey** is how you find out how radio behaves in a particular building. There are two main kinds, and most projects use both.

### Key ideas
- A **predictive survey** (a "virtual" or design survey) is done in software. You load the floor plan, set its scale, mark the walls and other obstacles and their materials, choose AP models and antennas, and place APs. The tool calculates the expected coverage and shows it as a **heat map**.
- A predictive survey is fast, cheap and done before anything is bought. Its accuracy depends on the quality of the floor plan and on the attenuation values you give each wall. It can be wrong where the real building differs from the drawing.
- An **on-site survey** is done in the real building with real equipment, using a survey tool and a laptop or a dedicated survey device. It captures what is actually there.
- An **AP-on-a-stick** survey (a pre-deployment survey of a proposed layout) uses a real AP on a tripod or pole at the planned height and power. You walk the area and record the signal from that AP and from neighbours. This tests the predictive design before cables are run.
- There are three modes of measurement:
  - **Passive** survey: the survey adapter listens on all channels and records every AP it hears, with signal and noise. It shows coverage, interference and overlap but does not connect.
  - **Active** survey: the survey device joins the network and measures real throughput, latency, packet loss and retries. It shows what a user would experience.
  - **Spectrum** survey: a spectrum analyzer shows radio energy that is not Wi-Fi at all, such as a microwave oven or a wireless camera.
- A **post-deployment** (validation) survey is done after the APs are installed. It confirms the targets are met and finds gaps that the plan missed. Run one again after any large change to the building or the layout.
- Always **survey with the client you will support**, or at least a device with similar radios and antennas. A laptop with a strong adapter makes a weak scanner's coverage look better than it is.
- Survey in the **same conditions users will have**: with doors in their normal state, shelves stocked, and the building busy. A warehouse surveyed empty gives better results than one full of stock.
- Common tools include Ekahau, NetAlly (AirMagnet), and Hamina for planning and surveys. Basic checks need no special tool: `netsh` on Windows, `iw` on Linux, and the built-in wireless diagnostics on macOS.

### In practice
List nearby APs and their signals from a Windows laptop:

```powershell
netsh wlan show networks mode=bssid
```

Each entry shows the SSID, the BSSID (the AP radio's MAC address), the signal as a percentage, the band, and the channel. On Linux:

```bash
sudo iw dev wlan0 scan | grep -E "SSID|freq|signal"
```

A typical on-site walk has five steps:

1. Load the floor plan into the survey tool and calibrate its scale against a known distance.
2. Place the AP on its pole at the planned height, with the planned model, power and channel.
3. Walk a path that covers every place a device will be used, clicking the map as you go.
4. Move the AP to the next planned position and repeat.
5. Review the heat maps against the design targets, and adjust positions, power or AP count.

### Common mistakes
- Trusting a predictive survey without checking the wall and shelf materials it assumed.
- Surveying with a laptop and assuming phones and scanners will do as well.
- Surveying at 2.4 GHz only, or at 5 GHz only, when clients use both.
- Surveying an empty building and then filling it with stock, people and equipment.
- Skipping the post-deployment survey, so the first test is the users' complaints.

### Key terms
- **Predictive survey**: a software model of coverage built from a floor plan.
- **On-site survey**: measurement of real signal in the real building.
- **AP-on-a-stick**: testing a planned AP position with a real AP on a pole.
- **Heat map**: a map coloured by signal strength or another measurement.
- **Spectrum analysis**: viewing all radio energy on a band, not only Wi-Fi.

## Lesson 3: Channel and power planning

Once the APs are in the right places, you decide which channel and how much power each radio uses. Adjacent APs on the same channel share airtime. The goal is for neighbouring APs to use different channels and to hear each other quietly.

### Key ideas
- A **channel** is a slice of a band. A **channel width** is how wide that slice is: 20, 40, 80 or 160 MHz. Wider channels give higher peak speed but leave fewer channels, and they are more likely to meet interference.
- **2.4 GHz** has 11 channels in the US and 13 in many other regions. Each is about 22 MHz wide and they are only 5 MHz apart, so most overlap. Only **channels 1, 6 and 11** (20 MHz) do not overlap, and they are the standard plan. Use 20 MHz width on 2.4 GHz.
- **5 GHz** has 25 non-overlapping 20 MHz channels in the US. Some of them are **DFS** (Dynamic Frequency Selection) channels, shared with weather and other radar. If an AP detects radar it must leave the channel, usually for at least 30 minutes, and clients are disrupted. Plan to have enough non-DFS channels or accept the risk.
- **6 GHz** (Wi-Fi 6E and Wi-Fi 7) adds 1,200 MHz in the US, which is 59 channels of 20 MHz, with many fewer legacy devices. It needs WPA3, and rules differ between countries, including how power is limited. Only newer clients can use it.
- Two nearby APs on the same channel are **co-channel**. They do not corrupt each other's frames; they take turns, which cuts capacity. That is **co-channel contention**. Adjacent APs on overlapping channels (for example 2.4 GHz channels 3 and 6) are worse, because they corrupt each other's frames. This is **adjacent-channel interference**.
- A **channel reuse plan** repeats the same channels in a pattern so that no AP has a neighbour on its own channel within hearing range. With three channels in 2.4 GHz it is hard, which is why many designs use 5 GHz as the main band and keep 2.4 GHz for clients that need it, or turn some 2.4 GHz radios off.
- **Transmit power** sets cell size. Power is set per radio, in dBm or in levels (vendor-specific). Smaller cells let channels be reused more often.
- **Power is asymmetric.** An AP may transmit at 20 dBm or more, while a phone transmits at about 10 to 15 dBm. A client can hear an AP that it cannot answer. Set AP power close to what clients can match, not as high as the AP allows.
- A common pattern is **2.4 GHz radios at lower power than 5 GHz radios** (about 6 dB less), so that clients prefer 5 GHz where it is available.
- Many controllers run **automatic radio management**, called RRM on Cisco, which picks channels and power from what the APs hear. It is a good start. Do not let it change channels in a way that disrupts fixed devices, and check what it chose after the survey.
- **Minimum data rates** are a related setting. Disabling the lowest rates (for example 1, 2, 5.5 and 11 Mbps on 2.4 GHz) stops very slow clients from using up airtime and shrinks the effective cell, so clients roam sooner. Check that your oldest device still works first.
- High-ceiling spaces such as warehouses often need **directional antennas** to aim signal down aisles, and APs mounted so that shelves do not sit between the AP and the client.

### In practice
Check which channels nearby APs use, to avoid the busiest ones. On Windows:

```powershell
netsh wlan show networks mode=bssid | Select-String "SSID","Channel","Signal"
```

On a Cisco Catalyst 9800 controller, show the channel and power of each AP radio on 5 GHz:

```text
show ap dot11 5ghz summary
```

A simple 2.4 GHz plan for a row of APs, A to F, repeats channels 1, 6 and 11 so that no two neighbours match:

```text
AP-A: 1    AP-B: 6    AP-C: 11
AP-D: 1    AP-E: 6    AP-F: 11
```

In a real building you check this in two dimensions, including the floor above and below, because radio goes through ceilings too.

### Common mistakes
- Using 40 MHz or wider channels on 2.4 GHz, which leaves no room for a clean reuse plan.
- Using channels 2, 3, 4, 5, 7, 8, 9 or 10 on 2.4 GHz, which overlap the standard three.
- Setting every AP to maximum power.
- Using DFS channels in a place with real radar nearby, and not expecting channel changes.
- Letting automatic channel selection run unchecked, then wondering why scanners drop.
- Forgetting the floors above and below when checking co-channel overlap.

### Key terms
- **Channel width**: how much spectrum a channel uses, such as 20 or 80 MHz.
- **DFS**: rules that make an AP move off a channel when it detects radar.
- **Co-channel contention**: nearby APs on the same channel taking turns on the air.
- **Channel reuse**: repeating channels in a pattern so neighbours differ.
- **Transmit power**: how strongly an AP radio sends, which sets its cell size.

## Lesson 4: Sources of interference

**Interference** is anything that stops a receiver from hearing the signal it wants. Some is from other Wi-Fi, and some is from things that are not Wi-Fi at all. Finding the source is the first step to fixing it.

### Key ideas
- **Co-channel and adjacent-channel interference** come from Wi-Fi itself: neighbouring APs, your own APs on the wrong channels, and nearby buildings.
- **Non-Wi-Fi interference** comes from other devices that use the same unlicensed bands. On 2.4 GHz the common ones are **microwave ovens**, **Bluetooth** devices, **Zigbee** and other IoT radios, cordless phones, baby monitors, wireless cameras and wireless video links.
- 5 GHz is much quieter, but not empty. Some cordless phones and wireless video links use it, and **radar** triggers DFS channel changes.
- **Multipath** is not an outside source but it hurts the same way. Radio waves bounce off metal and other surfaces and arrive at the receiver by several paths with slight delays, which can cancel or blur each other. Metal shelving, racks, machinery and glass produce a lot of it. Modern Wi-Fi uses multipath well in some cases (MIMO), but a very reflective space still lowers quality.
- **Attenuation** is signal lost passing through materials. Drywall and glass cost a few dB. Brick, concrete and tiled walls cost more. **Metal** reflects or blocks almost all of it. Water absorbs it, so people, plants and stacked liquids matter. A warehouse of full metal shelving and stock is a hard environment because of both multipath and blocking. Exact values differ with thickness and frequency, so use measured values.
- **Signs of interference**: high retry rates, low data rates despite good signal, a noise floor well above the normal -90 to -95 dBm, a channel that is busy even when few devices use it, and problems that come and go with a pattern (every lunchtime when the microwave runs).
- A **spectrum analyzer** is the right tool. It shows energy by frequency over time, and the shape tells you the type of device: a microwave oven makes a broad, regular burst, and a Bluetooth device hops across the band.
- Fixes, in order of preference: remove or move the source, move your APs and clients to a different band (especially 5 GHz or 6 GHz), change channels, change AP positions or antennas, and add shielding only as a last resort.
- A **rogue AP** or a neighbour's AP that is on your channel is also interference. Your WLAN controller reports the APs it hears that are not yours.

### In practice
Check from a Linux laptop how busy each channel is, and how many APs share it:

```bash
sudo iw dev wlan0 scan | grep -E "freq:|SSID:"
```

If the same frequency appears many times, that channel is crowded. For retries and noise, controllers expose per-radio statistics, and survey tools show them as maps. When a complaint is reported:

1. Ask when and where it happens, and whether it is at a regular time.
2. Look at the AP's channel utilisation and noise at that time.
3. Use a spectrum analyzer on site to see what else is transmitting.
4. Fix the source or move off the band, then measure again.

### Common mistakes
- Blaming the AP when the cause is an outside device such as a microwave oven or a camera.
- Changing channels without first finding out whether the problem is interference at all. Signal that is weak is a coverage problem, not interference.
- Ignoring the floors above and below, and neighbouring tenants.
- Surveying empty and forgetting that metal stock and people change the signal.
- Using a Wi-Fi-only survey tool and so never seeing non-Wi-Fi interference.

### Key terms
- **Interference**: unwanted energy that makes a wanted signal hard to receive.
- **Noise floor**: the background radio energy level, in dBm.
- **Multipath**: signal arriving by several reflected paths at slightly different times.
- **Attenuation**: loss of signal strength passing through a material or distance.
- **Spectrum analyzer**: a tool that shows radio energy by frequency, whatever its source.

## Lesson 5: Document a wireless design

A wireless design that only lives in the head of the person who built it is a risk. A written design lets someone else troubleshoot, expand and audit the network, and it shows the customer what they bought and why.

### Key ideas
- Document the **requirements** first: who and what will connect, the applications and their needs (for example scanners that need seamless roaming), the target signal and SNR, the bands and standards to support, and the security model. Include anything the design assumes, such as "all scanners support 5 GHz".
- Include the **floor plans** with AP positions marked and labelled, mounting heights and orientations, antenna types, and the coverage heat maps at each band that show the targets are met.
- Record the **channel and power plan** for every radio: AP name, model, band, channel, width and power, and the reason for any manual choice.
- Record the **network side**: SSIDs and their security, the VLAN and IP subnet for each SSID, the switch port and PoE needs of each AP, the controller or cloud management it joins, and the RADIUS and DHCP servers it relies on.
- Include the **survey results**: how it was done (predictive, on-site, post-deployment), with which tools and client devices, on which date, and the conditions at the time.
- Record **assumptions, limits and risks**: wall and shelf materials assumed, areas with reduced coverage on purpose, known sources of interference, and DFS channels in use.
- Add an **as-built** record after installation: the final AP locations and any changes from the plan, the cable and port numbers, and serial numbers.
- Keep a **bill of materials**: APs, antennas, mounts, switches, licences and cabling.
- Define **acceptance tests**, for example: signal at -67 dBm or better and SNR of 25 dB or better in all work areas, a roaming test along the main aisle with no dropped call, and a throughput test in the busiest zone.
- Store the document where the team will find it, and **update it with every change** to the network. A document that is out of date is worse than none, because people trust it.

### In practice
A short design summary for a small site might look like this (all names, addresses and secrets are examples):

```text
Site: Warehouse A, 12,000 square metres, 9 m ceiling
Clients: handheld scanners (5 GHz, one antenna), laptops
Targets: -67 dBm and 25 dB SNR in all aisles, seamless roaming

SSID        Security          VLAN  Subnet
Scanners    WPA2-Enterprise   30    10.30.0.0/22
Guest       Open + captive    90    192.168.90.0/24

AP    Model         Mount  5 GHz ch/width/power   2.4 GHz
AP-01 Example-AP-A  Pole   36 / 20 / 14 dBm       off
AP-02 Example-AP-A  Pole   149 / 20 / 14 dBm      off
AP-03 Example-AP-A  Pole   44 / 20 / 14 dBm       off
```

Review the design with a checklist before sign-off: every area meets the target in the heat map, every AP has a channel that differs from its neighbours, every SSID maps to a VLAN, every AP has a port with enough PoE, and the acceptance tests are written.

### Common mistakes
- Writing the document once and never updating it.
- Recording AP positions on a plan but not the channels, power and ports.
- Leaving out the assumptions, so nobody knows which results depend on them.
- Storing the design only on one person's laptop.
- Documenting what was planned and not what was built.

### Key terms
- **Requirements**: what the network has to do, written before design begins.
- **As-built**: a record of what was actually installed.
- **Channel plan**: the channel, width and power chosen for each AP radio.
- **Acceptance test**: a check that proves the design meets its targets.
- **Bill of materials**: the list of equipment and licences used.

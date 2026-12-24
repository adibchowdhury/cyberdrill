# Module 38: Site Surveys and Planning

A wireless network that was never planned usually shows up as "the Wi-Fi is bad in the back corner" tickets. Radio behaves differently in every building, so the way to a reliable design is to measure and model the space before you buy and mount access points (APs), and to check the result afterwards. This module covers the difference between coverage and capacity, predictive and on-site surveys, channel and power planning, the sources of interference you will meet, and how to document a wireless design so the next engineer can run it. Numbers such as signal targets differ between vendors and client types, so treat the values here as common starting points and check your vendor's design guide. Examples use invented sites and private or documentation addresses.

## Lesson 1: Coverage vs capacity

Northgate Foods, an invented food distributor, has just opened a new site: a single-storey warehouse of about 12,000 square metres with a two-storey office block on one end. On the first Monday the warehouse supervisor opens a ticket: "Wi-Fi shows full bars everywhere, but the scanners keep freezing in the afternoon." Nothing is broken. The network was designed to reach every corner and was never designed to carry the load that arrives at two o'clock. By the end of this lesson you will be able to explain why a site can have signal everywhere and still feel slow, read the numbers that describe signal quality, and work out roughly how many access points a space needs for the people and devices in it.

### Why full bars are not the whole story

Wireless design has two separate goals. **Coverage** asks whether a device can hear an access point well enough to connect and hold a usable speed at every place it will be used. **Capacity** asks whether the access points can carry the traffic of everything using them at the same moment. The bars icon on a laptop measures only the first. It tells you nothing about how many other devices are competing for the same AP, or about interference.

An everyday comparison helps. A lecture hall can have a microphone that reaches every seat, which is coverage. If two hundred people try to ask questions at once, only one can be heard at a time, and that is a capacity problem no better microphone can fix. At Northgate, the afternoon freeze is exactly this: forty scanners and two dozen laptops are all talking through the same few radios while the signal is perfect.

### How signal strength is measured

You need a few measurements to talk about coverage precisely. A radio receiver reports **RSSI** (received signal strength indicator), which most tools show as a signal level in **dBm**, decibels relative to one milliwatt. The values are negative because the signal that arrives is a tiny fraction of a milliwatt. Closer to zero is stronger: -50 dBm is excellent, -67 dBm is a common design target for voice and other real-time traffic, and -80 dBm is weak enough that connections become unreliable. Two rules of thumb make decibels easy to reason about: every 3 dB change doubles or halves the power, and every 10 dB is a factor of ten.

Signal alone is not enough, because a receiver also has to pick the signal out of background radio energy. That background is the **noise floor**, typically around -90 to -95 dBm in a quiet space. The gap between signal and noise is the **SNR** (signal-to-noise ratio), in dB. A signal of -60 dBm over a noise floor of -92 dBm gives an SNR of 32 dB, which is healthy. The same -60 dBm signal with the noise floor raised to -75 dBm by interference gives only 15 dB, and the link will be poor even though the signal looks strong. Many designs aim for an SNR of about 25 dB or better.

Signal falls with distance and with obstacles. In open space the signal loses about 6 dB each time the distance doubles, so an AP that gives -55 dBm at 10 metres gives about -61 dBm at 20 metres and -67 dBm at 40 metres. Higher frequencies lose more: at the same distance, 5 GHz arrives about 7 dB weaker than 2.4 GHz, and walls absorb more of it as well. That is why a 5 GHz cell is smaller than a 2.4 GHz cell from the same AP.

### Airtime: the real limit on capacity

Wi-Fi is a shared, half-duplex medium. On one channel only one device can transmit at a time, and every AP and client on that channel within earshot takes turns. Before sending, a device listens, and if the channel is busy it waits a random short time and tries again. The scarce resource is therefore **airtime**, the share of each second a channel is free to carry data, and not the signal.

This is why slow clients are so costly. Data rate depends on signal quality: a client with a strong signal may transfer at several hundred megabits per second, while a client at the edge of the cell may fall back to a rate a hundred times lower. Sending the same 1 MB file takes the slow client far longer, so it holds the channel far longer, and everyone else waits. One scanner at the far end of an aisle, linked at a low rate, can drag down the whole cell. Good design therefore keeps clients close to an AP so they connect at high rates, and sends less data per client by sharing the load across more radios.

### Planning for the load

Capacity planning starts with a count of what will connect, and the unit is devices, not people. Northgate's office floor has 60 staff, each with a laptop and a phone, so 120 devices. Next you ask what each device does. A barcode scanner sends tiny messages, a laptop on a video call sends continuous streams. Then you ask what each device supports: bands, standards and number of antennas. A scanner with one antenna and an older standard gets a fraction of the speed a modern laptop gets from the same AP, and it is usually the device the business cannot work without, so plan for the weakest device that must work.

A common planning rule is to limit the number of active clients on a radio to a few dozen, and vendors publish their own guidance for each AP model because the right figure depends on traffic. If you plan for at most 25 active clients per radio on one band, 120 devices need at least five radios on that band in the busy area. More, smaller cells give more capacity, but they need careful channel planning (next lessons) so neighbours do not interfere. Fewer, large cells give coverage with little capacity. **Cell size** is therefore a design decision, and it is mostly set by how close together you place APs and how much power they use.

### Overlap and roaming

Coverage also has to work for people who move. A scanner carried down an aisle must leave one AP and join the next without a pause. The client decides when to roam, and it can only do so if it can already hear the next AP before it loses the current one. Designers therefore make neighbouring cells overlap. Cisco's design guidance suggests about 10 to 15 percent overlap of the coverage area for data and 15 to 20 percent for voice, so use the higher figure for scanners and handsets that move while in use. Too little overlap leaves gaps where calls drop. Too much overlap puts many APs within earshot of each other, which makes them share airtime and brings back the capacity problem.

### In practice

Check the signal and rate a Windows laptop has right now:

```powershell
netsh wlan show interfaces
```

Look at the `Signal` line (a percentage Windows derives from the radio's reading, not a dBm value), `Receive rate` and `Transmit rate`, `Channel` and `Radio type`. A low transmit rate with a good signal percentage points to interference or a weak client radio. On Linux, `iw` reports the signal in dBm and the rates the link is using:

```bash
iw dev wlan0 link
```

Controllers also show how loaded an AP is. On a Cisco Catalyst 9800 wireless controller, these list the clients and the APs:

```text
show wireless client summary
show ap summary
```

If one AP shows dozens of clients while its neighbours show few, the clients are not spreading across the cells you designed, which is a capacity and overlap question.

### Common mistakes
- Judging a design by the signal-bar icon alone. Bars measure coverage and say nothing about capacity or noise.
- Turning AP power up to "fix" weak coverage. The AP may reach farther, but the client's much weaker radio cannot answer, so the link is still poor, and the larger cell creates more co-channel interference.
- Planning for the number of users instead of the number of devices.
- Designing for the best device on the network when the scanners, printers or handsets are the weakest.
- Ignoring roaming overlap, which leaves clients stuck on a distant AP.

### Key ideas
- Coverage is whether a usable signal reaches every place. Capacity is whether the APs can carry everyone's traffic at once. A design must meet both.
- Signal is read in negative dBm. About -67 dBm is a common target for real-time traffic, and a healthy link also has an SNR of about 25 dB or more.
- Wi-Fi is shared and half-duplex, so airtime is the scarce resource. Slow clients use more airtime and slow everyone else.
- Plan capacity from the count of devices, what they do and what they support, and plan for the weakest one.
- Cells must overlap enough for roaming, but not so much that APs crowd each other.

### Key terms
- **Coverage**: whether a signal strong enough to use reaches the whole area.
- **Capacity**: how much traffic the APs can carry at the same time.
- **Airtime**: the time a channel is available to transmit, shared by all devices on it.
- **RSSI**: a received signal strength figure, usually shown in dBm.
- **SNR**: the difference between signal and noise, in dB.
- **Cell size**: the area one AP radio serves, set by power and placement.

## Lesson 2: Predictive and on-site surveys

Northgate's new site has been wired, but nobody has mounted a single access point yet, and the quote on the manager's desk says "24 APs". Where do they go? How do you know 24 is right and not 14 or 40? A **wireless site survey** is how you answer that: a structured way to find out how radio behaves in this particular building. There are several kinds, and most projects use more than one. After this lesson you will be able to explain what each kind is for, when to use it, and what it can and cannot tell you.

### Why a survey is needed

Radio is invisible, and the same AP gives a very different result in a glass office, a brick corridor and a warehouse full of metal racking. Rules of thumb such as "one AP per 200 square metres" get you to a rough budget, but they cannot see your building. Guessing leads to one of two failures: dead areas that generate tickets, or far more APs than needed, which wastes money and causes interference between them. A survey replaces guessing with a model first and measurement second. You model before you buy so you can place and count APs on paper, and you measure to confirm the model matches reality.

### Predictive surveys: design on a computer

A **predictive survey**, sometimes called a virtual or design survey, is done in software before anything is installed. You load the floor plan and set its scale by telling the tool one known distance. You then draw the walls and other obstacles and tell the tool what each is made of, because brick, drywall, glass and metal absorb different amounts of signal. You pick the AP model and antenna, place the APs, and the tool calculates the expected signal and shows it as a **heat map**, a plan coloured by strength so weak areas stand out.

The strength of a predictive survey is speed and cost: you can try ten layouts in an afternoon without leaving your desk, and the output gives you an AP count and a bill of materials. Its weakness is that it is only as good as what you feed it. If the floor plan is out of date, or the tool assumes a wall is drywall when it is actually concrete block, the heat map will be confidently wrong. Treat it as a first draft that needs checking.

### AP-on-a-stick: testing the plan with real hardware

To test the draft before cables are run, you do an **AP-on-a-stick** survey, also called a pre-deployment survey. You mount a real AP of the planned model on a tripod or pole at the planned height, set to the planned power and channel, and walk the area with a survey tool measuring what you hear. At Northgate you might stand an AP at the planned position by loading dock 3 and walk the aisles to see where it fades to -67 dBm, then compare that boundary with what the predictive model promised. If the model said 30 metres and reality gives 20, you now know to adjust the model's wall and rack assumptions and re-run the design before buying 24 APs.

### Three ways to measure

Whatever the survey, the measuring device works in one of three modes, each answering a different question.

A **passive** survey has the survey adapter listen on all channels without joining any network. It records every AP it hears with the signal and noise at that point. It is the usual way to measure coverage, overlap between APs and the presence of other people's networks, and it needs no password.

An **active** survey has the survey device join the network and test it as a client would: real throughput, latency, packet loss and retries. It shows what a user would experience, which signal level alone cannot tell you. It needs a working network, so it is used after installation.

A **spectrum** survey uses a spectrum analyzer, a device that shows radio energy by frequency whether or not it is Wi-Fi. It finds the things a Wi-Fi adapter cannot see at all, such as a microwave oven, a wireless video link or a faulty fluorescent fitting. Lesson 4 returns to these.

### Surveying honestly

A survey is only worth what the conditions of the measurement were. Three habits matter. First, survey with the device you will support, or one with similar radios and antennas. A laptop with a strong adapter makes a scanner's coverage look better than it is, so a survey done only with a laptop would promise coverage the scanners cannot use. Second, survey under the conditions users will have: doors in their normal state, shelves stocked, people present. A warehouse measured empty will behave very differently full of stock, because metal and water-filled goods absorb and reflect signal. Third, measure every band the clients use, 2.4 GHz and 5 GHz and, where supported, 6 GHz, since each band behaves differently.

### After installation: validation

When the APs are installed and powered, a **post-deployment** (validation) survey confirms the design meets its targets and finds gaps the plan missed, such as an AP mounted behind a steel beam. Run it again after any large change to the building or the layout, for example when the warehouse adds a new row of racking. Validation usually combines the modes above: a passive walk to confirm signal, SNR and overlap against the targets, an active test along the busiest aisle to confirm real throughput and a clean roam, and a quick spectrum check for anything new. If a spot fails, you fix it by moving an AP, changing its power or adding one, then measure that spot again. The result becomes part of the design record, which Lesson 5 covers.

### In practice

List nearby APs and their signals from a Windows laptop:

```powershell
netsh wlan show networks mode=bssid
```

Each entry shows the SSID, the BSSID (the AP radio's MAC address), the signal as a percentage, the radio type and the channel; recent Windows versions also show the band. On Linux:

```bash
sudo iw dev wlan0 scan | grep -E "SSID|freq|signal"
```

These checks are fine for a quick look at a single spot. A real survey uses a dedicated tool such as Ekahau, NetAlly AirMagnet Survey or Hamina, which records measurements as you walk and draws the heat maps. A typical on-site walk has five steps:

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

### Key ideas
- A survey replaces guessing: model the building first, then measure to confirm.
- A predictive survey is a software model from a floor plan. It is fast and cheap but only as accurate as its inputs.
- AP-on-a-stick tests the planned positions with a real AP before installation.
- Passive surveys record signals, active surveys test real client performance, and spectrum surveys show non-Wi-Fi energy.
- Survey with the real client types, in realistic conditions, on every band in use, and validate after installation.

### Key terms
- **Predictive survey**: a software model of coverage built from a floor plan.
- **On-site survey**: measurement of real signal in the real building.
- **AP-on-a-stick**: testing a planned AP position with a real AP on a pole.
- **Heat map**: a map coloured by signal strength or another measurement.
- **Spectrum analysis**: viewing all radio energy on a band, not only Wi-Fi.

## Lesson 3: Channel and power planning

Suppose the Northgate APs are in the right places and all of them came out of the box on the same default channel. The result is easy to predict. Every AP in earshot of another has to share the same airtime, so adding more APs adds no capacity and may even reduce it. Planning channels and power is how you turn a pile of access points into a network where neighbouring cells do not get in each other's way. By the end of this lesson you will be able to explain what a channel is, choose a sensible channel plan for each band, and explain how transmit power changes the size of a cell.

### Channels and channel width

A **channel** is a slice of a radio band, and each AP radio uses one at a time. The **channel width** is how wide the slice is: 20, 40, 80 or 160 MHz. A wider channel carries more data per second, like a wider road, but there is a fixed amount of spectrum in each band, so wide channels leave fewer of them to go around, and they are more likely to run into interference. Most business designs use 20 MHz on 2.4 GHz and 20 or 40 MHz on 5 GHz, and keep 80 MHz and above for special cases with few APs.

### The three-channel plan on 2.4 GHz

The 2.4 GHz band is crowded and narrow. It has 11 channels in the United States and 13 in many other regions, each about 22 MHz wide but spaced only 5 MHz apart, so most of them overlap with their neighbours. Only channels 1, 6 and 11 do not overlap, so they form the standard 2.4 GHz plan. Use only those three, at 20 MHz width. Choosing channel 3 because 1 and 6 look busy is a mistake, because channel 3 overlaps both.

Overlap matters because of how the two kinds of conflict differ. Two APs on the same channel, called **co-channel**, can decode each other and politely take turns on the air. That costs capacity but does no damage, and it is called **co-channel contention**. Two APs on overlapping but different channels, such as 3 and 6, cannot decode each other, so each one's transmissions look like noise to the other. That is **adjacent-channel interference**, and it is worse, because frames are corrupted and resent. With only three clean channels, it is hard to arrange cells so that no AP has a neighbour on its channel, which is why many designs make 5 GHz the main band and keep 2.4 GHz for the few devices that need it.

### 5 GHz, DFS and 6 GHz

The 5 GHz band has far more room: 25 non-overlapping 20 MHz channels in the United States. A **channel reuse plan** then repeats the same channels in a pattern so that no AP has a same-channel neighbour within hearing range. For a row of APs in 2.4 GHz it looks like this:

| AP | A | B | C | D | E | F |
| --- | --- | --- | --- | --- | --- | --- |
| Channel | 1 | 6 | 11 | 1 | 6 | 11 |

Some 5 GHz channels are **DFS** (Dynamic Frequency Selection) channels, shared with weather and other radar. Regulations require an AP on a DFS channel to listen for radar and, if it detects any, to leave the channel and stay off it for a period, usually at least 30 minutes. Cisco notes a short service outage while an AP moves channel, so clients on that AP lose service for a moment. In most buildings radar is never detected and DFS channels are very useful, but near an airport or a weather station, plan on having enough non-DFS channels for the devices that cannot tolerate a disconnect.

The 6 GHz band, used by Wi-Fi 6E and Wi-Fi 7, adds 1,200 MHz in the United States, which is 59 channels of 20 MHz, and almost no old devices. It requires WPA3 security, and the rules, including power limits, differ between countries. Only newer clients can use it, so it complements 5 GHz rather than replacing it.

### Transmit power and cell size

Channels decide who shares airtime. **Transmit power** decides who can hear whom. Raising the power of an AP enlarges its cell, which means more clients can hear it but also more other APs can hear it, which pushes their channels into contention. Lowering power shrinks the cell, and small cells let channels be reused more often, which gives more capacity.

There is a catch. Power is asymmetric. An AP may transmit at 20 dBm or more, while a phone transmits at roughly 10 to 15 dBm and has a much smaller antenna. A phone can hear a loud AP long after the AP can no longer hear the phone, so the signal bars look fine while the connection is poor. Set AP power close to what the clients can match, not as high as the AP allows. A common starting point is to run 2.4 GHz radios at lower power than 5 GHz radios, by about 6 dB, so that dual-band clients prefer 5 GHz.

### Letting software help, and setting the lowest rate

Most controllers run **automatic radio management**, called RRM on Cisco, which picks channels and power from what the APs hear from each other. It is a good start, and for large networks it is the only practical way to keep up with changes. Review what it chose after the survey, and restrict it where fixed devices such as scanners or voice handsets must not be moved without warning.

A related control is the **minimum data rate**. Disabling the lowest rates, such as 1, 2, 5.5 and 11 Mbps on 2.4 GHz, stops very slow clients from consuming airtime and effectively shrinks the cell so clients roam sooner. Check that your oldest required device still works before you apply it. In high-ceiling spaces such as a warehouse, directional antennas aim signal down aisles, and APs mounted so that shelving does not sit between them and the clients.

### In practice

Check which channels nearby APs use, to avoid the busiest ones. On Windows:

```powershell
netsh wlan show networks mode=bssid | Select-String "SSID","Channel","Signal"
```

On a Cisco Catalyst 9800 controller, show the channel and power of each AP radio on 5 GHz:

```text
show ap dot11 5ghz summary
```

A real building needs the plan checked in three dimensions, because radio goes through ceilings. If the office block's first-floor AP is on channel 1, the AP directly above should not be.

### Common mistakes
- Using 40 MHz or wider channels on 2.4 GHz, which leaves no room for a clean reuse plan.
- Using channels 2, 3, 4, 5, 7, 8, 9 or 10 on 2.4 GHz, which overlap the standard three.
- Setting every AP to maximum power.
- Using DFS channels in a place with real radar nearby, and not expecting channel changes.
- Letting automatic channel selection run unchecked, then wondering why scanners drop.
- Forgetting the floors above and below when checking co-channel overlap.

### Key ideas
- A channel is a slice of a band. Wider channels are faster but there are fewer of them.
- On 2.4 GHz use only channels 1, 6 and 11 at 20 MHz. Same-channel neighbours share airtime. Overlapping neighbours corrupt each other, which is worse.
- 5 GHz offers many more channels, some of which are DFS and can force a move when radar is detected. 6 GHz adds more still, with WPA3 and newer clients only.
- Transmit power sets cell size. Smaller cells allow more channel reuse, and AP power should be matched to what clients can answer.
- Automatic radio management is a good start but needs review.

### Key terms
- **Channel width**: how much spectrum a channel uses, such as 20 or 80 MHz.
- **DFS**: rules that make an AP move off a channel when it detects radar.
- **Co-channel contention**: nearby APs on the same channel taking turns on the air.
- **Channel reuse**: repeating channels in a pattern so neighbours differ.
- **Transmit power**: how strongly an AP radio sends, which sets its cell size.
- **RRM**: radio resource management, automatic channel and power selection.

## Lesson 4: Sources of interference

At Northgate, the break room scanners lose their connection every day around half past twelve, then recover. The AP is fine, the signal bars are full, and the logs show nothing wrong. Anyone who has watched a microwave oven near a laptop can guess why. **Interference** is anything that stops a receiver from hearing the signal it wants, and some of it has nothing to do with Wi-Fi. After this lesson you will be able to tell interference from weak coverage, name the common sources, and describe how to find and remove them.

### Interference or weak signal?

Two different problems feel the same to a user, and the fixes are different. **Weak signal** is a coverage problem: the wanted signal is too faint, the client sits at low data rates and the cure is a better AP position, more APs or less obstruction. **Interference** is a noise problem: the signal may be strong but something else is shouting over it, so the noise floor rises and SNR falls. Changing channels will not fix a coverage problem, and adding APs will not fix a microwave oven. Check the signal level first, then the noise and SNR.

The signs of interference are consistent. Data rates are low even though the signal is strong. The retry rate is high, meaning frames have to be sent again. The noise floor sits well above the usual -90 to -95 dBm. A channel looks busy even though few devices use it. And the problems come and go in a pattern, such as every lunchtime.

### Interference from other Wi-Fi

The first group of sources is other Wi-Fi networks. Your own APs on the wrong channels cause the co-channel and adjacent-channel effects from the previous lesson. Neighbouring tenants and nearby buildings add networks you do not control, and the controller reports the APs it hears that are not yours. An unmanaged **rogue AP** plugged in by a staff member, or a neighbour's AP on your channel, takes your airtime like any other. You cannot ask the neighbours to move, but you can move to a quieter channel or band, which is another reason to prefer 5 GHz and 6 GHz.

### Interference from things that are not Wi-Fi

The second group is devices that share the unlicensed bands but speak a different language. A Wi-Fi radio cannot decode them, so it treats their energy as noise. On 2.4 GHz the usual suspects are **microwave ovens**, which leak energy near 2.45 GHz while they run, **Bluetooth** devices, **Zigbee** and other IoT radios, cordless phones, baby monitors and wireless cameras and video links. The 5 GHz band is much quieter, but not empty: some cordless phones and wireless video links use it, and radar triggers the DFS channel changes covered earlier.

These sources explain the Northgate ticket. A microwave oven in the break room, a few metres from an AP and used at lunchtime, produces a burst of energy across much of the 2.4 GHz band. Scanners on 2.4 GHz would drop and then return when it stops. The best fix is not a channel change, because the oven covers most of the band. It is to move the scanners to 5 GHz or relocate the AP or the oven.

### Reflection and absorption

Two physical effects behave like interference even though nothing outside is transmitting. **Multipath** happens when radio waves bounce off metal and other surfaces, so the receiver gets several copies of the signal that arrive by different paths at slightly different times. The copies can cancel or blur each other. Modern Wi-Fi can even use multipath to its advantage with multiple antennas (MIMO), but a space full of reflective surfaces still lowers quality. Metal shelving, racks, machinery and glass create a lot of it.

**Attenuation** is the loss of signal as it passes through materials. Drywall and glass cost a few dB, brick, concrete and tiled walls cost more, and metal reflects or blocks almost everything. Water absorbs radio, so people, plants and shelves of liquid goods matter too. The exact loss depends on thickness and frequency, so use measured values rather than a table from a book. A warehouse of metal racking full of stock is a hard environment because it both blocks and reflects, and a survey of the empty building will mislead you.

### Finding and fixing the source

A Wi-Fi-only tool shows other Wi-Fi networks and cannot show a microwave oven, so finding non-Wi-Fi interference needs a **spectrum analyzer**. It displays energy by frequency over time, and the shape identifies the device: a microwave oven shows a broad, regular burst, and a Bluetooth device hops across the band.

Fix in this order of preference: remove or move the source; move your APs and clients to a different band, especially 5 GHz or 6 GHz; change channels; change AP positions or antennas; and add shielding only as a last resort. Always measure again afterwards, so you know the fix worked.

### In practice

Check from a Linux laptop how busy each channel is, and how many APs share it:

```bash
sudo iw dev wlan0 scan | grep -E "freq:|SSID:"
```

If the same frequency appears many times, that channel is crowded with Wi-Fi. This command cannot see non-Wi-Fi sources, so a quiet list does not prove the air is clean. For retries and noise, controllers expose per-radio statistics, and survey tools draw them as maps. When a complaint is reported:

1. Ask when and where it happens, and whether it follows a regular time.
2. Look at the AP's channel utilisation and noise at that time.
3. Use a spectrum analyzer on site to see what else is transmitting.
4. Fix the source or move off the band, then measure again.

### Common mistakes
- Blaming the AP when the cause is an outside device such as a microwave oven or a camera.
- Changing channels without first finding out whether the problem is interference at all. Weak signal is a coverage problem, not interference.
- Ignoring the floors above and below, and neighbouring tenants.
- Surveying empty and forgetting that metal stock and people change the signal.
- Using a Wi-Fi-only survey tool and so never seeing non-Wi-Fi interference.

### Key ideas
- Weak signal is a coverage problem and interference is a noise problem. Check signal, then noise and SNR, before changing anything.
- Interference comes from other Wi-Fi (your own APs, neighbours, rogue APs) and from non-Wi-Fi devices that share the band, mainly on 2.4 GHz.
- Multipath and attenuation behave like interference. Metal and water are the worst offenders.
- A spectrum analyzer is the tool that shows non-Wi-Fi energy.
- Prefer removing the source, then moving to 5 or 6 GHz, then changing channels, then moving APs.

### Key terms
- **Interference**: unwanted energy that makes a wanted signal hard to receive.
- **Noise floor**: the background radio energy level, in dBm.
- **Multipath**: signal arriving by several reflected paths at slightly different times.
- **Attenuation**: loss of signal strength passing through a material or distance.
- **Spectrum analyzer**: a tool that shows radio energy by frequency, whatever its source.
- **Rogue AP**: an access point on your network or airspace that you did not authorise or manage.

## Lesson 5: Document a wireless design

Six months after the Northgate install, the engineer who designed it has left. A new technician is asked why AP-14 is on a low power setting, whether the guest network can move to a new subnet, and what to check before the racking in aisle 9 is rearranged. If the answers exist only in the departed engineer's head, the technician has to rediscover everything, usually by breaking something. A written design is what lets someone else troubleshoot, expand and audit the network, and it shows the customer what they bought and why. This lesson covers what a wireless design document contains and how to keep it useful.

### Start with the requirements

A design document begins with what the network has to do, because every later choice is judged against it. Write down who and what will connect, which applications they run and what those need (for example scanners that must roam without dropping a session), the target signal level and SNR, the bands and Wi-Fi standards to support and the security model. Include the assumptions the design rests on, such as "all scanners support 5 GHz". If an assumption turns out false later, the reader knows which part of the design to revisit.

### What the design itself records

The core of the document is the layout and settings. The **floor plans** show every AP position, labelled, with mounting height, orientation and antenna type, together with heat maps for each band showing that the targets are met. Next comes the **channel and power plan** for every radio: AP name, model, band, channel, width and power, and the reason behind any manual choice. A radio set by hand to a low power for a reason, such as to keep it out of a neighbour's cell, is exactly what the new technician will otherwise "fix".

Wireless is not just radio, so the document also records the **network side**: each SSID and its security, the VLAN and subnet it maps to, the switch port and PoE power budget for each AP, the controller or cloud service that manages the APs, and the RADIUS and DHCP servers they depend on. Troubleshooting a "cannot connect" ticket often ends in this part, not in the radio.

### Evidence and honesty about limits

A design is trusted only if you can show how you know it works. Record the **survey results**: whether predictive, on-site or post-deployment, which tools and client devices were used, on what date, and under what conditions such as stocked or empty shelves. Then record **assumptions, limits and risks**: the wall and shelf materials the model assumed, areas where coverage is reduced on purpose, known sources of interference such as the break-room microwave, and any DFS channels in use and the chance they could move. Writing down weaknesses is not an admission of failure. It saves the next person from discovering them the hard way.

### What was built, not just what was planned

Plans change during installation. A cable route is blocked, an AP moves two metres because of a beam. After installation, add an **as-built** record: final AP locations and any departures from the plan, cable and patch panel port numbers, and serial numbers. Keep a **bill of materials** too, covering the APs, antennas, mounts, switches, licences and cabling, which is what you need to renew support or order spares. The as-built document is the one people will use most, because it describes the network that actually exists.

### Acceptance tests and keeping it current

The document should define **acceptance tests**: checks that prove the design meets its targets, agreed before the work is finished so that "done" has a clear meaning. Examples: signal of -67 dBm or better and SNR of 25 dB or better in all work areas, a roaming test along the main aisle with no dropped call, and a throughput test in the busiest zone. Record the results, with the date and who ran them.

Finally, store the document where the whole team can find it, and update it with every change to the network. A document that is out of date is worse than none, because people trust it. A simple habit is to make updating the design a step of every change ticket, so that replacing an AP, adding a VLAN or changing a channel is not finished until the document says so. Also write for the reader who was not there: spell out abbreviations once, name each AP the same way on the plan, the controller and the label on the device, and say why, not only what. The person reading it at two in the morning during an outage has no one to ask, and a clear document is the only colleague available.

### In practice

A short design summary for a small site might look like this (all names, addresses and values are examples):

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

Read it the way the new technician would. The table answers "which subnet is the guest network on", and the AP list shows neighbours on different channels with 2.4 GHz switched off on purpose. Review a design with a checklist before sign-off: every area meets the target in the heat map, every AP has a channel that differs from its neighbours, every SSID maps to a VLAN, every AP has a port with enough PoE, and the acceptance tests are written.

### Common mistakes
- Writing the document once and never updating it.
- Recording AP positions on a plan but not the channels, power and ports.
- Leaving out the assumptions, so nobody knows which results depend on them.
- Storing the design only on one person's laptop.
- Documenting what was planned and not what was built.

### Key ideas
- A design document lets someone else run the network. It starts with requirements and the assumptions behind them.
- It records the layout, the channel and power plan, and the network side: SSIDs, VLANs, subnets, PoE, controllers and servers.
- It includes survey evidence, and assumptions, limits and risks.
- An as-built record and a bill of materials describe what was installed.
- Acceptance tests define "done". The document is only useful if it is kept up to date.

### Key terms
- **Requirements**: what the network has to do, written before design begins.
- **As-built**: a record of what was actually installed.
- **Channel plan**: the channel, width and power chosen for each AP radio.
- **Acceptance test**: a check that proves the design meets its targets.
- **Bill of materials**: the list of equipment and licences used.

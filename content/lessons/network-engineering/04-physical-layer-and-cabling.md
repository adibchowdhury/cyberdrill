# Module 4: Physical Layer and Cabling

Layer 1, the physical layer, is the cables, connectors and signals that carry every bit a network moves. It is the easiest layer to overlook and one of the most common sources of outages, because a bad cable breaks everything built on top of it while every setting in the switch looks correct. This module covers copper and fiber cabling, connectors and transceivers, structured cabling, Power over Ethernet and how to test and label cabling properly. One project runs through it: Brightwell Accounting is fitting out a new floor for 40 staff, and you are the engineer who has to choose the cable, plan the wiring closet, power the access points and prove that it all works before anyone moves in.

## Lesson 1: Copper cabling categories

Most desks, printers and wireless access points in an office are reached by a copper cable with a plastic connector on each end. Choosing the wrong cable looks harmless when you install it, because the link comes up. The trouble appears months later, when the link runs slower than it should or fails when someone upgrades. By the end of this lesson you should be able to read the markings on a cable, say what speed and distance it supports, and pick the right category for the Brightwell floor.

### How twisted pair carries data

A network cable that you plug into a laptop holds eight thin copper wires, twisted together in four pairs. The twisting is the clever part. Electrical signals in a wire give off a faint field, and a wire also picks up fields from its surroundings: nearby power cables, fluorescent lights, motors, and the neighboring pairs in the same cable. Each pair carries one signal as a difference in voltage between its two wires. Because the two wires are twisted around each other, an outside disturbance reaches both of them almost equally, and the receiver, which only looks at the difference between them, cancels most of it out. The tighter the twist, the better this works.

The connector at the end of the cable is called an **RJ45** plug, the familiar small clear plastic block with eight metal contacts. It clicks into a matching socket on a laptop, a wall outlet or a switch port. When people say "Ethernet cable", this is almost always what they mean: twisted pair with an RJ45 plug at each end.

### Shielded and unshielded cable

Cables come in two builds. **UTP**, unshielded twisted pair, has only the twisting for protection. It is thin, flexible, cheap and the normal choice for offices. **STP** and **FTP** are shielded: a layer of foil or braid wraps the pairs (or the whole bundle), which blocks more outside interference. Shielded cable suits factories, lift shafts or any place with heavy electrical equipment. It has a cost: the shield only works when it is connected to ground properly through shielded connectors and sockets, and a badly grounded shield can make things worse than plain UTP. For the Brightwell office, UTP is correct.

### Categories: speed and distance

Cables are rated by **category**, written "Cat" followed by a number and printed on the jacket. A higher category has tighter twists and better construction, so it can carry faster signals cleanly. The categories you will meet:

| Category | Typical use | Notes |
| --- | --- | --- |
| Cat5e | 1 Gbps up to 100 m | Common in older buildings. |
| Cat6 | 1 Gbps up to 100 m, 10 Gbps up to about 55 m | Fine for desks, limited for 10 Gbps. |
| Cat6a | 10 Gbps up to 100 m | Thicker. A good choice for new installations. |
| Cat8 | 25 or 40 Gbps up to 30 m | Short runs, mostly inside data centers. |

The limit that matters most is the same for all of them. A twisted-pair Ethernet run can be at most **100 meters**. That is not 100 meters of cable on a roll. It is the whole path from the switch to the device: up to 90 meters of permanent cable inside the walls, plus patch cords at both ends that together add up to no more than 10 meters. A run longer than that may still show a link light. It will drop packets, slow down or disconnect, because the signal has become too weak by the time it reaches the far end.

Apply this to the Brightwell floor. The staff need 1 Gbps now, and the new wireless access points on the ceiling can use faster links. If the company installs Cat5e, every desk works today, but upgrading later means pulling new cable through the walls. Cat6a costs more and is stiffer to pull, but it supports 10 Gbps over the full distance, so the cable will not be the reason for a future upgrade. Cabling is one of the few parts of a network that is expensive to change after the walls are closed, so it is normal to install for the next ten years, not for today.

### Fire ratings

Cable jackets are also rated for fire safety, and the rules depend on where the cable runs. Many ceilings and floor voids carry air through the building as part of its heating and cooling, and a burning ordinary cable would release toxic smoke into that air. Cable in these spaces must be **plenum-rated**, with a jacket that burns slowly and gives off little smoke. Cable between floors in a vertical shaft is **riser-rated**. Building regulations decide which applies, so ask the electrical contractor or the building owner rather than guessing.

{{visual:copper-categories}}

Follow the diagram to compare the categories by speed and by the distance each supports, and notice that the distance falls as the speed rises.

### In practice

- Before assuming a cable supports a speed, read the category printed on the jacket. If it says Cat5e, a 10 Gbps switch port will not run at 10 Gbps over it.
- A user complains that a desk connection is slow, and the switch shows the port at 100 Mbps instead of 1 Gbps. On a Cisco switch, `show interfaces status` lists each port with its speed, and a port that should be at 1 Gbps showing `a-100` (auto-negotiated at 100) points to a damaged cable or a bad connector. Gigabit Ethernet uses all four pairs, while 100 Mbps uses only two, so a broken wire in an unused pair can drop the link to the slower speed without breaking it.

```
Switch# show interfaces status
Port      Name   Status       Vlan  Duplex  Speed Type
Gi1/0/12         connected    10    a-full  a-100 10/100/1000BaseTX
```

- New access points and any plan for 10 Gbps are good reasons to install Cat6a.

### Common mistakes

- Running copper past 100 meters. The link may come up and then drop or slow down, and the fault can look random.
- Using cheap patch cables of a lower category than the permanent cabling. The whole link is only as good as its worst part.
- Buying cable by price per meter alone. Cheap cable sold as "Cat6" is sometimes made of copper-coated aluminium, which does not meet the standard and cannot be used for PoE safely. Buy from a supplier that states solid copper conductors.

### Key ideas

- Twisted pairs cancel interference. UTP is standard in offices, and shielded cable is for electrically noisy places.
- A twisted-pair run is limited to 100 meters in total: 90 meters permanent cable plus patch cords.
- Cat5e and Cat6 carry 1 Gbps at 100 m, Cat6a carries 10 Gbps at 100 m, and Cat8 carries 25 or 40 Gbps up to 30 m.
- Plenum cable is for air-handling spaces, and riser cable is for vertical shafts between floors.

### Key terms

- **Twisted pair**: copper wires twisted in pairs to cancel interference.
- **RJ45**: the eight-contact connector used on Ethernet copper cable.
- **UTP / STP**: unshielded / shielded twisted pair.
- **Category**: the rating that decides a copper cable's speed and distance.
- **Plenum / riser**: fire ratings for cable in air spaces / between floors.

## Lesson 2: Fiber optic cabling and transceivers

Copper stops at 100 meters. Brightwell's new floor has a wiring closet, but the main equipment room is in another building 400 meters away, and a copper cable cannot go that far. For that, and for the fastest links inside data centers, networks use fiber. By the end of this lesson you should understand how fiber carries data, the difference between its two types, how to choose the matching transceivers, and what to check when a fiber link does not come up.

### How light carries data

A **fiber optic** cable is a strand of glass about as thin as a hair, wrapped in protective layers. A transmitter at one end switches a light source on and off very quickly, and the pulses travel along the glass to a detector at the other end, which turns them back into bits. Light does not leak out because of how the glass is built. The central **core** has a higher refractive index than the **cladding** around it, so light that travels along the core is reflected back into it at the boundary and stays inside, even around gentle bends.

Because fiber uses light, not electricity, it has three advantages. It carries signals much farther before they fade. It supports very high speeds. And it is immune to electrical interference, and does not conduct electricity, so it is safe to run between buildings, where the ground voltage at each end can differ and a copper cable could carry a damaging surge. The price is that the optics are more expensive than copper ports and the strands are more delicate.

### Multimode and single-mode

Fiber comes in two types, and they are not interchangeable. **Multimode fiber (MMF)** has a wider core, 50 micrometers in modern grades. Light travels through it along many paths, called modes, which spread the pulse out as it travels. That limits how far it can go, but it allows cheap optics. It is used within a building or a data center, over distances of up to a few hundred meters. The grades are labeled OM1 to OM5. OM3 and OM4, both usually with an aqua-colored jacket, are the common choices today: for 10 Gbps, OM3 reaches 300 meters and OM4 reaches 400 meters.

**Single-mode fiber (SMF)** has a very thin core, about 9 micrometers. It lets only one path through, so the pulse stays sharp and can travel tens of kilometers. The optics use a more precise laser and cost more. The jacket is usually yellow. Use single-mode between buildings, across a campus and for any long link, and often for new installations that must last for decades, because the same cable can be upgraded to faster speeds by changing the optics at the ends.

For Brightwell, the 400 meters between buildings sits at the very limit of 10 Gbps multimode optics (400 meters is the most they reach, and only on OM4 fiber) and is well within single-mode. Because the cable between buildings is hard to replace, single-mode is the sensible choice.

{{visual:fiber-modes}}

Follow the diagram to see the difference in the core, and how light takes one path in single-mode and many in multimode.

### Transceivers: the parts that send and receive light

A switch does not have a fixed fiber port. It has an empty socket into which you plug a small module called a **transceiver**, which holds the laser and the detector. The common sizes are named by speed:

| Transceiver | Speed |
| --- | --- |
| SFP | 1 Gbps |
| SFP+ | 10 Gbps |
| SFP28 | 25 Gbps |
| QSFP+ | 40 Gbps |
| QSFP28 | 100 Gbps |

This design lets you buy a switch once and choose the optics to suit each link: a short-range multimode module for a link inside the room, a long-range single-mode module for the link to the other building. The rules are strict. Both ends of a link need transceivers of the same speed, wavelength and fiber type, and the fiber must be the type the optics were made for. A single-mode module on multimode fiber may work badly or not at all.

A **direct attach cable (DAC)** is a copper cable with two transceiver ends built in. It is cheap and perfect for connecting a server to the switch in the same rack, but only over a few meters.

Fiber connectors for each strand are small. The **LC** connector is the most common today. The older **SC** is larger and square. In data centers, **MPO** (also called MTP) connectors carry 12 or more fibers in a single plug. Every link uses two strands, one for each direction, so the transmit side at one end must connect to the receive side at the other. If the strands are swapped, the link does not come up. Most patch cords have a flip option, and it is the first thing to try.

### In practice

- A fiber link will not come up. Work through the causes in order: the transceivers at both ends are the same type and speed, the fiber type matches the optics, the connectors are clean, and the two strands are the right way round.
- Many Cisco switches show the light levels with `show interfaces transceiver` (the exact form varies by model; some need `detail`). The output lists the transmit power and receive power in dBm. A very low receive power, or none, points to a dirty or damaged connector, a break, or a link longer than the optics can reach.
- Dust is the enemy. A single speck on the end of a connector can block most of the light, so clean every connector with a fiber cleaning tool before plugging it in.

### Common mistakes

- Mixing single-mode optics with multimode fiber, or the other way round.
- Looking into a fiber end or a transceiver. Some optics use infrared laser light that you cannot see and that can damage your eyes. Never look into a fiber you cannot confirm is dark.
- Plugging in fiber without cleaning the connectors, and bending the fiber sharply. A tight bend can leak light or break the glass.

### Key ideas

- Fiber carries data as pulses of light, goes farther than copper and is not affected by electrical interference.
- Multimode fiber is cheaper and goes up to a few hundred meters. Single-mode goes many kilometers and costs more.
- Pluggable transceivers (SFP, SFP+, SFP28, QSFP+, QSFP28) set the speed, and both ends must match in speed, wavelength and fiber type.
- Each link uses two strands, and transmit at one end must meet receive at the other.

### Key terms

- **Multimode fiber (MMF)**: wide-core fiber for short distances.
- **Single-mode fiber (SMF)**: thin-core fiber for long distances.
- **Transceiver (SFP)**: a pluggable module that sends and receives light.
- **DAC**: a direct attach copper cable with transceivers built in.
- **LC / SC / MPO**: common fiber connector types.

## Lesson 3: Connectors, patch panels and structured cabling

If every desk had a cable running straight to a switch, the closet would become a tangle, and moving one person would mean pulling cable through the ceiling. Buildings avoid this with a standard method called structured cabling. By the end of this lesson you should be able to trace a connection from a wall outlet to a switch port, explain why it is built in sections, and wire an RJ45 plug in the standard way.

### The layout of structured cabling

**Structured cabling** splits the path from a desk to a switch into permanent parts and movable parts. Follow one connection on the Brightwell floor, in order.

1. A **wall outlet** (a socket in the wall or floor box) is where the user plugs in a short patch cord from the laptop.
2. Behind the wall, a **permanent cable** runs to the wiring closet. It is pulled once, tested, and never touched again.
3. In the closet, the cable ends on the back of a **patch panel**, a metal bar with a row of numbered RJ45 sockets on the front.
4. A short **patch cord** connects the patch panel socket to a port on the **switch**.

The closet on a floor is called the **telecommunications room**, or **IDF** (intermediate distribution frame). Each floor's closet connects back to the main equipment room, the **MDF** (main distribution frame), through thicker **backbone cabling**, which is often fiber.

{{visual:structured-cabling}}

Follow the diagram from the wall outlet through the patch panel and the switch to the MDF. The reason for the design is the patch panel. Everything behind it is fixed. Everything in front of it is a short, cheap cable you can change in seconds. To move a user to another network, such as from the accounts department to the guest network, you do not touch the walls. You unplug the patch cord from one switch port and plug it into another. If a port fails, you move the cord to a spare port.

### Connectors and the wiring standards

Inside an RJ45 plug, the eight wires must go to the right contacts. Two standards define the order, **T568A** and **T568B**, which differ only in swapping the green and orange pairs. Both work equally well. What matters is that you pick one and use it at both ends of every cable in the building. In the United States T568B is more common. If one end is wired A and the other B, you have made a **crossover** cable, where the transmit and receive pairs are swapped, and the link may fail or run at a reduced speed. A cable with the same standard at each end is called a straight-through cable.

You will rarely make cables by hand in practice. Patch cords are bought ready-made and tested, because a hand-crimped plug is the most common source of faults. The permanent cable is punched down onto the back of the patch panel and the wall outlet using a tool, in a color pattern printed on the panel. You should still know the standards, because you will be asked to check someone else's work.

For fiber, you saw the connectors in the previous lesson. In structured cabling, fiber ends on a **fiber patch panel** with LC or SC couplers, and short fiber patch cords connect to the switch transceivers.

### Why the 100 meter limit shapes the layout

Every permanent run from an outlet to the closet counts against the 100 meter limit, which is why a building is not served from one room. A large floor, or a tall building, needs several closets, each close enough to reach its outlets with cable, and each linked to the main room by backbone cable that is not bound by the copper limit. When you plan a new floor, you measure the cable path, not the straight line: cable climbs walls, runs along ceilings and loops around corners, and the real length is usually noticeably longer than the distance on the plan. Add the slack the installer leaves at each end for re-termination and the patch cords, and the budget shrinks further. If an outlet cannot be reached within about 90 meters, the answer is another closet, or a small switch in a cabinet fed by fiber, not a longer copper cable. A switch placed in a cabinet this way extends the network, but it is also one more device that needs power and records, so it is a last resort.

### Keeping the closet manageable

A closet that was tidy on day one becomes a hazard if nobody keeps it that way. Racks hold the equipment and patch panels. Horizontal cable managers guide patch cords between the panel and the switch so they do not hang in a tangle. Color-coded patch cords make the purpose of each cable obvious at a glance: for example, blue for user ports, yellow for access points, red for uplinks. The scheme itself does not matter. What matters is that it is written down and followed.

### In practice

- A user moves desks. You find the new desk's outlet number, look up the patch panel port on your records, and patch it to a switch port in the same VLAN as the old one. No cabling work in the walls is needed.
- Record which wall outlet connects to which patch panel port, and which switch port that is patched to. When a user reports "the outlet at desk 14 is dead", that record tells you where to look in two minutes instead of an hour.
- A port that shows no link with a known good laptop: swap the patch cord first, then try a different switch port, and only then suspect the permanent cable.

### Common mistakes

- Mixing T568A and T568B on the two ends of one run, which creates a crossover by accident.
- Leaving a "spaghetti" closet of unlabeled, tangled patch cords. Every change becomes a risk, because pulling one cable may disconnect someone else.
- Forgetting the 100 meter limit when adding patch cords. A long patch cord on each end reduces the length the permanent cable may have.

### Key ideas

- Structured cabling splits a link into a permanent run in the walls, a patch panel in the closet and short patch cords you can change.
- Floor closets (IDFs) connect back to the main equipment room (MDF) through backbone cabling.
- RJ45 plugs follow T568A or T568B. Use the same one at both ends.
- Tidy racks, cable managers and a written color scheme keep changes safe.

### Key terms

- **Structured cabling**: the standard way of cabling a building in permanent and movable sections.
- **Patch panel**: the termination point for permanent cabling, with sockets on the front.
- **Patch cord**: a short cable connecting a patch panel to a switch or a device to an outlet.
- **MDF / IDF**: main / intermediate distribution frame, the main equipment room and a floor's closet.
- **T568A / T568B**: the two RJ45 wiring standards.

## Lesson 4: Power over Ethernet

A wireless access point sits on the ceiling, which is the best place for the signal but a poor place for a power socket. Running mains electricity there needs an electrician and a socket next to every device. **Power over Ethernet (PoE)** avoids that by sending electrical power down the same cable that carries the data. By the end of this lesson you should know how PoE works, what the standards provide, and how to check that a switch can power everything you plan to connect to it.

### Who gives power and who takes it

In PoE the device that supplies the power is the **power sourcing equipment (PSE)**: normally a PoE switch, or a small box called an injector that sits between a non-PoE switch and the device. The device that receives it is the **powered device (PD)**: an access point, IP phone, security camera or similar.

PoE is designed to be safe for ordinary equipment. When you plug a cable into a PoE port, the switch does not apply full power at once. It first sends a tiny voltage and measures the resistance on the cable to find out whether a real powered device is attached. A laptop without PoE support presents no such signature, so the switch supplies no power and the laptop is not harmed. When a PD is detected, the switch finds out how much power the device needs, in a step called classification, and then turns the power on. In the older standards the switch learns the class by applying a set voltage and measuring the current the device draws. Newer devices can also state their exact needs in a message over the network (using the protocols CDP or LLDP). If the cable is unplugged, the switch cuts the power again.

### The standards

Three IEEE standards define how much power is available. The figures below are what the switch port supplies, and the device always receives a little less.

| Standard | Common name | Power at the switch port |
| --- | --- | --- |
| 802.3af | PoE | up to 15.4 W |
| 802.3at | PoE+ | up to 30 W |
| 802.3bt | PoE++ | up to 60 W (Type 3) or 90 W (Type 4) |

The difference exists because cable resistance turns some power into heat. An 802.3af port supplies 15.4 W, and the device is guaranteed 12.95 W at the other end. A basic IP phone needs well under that. A modern wireless access point with several radios often needs 802.3at, and a pan-tilt security camera with heaters may need 802.3bt. A standard should always be checked on the device's data sheet, not guessed from its size.

### What happens when power runs short

Negotiation matters because the switch must decide what to do when demand is higher than supply. What happens then depends on the switch model and its settings, so read the documentation for yours. Commonly, the device that asks when the budget has run out is refused, and the switch logs a message such as `ILPOWER_POWER_DENY`, "inline power denied", on Cisco switches. Many switches let you set a **priority** on important ports, such as the ones for access points and emergency phones, so that these are kept alive and less important devices lose power first. After a power cut, when every device restarts at once, a switch on a small budget may power up some of them and leave others dark, in an order nobody chose. This is another reason to size the budget with spare capacity, and to check what the devices really draw instead of adding up the maximum from the data sheets. The `show power inline` output shows the power actually drawn, which is normally lower than the maximum a class allows.

### The PoE budget

A PoE switch can only supply as much total power as its own power supply allows. This is the **PoE budget**. A 24-port switch might have ports that can each deliver 30 W, which would add up to 720 W, but a switch with a 370 W PoE budget cannot give every port its full allowance at once. The switch tracks what it has allocated. When a new device requests more than the budget has left, the switch refuses it, and the device does not power on even though the port is free and the cable is perfect.

Follow the diagram to see power drawn from the budget as devices are added, and how it runs out.

{{visual:poe-budget}}

Plan the Brightwell floor. Say it has 6 access points that need 802.3at, drawing up to 25 W each, and 20 IP phones that draw about 6 W each. The power requested is 6 × 25 + 20 × 6 = 270 W. A switch with a 370 W budget handles it today, with 100 W spare. If Brightwell adds 4 security cameras at 15 W, that is another 60 W, which still fits. Planning like this, with some headroom, avoids a surprise when the next device will not power up.

### In practice

- On Cisco switches, `show power inline` lists each PoE port with the power it allocates, and ends with a summary of the available, used and remaining watts:

```
Switch# show power inline
Available:370.0(w)  Used:271.5(w)  Remaining:98.5(w)
Interface Admin  Oper       Power   Device              Class Max
Gi1/0/1   auto   on         25.5    AIR-AP3802I         4     30.0
Gi1/0/2   auto   on         6.3     IP Phone 8845       2     7.0
Gi1/0/3   auto   off        0.0     n/a                 n/a   30.0
```

- When adding cameras or new access points, compare the device's class and maximum power with both what the port can supply and what is left in the switch's budget.
- If an access point boots but runs with reduced features, such as fewer radios, suspect that the port gives less power than the device wants.

### Common mistakes

- Plugging a high-power access point into an 802.3af port. It may start with reduced features or not start at all.
- Forgetting that the PoE budget is shared across all ports, and that the number of ports does not equal the number of devices you can power.
- Using cheap or very long cable. Resistance grows with length and poor conductors, and the device may receive less than it needs. Solid copper cable of at least Cat5e is a sensible minimum, and the total length from switch to device must stay within 100 meters.

### Key ideas

- The switch or an injector (PSE) powers a device (PD) through the data cable, after detecting that a real PD is attached.
- 802.3af gives up to 15.4 W, 802.3at up to 30 W and 802.3bt up to 60 W or 90 W, and the device receives slightly less.
- Every switch has a total PoE budget, and new devices are refused when it runs out.
- `show power inline` shows allocated and remaining power on Cisco switches.

### Key terms

- **PoE / PoE+ / PoE++**: the power levels of 802.3af, 802.3at and 802.3bt.
- **PSE / PD**: power sourcing equipment and powered device.
- **Injector**: a box that adds PoE power to a non-PoE connection.
- **PoE budget**: the total power a switch can supply across all ports.

## Lesson 5: Testing and labeling cables

New cabling that nobody has tested is a guess. A cable can look perfect, show a link light, and still be one bad connection away from dropping packets all day. Labels have a different purpose: they let you find the right cable at three in the morning during an outage. By the end of this lesson you should know which tests prove a cable is good, which tools to use for each kind of fault, and how to label a cable so that anyone can follow your records.

### Testing: proving a cable works

There are levels of testing, from a quick check to full proof. A **continuity tester** is the simplest. It is a small box with a plug on each end that sends a signal through each wire and lights up an indicator in order. It tells you that every wire is connected and that none are crossed or open. It does not tell you how well the cable would carry a fast signal.

A **certification tester** is the professional tool. It measures the cable's length, how much the signal weakens along it (insertion loss), and how much the pairs interfere with each other (crosstalk), and compares the results with the limits of the standard. A run passes certification if it meets its category, for example Cat6a. The installer gives you the printed or digital report for each cable, and you should keep it. Such reports are the evidence that the installation is correct and the basis for any dispute about faulty work.

Fiber is tested differently, with light. A **light source and power meter** measure how much light gets through a whole link, which shows the total loss. An **OTDR** (optical time-domain reflectometer) sends pulses into the fiber and records the reflections, which shows where along the cable the losses occur: a dirty connector at 120 meters, a bend at 340 meters, or a break. (Very close to the tester, the first few meters of fiber are hidden by a "dead zone", so technicians put a length of launch fiber between the tester and the link being measured.) That makes it the tool for finding a fault.

### Finding a cable

Cables get lost, however careful the installer was, and tracing one by pulling and tugging in a busy closet is how other people lose their connection. A tool called a **toner and probe** solves it. You attach the toner to one end, which sends a tone down the wire, and wave the probe near the other cables in the closet. The probe squeals when it is near the right one. This is how an unlabeled wall outlet is matched to its patch panel port.

### Why testing belongs at the start

The cheapest time to find a bad run is before the walls are closed and before anyone has moved in. After handover, the same fault shows up as a user who cannot work, a ticket, a visit, and an argument over whether the cable or the equipment is at fault. Certification of every run at installation turns that argument into a lookup: the report either shows a pass for that outlet or it does not. A pass can still fail later, because connectors get pulled, cables get crushed behind furniture and patch cords wear out, so the same tests are used again when a fault appears. The order matters here as well. A faulty patch cord is far more likely than a faulty permanent run, so swap the cheap, movable parts first and test the fixed cabling only when they are ruled out.

### Labeling

Label both ends of every cable, and every patch panel port and outlet, using one scheme written down for the whole building. A good label says what the cable connects, not just a number. For Brightwell, a label such as `3-14-B` could mean floor 3, room 14, outlet B, with the same text at the outlet and at the matching patch panel port. Patch cords are labeled with the port they go to at each end. The labeling scheme is worth little if it lives only in one person's head, so keep the list with the network documentation, and update it whenever a cable changes.

### Reading the signs of a bad cable on the switch

Most cable faults show up on the switch before a user complains. A port that negotiates at 100 Mbps when it should be at 1 Gbps suggests a damaged pair. A port that keeps going up and down, which the switch logs as "link flapping", suggests a loose connector. Growing counters of **CRC errors** in `show interfaces` mean that frames arrive corrupted, which cable damage or interference can cause. Many Cisco switches can also run a built-in cable diagnostic on a copper port (the command differs by model, for example `test cable-diagnostics tdr interface gigabitethernet 1/0/12`, then `show cable-diagnostics tdr interface gigabitethernet 1/0/12`). It reports the state of each pair and the distance to a fault.

### In practice

- A user's connection is slow and `show interfaces gigabitethernet 1/0/12` reports rising `CRC` and `input errors`. Swap the patch cord first, since it is cheap and the most common cause. If the errors stay, run the cable diagnostic, then test the permanent run with a certifier.
- When a new installation is handed over, check that you have a certification report for every run and compare the labels on the outlets with the report.
- Keep cabling records with your network documentation, and update them every time you move a patch cord.

### Common mistakes

- Replacing switches or computers before testing the cable. The cable is cheaper to test and is the cause far more often.
- Labeling only one end of a cable, or using labels that rub off.
- Accepting new cabling without a certification report, which leaves you no way to prove who is responsible for a fault later.

### Key ideas

- A continuity test shows that the wires are connected. A certification test proves the run meets its category.
- Fiber is checked with a light source and power meter for total loss, and with an OTDR to locate faults.
- A toner and probe finds an unlabeled cable.
- Rising CRC errors, a lower than expected speed or link flapping on a port often point to the cable.
- Label both ends with a written scheme and keep the records current.

### Key terms

- **Continuity tester**: a tool that checks every wire is connected in the right order.
- **Certification test**: a measurement proving a run meets its rated category.
- **OTDR**: a fiber tester that locates faults along a run.
- **Toner and probe**: a pair of tools for tracing a cable.
- **CRC error**: a sign that a received frame was corrupted.

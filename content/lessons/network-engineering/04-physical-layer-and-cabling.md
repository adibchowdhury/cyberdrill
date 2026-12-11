# Module 4: Physical Layer and Cabling

Layer 1 is the easiest to overlook and one of the most common sources of outages. This module covers copper and fiber cabling, connectors and transceivers, structured cabling, Power over Ethernet and how to test and label cabling properly.

## Lesson 1: Copper cabling categories

Most office connections use **twisted-pair copper** cabling with RJ45 connectors. Cables are rated by **category**, which decides the speed and distance they support.

{{visual:copper-categories}}

### Key ideas
- Twisted pairs reduce interference. **UTP** (unshielded) is standard in offices; **STP/FTP** (shielded) is used in electrically noisy environments.
- The maximum length for twisted-pair Ethernet is **100 meters** per run (90 m permanent link plus patch cords).
- Common categories:
  - **Cat5e**: up to 1 Gbps at 100 m. Still common in older buildings.
  - **Cat6**: 1 Gbps at 100 m, 10 Gbps up to about 55 m.
  - **Cat6a**: 10 Gbps at 100 m. A good choice for new installations.
  - **Cat8**: 25 or 40 Gbps over short runs (up to 30 m), mostly in data centers.
- Cables run through air-handling spaces must be **plenum-rated** for fire safety; vertical runs between floors use **riser-rated** cable.

### In practice
- Check the category printed on the cable jacket before assuming it supports a speed.
- New access points and future 10 Gbps needs are good reasons to install Cat6a.

### Common mistakes
- Running copper past 100 m. The link may come up but drop or slow down.
- Using cheap patch cables with a lower category than the permanent cabling, limiting the whole link.

### Key terms
- **UTP / STP**: unshielded / shielded twisted pair.
- **Category**: the rating of a copper cable.
- **Plenum / riser**: fire ratings for cable in air spaces / between floors.

## Lesson 2: Fiber optic cabling and transceivers

**Fiber optic** cabling carries data as light. It supports longer distances and higher speeds than copper, is immune to electrical interference, and is used between switches, buildings and in data centers.

{{visual:fiber-modes}}

### Key ideas
- **Multimode fiber (MMF)**: a wider core, cheaper optics, distances up to a few hundred meters. Grades OM3 and OM4 (often aqua jackets) are common for 10 Gbps and above.
- **Single-mode fiber (SMF)**: a very thin core, more expensive optics, distances of many kilometers. Often yellow jackets.
- Switches use pluggable **transceivers**: **SFP** (1 Gbps), **SFP+** (10 Gbps), **SFP28** (25 Gbps), **QSFP+/QSFP28** (40/100 Gbps).
- Both ends of a fiber link need matching transceivers: same type (multimode or single-mode), wavelength and speed.
- **Direct attach cables (DAC)** are copper cables with transceivers built in, used for short connections within a rack.

### In practice
- A fiber link that will not come up: check the transceiver types match, the fiber type matches the optics, and the strands are not swapped (transmit must connect to receive).
- On many switches, `show interfaces transceiver` displays light levels; very low receive power points to a dirty or damaged connection.

### Common mistakes
- Mixing single-mode optics with multimode fiber.
- Looking into a fiber or transceiver end. Some optics use invisible laser light that can damage your eyes.
- Plugging in fiber without cleaning the connectors.

### Key terms
- **Multimode / single-mode**: short-range / long-range fiber.
- **Transceiver (SFP)**: a pluggable optic module.
- **DAC**: a direct attach copper cable.

## Lesson 3: Connectors, patch panels and structured cabling

**Structured cabling** is the standard way to cable buildings: permanent runs from wall outlets to patch panels in a wiring closet, then short patch cords to switches. It makes networks tidy, reliable and easy to change.

{{visual:structured-cabling}}

### Key ideas
- Copper uses **RJ45** connectors, wired to the **T568A** or **T568B** standard (use the same one at both ends; B is common in the US).
- Fiber uses **LC** connectors (small, most common), **SC** (larger, square) and **MPO/MTP** for multi-fiber data center links.
- A typical layout: **wall outlet** → permanent cable in the walls → **patch panel** in the **telecommunications room (IDF)** → patch cord → **switch**. Floors connect back to the main room (**MDF**) through backbone cabling.
- Racks, cable managers and color-coded patch cords keep closets manageable.

### In practice
- To move a user to a different network port, you usually just move a patch cord in the closet, not the cabling in the walls.
- Record which wall outlet connects to which patch panel port and switch port.

### Common mistakes
- Mixing T568A and T568B on the two ends of a run (creating a crossover by accident).
- "Spaghetti" closets with unlabeled patch cords, which turn every change into a risk.

### Key terms
- **Patch panel**: the termination point for permanent cabling.
- **MDF / IDF**: main / intermediate distribution frame (wiring rooms).
- **T568A / T568B**: RJ45 wiring standards.

## Lesson 4: Power over Ethernet

**Power over Ethernet (PoE)** sends electrical power over the same cable as data. It powers access points, IP phones, cameras and other small devices without a separate power outlet.

{{visual:poe-budget}}

### Key ideas
- The switch (or an inline injector) is the **power sourcing equipment (PSE)**; the device is the **powered device (PD)**.
- Standards and the power the switch port supplies:
  - **802.3af (PoE)**: up to 15.4 W.
  - **802.3at (PoE+)**: up to 30 W.
  - **802.3bt (PoE++)**: up to 60 W (Type 3) or 90 W (Type 4).
- Some power is lost in the cable, so the device receives a little less than the port supplies.
- Each switch has a total **PoE budget**. When it runs out, new devices may not power up even if ports are free.

### In practice
- Check PoE usage on many switches with `show power inline`.
- When adding cameras or new access points, compare their power class to both the port's capability and the switch's remaining budget.

### Common mistakes
- Plugging a high-power access point into a PoE (af) port. It may boot with reduced features or not at all.
- Forgetting that a switch's PoE budget is shared across all ports.

### Key terms
- **PoE / PoE+ / PoE++**: power levels by standard.
- **PSE / PD**: power source / powered device.
- **PoE budget**: total power a switch can supply.

## Lesson 5: Testing and labeling cables

Good cabling only stays good if you can test it and find it. **Testing** proves a link works at the expected speed; **labeling** makes every cable traceable during changes and outages.

### Key ideas
- **Continuity testers** check that all wires are connected in the right order.
- **Certification testers** prove a run meets its category (for example Cat6a), measuring length, loss and interference. Installers provide these reports for new cabling.
- **Toner and probe** kits trace an unlabeled cable through walls and closets.
- **Fiber** is tested with a light source and power meter, or an OTDR that shows where loss occurs along the run.
- Label both ends of every cable, and every patch panel port, using a consistent scheme (for example floor, room, outlet number).

### In practice
- A link that negotiates at 100 Mbps instead of 1 Gbps, or shows growing CRC errors, is a candidate for testing or replacement.
- Many switches can run a basic cable diagnostic on a port, which reports the length to a fault.
- Keep cabling records with your network documentation.

### Common mistakes
- Replacing switches and computers before testing the cable.
- Labeling only one end of a cable.

### Key terms
- **Certification test**: proof a run meets its rated category.
- **Toner and probe**: tools to trace cables.
- **OTDR**: a fiber tester that locates faults.

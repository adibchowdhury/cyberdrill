# Module 2: The OSI and TCP/IP Models

Network engineers describe problems in layers: "it's a layer 2 issue", "layer 3 is fine". This module teaches the OSI and TCP/IP models, how data is wrapped as it moves down the layers, and how to use the layers to troubleshoot quickly and methodically.

## Lesson 1: Why layered models exist

Networking involves many jobs at once: physical signals, local delivery, addressing across networks, reliable delivery and the application itself. **Layered models** split these jobs into separate layers, each with a clear responsibility.

### Key ideas
- Each layer provides a service to the layer above and uses the service of the layer below.
- Layers make networks **interoperable**: a web browser does not care whether you are on Wi-Fi or fiber, because those details belong to lower layers.
- Layers let vendors and standards evolve independently: Wi-Fi standards can change without changing how websites work.
- The two models you need are the **OSI model** (seven layers, used for teaching and troubleshooting language) and the **TCP/IP model** (four layers, describing how the internet actually works).

### In practice
- Engineers use layer numbers as shorthand: "layer 1" means cabling and signals, "layer 2" switching and MAC addresses, "layer 3" IP and routing, "layer 7" the application.
- A clear layer-by-layer description in a ticket ("link up, gets an IP, can ping the gateway, cannot resolve names") tells the next engineer exactly where the fault is.

### Common mistakes
- Thinking the OSI model is how networks are actually built. It is a reference model; real protocols map onto it loosely.
- Memorizing the layer names without connecting each one to real devices and problems.

### Key terms
- **Layered model**: a way of dividing networking into responsibilities.
- **Interoperability**: different vendors' equipment working together.

## Lesson 2: The seven OSI layers

The **OSI model** has seven layers, from the physical cable at the bottom to the application at the top. Each layer has typical protocols and devices associated with it.

{{visual:osi-layer-explorer}}

### Key ideas
- **7 Application**: the network services applications use. HTTP, DNS, SMTP, SSH.
- **6 Presentation**: data formats, encoding and encryption. TLS is often placed here.
- **5 Session**: setting up and managing conversations between applications.
- **4 Transport**: end-to-end delivery between applications using ports. TCP and UDP.
- **3 Network**: logical addressing and routing between networks. IP, routers.
- **2 Data link**: delivery on the local link using MAC addresses. Ethernet, Wi-Fi, switches.
- **1 Physical**: bits as electrical, light or radio signals. Cables, connectors, transceivers.
- A common memory aid from layer 1 up: "Please Do Not Throw Sausage Pizza Away".

### In practice
- A broken cable or bad transceiver is layer 1. A wrong VLAN on a switch port is layer 2. A wrong IP address or missing route is layer 3. A blocked port is layer 4. A misconfigured web server is layer 7.
- Layers 5 and 6 are rarely discussed separately in daily work; most engineers group 5 to 7 as "the application".

### Common mistakes
- Arguing about which layer a protocol "really" belongs to. The point is to locate problems, not to classify perfectly.
- Skipping layer 1. A surprising number of outages are a loose cable or a dead port.

### Key terms
- **OSI model**: the seven-layer reference model.
- **Layer 2 / layer 3**: switching with MAC addresses / routing with IP addresses.

## Lesson 3: The TCP/IP model

The **TCP/IP model** describes the protocol suite the internet actually uses. It has four layers that map onto the OSI model, and you will see it referenced in vendor documentation and certifications.

{{visual:osi-tcpip-mapping}}

### Key ideas
- **Application** (OSI 5-7): HTTP, DNS, SMTP, SSH, DHCP.
- **Transport** (OSI 4): TCP and UDP, which add ports and, for TCP, reliability.
- **Internet** (OSI 3): IP addressing and routing, plus ICMP.
- **Link** (also called network access; OSI 1-2): Ethernet, Wi-Fi and the physical media.
- Some sources show a five-layer version that keeps physical and data link separate.
- Protocols at each layer only talk to the same layer on the other device: TCP talks to TCP, HTTP to HTTP.

### In practice
- When reading documentation, map terms both ways: "internet layer" means layer 3, "link layer" covers layers 1 and 2.
- Troubleshooting order is the same in either model: link, then internet (IP), then transport (ports), then the application.

### Common mistakes
- Thinking the two models compete. They describe the same reality at different levels of detail.

### Key terms
- **TCP/IP model**: the four-layer model of the internet protocol suite.
- **Internet layer**: IP addressing and routing.

## Lesson 4: Encapsulation and decapsulation

As data moves down the layers on the sending device, each layer adds its own header. This is **encapsulation**. The receiving device removes the headers in reverse order, **decapsulation**, until the application gets the original data.

{{visual:encapsulation-stepper}}

### Key ideas
- Each layer's unit of data has a name, called a **protocol data unit (PDU)**:
  - Application: **data**
  - Transport: **segment** (TCP) or **datagram** (UDP)
  - Network: **packet**
  - Data link: **frame** (with a trailer containing an error check, the FCS)
  - Physical: **bits**
- At each hop, a router removes the frame, looks at the packet, then builds a **new frame** for the next link. The IP addresses stay the same end to end; the MAC addresses change at every hop.
- Every header adds overhead, which is one reason throughput is lower than bandwidth.

### In practice
- In a packet capture, one line is a frame, and you can expand it layer by layer: Ethernet, then IP, then TCP, then the application data.
- Knowing that MAC addresses change per hop explains why you only ever see your gateway's MAC address for internet traffic.

### Common mistakes
- Expecting to see a remote server's MAC address in your ARP table. You see your default gateway's.
- Mixing up segments and packets when reading capture output.

### Key terms
- **Encapsulation**: adding headers as data moves down the layers.
- **PDU**: the name for data at a given layer.
- **FCS**: the frame check sequence used to detect errors.

## Lesson 5: Using the layers to troubleshoot

The real value of the layers is a **troubleshooting method**. Working through them in order means you stop guessing and find the failing layer quickly.

{{visual:layer-troubleshooting}}

### Key ideas
- **Bottom-up**: start at layer 1 and move up. Best when you have no idea where the problem is, or for a single device that cannot connect.
- **Top-down**: start at the application and move down. Best when only one application is failing.
- **Divide and conquer**: start in the middle (often with `ping` at layer 3) and go up or down depending on the result.
- Each layer has a quick test:
  - Layer 1: link lights, cable, interface status.
  - Layer 2: correct VLAN, MAC learned on the switch, ARP entry for the gateway.
  - Layer 3: correct IP, mask and gateway; ping the gateway, then a remote address.
  - Layer 4: is the port reachable? (`Test-NetConnection server -Port 443` on Windows, `nc -zv server 443` on Linux)
  - Layer 7: does the application itself work? Check DNS, credentials and the service.

### In practice
- A user cannot open a website: link up (L1), has an IP from DHCP (L2/L3), can ping 8.8.8.8 (L3) but `nslookup` fails, so the problem is DNS (L7). Fixed in minutes instead of hours.
- Write your results layer by layer in the ticket.

### Common mistakes
- Jumping to complex causes before checking the cable.
- Concluding a server is down because it does not answer ping, when ping (ICMP) is simply blocked.

### Key terms
- **Bottom-up / top-down**: troubleshooting from layer 1 up / from the application down.
- **Divide and conquer**: starting in the middle.

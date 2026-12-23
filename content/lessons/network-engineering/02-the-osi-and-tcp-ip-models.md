# Module 2: The OSI and TCP/IP Models

Network engineers describe problems in layers: "it's a layer 2 issue", "layer 3 is fine". This module teaches the OSI and TCP/IP models, how data is wrapped as it moves down the layers, and how to use the layers to troubleshoot quickly and methodically. One example runs through all five lessons: a user at a PC with the address 192.168.1.25 opens a web page from a server called www.example.com, and you will see what each layer does for that single request.

## Lesson 1: Why layered models exist

Opening a web page looks like one action, but a great many separate jobs have to happen for it to work. Electrical or radio signals must cross a cable or the air. The data must reach the right device on the local network. It must find its way across several networks to a server far away. It must arrive complete and in order. And the browser and the web server must both understand what is being asked for. This lesson explains why the networking world splits these jobs into layers, and what that split gives you when something breaks.

### The problem of doing everything at once

Imagine that every program had to handle every job itself. A web browser would need code for Wi-Fi, for Ethernet, for fibre, for every kind of router it might meet along the way, and for resending data that got lost. Every email program, chat app and game would need the same code again. Changing from a cable to Wi-Fi would mean rewriting each program. Nothing would work with anything else unless its authors had agreed on every detail.

Networking avoids this by dividing the work into **layers**. Each layer does one clearly defined job and hides how it does it. A **layered model** is the agreed description of those layers: what each one is responsible for, and how it hands work to its neighbours.

### How layers cooperate

Two rules make layering work. First, each layer offers a service to the layer directly above it and uses the service of the layer directly below. The browser asks the layer beneath it to "deliver this to that server" and does not care how. That layer in turn asks the layer beneath it to carry the data one step, and so on down to the layer that puts signals on a wire.

Second, a layer on one device talks, in effect, to the same layer on the other device. The web browser's request is understood by the web server program, not by the cable. The layer that numbers and re-orders pieces of data on your PC is answered by the same layer on the server. Each layer attaches its own control information to the data for its counterpart to read. You will see exactly how in lesson 4.

The practical result is that layers can be swapped without disturbing the others. Your browser works the same on Wi-Fi at a café, on a cable in the office, and over a mobile connection, because only the lowest layers differ. A new Wi-Fi standard can appear without any website being rewritten. Vendors who have never met can build switches, routers and operating systems that work together, because each follows the same rules for its own layer.

### Two models, two purposes

You need to know two models. The **OSI model** (Open Systems Interconnection) has seven layers. It was published by the International Organization for Standardization (ISO) and it is mostly used as a teaching tool and as shared vocabulary. The **TCP/IP model** has four layers and describes the protocols the internet is actually built from. A **protocol** is simply an agreed set of rules for communicating, such as the rules for asking a web server for a page. Lessons 2 and 3 cover each model, and lesson 3 shows how they line up.

Neither model is a law of nature. Real protocols do not always fit one layer neatly, and engineers sometimes disagree about where one belongs. The models are valuable because they give everyone the same map.

### Why layers matter when you troubleshoot

The map is most useful when something fails. Suppose the user at 192.168.1.25 cannot open www.example.com. The cause could be a loose cable, a wrong setting on a switch, a missing route, a blocked port or a broken web server, and these are in completely different places. Layers turn "the network is broken" into a series of narrow questions. Is there a link? Can the PC reach its own router? Can it reach the server's address? Does the server accept connections on the right port? Does the web application answer correctly? Each answer rules out a whole set of causes.

Engineers also use layer numbers as shorthand. "A layer 1 problem" means cabling or signals. "Layer 2" means switching on the local network. "Layer 3" means IP addresses and routing. "Layer 7" means the application. When a colleague says "it's layer 2", you know where to look without a long explanation.

### In practice

- A clear layer-by-layer description in a ticket tells the next engineer exactly where the fault is: "Link is up, the PC has an IP address, it can ping its gateway, but name lookup fails."
- When you read vendor documentation you will see phrases such as "layer 3 switch" or "layer 7 firewall". They tell you which layer's information the device looks at when it makes decisions.
- The ping command is a quick first test of layer 3. On Windows this sends four test messages to the server's address by default and reports whether each one is answered (Linux keeps sending until you stop it with Ctrl+C):

```
ping 203.0.113.10
```

If it replies, the layers below the application are working between your PC and that address, which narrows the search upward.

### Common mistakes

- Thinking the OSI model is how networks are actually built. It is a reference model; real protocols map onto it loosely.
- Memorising layer names without connecting each one to real devices and problems.
- Treating the layers as separate machines. They are jobs done by software and hardware inside each device.

### Key ideas

- A layered model splits networking into separate jobs, each with a clear responsibility.
- Each layer uses the service of the layer below and serves the layer above, and talks to the same layer on the other device.
- Layers make networks interoperable and let each part change without breaking the rest.
- The OSI model has seven layers and is used for teaching and vocabulary. The TCP/IP model has four layers and describes the internet.
- Layers turn troubleshooting into a series of narrow questions.

### Key terms

- **Layered model**: a way of dividing networking into responsibilities.
- **Layer**: one defined job in that division.
- **Protocol**: an agreed set of rules for communicating.
- **Interoperability**: different vendors' equipment working together.
- **OSI model**: the seven-layer reference model.
- **TCP/IP model**: the four-layer model of the internet protocols.

## Lesson 2: The seven OSI layers

The OSI model numbers its layers from 1 at the bottom to 7 at the top. Each layer has a job, a typical set of protocols and often a typical device. This lesson walks through them using our example: the PC at 192.168.1.25 requesting a page from www.example.com, from the top layer down to the cable.

{{visual:osi-layer-explorer}}

Use the diagram to follow one request down the stack, and note which layer each protocol and device belongs to.

### The top three layers: the application's side

**Layer 7, Application,** is where network services meet the programs people use. When you type www.example.com into a browser, the browser speaks **HTTP** (Hypertext Transfer Protocol) to ask the server for a page. Other layer 7 protocols include **DNS** (the Domain Name System, which turns a name such as www.example.com into an IP address), **SMTP** (sending email) and **SSH** (secure remote administration). Layer 7 is not the browser itself, but the protocols the browser uses to get its work done over the network.

**Layer 6, Presentation,** deals with how data is represented: character encodings, data formats, compression and encryption. For example, the web page may be text in a certain encoding and be encrypted before it leaves the server. **TLS**, the protocol that makes HTTPS secure, is usually placed here, although it fits no layer perfectly.

**Layer 5, Session,** starts, manages and ends a conversation between two applications. A video call, for example, needs to keep track of which exchange of messages belongs together. In daily work, layers 5 to 7 are mostly treated as one block: "the application".

### The middle: getting data between programs and across networks

**Layer 4, Transport,** delivers data between programs on two devices. A server runs many network services at once, so an address for the device alone is not enough. Layer 4 adds a **port number**, which identifies the service: web servers listen on port 80 for HTTP and port 443 for HTTPS, DNS uses 53, SSH uses 22. The two main transport protocols are **TCP**, which sets up a connection and makes sure everything arrives in order, and **UDP**, which sends data with no guarantees but very little overhead. Our PC will open a TCP connection from a temporary port on its side to port 443 on the server.

**Layer 3, Network,** gives every device a logical address and moves data across many networks to reach it. The address is the **IP address**, such as 192.168.1.25 for the PC and 203.0.113.10 for the server. The devices that make this work are **routers**, which read the destination IP address and decide which direction to send the data next. This choice, made again at each router along the way, is **routing**.

### The bottom two layers: one link at a time

**Layer 2, Data link,** moves data across a single local link, from one device to the next one. It uses **MAC addresses**, which are hardware addresses built into network cards, written like 00-1A-2B-3C-4D-5E. Ethernet and Wi-Fi are layer 2 technologies, and the device that connects computers on the same LAN at this layer is the **switch**, which forwards **frames** using MAC addresses. The PC does not send its web request straight to the server's MAC address, because that device is not on its local link. It addresses the frame to the MAC address of its **default gateway**, the router at 192.168.1.1, which will pass it on.

**Layer 1, Physical,** carries the actual **bits**, the ones and zeros, as electrical signals in copper cable, pulses of light in fibre, or radio waves in Wi-Fi. Cables, connectors, network card transceivers and wireless radios live here. Layer 1 knows nothing about addresses or meaning. It only moves signals.

A useful way to feel the difference between layers 2 and 3 is to compare them with a postal journey. The IP address is like the final street address on a parcel, and it does not change while the parcel travels. The MAC address is like the name of the next depot the parcel is being driven to, and it changes at every stage of the trip. Layer 4 is the name of the person or department inside the building, which is what the port number identifies. Keep this picture in mind, because lesson 4 shows it happening to real frames.

### A summary table

| Layer | Name | Job | Examples |
| --- | --- | --- | --- |
| 7 | Application | Network services for programs | HTTP, DNS, SMTP, SSH |
| 6 | Presentation | Data format, encoding, encryption | TLS (often placed here) |
| 5 | Session | Starting and ending conversations | Session management |
| 4 | Transport | Delivery between programs, using ports | TCP, UDP |
| 3 | Network | Logical addressing and routing | IP, routers |
| 2 | Data link | Delivery on one local link, using MAC addresses | Ethernet, Wi-Fi, switches |
| 1 | Physical | Signals on the medium | Cables, connectors, radios |

The table repeats the layers in one place so that you can check a protocol or device quickly. Layers 5 and 6 are grouped with 7 in daily work, so most troubleshooting only uses five distinct questions. Learn it from the bottom up, since that is also the order in which you will usually test a network when something is wrong. A common memory aid, from layer 1 up, is "Please Do Not Throw Sausage Pizza Away" for Physical, Data link, Network, Transport, Session, Presentation, Application.

### In practice

- Match symptoms to layers. A cut cable or dead port is layer 1. A port in the wrong VLAN (a virtual network configured on a switch) is layer 2. A wrong IP address or missing route is layer 3. A blocked port is layer 4. A misconfigured web server is layer 7.
- To see layer 2 and layer 3 settings on a Windows PC, run:

```
ipconfig /all
```

It lists the adapter's MAC address (shown as Physical Address), its IP address, subnet mask, default gateway and DNS servers. On Linux, `ip addr` shows the addresses and `ip route` shows the default gateway.

- If a user's whole office is offline, check layer 1 first at the switch or router: are the link lights on?

### Common mistakes

- Arguing about which layer a protocol "really" belongs to. The point is to locate problems, not to classify perfectly.
- Skipping layer 1. A surprising number of outages are a loose cable or a dead port.
- Mixing up the address types. MAC addresses are used on one link (layer 2); IP addresses identify devices across networks (layer 3).

### Key ideas

- Layer 7 gives programs network services (HTTP, DNS). Layer 6 handles representation and encryption. Layer 5 manages conversations.
- Layer 4 delivers data to the right program using ports. TCP is reliable; UDP is lightweight.
- Layer 3 uses IP addresses and routers to cross networks.
- Layer 2 uses MAC addresses and switches to cross one link. Layer 1 carries the raw signals.
- Layers 5 to 7 are often treated together as "the application".

### Key terms

- **HTTP**: the protocol a browser uses to request web pages.
- **DNS**: the system that turns names into IP addresses.
- **Port number**: a number identifying a service on a device.
- **TCP / UDP**: the reliable and the lightweight transport protocols.
- **IP address**: a logical address that identifies a device across networks.
- **MAC address**: a hardware address used on one local link.
- **Switch / router**: forwards by MAC address on a LAN / by IP address between networks.
- **Default gateway**: the router a device sends off-network traffic to.
- **Frame**: the unit of data on a local link.

## Lesson 3: The TCP/IP model

The OSI model is a teaching map. The **TCP/IP model**, also called the internet protocol suite, describes the protocols the internet actually runs on. It was developed before the OSI model was finished, and the protocols in it won in practice, which is why you meet it in vendor manuals and certification exams. This lesson explains its four layers and how to translate between it and OSI, using the same web request.

### Four layers instead of seven

The TCP/IP model was written down in the standards documents that define the internet (RFC 1122 is the key one for hosts). It has four layers.

The **Application** layer is the top of the suite and is not divided further. RFC 1122 describes it as combining the OSI application and presentation layers, and the usual mapping also folds in the session layer, so you can read it as OSI layers 5, 6 and 7. A TCP/IP application such as a browser or an email program is responsible for its own session handling and data formats, and uses protocols such as HTTP, DNS, SMTP, SSH and **DHCP**, which hands out IP addresses automatically when a device joins a network.

The **Transport** layer matches OSI layer 4. It uses ports to separate services and offers TCP and UDP.

The **Internet** layer matches OSI layer 3. It uses IP to address and route packets between networks. It also includes **ICMP** (Internet Control Message Protocol), which carries error and test messages; ping uses it.

The **Link** layer, sometimes called network access, covers OSI layers 1 and 2 together: Ethernet, Wi-Fi and the physical media. Some textbooks split it back into separate physical and data link layers and describe a five-layer model. That is a teaching choice, not a different protocol suite.

{{visual:osi-tcpip-mapping}}

Follow the diagram from right to left: each TCP/IP layer is a group of OSI layers. The two models describe the same reality at different levels of detail.

### Walking the request through the four layers

Take the PC at 192.168.1.25 loading https://www.example.com.

At the **Application** layer, the browser asks DNS for the address of www.example.com and receives 203.0.113.10. Then it prepares an HTTP request: "send me the home page".

At the **Transport** layer, TCP sets up a connection to port 443 on 203.0.113.10, by exchanging three short messages, called the **three-way handshake**, so both sides agree to talk and agree on starting numbers. The request is then sent over that connection. TCP numbers the pieces so the receiver can put them in order and ask for any that went missing.

At the **Internet** layer, IP puts the source address 192.168.1.25 and the destination address 203.0.113.10 on each piece. These addresses stay the same all the way to the server.

At the **Link** layer, Ethernet or Wi-Fi addresses the data to the next device on the local link, the gateway, and turns it into signals.

### Why TCP/IP won

The OSI model was written as a complete plan, while the TCP/IP protocols were built and used on real networks first and then written down. Networks already ran on TCP/IP, and switching them to another protocol suite would have cost more than it gained. The result is a split you will see for your whole career: the internet runs on TCP/IP, while the OSI layers stay in use as the common vocabulary for talking about where a problem is. This is why a network engineer says "layer 2" and "layer 3" using OSI numbers while working on equipment that follows the TCP/IP protocols.

Because the Application layer in TCP/IP is one big block, the model does not say how a program should organise its own conversations or data formats. Each application protocol decides this for itself. HTTP defines what a request looks like, and DNS defines its own question and answer format. This keeps the lower layers simple, and it explains why new application protocols can appear without any change to routers or switches.

### Why the protocol only talks to its own layer

A principle from lesson 1 matters again here. TCP on your PC talks to TCP on the server. HTTP talks to HTTP. The routers in between only look at the Internet layer and below; they do not open the HTTP request. This is why a router can forward your traffic without understanding web pages, and why a firewall that wants to filter on website names or ports must look higher up the stack than a router does.

A short example shows the model at work on something other than the web. When the PC joins the network, it first uses DHCP at the Application layer to ask for an address. That request travels over UDP at the Transport layer: DHCP uses UDP, with the client on port 68 and the server on port 67, and the PC sends its first message as a broadcast because it has no address yet. It is carried in an IP packet at the Internet layer and in an Ethernet frame at the Link layer. The same four-layer stack carries every protocol, which is the whole point of a layered design.

### In practice

- When reading documentation, translate both ways: "internet layer" means OSI layer 3, "link layer" covers OSI layers 1 and 2, and "layer 7" in a firewall brochure means the TCP/IP application layer.
- The order of troubleshooting is the same in either model: link first, then internet (IP), then transport (ports), then the application.
- On Windows, this command tests whether the TCP/IP transport layer can reach port 443 on the server:

```
Test-NetConnection www.example.com -Port 443
```

It is a PowerShell command. The result shows whether the name resolved, which address was used, and `TcpTestSucceeded : True` if the TCP connection worked. On Linux, `nc -zv www.example.com 443` does the same job.

### Common mistakes

- Thinking the two models compete. They describe the same reality at different levels of detail.
- Forgetting that OSI layers 5 to 7 are one layer in TCP/IP.
- Believing a successful ping proves a web page will load. Ping tests the internet layer only.

### Key ideas

- The TCP/IP model has four layers: Application, Transport, Internet and Link.
- Application equals OSI 5 to 7, Transport equals OSI 4, Internet equals OSI 3, Link equals OSI 1 and 2.
- Each protocol talks to the same layer on the other device: TCP to TCP, HTTP to HTTP.
- Routers work at the internet layer and below, so they forward traffic without reading the application's data.

### Key terms

- **TCP/IP model**: the four-layer model of the internet protocol suite.
- **Internet layer**: IP addressing and routing.
- **Link layer**: the local network technology, such as Ethernet and Wi-Fi.
- **DHCP**: the protocol that gives devices IP addresses automatically.
- **ICMP**: the protocol that carries error and test messages, used by ping.
- **Three-way handshake**: the three messages TCP uses to open a connection.

## Lesson 4: Encapsulation and decapsulation

When your PC sends a web request, the data does not travel as one plain block. Each layer wraps it with its own control information, rather like putting a letter in an envelope, then putting that envelope into a parcel with a delivery label. This lesson explains how that wrapping works, what each wrapped unit is called, and what changes as the data crosses a router.

### Adding a header at each layer

Control information added in front of data is a **header**. On the sending device, the data moves down the layers and each layer adds its own header. This process is **encapsulation**, meaning "putting into a capsule".

Follow the example. The browser creates the HTTP request, the **data** to send. The transport layer adds a TCP header with the source port (a temporary one such as 50532) and the destination port 443, plus numbers that let the receiver put pieces in order. The data with its TCP header is a **segment**. The network layer adds an IP header with the source 192.168.1.25 and destination 203.0.113.10, creating a **packet**. The data link layer adds an Ethernet header with the destination MAC address of the gateway and the PC's own MAC address, and a short **trailer** at the end called the **FCS** (frame check sequence), a calculated value the receiver uses to detect damage. The result is a **frame**. Finally the physical layer sends the frame as **bits**.

{{visual:encapsulation-stepper}}

Step through the diagram and watch the headers added one at a time on the way down, then removed again on the way up.

### The names of the units

Each layer's unit of data has a name, called a **protocol data unit (PDU)**.

| Layer | PDU |
| --- | --- |
| Application | Data |
| Transport | Segment (TCP) or datagram (UDP) |
| Network | Packet |
| Data link | Frame |
| Physical | Bits |

These names are used precisely in good documentation, so use them the same way. When a capture tool reports a "frame", it means everything on the wire including the Ethernet header, and when a firewall log reports a "packet", it means the IP unit inside that frame. Choosing the right word tells the reader which layer you are talking about. "Packet" is loosely used for everything in casual talk, but a packet is specifically the layer 3 unit.

Notice what each header contains and why. The TCP header must hold port numbers, because only the transport layer knows which program should receive the data. The IP header must hold IP addresses, because only the network layer routes between networks. The Ethernet header must hold MAC addresses, because only the data link layer moves data over one link. A layer never needs to read the headers belonging to another layer, which keeps each layer simple and replaceable.

When the data is small, one segment is enough. When the application hands over a large amount of data, such as a file, TCP cuts it into many segments that each fit into one packet, and each gets its own set of headers. The receiving TCP layer joins the pieces back together using the numbers in the TCP headers.

### Decapsulation at the receiver

The receiving device does the reverse. The network card receives the bits, checks that the frame is addressed to it and that the FCS is correct, and removes the Ethernet header and trailer. This is **decapsulation**. The IP layer checks the destination address and removes the IP header. The TCP layer uses the port number to choose the right program, puts segments in order, and removes the TCP header. Finally the web server program receives the original HTTP request. A header is always read by the same layer that wrote it on the other device, which is the principle from lesson 1 in action.

### What changes at each router

The packet does not go straight from the PC to the server. It crosses a chain of routers, and each step reveals a key difference between layers 2 and 3. At each router, the incoming frame is decapsulated up to the packet. The router reads the destination IP address, looks in its routing table for the next hop, reduces the packet's **TTL** (time to live, a counter in the IP header that prevents packets from circulating forever) by one, and then builds a **new frame** with new source and destination MAC addresses for the next link.

So the IP addresses stay the same from end to end, while the MAC addresses change at every hop. That is why, from your PC, you only ever see the MAC address of your default gateway for internet traffic, never the server's.

Every header adds bytes, and these bytes carry no user data. This overhead is one reason the real throughput of a link is lower than its bandwidth. A standard Ethernet frame can carry up to 1,500 bytes of payload, which is the **MTU** (maximum transmission unit); the Ethernet header and trailer are on top of that. The payload is the whole IP packet, and the IP and TCP headers are each normally 20 bytes, so a full-size packet leaves about 1,460 bytes for application data.

### In practice

- In a packet capture tool such as Wireshark, one line is one frame, and you can expand it layer by layer: Ethernet, then IP, then TCP, then the application data. You can see the headers described here with real values.
- To see the MAC addresses your PC has learned for neighbours on the local network, run:

```
arp -a
```

ARP (Address Resolution Protocol) is how a device finds the MAC address that goes with an IP address on its own link. The list will show your gateway's IP address and MAC address, but no entry for a remote server.

- `tracert www.example.com` on Windows (or `traceroute` on Linux) lists the routers along the path. It works by sending packets with small TTL values, so each router in turn reports that the TTL ran out.

### Common mistakes

- Expecting to see a remote server's MAC address in your ARP table. You see your default gateway's.
- Mixing up segments and packets when reading capture output.
- Assuming the IP addresses change when a router forwards a packet. They do not (except when address translation is used, which a later module covers).

### Key ideas

- Encapsulation adds a header at each layer on the way down. Decapsulation removes them on the way up.
- The PDUs are data, segment or datagram, packet, frame and bits.
- The data link layer adds a header and a trailer (the FCS); the other layers add only a header.
- At each router the frame is replaced. IP addresses stay the same end to end; MAC addresses change at every hop.
- Headers add overhead, which is one reason throughput is lower than bandwidth.

### Key terms

- **Header**: control information added in front of data.
- **Encapsulation / decapsulation**: adding / removing headers.
- **PDU**: the name for the unit of data at a given layer.
- **Segment, packet, frame**: the transport, network and data link PDUs.
- **FCS**: the frame check sequence, used to detect errors.
- **TTL**: a counter in the IP header that stops packets looping forever.
- **MTU**: the largest payload a link can carry in one frame.

## Lesson 5: Using the layers to troubleshoot

The real value of the layers is that they give you a **troubleshooting method**. Without one, an outage turns into guessing: restart this, change that. With one, you test layer by layer and stop as soon as you find the one that fails. This lesson teaches the three common approaches, the quick test for each layer, and how to record your findings. The example is the one we have followed throughout: the user at 192.168.1.25 cannot open www.example.com.

{{visual:layer-troubleshooting}}

Use the diagram as a checklist: each layer has one question to answer before you move on.

Before you test anything, collect the facts. Ask what exactly is failing, since "the internet is down" often turns out to be one website or one program. Ask whether it ever worked, since a setup that has never worked points to configuration, while one that stopped points to a change or a failure. Ask what else is affected: one user, a floor, or everyone. These three answers usually decide where in the stack to start, and they cost less than any command.

### Three ways to work through the layers

**Bottom-up** starts at layer 1 and works upward. It suits the case where you have no idea where the problem is, or when a single device cannot connect at all. It is thorough, because a failure low down makes everything above it fail too, so it is worth checking first.

**Top-down** starts at the application and works downward. It suits the case where only one application is failing while others work. If email works and the web does not, there is no reason to start with the cable, because the cable is clearly fine.

**Divide and conquer** starts in the middle, usually with a layer 3 test such as ping. If it succeeds, layers 1 to 3 are working and you move up. If it fails, you move down. This often finds the fault in fewer steps than starting at either end.

Choose by what you know. A single device that shows no network at all calls for bottom-up. One broken website on a working network calls for top-down.

### A quick test for each layer

The tests follow one logic. Each is designed so that a pass proves the layer works and a fail shows where to look next. Do not skip a test because you expect it to pass, since the whole value of the method is that each result is checked rather than assumed. They are cheap and take seconds, so run them in order rather than guessing which will find the fault. Write down each result as you go, so that the order you tested in is clear to anyone reading your notes.

| Layer | Question | Quick test |
| --- | --- | --- |
| 1 Physical | Is there a link? | Link lights, cable, adapter status in settings or `ip link` on Linux |
| 2 Data link | Is the device on the right local network? | Correct VLAN on the switch port; `arp -a` has an entry for the gateway |
| 3 Network | Are the IP settings right and can it route? | `ipconfig /all` for address, mask and gateway; ping the gateway, then a remote address |
| 4 Transport | Does the service accept connections? | `Test-NetConnection server -Port 443` on Windows, `nc -zv server 443` on Linux |
| 7 Application | Does the application itself work? | Check DNS with `nslookup`, then credentials, then the service |

Layer 5 and layer 6 have no separate test in daily work, because their problems appear as application failures, such as a certificate error, which belongs to TLS. Run the tests from the affected PC itself where you can, because a test from your own desk shows what your network path does, not the user's. Remember what a test can prove. A successful ping to the gateway shows layers 1 to 3 work as far as the gateway. A failed ping to a server proves less than it seems, because many servers and firewalls deliberately ignore ICMP, which is what ping uses.

### Working through the example

The user at 192.168.1.25 cannot open www.example.com. Using bottom-up:

1. Layer 1: the adapter shows connected and the link light is on.
2. Layer 2: the PC is on the correct VLAN and `arp -a` shows an entry for 192.168.1.1, so it can talk to its gateway.
3. Layer 3: `ipconfig /all` shows address 192.168.1.25 with the right gateway. `ping 192.168.1.1` succeeds and `ping 203.0.113.10` succeeds, so routing to the internet works.
4. Layer 7: `nslookup www.example.com` fails with a timeout. The DNS server setting is wrong, so the browser never learns the server's address.

The fault is in DNS, a layer 7 service, and it took a handful of commands to find. Without the method, the user might have been told to replace a cable.

Notice what the example did not need. It never touched the switch configuration or the web server, because the earlier layers had already passed. Each passing test removed a large group of possible causes, which is why the method is faster than trying fixes in random order. It also shows how a single wrong DNS setting can look like "no internet" to a user, even though the network itself works perfectly.

If a test fails at a lower layer, stop there and fix that layer before testing above it. For instance, if the gateway cannot be pinged, there is no point in testing DNS yet, because the PC cannot reach any server at all.

### Recording what you find

Write results layer by layer in the ticket. A note such as "L1 ok, L2 ok, L3 ok (gateway and 203.0.113.10 reachable), L7 fails: DNS lookup times out" means the next engineer can start at the right place, and means you can see later whether the same fault comes back. If you escalate, include the exact commands and outputs. A good note names the device, the time, what was tested and what the result showed, so another engineer can repeat the test and see the same thing. Keeping this habit also builds a record of past faults, which makes repeat problems quicker to recognise.

### In practice

- Start by asking the user what exactly fails, since "the internet is down" often means one website. That decides between top-down and bottom-up.
- Change one thing at a time and test again after each change, so you know which change fixed it.
- When a test passes, trust it and move up. Do not spend time re-proving what is already shown to work.

### Common mistakes

- Jumping to complex causes before checking the cable or the link light.
- Concluding a server is down because it does not answer ping, when ICMP is simply blocked.
- Changing several settings at once, so that you never learn which one mattered.
- Not recording what you tested, which sends the next engineer back to the start.

### Key ideas

- Bottom-up suits "nothing works", top-down suits "one application fails", and divide and conquer starts in the middle.
- Each layer has a quick test: link status, VLAN and ARP, IP settings and ping, port test, and application checks such as DNS.
- A passing test rules a layer out; a failing ping alone is not proof the server is down.
- Record results layer by layer so others can continue from where you stopped.

### Key terms

- **Bottom-up**: troubleshooting from layer 1 upward.
- **Top-down**: troubleshooting from the application downward.
- **Divide and conquer**: starting in the middle and moving up or down.
- **VLAN**: a virtual network configured on a switch.
- **ARP**: the protocol that finds the MAC address for an IP address on the local link.
- **nslookup**: a command that asks a DNS server to resolve a name.

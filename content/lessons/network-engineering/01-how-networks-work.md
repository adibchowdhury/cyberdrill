# Module 1: How Networks Work

Everything in network engineering builds on a few basic ideas: what a network is, how data is broken up and sent, how fast and how reliably it travels, and what each device along the way does. This module gives you that mental model, so every later topic has something to attach to. One small example runs through all five lessons: Brightwell Accounting, a 20-person office with a head office, a branch in another city, and a server that holds the firm's files.

## Lesson 1: What a network is and why it exists

A network is what lets a laptop open a file that lives on another computer, print to a printer across the room, or load a web page from the other side of the world. As a network engineer you will be asked to build these connections, keep them working and find out why they stopped. This lesson explains what a network is made of, why organizations build them, and the one idea you will use every day: most things on a network are a request from one device and an answer from another. By the end you should be able to describe a simple network in plain words and say what a user means when they report "the network is down".

### The problem a network solves

Imagine Brightwell Accounting before it had a network. Every employee has a computer, and the client files sit on one person's machine. To work on a file, a colleague has to walk over with a USB stick. There is one printer, connected by a cable to one desk, so only that person can use it. Each person who wants to browse the web needs their own phone line and modem. Nothing is shared, everything is copied by hand, and nobody can be sure which copy of a file is the latest.

A **network** solves this by connecting devices so they can exchange data. Once Brightwell's computers, server and printer are connected, the files live in one place, everyone prints to the same printer, and the whole office shares one internet connection. Those three benefits, sharing resources, communicating and centralising services, are the reason almost every organization runs a network. Email, chat, voice calls, cloud applications and file shares are all things that only work because devices can reach one another.

### Hosts, clients and servers

Every device that sends or receives data on a network is called a **host**. You will also hear the words **endpoint** and **node**. Laptops, phones, servers, printers and security cameras are all hosts. Devices that exist only to move traffic along, such as switches and routers, are not hosts in this sense. You will meet them in Lesson 5.

Most network activity follows one pattern. One host asks for something and another host provides it. The host that asks is the **client**, and the host that provides is the **server**. When Priya at Brightwell opens `https://example.com` in her browser, her laptop is the client. It sends a request, and a web server somewhere on the internet answers with the page. When she then opens a client spreadsheet from the shared drive, her laptop is again the client and Brightwell's file server is the server.

Client and server are roles, not types of machine. A computer that serves files to colleagues can also browse the web, which makes it a client at that moment. A server is often just an ordinary computer with more storage and memory, running software built to answer requests. This is useful when you troubleshoot, because "the server" in a complaint is whatever machine is answering the request, and "the client" is whichever one is asking.

### Protocols: the shared rules

A laptop made by one company has to talk to a switch made by another, and to a server running a third company's operating system. They manage because they all follow the same published rules, called **protocols**. A protocol is an agreed description of how a conversation works: what a request looks like, how to answer it, what to do when something goes wrong. Web browsing uses one protocol, email another, and the way devices find each other on a local network uses another again.

You do not need to know any protocol in detail yet. What matters now is the idea. Protocols are why a cheap phone can join an expensive company network, and why a failure is often described by naming the protocol that is not working ("DNS is failing", "DHCP is not handing out addresses"). Later modules take them one at a time.

### What a network is made of

Put the pieces together and Brightwell's head office looks like this: about 20 hosts (laptops, a file server, a printer), a few network devices that connect them, the cables or Wi-Fi that carry the signals, and a connection to an internet provider. Follow the diagram to see a single request travel from the client, through the network devices, to the server and back. Notice that the request does not go directly from one host to the other. It passes through devices in between, and any one of them can be the point where it stops.

{{visual:network-request-path}}

That is why "the network is down" is never a complete diagnosis. Behind the words, the cause might be a loose cable, a switch that has lost power, a wrong setting on the laptop, a server that crashed or a provider outage. Your first job is to turn the complaint into a specific question: what exactly can the user not do?

### In practice

- A user says the network is down. You ask what they cannot do. If only one website fails, the network is probably fine and the site or name lookup is the problem. If nothing loads but a file share on the office server still opens, the office network works and the connection to the internet is the likely problem. If nothing at all works, start with the laptop itself: is the cable plugged in, is Wi-Fi connected?
- To see how your own computer is connected, run `ipconfig` on Windows or `ip addr` on Linux. Both print each network connection with the address the computer uses on the network. On Windows, `ipconfig /all` adds more detail. You will learn what every line means in later modules; for now, notice that a computer with no address on a connection has not joined the network through it.

```
C:\> ipconfig

Ethernet adapter Ethernet:
   IPv4 Address. . . . . . . . . . . : 192.168.1.25
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.1.1
```

### Common mistakes

- Treating "the network" as one thing. It is many devices and services, and usually only one part has failed.
- Assuming a server problem is a network problem, or the other way round, without testing. A server that is switched off looks the same to the user as a broken cable.
- Thinking client and server are two kinds of computer. They are two roles, and one machine can play both.

### Key ideas

- A network connects devices so they can share resources, communicate and centralize services.
- Hosts are the devices that send and receive data. Most traffic is a client asking and a server answering.
- Protocols are the agreed rules that let devices from different vendors understand each other.
- A request passes through several devices, so a complaint must be narrowed to find which part failed.

### Key terms

- **Network**: two or more devices connected so they can exchange data.
- **Host (endpoint, node)**: a device that sends or receives data.
- **Client**: the host that makes a request.
- **Server**: the host that answers a request.
- **Protocol**: an agreed set of rules for communication.

## Lesson 2: LANs, WANs and the internet

Networks are described by how much ground they cover, and the size matters because it decides who owns the links, how fast they are and who you call when they fail. The two types you will meet every day are the local area network and the wide area network. By the end of this lesson you should be able to say which one a problem lives in and tell a user, or a provider, where you are looking.

### The local area network

A **local area network (LAN)** connects devices in one place: a room, a floor, a building or a group of nearby buildings called a **campus**. Everything on a LAN belongs to one organization, which chose the equipment, ran the cables and decides how it is configured. Because the distances are short and the organization owns the cabling, LANs are fast and cheap per device. Typical office connections today run at 1 Gbps (one gigabit per second) or more, and Wi-Fi is part of the same LAN.

A LAN built with Wi-Fi is sometimes called a **WLAN**, a wireless LAN. A WLAN is not a different kind of network. It is the same LAN reached over radio instead of cable. Brightwell's head office is a LAN: the wired desks, the Wi-Fi in the meeting room, the file server and the printer are all on it.

### The wide area network

Brightwell now opens a branch in another city. The branch staff need the same file server, but no cable will stretch between the two cities, and the company is not allowed to dig up roads to lay one. The solution is a **wide area network (WAN)**, a network that joins LANs over long distances. Instead of owning the link, the company rents it from a **service provider**, a company that owns the cables and equipment between the sites.

WAN links can be private circuits of fiber between two offices, a service the provider builds for the customer such as MPLS, ordinary broadband used to build a secure connection across the internet, or a cellular link. Whichever is used, three things are usually true. The link is slower than the LAN, often 100 Mbps or 1 Gbps against the LAN's multiple gigabits. It costs much more per megabit, because the company pays a monthly fee. And you cannot see or repair the middle of it, because it belongs to the provider.

### The internet

The **internet** is the largest WAN there is: a worldwide network of networks run by thousands of independent organizations, joined at many points so traffic can pass from one to another. No company owns it. When Priya reaches `example.com`, her traffic leaves Brightwell's LAN, crosses Brightwell's internet provider, and crosses several other providers' networks before it reaches the web server's provider and the server itself.

You will also see a few other size labels. A **MAN**, a metropolitan area network, covers a city. A **data center network** connects the many servers inside one facility. These are all variations of the same ideas, differing mainly in size and ownership.

### How a site joins the wider world

A site does not usually connect straight to the internet. A cable or fiber line runs from the building to the provider's nearest facility, and the provider's network carries the traffic from there. The device at the edge of the LAN, normally a router, is the doorway between the two sides. Everything inside the doorway is Brightwell's to manage. Everything beyond it is shared with other customers and run by other companies. Brightwell's branch can reach head office in two ways: over a private circuit that the provider keeps separate for the firm, or over its ordinary internet connection with the traffic protected so that others cannot read it. The first costs more and usually gives steadier speed and delay. The second costs less and depends on how busy the internet is. Many organizations use both, one as a backup for the other.

### Why the difference matters when something breaks

Follow the picture of two offices joined across a provider network, and notice who owns each part.

{{visual:lan-wan-map}}

The LAN parts belong to the organization, so you can inspect and fix them yourself. The WAN link in the middle belongs to the provider. That gives you a practical way to narrow a problem down. Suppose the Brightwell branch cannot open files on the head-office server, but staff there can still browse the internet. The branch LAN works, and its internet connection works, so the fault is probably in the route to head office, either the WAN link or the equipment that uses it. If the whole branch has lost the internet as well, the branch's own link to the provider is the first suspect. Either way, once you have shown the problem is on the provider's side of the boundary, your job is to give them the evidence and ask them to fix it.

### In practice

- A company with a head office and three branches has four LANs joined by a WAN, plus an internet connection at one or more sites.
- When a branch can reach the internet but not head office, suspect the WAN link or its routing. When nobody at the branch can reach anything outside, suspect the branch's link to the provider. When one person alone fails, suspect their own device or cable.
- Before calling a provider, show that your own equipment is fine. They will ask, and a quick check of the device on your side of the link saves a wasted hour.

### Common mistakes

- Expecting WAN links to be as fast as the LAN. They are usually much slower, and a file that opens instantly in the head office can take minutes across the WAN.
- Forgetting that the middle of the path is outside your control. You can troubleshoot up to the provider's equipment. After that you need the provider.
- Calling Wi-Fi a separate network. It is part of the LAN.

### Key ideas

- A LAN covers one site and belongs to one organization. A WAN joins sites over distance, usually with links rented from a provider.
- The internet is the largest WAN: many independently run networks joined together.
- LANs are faster and cheaper per device. WAN links are slower and cost more.
- Knowing whether a fault is on the LAN, on the WAN or at the provider tells you who can fix it.

### Key terms

- **LAN**: local area network, in one location.
- **WAN**: wide area network, joining sites over distance.
- **WLAN**: a wireless LAN.
- **Campus**: several nearby buildings on one organization's network.
- **Service provider**: a company supplying WAN or internet links.
- **MAN**: metropolitan area network, covering a city.

## Lesson 3: Packets, frames and how data is split up

When Priya opens a 30 MB spreadsheet from the file server, the file does not travel as a single block. It is cut into thousands of small pieces, each sent separately and reassembled by the laptop. This lesson explains why, what each piece contains and what it is called, so that when you read a packet capture or a troubleshooting guide you know what the words mean. By the end you should be able to explain the difference between a packet and a frame, and say what the MTU is.

### Why data is cut into pieces

Suppose the network sent files whole. While Priya's 30 MB spreadsheet crossed a link, nobody else could use it. A colleague's one-line chat message would wait behind it, and if something went wrong near the end, the whole file would have to be sent again. Cutting data into small pieces fixes both problems. Pieces from many conversations take turns on the same link, so one large transfer cannot block everything else. If a piece is lost, only that piece is sent again. This method is called **packet switching**, and every network you will work on uses it.

### Headers: the addressing on each piece

Each small piece needs enough information to reach the right place on its own. Think of posting a long letter as ten separate postcards. Every postcard needs the address of the recipient, the sender's address and a number so the reader can put them in order. On a network, that information is a **header**, and it is added to the front of each piece of data. The data itself is called the **payload**.

Headers are added in layers. The application's data is split into segments, and each segment gets a header with the numbers that put the pieces back in order and note which program on the receiving host should get them. That whole thing is then wrapped in a second header that holds the **IP address** of the sender and the destination. An IP address, such as `192.168.1.25`, identifies a host's connection to a network; later modules cover how they work. The unit that has an IP header is called a **packet**. Finally, to cross one physical link, the packet is wrapped again in a third header that holds **MAC addresses**, the hardware addresses of the network cards on the two ends of that link. The unit with this outermost header is called a **frame**.

The names can be remembered like this. A packet is addressed from host to host, all the way from the sender to the destination, and the IP addresses in it stay the same during the whole journey. A frame is addressed from one device to the next device on one link, and a new frame is built each time a router passes the packet onto another link. Follow the diagram and watch how the data is wrapped as it moves down the stack and unwrapped as it comes up at the receiver.

{{visual:packetization}}

### What happens on the way

Now follow one piece of the spreadsheet. Priya's laptop builds a packet whose destination is the file server. It wraps the packet in a frame addressed to the next device on its path. If the file server is on the same LAN, that is the server itself, and a switch in between simply carries the frame from one port to the other without changing it. If the server is on another network, the frame is addressed to the router. The router removes the frame, reads the packet's destination, and builds a new frame for the next link. At the end, the file server removes the last frame and the packet header, and hands the data to the file-sharing software. The packet is the same one the whole way, but the frame is replaced each time a router passes the packet onto a new link.

Because the pieces are sent separately, they might not all take the same path, and they might arrive out of order. A protocol working at the receiving host, most often **TCP** (Transmission Control Protocol), numbers the segments, puts them back in order and asks the sender to repeat any that never arrived. You will learn TCP properly in the next module. For now, remember that reassembly is the job of the hosts at the two ends, not of the devices in the middle.

### Size limits and the MTU

Every link has a maximum size of piece it can carry, called the **MTU** (maximum transmission unit). For standard Ethernet, the MTU is 1,500 bytes, meaning that the packet inside a frame can be at most 1,500 bytes. Hosts normally cut their data so that each packet fits. A problem appears when a path contains a link with a smaller MTU than the sender assumes, for example a tunnel or a provider link that adds its own headers. Packets that do not fit have to be split further or are dropped. Small pieces such as a chat message pass fine, while a large transfer stalls. That is a classic reason why a website opens but a big upload hangs.

### In practice

- A packet capture program such as Wireshark shows the pieces one by one. You select one and see its frame header with MAC addresses, then its packet header with IP addresses, then the data. This is how engineers see what is really happening on the wire.
- To test whether a path can carry full-size packets, send a ping that is not allowed to be split. On Windows, `ping -f -l 1472 192.168.1.1` sends a 1,472-byte payload with the "do not fragment" flag. The 28 bytes of ICMP and IP headers added to that make a 1,500-byte packet. If the reply says `Packet needs to be fragmented but DF set`, the path cannot carry a packet that large. On Linux the equivalent is `ping -M do -s 1472 192.168.1.1`.
- If a large download fails but small pages load, check the MTU along the path before blaming the server.

### Common mistakes

- Using packet and frame as if they were one word. A frame belongs to one link, while a packet travels from end to end, so the right word tells a colleague which layer you are looking at.
- Ignoring the MTU. When a path cannot carry full-size packets, some applications fail in confusing ways even though small tests succeed.
- Believing the network devices in the middle put the data back together. Reassembly happens at the receiving host.

### Key ideas

- Data is cut into small pieces so many conversations can share a link and lost pieces can be resent on their own.
- Each piece carries headers that say where it came from, where it is going and how to put it back in order.
- A packet carries IP addresses and travels end to end. A frame carries MAC addresses, wraps the packet, and is rebuilt on every link.
- The MTU is the largest packet a link carries. Standard Ethernet allows 1,500 bytes.

### Key terms

- **Packet switching**: sending data as separate pieces that share links.
- **Header**: control information added to the front of data.
- **Payload**: the data a header is attached to.
- **Packet**: the unit with an IP header, addressed host to host.
- **Frame**: the unit with a MAC header, addressed across one link.
- **MTU**: the largest packet a link can carry.

## Lesson 4: Bandwidth, latency and throughput

"The network is slow" is the most common complaint you will hear, and also the least useful, because slowness has several different causes. Each one is measured differently and fixed differently, and buying a faster link only helps with one of them. This lesson defines the measures engineers use, shows how to read them, and explains which to check first. By the end you should be able to tell a capacity problem from a delay problem and measure the delay with `ping`.

### Bandwidth: how much can pass

**Bandwidth** is the maximum amount of data a link can carry in a given time, measured in bits per second. Think of a motorway. Bandwidth is the number of lanes: more lanes allow more cars past each minute, but they do not make any single car arrive sooner. Common figures are Mbps (megabits per second) and Gbps (gigabits per second). A link described as 100 Mbps can carry at most 100 million bits each second.

Notice the units. Network speeds are quoted in **bits**, but files are measured in **bytes**, and one byte is eight bits. To convert a link speed into a file speed, divide by eight. A 100 Mbps link moves at most 12.5 megabytes per second, so a 30 MB spreadsheet needs about 2.4 seconds even if the link is otherwise idle.

### Throughput: what you actually get

**Throughput** is the rate at which data really moves. It is always lower than bandwidth. Headers use some of the capacity, other users share the link, and the transfer can only go as fast as the slowest link on the path. If Priya's laptop connects to the office at 1 Gbps but Brightwell's WAN link to the branch is 100 Mbps, a transfer between the head office and the branch can never exceed 100 Mbps, however fast either LAN is. When a user complains that a 1 Gbps connection only downloads at 100 MB/s, nothing is wrong: 100 MB/s is 800 Mbps, which is a normal share of 1 Gbps after overhead.

### Latency: how long it takes

**Latency** is the time data takes to get from one point to another, measured in milliseconds (ms). Back on the motorway, latency is the journey time, set by the distance, by how many junctions the car passes through, and by queues at them. In a network, latency comes from three sources. The signal needs time to travel, and light in fiber covers roughly 200 km per millisecond, so a path across an ocean costs tens of milliseconds whatever you buy. Each device on the path takes a moment to process every packet. And when a link is busy, packets wait in a queue.

Latency is usually measured as **round-trip time**: how long a request takes to reach the destination and for the reply to come back. A video call between two people can feel poor on a link with huge bandwidth and high latency, because the delay between speaking and hearing stays the same however many lanes the road has.

There is a practical limit on how well you can do here. Distance cannot be bought away. A server in another continent will always answer more slowly than one in the next room, which is why companies place busy services close to their users. What you can change is the avoidable delay: a congested link where packets wait in long queues, a slow device doing too much work, or a path that takes a long detour. Finding those is the main work of troubleshooting a "slow" complaint.

### Jitter and packet loss

Two more measures matter, especially for voice and video. **Jitter** is variation in latency. If packets normally take 20 ms but sometimes take 80 ms, the receiver cannot play the sound smoothly, and the call stutters even though the average delay looks fine. **Packet loss** is the share of packets that never arrive. A busy link, a faulty cable or an overloaded device can drop them. Lost packets are resent for file transfers, which makes them slow, but for a live call there is no time to resend, so the audio simply breaks up. Even one or two percent loss is noticeable.

Follow the diagram to see how the same link can show high capacity but still deliver a poor experience when delay or loss grows.

{{visual:bandwidth-latency}}

### Which measure to check first

Match the symptom to the measure, and test before you spend money. A large file takes too long to copy: look at bandwidth and throughput. Everything feels sluggish, even clicking on small pages: look at latency. Voice calls sound robotic or video freezes while downloads are fine: look at jitter and loss. This saves money as well, since adding bandwidth does nothing for a latency problem. A faster link does not shorten the distance, and does not remove a congested device from the path. Asking the user exactly what is slow, and when it started, often answers the question before you open a tool.

### In practice

- Measure latency with `ping`. The `time=` value in each reply is the round-trip time in milliseconds, and the summary at the end shows the loss and the minimum, average and maximum times. Run it against the default gateway first, then against a server further away, and compare:

```
C:\> ping 8.8.8.8

Pinging 8.8.8.8 with 32 bytes of data:
Reply from 8.8.8.8: bytes=32 time=14ms TTL=117
Reply from 8.8.8.8: bytes=32 time=15ms TTL=117
Reply from 8.8.8.8: bytes=32 time=14ms TTL=117
Reply from 8.8.8.8: bytes=32 time=60ms TTL=117

Ping statistics for 8.8.8.8:
    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),
Approximate round trip times in milli-seconds:
    Minimum = 14ms, Maximum = 60ms, Average = 25ms
```

Here nothing was lost, but the last reply took four times as long as the others. That spread is jitter, and it would hurt a call.
- A link that is fine for file transfers can still be poor for calls, because transfers tolerate delay and calls do not.
- On Windows, `ping -n 20 <address>` sends 20 requests instead of 4, and on Linux `ping -c 20 <address>` does the same, which gives a more reliable picture of loss and jitter.

### Common mistakes

- Buying more bandwidth to fix a latency problem. A wider road does not shorten the journey.
- Comparing a speed test in megabytes with a contract in megabits. Divide by eight.
- Judging from a single ping. One reply says very little. Look at several, at different times of day.

### Key ideas

- Bandwidth is the maximum capacity of a link, in bits per second. Throughput is what you really get, always lower.
- Latency is delay, measured in milliseconds, and comes from distance, devices on the path and queues.
- Jitter is variation in latency. Packet loss is packets that never arrive. Both hurt voice and video most.
- Network speeds use bits and file sizes use bytes, so divide by eight to convert.

### Key terms

- **Bandwidth**: the maximum capacity of a link.
- **Throughput**: the rate actually achieved.
- **Latency**: delay, measured in milliseconds.
- **Round-trip time**: the time for a request to reach a destination and the reply to return.
- **Jitter**: variation in latency.
- **Packet loss**: packets that do not arrive.

## Lesson 5: Network devices and what each one does

Open the network cupboard at any office and you will find a small set of device types, repeated. Learning what each one does, and what it looks at when it forwards data, gives you a map: when something fails, the symptom points you to the device to check. By the end of this lesson you should be able to name each common device, say which kind of address it uses, and decide where to start when a user or a whole site loses its connection.

### Switches: connecting devices inside a LAN

A **switch** is the device every wired host plugs into. It has many ports, usually 8, 24 or 48. When a frame arrives on one port, the switch looks at the destination MAC address and sends the frame out of only the port where that device is connected. In Brightwell's head office, Priya's laptop and the file server are plugged into the same switch, and a frame between them goes straight from one port to the other without disturbing anyone else. A switch works within one LAN and works with frames and MAC addresses. How it learns which device is on which port is covered in a later module.

### Routers: connecting different networks

A **router** connects separate networks and forwards packets between them using IP addresses. Brightwell's LAN is one network. The internet, and the branch's LAN, are other networks. A router sits at the edge and decides where each packet should go next. Every host is configured with a **default gateway**, the address of the router on its own LAN. When Priya's laptop wants to reach `example.com`, it knows that address is not on the local LAN, so it sends the frame to the default gateway, and the router carries the packet onward. This is why a laptop that can reach local devices but nothing beyond them often has a wrong or missing default gateway.

### Firewalls, access points and the rest

A **firewall** decides which traffic is allowed to pass between networks, according to rules the administrator writes: for example, allow web requests out, and block unsolicited connections in from the internet. A **wireless access point (AP)** connects Wi-Fi devices to the wired LAN, and in a large building a **wireless LAN controller** manages many access points together so staff can walk between them without losing the connection. A **modem** or **ONT** (optical network terminal) connects the site to the provider's line, whether that is cable, DSL or fiber. A **load balancer** spreads incoming requests across several servers so no one of them is overloaded.

Small offices and homes rarely have these as separate boxes. The device from an internet provider is usually a router, a switch, a firewall and a wireless access point in a single case. The roles are still separate, and keeping them apart in your head helps: if Wi-Fi fails but cables work, the access point part is suspect, not the router.

### Telling local traffic from remote traffic

Every host makes one decision before it sends anything: is the destination on my own network, or somewhere else? The host compares the destination address with its own address and subnet mask, which together describe which addresses belong to the local network. You will learn the arithmetic in the addressing module. For now, the outcome is what counts. If the destination is local, the host sends the frame straight to that device, and the switch delivers it. If it is not local, the host sends the frame to its default gateway and lets the router decide. For Brightwell, the file server is local to Priya's laptop, so the frame goes through the switch alone. The web server for `example.com` is remote, so the frame goes to the router first. This single decision explains many faults: a wrong gateway breaks everything beyond the LAN while local traffic carries on working.

Wireless works the same way. A laptop on Wi-Fi sends its frame to the access point instead of into a cable, and the access point passes it on to the switch. Radio is shared and less predictable than a cable, since walls, distance and neighboring networks affect it. This is why a wired test is a useful way to find out whether a problem is the Wi-Fi or something further along.

### Following one request through the devices

Return to Priya opening `example.com`. The diagram shows each device a packet passes. Follow it from the laptop, where the Wi-Fi access point receives the frame, to the switch, to the firewall, to the router and out through the provider's line.

{{visual:device-roles}}

At each step, the device does its own job. The access point and switch move the frame across the LAN by MAC address. The firewall checks the packet against its rules. The router reads the destination IP address and picks the next hop. The reply returns the same way. This also gives you a troubleshooting order: start at the device closest to the user and move outward, checking each one in turn.

### In practice

- One computer cannot connect: start at the cable and the switch port it plugs into, since nothing else is affected. Check the link light on the port.
- A whole site cannot reach the internet but can still reach its own server: the LAN works, so look at the router, the firewall and the provider link.
- Keep an up-to-date diagram of how the devices connect and label the cables and ports. During an outage nobody has time to trace cables by hand.

### Common mistakes

- Calling every network box a router. The real role tells you what to check.
- Forgetting the small unmanaged switch hidden under a desk. It is a common cause of mysterious problems because nobody has it in the diagram.
- Assuming a firewall only protects against outside attacks. It also controls what is allowed to leave the network.

### Key ideas

- A switch connects hosts within a LAN and forwards frames by MAC address.
- A router connects different networks and forwards packets by IP address. The default gateway is the router on a host's own LAN.
- A firewall filters traffic by rule, an access point connects Wi-Fi devices, and a modem or ONT connects to the provider.
- Many small-office devices combine several roles in one box, but the roles stay separate when you troubleshoot.

### Key terms

- **Switch**: forwards frames within a LAN by MAC address.
- **Router**: forwards packets between networks by IP address.
- **Default gateway**: the router a host sends off-network traffic to.
- **Firewall**: a device that filters traffic by rule.
- **Access point**: bridges Wi-Fi clients to the wired LAN.
- **Load balancer**: spreads requests across several servers.

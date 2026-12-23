# Fact check: Network Engineering module 1 (How Networks Work)

Date: 2026-12-23. Checked by site-health with each page open.

## Pages opened

- Lesson 1 (what a network is, hosts, protocols, `ipconfig`): Microsoft Learn, ipconfig command reference (`/all` option confirmed).
- Lesson 2 (LAN, WAN, internet): no commands or figures that official documentation settles; concepts only.
- Lesson 3 (packets, frames, MTU): RFC 894, A Standard for the Transmission of IP Datagrams over Ethernet Networks (maximum IP datagram on Ethernet is 1500 octets); RFC 791 (Internet Protocol); RFC 1191 (Path MTU Discovery); Microsoft Learn, ping command reference (`/f` sets the Do Not Fragment flag, IPv4 only; `/l` sets the data size); man7 ping(8) from iputils (`-M do` sets DF and rejects packets too large; `-s` sets the data size).
- Lesson 4 (bandwidth, latency, `ping`): Microsoft Learn, ping command reference (`/n` count, default 4; `/l` default size 32 bytes); man7 ping(8) (`-c count`).
- Lesson 5 (devices): concepts only.

## Corrections

- Lesson 3, "What happens on the way" and the packet/frame paragraph: it said the switch or router removes the frame and builds a new one. A switch forwards the same frame unchanged; only a router builds a new frame for the next link. Both sentences now say so.

## Confirmed

- 1,472 + 8 (ICMP header) + 20 (IPv4 header) = 1,500 bytes, matching the Ethernet limit in RFC 894.
- Windows `ping -f -l 1472` and Linux `ping -M do -s 1472` options as written.
- Default 4 echo requests on Windows, 32-byte default payload; `ipconfig` and `ipconfig /all`.

## Could not confirm in official documentation

- The exact Windows reply text `Packet needs to be fragmented but DF set.` is not printed in the Microsoft ping page; it is the message Windows prints in practice.
- "Light in fiber covers roughly 200 km per millisecond": a physics approximation (refractive index about 1.5), not from a networking vendor page.
- The sample `ipconfig` and `ping` outputs are illustrations; real output has more lines (for example the DNS suffix line).

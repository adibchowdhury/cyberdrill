# Module 38: Network Troubleshooting

"The app is down" is one of the most common tickets an administrator gets, and guessing wastes time. This module gives you a method that moves layer by layer, and the Linux tools for each step: `ping`, `traceroute` and `mtr` for reachability, `ss` and `nc` for ports and listeners, `tcpdump` for packets, and `curl` and `dig` for web and DNS tests.

## Lesson 1: A method: layer by layer

Troubleshooting is faster when you test from the bottom up and write down what each test proves.

### Key ideas
- Work through the layers in order: **link** (is the interface up?), **address** (does it have an IP and a gateway?), **reachability** (can it reach the other host?), **name** (does DNS give the right address?), **port** (is something listening, and is it allowed through?), then **application** (does the service answer correctly?).
- Each test either proves a layer works or shows where it fails. Stop at the first failure and fix that layer before testing higher ones.
- Test from **both sides** when you can: from the client, and from the server itself. A service that works locally but not remotely points at the network or firewall. One that fails locally points at the service.
- Change one thing at a time and record it. Evidence beats guesses, and it lets you write a clear cause and fix for the ticket.
- Compare with something that works: another client, another server, or the same test on a different port.

### In practice
- A first pass on the client, in layer order:

```bash
ip -br link                      # link state of each interface
ip -br addr                      # addresses
ip route                         # default gateway
ping -c 2 192.168.10.1           # reach the gateway
ping -c 2 app01                  # name, then reachability
```

- Keep notes as you go, for example:

```text
14:02 ping app01 works (so name and routing are fine)
14:04 nc -vz app01 8080 refused (a host answers but nothing listens)
```

### Common mistakes
- Jumping to the application or the firewall before checking the basics.
- Treating a failed `ping` as proof the host is down: many hosts block ICMP on purpose.
- Changing several settings at once, then not knowing which one fixed it.
- Not writing down what was tested, so the same checks are repeated or the cause is lost.

### Key terms
- **Layered troubleshooting**: testing from the link up to the application in order.
- **Evidence**: output from a test that proves or rules out a cause.
- **Baseline**: a known working result to compare against.

## Lesson 2: Connectivity: ping, traceroute, mtr

These tools show whether packets reach a host and where along the path they stop.

### Key ideas
- **`ping`** sends ICMP echo requests and reports replies and round-trip time. Linux `ping` runs until you stop it unless you pass `-c` with a count.
- A reply proves the path works in both directions. No reply could mean the host is down, a router or firewall drops ICMP, or the path is broken, so use other tests too.
- **`traceroute`** shows each router on the path by sending packets with increasing time-to-live (TTL) values. A row of `* * *` means no answer from that hop, not always a failure, because routers often ignore these probes.
- **`mtr`** combines ping and traceroute and keeps running, showing **loss** and delay at every hop. In report mode it runs for a set number of cycles and prints a table.
- Loss that shows at one hop but not at later hops is usually a router limiting its own replies. Loss that starts at a hop and continues to the end is a real problem.
- Packages: `traceroute` and `mtr` are not always installed. On Debian and Ubuntu the packages are `traceroute` and `mtr-tiny`. On the Red Hat family they are `traceroute` and `mtr`.

### In practice
- Test with a count and read the summary:

```bash
ping -c 4 app01
```

- Trace the path and the same path without name lookups, which is quicker:

```bash
traceroute app01
traceroute -n 192.0.2.50
```

- A report from `mtr` after 10 cycles:

```bash
mtr -rwn -c 10 app01
```

- Find out which route and source address the system would use:

```bash
ip route get 192.0.2.50
```

### Common mistakes
- Reading `* * *` at one hop as the fault when later hops answer.
- Using `ping` without `-c` in a script, so it never ends.
- Concluding "the network is fine" from one reply when users report slow responses: look at loss and delay with `mtr`.
- Forgetting that DNS can fail even when pinging an IP address works.

### Key terms
- **ICMP**: the protocol that carries ping and many error messages.
- **TTL**: the counter that limits how many routers a packet may cross.
- **Hop**: one router on the path.
- **Packet loss**: the share of packets that never get an answer.

## Lesson 3: Ports and listeners: ss and nc

A host can be reachable and still have no service on the port you need. `ss` and `nc` show the difference.

### Key ideas
- A service **listens** on an address and a port. The address matters: `127.0.0.1:8080` accepts only local connections, while `0.0.0.0:8080` or `*:8080` accepts connections on all IPv4 addresses, and `[::]:8080` on IPv6.
- **`ss`** lists sockets. Useful flags: `-t` for TCP, `-u` for UDP, `-l` for listening, `-n` for numbers instead of names, `-p` for the owning process (this needs root to show other users' processes). `netstat` is the older tool and is not installed by default on many systems.
- **`nc`** (netcat) opens a connection to a port. With `-z` it only tests whether the port accepts a connection, and `-v` prints the result.
- Three results mean different things. **Connected** means a service answered. **Connection refused** means the host replied that nothing listens on that port. **Timeout** usually means a firewall dropped the packets, or the host or route is unreachable.
- Check the firewall on the server (`firewall-cmd --list-all`, `sudo nft list ruleset`, or `sudo ufw status`) when a service listens locally but clients time out.

### In practice
- What is listening on the server:

```bash
sudo ss -tlnp
sudo ss -tlnp | grep ':8080'
```

- Test from the client:

```bash
nc -vz app01 8080
```

- Test the same port from the server itself, to separate "service is down" from "network blocks it":

```bash
nc -vz 127.0.0.1 8080
```

- See established connections to a port:

```bash
ss -tn state established '( dport = :8080 or sport = :8080 )'
```

### Common mistakes
- Not noticing the service listens only on `127.0.0.1`.
- Reading a timeout as "refused". They point at different causes.
- Opening a firewall port for a service that is not running.
- Running `ss -p` as a normal user and concluding no process owns the port.

### Key terms
- **Listener**: a socket waiting for connections on a port.
- **`ss`**: the tool that lists sockets.
- **`nc`**: the tool that tests a connection to a port.
- **Connection refused**: the host answered that no service uses that port.

## Lesson 4: Capturing traffic with tcpdump

When the tests above do not explain the problem, look at the packets themselves.

### Key ideas
- **`tcpdump`** prints packets that cross an interface. It needs root, and on a busy server you must **filter** so the output stays readable.
- Basic flags: `-i` picks the interface (`-i any` captures on all), `-n` skips name lookups, `-c` stops after a count, `-w file.pcap` saves to a file you can open later in Wireshark.
- Filters use a simple language: `host 192.0.2.50`, `port 8080`, `tcp`, `src` and `dst`, combined with `and` and `or`.
- In TCP, the first packet of a connection is a **SYN**, shown in tcpdump with flag `[S]`. A healthy handshake is `[S]`, then `[S.]` (SYN-ACK), then `[.]` (ACK).
- What you see tells you where to look. SYNs arriving and no reply: the service is down or a firewall on the server drops them. SYNs arriving and a reset (`[R.]`): nothing listens. No SYNs arriving at all: the problem is before the server, such as routing or a firewall elsewhere.
- Captures can contain passwords and personal data. Capture only what you need, store the file securely, and delete it afterwards.

### In practice
- Watch one port from one client, without name lookups:

```bash
sudo tcpdump -i any -n host 192.0.2.50 and port 8080
```

- Capture 100 packets to a file for later:

```bash
sudo tcpdump -i eth0 -n -c 100 -w /tmp/app.pcap port 8080
```

- Read a saved file:

```bash
tcpdump -n -r /tmp/app.pcap
```

- A reset in the output looks like this:

```text
IP 192.0.2.50.51234 > 192.0.2.10.8080: Flags [S], seq 1001, length 0
IP 192.0.2.10.8080 > 192.0.2.50.51234: Flags [R.], seq 0, ack 1002, length 0
```

### Common mistakes
- Capturing everything on a busy interface and drowning in output.
- Forgetting `-n`, so slow DNS lookups delay the display.
- Capturing on the wrong interface, then seeing no traffic.
- Leaving capture files with sensitive data on the server.

### Key terms
- **Packet capture**: a recording of packets on an interface.
- **SYN**: the TCP packet that starts a connection.
- **RST**: the TCP packet that refuses or ends a connection.
- **Capture filter**: an expression that limits which packets are shown.

## Lesson 5: Web and DNS tests with curl and dig

The last layers are names and the application itself. `dig` tests DNS and `curl` tests the service.

### Key ideas
- **`dig`** asks a DNS server a question and shows the full answer. `dig +short app01.example.com` prints only the answer. `dig @192.0.2.53 name` asks a specific server, which helps separate a client problem from a DNS server problem. `dig` is in the `dnsutils` package on Debian and Ubuntu and `bind-utils` on the Red Hat family.
- `getent hosts name` shows how the system resolves a name using its real resolution order (files, then DNS), which can differ from what `dig` shows.
- **`curl`** makes a request and prints the response. `-I` shows only headers, `-v` shows the connection and headers in detail, `-o /dev/null -w '%{http_code}\n'` prints only the status code, and `--connect-timeout` stops it waiting forever.
- `curl --resolve app01.example.com:8080:192.0.2.10 http://app01.example.com:8080/` tests a name against a chosen address without changing DNS.
- Read the status code. `200` is success. `403` is forbidden, `404` is not found, `502` and `504` usually mean a reverse proxy cannot get a good answer from the application behind it. `curl: (7) Failed to connect` is a port-level failure, and `(6) Could not resolve host` is a DNS failure.

### In practice
- Check the name, then the service:

```bash
dig +short app01.example.com
curl -I http://app01.example.com:8080/
```

- Print only the status code and the time taken:

```bash
curl -s -o /dev/null -w '%{http_code} %{time_total}s\n' --connect-timeout 5 http://app01:8080/
```

- See the detail of a failing request:

```bash
curl -v http://app01:8080/health
```

### Common mistakes
- Testing with an IP address and concluding DNS is fine, or testing with a name and concluding the service is fine, when each tests only one layer.
- Trusting a cached or stale DNS answer: check the TTL in the `dig` output.
- Ignoring the `Host` header when several sites share a server.
- Reading a `curl` success from the server itself as proof that clients can connect.

### Key terms
- **`dig`**: the tool that queries DNS servers.
- **`getent hosts`**: the command that shows how the system resolves a name.
- **HTTP status code**: the number that says whether a request succeeded.
- **Reverse proxy error**: a `502` or `504` from a proxy that cannot reach the application.

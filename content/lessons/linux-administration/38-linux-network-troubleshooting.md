# Module 38: Network Troubleshooting

"The app is down" is one of the most common tickets an administrator receives, and guessing wastes time. This module gives you a method that moves layer by layer, and the Linux tools for each step: `ping`, `traceroute` and `mtr` for reachability, `ss` and `nc` for ports and listeners, `tcpdump` for packets, and `curl` and `dig` for web and DNS tests. A single example runs through it: users cannot open an internal application called `app01` on port 8080.

## Lesson 1: A method: layer by layer

A support lead tells you that nobody can open the application at `http://app01:8080`. You could restart the service, reboot the server or change a firewall rule, and one of those might even work. But if it does, you will not know why, and you may have changed three things that were fine. Network troubleshooting is the habit of testing in a fixed order so that each result removes a whole group of possible causes. By the end of this lesson you should be able to name the order, say what each test proves, and keep notes that turn a vague complaint into a cause you can state in a ticket.

### Why a request passes through layers

When a user opens the application, many separate things must all work, one after the other. The network card has to be connected. The computer has to have an IP address and know which router to send traffic to. Packets have to cross the network to the server. The name `app01` has to turn into an address. The server has to have a program listening on port 8080, and nothing in between may block that port. Finally the program itself has to give a correct answer.

Each of these depends on the ones before it. A program cannot answer if packets never reach the server, and packets cannot reach it if the client has no address. This is why troubleshooting from the bottom up works: a failure low down makes everything above it fail too, so the lowest failing step is the one to fix. If you start at the top and find that the application page does not load, you learn almost nothing, because a dozen different problems all look like that.

### The order to test in

The order used throughout this module has six steps. First, the **link**: is the network interface up and connected? Second, the **address**: does the machine have an IP address and a default gateway, the router it uses to leave its own network? Third, **reachability**: can it exchange packets with the other host? Fourth, the **name**: does DNS, the system that turns names into addresses, return the right address? Fifth, the **port**: is something listening on the port, and is a firewall letting traffic through? Sixth, the **application**: does the service answer correctly once you can connect?

Each test gives you one of two answers. Either it passes, which proves that layer works and lets you move up, or it fails, which tells you where to look. When a test fails, stop and fix that layer before testing higher ones. A test above a broken layer cannot be trusted, because its failure may only be a side effect.

### Test from both ends

You often have access to both the client and the server, and using both is very powerful. Suppose a request for `app01:8080` works when you run it on `app01` itself but fails from a user's PC. Then the program is running and answering, so the fault is somewhere between the two machines: the network, a firewall or the address the program listens on. If it also fails on the server itself, the network is cleared of blame and the program is the place to look. One extra test, run from the right place, cut the problem in half.

Comparison works the same way. If one user cannot connect and another can, find what differs: the subnet, the DNS server, the browser. If port 8080 fails but port 22 works to the same server, the host and path are fine and the problem belongs to that one port. A known working case is called a **baseline**, and it saves a lot of reasoning.

### Change one thing and write it down

Two habits separate careful work from luck. The first is to change only one thing at a time. If you edit a firewall rule, restart the service and clear a DNS cache all at once and the problem goes away, you have no idea which step fixed it, and you cannot tell the user how to avoid it next time. The second is to keep short notes with the time, the command and what it showed. Notes stop you repeating a test, let a colleague pick up where you left off, and give you the evidence for the cause and fix that the ticket asks for.

Evidence matters in another way too: it stops you blaming the wrong team. "The network is down" is a belief. "A connection to app01 port 8080 times out from the client, and the same test on the server succeeds, and the server's firewall has no rule for 8080" is a finding that someone can act on.

### Working through the example

Begin on the client. Check that the interface is up and has an address, and that a default route exists. Then reach the gateway, then the server by address, then by name. Suppose all of that passes. You have just proved the link, address, routing and name layers, without touching the application. The next lessons show how to test the port, capture packets if needed and check the application, using the same discipline: one test, one conclusion, one note. When you write the ticket at the end, those notes become the report: which layers you proved, which one failed, what you changed and how you confirmed the fix.

### In practice

- A first pass on the client, in layer order:

```bash
ip -br link                      # is each interface UP?
ip -br addr                      # does it have an address?
ip route                         # is there a default route?
ping -c 2 192.168.10.1           # reach the gateway
ping -c 2 app01                  # resolve the name, then reach the server
```

`ip -br` prints one short line per interface. The line starting `default via` in `ip route` shows the gateway. If `ping 192.168.10.1` works but `ping app01` fails with "Name or service not known", the problem is in the name layer, not the network.

- Keep notes as you go, for example:

```text
14:02 ping app01 works (name and routing are fine)
14:04 nc -vz app01 8080 refused (a host answers but nothing listens)
14:06 ss -tlnp on app01: nothing on 8080 (service is not running)
```

### Common mistakes

- Jumping to the application or the firewall before checking the basics.
- Treating a failed `ping` as proof the host is down: many hosts block ICMP on purpose.
- Changing several settings at once, then not knowing which one fixed it.
- Not writing down what was tested, so the same checks are repeated or the cause is lost.

### Key ideas

- A request depends on many layers in sequence, so the lowest failing layer is the one to fix.
- Test in order: link, address, reachability, name, port, application.
- Each test proves a layer works or shows where it fails; stop at the first failure.
- Test from both client and server to split the problem in half.
- Compare with a baseline, change one thing at a time and keep notes.

### Key terms

- **Layered troubleshooting**: testing from the link up to the application in order.
- **Default gateway**: the router a machine sends traffic to when the destination is outside its own network.
- **Evidence**: output from a test that proves or rules out a cause.
- **Baseline**: a known working result to compare against.

## Lesson 2: Connectivity: ping, traceroute, mtr

Once the client has an address and a gateway, the next question is whether packets actually get to the server and back. Three tools answer it, each in a different way. `ping` tells you whether a host answers. `traceroute` shows the routers on the way. `mtr` watches the whole path over time and shows where packets go missing. You will use all three on the missing application server, `app01`, at `192.0.2.50`.

### How ping works

`ping` sends a small message called an **ICMP echo request** to a host and waits for an **echo reply**. ICMP (Internet Control Message Protocol) is the protocol networks use for control messages and diagnostics, separate from the TCP and UDP traffic that carries applications. For each reply, ping prints the time the round trip took in milliseconds.

```bash
ping -c 4 app01
```

On Linux, `ping` keeps going until you press Ctrl+C. The option `-c 4` sends four requests and stops, which matters in scripts where an endless ping would hang the job. The summary at the end gives the number sent and received and the percentage lost. Four of four with times of a few milliseconds is healthy. Zero replies is the interesting case.

A reply proves that packets travelled to the host and back, so routing works in both directions. But silence proves much less than people think. The host may be off, but a firewall on it or on the path may also simply drop ICMP, which many organisations do on purpose. So a failed ping means "investigate", not "the server is down". Check with a test that does not rely on ICMP, such as connecting to a TCP port, which the next lesson covers.

### How traceroute finds the path

If ping fails or is slow, you want to know where. Every IP packet carries a counter called **time to live** (TTL). Each router that forwards the packet subtracts one, and a router that makes it zero throws the packet away and sends a "time exceeded" message back to the sender. This stops packets looping forever, but it also gives `traceroute` a trick. It sends a packet with TTL 1, so the first router replies and reveals itself. Then it sends TTL 2, so the second router replies, and so on until the destination is reached.

```bash
traceroute -n 192.0.2.50
```

The `-n` option prints addresses without looking up names, which is faster and avoids confusion when DNS is part of the problem. Each line is one hop, with three round-trip times. A line of `* * *` means no reply came from that hop. That is not always a fault: routers and firewalls often ignore these probes while still forwarding your traffic. Look at what happens after it. If later hops answer, the star line is harmless. If every line from some hop onwards is stars, the path really does stop near there, and that router or the link after it is the place to look.

### Seeing loss and delay with mtr

A single ping or trace is a snapshot, and networks fluctuate. `mtr` combines both ideas: it traces the path and then keeps sending probes to every hop, showing the percentage of **packet loss** and the delay at each one. In report mode it runs a fixed number of cycles and prints a table you can paste into a ticket.

```bash
mtr -rwn -c 10 app01
```

The options mean: `-r` report mode, `-w` wide output so hostnames are not cut off, `-n` no name lookups and `-c 10` ten cycles. The `Loss%` column is the part to read, and it needs care. Loss that appears at one hop but is gone at the hops after it is usually a router that limits how fast it answers probes aimed at itself, while still forwarding real traffic. That is harmless. Loss that starts at a hop and continues all the way to the last line is real, because packets that passed through the lossy hop are not all getting to the end.

### Which route will be used

One more command helps before you suspect the network: ask the kernel what it would do.

```bash
ip route get 192.0.2.50
```

The answer shows which interface, gateway and source address the machine would use for that destination. If you expected the traffic to leave through one network card and the output names another, you have found a routing problem without sending a single packet. A typical answer looks like `192.0.2.50 via 192.168.10.1 dev eth0 src 192.168.10.25`: the gateway to use, the interface and the source address the packets will carry. This matters on servers with several network cards, where traffic can leave by an unexpected one.

### Putting it together

Back to the missing application. From a client, `ping -c 4 app01` gets replies in 2 ms. That proves the path in both directions and that the name resolves, so the link, address, name and reachability layers are proven. You do not need `traceroute` here, and the problem is higher up. Had ping failed, you would have run `traceroute -n 192.0.2.50` to see where it stops, then `mtr` if users described slowness rather than total failure. Choose the tool by the question: does it answer, where does it stop, or where does it lose packets.

On a minimal installation `traceroute` and `mtr` may be missing. The Debian and Ubuntu packages are `traceroute` and `mtr-tiny`, and on the Red Hat family they are `traceroute` and `mtr`.

### In practice

- Test with a count and read the summary:

```bash
ping -c 4 app01
```

Look for `0% packet loss` and the `rtt min/avg/max` line. An average of 2 ms on a LAN is normal; 300 ms or large swings suggest congestion.

- Trace the path without name lookups, which is quicker:

```bash
traceroute -n 192.0.2.50
```

- A report from `mtr` after 10 cycles, to attach to a ticket:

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

### Key ideas

- `ping` sends ICMP echo requests; a reply proves the path works both ways, silence only means "investigate".
- `traceroute` raises the TTL one step at a time so each router reveals itself.
- `* * *` at one hop is not a fault if later hops answer.
- `mtr` repeats the trace and shows loss and delay per hop; loss that continues to the end is real.
- `ip route get` shows the route the kernel would use, with no traffic sent.

### Key terms

- **ICMP**: the protocol that carries ping and many error messages.
- **TTL**: the counter that limits how many routers a packet may cross.
- **Hop**: one router on the path.
- **Packet loss**: the share of packets that never get an answer.

## Lesson 3: Ports and listeners: ss and nc

`app01` answers ping, so the host is reachable. That still does not mean the application is. A host can run dozens of services, and each one waits on its own **port**, a number from 1 to 65535 that tells the computer which program a connection is for. The web application uses port 8080. This lesson shows how to see which ports a server is listening on, how to test one from a client, and how to tell apart the three different ways a connection can fail.

### What a listener is

A program that wants to accept connections tells the operating system to **listen** on an address and a port. The address part matters more than beginners expect. A service listening on `127.0.0.1:8080` accepts only connections from the same machine, because `127.0.0.1` is the loopback address that never leaves the computer. A service listening on `0.0.0.0:8080` (written `*:8080` by some tools) accepts connections on every IPv4 address the server has, and `[::]:8080` does the same for IPv6. A common cause of "works on the server, fails from everywhere else" is an application configured to listen only on loopback.

### Looking at listeners with ss

`ss` (socket statistics) lists the sockets on a machine. It shows information similar to the older `netstat`, which is not installed by default on many current systems, and it is the tool to use today. On `app01`, run:

```bash
sudo ss -tlnp
```

Each letter is an option: `-t` shows TCP, `-l` shows only listening sockets, `-n` prints port numbers instead of service names, and `-p` shows which process owns each socket. Without `sudo`, `-p` cannot show processes that belong to other users, so a column may be empty even though a program is listening. A typical line reads `LISTEN 0 4096 0.0.0.0:8080 0.0.0.0:* users:(("appd",pid=2318,fd=7))`. It tells you the state, the local address and port, and the program. To check one port, add `| grep ':8080'`. If nothing comes back, no program is listening, and the application is not running or is configured on another port. Use `-u` instead of `-t` for UDP, which matters for services such as DNS and time.

### Testing a port from the client with nc

`ss` tells you what the server believes. To prove that a client can actually connect, test from the client with `nc` (netcat), a tool that opens a network connection.

```bash
nc -vz app01 8080
```

`-z` means "just check whether the port accepts a connection, send no data", and `-v` prints the result. The outcome falls into one of three cases, and each one points at a different cause.

**Connected** (output such as `Connection to app01 8080 port [tcp/*] succeeded!`) means a program answered. The port layer works from this client, so the problem, if there still is one, is in the application. The exact wording depends on which `nc` is installed (the OpenBSD version, common on Ubuntu, and `ncat` from the Nmap project, common on Red Hat systems, word their messages differently), so judge the result by its meaning: connected, refused or timed out.

**Connection refused** means the server received your request and replied that nothing is listening on that port. The host is up and the network path works. The service is stopped, listening on another port, or listening only on loopback.

**Timeout**, where the command waits and then gives up, means no reply of any kind came back. The usual cause is a firewall silently dropping the packets, but it can also be a wrong route or an unreachable host. This is the case where reading the difference matters most: "refused" sends you to the service, and "timeout" sends you to the firewall and the network.

### Separating the service from the network

Run the same test on the server against itself:

```bash
nc -vz 127.0.0.1 8080
```

If this succeeds while the client's test times out, the service is running and the problem sits between the two machines. If it is refused locally too, the service is down regardless of any firewall. Because the local test never crosses the network, it separates "the program" from "the path" with one command.

When the service listens correctly but clients time out, check the firewall on the server. Depending on the distribution, use `sudo firewall-cmd --list-all` (firewalld), `sudo nft list ruleset` (nftables) or `sudo ufw status` (ufw). Look for a rule that allows port 8080, or a default policy that drops everything else. Opening a port for a program that is not running fixes nothing, so confirm the listener first.

### The example result

On `app01`, `ss -tlnp` shows `127.0.0.1:8080`. From a client, `nc -vz app01 8080` is refused, but on the server `nc -vz 127.0.0.1 8080` connects. The cause is clear: the application listens on loopback only. The fix is in the application's configuration, which should bind to the server's address or `0.0.0.0`, followed by a restart and a re-test from the client. No firewall rule was needed, and you never had to guess. Notice how the three tests fit together: `ss` showed the loopback address, the local `nc` proved the service worked, and the remote `nc` proved the problem was the path to it.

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

This lists the clients currently connected, which shows whether anyone is getting through at all.

### Common mistakes

- Not noticing the service listens only on `127.0.0.1`.
- Reading a timeout as "refused". They point at different causes.
- Opening a firewall port for a service that is not running.
- Running `ss -p` as a normal user and concluding no process owns the port.

### Key ideas

- A service listens on an address and a port; loopback-only listeners accept local connections only.
- `ss -tlnp` lists TCP listeners with their processes; use `sudo` to see them all.
- `nc -vz host port` tests a connection without sending data.
- Connected means a service answered, refused means the host is up but nothing listens, timeout usually means a drop by a firewall or an unreachable path.
- Running the test on the server itself separates the service from the network.

### Key terms

- **Listener**: a socket waiting for connections on a port.
- **Port**: the number that identifies which program on a host a connection is for.
- **`ss`**: the tool that lists sockets.
- **`nc`**: the tool that tests a connection to a port.
- **Connection refused**: the host answered that no service uses that port.

## Lesson 4: Capturing traffic with tcpdump

Sometimes the earlier tests leave you with a puzzle. The port seems open, the service seems to be running, and yet connections fail or hang. When tests only tell you the result, a packet capture shows you the conversation itself. `tcpdump` records the packets that cross a network interface, and reading them tells you which side stopped talking. This lesson covers how to capture sensibly and what the first packets of a TCP connection should look like.

### What tcpdump does and why to filter

Every message between two computers is split into **packets**, and `tcpdump` prints a line for each packet that passes through an interface. It needs root privileges, because it sees traffic that normally belongs to other programs. On a busy server it would print thousands of lines a second, so the key skill is to tell it exactly what to look for with a **filter**.

Filters use a small language. `host 192.0.2.50` matches packets to or from that address, `port 8080` matches that port, `tcp` matches only TCP, and `src` or `dst` restrict a match to the sender or the receiver. Combine them with `and` and `or`.

```bash
sudo tcpdump -i any -n host 192.0.2.50 and port 8080
```

The options are: `-i` chooses the interface (`any` means all of them), `-n` stops tcpdump looking up names, which would slow the output and ask DNS questions while you are debugging; `-c 100` would stop after 100 packets, and `-w file.pcap` writes the raw packets to a file instead of printing them. A saved `.pcap` file can be read back with `tcpdump -n -r file.pcap` or opened in Wireshark, a graphical tool, later or by a colleague.

### How a TCP connection begins

To read a capture you need to know what a healthy start looks like. TCP, the protocol most applications use, opens a connection with three packets. First the client sends a **SYN** ("synchronise"), asking to start. The server replies with a **SYN-ACK**, agreeing and acknowledging the request. The client answers with an **ACK**, and the connection is open. In tcpdump's output the flags appear in square brackets: `[S]` is a SYN, `[S.]` is a SYN-ACK, where the dot stands for ACK, and `[.]` is a plain ACK.

### Reading what you see

Run the capture on the server while a client tries to connect. What arrives tells you where the problem is.

If you see `[S]` arrive and a `[S.]` go out, the server accepted the connection, so the network and listener work and the problem is higher up. If you see `[S]` arrive and an `[R.]` go back, where `R` means **RST** (reset), the server's operating system refused: nothing is listening on that port. If you see `[S]` arrive and nothing at all go back, then the server received the request but did not answer. A firewall on the server is dropping it, or the service is stuck. And if no `[S]` ever arrives while the client tries, the problem is before the server: routing, a firewall elsewhere on the path, or the client is sending to the wrong address.

That last case shows the real strength of a capture. Without it, you might spend an hour inspecting the server's configuration when the server never received the request.

### Capture on the right interface, for a short time

Pick the interface that the traffic uses. `-i any` is a safe first choice. If you name one, such as `eth0`, and the traffic arrives on another, you will see nothing and wrongly conclude the client is silent. Capture for as little time as you need: start the capture, make the client try once, and stop with Ctrl+C. For a longer observation write to a file with `-w` and a count or a time limit rather than watching the screen.

### Treat captures as sensitive

A capture can contain whatever the applications send, and that may include passwords, session tokens and personal data, particularly for traffic that is not encrypted. Capture only the host and port you need, keep the file readable only by you, share it only with people who need it, and delete it when the ticket is closed. Capturing traffic on networks you do not administer, or without permission, is not allowed. In a company, capturing is part of an administrator's job, but it is still good practice to say in the ticket what you captured, on which host and for how long.

### Following the example

For `app01`, you start `sudo tcpdump -i any -n port 8080` on the server and ask a user to refresh the page. The output shows a `[S]` from the user's address and then the server's `[R.]`. The reset confirms what the listener test suggested: the operating system is rejecting the connection because nothing listens. The next lesson reads these same packets in more detail. Had the capture shown only `[S]` lines with no replies, you would have turned to the server's firewall instead, and had it shown nothing at all, you would have asked what lies between the user and the server.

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

The first line is the client asking to connect, the second is the server refusing.

### Common mistakes

- Capturing everything on a busy interface and drowning in output.
- Forgetting `-n`, so slow DNS lookups delay the display.
- Capturing on the wrong interface, then seeing no traffic.
- Leaving capture files with sensitive data on the server.

### Key ideas

- `tcpdump` prints packets crossing an interface and needs root; always filter.
- Useful options: `-i` interface, `-n` no name lookups, `-c` count, `-w` write to a file, `-r` read a file.
- A healthy TCP start is `[S]`, `[S.]`, `[.]`.
- SYN answered by a reset means nothing listens; SYN with no answer means a drop; no SYN at all means the problem is before the server.
- Captures may hold sensitive data: keep them short, protected and deleted afterwards.

### Key terms

- **Packet capture**: a recording of packets on an interface.
- **SYN**: the TCP packet that starts a connection.
- **RST**: the TCP packet that refuses or ends a connection.
- **Capture filter**: an expression that limits which packets are shown.

## Lesson 5: Web and DNS tests with curl and dig

So far you have proved the layers up to the port. Two layers remain: the name and the application. A great many tickets live here. The name may resolve to an old address, or the application may answer with an error. `dig` tests the name, `curl` tests the application, and using both with a little care tells you which of the two is at fault.

### Testing names with dig

DNS (the Domain Name System) turns names such as `app01.example.com` into addresses. `dig` asks a DNS server a question and prints the whole answer, so you see what the server really said rather than what a program made of it.

```bash
dig app01.example.com
dig +short app01.example.com
dig @192.0.2.53 app01.example.com
```

The first prints the full response. The second prints only the answer, which is easy to read at a glance. The third, with `@`, sends the question to a specific DNS server instead of the one the machine normally uses. This is how you tell a client problem from a DNS server problem: if the machine's usual server gives a wrong address and the authoritative one gives the right one, the fault is in the first server's data. In the full output, the number beside the address is the **TTL**, the time in seconds a resolver may keep the answer. A stale answer that is still cached explains "it points at the old server for the next hour".

`dig` is installed from `dnsutils` on Debian and Ubuntu, and from `bind-utils` on the Red Hat family.

Programs do not always follow the same path as `dig`. The system resolves names in an order set in `/etc/nsswitch.conf`, usually the local `/etc/hosts` file first and then DNS. To see the answer a normal program would get, use:

```bash
getent hosts app01.example.com
```

If `dig` shows one address and `getent` shows another, a stray entry in `/etc/hosts` is overriding DNS.

### Testing the application with curl

`curl` makes an HTTP request and prints the response, so it behaves like a browser without the screen. The options you need most are small in number.

```bash
curl -I http://app01.example.com:8080/
```

`-I` asks for the headers only. The first line is the **status code**, a three-digit number saying how the request went. `200` means success. `301` and `302` redirect you elsewhere. `403` means the server understood but refuses you, `404` means the page does not exist, and `500` means the application itself failed. `502` (bad gateway) and `504` (gateway timeout) usually come from a **reverse proxy**, a server placed in front of the application, which means the proxy is running but could not get a good answer from the application behind it. That points you to the application, not the network.

`curl -v` prints the whole exchange, including the connection attempt and both sets of headers, and is the first thing to try when a request fails for unclear reasons. To get a quick result for a script or a note, print only the code and the time taken:

```bash
curl -s -o /dev/null -w '%{http_code} %{time_total}s\n' --connect-timeout 5 http://app01:8080/
```

Here `-s` hides the progress bar, `-o /dev/null` throws away the page, `-w` prints the chosen values, and `--connect-timeout 5` gives up after five seconds, so the test cannot hang.

### Reading curl's own errors

When curl cannot get an HTTP response at all, it reports its own error, and the number tells you the layer. `curl: (6) Could not resolve host` is a name failure, so go back to `dig`. `curl: (7) Failed to connect` is a port-level failure, so use `ss` and `nc`. `curl: (28)` is a timeout. Because the errors map so neatly to the layers from lesson 1, curl often tells you where to look before you have run anything else.

### Testing a name without changing DNS

Sometimes you want to know whether a server works under a name that DNS does not yet point at it, for example before a migration. The `--resolve` option makes curl use an address you choose for a name:

```bash
curl --resolve app01.example.com:8080:192.0.2.10 http://app01.example.com:8080/
```

This keeps the correct `Host` header, which matters when several websites share one server and the server chooses which to show by that header. Testing with a bare IP address would reach a different site, or none. The same idea is used with `-H 'Host: app01.example.com'`, which sends the header without changing the address you connect to.

### The example result

For `app01`, `dig +short app01.example.com` returns `192.0.2.10`, which is the right address. `curl -I http://app01.example.com:8080/` returns `HTTP/1.1 502 Bad Gateway`. The name layer is fine, the port is open, and a proxy is answering. So the application behind the proxy is the problem, and the next place to look is that application's logs, for example with `journalctl -u` for its service. This is where the layered method pays off: you can tell the application owner exactly what you proved. The name is right, the network and port work, the proxy answers, and the application behind it returns an error. Without those tests the report would only say that the page does not load.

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

### Key ideas

- `dig` shows what a DNS server answers; `@server` asks a specific one; `+short` trims the output.
- `getent hosts` shows what normal programs get, including `/etc/hosts`, which `dig` ignores.
- `curl -I` and `-v` show the status code and the detail of an HTTP exchange.
- A `502` or `504` means a proxy could not get a good answer from the application behind it.
- curl errors map to layers: `(6)` is a name failure, `(7)` is a connection failure, `(28)` is a timeout.

### Key terms

- **`dig`**: the tool that queries DNS servers.
- **`getent hosts`**: the command that shows how the system resolves a name.
- **HTTP status code**: the number that says whether a request succeeded.
- **Reverse proxy error**: a `502` or `504` from a proxy that cannot reach the application.

## Lesson 6: Reading a TCP handshake, retransmits and resets in tcpdump

You can capture packets. This lesson is about reading them with confidence. Nearly every "service unreachable" ticket comes down to what happens in the first few packets of a TCP connection, and `tcpdump` shows you which of three stories you are in: it worked, nobody answered, or somebody said no.

### The flags in the output

When tcpdump prints a TCP packet, the flags appear in square brackets. `[S]` is a SYN, a request to open a connection. `[S.]` is a SYN-ACK, where the dot means the ACK flag is also set. `[.]` is a plain ACK. `[P.]` is data pushed with an ACK. `[F.]` is a FIN, a polite request to close. `[R]` or `[R.]` is a RST, an abrupt reset. By default tcpdump shows sequence numbers relative to the start of the connection, so they begin near 0 or 1, not at the huge real values. Add `-S` to print the absolute numbers.

### Story one: the handshake works

A healthy connection to `app01` looks like this on the server:

```text
IP 192.0.2.50.51514 > 192.0.2.10.8080: Flags [S], seq 1000, win 64240, length 0
IP 192.0.2.10.8080 > 192.0.2.50.51514: Flags [S.], seq 2000, ack 1001, win 65160, length 0
IP 192.0.2.50.51514 > 192.0.2.10.8080: Flags [.], ack 1, win 502, length 0
```

The client at `192.0.2.50` picks a source port, 51514, and sends a SYN to port 8080. The server replies with a SYN-ACK, whose `ack 1001` acknowledges the client's SYN. The client sends the final ACK. The `win` values are the amount of data each side is ready to receive, and `length 0` shows these packets carry no application data yet. Three packets and the connection is open. If you see this, the network, the firewall and the listener all work, and any remaining problem is in what the application does next.

### Story two: nobody answers

Now the capture shows the same `[S]` again and again, with a growing gap: about one second, then two, four, eight. The server never replies. This is TCP's retry behaviour. When a SYN gets no answer, the client sends it again after a delay that doubles each time, and gives up after several tries. On Linux the number of retries is the setting `net.ipv4.tcp_syn_retries`, which is 6 by default. The kernel documentation puts the final timeout of a connection attempt at about 131 seconds with that default, which is why a blocked connection hangs for a long time before an error appears.

Silence means a packet was dropped or never reached its target. Possible causes are a firewall that drops traffic instead of rejecting it, a wrong route, or a host that is down. If the SYNs arrive at the server and nothing goes back, look at the server's firewall with `sudo nft list ruleset` or `sudo iptables -S`. If the capture on the server shows no SYN at all, the packets are being lost earlier, and you need to capture further along the path.

### Story three: somebody says no

In the third story, the reply to `[S]` is `[R.]`:

```text
IP 192.0.2.50.51516 > 192.0.2.10.8080: Flags [S], seq 3000, win 64240, length 0
IP 192.0.2.10.8080 > 192.0.2.50.51516: Flags [R.], seq 0, ack 3001, win 0, length 0
```

The server is alive and the packet arrived, but the operating system found no listener on port 8080 and sent a reset, or a firewall rule was set to reject with a reset. The client reports "Connection refused" immediately, with no delay. Confirm on the server with `ss -tln 'sport = :8080'`: no output means no listener.

A firewall can also reject with an ICMP message, such as `host unreachable` or `admin prohibited`. In tcpdump this appears as an `ICMP` line. The client then reports "No route to host" or a refusal, depending on the type. The point is the same: something replied, so the path to that device works, and the choice is deliberate rejection rather than silence.

### Problems after the connection opens

Once a connection is running, other things can go wrong. If data is sent but never acknowledged, the sender transmits the same bytes again after a delay. This is a **retransmission**, and you recognise it in a capture as the same sequence numbers appearing twice. A few are normal on a busy network. Many mean packet loss, a congested link, or a path that drops large packets, which is an MTU problem (MTU, the maximum packet size, was covered in the networking module).

A reset in the middle of a connection also happens, and it comes from the other end or from something in between. Firewalls, load balancers and proxies often close sessions that stay idle for too long and send a reset when the next data arrives, so a long-running job that fails after exactly the same pause each time suggests an idle timeout.

### Capturing for later

Capture to a file, then read it back as many times as you like with filters:

```bash
sudo tcpdump -ni any -nn -w /tmp/app01.pcap 'tcp port 8080'
tcpdump -nn -r /tmp/app01.pcap 'tcp[tcpflags] & (tcp-rst) != 0'
```

The second command shows only packets with the RST flag set, so a long capture shrinks to the lines that matter. Filtering a saved file is better than filtering while you capture, because you can look again with a different filter if the first one hides something. The capture filter used while recording (`tcp port 8080`) should stay broad enough to keep both directions of the conversation, since the replies are half the evidence. Remember that a capture file holds every byte of unencrypted traffic you recorded, so delete it as soon as the ticket is closed.

### In practice

- Capture one conversation, with numbers and no name lookups, on the server side:

```bash
sudo tcpdump -ni any -nn 'tcp port 8080 and host 192.0.2.50'
```

- Compare what you see with the three stories above: `[S]` then `[S.]` then `[.]` is a working connection, repeating `[S]` is silence, `[S]` then `[R.]` is a refusal.
- Count retransmissions on the host without a capture:

```bash
ss -ti dst 192.0.2.50      # look for retrans:0/3 in each connection
nstat -az TcpRetransSegs
```

`ss -ti` prints TCP details for each connection, and `TcpRetransSegs` is the host's running total of retransmitted segments.

- Stop captures with Ctrl+C, and delete capture files when you are done: they can contain passwords and personal data.

### Common mistakes

- Capturing on the wrong interface, or with a filter so tight that the reply packets are missed.
- Treating "no reply" and "reset" as the same fault. A reset means a host answered; silence means a drop or a dead path.
- Forgetting that a capture on the server only proves what arrived at the server. If no `[S]` arrives, the problem is before the server.
- Reading `seq` and `ack` as absolute numbers when tcpdump shows relative ones by default.
- Leaving a capture running or leaving `.pcap` files behind.

### Key ideas

- The three-way handshake is SYN, SYN-ACK, ACK, shown as `[S]`, `[S.]`, `[.]`.
- A SYN that repeats with doubling gaps and no reply means a drop, a bad route or a dead host.
- A SYN answered by `[R.]` means the host is up but nothing listens, or a firewall rejected with a reset.
- Repeated data segments are retransmissions and point to loss, congestion or an MTU problem.
- A reset mid-connection comes from the far end or a device between, often an idle timeout.

### Key terms

- **Three-way handshake**: the SYN, SYN-ACK, ACK exchange that opens a TCP connection.
- **RST**: the flag that tears a connection down immediately.
- **Retransmission**: sending the same data again because no acknowledgement arrived.
- **Sequence number**: the counter that orders the bytes in a TCP stream.
- **pcap**: the file format for saved packet captures.

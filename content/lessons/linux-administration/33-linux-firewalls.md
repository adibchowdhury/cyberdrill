# Module 33: Firewalls

A firewall decides which network traffic is allowed to reach a server. This module follows one machine, web01, a web server at 192.168.10.20 that sits on an office network. The ticket for it is short: web traffic open to everyone, SSH open only to the admin network 192.168.10.0/24, and everything else closed. You learn the ideas behind packet filtering, then the three tools you will meet: `ufw` on Ubuntu, `firewalld` on Red Hat family systems and `nftables`, the framework underneath both. The module ends with how to test a change without locking yourself out.

## Lesson 1: Packet filtering concepts

web01 has just been installed. It runs a web server, an SSH server and, because a previous administrator tested something, a database listening on port 3306 that nobody outside the machine should ever reach. Every extra open port is another program an attacker can probe, so the first job is to control which connections are allowed in. This lesson teaches how a packet filter makes that decision, so that the commands in the next lessons make sense. By the end you will be able to explain what a rule, a default policy and a stateful firewall are, and tell the difference between a closed port and a blocked one.

### What a packet filter looks at

Data on a network travels in **packets**. Each packet carries a header with the information needed to deliver it: the source address, the destination address, the protocol (usually TCP, UDP or ICMP) and, for TCP and UDP, the source and destination **port**. A port is a number that identifies which program on a machine should receive the data. Web servers listen on port 80 (HTTP) and 443 (HTTPS), and SSH uses port 22.

A **packet filter** is a firewall that reads these headers and applies **rules** to decide what happens to each packet. A rule says, in effect, "if the packet matches this description, do that". The "that" is called the **verdict**, and there are three common ones. **Accept** lets the packet through. **Drop** throws it away silently, so the sender hears nothing. **Reject** throws it away and sends the sender an error message. Drop makes a port scan slow, because the scanner must wait for a timeout on every port. Reject is kinder to a legitimate user who mistyped a port, because the failure is immediate. Most servers use drop for traffic from outside and reject only where a quick answer helps.

### Rules are read in order

A rule set is a list, and the firewall reads it from the top. For each packet it tests the rules one by one, and the first rule that matches usually decides the packet's fate. Order therefore matters. If the first rule says "drop everything from 192.168.10.0/24" and a later rule says "allow SSH from 192.168.10.0/24", the allow rule is never reached, and the admins are locked out. A broad rule placed too early hides every specific rule after it. When a firewall behaves in a way you did not expect, check the order first.

### The default policy

Every rule set must say what happens to a packet that matches no rule. This is the **default policy**, and it is the most important setting you make. A policy of **allow** means that anything you forgot to block is open, so you have to list every dangerous port and will always miss one. A policy of **deny** means that anything you forgot to open is closed, so the worst mistake is that a service does not work yet, which you notice and fix. For incoming traffic on a server, the safe choice is **default deny**: block everything, then allow only what the ticket requires. Outgoing traffic is usually left open, because a server needs to reach update repositories and DNS.

### Remembering connections

Think about what a web page request involves. A client sends a packet to port 443 on web01, and web01 sends many packets back. Those replies travel from port 443 to a high-numbered port on the client, and they are incoming traffic from the client's point of view. If the firewall had to be told about every reply, the rules would be impossible to write. A **stateful** firewall solves this by keeping a table of connections. It sees the first packet of a connection, checks the rules once, and then recognises every later packet of that connection as belonging to it. Packets of an accepted connection are marked **established**, and packets that open a related connection, such as a data channel an FTP session negotiates, are marked **related**. A single rule accepting `established,related` traffic is the foundation of nearly every host firewall.

### Directions: incoming, outgoing and forwarded

Rules are applied to traffic in a direction. **Incoming** traffic is addressed to this machine, **outgoing** traffic is created by this machine, and **forwarded** traffic is merely passing through, which only happens when the machine acts as a router. For web01 the rules that matter are for incoming traffic, and forwarded traffic should stay off. If you do turn a Linux machine into a router later, the forward direction gets its own rules and its own policy, separate from the ones that protect the machine itself.

### Open ports and what a firewall does not do

A port is reachable from the network only when two things are true: a program is listening on it, and the firewall allows the traffic. The two are independent. Blocking port 3306 in the firewall does not stop the database from running, and stopping the database does not change the firewall. You can see the first half with `ss -tlnp`. A service bound to `127.0.0.1` accepts only connections from the machine itself, while one bound to `0.0.0.0` or `[::]` accepts them from any network the machine is on. For web01 the most valuable fix for the stray database may be to make it listen on `127.0.0.1` only, with the firewall as a second layer.

On Linux, packet filtering is done by the kernel's **netfilter** framework. You do not talk to netfilter directly in daily work. Tools configure it for you: `nftables` is the current one, `iptables` the older one, and `ufw` and `firewalld` are friendlier front ends over them. A firewall on the host is also only one layer. Network firewalls and cloud security groups filter traffic before it reaches the server and do not replace it, and no firewall replaces patching and strong authentication, because a firewall cannot tell whether an allowed connection to port 443 is a customer or an attack.

### In practice

- Before deciding what to allow, web01's administrator lists what is listening and on which addresses:

```bash
ss -tlnp
```

`-t` selects TCP, `-l` listening sockets, `-n` prints port numbers instead of names, and `-p` shows the program that owns each socket. A line showing `0.0.0.0:3306` next to `mysqld` is the stray database, open to the network.

- She checks which firewall tool is in charge. Only one should manage the rules:

```bash
sudo ufw status
sudo firewall-cmd --state
sudo nft list ruleset
```

On Ubuntu the first command reports `Status: inactive` until `ufw` is enabled. On a Red Hat system the second prints `running` or `not running`.

### Common mistakes

- Running two firewall managers at once, such as `ufw` and `firewalld`, so their rules conflict.
- Using a default allow policy and trying to block each bad port one by one.
- Forgetting the rule for SSH before turning the firewall on, and cutting off your own session.
- Thinking the firewall replaces patching and strong authentication. It only limits exposure.
- Putting a broad rule above a specific one so that the specific rule never matches.

### Key ideas

- A packet filter decides from headers: addresses, protocol and port. The verdicts are accept, drop and reject.
- Rules are read in order and the first match wins.
- The default policy covers everything no rule matches, and on a server it should be deny for incoming traffic.
- A stateful firewall tracks connections, so one rule for established and related traffic covers all replies.
- A port is reachable only when a program listens and the firewall allows it. Check with `ss -tlnp`.

### Key terms

- **Packet filter**: a firewall that allows or blocks traffic by packet headers.
- **Default policy**: what happens to traffic that matches no rule.
- **Stateful**: tracking connections so replies are allowed automatically.
- **Drop / Reject**: discarding a packet silently, or discarding it and sending an error.
- **netfilter**: the packet filtering framework inside the Linux kernel.

## Lesson 2: ufw on Ubuntu

Writing netfilter rules by hand takes care, and a typing mistake on a remote server can lock you out. Ubuntu ships a tool built to make the common jobs short and hard to get wrong: `ufw`, the Uncomplicated Firewall. It turns one-line commands into netfilter rules. This lesson teaches how to set the policy, add and remove rules for web01 and enable the firewall in the right order.

### What ufw is and its starting state

`ufw` is installed on Ubuntu but **inactive** by default. Nothing is filtered until you enable it. It is also available on Debian, with `sudo apt install ufw`. It keeps its rules in `/etc/ufw/` and loads them again at every boot once enabled, so a rule you add today is still there after the next restart without any extra step. The rule files are plain text, but edit them with the `ufw` command rather than by hand, so the syntax stays valid. `ufw` is not a different firewall. It writes rules into the same kernel framework as every other tool, which is why you should not run it together with `firewalld`.

### Setting the policy

The usual starting point is the one lesson 1 recommended: deny incoming, allow outgoing. Recording the policy first means that when you enable the firewall, it is already in its safe shape.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
```

These commands only record the policy. Nothing changes until the firewall is enabled, so you can build the whole rule set first and then switch it on. `sudo ufw show added` prints the rules you have entered in command form, which is a handy way to review them before enabling anything.

### Writing rules

A rule names a port, optionally with a protocol, or a service. `ufw allow 80/tcp` opens TCP port 80. Writing `ufw allow 80` without the protocol opens both TCP and UDP, which is wider than a web server needs, so always add `/tcp` or `/udp`. A service name works too: `ufw allow ssh` looks the name up in `/etc/services` and opens port 22. Some packages register an **application profile**, a named group of ports, and `ufw app list` shows them.

To restrict a rule to certain clients, add a source. For web01, the ticket says SSH only from the admin network:

```bash
sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp
```

Read it as: allow traffic from that network, to any address on this machine, on port 22, for TCP. The `/24` means the first 24 bits of the address identify the network, so every address from 192.168.10.0 to 192.168.10.255 is included. Compare this with a plain `ufw allow ssh`, which lets the whole internet attempt to log in.

There is also a built-in brake against password guessing. `ufw limit ssh/tcp` allows SSH but denies an address that opens six or more connections within 30 seconds. It is no substitute for key-based login, but it slows down simple attacks.

### The order: allow SSH first, then enable

`sudo ufw enable` starts the firewall and makes it start at boot. If you are working over SSH, the order of your commands is critical. Enable the firewall before the SSH rule exists and, with deny incoming as the policy, your next connection attempt will be blocked. An SSH session that is already open usually keeps working, because it is an established connection and `ufw` allows established traffic, but if it drops, you cannot get back in. So the rule is: add the SSH rule, review it, and only then enable. `ufw` warns that the command "may disrupt existing ssh connections" and asks for confirmation, and you should read that warning rather than answer on reflex.

### Reviewing and deleting rules

`ufw status verbose` shows whether the firewall is active, the default policies and every rule. `ufw status numbered` adds a number in front of each rule, and `ufw delete 3` removes rule number 3. Numbers shift after every delete, because the rules below move up, so list again before each deletion. You can also delete a rule by repeating its text after the word delete, for example `ufw delete allow 80/tcp`, which does not depend on numbering. Deleting by text is the safer habit in a script, since it removes exactly the rule you meant even if someone else has added or removed rules since you last looked at the list.

### Containers can bypass it

One limitation surprises administrators. Docker adds its own rules to netfilter to publish container ports, and those rules can take effect before `ufw`'s. A container started with a published port may therefore be reachable from outside even though `ufw status` shows no rule allowing it. This is why the final step of any firewall change is a test from another machine, not just a look at the status output. Published container ports are the most common reason an administrator believes a service is closed when it is in fact open, so make the outside test a habit whenever Docker is installed on the machine.

### In practice

- web01's administrator builds the ticket's rule set in the right order:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

- She reviews the result:

```bash
sudo ufw status verbose
sudo ufw status numbered
```

The numbered list shows an IPv4 and an IPv6 line for the web ports, such as `80/tcp` and `80/tcp (v6)`, because `ufw` handles both.

- A rule opened by mistake is removed by number, after listing again:

```bash
sudo ufw delete 4
sudo ufw status numbered
```

### Common mistakes

- Enabling `ufw` before adding the SSH rule.
- Allowing a port without the protocol. `80` opens both TCP and UDP.
- Deleting rules by number without listing first, because numbers shift after each delete.
- Assuming a `ufw` rule protects a container port. Always test from another machine.
- Allowing `ssh` from everywhere when the ticket says admin network only.

### Key ideas

- `ufw` is a front end over netfilter. It is installed on Ubuntu but inactive until `ufw enable`.
- Set the policy first: `default deny incoming`, `default allow outgoing`.
- Name a port with its protocol, and limit a rule to a source with `from <network> to any port <n>`.
- Allow SSH before enabling, and review with `status verbose` or `status numbered`.
- Check from outside, because container rules can sidestep `ufw`.

### Key terms

- **ufw**: the Uncomplicated Firewall, a front end for netfilter.
- **Application profile**: a named set of ports a package registers with `ufw`.
- **ufw limit**: a rule that allows a service but rate-limits repeated connections.
- **Numbered rule**: a rule referenced by its position in `ufw status numbered`.
- **Default policy**: the action for traffic that no rule matches.

## Lesson 3: firewalld on RHEL

Red Hat Enterprise Linux, Rocky Linux, AlmaLinux and Fedora do not use `ufw`. They ship `firewalld`, which solves a different problem. Servers there often have several network interfaces, such as one facing the internet and one facing a private network, and each deserves different rules. `firewalld` answers this with zones. This lesson teaches how zones, services and the runtime and permanent configurations work, and uses them to give web01's ticket a Red Hat form.

### Zones: a trust level per network

A **zone** is a named set of rules for a level of trust. `public` is for networks you do not trust, `internal` and `home` and `work` are for networks you trust more, `dmz` is for servers exposed in a separate network segment, and `drop` discards everything. Each network interface, or each source address range, belongs to exactly one zone, and the rules of that zone apply to the traffic arriving through it. A new interface lands in the **default zone**, normally `public`. The `public` zone allows only a few incoming services, typically SSH and the DHCPv6 client (the exact list depends on the distribution), and rejects the rest.

This design lets one machine apply different rules to different networks without writing the sources into every rule. web01 could keep its interface in `public`, which exposes only web traffic, and place the admin network in `internal`, which also allows SSH.

### Services and ports

Inside a zone you open **services** or **ports**. A service is a named definition kept in an XML file, such as `http` for TCP port 80, `https` for 443 and `ssh` for 22. Using the name is better than the number: it documents the intent, and if a service needs more than one port, the definition holds them all. For something without a definition, open a port directly, with a protocol: `--add-port=8080/tcp`. `firewall-cmd --get-services` lists every service name the system knows, and `--info-service=http` shows the ports behind one name, which is the quickest way to check that a name means what you think it means.

### Runtime and permanent

The most important `firewalld` habit is understanding that it has two configurations. The **runtime** configuration is what is active now. It is lost when the firewall reloads or the machine reboots. The **permanent** configuration is saved on disk and loaded at start. A command without `--permanent` changes only runtime. A command with `--permanent` changes only the saved file and takes effect at the next reload. So the usual sequence is to add `--permanent` to each change and then run `firewall-cmd --reload` to make the saved configuration active. The alternative is to change runtime first, test it, and save it with `firewall-cmd --runtime-to-permanent` once it works. That alternative is also a built-in safety net: if a runtime change locks you out, a reload or reboot discards it.

### Tying a source to a zone

To make the admin network use the `internal` zone, you add it as a source:

```bash
sudo firewall-cmd --permanent --zone=internal --add-source=192.168.10.0/24
```

From then on, traffic from that network is handled by `internal`, and everything else is handled by the zone of the interface. Allow SSH in `internal`, remove it from `public`, and the ticket is met. Nothing happens until you reload, since every command here is permanent only. Do these in that order, and reload only once both are done, because removing SSH from `public` before the admin network is covered would cut everyone off.

### Rich rules

A service or port opens something for everyone in the zone. When you need something more specific, such as one service from one address, with logging, use a **rich rule**. It is a longer rule written in a quoted language of its own. For the SSH case, one rich rule can do the same job as the zone arrangement above, and is often the simpler choice for a single exception. Prefer zones, services and ports for ordinary work, because they are easier to read at a glance.

### Running and inspecting it

`firewalld` is a daemon. `systemctl enable --now firewalld` starts it and enables it at boot, and `firewall-cmd --state` reports whether it is running. `--get-active-zones` lists the zones in use and the interfaces or sources in each, and `--list-all` shows a zone's services, ports and rules, which is the command you will run most often. `firewall-cmd --get-default-zone` and `--set-default-zone=<zone>` read and change the zone that new interfaces fall into, which matters on a machine with several network cards. Ubuntu does not ship `firewalld` by default, though you can install it. As with `ufw`, use one manager per system.

### In practice

- web01's administrator checks the state and looks at the zone in use:

```bash
sudo firewall-cmd --state
sudo firewall-cmd --get-active-zones
sudo firewall-cmd --list-all
```

The `--list-all` output has lines such as `services: cockpit dhcpv6-client ssh` and `ports:`, so she can see what the zone already allows before adding anything.

- She opens web traffic, saves it and loads it:

```bash
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

- She restricts SSH to the admin network, then reloads once:

```bash
sudo firewall-cmd --permanent --zone=internal --add-source=192.168.10.0/24
sudo firewall-cmd --permanent --zone=internal --add-service=ssh
sudo firewall-cmd --permanent --zone=public --remove-service=ssh
sudo firewall-cmd --reload
```

- The rich rule version of one exception, which allows SSH from the admin network in the default zone:

```bash
sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.10.0/24" service name="ssh" accept'
```

### Common mistakes

- Adding a rule without `--permanent` and losing it at the next reload or reboot.
- Adding `--permanent` and forgetting `--reload`, so the rule is not active yet.
- Removing SSH from the public zone before the admin network can reach it through another zone, which locks everyone out.
- Opening a port with `--add-port` for a service that has a name, which makes later reviews harder to read.
- Assuming a change made in one zone affects an interface that belongs to another.

### Key ideas

- A zone is a trust level with its own services and ports, and an interface or source belongs to one zone.
- Open services by name and ports by number with a protocol.
- Runtime changes are lost on reload. `--permanent` changes need `--reload`, or use `--runtime-to-permanent` after testing.
- A source tied to a zone gives one network different rules from the rest.
- `--list-all` and `--get-active-zones` show what is in effect.

### Key terms

- **firewalld**: the dynamic firewall service on Red Hat family systems.
- **Zone**: a named trust level with its own allowed services and ports.
- **Runtime / permanent**: the active rules versus the rules saved to disk.
- **Service**: a named definition of one or more ports.
- **Rich rule**: a detailed rule with a source, destination, action and optional logging.

## Lesson 4: nftables overview

`ufw` and `firewalld` hide the kernel's packet filtering behind friendlier commands, but both end up loading rules into the same engine, and sooner or later you will need to read what they produced or write rules without them. That engine's current front end is `nftables`. This lesson teaches how it is organised and how a packet travels through it, using the diagram, so you can read a ruleset and understand what it does.

### Why nftables exists

For many years the tool for netfilter rules was `iptables`, together with separate programs for IPv6 (`ip6tables`), bridges (`ebtables`) and ARP (`arptables`). `nftables` replaces all four with one command, `nft`, and one rule language. On many current systems `iptables` is a compatibility command that writes `nftables` rules behind the scenes, so you may meet old commands whose results appear in `nft` output. Learning `nftables` first is the better order, because it is what the kernel's tools are converging on, and an `iptables` rule you meet in an old guide can be translated once you know the model.

### Tables, chains and rules

An `nftables` rule set has three levels. A **table** is a container that belongs to an **address family**: `ip` for IPv4, `ip6` for IPv6, and `inet` for both together. A table holds **chains**, and a chain is an ordered list of **rules**. A rule is a match followed by a verdict. For example, `tcp dport 443 accept` matches TCP packets whose destination port is 443 and accepts them. The `inet` family is the one to choose for a normal host, because a single rule then covers both IP versions, and you cannot leave IPv6 open by accident.

### Hooks: where a chain runs

A chain does nothing unless something calls it. A **base chain** is attached to a **hook**, a fixed point in the kernel's handling of packets, and the diagram shows where the main ones sit. Follow a packet in it. A packet arriving on a network card passes the prerouting point, after which the kernel decides whether the packet is addressed to this machine. If so, it goes through the **input** hook and on to a local program. If it is meant for another machine and forwarding is enabled, it goes through the **forward** hook. Packets the machine creates itself pass through the **output** hook on their way out.

{{visual:netfilter-hooks}}

For a host firewall like web01's, the input chain is where nearly all the work happens. A base chain also declares a **priority**, which orders it relative to other chains on the same hook, and a **policy**, the verdict for packets that reach the end without a match, either `accept` or `drop`. A chain with no hook, a **regular chain**, is only a place to jump to from another chain, used to organise long rule sets.

### What a rule can match

Rules test fields of the packet. Common matches include `tcp dport 443` and `udp dport 53`, `ip saddr 192.168.10.0/24` for the source address, `iif lo` for packets arriving on the loopback interface, and `ct state established,related`, which uses the connection tracking from lesson 1. Several matches in one rule must all be true. The verdict is usually `accept`, `drop` or `reject`, and `counter` and `log` are statements that count or record packets without ending the evaluation. Matches can look at more than ports: the packet's interface, the length, the TCP flags and the connection state are all available, which is why the same language can express anything from "allow web traffic" to "drop anything from this address that sends too fast".

### Rules in memory and rules on disk

This is where people get caught. Rules added with `nft` commands exist only in the running kernel. They are gone after a reboot, and nothing writes them to a file for you. To make a rule set permanent, put it in the file loaded by the `nftables` service, which is `/etc/nftables.conf` on Debian and Ubuntu and `/etc/sysconfig/nftables.conf` on Red Hat family systems, and enable the service. `nft -c -f <file>` checks a file for errors without loading it, and `nft -f <file>` loads it.

A file that begins with `flush ruleset` deletes every existing rule first, including the tables that `ufw` or `firewalld` created. That is correct on a host you manage with `nftables` alone and destructive anywhere else.

### Reading the example

The ruleset in the next section is web01's ticket in `nftables` form. Read the input chain from the top: the policy is `drop`, so anything not accepted below is discarded. The first rule accepts anything on the loopback interface, which keeps local programs talking to each other. The second accepts replies to connections the server itself opened, and packets that belong to connections already accepted. The third accepts SSH, but only when the source is the admin network. The last accepts ports 80 and 443 from anywhere. The same four-step order appears in nearly every host firewall you will read.

### In practice

- web01's administrator looks at what is loaded:

```bash
sudo nft list ruleset
```

- A small input filter that matches the ticket:

```text
#!/usr/sbin/nft -f
flush ruleset

table inet filter {
    chain input {
        type filter hook input priority 0; policy drop;
        iif lo accept
        ct state established,related accept
        ip saddr 192.168.10.0/24 tcp dport 22 accept
        tcp dport { 80, 443 } accept
    }
}
```

The braces in `{ 80, 443 }` are an anonymous set, a way of matching several values in one rule.

- She checks it, loads it, and enables it for boot:

```bash
sudo nft -c -f /etc/nftables.conf
sudo nft -f /etc/nftables.conf
sudo systemctl enable --now nftables
```

### Common mistakes

- Adding rules with `nft` commands and never saving them to the configuration file.
- Setting `policy drop` without the `ct state established,related accept` rule, which breaks replies.
- Forgetting the loopback rule, which breaks local services that talk over `127.0.0.1`.
- Loading a `flush ruleset` file while `firewalld` or `ufw` is also running.
- Dropping by default without allowing ICMPv6. IPv6 needs it for neighbour discovery, so the example above is not complete for an IPv6 network. On a network that uses IPv6, add rules for ICMP and ICMPv6 before dropping by default.

### Key ideas

- `nft` replaces `iptables`, `ip6tables`, `arptables` and `ebtables` with one tool.
- A table (with an address family) holds chains, and chains hold rules. Use `inet` for IPv4 and IPv6 together.
- A base chain attaches to a hook (`input`, `forward`, `output`) and has a priority and a policy.
- Rules combine matches with a verdict and are evaluated in order.
- Rules added with `nft` are lost at reboot. Save them in the `nftables` service's configuration file.

### Key terms

- **nftables**: the Linux kernel's current packet filtering framework.
- **nft**: the command that manages `nftables` rules.
- **Table, chain, rule**: the three levels of an `nftables` rule set.
- **Hook**: the point in packet handling where a base chain runs, such as `input`.
- **Policy**: the verdict a base chain applies when no rule matches.

## Lesson 5: Testing rules safely

On a remote server, a firewall change has one particularly nasty failure: the rule that blocks you also blocks the way back in to fix it. Testing is therefore part of the change itself, not an extra afterwards. This lesson teaches how to protect yourself while you change rules, how to test the result from the correct place, and how to read what a failed test means. web01's ticket is the running example.

### Keep a way back in

Before changing anything, make sure you have a second route into the machine. The simplest is the SSH session you are already using: do not close it until a brand-new session has connected successfully. Where it exists, also know how to reach the machine without its network at all, called **out-of-band access**. Examples are a hypervisor console, a cloud provider's serial console or a server's remote management port. That access does not pass through the firewall you are editing. If you cannot name such a route for a machine, treat every change on it as high risk and make it when someone could reach the machine in person if something went wrong.

### A rollback timer

Better still, arrange for the change to undo itself. Before applying a risky ruleset, schedule a command that restores the old state a few minutes later. If your change works, you cancel the job. If it locks you out, the job runs without you and the lockout repairs itself. On Ubuntu with `ufw`, the `at` command can run a command once at a given time, for example `echo "ufw disable" | sudo at now + 5 minutes`. `atq` lists pending jobs and `atrm 1` cancels job number 1. The danger of this method is the reverse mistake: if you succeed but forget to cancel the job, the firewall switches itself off five minutes later, so cancel it as soon as the tests pass.

`firewalld` has a built-in version of the same idea. A rule added without `--permanent` lives only in the runtime configuration and disappears on reload, and you can give it an expiry directly: `firewall-cmd --add-service=http --timeout=10m`. Both mechanisms are good reasons to change the runtime first and make the change permanent afterwards.

### Test from outside

A test run on the server itself proves little. Traffic from a machine to its own address normally travels over the loopback interface, and most rule sets accept loopback traffic before anything else, so a port can look open from the inside and be blocked from the network. Always test from a different machine, ideally one on the same kind of network as the real users, because a test from the wrong network can pass or fail for reasons that have nothing to do with your rules. With a tool on that machine, check each line of the ticket:

- `nc -zv 192.168.10.20 80` tries to open a TCP connection to port 80 and reports whether it succeeded. `-z` means test without sending data and `-v` prints the result.
- `curl -I http://192.168.10.20/` requests only the headers of a web page, which tests that the web server itself answers, not only the port.
- `nmap -Pn 192.168.10.20` lists the ports an outsider sees as open. Use it only on systems you own or have permission to scan, and expect it to run slowly when the firewall drops packets, because each filtered port costs a timeout.

### Test what should fail

Almost everyone tests what should work, and many stop there. A firewall's job is to block, so test that too. From a machine outside the admin network, SSH to web01 must fail. Port 3306 must not answer. A rule set where everything works from everywhere is not a firewall. The checks are quick to run once you have a list, so write the list from the ticket before you touch the rules, and keep it for the next time the rules change. Record each test and its expected outcome, as in the ticket: allow 80 and 443 from anywhere, allow 22 from 192.168.10.0/24 only, close everything else.

### Reading the result

How a test fails tells you why. A **timeout**, where the command waits and then gives up, usually means a packet was dropped, either by a drop rule or the default policy, or never arrived. **Connection refused** means the packet arrived and was answered with a refusal: either nothing is listening on that port, or a reject rule replied. If a test you expected to be blocked shows "refused", check whether the port is simply closed rather than filtered. If a test shows a timeout where you expected success, the firewall, or a firewall elsewhere on the path, is dropping it.

Counters and logs show what the firewall actually did. `nft list ruleset` prints a counter for any rule that has the `counter` statement, so you can see whether a rule is receiving packets. `sudo ufw logging on` makes `ufw` write blocked packets to the system log, where you can look up the source and port of what it refused.

### Persist, then prove it persists

Rules that work only until the next reboot are a trap. After the tests pass, make the configuration permanent, then verify that it comes back: reload the firewall or, if you can, reboot, and repeat the tests. Finally, write the change in the ticket: what was opened, for whom and why. The next administrator reading `ufw status` will see ports and rules but not the reasons, and a rule nobody can explain is a rule nobody dares remove, so the firewall slowly collects openings that no one needs.

### In practice

- web01's administrator sets a safety net before a `ufw` change, and cancels it after proving access from a second window:

```bash
echo "ufw disable" | sudo at now + 5 minutes
atq
sudo atrm 1
```

If the `at` command is not found, the `at` package must be installed first.

- On a Red Hat system, a temporary rule that expires on its own:

```bash
sudo firewall-cmd --add-service=http --timeout=10m
```

- From a different machine, confirm the result against the ticket. The second and third commands should fail, the first should succeed:

```bash
nc -zv 192.168.10.20 80
nc -zv -w 3 192.168.10.20 22
nc -zv -w 3 192.168.10.20 3306
```

`-w 3` waits at most three seconds, so a blocked port does not make the command hang.

- On the server, confirm that only the intended ports listen and that the rules are in place:

```bash
ss -tlnp
sudo ufw status verbose
```

### Common mistakes

- Testing only from the server itself and declaring success.
- Closing the working session before opening a new one to prove access.
- Testing only what should work and never what should be blocked.
- Saving rules and never rebooting or reloading to see whether they come back.
- Leaving the rollback timer running after the change is confirmed, so the firewall switches itself off five minutes later.

### Key ideas

- Keep a second way in: an open session, and out-of-band access where possible.
- A rollback timer, or a runtime-only change with an expiry, makes a lockout repair itself.
- Test from another machine, and test both what must work and what must fail.
- Timeout usually means dropped; refused means answered with no listener or a reject rule.
- Save the rules, check they survive a reload or reboot, and record the change.

### Key terms

- **Rollback timer**: a scheduled job that undoes a change unless it is cancelled.
- **Loopback**: the local interface (`lo`) that traffic from the host to itself uses.
- **Timeout vs refused**: no answer (likely dropped) versus an active refusal (reject or nothing listening).
- **nc**: the netcat tool, used here to test whether a TCP port is reachable.
- **Out-of-band access**: a way to reach the machine that does not depend on its network, such as a provider console.

## Lesson 6: Writing an nftables ruleset from scratch and how firewalld and ufw generate rules

You can now read a ruleset. This lesson teaches how to build one yourself, in the order that avoids lockouts, and how to see what `ufw` and `firewalld` have generated, so you can debug them when their summaries are not enough. The aim is web01's ticket expressed as a complete file you could deploy on a machine that has no front end installed.

### Building an input chain in order

A trustworthy input chain is built in a fixed sequence, and each step has a reason. Start with a base chain on the `input` hook whose policy is `drop`, so that everything you do not allow is refused. Then add, in this order:

1. Accept `ct state established,related`, so that replies and the continuation of accepted connections pass. This rule goes first because it handles most packets and keeps long-lived connections, including your own SSH session, alive.
2. Drop `ct state invalid`, packets that do not fit any known connection and are usually errors or probes.
3. Accept loopback traffic with `iif "lo"`, so local programs can talk to each other.
4. Accept ICMP and ICMPv6. IPv6 needs ICMPv6 to find neighbours and routers, so dropping it breaks IPv6 networking entirely. Ping replies and error messages for IPv4 also use ICMP.
5. Add the services the ticket allows: SSH from the admin network and ports 80 and 443 from anywhere.

Anything left falls to the policy and is dropped. The order is not arbitrary: rule 1 sits first because most packets belong to existing connections and should leave the chain as early as possible, and the service rules sit last because they match the fewest packets. Notice that `forward` gets its own chain with policy `drop`, because web01 is not a router and should not pass traffic, and `output` is left at `accept`.

### Sets: one rule for many values

Repeating one rule per address becomes unreadable. A **set** is a named collection of addresses or ports that a rule can match with `@name`. In the example below the admin network is the set `admin_net`. Adding a second admin office later means adding one element to the set rather than writing another rule, and anyone reading the file sees at a glance which networks count as administrators. Sets can also hold ports, and a set can be changed on the running system with `nft add element` without reloading the file, which is how tools that block abusive addresses work. The `flags interval` line is needed when the elements are ranges, such as `192.168.10.0/24`.

### Loading is all or nothing

`nft -f file` loads a file as a single transaction: either the whole file takes effect or none of it does, so a typing error cannot leave you with half a firewall. `nft -c -f file` only checks the syntax and loads nothing, which you should run first. Using `flush ruleset` as the first line of the file replaces everything at once in that same transaction, so there is no moment when the machine runs unprotected. This is why a file-based reload is safer than typing `nft flush ruleset` followed by separate add commands: with separate commands the gap between them leaves the machine open or closed to everything.

### How the front ends fit underneath

`ufw` and `firewalld` are the people-friendly layer, and the kernel loads whatever they generate. On Red Hat family systems from RHEL 8 on, `firewalld` uses `nftables` as its backend, so its zones appear as tables and chains in `nft list ruleset`. `ufw` has traditionally generated `iptables` rules, and on a current system those are usually passed through an `iptables`-compatible layer that translates them into `nftables` rules, so the result still shows in `nft list ruleset`. Which backend your system uses is something to look at on your own machine, not to assume.

The generated rules are plain `nftables`, so everything you learned in the last two lessons applies to them. Reading them is useful in two cases. If a service is blocked and the front end's status looks right, the real rules show whether a packet is being matched earlier than you expected. And you can learn how a zone or a `ufw` rule is implemented by making a change and listing the ruleset before and after. What you must not do is edit the front end's own tables by hand: it rewrites them on every reload and your change vanishes. The same applies to mixing all three: running `firewalld`, `ufw` and a hand-written `nftables` service at once leads to conflicting rules and results nobody can predict. Pick one manager per host, and write down which one it is in the ticket or the server's notes, so the next administrator does not add a second.

### Logging a drop temporarily

When a client says that port 8080 does not work, you can insert a logging rule above the rest and look at the log. `nft -a list chain inet filter input` shows every rule with its **handle**, a number that identifies it. A rule is inserted with `nft insert rule`, and deleted again with `nft delete rule ... handle N`. A temporary logging rule is a diagnostic tool and should be removed after use, since a busy server can fill its log in minutes.

### In practice

- web01's administrator writes the ticket as a complete file. The address `192.0.2.0/24` is reserved for documentation, so replace it with the real admin network:

```text
#!/usr/sbin/nft -f
flush ruleset

table inet filter {
  set admin_net {
    type ipv4_addr
    flags interval
    elements = { 192.0.2.0/24 }
  }

  chain input {
    type filter hook input priority 0; policy drop;

    ct state established,related accept
    ct state invalid drop
    iif "lo" accept

    ip protocol icmp accept
    ip6 nexthdr icmpv6 accept

    ip saddr @admin_net tcp dport 22 accept
    tcp dport { 80, 443 } accept
  }

  chain forward {
    type filter hook forward priority 0; policy drop;
  }

  chain output {
    type filter hook output priority 0; policy accept;
  }
}
```

- She checks the syntax without loading, then loads it:

```bash
sudo nft -c -f /etc/nftables.conf
sudo nft -f /etc/nftables.conf
```

- She shows the active rules with their handles:

```bash
sudo nft list ruleset
sudo nft -a list chain inet filter input
```

- She inserts a temporary log rule to see what is dropped on port 8080, and removes it by the handle shown in the listing (12 here):

```bash
sudo nft insert rule inet filter input tcp dport 8080 log prefix "drop-8080: " counter
sudo nft delete rule inet filter input handle 12
```

- To see what a front end generated, she lists its view and the kernel's view side by side:

```bash
sudo firewall-cmd --list-all
sudo nft list ruleset | less
sudo ufw status verbose
sudo iptables-save | head -40
```

- She makes the ruleset load at boot:

```bash
sudo systemctl enable --now nftables
```

Before loading a new ruleset on a remote server she schedules a rollback or keeps a console session open, as the previous lesson showed.

### Common mistakes

- Starting with `flush ruleset` in a file on a host that also runs firewalld, Docker or Kubernetes, which removes the rules those tools created.
- Setting `policy drop` on the input chain without first allowing established connections and SSH, which cuts your own session.
- Editing the tables firewalld or ufw manages and expecting the change to survive a reload.
- Running more than one firewall manager on the same host.
- Forgetting IPv6, so the host is locked down on IPv4 but open on IPv6. The `inet` family helps avoid this.
- Testing only the rules text. Always test from another machine as well, as in the previous lesson.

### Key ideas

- Build the input chain in order: established and related, invalid, loopback, ICMP, then the services the ticket allows, with a default drop.
- Sets let one rule match many addresses or ports.
- `nft -f` is atomic, and `nft -c -f` checks without loading.
- `firewalld` and `ufw` are front ends whose rules reach the kernel through nftables or an iptables compatibility layer. `nft list ruleset` shows the result.
- Do not edit a front end's tables by hand, and use only one manager per host.

### Key terms

- **Table**: a container for chains, tied to an address family.
- **Chain**: an ordered list of rules. A base chain is attached to a netfilter hook.
- **Hook**: a point in the packet path where rules can run, such as input or forward.
- **Policy**: the default verdict of a base chain when no rule matches.
- **Set**: a named collection of addresses or ports a rule can match.
- **Handle**: the number nftables gives each rule, used to delete or insert relative to it.
- **Backend**: the engine a front end such as firewalld uses to load rules into the kernel.

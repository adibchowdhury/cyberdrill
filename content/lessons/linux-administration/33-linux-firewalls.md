# Module 33: Firewalls

A firewall decides which network traffic is allowed to reach a server. A web server needs ports 80 and 443 open to the world and SSH open only to the admin network; everything else should be closed. This module teaches the concepts behind packet filtering, then the three tools you will meet: `ufw` on Ubuntu, `firewalld` on Red Hat family systems and `nftables`, the framework underneath both. It ends with how to test a change without locking yourself out.

## Lesson 1: Packet filtering concepts

Every firewall tool is a different way of writing down the same idea: rules that match packets and say what to do with them.

### Key ideas
- A **packet filter** looks at each packet's headers (source and destination address, protocol, port) and applies a rule: accept it, drop it silently, or reject it with an error message back to the sender.
- **Drop** gives the sender no answer, so a scan takes longer. **Reject** answers at once, which is friendlier for legitimate users who mistyped a port.
- Rules are checked **in order** and the first match usually wins. A broad rule placed too early can hide a specific one after it.
- Every rule set has a **default policy** for traffic that matches nothing. The safe choice for a server is **default deny incoming**: block everything, then allow only what is needed. Outgoing traffic is usually allowed.
- A **stateful** firewall tracks connections. Replies to connections the server started, and further packets of an allowed connection, are accepted automatically as `established` or `related`, so you do not write a rule for each reply.
- Traffic is described by direction: **incoming** (to the server), **outgoing** (from it) and **forwarded** (passing through, when the machine acts as a router).
- A port being open means a program is listening **and** the firewall allows it. Closing a port in the firewall does not stop the program, and stopping the program does not change the firewall. Check what is listening with `ss -tlnp`.
- On modern Linux the kernel filtering framework is **netfilter**. The tools `nftables` (current), `iptables` (older) and the front ends `ufw` and `firewalld` all configure it.
- A host firewall is one layer. Network firewalls and cloud security groups filter traffic before it reaches the server and do not replace it.

### In practice
- List what is listening and on which addresses, before deciding what to allow:

```bash
ss -tlnp
```

- A service bound to `127.0.0.1` is reachable only from the machine itself. One bound to `0.0.0.0` or `[::]` is reachable from the network unless the firewall blocks it.
- See which firewall front end is in use. Only one should manage the rules:

```bash
sudo ufw status
sudo firewall-cmd --state
sudo nft list ruleset
```

### Common mistakes
- Running two firewall managers at once, such as `ufw` and `firewalld`, so rules conflict.
- Using a default allow policy and trying to block each bad port one by one.
- Forgetting the rule for SSH before turning the firewall on, and cutting off your own session.
- Thinking the firewall replaces patching and strong authentication. It only limits exposure.

### Key terms
- **Packet filter**: a firewall that allows or blocks traffic by packet headers.
- **Default policy**: what happens to traffic that matches no rule.
- **Stateful**: tracking connections so replies are allowed automatically.
- **Drop / Reject**: discarding a packet silently, or discarding it and sending an error.
- **netfilter**: the packet filtering framework inside the Linux kernel.

## Lesson 2: ufw on Ubuntu

`ufw`, the Uncomplicated Firewall, is the default front end on Ubuntu. It turns short commands into netfilter rules.

### Key ideas
- On Ubuntu `ufw` is installed but **inactive** by default. It is also available on Debian (`sudo apt install ufw`).
- The usual starting policy is deny incoming and allow outgoing. Set it with `ufw default deny incoming` and `ufw default allow outgoing`.
- Rules name a port or a service: `ufw allow 80/tcp`, `ufw allow 443/tcp`, or by name from `/etc/services` and application profiles, such as `ufw allow ssh`. List profiles with `ufw app list`.
- Restrict a rule by source with `from`: `ufw allow from 192.168.10.0/24 to any port 22 proto tcp` lets only the admin network reach SSH.
- **Allow SSH first, then enable.** `ufw enable` starts the firewall and makes it start at boot. An SSH session that is already open usually keeps working, but a new one will not connect without the rule.
- `ufw status verbose` shows the policy and rules. `ufw status numbered` numbers them, so `ufw delete 3` removes the third. `ufw delete allow 80/tcp` removes a rule by its text.
- `ufw limit ssh/tcp` allows SSH but blocks an address that opens six or more connections in 30 seconds, a simple brake on brute force.
- Rules are saved in `/etc/ufw/` and applied again at boot.
- `ufw` rules for ports published by Docker containers may not apply, because Docker adds its own rules. Check with an outside scan, not only `ufw status`.

### In practice
- Build the ticket's rule set, allowing SSH from the admin network and web traffic from anywhere:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

- Review it:

```bash
sudo ufw status verbose
sudo ufw status numbered
```

- Remove a rule by number, then check the result:

```bash
sudo ufw delete 4
sudo ufw status numbered
```

### Common mistakes
- Enabling `ufw` before adding the SSH rule.
- Allowing a port on the wrong protocol. `80` without `/tcp` opens both TCP and UDP.
- Deleting rules by number without listing first, because numbers shift after each delete.
- Assuming a `ufw` rule protects a container port. Always test from another machine.

### Key terms
- **ufw**: the Uncomplicated Firewall, a front end for netfilter.
- **Application profile**: a named set of ports a package registers with `ufw`.
- **ufw limit**: a rule that allows a service but rate-limits repeated connections.
- **Numbered rule**: a rule referenced by its position in `ufw status numbered`.
- **Default policy**: the action for traffic that no rule matches.

## Lesson 3: firewalld on RHEL

`firewalld` is the firewall service on RHEL, Rocky Linux, AlmaLinux, Fedora and other Red Hat family systems. It manages rules while the system is running, without dropping existing connections.

### Key ideas
- `firewalld` groups rules into **zones**, each a trust level, such as `public`, `internal`, `work`, `home`, `dmz` and `drop`. Each network interface or source address belongs to one zone. The default zone is normally `public`, which allows only a few services such as SSH.
- You open **services** by name (`http`, `https`, `ssh`) or **ports** by number (`8080/tcp`). Services are defined in XML files, so a name stands for the right ports.
- There are two configurations: **runtime**, active now and lost on reload or reboot, and **permanent**, saved to disk. Add `--permanent` to save a change, then `firewall-cmd --reload` to load it. Or change the runtime rule first and save it with `firewall-cmd --runtime-to-permanent`.
- Zones can be tied to a source: `firewall-cmd --permanent --zone=internal --add-source=192.168.10.0/24` puts the admin network in the `internal` zone, which can allow SSH while the `public` zone does not.
- A **rich rule** is a longer rule for cases services and ports cannot express, such as allowing one service from one address, or logging.
- `firewalld` is a daemon: `systemctl enable --now firewalld`. `firewall-cmd --state` shows whether it is running.
- `firewall-cmd --list-all` shows a zone's services, ports and rules. `--get-active-zones` shows which zones are in use.
- Ubuntu does not ship `firewalld` by default, but you can install it. Use one manager per system.

### In practice
- Check state and the zone in use:

```bash
sudo firewall-cmd --state
sudo firewall-cmd --get-active-zones
sudo firewall-cmd --list-all
```

- Open web traffic permanently and reload:

```bash
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

- Allow SSH only from the admin network, and remove it from the public zone:

```bash
sudo firewall-cmd --permanent --zone=internal --add-source=192.168.10.0/24
sudo firewall-cmd --permanent --zone=internal --add-service=ssh
sudo firewall-cmd --permanent --zone=public --remove-service=ssh
sudo firewall-cmd --reload
```

- The same idea as a single rich rule:

```bash
sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.10.0/24" service name="ssh" accept'
```

### Common mistakes
- Adding a rule without `--permanent` and losing it at the next reload or reboot.
- Adding `--permanent` and forgetting `--reload`, so the rule is not active yet.
- Removing SSH from the public zone before the admin network can reach it through another zone, which locks everyone out.
- Opening a port with `--add-port` for a service that has a name, which makes later audits harder to read.

### Key terms
- **firewalld**: the dynamic firewall service on Red Hat family systems.
- **Zone**: a named trust level with its own allowed services and ports.
- **Runtime / permanent**: the active rules versus the rules saved to disk.
- **Service**: a named definition of one or more ports.
- **Rich rule**: a detailed rule with a source, destination, action and optional logging.

## Lesson 4: nftables overview

`nftables` is the current packet filtering framework in the Linux kernel. `ufw` and `firewalld` use it, and you can also write rules for it directly.

{{visual:netfilter-hooks}}

### Key ideas
- `nftables` replaces the older `iptables`, `ip6tables`, `arptables` and `ebtables` tools with one command, `nft`. On many systems `iptables` is now a compatibility command that writes `nftables` rules.
- Its structure has three levels. A **table** holds **chains**, and a chain holds **rules**. A table belongs to an address family, such as `ip`, `ip6` or `inet`, which handles both IPv4 and IPv6 in one table.
- A **base chain** is attached to a netfilter **hook**, such as `input` (traffic to this machine), `forward` or `output`, and has a `policy` of `accept` or `drop`.
- Rules match fields such as `tcp dport 443`, `ip saddr 192.168.10.0/24`, `iif lo` (the loopback interface) and `ct state established,related`, followed by a verdict such as `accept` or `drop`.
- `nft list ruleset` prints everything now loaded. Rules added with `nft` commands are **not saved**: they are gone after a reboot.
- To persist rules, put them in the configuration file loaded by the `nftables` service: `/etc/nftables.conf` on Debian and Ubuntu, `/etc/sysconfig/nftables.conf` on Red Hat family systems. Then `systemctl enable --now nftables`.
- `nft -c -f <file>` checks a file for errors without loading it. `nft -f <file>` loads it.
- A file that starts with `flush ruleset` replaces all existing rules, including those `firewalld` or `ufw` created. Do not mix such a file with those tools.

### In practice
- Look at the loaded rules:

```bash
sudo nft list ruleset
```

- A small input filter that matches the ticket (a default drop, loopback, replies, SSH from the admin network, web from anywhere):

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

- Check it, load it, and enable it for boot:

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

### Key terms
- **nftables**: the Linux kernel's current packet filtering framework.
- **nft**: the command that manages `nftables` rules.
- **Table, chain, rule**: the three levels of an `nftables` rule set.
- **Hook**: the point in packet handling where a base chain runs, such as `input`.
- **Policy**: the verdict a base chain applies when no rule matches.

## Lesson 5: Testing rules safely

A bad firewall rule on a remote server can cut off the only way in. Testing is part of the change, not an extra.

### Key ideas
- **Keep a second way in** during the change: an open SSH session you do not close, and where available a provider console or out-of-band access.
- **Use a rollback timer.** Schedule a job that undoes the change in a few minutes, and cancel it once you have confirmed all is well. A lockout then repairs itself.
- With `firewalld`, a change **without** `--permanent` is runtime only, so `firewall-cmd --reload` or a reboot discards it. A runtime rule can also be given an expiry: `--add-service=http --timeout=5m`.
- Test **from outside**, not from the server. A test from the server itself usually travels over the loopback interface and skips the rules.
  - `nc -zv <host> 80` checks whether a TCP port accepts connections.
  - `curl -I http://<host>/` tests a web server.
  - `nmap -Pn <host>` (with permission, on your own systems) lists open ports as an outside machine sees them.
- Test both directions of the policy: that **allowed** traffic works and that **blocked** traffic fails, including SSH from a machine outside the admin network.
- A **timeout** usually means a drop rule, and **connection refused** means the packet arrived but nothing is listening, or a reject rule answered.
- Watch rule counters and logs: `sudo nft list ruleset` shows counters when a rule has the `counter` statement, and `sudo ufw logging on` writes blocked traffic to the system log.
- Persist only after testing, then **test again after a reboot** to be sure the saved rules load.
- Record the change: what was opened, why, and who asked, in the ticket.

### In practice
- Schedule a safety net before changing `ufw` (the `at` package may need installing), then cancel it once all is proven:

```bash
echo "ufw disable" | sudo at now + 5 minutes
atq
sudo atrm 1
```

- A temporary rule that expires on its own with `firewalld`:

```bash
sudo firewall-cmd --add-service=http --timeout=10m
```

- From a different machine, confirm the result against the ticket:

```bash
nc -zv 192.168.10.20 80
nc -zv -w 3 192.168.10.20 22
nc -zv 192.168.10.20 3306
```

- On the server, confirm that only the intended ports listen and that the rules are saved:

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

### Key terms
- **Rollback timer**: a scheduled job that undoes a change unless it is cancelled.
- **Loopback**: the local interface (`lo`) that traffic from the host to itself uses.
- **Timeout vs refused**: no answer (likely dropped) versus an active refusal (reject or nothing listening).
- **nc**: the netcat tool, used here to test whether a TCP port is reachable.
- **Out-of-band access**: a way to reach the machine that does not depend on its network, such as a provider console.

## Lesson 6: Writing an nftables ruleset from scratch and how firewalld and ufw generate rules

ufw and firewalld are front ends. Underneath, modern distributions load rules into the kernel through nftables, so knowing a plain ruleset helps you read, debug and replace what the front ends produce.

### Key ideas
- A ruleset is built from **tables**, **chains** and **rules**. A table belongs to an address family (`inet` covers IPv4 and IPv6 together). A **base chain** is attached to a netfilter hook such as `input`, `forward` or `output`, with a priority and a default policy.
- A rule is a match followed by a verdict, such as `tcp dport 22 accept`. Rules in a chain are checked in order, and the first terminal verdict (accept, drop, reject) wins.
- A sound input chain is built in a fixed order: accept established and related traffic, accept loopback, drop invalid packets, allow the needed services, then let the default policy deny the rest.
- **Sets** hold addresses or ports so one rule can match many values, for example the admin network.
- Atomic loading is a strength. `nft -f file` applies the whole file or none of it, and `nft -c -f file` only checks the syntax.
- On RHEL-family systems, firewalld uses nftables as its backend (the default since RHEL 8). ufw on Ubuntu has traditionally generated iptables rules, and recent releases may sit on the iptables-nft layer, which translates them into nftables. Check with `nft list ruleset` on your own system.
- You see the generated rules with `nft list ruleset`. Do not edit the front end's tables by hand. firewalld or ufw will overwrite your changes on reload.
- Pick one tool to manage a host. Running firewalld, ufw and a hand-written `nftables.service` ruleset at once leads to confusing, conflicting rules.
- Persistence is separate from the running rules. On Debian and Ubuntu the file is `/etc/nftables.conf`, and on RHEL-family systems it is `/etc/sysconfig/nftables.conf`. Both are loaded by the `nftables` service.

### In practice
- Write a small ruleset that matches the Open Only What the Web Server Needs ticket. This sketch allows SSH only from an admin network and web traffic from anywhere (`192.0.2.0/24` is a documentation address, so replace it with your own):

```bash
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

- Check the syntax without loading, then load it:

```bash
sudo nft -c -f /etc/nftables.conf
sudo nft -f /etc/nftables.conf
```

- Show the active rules, with handles if you want to delete one rule:

```bash
sudo nft list ruleset
sudo nft -a list chain inet filter input
```

- Add a log rule temporarily to see what is being dropped, then remove it by its handle:

```bash
sudo nft insert rule inet filter input tcp dport 8080 log prefix \"drop-8080: \" counter
sudo nft delete rule inet filter input handle 12
```

- See what the front ends generated for the same job. Compare a firewalld zone with its nftables output:

```bash
sudo firewall-cmd --list-all
sudo nft list ruleset | less
```

- On Ubuntu, compare the ufw view with the kernel view:

```bash
sudo ufw status verbose
sudo iptables-save | head -40
sudo nft list ruleset | head -60
```

- Make the ruleset load at boot:

```bash
sudo systemctl enable --now nftables
```

- Always keep a way back in. Before loading a new ruleset on a remote server, schedule a rollback or keep a console session open, as the previous lesson showed.

### Common mistakes
- Starting with `flush ruleset` in a file on a host that also runs firewalld, Docker or Kubernetes, which removes the rules those tools created.
- Setting `policy drop` on the input chain without first allowing established connections and SSH, which cuts your own session.
- Editing the tables firewalld or ufw manages and expecting the change to survive a reload.
- Running more than one firewall manager on the same host.
- Forgetting IPv6, so the host is locked down on IPv4 but open on IPv6. The `inet` family helps avoid this.
- Testing only the rules text. Always test from another machine as well, as in the previous lesson.

### Key terms
- **Table**: a container for chains, tied to an address family.
- **Chain**: an ordered list of rules. A base chain is attached to a netfilter hook.
- **Hook**: a point in the packet path where rules can run, such as input or forward.
- **Policy**: the default verdict of a base chain when no rule matches.
- **Set**: a named collection of addresses or ports a rule can match.
- **Handle**: the number nftables gives each rule, used to delete or insert relative to it.
- **Backend**: the engine a front end such as firewalld uses to load rules into the kernel.

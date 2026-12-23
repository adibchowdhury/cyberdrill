# Module 8: Security Lab and Toolkit

Security skills come from practice, and you must practise somewhere that cannot hurt anyone. A home lab is a set of virtual machines on an isolated network where you can break things, capture traffic and test defences without touching systems you do not own. This module explains why defenders build labs, how to set up virtual machines and an isolated network, which command-line tools analysts use every day, how to capture and read traffic with Wireshark, and the rules, legal limits and note-taking habits that keep you safe and employable. Only ever scan, capture or test systems you own or have written permission to test.

## Lesson 1: Why defenders practise in a lab

Reading that a failed Windows sign-in is recorded as event 4625 is one thing. Seeing it appear, within a second, in a log you can open, after you typed the wrong password on purpose, is another, and it is the second kind of knowledge that lets you recognise a real problem at work. Defenders learn fastest by causing a small, controlled event and then finding its evidence. A **lab** is the safe place to do it: a private environment you control, usually built from virtual machines, where nothing is a real system and no mistake costs anything. By the end of this lesson you should be able to explain what a lab is for, describe the loop that makes lab time useful, and plan a first small lab without spending money or weeks.

This module follows one invented ticket. Ben Alvarez, the Security Team Lead at a company, has a new analyst, Sam Okafor, starting on Monday. Ben asks for a plan for a safe, isolated lab, a list of tools to install, and a written set of rules for staying within the law and company policy. Each lesson gives you one part of that plan, and the lab you design is Sam's.

### What a lab is for

At work, the systems you look after are live: real people depend on them, so you cannot "just try" a setting or trigger an alert to see what it looks like. A lab removes that restriction. In a lab you can install a server, turn on auditing, misconfigure it, break it, restore it, and watch what each step leaves behind in the logs and on the network. Because the evidence of an attack and the evidence of a mistake often look alike, having seen both at least once is what makes the difference between recognising a problem and staring at it.

A lab suits many kinds of practice: reading logs and building a SIEM, which is a system that collects logs for searching; hardening an operating system; analysing network traffic; analysing suspicious files in isolation; and rehearsing how to respond to an incident. It also lets you rehearse real work before you do it. If you plan a change to a production server, try it on a copy first.

### The loop that makes lab time useful

Labs are only valuable if you do something with them. A simple loop keeps each session productive. First, form a question that a defender would care about, such as "What does a failed Windows sign-in look like in the Security log?" Second, cause the event: type the wrong password on a lab machine. Third, find the evidence: open Event Viewer, filter for event ID 4625, and read the entry, noting the account name, the time and the reason. Fourth, write down what you found, in your own words, so you can use it later.

Questions that you could not answer become the next sessions. If you cannot explain why a log line shows an address you did not expect, that is the next question. Over a few weeks, this loop produces a personal collection of "this is what that looks like" that no course can give you ready-made.

### What a lab costs

You do not need an expensive setup. A laptop with 16 GB of memory can run a few small virtual machines at once, and a solid-state drive makes them much faster. More memory helps, and a spare computer used only for the lab helps more, but neither is required. Software is free or has free evaluation versions. The expensive mistake is not hardware but delay: people spend weeks comparing products and never start. A better start is one virtual machine and one question.

Free online practice sites and ready-made practice environments exist and are worth using for variety, but treat them as a supplement. Building and breaking your own environment teaches you how the pieces connect, such as which machine sends logs to which, and that understanding is what you will draw on in an interview or an incident.

### Labs and your portfolio

Employers cannot easily judge a list of certificates, but they can judge a short report that says what you built, what you tested and what you found, with screenshots and the commands you used. Writing up lab sessions therefore does two jobs: it fixes the knowledge, and it builds evidence of skill. Lesson 5 returns to this, because notes and reports are as much a part of the work as the tools. A useful write-up is one page: the question you asked, how the lab was set up, what you did, what you saw, and what a defender should take from it. Three or four of these, honestly written, say more about you than a long list of tools.

### Practise the defender's side

It is tempting to use a lab to play the attacker only. For a defender, the more valuable half is the other side: what does this look like in the logs, on the wire, and on the endpoint? If you run a scan against your own lab server, read the server's log of that scan afterwards. If you create a user, find the event that recorded it. Learn the attack's traces, because traces are what you will see at work.

### In practice

- Pick a first goal that is small and defensive: "Install a Windows VM, turn on auditing, and find my own failed sign-in in Event Viewer." One virtual machine and a single clear result is enough for a first session.
- Keep a list of questions you could not answer during the session, because they become your next lab sessions.
- When you plan a change at work, such as a hardening setting, try it on a lab copy first and write down what broke.
- For Ben's ticket, decide how Sam will start: which questions to answer in the first week. A sensible first week is three small sessions: look at sign-in events, look at network traffic from one command, and restore a machine from a snapshot.

### Common mistakes

- Spending weeks choosing hardware and software instead of starting with one VM.
- Practising only the attacker side and never learning what it looks like to a defender.
- Using a real work or school network as the practice target.
- Doing exercises without writing anything down, so nothing is learned the second time.

### Key ideas

- A lab is a private, controlled environment where mistakes cost nothing and the evidence of events can be examined.
- The useful loop is: form a question, cause the event, find the evidence, write it down.
- A modest laptop and free software are enough, and starting with one VM beats planning for weeks.
- Practise the defender's view of every action, and keep written notes that double as a portfolio.

### Key terms

- **Lab**: a controlled environment for safe practice.
- **Production**: the live systems real people depend on.
- **SIEM**: a system that collects logs from many sources so they can be searched together.
- **Isolated network**: a network with no path to the internet or your home devices.

## Lesson 2: Virtual machines and isolated networks

Sam's lab will run a Windows machine, a Linux machine and an analyst machine, and it will run things that make noise: scans, failed sign-ins, perhaps a suspicious file one day. The first design question is not "what software?" but "what is this allowed to touch?" The lab must not be able to reach the company network, the home network or the internet when something risky is happening. This lesson explains how a virtual machine works, how its network connection is chosen, and how to build a lab where nothing can leak. By the end you should be able to sketch an isolated lab network, name the connection mode each machine needs, and test that the isolation works.

### Virtual machines and hypervisors

A **virtual machine (VM)** is a complete computer that runs as software on a real one. It has its own operating system, memory and disk, but the memory and disk are in fact borrowed from the **host**, which is your real computer. The VM is called the **guest**. The software that creates and runs VMs is a **hypervisor**.

There are two kinds. A **type 2** hypervisor runs as a program on top of a normal operating system. VirtualBox and VMware Workstation are examples, and so is Hyper-V on Windows Pro, which you switch on as a Windows feature. A **type 1** hypervisor runs directly on the hardware with no ordinary operating system underneath, such as Proxmox VE or VMware ESXi, and suits a spare machine dedicated to the lab. For a first lab, a type 2 hypervisor on your own laptop is the simplest.

The best feature for a lab is the **snapshot**: a saved copy of a VM's exact state. Take one right after a clean install, and again before any risky exercise. If a test goes wrong, or you simply want to repeat it, you revert in seconds, which is far quicker than reinstalling. Related is the **base image**, a clean, fully updated VM that you never use directly. You **clone** it to make a fresh copy for each exercise, so every exercise starts from a known state.

### How a VM connects to a network

A VM has a virtual network card, and the hypervisor decides what it is plugged into. The choice controls what the VM can reach, so it is a security decision. The names differ a little between products, but the modes in VirtualBox are typical.

| Mode | What the VM can reach | Use it for |
| --- | --- | --- |
| NAT | The internet, through the host, but nothing from outside can start a connection to it | Downloading updates and tools |
| Bridged | Your real network, as if it were another computer plugged into it | Rarely: it exposes the VM and your real network to each other |
| Host-only | Other VMs and the host, but not the internet | Lab machines that you want to manage from the host |
| Internal | Only VMs on the same named internal network, not even the host | Risky or isolated work |

For anything risky, use an **internal** or **host-only** network with no route to the internet. Keep a separate NAT network for the moments when you need to download updates, and switch a VM between them deliberately. A VM with two network cards, one on each, can pass traffic between them and open a path out, so be careful which machines get both.

### A first lab design

For Sam, a good first design has three machines on one internal network: a Windows machine (a Windows Server or a client), a Linux machine such as Ubuntu or Debian, and an analyst machine on which you run the monitoring and capture tools. They sit on a private address range such as `192.168.56.0/24`, which falls inside the 192.168.56.0/21 range that VirtualBox allows for host-only networks. In this plan, the analyst machine records a copy of the traffic between the others, so you can examine what each action does on the wire, and nothing else connects to the outside.

Follow the isolated-lab diagram. Notice that the lab's own network is a closed box, that the analyst machine watches it from inside, and that no cable leads from it to the home network or the internet.

{{visual:isolated-lab}}

Keep these working rules. Build the base image on a NAT connection so it can update, then take a snapshot, then clone it for the lab and move the clones to the internal network. Use evaluation or free images supplied by the vendor, such as Microsoft's evaluation images, and read their licence terms: evaluation copies usually stop working after a set period. Turn off shared clipboard, shared folders and drag-and-drop on any VM that handles suspicious files, because those features are paths between the guest and your real computer.

### Testing that the isolation works

Isolation that you have not tested is only a belief. After you place a VM on the internal network, try to reach things it should not reach. From the VM, ping an address on your home network and a name on the internet:

```bash
ping -c 2 192.168.1.1
ping -c 2 example.com
```

`-c 2` sends two requests and stops. In a properly isolated VM both fail: the first with no reply, and the second with an error that the name cannot be resolved. If either succeeds, the VM has a path out. Fix the adapter setting before you do anything risky. Then check the reverse: from your real computer, ping the VM's address. On an internal network it should not answer.

### In practice

- List your VirtualBox VMs and take a snapshot from the command line. The first command lists the machines. The second saves the state of `ubuntu-lab` under the name `clean-install`:

```bash
VBoxManage list vms
VBoxManage snapshot "ubuntu-lab" take "clean-install"
```

- Put a VM on an internal network called `labnet`. The VM must be powered off:

```bash
VBoxManage modifyvm "ubuntu-lab" --nic1 intnet --intnet1 labnet
```

- In Hyper-V, list VMs, create a checkpoint (Hyper-V's word for a snapshot), and create a switch that connects VMs only to each other:

```powershell
Get-VM
Checkpoint-VM -Name "win-lab" -SnapshotName "clean-install"
New-VMSwitch -Name "LabPrivate" -SwitchType Private
```

- For Ben's ticket, produce a sketch of the lab: three boxes on one closed network, the address range, the one NAT connection used only for updates, and the isolation test results.

### Common mistakes

- Leaving a risky VM on a bridged adapter, which exposes it to your real network.
- Not taking snapshots, then rebuilding after one mistake.
- Sharing the clipboard and folders with a VM that handles suspicious files.
- Giving every VM most of your memory so the host becomes unusable.
- Assuming a VM is isolated without testing it.

### Key ideas

- A VM is a computer running as software; the hypervisor runs it, the host is the real machine and the guest is the VM.
- Snapshots and a clean base image let you undo mistakes and start every exercise from a known state.
- The network mode decides what a VM can reach: use internal or host-only for risky work and NAT only when you need updates.
- Isolation must be tested, from inside and outside the VM.

### Key terms

- **Hypervisor**: software that runs virtual machines.
- **Host / guest**: the real computer, and a virtual machine running on it.
- **Snapshot**: a saved point in a VM's state you can return to.
- **Base image**: a clean VM used to make copies.
- **NAT / bridged / host-only / internal**: ways a VM connects to a network.

## Lesson 3: Command-line tools every analyst uses

Sam's first real task on Monday will probably be a question like "which computers are talking to this address?" or "how many failed sign-ins did this server see overnight?" Nobody answers those by clicking through windows, because the answer may be buried in a log with a hundred thousand lines. Analysts answer them in a terminal, with a small set of tools that each do one job and can be joined together. This lesson introduces that set on both Linux and Windows. By the end you should be able to read a one-line command that chains several tools, explain what each part does, and choose the right tool for finding, filtering and checking.

Think of the work in three verbs. **Find** things: files, processes, connections. **Filter** text: pick out the lines and columns that matter from a log. **Check** state: which ports are open, which users exist, whether a host answers. Almost every tool in this lesson does one of these.

### Chaining small tools on Linux

The Linux tools are small and simple, and their strength comes from joining them with the **pipe**, the `|` character, which sends one command's output into the next command's input. The main ones are these. `grep` prints only the lines that contain some text. `awk` prints chosen columns of each line. `sort` puts lines in order, and `uniq -c` collapses repeated neighbouring lines into one and counts them, which is why you always `sort` first. `head` and `tail` show the first or last lines. `cut` picks columns by position or separator.

Here is the standard example. A lab Linux machine logs failed SSH sign-ins to `/var/log/auth.log`, and a typical line looks like this:

```text
Dec 23 07:14:02 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.50 port 51122 ssh2
```

To find which addresses failed most often, read the command from left to right:

```bash
grep "Failed password" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -nr | head
```

`grep` keeps only the failure lines. `awk` prints the field that is four from the end of each line, which is the address (`NF` is the number of fields, so `$(NF-3)` counts back from the last one). `sort` groups identical addresses together, `uniq -c` counts each group, `sort -nr` puts the biggest number first, and `head` shows the top ten. Log paths and field positions differ between systems, so look at a sample line before you trust a column number, and run the pipeline one stage at a time first, so you can see what each stage produces.

### The same jobs on Windows

**PowerShell**, the modern Windows shell, does not pipe text. It pipes **objects**: each item has named properties, so you choose properties by name instead of counting columns. `Where-Object` filters items by a condition, and `Select-Object` chooses which properties to show. This makes the commands longer but harder to break when formats change.

```powershell
Get-Process | Where-Object { $_.CPU -gt 100 } | Select-Object Name, Id, CPU
```

This lists processes, keeps those that have used more than 100 seconds of processor time (`$_` means "the current item"), and shows three properties. The older `cmd` tools such as `ipconfig`, `netstat` and `tasklist` still turn up in scripts and old instructions, so learn to read them. PowerShell reads its manual with `Get-Help <command>`, and Linux with `man <command>`. Use them instead of guessing.

### Network tools

A handful of commands answer most network questions. `ping` asks "does that host answer?". `traceroute` on Linux and `tracert` on Windows show the path of routers to a host. `nslookup` and `dig` ask DNS what address a name has, which you need when an alert names a domain. `curl` makes a web request from the command line and shows the response. `ss` on Linux and `netstat` or `Get-NetTCPConnection` on Windows show connections and **listening ports**, the ports on which a service is waiting for connections. This command shows what is listening on a Linux machine and which program owns each port:

```bash
sudo ss -tulpn
```

The letters mean: `t` TCP, `u` UDP, `l` listening only, `p` show the process, `n` show numbers instead of names. It needs `sudo` to show processes that belong to other users. The PowerShell equivalent, which shows the owning process number, is:

```powershell
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
```

A listening port you did not expect is a lead: either a service you forgot, or something that should not be there.

### Scanning your own lab

**Nmap** is the standard tool for discovering which hosts are present and which ports are open on them, and it can ask a service to report its version. A scan of your own lab Linux machine looks like this:

```bash
nmap -sV 192.168.56.10
```

`-sV` asks Nmap to probe each open port to work out which software and version is behind it. The output lists the ports, their state, and the service, such as `22/tcp open ssh OpenSSH 9.6`. Port scanning is only acceptable on networks you own or have written permission to test, a point lesson 5 covers properly. Pointing Nmap at a machine you do not own, even "just to see", can break the law and your employer's policy. Afterwards, look at the scanned machine's own log, to see what the scan looked like from the defender's side.

### Looking at files

Two small tools identify unknown files without opening them. `file` reports the real type of a file from its contents, which does not depend on its extension, so a file named `invoice.pdf` that is really a program is revealed. `strings` prints the readable text inside a binary file, which can show addresses, file names or messages. Hashing tools such as `sha256sum` and PowerShell's `Get-FileHash` give a fingerprint of the file that you can compare with a known value or look up in a threat report.

### In practice

- On a lab machine, work out which ports are open before and after you install a service, and write the difference into your journal. Every difference is a new thing to defend.
- When a command from an article looks useful, run it one piece at a time from the left, reading the output of each stage, before you run the whole line.
- For Ben's ticket, list the tools Sam needs and say what each is for. A short list is enough: `grep`, `awk`, `sort` and `uniq`, `ss`, `ping`, `dig`, `curl` and `nmap` on Linux, and PowerShell with `Get-NetTCPConnection`, `Get-FileHash`, `Where-Object` and `Select-Object` on Windows.

```bash
sha256sum suspicious.bin
```

This prints the SHA-256 fingerprint of a file, which you can compare with the value in a report.

### Common mistakes

- Running a tool you do not understand against a real network.
- Copying a long one-liner without reading what each part does.
- Forgetting that line formats differ between systems, so a column-based command prints nonsense.
- Using `sudo` or an administrator shell for everything, which hides permission problems and makes mistakes more costly.
- Forgetting to `sort` before `uniq -c`, which then miscounts.

### Key ideas

- Command-line work is finding, filtering and checking, and tools are joined with pipes.
- On Linux, `grep`, `awk`, `sort`, `uniq`, `head` and `cut` answer most log questions; on Windows, PowerShell passes objects that you filter by property.
- `ss`, `Get-NetTCPConnection`, `ping`, `dig`, `curl` and Nmap answer network questions, and Nmap is used only on systems you may test.
- Read the manual with `man` or `Get-Help`, and build long commands one stage at a time.

### Key terms

- **Pipe**: sending one command's output into another command's input.
- **Object pipeline**: PowerShell's way of passing structured objects.
- **Listening port**: a port where a service waits for connections.
- **Port scan**: probing a host for open network ports.
- **Nmap**: the standard tool for discovering hosts and open ports.

## Lesson 4: Wireshark and packet-capture basics

Logs tell you what a system says happened. A **packet capture** shows what actually crossed the wire. When a firewall log and a server log disagree, or when you wonder whether a computer really contacted that address, the capture is the ground truth. It is also the best teacher of how networks work, because you can watch a connection being built and torn down. By the end of this lesson you should be able to explain what a capture is and where you can take one, apply the two kinds of filter, follow one conversation through, and write a short capture plan like the one in Ben's ticket.

A **packet capture** (often called a **pcap**) is a recording of network traffic. **Wireshark** is a free graphical program that opens captures and shows them packet by packet, and also records live. **tcpdump** and **tshark** are the command-line tools, handy on servers that have no screen.

### Where you can capture

A network card normally ignores traffic meant for other computers. To capture, the card is told to hand everything it sees to the capture program. On a modern switched network, though, a switch sends each frame only to the port it is meant for, so your machine sees just its own traffic plus broadcasts. There are two ways to see more. You can capture on the host you are investigating, which shows everything that machine sends and receives. Or you can configure a switch to copy the traffic of other ports to yours, using a **SPAN port** (also called port mirroring). In the lab from lesson 2, the analyst machine sits where it can see the traffic of the others for this reason.

Choose the interface carefully. A computer has several, including a loopback for traffic to itself, and capturing on the wrong one gives an empty or useless file. Both `tcpdump -D` and `tshark -D` list the interfaces you can use.

### Two kinds of filter

A busy network produces more packets than anyone can read, so filtering is the main skill, and there are two filter languages that are easy to confuse. A **capture filter** is set before you start and decides what is recorded at all. It uses a compact syntax, for example `host 192.168.56.10` or `port 53`. Use it to keep a capture small, when you know what you want. A **display filter** is applied afterwards, inside Wireshark, and only hides packets from view without deleting them. It has a different, more readable syntax. Some useful examples are `ip.addr == 192.168.56.10` for one host, `tcp.port == 443` for one port, `dns` for all DNS traffic, `http` for plain web traffic, and `tcp.flags.syn == 1` for connection attempts. If a filter turns the bar red in Wireshark, you have probably written one language where the other was expected.

### Reading a capture

Wireshark shows a packet in layers that match the model you met in Module 4: the Ethernet frame, the IP packet, the TCP or UDP segment, and the application data on top. The main window has three parts: the **packet list** at the top, one line per packet; the **details tree** below it, which unfolds the layers of the selected packet; and the raw bytes at the bottom. Click a packet and open each layer in the tree to see which fields mean what.

Two features save time. **Follow TCP Stream** reassembles all the packets of one conversation into the text that was actually exchanged, so you read a whole web request instead of fragments. And the **Statistics** menu summarises a capture: Conversations shows which pairs of hosts talked most, Protocol Hierarchy shows which protocols make up the traffic, and Endpoints lists every address seen. Start there on an unfamiliar capture, to learn what is in it before you dig.

### What a capture can and cannot show

Unencrypted protocols show everything. If a web page is fetched over plain HTTP, Follow TCP Stream shows the page, and any password typed into a form over HTTP, FTP or Telnet appears in clear text. That is the practical argument for encryption, and the reason these protocols should not be used. Encrypted traffic, such as HTTPS, shows less: you see the connection being set up, in many cases the name of the server, and the size and timing of packets, but not the content. That still helps. A computer that contacts an unfamiliar address every sixty seconds, with packets of the same size, looks like **beaconing**, the regular check-in of malware with its controller, even when you cannot read the traffic.

Remember that captures hold sensitive data. They can contain passwords, personal information and internal addresses. Treat a capture file like a confidential document: store it carefully, share it only with people who need it, and only capture traffic you are allowed to capture. Capturing on a shared or work network without permission can break policy and the law.

### Planning a capture

Ben's ticket asks for a short capture plan, and a good plan answers five questions. What question are you trying to answer? Where will you capture, and on which interface? Which filter will you use? How long will you capture, and what traffic will you generate? Where will the file be stored, and who may see it? For Sam's lab, a plan could read: "Question: what does a DNS lookup followed by a web request look like? Capture on the Linux VM's lab interface, with the capture filter `port 53 or port 80`. Run for one minute while I run `curl` against the lab web server. Save as `lab.pcap` in the lab journal folder."

### In practice

- Capture 100 packets on a lab Linux machine and save them for Wireshark. `-i` chooses the interface (names vary: `eth0`, `ens33`, `enp0s3`), `-c 100` stops after 100 packets, and `-w` writes to a file. It usually needs `sudo`:

```bash
sudo tcpdump -i eth0 -c 100 -w lab.pcap
```

- Read a saved file from the command line. `-r` reads a file and `-Y` applies a display filter, here showing only DNS:

```bash
tshark -r lab.pcap -Y dns
```

- Generate traffic you understand, then find it. Browse to a page on a lab web server, then locate the DNS query and answer, the TCP three-way handshake (SYN, SYN-ACK, ACK) that opens the connection, and the HTTP or TLS packets after it.
- Learn what trouble looks like. Many SYN packets from one source to many different ports looks like a scan. A host that contacts an odd address at fixed intervals deserves a closer look as possible beaconing.

### Common mistakes

- Capturing on the wrong interface and getting an empty capture.
- Confusing capture filter and display filter syntax.
- Capturing on a shared or work network without permission.
- Leaving captures that contain passwords or personal data on a shared drive.
- Starting without a question, then scrolling through thousands of packets.

### Key ideas

- A packet capture records what actually crossed the wire, and Wireshark, tcpdump and tshark read and record it.
- You see only your own traffic on a switched network unless you capture on the target host or use a SPAN port.
- A capture filter limits what is recorded, a display filter limits what is shown, and their syntax differs.
- Follow TCP Stream and the Statistics menus make a capture readable; unencrypted protocols expose their content and encrypted ones expose patterns.
- Captures are confidential, and a plan starts with a question.

### Key terms

- **Packet capture (pcap)**: a recording of network packets.
- **Capture filter**: a filter applied while recording.
- **Display filter**: a Wireshark filter applied after capture.
- **SPAN port**: a switch port that mirrors other ports' traffic for monitoring.
- **Follow TCP Stream**: a view that reassembles one conversation.
- **Beaconing**: regular, repeated contact from a host to an outside address.

## Lesson 5: Lab rules, legal limits and keeping notes

Everything Sam has learned so far, scanning, capturing, building machines that can be attacked, is dual-use: the same commands are used by defenders and by criminals, and the difference is permission. Knowing how to run a scan is not the same as being allowed to. The rules matter from the first day, and clear notes turn practice into evidence of skill. By the end of this lesson you should be able to explain what makes testing legal and what does not, describe what a scope and rules of engagement are, handle suspicious files and accidental discoveries correctly, and write the ground rules and lab journal that Ben's ticket asks for.

### Why permission is the line

Accessing a computer system without authorisation is a crime in most countries, even if you do no damage and mean well. Examples are the Computer Fraud and Abuse Act in the United States and the Computer Misuse Act 1990 in the United Kingdom. Laws differ from country to country, and this is not legal advice, so check the law that applies where you live and work. The important point is that a good intention is not a defence. "I was only looking" and "I was going to tell them" have not protected people who tested systems that were not theirs.

This is why a professional tester never starts without **authorisation**, which is explicit permission, normally in writing, from someone with the authority to give it. The agreement states the **scope**: which systems, which methods and which dates. It also sets **rules of engagement**, the limits on how the testing may be done, for example "no tests during business hours" or "no denial-of-service tests". The principle is simple: if something is not named in the scope, it is out of scope. A verbal "yes" from a friend or a manager is not enough, because nobody can later show what was agreed.

### Your lab is yours, and nothing else is

The lab is useful precisely because it is the one place where you may do anything. That permission ends at its edge. Do not point scanners or other tools at your school, your employer, your neighbours, a website or a game server, however harmless it seems. Even "just a scan" can set off alarms, break a service or breach policy, and it gives you nothing that your own lab could not. Cloud providers and some online services publish their own rules for security testing, and ignoring them can get an account closed. If you want to practise against a live service, use one that was built for it and invites testing.

When the lab is your only target, keep it truly separate from your life. Put no real personal data, no work files and no real passwords into lab machines, and use a lab password that you have never used anywhere else, because lab machines are supposed to be insecure and may be deliberately weakened.

### Handling malware and accidental discoveries

Sooner or later you will want to look at a suspicious file. Treat it as dangerous. Never run a suspect file on your host computer or on a VM that is connected to a network. Use an isolated VM on an internal network, with no shared folders and clipboard, and take a snapshot before you open anything so that you can revert afterwards. Reading about malware is safe, and running it is not.

The other situation is finding a weakness you were not looking for: a misconfigured website that shows other people's records, a file share that is open to everyone. The professional response is **responsible disclosure**. Stop at once, do not look further or try to confirm by pushing deeper, write down what you saw and how you came across it, and report it privately to the owner, through their security contact or published disclosure policy. Do not copy data, post about it, or keep poking. If it is your employer's system, report it through your own security team. Continuing "to prove it" is what turns a helpful report into an offence.

### Keeping notes that prove your work

Notes are a core security skill, not an afterthought. In an incident, they are the record of what was done and when. In a lab, they are how you remember what worked and later prove what you can do. A good entry records the date and time, what you did (the commands and settings, exactly), what you expected to happen, what actually happened, and what you concluded. Screenshots help, and so does saving the command output as text. Be careful what they show. Before you post a screenshot or share notes, check for real addresses, user names, hostnames or passwords.

A **lab journal** is simply these entries in a notes tool or a folder of Markdown files, one per session, each with a heading and the goal. When a session produces something worth sharing, turn it into a short report with a clear structure: the purpose, the environment, the steps, the findings, the evidence, and the recommendations. Write it so that a colleague could repeat your work from the page alone. That standard is also the one your future employer will apply to your incident reports.

### Bringing the plan together

Ben's ticket asks for three things, and the lessons in this module give you each: an isolated network (lesson 2), a tool list (lesson 3, with the capture plan from lesson 4), and written rules (this lesson). Writing the rules down matters, because it turns good intentions into something that can be checked and that Sam can sign. Keep them short enough to read in a minute, and keep them where the lab is set up. Check the finished plan against the ticket line by line: does the network sketch show that nothing reaches the outside, does the tool list say what each tool is for, and could Sam follow the rules without asking anyone?

### In practice

- Keep a lab journal. Create one file per session named by date, and begin each with the goal, then the steps, the results and what you learned.
- Write your lab rules and keep a copy near the setup. A good set: the lab network is isolated; only lab machines are targeted; take a snapshot before a risky exercise; no malware outside the isolated VM; no real credentials or personal data; and stop and ask if unsure.
- Draft the one-page lab plan for Ben: one internal network with a Windows VM, a Linux VM and an analyst VM; a separate NAT network used only for updates; snapshots after install; a tool list that includes Wireshark, Nmap, a text editor, a notes tool and the built-in command-line tools; the capture plan; and the rules above.
- Before you ever test a system that is not your lab, ask for the scope and the dates in writing, and read them back to the owner to confirm that you understood.

### Common mistakes

- Assuming "it is only a scan" is harmless on a network you do not own.
- Testing a friend's or employer's system with only a verbal "yes".
- Writing no notes, then not remembering what you did or why something worked.
- Posting screenshots that expose real IP addresses, user names or credentials.
- Carrying on to "prove" a weakness you found by accident, instead of stopping and reporting it.

### Key ideas

- Unauthorised access is a crime in most countries, and good intentions do not change that.
- Authorisation is explicit and written, and it defines the scope and the rules of engagement; anything not named is out of scope.
- Your lab is the only place you may test freely: keep it isolated and keep real data and passwords out of it.
- Handle suspicious files only in an isolated VM, and report accidental discoveries privately and promptly.
- Notes and short reports are how you remember, prove and share your work.

### Key terms

- **Authorisation**: explicit permission to test or access a system.
- **Scope**: the systems and methods that are allowed.
- **Rules of engagement**: written limits on how testing is done.
- **Responsible disclosure**: reporting a weakness privately to its owner.
- **Lab journal**: your dated record of what you did and found.

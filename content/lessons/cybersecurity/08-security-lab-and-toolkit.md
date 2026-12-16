# Module 8: Security Lab and Toolkit

Security skills come from practice, and you must practise somewhere that cannot hurt anyone. A home lab is a set of virtual machines on an isolated network where you can break things, capture traffic and test defences without touching systems you do not own. This module explains why defenders build labs, how to set up virtual machines and an isolated network, which command-line tools analysts use every day, how to capture and read traffic with Wireshark, and the rules, legal limits and note-taking habits that keep you safe and employable. Only ever scan, capture or test systems you own or have written permission to test.

## Lesson 1: Why defenders practise in a lab

A lab lets you see what an attack or a misconfiguration looks like in the logs and on the wire, so you recognise it at work. Defenders learn fastest by causing a controlled event and then finding the evidence of it.

### Key ideas
- A **lab** is a private environment you control, usually built from virtual machines. Nothing in it is a production system, so mistakes cost nothing.
- Good lab exercises follow a loop: form a question, cause the event, find the evidence, and write down what you found. Example: "What does a failed Windows logon look like in the Security log?" Cause one and look for event ID 4625.
- You do not need an expensive setup. A laptop with 16 GB of RAM can run a few small virtual machines. More memory and an SSD help.
- A lab is useful for building skills in logs and SIEM, hardening, network analysis, malware safety (analysing in isolation), and incident response drills. Employers value people who can show they practised.
- Labs also make a portfolio. Written notes, screenshots and short reports about what you built and found show skills that a certificate list cannot.
- Free learning platforms and practice ranges exist, but treat them as a supplement. Building and breaking your own environment teaches how the pieces fit together.

### In practice
- Pick a first goal that is small and defensive: "Install a Windows VM, turn on auditing, and find my own failed logon in the Event Viewer."
- Keep a list of questions you could not answer. These become your next lab sessions.
- Use your lab to rehearse before you touch real work. Test a hardening change on a copy first.

### Common mistakes
- Spending weeks on hardware and software choices instead of starting with one VM.
- Practising only the attacker side and never learning what it looks like to a defender.
- Using a real work or school network as the practice target.

### Key terms
- **Lab**: a controlled environment for safe practice.
- **Isolated network**: a network with no path to the internet or your home devices.
- **Production**: the live systems real people depend on.

## Lesson 2: Virtual machines and isolated networks

A virtual machine (VM) is a complete computer running as software on your own. VMs let you run several operating systems at once, and snapshots let you undo any mistake.

{{visual:isolated-lab}}

The diagram shows a lab on a host-only network: the machines talk to each other, the analyst machine records a copy, and nothing gets out to the home network.

### Key ideas
- A **hypervisor** runs virtual machines. **Type 2** hypervisors run on top of a normal operating system: VirtualBox, VMware Workstation, and Hyper-V on Windows Pro (turned on as a feature). **Type 1** hypervisors run directly on hardware, such as Proxmox VE or VMware ESXi, and suit a dedicated lab machine.
- The **host** is your real computer. A **guest** is a virtual machine inside it.
- A **snapshot** saves a VM's state so you can return to it. Take one after the clean install and before every risky exercise.
- Virtual network modes control who a VM can reach. **NAT** lets the VM reach the internet through the host but hides it from outside. **Bridged** puts the VM directly on your real network, which is usually wrong for risky work. **Host-only** and **internal** networks connect VMs to each other, and in the case of internal, not even to the host.
- For anything risky, use an **internal or host-only network** with **no internet**, and keep a separate NAT network for downloading updates and tools. A VM with a dual connection can bridge the two, so be careful what you attach.
- A common first lab: one Windows Server or Windows client, one Linux machine such as Ubuntu or Debian, and a monitoring or analyst machine, all on an internal network with a private address range such as `192.168.56.0/24`.
- Build a **base image** (a clean, updated install), then **clone** it for each exercise.
- Use evaluation or free images from the vendor, for example Microsoft evaluation images, and keep the licence terms in mind.

### In practice
- List VMs and take a snapshot from the command line in VirtualBox:

```bash
VBoxManage list vms
VBoxManage snapshot "ubuntu-lab" take "clean-install"
```

- In Hyper-V, create a checkpoint and list your VMs in PowerShell:

```powershell
Get-VM
Checkpoint-VM -Name "win-lab" -SnapshotName "clean-install"
```

- Check that your isolated VM really cannot reach the internet or your home network:

```bash
ping -c 2 192.168.1.1
ping -c 2 example.com
```

Both should fail. If they succeed, the VM is not isolated. Fix the network setting before doing anything risky.

### Common mistakes
- Leaving a risky VM on a bridged adapter, which exposes it to your real network.
- Not taking snapshots, then having to rebuild after one mistake.
- Sharing the host clipboard and folders with a VM that handles suspicious files. Turn those features off.
- Running every VM with all of your memory so the host becomes unusable.

### Key terms
- **Hypervisor**: software that runs virtual machines.
- **Snapshot**: a saved point in a VM's state you can return to.
- **NAT / bridged / host-only**: ways a VM connects to a network.
- **Base image**: a clean VM used to make copies.

## Lesson 3: Command-line tools every analyst uses

Most security work happens in a terminal. A small set of tools covers a large part of daily analysis, and the same ideas apply on Windows and Linux.

### Key ideas
- Learn to **find** things (files, processes, connections), **filter** text (logs) and **check** state (network, users, services).
- On Linux, the main text tools are `grep` (search), `sort`, `uniq` (count and de-duplicate), `awk` and `cut` (pick columns), `head` and `tail`. Chaining them with pipes answers questions quickly, such as which IP addresses appear most often in a log.
- On Windows, **PowerShell** returns objects instead of text, so you filter with `Where-Object` and choose columns with `Select-Object`. The legacy `cmd` tools such as `ipconfig`, `netstat` and `tasklist` still appear everywhere.
- Network tools: `ping` and `traceroute` or `tracert` for reachability, `nslookup` or `dig` for DNS, `ss` or `netstat` for connections and listening ports, and `curl` for web requests.
- **Nmap** is the standard port scanner for discovering hosts and open services. Scanning is only acceptable on networks you own or have permission to test.
- Hashing tools such as `sha256sum` and `Get-FileHash` check file integrity. `strings` pulls readable text from a binary, and `file` identifies a file type.
- Use `man <command>` on Linux and `Get-Help <command>` in PowerShell to read the manual instead of guessing.

### In practice
- Count failed SSH logins per source address in a log, on a lab Linux machine:

```bash
grep "Failed password" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -nr | head
```

The log path and field position vary by distribution and log format, so check a sample line first.

- Show listening ports and the program that owns them:

```bash
sudo ss -tulpn
```

```powershell
Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess
```

- Scan only your own lab machine for open ports and service versions:

```bash
nmap -sV 192.168.56.10
```

- Hash a file and compare it with the expected value:

```bash
sha256sum suspicious.bin
```

### Common mistakes
- Running a tool you do not understand against a real network.
- Copying a long one-liner without reading what each part does. Run it one piece at a time first.
- Forgetting that line formats differ between systems, so a column-based command prints nonsense.
- Using `sudo` or an administrator shell for everything, which hides permission problems.

### Key terms
- **Pipe**: sending one command's output into another command's input.
- **Port scan**: probing a host for open network ports.
- **Listening port**: a port where a service waits for connections.
- **Object pipeline**: PowerShell's way of passing structured objects.

## Lesson 4: Wireshark and packet-capture basics

Wireshark is a free tool that captures network traffic and shows it packet by packet. It lets you see what actually crosses the wire, which is the ground truth when logs disagree.

### Key ideas
- A **packet capture** (pcap) is a recording of network traffic. **Wireshark** is a graphical analyser; **tcpdump** and **tshark** are command-line capture tools.
- Capturing uses an interface in a mode where it records frames. On switched networks you only see traffic to and from your own machine, plus broadcasts, unless you use a mirrored (SPAN) port or capture on the host being investigated.
- A **capture filter** limits what is recorded, set before you start. A **display filter** limits what you see afterwards and uses different syntax. Examples of display filters: `ip.addr == 192.168.56.10`, `tcp.port == 443`, `dns`, `http`, `tcp.flags.syn == 1`.
- Wireshark shows layers for each packet (Ethernet, IP, TCP or UDP, application), matching what you learned in Module 4. Useful windows: the packet list, the details tree, and **Follow TCP Stream**, which reassembles a conversation.
- **Statistics** menus (Conversations, Protocol Hierarchy, Endpoints) quickly show who talked the most and which protocols appear.
- Encrypted traffic (HTTPS, TLS) shows the handshake, the server name in many cases and packet sizes, but not the content. Unencrypted protocols such as HTTP, FTP and Telnet show everything, including passwords, which is why they should not be used.
- Packet captures can hold sensitive data. Treat them as confidential, and only capture traffic you are allowed to capture.

### In practice
- Capture 100 packets on a lab Linux machine and save them for analysis in Wireshark (interface names vary):

```bash
sudo tcpdump -i eth0 -c 100 -w lab.pcap
```

- Read a saved file from the command line, showing DNS queries only:

```bash
tshark -r lab.pcap -Y dns
```

- Generate traffic you understand: browse a page, then find the DNS query, the TCP three-way handshake (SYN, SYN-ACK, ACK) and the HTTP or TLS packets in the capture.
- Spotting trouble: many SYN packets to different ports from one source looks like a scan; a host contacting an odd address at fixed intervals can indicate beaconing and deserves a closer look.

### Common mistakes
- Capturing on the wrong interface and getting an empty capture.
- Confusing capture filter and display filter syntax.
- Capturing on a shared or work network without permission.
- Leaving captures with passwords or personal data on a shared drive.

### Key terms
- **Packet capture (pcap)**: a recording of network packets.
- **Display filter**: a Wireshark filter applied after capture.
- **Capture filter**: a filter applied while recording.
- **SPAN port**: a switch port that mirrors other ports' traffic for monitoring.
- **Follow TCP Stream**: a view that reassembles one conversation.

## Lesson 5: Lab rules, legal limits and keeping notes

Knowing how to scan or capture is not the same as being allowed to. The legal and ethical limits matter from your first day, and clear notes turn practice into evidence of skill.

### Key ideas
- Unauthorised access to computer systems is a crime in most countries, even if you cause no damage and mean well. Examples include the Computer Fraud and Abuse Act in the United States and the Computer Misuse Act 1990 in the United Kingdom. Laws differ by country, so check the one that applies to you.
- **Authorisation** must be explicit. Professionals work under a written agreement that defines the **scope** (which systems, which methods, which dates) and **rules of engagement**. If something is not named in scope, it is out of scope.
- **Your lab is yours.** Do not point tools at your school, employer, neighbours, a website or a game server. Cloud providers and some services publish their own rules for security testing, and breaking them can get your account closed.
- **Responsible disclosure**: if you find a weakness in someone else's system by accident, stop, record what you saw and report it through their security contact or disclosure policy. Do not keep poking at it.
- **Handle malware safely**. Never run suspicious samples on your host or a networked VM. Use an isolated VM with no shared folders and a snapshot to revert to.
- **Keep your lab separate from your life**: no real personal data, work files or real passwords in lab machines, and a unique lab password that is not reused.
- **Notes and reporting** are core skills. Record the date and time, what you did (commands, settings), what you expected, what happened, and what you concluded. Screenshots help, and so does saving command output.
- A short report has a clear structure: purpose, environment, steps, findings, evidence and recommendations. Write it so a colleague could repeat the work.

### In practice
- Keep a simple lab journal in a notes tool or a folder of Markdown files. One entry per session, with a heading, the goal, steps taken, results and what you learned.
- Write your lab rules down and keep them near the setup. A good set: the lab network is isolated; only lab machines are targeted; take a snapshot first; no malware outside the isolated VM; no real credentials; and stop and ask if unsure.
- Plan an isolated lab for a beginner: one internal network with a Windows VM, a Linux VM and an analyst VM; a separate NAT network used only for updates; snapshots after install; a tools list that includes Wireshark, Nmap, a text editor, a notes tool and the built-in command-line tools.

### Common mistakes
- Assuming "it is only a scan" is harmless on a network you do not own.
- Testing a friend's or employer's system with only a verbal "yes".
- Writing no notes, then not remembering what you did or why something worked.
- Posting screenshots that expose real IP addresses, usernames or credentials.

### Key terms
- **Authorisation**: explicit permission to test or access a system.
- **Scope**: the systems and methods that are allowed.
- **Rules of engagement**: written limits on how testing is done.
- **Responsible disclosure**: reporting a weakness privately to its owner.
- **Lab journal**: your dated record of what you did and found.

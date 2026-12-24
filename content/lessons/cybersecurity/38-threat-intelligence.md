# Module 38: Threat Intelligence

Defenders see only their own network. **Threat intelligence** is information about attackers, their tools and their behaviour, gathered elsewhere and turned into something your team can act on. Used well, it tells you what to look for before an attack reaches you. Used badly, it is a long list of addresses that nobody checks. This module covers the types and sources of intelligence, indicators of compromise and why they go stale, the Pyramid of Pain, the standards used to share intelligence (STIX, TAXII and MISP), how to turn a report into log searches and detections, and how to judge whether a feed deserves your trust. All addresses come from the documentation ranges (198.51.100.0/24 and 203.0.113.0/24) and all domains use reserved example names.

The lessons follow one made-up situation. You are the security analyst at Larkfield Freight, a regional trucking company with about 300 staff, a VPN for drivers and dispatchers, and a small security team. A security vendor has sent a report, numbered REP-2026-114, about a campaign that tricks people into installing a fake VPN update. Each lesson takes one step in handling that report, from deciding whether it matters to checking whether the feed it came from can be trusted. The company, the report and the campaign are examples.

## Lesson 1: Threat intelligence types and sources

On Monday morning an email from your security vendor lands in your inbox with a report attached. It is eleven pages long. It describes a group that sends staff a fake "VPN client update", lists a dozen addresses and domains, and names a few techniques. Your manager asks one question: "Does this matter to us?" Threat intelligence exists to answer questions like that. By the end of this lesson you should be able to explain what intelligence is, tell the four levels apart, name the main places it comes from, and judge how much to trust a source.

### What intelligence is, and what it is not

**Data** is a raw fact: the address 198.51.100.77 appeared in a report. **Information** is data with a little meaning attached: that address was used by an attacker last week. **Intelligence** is information that has been analysed and shaped to help a particular person make a particular decision: "This campaign targets companies that use the same VPN product we do, so we should check our logs and warn the dispatch team". The step from data to intelligence is analysis, and it is the reason a pile of feeds is not the same thing as a threat intelligence capability.

This matters because defenders have far more data than time. A team that treats every incoming address as important will drown. A team that starts from a question, such as "which attacks are likely to hurt us this quarter?", reads the same material and picks out the few facts that change what it does.

### Four levels for four audiences

Intelligence is usually divided into four levels, according to who will use it and how detailed it is. Using the report as the example:

| Level | Audience | What it says | Larkfield example |
| --- | --- | --- | --- |
| Strategic | Leaders | Who targets your industry and why | Criminal groups are going after logistics firms because delays cost them money and make them likely to pay |
| Operational | Security managers | A specific campaign: who, when, how | The fake VPN update campaign has been sending emails since early December |
| Tactical | Detection engineers and analysts | The behaviour of the attacker: the tactics, techniques and procedures, or **TTPs** | The installer creates a scheduled task that runs a script from a user's temporary folder |
| Technical | Tools and analysts | Raw observables: addresses, domains and file hashes | 198.51.100.77 and update-check.example |

Notice that the audiences are different people. The operations director does not need an address, and the person running the DNS filter does not need a paragraph about criminal motives. Part of your job is to cut one report into pieces and send each piece to the person who can use it.

The levels also age at different speeds. A strategic assessment that logistics companies attract ransomware groups may stay true for a year. An attacker's server address may be abandoned within days, because attackers rent servers cheaply and move when they are noticed. The more technical the intelligence, the sooner it expires, which is why later lessons spend so much time on keeping it fresh.

### Where intelligence comes from

Sources fall into a few groups, and a healthy programme uses several of them.

**Open sources**, called **OSINT** (open-source intelligence), are anything public: security blogs, conference talks, researcher posts, public advisories and the reports vendors publish for free. They cost nothing but time, and their quality varies from excellent to careless.

**Government sources** include alerts from national cyber agencies, such as CISA in the United States or the National Cyber Security Centre in the United Kingdom. They are generally reliable, and often written for a broad audience, so some of the detail may not match your systems.

**Sector sharing groups** are organisations in one industry that agree to share what they see. In the United States many of these are **ISACs**, information sharing and analysis centres, and similar groups exist under other names elsewhere. They are valuable because members face the same attackers. A freight company's sector group may warn of a campaign against shippers before any public report exists.

**Commercial sources** are paid feeds and vendor research. They often provide more context and faster updates, but they cost money and still need checking.

**Your own data** is the most overlooked source. Your logs, your past incidents, and the phishing emails your staff reported tell you what attackers actually do to your company. A single well-documented incident from last year is often worth more than a dozen generic reports, because it is certain to be relevant.

### Judging a source

Free does not mean poor, and paid does not mean accurate, so judge every source on three questions. **Reliability**: has this source been right before? **Relevance**: does the report concern your sector, your software and your region? **Timeliness**: is it still current, and how long after the events was it published?

When you pass an item on, write down how much you trust it. Analysts commonly use high, medium or low confidence with a short reason, for example "medium confidence: single vendor, no independent confirmation". The next person to read it then does not have to guess. Lesson 6 gives a more formal way of rating sources.

### The intelligence cycle

Intelligence work is a loop, usually described in six steps. Someone decides what needs to be known (**direction**). The team gathers material (**collection**), cleans it up into a usable form (**processing**), works out what it means (**analysis**), delivers it to the people who asked (**dissemination**) and asks whether it helped (**feedback**). The feedback then changes the next question.

Your manager's question, "Does this matter to us?", is the direction step. Reading the report is collection. Pulling out the addresses and techniques is processing. Deciding that the campaign targets the VPN product Larkfield uses is analysis. Telling the IT team to check VPN logs is dissemination. If the IT team replies that it does not run that product version, that answer is feedback, and it sharpens what you look for next time.

### In practice

- Write the question before you read. "Could this campaign reach our VPN users?" leads to a different reading than "what is new this week?".
- Match each part of a report to a reader: a one-paragraph summary for the operations director, the technique descriptions for the person writing detections, the domains for whoever maintains the DNS filter.
- Record where each item came from and your confidence in it. Even a short note such as "REP-2026-114, vendor report, medium confidence, not yet confirmed by a second source" saves the next analyst an hour.

### Common mistakes

- Subscribing to many feeds without assigning anyone to read them. Unread intelligence protects nobody.
- Treating a marketing summary as intelligence. Look for the evidence behind each claim, such as how the vendor knows the campaign is aimed at your sector.
- Ignoring your own logs and past incidents, which show what attackers actually do to you.

### Key ideas

- Intelligence is analysed information that supports a decision. Raw data alone is not intelligence.
- The four levels are strategic, operational, tactical and technical. They serve different audiences, and the more technical the level, the faster it goes stale.
- Sources include open sources, government alerts, sector sharing groups, commercial feeds and your own data.
- Judge every source on reliability, relevance and timeliness, and record your confidence.
- The intelligence cycle is a loop that starts with a question and ends with feedback.

### Key terms

- **Threat intelligence**: analysed information about threats that supports a decision.
- **Strategic, operational, tactical, technical**: the four levels of intelligence, by audience and detail.
- **OSINT**: open-source intelligence, drawn from public information.
- **ISAC**: an information sharing and analysis centre, a group of organisations in one sector that share threat information.
- **TTPs**: tactics, techniques and procedures, the behaviour of an attacker.

## Lesson 2: Indicators of compromise and their limits

Your manager read your summary and asked the natural follow-up: "So can we just block the addresses in the report?" The honest answer is "partly, and only for a while", and this lesson explains why. You will learn what an indicator of compromise is, what the common types are, why each type has a lifetime, and how to handle indicators safely so that blocking them helps rather than harms.

### What an indicator is

An **indicator of compromise (IOC)** is an observable piece of evidence that is linked to malicious activity. "Observable" means you can see it in your own data: in a log, on a disk, in a network capture or in an email. The report from your vendor lists these:

| Type | Example from the report | Where you would look for it |
| --- | --- | --- |
| IP address | 198.51.100.77 | Firewall and proxy logs |
| Domain name | update-check.example | DNS logs and proxy logs |
| URL | https://update-check.example/vpn/setup | Proxy logs and email gateway |
| File hash | a 64-character SHA-256 value for `vpn-updater.exe` | Endpoint security tools |
| Sender address | support@vpn-helpdesk.example | Email logs |
| File name or path | `%TEMP%\vpnsvc.exe` | Endpoint logs |
| Registry key or mutex | a key the malware creates to survive a restart | Endpoint logs |

A **file hash** needs a short explanation because it comes up constantly. A hash function, such as SHA-256, reads a file and produces a fixed-length string of letters and digits, like a fingerprint. The same file always gives the same hash, and a different file gives a different one, so a hash identifies one exact file very precisely. You can compute one yourself. On Windows, PowerShell's `Get-FileHash` command does it, and on Linux the `sha256sum` command does it.

```powershell
Get-FileHash -Algorithm SHA256 .\vpn-updater.exe
```

Run against a file, this prints the algorithm, the hash and the path. If the hash matches one in the report, you hold the exact file the vendor analysed.

### Why indicators go stale

Each type of indicator can be thrown away and replaced by the attacker, and the cost of replacing it differs.

A hash changes completely if even one byte of the file changes. An attacker who adds a harmless extra byte, or simply recompiles the program, has a new hash in seconds. Hash blocklists are precise but short-lived.

An IP address is easy to block, but it is also easy to change, because attackers can rent a new server in minutes. There is a second problem: many addresses are **shared**. A cloud provider or content delivery network may host an attacker's site and thousands of legitimate ones on the same address. An address that was malicious in December may belong to an innocent customer by March, and blocking it then would cut off a harmless service.

A domain name is slightly more work to replace, because the attacker must register it and configure it, but this is still cheap. Many campaigns register dozens of domains at a time and use each for a few days.

Because of all this, every indicator has a **lifetime**. A useful habit is to give each indicator a date when it was first seen and a date when you will review or delete it. Without an expiry, a blocklist grows forever and fills with entries that no longer mean anything, and false positives climb.

### What IOCs cannot do

IOCs are mostly **reactive**: they describe something that has already been seen. They are excellent for answering "did this known campaign touch us?", and they are poor at catching a new campaign that uses different addresses and files. A search that finds no matches means only that these specific indicators are absent. It does not prove you are safe, and you should never report it as if it did. The attacker may be using infrastructure the report never saw, or may have visited your network before the indicators were discovered. Treat a clean search as one useful fact about your network, and keep watching for behaviour as well.

### Context makes an indicator usable

A bare value tells you almost nothing. The text "198.51.100.77" is a number. Compare it with a record that carries its context:

```text
Indicator:   198.51.100.77   (IPv4)
Role:        command-and-control server
Source:      vendor report REP-2026-114 (high reliability)
First seen:  2026-12-03
Confidence:  medium
Expires:     2027-03-03
Action:      search proxy and firewall logs; alert on new matches
```

A **command-and-control server** (C2) is the attacker's machine that infected computers contact to receive instructions. This record says what the address is for, where it came from, how sure the source is and when to stop trusting it. An analyst reading it a month later can decide whether to keep it. Records like this are also what the sharing standards in lesson 4 are designed to carry.

### Handling indicators safely

Indicators point at dangerous things, so handle them carefully. **Defang** them when you write them in tickets, chat or email, so nobody clicks one by accident or lets a mail client turn it into a live link. Write `hxxps://update-check[.]example/vpn/setup` instead of the real URL. Remove the defanging only inside the tool that needs the true value, such as a firewall rule.

Never open a suspicious URL or run a suspicious file on an ordinary work computer. Use a reputation lookup service, or an isolated analysis environment prepared for the purpose (module 8 covers safe lab setups).

Finally, check before you block. Is the address inside your own ranges, a major cloud service or your email provider? An indicator list that includes a shared address can take down a business system. At Larkfield, a quick lookup shows that 198.51.100.77 is a dedicated server, so blocking it is safe. If it had belonged to a large content network, the right step would be to alert and investigate, not to block.

### In practice

- Convert the report's indicators into records like the one above, with source, first-seen date and expiry, before loading them anywhere.
- Hash a suspicious attachment with `Get-FileHash` or `sha256sum` and look the value up, rather than opening the file.
- Search your logs first, and block second. Finding that a laptop contacted 198.51.100.77 last week tells you far more than blocking it today.

### Common mistakes

- Loading thousands of unchecked indicators into a blocklist and causing false positives.
- Keeping indicators forever, so the list fills with stale entries.
- Treating "no IOC matches" as proof of safety. A clean search means only that known indicators are absent.

### Key ideas

- An IOC is an observable artefact linked to malicious activity: an address, domain, URL, hash, sender, file name or registry key.
- Hashes and IP addresses are cheap for attackers to change, and shared addresses can cause false positives.
- Every indicator needs a first-seen date and an expiry.
- IOCs are reactive. They show whether a known campaign touched you, not whether a new one will.
- Defang indicators when sharing them, and check them against your normal traffic before blocking.

### Key terms

- **IOC**: an observable artefact linked to malicious activity.
- **Hash**: a fixed-length fingerprint of a file's content, such as a SHA-256 value.
- **Command-and-control (C2) server**: the attacker's server that compromised machines contact for instructions.
- **Defanging**: altering an indicator, such as writing `[.]` for a dot, so it cannot be clicked or resolved.
- **Confidence**: how sure the source is that the indicator is correct and malicious.

## Lesson 3: The Pyramid of Pain

You now have a list of indicators from the report, and the previous lesson showed that some are cheap for attackers to replace. The obvious question is which ones are worth your effort. In 2013 the security researcher David Bianco answered with a simple model called the **Pyramid of Pain**. This lesson explains the model, walks up it one level at a time with the Larkfield report, and shows how to use it to decide what to detect.

### The idea behind the pyramid

When you detect or block something an attacker uses, the attacker has to react. The pyramid asks how much trouble that reaction causes them. If you block a hash and the attacker recompiles the program in a minute, you have caused almost no pain. If you detect something so central to their method that they must change how they work, you have cost them real time and money. Defenders want to work at the levels that cause pain, because that is where protection lasts.

From the bottom to the top, the six levels are:

| Level | What it is | Pain for the attacker |
| --- | --- | --- |
| Hash values | The fingerprint of one exact file | Trivial |
| IP addresses | The servers they connect from or to | Easy |
| Domain names | The names they use to reach servers | Simple |
| Network and host artefacts | Distinctive traces they leave on networks and machines | Annoying |
| Tools | The software they use to do the job | Challenging |
| TTPs | Their tactics, techniques and procedures | Tough |

### Walking up the pyramid

**Hash values.** The report lists the hash of `vpn-updater.exe`. Blocking it is quick and certain, and it stops that exact file. But the attacker only has to change one byte to get a file with a different hash, so this protection is short-lived. It is still worth doing for a few days, because many attackers do not bother to change a file that has not yet been caught.

**IP addresses.** Blocking 198.51.100.77 forces the attacker to move to another server. That takes minutes and a small payment, so it is easy for them. It is also easy for you to do, which is why addresses are in nearly every blocklist.

**Domain names.** Blocking update-check.example means the attacker must register and set up another domain, and then send out new emails that point to it. That is a little more work, and some attackers automate it, so the pain is mild.

**Network and host artefacts.** An artefact is a trace that your tools can see. Examples are a distinctive User-Agent string in web requests, a particular pattern in a URL, or a registry key the malware always creates. Suppose the report says the installer always requests `/vpn/setup` with a User-Agent of `VPNUpdater/1.0`. If you detect that, the attacker must change how their software talks, which means editing and retesting the tool. That is annoying for them, and it is much harder to dodge than changing a server.

**Tools.** The tool is the software the attacker relies on, such as a loader or a remote-access program. If you can detect what the tool does, rather than the hash of one build of it, the attacker must find or write a new one. That costs real effort and skill, so the pain is challenging for them.

**TTPs.** At the top is the attacker's behaviour. Suppose the report says that after installation the malware creates a scheduled task that runs a script from the user's temporary folder. If you write a detection for "a scheduled task is created that runs a script from a user's temporary folder", the attacker cannot get around it by changing a file, address or tool. They must change how they work, which is slow and expensive. Techniques like this are catalogued in the MITRE ATT&CK knowledge base, which module 40 covers.

### Why you cannot live at the top

The top of the pyramid is more valuable, but it is also harder for the defender. A hash is one line in a list, and a behaviour detection needs good logs. To see a scheduled task being created you must be collecting the right events (modules 19 and 30 cover logging), and you must write a rule that fires on the attacker without firing on every administrator (module 36 covers writing and testing rules). A behaviour rule that is too broad drowns analysts in false alarms, which is a failure of its own kind.

So the pyramid is not an instruction to ignore the bottom. A mature team uses all levels: cheap indicators at the bottom give quick protection against known-bad items while they last, and behaviour detections at the top give protection that survives when the attacker changes tools. Threat hunting, covered in module 43, also draws on the upper levels.

### Using the pyramid on a report

A quick exercise makes the model useful. Take a report and place every indicator in it on the pyramid. If nearly everything is hashes and IPs, the report will give you protection that expires fast, and you should say so when you advise. If it describes behaviours and tools, you have material for lasting detections. For each item, ask: "If I block this, what would the attacker have to change?" If the answer is "almost nothing", the item is low value however easy it is to automate.

### In practice

- Sort the REP-2026-114 indicators onto the pyramid in a table. Typically you will find many hashes, addresses and domains, one or two artefacts, and a handful of behaviours. Plan to block the bottom three quickly, and spend your detection-writing time on the artefacts and behaviours.
- Describe a behaviour detection in plain words before writing any rule: "Alert when a scheduled task is created whose action runs a script or program from a user's temporary folder". Later you can turn it into rule syntax.
- Test a behaviour rule against normal activity before you enable it. Ask which legitimate software also creates scheduled tasks from temporary folders, such as some installers, and adjust the rule.

### Common mistakes

- Spending all effort on hash and address blocklists because they are the easiest to automate.
- Thinking the top of the pyramid replaces the bottom. A known-bad address is still worth blocking while it lasts.
- Writing a behaviour rule that is so broad it fires on normal administration, and then switching it off.

### Key ideas

- The Pyramid of Pain ranks indicators by how much difficulty they cause an attacker when denied.
- From the bottom: hashes, IP addresses, domain names, artefacts, tools, then TTPs.
- Lower levels are cheap to use and cheap for attackers to change. Higher levels last longer but need good logging and careful testing.
- Use every level: quick blocks for known items and behaviour detections for lasting value.

### Key terms

- **Pyramid of Pain**: a model ranking indicators by the difficulty they cause an attacker when denied.
- **Artefact**: a trace left on a host or network, such as a registry key or a distinctive request.
- **TTP**: how an attacker operates, at the top of the pyramid.
- **Behaviour detection**: a rule that looks for what an attacker does rather than a specific file or address.

## Lesson 4: Sharing intel: STIX, TAXII and MISP

Larkfield's vendor sent you a PDF, and you copied the indicators out by hand. That works for one report, but it does not scale, and it is slow. If every organisation described threats in its own words, no tool could read another organisation's findings. This lesson covers the shared formats and tools that solve this: STIX describes the data, TAXII moves it, and MISP is a platform that stores and exchanges it. It also covers the rules about how far shared information may travel.

### The problem sharing solves

When one company discovers an attack, every other company in its sector is a likely next victim. If the discoverer can pass on the indicators within minutes, and the receivers' tools can load them without anyone retyping, the attacker's advantage shrinks quickly. For that to work, two things must be agreed: a common **format** for the information, and a common **way to deliver** it. Those are what STIX and TAXII provide. Without them, each analyst has to read a report, copy values by hand and risk typing one wrong, and a delay of a day can be the difference between blocking a campaign and cleaning up after it.

### STIX: the format

**STIX** stands for Structured Threat Information Expression. It is a standard language for describing threat information, written in JSON, a plain-text format that programs read easily. The current version is STIX 2.1, maintained by the standards body OASIS.

STIX breaks threat information into typed objects. An **indicator** holds a pattern to match. **Malware** and **tool** objects describe software. A **threat actor** or **intrusion set** describes who is behind an activity, and a **campaign** groups related activity. An **attack pattern** describes a technique, and a **relationship** object links any two of these, for example "this indicator indicates that malware". Instead of one blob of text, you get a connected set of facts that a tool can search and combine.

Here is a simplified STIX 2.1 indicator for the Larkfield report. The `pattern` field is written in the STIX patterning language, and a real object would have a properly generated identifier:

```json
{
  "type": "indicator",
  "spec_version": "2.1",
  "id": "indicator--11111111-2222-4333-8444-555555555555",
  "created": "2026-12-03T09:00:00.000Z",
  "modified": "2026-12-03T09:00:00.000Z",
  "name": "C2 server used by example campaign",
  "pattern": "[ipv4-addr:value = '198.51.100.77']",
  "pattern_type": "stix",
  "valid_from": "2026-12-03T09:00:00Z"
}
```

Read it from top to bottom. `type` says this object is an indicator. `id` is its unique name, which lets other objects refer to it. `created` and `modified` record when it was made and last changed. The `pattern` says what to look for: any observation where an IPv4 address has the value 198.51.100.77. `valid_from` says from when the indicator should be trusted. STIX can also carry a `valid_until` date, which is exactly the expiry habit from lesson 2, built into the format.

### TAXII: the delivery

**TAXII** stands for Trusted Automated eXchange of Intelligence Information. It is a protocol that defines how a client program talks to a server to fetch or add STIX data. It runs over HTTPS, the same encrypted web protocol your browser uses. A TAXII server offers **collections**, which are named sets of STIX objects. A client authenticates, asks for the objects in a collection, and can ask only for those added since its last visit, so it receives just the new items.

A simple way to remember the difference: STIX is the content, and TAXII is the delivery van. They are separate standards, and a TAXII server can carry STIX objects, but each can be used without the other. Both are open standards, so tools from different vendors can exchange data.

### MISP: a platform for working with intelligence

**MISP** is a free, open-source threat intelligence platform that teams run themselves. In MISP an analyst records an **event**, which represents one incident, report or campaign. An event holds **attributes**, the individual indicators such as an address or a hash, and richer **objects** that group related attributes, such as a file with its name, size and hashes. Analysts add **tags**, including **galaxies**, which are ready-made collections that tag an event as relating to, for example, a particular ATT&CK technique or threat actor.

MISP also **correlates** automatically: if an address appears in two events, it links them, which may reveal that two apparently separate incidents belong to one campaign. It can share events with other organisations or communities, and import and export STIX, so it is often the hub of a small team's intelligence handling.

Other tools plug into this. A SIEM (a central system that collects logs, covered in module 34) can load indicators from MISP or a TAXII server and match them against incoming logs without human effort. That is how a report becomes automatic detection.

### Rules for sharing

Technology is the easy part of sharing. The harder part is deciding what may be shared and with whom. The **Traffic Light Protocol (TLP)**, published by the incident response organisation FIRST, labels each piece of information with how far it may travel. TLP version 2.0 has four labels: RED, AMBER, GREEN and CLEAR. A sender can also write AMBER+STRICT, a stricter form of AMBER. What each one allows:

| Label | Who may receive it |
| --- | --- |
| TLP:RED | The individual recipients only (in a meeting, only the people present), with no further sharing |
| TLP:AMBER+STRICT | Your own organisation only |
| TLP:AMBER | Your organisation and clients who need to know to act |
| TLP:GREEN | Peers and partner organisations in your community, but not through public channels |
| TLP:CLEAR | Anyone, with no restriction |

The label belongs to the sender. If a sector group sends you a TLP:AMBER+STRICT report, forwarding it to a partner company is a breach of trust, even if you meant well.

Separately, never share personal data, or details that identify your victims or staff, unless you have the authority and a reason. Strip internal hostnames, usernames and customer names from anything that leaves your organisation. Share the indicator and the behaviour, not the story of whose machine it was found on.

### In practice

- Check the TLP label on every report you receive, and look at it again before you forward anything.
- Start small. Subscribe to one trusted sector feed, load it into one tool, and measure how many matches turn out to be real before you add more feeds.
- When you share your own findings, write the indicators as STIX objects or MISP attributes with dates and confidence, not as a screenshot or a paragraph, so the receiver's tools can use them.

### Common mistakes

- Confusing STIX and TAXII. One is the data format and the other is the transport.
- Importing a feed straight into blocking rules without review.
- Forgetting the sharing label, then forwarding restricted information to a wider group.

### Key ideas

- STIX is a JSON standard for describing threat information as connected objects. TAXII is the protocol that delivers it over HTTPS.
- A TAXII server publishes collections, and clients fetch new objects from them.
- MISP is an open-source platform that stores events, attributes and objects, correlates them and shares them, and can import and export STIX.
- A SIEM can load shared indicators and match them against logs automatically.
- TLP labels control how far information may be passed on, and you must respect them.

### Key terms

- **STIX**: a JSON standard for describing threat information.
- **TAXII**: a protocol for exchanging STIX data over HTTPS.
- **MISP**: an open-source platform for storing and sharing threat intelligence.
- **Collection**: a named set of STIX objects published by a TAXII server.
- **TLP**: the Traffic Light Protocol, which labels how widely information may be shared.

## Lesson 5: Turning intelligence into detections and hunts

Reading the report and storing its indicators is only half the job. Intelligence protects Larkfield only when it changes what you watch, so the last step is to turn the report into searches and rules. This lesson shows how to decide whether a report applies to you, how to separate standing detections from one-off hunts, how to search your logs for the campaign in two common query languages, and how to write up what you find.

### First, does it apply to us?

Start with relevance. The vendor report says the campaign imitates a particular VPN client. If Larkfield does not use that product, the lure will not look convincing and the risk is lower, though not zero, because an unfamiliar-looking email can still trick a hurried reader. If Larkfield does use it, the campaign is a direct match for your staff. Checking this takes minutes and saves hours: ask IT which VPN client is deployed and whether staff are told to install updates themselves.

Also check what the report says about timing. A campaign that began on 3 December could already have reached you before the report arrived on the 21st, which leads to the next point.

### Two jobs: detection and hunting

Report content is used in two different ways. A **detection** is a standing rule: it runs all the time and raises an alert when the behaviour or indicator appears. A **hunt** is a time-limited search through data you already have, looking for signs that the activity has already happened. Detections protect you from now onward, and hunts check whether you were hit before the rule existed. You need both, because an attacker who got in last week will not trigger a rule written today.

### Searching backwards

An attacker may have contacted the campaign's domain weeks before any report named it, so run indicator searches **retrospectively**: go back as far as your logs allow, not only from today. The question you are answering is "has anything on our network ever talked to these?" Here are the same hunt written in Splunk's search language (SPL) and in Kusto Query Language (KQL), used by Microsoft Sentinel and Defender:

```text
index=proxy OR index=firewall (dest_ip="198.51.100.77" OR dest_host="update-check.example")
| stats count min(_time) as first_seen max(_time) as last_seen by src_ip, dest_ip, dest_host
```

The first line selects events from the proxy and firewall indexes where the destination is the address or the domain. The second line groups matches by source and destination, and counts them, recording the earliest and latest time. The result is a short table: which internal machines, how often, and over what period.

```kusto
DeviceNetworkEvents
| where Timestamp > ago(90d)
| where RemoteIP == "198.51.100.77" or RemoteUrl has "update-check.example"
| summarize Hits = count(), First = min(Timestamp), Last = max(Timestamp) by DeviceName, RemoteIP, RemoteUrl
```

This one reads the table of network events recorded by endpoint agents, keeps the last 90 days, filters for the same indicators, and summarises per device. Table and field names differ between environments (in some Sentinel workspaces the time column is `TimeGenerated` rather than `Timestamp`), so check them against your own data. An empty result from a query that uses the wrong field name is a false comfort.

### Reading a match

A match is a **lead**, not a verdict. Suppose the search shows that a dispatcher's laptop, DISPATCH-07, connected to 198.51.100.77 once. Before you call it an incident, ask questions. Was the connection completed, or did the firewall block it? What was the machine doing at the time? Is anything else nearby suspicious, such as a new scheduled task or an unfamiliar file in the temporary folder? If the connection was blocked and nothing else looks odd, you have a near miss to note. If the connection succeeded and a scheduled task appeared minutes before, you have a probable infection, and the incident response process (module 66) begins.

Remember that the clean case is also a result. If the search finds nothing, say so, and say how far back you looked.

### Detections from behaviour

The indicators will expire, but the behaviour described in the report will not. From the pyramid in lesson 3, build detections for the technique: "a scheduled task is created that runs a script from a user's temporary folder". Write it as a rule in your SIEM (module 36 covers rule writing and testing), and record which ATT&CK technique it covers so that you can measure what your rules cover overall (module 40). For indicator-based detections, set an expiry date the moment you create them, so they are reviewed rather than forgotten.

### Writing it up

A good intelligence note is short and answers five questions in plain sentences. What does the report say? Does it apply to us? What did we search, and over what period? What did we find? What do we recommend? Add your confidence and the limits of your search. For example: "We searched proxy and firewall logs for the campaign's server and domain. Proxy logs cover only 30 days, so activity before 21 November would not appear. One blocked connection from DISPATCH-07 was found; no further signs. Confidence in the all-clear: medium."

The limits matter because they stop the reader from over-trusting a clean result.

### In practice

- Search first. Run the retrospective search for every indicator in the report before blocking, so you learn whether you were hit.
- Create one behaviour detection from the report's tactical content, and one short-lived indicator detection with an expiry date.
- Tell IT which VPN client is the genuine one and where staff should get updates, so the next fake update is easy to spot.

### Common mistakes

- Searching only for the newest hash and ignoring the domains, behaviour and tools in the same report.
- Reporting "no matches" without saying how far back the logs go.
- Blocking an indicator before checking whether a business system uses it.
- Keeping intelligence in a document that no detection or hunt ever uses.

### Key ideas

- Check relevance first: does the report concern software, sectors or regions you use?
- A detection is a standing rule, and a hunt is a time-limited search of past data. You need both.
- Search retrospectively, as far back as your logs allow.
- A match is a lead to investigate. State the limits of any search, including how far back it reached.
- Behaviour detections outlast indicators, and indicator-based detections need expiry dates.

### Key terms

- **Detection**: a standing rule that alerts when a behaviour or indicator appears.
- **Hunt**: a proactive search through data for signs of activity that has not raised an alert.
- **Retrospective search**: looking back through stored logs for newly learned indicators.
- **Lead**: a finding that needs investigation before anyone calls it an incident.
- **Relevance**: how closely a piece of intelligence applies to your own systems and sector.

## Lesson 6: Vetting intelligence feeds

Larkfield's manager now wants to subscribe to two more feeds, a free list of "malicious IPs" found online and a paid feed from a vendor. You could load both into the firewall in an afternoon, but a poor feed creates noise, wastes analyst time and can block legitimate services. Vetting a feed before you trust it is as important as collecting it. This lesson gives you a way to judge a feed, a test to run before it can block anything, and the checks that keep it healthy afterwards.

### What a feed is, and why quality varies so much

A **feed** is a regularly updated stream of indicators or reports from a provider. At one end are carefully analysed products written by people who investigated an incident and can explain it. At the other end are lists built automatically from honeypots, which are decoy systems that record whoever connects to them, or lists that republish other feeds with no checking. The second kind can contain addresses that merely scanned a decoy, not addresses that did anything harmful.

So the first question is where the data comes from. Prefer sources that say how they collected it and who reviews it. A feed built from a vendor's own incident work, or from a trusted sector sharing group, deserves more trust than one that cannot explain itself.

### Rating the source and the information

You met confidence ratings in lesson 1. The **Admiralty system**, used in military and government intelligence work, gives a more disciplined way to record trust. It rates two separate things. The **source's reliability** gets a letter: A is completely reliable, B usually reliable, C fairly reliable, D not usually reliable, E unreliable, and F means reliability cannot be judged. The **information's credibility** gets a number: 1 is confirmed by other sources, 2 probably true, 3 possibly true, 4 doubtful, 5 improbable, and 6 means truth cannot be judged. A rating of B2 therefore means a usually reliable source and probably true information.

The two are kept separate because they are different questions. A reliable source can report something that is unconfirmed, and an unreliable source can occasionally be right. You do not have to use this exact scale. Any consistent scale that your team agrees on, and records with each report, is better than ad hoc impressions.

### Four qualities to test

Judge each feed on four qualities.

**Accuracy**: are the indicators correct? You find out by checking a sample. **Timeliness**: how soon after the activity does an entry appear, and are old entries removed? A feed that lists an address a month after the attack is of little use for blocking, and one that never removes entries goes stale. **Relevance**: does it cover your sector, your region and your software? A feed of attacks on banks tells a freight company less than a feed of attacks on shippers. **Context**: does each entry say what it is, when it was first seen and how confident the source is? A bare list of addresses forces you to guess.

### The traps in raw feeds

Several problems appear again and again.

**Age and reuse.** Addresses are reassigned, and cloud and shared hosting change hands quickly. Without a first-seen date and an expiry date, a list fills with entries that now point to innocent customers.

**Legitimate services in the list.** Raw feeds sometimes include content delivery networks, large cloud providers, public DNS resolvers and the update servers of well-known software, because an attacker once used them or because an automated process mislabelled them. Blocking these can break normal business. MISP publishes "warninglists" of known-benign addresses and domains, and checking incoming indicators against such lists catches many of these.

**Deliberate poisoning.** If an attacker learns that you block anything on a certain list, they may try to get a legitimate address listed, so that your blocking causes an outage. Treat bulk lists as leads, and keep a human check on any automated action that can interrupt the business.

**Licence terms.** Some feeds forbid redistribution or commercial use, and many carry a TLP label (lesson 4). Passing a feed to a partner against its terms can breach the contract.

### Test before you trust

The most reliable way to judge a feed is to try it. Run it in **detect-only mode**, where matches are logged and reviewed but nothing is blocked. After a few weeks, count the matches and sort them into three groups: confirmed malicious, benign, and unknown. If most matches are benign, the feed is noisy for you, and you should lower its priority or drop it. Keep these figures so you can compare one feed with another instead of relying on the vendor's marketing.

Also check a sample by hand. Take 20 entries and, for each, ask whether the address still hosts the service described, whether the domain still belongs to the same registrant, and whether it appears in a list of known benign services. A feed whose sample is mostly stale or benign is not ready.

Counting the entries is not a measure of quality. A feed with two million indicators is not better than one with two thousand good ones, and often it is worse, because more entries usually mean more noise.

### In practice

- Score each candidate feed against a short checklist, and keep the answers where the team can see them:

| Question | What good looks like |
| --- | --- |
| Who produces it, and how? | Named source, described method |
| How fresh is it? | First-seen and last-seen on each entry, old entries expire |
| How relevant is it? | Covers your sector, region or software |
| How often is it wrong? | Measured against your own logs |
| What are the terms? | Licence and TLP label recorded |

- Load the feed in a monitoring-only mode. In Microsoft Sentinel you can import indicators from a TAXII server or a file into its threat intelligence tables and query the matches, and in MISP you can import a feed and tag it as untested.
- Record a review date for every feed, and drop any feed that has not earned its place after a quarter.
- Never let a single feed trigger an action that interrupts the business. Require a second source or a human decision for blocking a server, disabling an account or isolating a machine.

### Common mistakes

- Loading a free feed straight into blocking rules because the name sounds authoritative.
- Counting the number of indicators as a measure of quality.
- Never removing old entries, so the list grows stale and false positives climb.
- Trusting one source for a decision that interrupts the business, with no second check.
- Ignoring the licence, then sharing paid or restricted data with partners.

### Key ideas

- Feeds range from analysed reports to raw lists, so judge where the data comes from and who reviews it.
- The Admiralty system rates source reliability (A to F) and information credibility (1 to 6) separately.
- Test accuracy, timeliness, relevance and context, and check a sample by hand.
- Watch for stale entries, legitimate services in the list, deliberate poisoning and licence limits.
- Run a new feed in detect-only mode first, and review feeds regularly.

### Key terms

- **Feed**: a regularly updated stream of indicators or reports from a provider.
- **Admiralty system**: a scale rating source reliability with a letter, A to F, and information credibility with a number, 1 to 6.
- **Detect-only mode**: running a rule or feed so that it logs matches but takes no blocking action.
- **Honeypot**: a decoy system that records whoever connects to it.
- **Warninglist**: a list of known-benign addresses and domains used to catch false positives in feeds.

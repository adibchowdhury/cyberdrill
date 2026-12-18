# Module 38: Threat Intelligence

Defenders see only their own network. **Threat intelligence** is information about attackers, their tools and their behaviour, gathered elsewhere and turned into something your team can act on. Used well, it tells you what to look for before an attack reaches you. Used badly, it is a long list of addresses that nobody checks. This module covers the types and sources of intelligence, indicators of compromise and why they go stale, the Pyramid of Pain, the standards used to share intelligence (STIX, TAXII and MISP), and how to turn a report into log searches and detections. All addresses come from the documentation ranges (198.51.100.0/24 and 203.0.113.0/24) and all domains use reserved example names.

## Lesson 1: Threat intelligence types and sources

Intelligence is only useful when it answers a question someone is asking.

### Key ideas
- Intelligence is usually split into four levels by audience. **Strategic** intelligence is for leaders: which kinds of attackers target your industry and why. **Operational** intelligence describes campaigns: who is attacking, when and how. **Tactical** intelligence covers attacker tactics, techniques and procedures (TTPs), and helps defenders design detections. **Technical** intelligence is the raw data: addresses, domains and file hashes.
- The more technical the intelligence, the faster it goes out of date. A strategic assessment may stay true for a year; an attacker's server address may be abandoned in days.
- **Sources** include open sources (OSINT) such as security blogs and public advisories, government alerts such as those from CISA or a national cyber centre, industry sharing groups (ISACs and ISAOs), commercial feeds, vendor research reports, and your **own** incident and log data, which is often the most relevant of all.
- Free does not mean poor, and paid does not mean accurate. Judge every source on **reliability** (has it been right before?), **relevance** (does it touch your sector, software and region?) and **timeliness** (is it still current?).
- Intelligence is not a feed you switch on. The **intelligence cycle** is a loop: decide what you need to know, collect, process, analyse, share, then collect feedback and refine the question.

### In practice
- Write the question first. "Are we likely to be hit by ransomware that arrives through VPN logins?" leads to different reading than "what is new this week?".
- Match each source to a reader. A one-page strategic summary goes to the operations director; a list of domains goes to the person maintaining the DNS filter.
- Record where each item came from and how much you trust it. A rating such as high, medium or low confidence, with a short reason, lets the next analyst judge it.

### Common mistakes
- Subscribing to many feeds without anyone assigned to read them.
- Treating a vendor's marketing summary as intelligence. Look for evidence that supports each claim.
- Ignoring your own logs and past incidents, which show what attackers actually do to you.

### Key terms
- **Threat intelligence**: analysed information about threats that supports a decision.
- **Strategic, operational, tactical, technical**: the four levels of intelligence by audience and detail.
- **OSINT**: open-source intelligence, drawn from public information.
- **ISAC**: an information sharing and analysis centre, a group of organisations in one sector that share threat information.
- **TTPs**: tactics, techniques and procedures, the behaviour of an attacker.

## Lesson 2: Indicators of compromise and their limits

An indicator is a clue that something bad has happened or may happen.

### Key ideas
- An **indicator of compromise (IOC)** is an observable piece of evidence linked to malicious activity. Common types are file hashes, IP addresses, domain names, URLs, email sender addresses, file names and paths, registry keys and mutex names.
- A **file hash** (for example SHA-256) identifies one exact file. It is precise, but changing a single byte of the file changes the hash completely, so attackers can produce a new hash cheaply.
- **IP addresses** are easy to block but easy to change. Many are shared: a cloud provider or content delivery network may host an attacker's site and thousands of legitimate ones on one address, and an address used by an attacker today may belong to an innocent customer next month.
- **Domains** cost a little more to replace than IPs, because the attacker must register and configure new ones, but they are still cheap.
- Every IOC has a **lifetime**. Give each one a date and an expiry, and remove old ones, or the list fills with noise.
- IOCs are mostly **reactive**: they describe something already seen. They help you check whether a known campaign touched you, but they will not catch a new one.
- Context makes an indicator usable. "198.51.100.77" alone is a number. "198.51.100.77, used for command-and-control by a named campaign, first seen 3 December, medium confidence" can be judged and acted on.

### In practice
- **Defang** indicators when you write or share them so nobody clicks them by accident: `hxxps://update-check[.]example` instead of `https://update-check.example`. Remove the defanging only inside the tool that needs the real value.
- Never open a suspicious URL or run a suspicious file on a normal work computer. Use reputation lookups, or an isolated analysis environment prepared for the purpose (module 8).
- Before blocking an IOC, check it against what you know is normal. Is the address in your own ranges, a major cloud service or your email provider? Blocking by mistake can cause an outage.

```text
Indicator:   198.51.100.77   (IPv4)
Role:        command-and-control server
Source:      vendor report REP-2026-114 (high reliability)
First seen:  2026-12-03
Confidence:  medium
Expires:     2027-03-03
Action:      search proxy and firewall logs; alert on new matches
```

### Common mistakes
- Loading thousands of unchecked indicators into a blocklist and causing false positives.
- Keeping indicators forever.
- Treating "no IOC matches" as proof of safety. A clean search means only that known indicators are absent.

### Key terms
- **IOC**: an observable artefact linked to malicious activity.
- **Hash**: a fixed-length fingerprint of a file's content.
- **Defanging**: altering an indicator, such as `[.]` for a dot, so it cannot be clicked or resolved.
- **Confidence**: how sure the source is that the indicator is correct and malicious.

## Lesson 3: The Pyramid of Pain

Not all indicators hurt the attacker equally when you detect or block them.

### Key ideas
- The **Pyramid of Pain**, described by security researcher David Bianco in 2013, ranks the types of indicator by how much trouble it causes an attacker when defenders deny them.
- From the bottom of the pyramid upwards: **hash values** (trivial to change), **IP addresses** (easy), **domain names** (simple), **network and host artefacts** (annoying), **tools** (challenging), and **TTPs** (tough).
- Network and host artefacts are patterns a defender can see, such as an unusual User-Agent string, a specific URL pattern or a named registry key that malware creates. Changing them means rebuilding parts of the attacker's tooling.
- **Tools** are the software an attacker relies on. Detecting what a tool does, rather than its file hash, forces the attacker to find or write something else.
- **TTPs** are how the attacker works. Detecting the behaviour, such as credential dumping from the LSASS process or an Office document spawning a command shell, forces the attacker to change their whole method. This ties directly to MITRE ATT&CK techniques (module 40), and threat hunting is covered in module 43.
- Higher levels are harder for the defender too. A hash is one line in a list; a behavioural detection needs good logging (modules 19 and 30) and careful testing (module 36).
- A mature team uses all levels: cheap indicators for quick blocks of known-bad items, and behaviour detections for lasting value.

### In practice
- Take a report and sort every indicator in it onto the pyramid. If nearly everything is hashes and IPs, the report will give you short-lived protection; note that when you advise.
- For each indicator, ask what the attacker would have to change if you blocked it. If the answer is "nothing much", it is low value.
- Prefer a detection that survives a change of tooling. "A scheduled task is created that runs a script from a user's temporary folder" outlasts any single malware hash.

### Common mistakes
- Spending all effort on hash and IP blocklists because they are easy to automate.
- Thinking the top of the pyramid replaces the bottom. A known-bad IP is still worth blocking while it lasts.
- Writing a behaviour rule that is so broad it fires on normal administration.

### Key terms
- **Pyramid of Pain**: a model ranking indicators by the difficulty they cause an attacker when denied.
- **Artefact**: a trace left on a host or network, such as a registry key or a distinctive request.
- **TTP**: how an attacker operates, at the top of the pyramid.

## Lesson 4: Sharing intel: STIX, TAXII and MISP

Sharing lets one victim's discovery protect everyone else, but only if the data is in a form that tools can read.

### Key ideas
- **STIX** (Structured Threat Information Expression) is a standard language, written in JSON, for describing threat information. It has objects for indicators, malware, threat actors, campaigns, attack patterns, observed data and the relationships between them. Current work uses STIX 2.1.
- **TAXII** (Trusted Automated eXchange of Indicator Information) is the standard way to move STIX data between systems. It is a protocol that runs over HTTPS: a client connects to a TAXII server and reads or adds objects held in **collections**. STIX is the content; TAXII is the delivery. Both are open standards maintained by OASIS.
- **MISP** is a free, open-source threat intelligence platform. Analysts record **events** that hold **attributes** (individual indicators such as an IP or hash) and richer **objects**, add **tags** and **galaxies** (for example to link to ATT&CK techniques), and share events with other organisations or communities. It can import and export STIX.
- Other tools read these feeds: a SIEM can load indicators from MISP or a TAXII server and match them against logs automatically (module 34).
- Sharing has rules. The **Traffic Light Protocol (TLP)** from FIRST labels how far information may go. In TLP 2.0 the labels are TLP:RED (named recipients only), TLP:AMBER and TLP:AMBER+STRICT (your organisation and clients who need it, with the strict variant limited to your own organisation), TLP:GREEN (your community) and TLP:CLEAR (no limit).
- Never share personal data or details that identify your victims or staff unless you have authority to do so. Remove internal hostnames and usernames from anything leaving the organisation.

### In practice
- A small, simplified STIX 2.1 indicator looks like this. The `pattern` is written in the STIX patterning language, and a real object would have a generated identifier:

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

- Notice `valid_from`: STIX can also carry an end date, which supports the expiry habit from lesson 2.
- Use TLP labels on everything you receive and send, and check them before you forward a report.
- Start small: subscribe to one trusted sector feed, load it into one tool, and measure how many matches were real before adding more.

### Common mistakes
- Confusing STIX and TAXII. One is the data format, the other is the transport.
- Importing a feed straight into blocking rules without review.
- Forgetting the sharing label, then forwarding restricted information to a wider group.

### Key terms
- **STIX**: a JSON standard for describing threat information.
- **TAXII**: a protocol for exchanging STIX data over HTTPS.
- **MISP**: an open-source platform for storing and sharing threat intelligence.
- **TLP**: the Traffic Light Protocol, which labels how widely information may be shared.

## Lesson 5: Turning intelligence into detections and hunts

Intelligence only protects you when it changes what you watch.

### Key ideas
- Start with **relevance**. Does the report concern software, sectors or regions that you use? If you do not run the targeted product, the campaign may not matter to you.
- Sort the content into two jobs. **Detection** is a standing rule that alerts when the behaviour or indicator appears. A **hunt** is a time-limited search through past data for signs that the activity has already happened.
- Run indicator searches **retrospectively**. An attacker may have contacted a domain weeks before the report was published, so search back as far as your logs allow, not only from today.
- A match is a **lead**, not a verdict. Check what the host was doing, whether the traffic was a completed connection or a blocked one, and whether other signs appear nearby in the logs.
- Turn tactical content into behaviour detections (lesson 3) and write them as rules (module 36). Record the ATT&CK technique each one covers so coverage can be measured (module 40).
- Feed back what you learn. If a search finds nothing, record that. If it finds a real incident, start incident response (module 66) and share what you can with your community.

### In practice
- Searching a proxy log and a firewall log for a campaign's server address in Splunk (SPL) and Microsoft Sentinel (KQL):

```text
index=proxy OR index=firewall (dest_ip="198.51.100.77" OR dest_host="update-check.example")
| stats count min(_time) as first_seen max(_time) as last_seen by src_ip, dest_ip, dest_host
```

```kusto
DeviceNetworkEvents
| where Timestamp > ago(90d)
| where RemoteIP == "198.51.100.77" or RemoteUrl has "update-check.example"
| summarize Hits = count(), First = min(Timestamp), Last = max(Timestamp) by DeviceName, RemoteIP, RemoteUrl
```

- Field and table names differ between environments, so check them against your own data before trusting an empty result.
- Write up what you found in plain sentences: what the report says, whether it applies to you, what you searched, what you found, and what you recommend. State your confidence and the limits of the search, such as "proxy logs cover only 30 days".
- Set an expiry on any new detection that depends on an indicator, and add the behaviour-based ones to your normal rule review.

### Common mistakes
- Searching only for the newest hash and ignoring the domains, behaviour and tools in the same report.
- Reporting "no matches" without saying how far back the logs go.
- Blocking an indicator before checking whether a business system uses it.
- Keeping intelligence in a document that no detection or hunt ever uses.

### Key terms
- **Hunt**: a proactive search through data for signs of activity that has not raised an alert.
- **Retrospective search**: looking back through stored logs for newly learned indicators.
- **Lead**: a finding that needs investigation before anyone calls it an incident.
- **Relevance**: how closely a piece of intelligence applies to your own systems and sector.

## Lesson 6: Vetting intelligence feeds

Intelligence feeds range from carefully analysed reports to raw lists of addresses scraped from honeypots. Loading a poor feed into your tools creates noise, wastes analyst time and can block legitimate services. Vetting a feed before you trust it is as important as collecting it.

### Key ideas
- Ask where the data comes from. A feed built from a vendor's own incident work or a trusted sector sharing group (such as an ISAC) differs from one that republishes other feeds with no checking. Prefer sources that say how they collected the data and who reviews it.
- Admiralty-style ratings help you record trust. The **Admiralty system** (used in NATO intelligence and described in the US Army field manual FM 2-22.3) rates the **source's reliability** with a letter, A to F, and the **information's credibility** with a number, 1 to 6, so a rating such as B2 means a usually reliable source and probably true information. Use any consistent scale your team agrees on, and record it with each report.
- Judge a feed on four qualities: **accuracy** (are the indicators correct?), **timeliness** (how soon after the activity does it appear, and are old entries removed?), **relevance** (does it cover your sector, software and region?) and **context** (does each entry say what it is, when it was seen and how confident the source is?).
- Check **age and expiry**. Addresses are reused, and cloud and shared-hosting infrastructure changes owners quickly. A list with no first-seen date or expiry date will fill with stale entries.
- Watch for **false-positive sources**. Content delivery networks, large cloud providers, public DNS resolvers and well-known software update servers sometimes appear in raw feeds. Blocking them can break normal business traffic.
- **Test before you trust**. Run a new feed in a monitoring-only mode and measure how many matches are real, how many are benign and how many are unexplained, before it can block anything. Keep the figures so you can compare feeds.
- Check the **licence and sharing terms**. Some feeds forbid redistribution or commercial use, and many carry a TLP label (lesson 4). Do not pass a feed or its contents to others against its terms.
- Feeds can be wrong on purpose. An attacker who learns that you block anything on a list may try to get a legitimate address listed. Treat bulk lists as leads and keep a human check on any action that can interrupt the business.

### In practice
- Score a candidate feed against a short checklist and keep the answers in one place:

| Question | What good looks like |
|---|---|
| Who produces it, and how? | Named source, described method |
| How fresh is it? | First-seen and last-seen on each entry, old entries expire |
| How relevant is it? | Covers your sector, region or software |
| How often is it wrong? | Measured against your own logs |
| What are the terms? | Licence and TLP label recorded |

- Trial it in detect-only mode for a few weeks. In Microsoft Sentinel you can load indicators from a TAXII server or a CSV into the threat intelligence table and query matches, and in Splunk or MISP you can import a feed and tag it as untested.
- Take a sample of 20 entries and check each one by hand against a second source: is the address still hosting that service, is the domain still registered to the same party, and does it appear in a list of known benign services?
- Count the matches and sort them: confirmed malicious, benign, unknown. If most matches are benign, the feed is noisy for you, and you should remove it or lower its priority.
- Record a review date for every feed, and drop any feed that has not earned its place after a quarter.

### Common mistakes
- Loading a free feed straight into blocking rules because the name sounds authoritative.
- Counting the number of indicators as a measure of quality. More entries often means more noise.
- Never removing old entries, so the list grows stale and false positives climb.
- Trusting one source for a decision that interrupts the business, with no second check.
- Ignoring the licence, then sharing paid or restricted data with partners.

### Key terms
- **Feed**: a regularly updated stream of indicators or reports from a provider.
- **Reliability and credibility**: the two ratings in the Admiralty system, for the source and for the information.
- **Detect-only mode**: running a rule or feed so that it logs matches but takes no blocking action.
- **ISAC**: an Information Sharing and Analysis Center, a sector group that shares threat information among members.

# Module 47: Network Security Architecture: SASE and Remote Access

For years the office network was the safe zone and a VPN stretched it to remote staff. Today most applications live in cloud services, most users work from many places, and a VPN that backhauls everything through one concentrator is slow and gives each user a wide slice of the network. This module covers zero trust network access (ZTNA) compared with a VPN, secure web gateways and cloud access security brokers, the SASE and SSE architectures that bundle these services, DNS security and egress control, and how to move a VPN user base without locking anyone out. Vendor products differ in names and features, so the examples describe the ideas and use invented names and documentation addresses (`198.51.100.0/24`, `203.0.113.0/24`). Check your vendor's documentation before you configure a real service.


## Lesson 1: ZTNA vs VPN

Priya works in accounts payable at a company called Example Ltd. From home she needs one thing: the invoice portal, a web application that runs on a server in the company's data center. For years the answer was a VPN. She signs in, her laptop joins the office network, and the portal works. But the same sign-in also lets her laptop try to reach every other server the firewall allows, and if her laptop is ever infected, so can the malware on it. By the end of this lesson you will be able to explain how zero trust network access (ZTNA) gives Priya the portal and nothing else, how it differs from a VPN, and when each is the right tool.

### What a VPN really gives the user

A VPN, covered in the VPNs module, builds an encrypted tunnel from the user's device to a gateway at the company. After the user signs in, the device receives an address on the company network, for example `10.10.5.77` on `10.10.0.0/16`, and from then on behaves as if it were plugged into a switch in the office. Access control is then a matter of firewall rules, and in practice those rules are written for groups of users and whole subnets: "VPN users may reach the finance subnet". The tunnel gives network-level access. Priya is trusted because she is on the network, and she can open connections to anything the rules allow, whether or not she has ever needed it.

That design assumes that anyone who gets inside is trustworthy. It breaks down in two ways. A stolen password or an infected laptop gives an attacker the same reach as Priya, and the attacker can scan the subnet and move from one machine to the next, which is called **lateral movement**. And every user's traffic must travel to the gateway first, even when the application is a cloud service on the internet, which makes remote work slower than it needs to be.

### The zero trust idea

**Zero trust** is a design principle that removes the assumption that the inside of the network is safe. The US standard NIST SP 800-207 describes it as granting no implicit trust to a user or device because of where it is on the network, and granting access to each resource on a per-session basis. In plain words: every request is checked, every time, and a successful sign-in this morning does not open everything this afternoon.

The check looks at several signals. **Identity** comes from single sign-on and multi-factor authentication: who is this, and did they prove it with more than a password? **Device posture** is the health of the device: is it managed by the company, patched, disk-encrypted and running its security software? **Context** adds details such as the country the request comes from, the time and whether the behavior is unusual. A policy then combines them: "members of the accounts group, on a managed laptop that is encrypted, with MFA completed, may open the invoice portal".

### How ZTNA grants access to one application

ZTNA is the product category that applies this principle to remote access. The user's device runs a small agent or uses a browser, and connects outward to the ZTNA service, a cloud service run by the vendor. Near the application, in the data center or the cloud network, sits a **connector**: a small piece of software or a virtual machine that also makes an outbound connection to the service. The service stands in the middle and joins the two connections, but only after the policy check has passed.

Two results follow. First, Priya's laptop never receives an address on the company network. It talks to the service, and the service forwards requests for the invoice portal and nothing else. The finance subnet does not show up in a scan, because from her laptop it does not exist. Second, no inbound port needs to be open on the company's firewall, because both the user and the connector call out. A server that cannot be reached from the internet cannot be attacked from the internet.

Compare what a stolen session gives an attacker. With a VPN, it is the reach of the whole subnet. With ZTNA, it is the invoice portal and whatever else that user was granted, and a device that fails its posture check later is cut off at the next check.

### Where a VPN is still the right tool

ZTNA is not a replacement for every tunnel. Most ZTNA services work best for web applications and common protocols such as RDP and SSH, where the service can act as a proxy for one named application. Some protocols are hard to proxy: those where the server opens a connection back to the client, peer-to-peer tools, some voice systems and older thick-client programs that use many dynamic ports. Server management tools and site-to-site links between networks also usually need a real tunnel. In many companies the end state is ZTNA for most users and a small VPN kept for the exceptions.

ZTNA also depends on the service. If the vendor's service has an outage, nobody reaches the applications. You treat it like any other critical dependency: understand the vendor's resilience and keep an emergency path.

### Starting a ZTNA project

The hard work is not installing an agent. It is working out who needs what. Start by listing every application, its owner and the groups that use it. Then write a policy per application: which groups, which devices, which authentication, and what happens when posture fails (block, or allow with fewer rights). This list is the main deliverable of a ZTNA project, and the same list is the starting point of the migration in lesson 5. For the invoice portal the entry might read: owner is the finance manager, users are the accounts group and two named contractors, devices must be company-managed, MFA is required, and a device that fails posture sees a message explaining why instead of a silent timeout. Writing the failure behavior down early saves many support calls later.

### In practice

Compare what a contractor gets. With a VPN, the contractor's laptop receives an address on `10.10.0.0/16`, and the firewall rule reads "VPN users to the finance subnet". With ZTNA, the policy reads "contractor group may open the invoice portal, from a managed laptop, with MFA". The contractor cannot scan the subnet because the laptop is never placed on it.

When you review a policy, ask for each application: who needs it, from which devices, and what happens when posture fails. If the owner cannot answer, the application does not move yet.

### Common mistakes

- Treating ZTNA as a new name for a VPN and giving every user "all applications".
- Granting access by IP range instead of by application and user group.
- Skipping device posture checks because they are hard to deploy.
- Assuming every application works behind a ZTNA connector. Test peer-to-peer and server-initiated protocols.
- Forgetting that the ZTNA service itself becomes a critical dependency.

### Key ideas

- A VPN gives network-level access, so a compromised user or device reaches whatever the firewall allows.
- Zero trust checks every request using identity, device posture and context. Network location is not trusted.
- ZTNA grants access to named applications through outbound connections from the user and from a connector, so no inbound port is open.
- Some protocols and site-to-site links still need a VPN.
- The first step is the application inventory and a per-application policy.

### Key terms

- **ZTNA**: zero trust network access, per-application access based on identity and context.
- **Zero trust**: a design that verifies each request instead of trusting a network location.
- **Device posture**: the health and management state of a device.
- **Connector**: software near an application that makes an outbound connection to the access service.
- **Lateral movement**: an attacker moving from one system to others inside a network.

## Lesson 2: Secure web gateway and CASB

Example Ltd. has solved private applications with ZTNA, but its staff also spend most of the day on the public internet and in cloud services such as email, file storage and chat. An employee can click a phishing link, download an infected file, or upload a customer spreadsheet to a personal account, and none of this passes through the company's firewall if the laptop is at home. This lesson explains the two services that give the company control over that traffic: the secure web gateway and the cloud access security broker. You will learn what each does, how traffic reaches it, and what it takes to inspect encrypted web traffic.

### The secure web gateway

A **secure web gateway (SWG)** is a proxy that sits between users and the websites they visit. A proxy makes the web request on the user's behalf, which gives it a chance to apply rules first. The SWG can block categories of sites (malware, phishing, gambling), block individual sites, scan downloaded files for malware and record who went where. It can run as a server in the office, but the more common design is a cloud service, so that a laptop in a café gets the same rules as one in the office.

For traffic to be inspected it must reach the gateway, and there are three usual ways. The first is a proxy setting on the device, often delivered by a **PAC file** (proxy auto-configuration), a small script that tells the browser which proxy to use for each address. The second is an agent on the device that captures all web traffic and tunnels it to the service. The third is a GRE or IPsec tunnel from an office router, so that every device in a branch is covered without installing anything. Each has gaps: a PAC file only helps programs that read proxy settings, and a branch tunnel does not cover a laptop at home.

### Why inspecting HTTPS needs a middlebox

Nearly all web traffic is encrypted with TLS, so a gateway that only looks at the packets sees that a connection exists and the name of the site, but not the page or file. To inspect content, the SWG performs **TLS inspection**. When the user's browser asks for `https://files.example.net`, the gateway ends the browser's TLS session itself, using a certificate it creates for that name and signs with the company's own certificate authority (CA). The browser accepts it because the company has installed that CA on its managed devices. The gateway then opens a second TLS session to the real website, and reads and applies rules to the content as it passes between the two. In effect, the gateway is a trusted man in the middle, which is why it needs both technical care and approval.

Three practical rules follow. The company CA certificate must be deployed to every managed device first, or users will see certificate errors on every site. Some traffic must be exempt: banking, health and other sites where the company has no right to read the content, and applications that use certificate pinning and refuse any certificate except the real one. And the privacy and legal rules for inspecting employee traffic need approval from the people responsible, and a clear notice to staff.

### The cloud access security broker

Web filtering looks at where a user goes. A **cloud access security broker (CASB)** looks at what happens inside the cloud services the company uses. Its first job is discovery: finding which cloud services staff really use, including ones nobody approved, often called shadow IT. Its second is control inside the services the company has approved: stopping a document from being shared with the whole internet, flagging a download of thousands of files, or preventing sign-in from an unmanaged device.

A CASB works in two ways. Inline, it sits in the traffic path, usually as part of the same gateway as the SWG, and can block an action as it happens. Through **API** connections, it logs into the cloud service as an application and scans the stored files and settings afterward, which catches things that happened before the CASB was installed, or from devices that never pass through the gateway. Mature designs use both.

Rules about sensitive data, called **data loss prevention (DLP)**, often live in these services. A DLP rule looks for patterns such as payment card numbers in a file or message and blocks the upload or removes the shared link.

### What these services cannot do

A gateway protects only traffic that reaches it. An unmanaged phone using mobile data, or a program that ignores the proxy setting, sails past. Reading logs matters as much as blocking: a block that nobody reviews shows no pattern, and an allowed connection that nobody reviews shows no intrusion. A useful habit is to review, each week, the sites that were most often blocked and the cloud services the discovery report lists as new. Ten staff using an unapproved file-sharing service tells you either that the approved one is too hard to use or that someone needs a proper tool, and the answer is rarely just to block it.

### In practice

An employee uploads a spreadsheet to a personal file-sharing site. The SWG sees the request, decrypts the session, matches the category "personal storage" and blocks it. The log entry shows the user, the site, the rule that fired and the time, which is what the security team needs to follow up. For a sanctioned tool such as the company's own storage, an API-based CASB policy could remove public sharing links created last week.

Plan decryption carefully. Deploy the company root certificate to managed devices, list the exemptions and test with a pilot group before turning on blocking.

### Common mistakes

- Enabling TLS inspection without distributing the CA certificate, so users see certificate errors.
- Inspecting categories that should be exempt, such as banking or medical sites.
- Blocking by category without a way for users to request an exception.
- Believing a SWG protects unmanaged devices and applications that do not use the proxy.
- Collecting logs without anyone reviewing them.

### Key ideas

- A SWG is a proxy that filters web traffic, scans downloads and logs access, and as a cloud service it covers remote users too.
- Traffic reaches it by a proxy setting or PAC file, an agent, or a tunnel from an office router.
- Inspecting HTTPS means the gateway ends the TLS session with a certificate from a company CA and opens a second session to the site, so the CA must be on managed devices and some sites must be exempt.
- A CASB discovers cloud use and controls what happens inside approved services, inline or through APIs.
- DLP rules stop sensitive data from leaving.

### Key terms

- **SWG**: secure web gateway, which filters and inspects web traffic.
- **CASB**: cloud access security broker, which governs the use of cloud applications.
- **TLS inspection**: decrypting and re-encrypting HTTPS traffic to inspect it.
- **PAC file**: a script that tells a browser which proxy to use for each address.
- **DLP**: data loss prevention, rules that stop sensitive data leaving.

## Lesson 3: SASE and SSE architectures

By now Example Ltd. has a VPN concentrator, a web proxy in headquarters, a branch firewall at each of forty offices, a ZTNA service and a CASB. They come from different vendors, each has its own policies and logs, and most remote traffic is still hauled to headquarters before it goes anywhere. This lesson explains SASE and SSE, the architectures that deliver these services together from the cloud, and what to ask before you buy one.

### The problem with backhauling

When the applications lived in the headquarters data center, it made sense to send every user there. Today a user's destination is usually a cloud application on the internet. If Priya in Manchester has to send her traffic to a concentrator in London so that it can be inspected and then sent out to a cloud service in Dublin, she pays for the trip twice. This detour is called **backhaul**: sending traffic to a central site before it goes to its real destination. It adds delay, loads the headquarters internet connection and makes a central device the bottleneck.

### What SSE and SASE are

The solution is to move the security services to the user's side of the internet instead of the company's. A provider runs **points of presence (PoPs)**, data centers around the world that process traffic. A device connects to the nearest PoP, which applies the company's policy and passes the traffic on to the internet, to a cloud service or, through a connector, to a private application.

**SSE**, security service edge, is the security half of this: the SWG, the CASB and ZTNA, often with DLP and firewall features, delivered from the provider's PoPs. **SASE**, secure access service edge, adds the networking half: SD-WAN, which connects branches and sites across several links, so that the connection from site to PoP is part of the same service. Gartner introduced the term SASE in 2019, and Gartner later named the security part SSE. Because the term was coined by an analyst firm and not by a standards body, vendors apply it differently. When a product is described as SASE, ask which services are really included and which come from partners.

### How the pieces connect

Each kind of user and site reaches the PoP in its own way. Laptops run an agent that sends web traffic to the SWG and private-application traffic to ZTNA, as in the earlier lessons. Branch offices connect through an SD-WAN edge device or an IPsec or GRE tunnel, so internet and cloud traffic from the whole branch goes to the nearest PoP. If branches need to talk to each other or to the data center, the provider's network or a private link carries that traffic.

The big gain is that policy is written once. One set of rules about users, applications and devices applies in the office, at home and at the branch, because they all connect to the same service. A single policy, one set of logs, and a user who gets the same controls anywhere, are the three benefits to check any design against.

### One day before and after

Take Priya's day under the old design. She starts a VPN client, which connects to the concentrator in London. Her browser traffic, her video calls and her email all travel to London first, then out to the internet, and back the same way. The concentrator is busy at nine o'clock when everyone connects, and her calls stutter. Under SASE, she signs in once. The agent sends her web traffic to the nearest PoP, which checks it against the web rules and sends it straight on, and it sends her request for the invoice portal through ZTNA. No concentrator is involved, the video call takes the short path, and the same rules would apply if she opened her laptop in the office.

### What you accept in return

SASE moves control to a third party. The provider is now a dependency: if its PoP near you is down, your users may lose both internet and private applications, so you need a defined fallback. Where the provider has gaps, mixing vendors for different services can leave seams between them, with different policies or logs that do not line up. The provider also sees your traffic and keeps your logs, so contracts, data residency (in which country data is kept) and how logs flow into your own SIEM matter. Not everything fits: printers, IoT devices and servers cannot run an agent, and need a branch tunnel or a separate control.

### In practice

A company with 40 branches and 2,000 remote staff retires a headquarters proxy and the VPN concentrators. Each office connects through an SD-WAN edge to the nearest PoP. Laptops run an agent that sends web traffic to the SWG and private application traffic to ZTNA. Policies are written once against user groups.

When you compare designs, check:

- where the PoPs are relative to your users
- whether inspection happens in the PoP nearest the user
- what happens to private applications if the service is unreachable
- how logs reach your SIEM

### Common mistakes

- Buying "SASE" without a list of what is included.
- Keeping the old proxy and VPN in parallel forever, and so maintaining two sets of policy.
- Ignoring the outage plan. If the PoP is unreachable, users need a defined fallback.
- Forgetting traffic that does not go through the agent, such as printers and IoT devices.
- Assuming one vendor's product is best at every service.

### Key ideas

- Backhauling traffic to headquarters adds delay and creates a bottleneck now that applications live in the cloud.
- SSE delivers SWG, CASB and ZTNA from provider PoPs. SASE adds SD-WAN networking.
- Users and branches connect to the nearest PoP by agent, SD-WAN or tunnel, and one policy applies everywhere.
- The provider becomes a dependency, so plan the fallback, logs and data location.
- Vendors define SASE differently, so ask what is included.

### Key terms

- **SSE**: security service edge, a cloud bundle of SWG, CASB and ZTNA.
- **SASE**: secure access service edge, SSE combined with SD-WAN.
- **PoP**: point of presence, a provider location where traffic is processed.
- **Backhaul**: sending traffic to a central site before it goes to its destination.
- **Agent**: software on a device that sends its traffic to the service.

## Lesson 4: DNS security and egress control

An infected laptop at Example Ltd. needs to do two things. It has to look up the address of the attacker's server, and then it has to connect to it. Both steps cross the network, and both can be watched or blocked. Almost every connection starts with a DNS lookup, and malware needs a way out. This lesson shows how filtering DNS and limiting outbound traffic, called egress control, use both facts, and where each can be bypassed.

### Why DNS is a good place to filter

The Domain Name System turns a name such as `www.example.com` into an IP address. A device asks its configured **resolver**, a server that looks the answer up and returns it, before it opens a connection. **DNS filtering** uses this step: the resolver is given a list of names known to host malware, phishing pages or command-and-control servers (the servers an attacker uses to give orders to infected machines). If a device asks for one of them, the resolver refuses to answer or returns the address of a block page, and the connection never starts.

The approach is cheap and wide. Any device that uses the resolver is covered, including printers, phones and cameras that cannot run an agent. It also has limits. The resolver sees only the name, not the content, so it can block a whole domain but cannot judge a single page on a site you otherwise allow. And it only protects connections that begin with a lookup through your resolver, which is the next problem.

### How encrypted DNS goes around your resolver

Traditional DNS travels in plain text over port 53, so the network can see and filter every query. **DNS over TLS (DoT)**, defined in RFC 7858, wraps the queries in TLS on TCP port 853, and **DNS over HTTPS (DoH)**, defined in RFC 8484, sends them as HTTPS requests on port 443. Both protect privacy from people on the path, but a device that sends its DoH queries directly to a public service never asks your resolver, and your filter and logs are skipped.

You answer in layers. Configure managed devices and browsers to use your resolver or approved service. Block outbound DoT at the firewall, since TCP 853 is rarely needed for anything else. DoH is harder, because it looks like ordinary HTTPS to the same addresses as many other services. The practical controls are to manage browser settings, to block known public DoH resolvers where you can, and to use a SWG that sees the names. A related protocol, **DNSSEC**, is often confused with filtering, but it only proves that an answer was not altered on the way. It says nothing about whether the site is safe.

### DNS as a way out

Attackers use DNS because it is almost always allowed. In **DNS tunnelling**, malware hides data in the names of queries to a domain the attacker controls, such as `a3f9c1.stolen.example.net`, and the attacker's name server reads the data from the queries and answers with instructions inside the replies. Signs to look for are very long or random-looking names, thousands of lookups to one domain, a client that sends many queries but few other connections and unusual record types such as TXT. You can only see them if DNS queries are logged.

### Egress control: deciding what may leave

**Egress control** applies rules to traffic leaving the network. Servers, in particular, rarely need to reach the whole internet: a database server may need only an update server and the internal resolver. A rule of **default deny** outbound, with a short list of allowed destinations, stops most malware from calling home, and the denied attempts, if logged, tell you a server is infected. Think about how this plays out when a laptop is infected. The malware first needs the address of its server, so it sends a DNS query. If the name is on the filter's list, the answer is refused and the log shows which device asked. If the name is new and not yet listed, the malware tries to connect, and an egress rule that allows only web traffic through the proxy stops a direct connection to an unusual port. Each layer catches some of what the previous one missed, and the logs from all of them let you find the device. Egress rules work best in layers, each covering the gaps in the others: firewall rules by address and port, a proxy for web traffic, and DNS rules by name. Build the allow list by observing first, since a server that has been blocked from an update source it needs will fail in ways that are hard to trace.

### In practice

Point internal clients at an internal resolver that forwards to a filtering service, and allow outbound DNS from only that resolver:

```text
ip access-list extended OUTBOUND-FROM-SERVERS
 permit udp host 10.10.0.53 any eq 53
 permit tcp host 10.10.0.53 any eq 53
 permit tcp 10.10.20.0 0.0.0.255 host 203.0.113.80 eq 443
 deny   ip any any log
```

Servers can now ask only the internal resolver for names, and reach one approved update server. Everything else is logged by the final `deny ... log` line. Review the log after a week, add genuine needs and keep the rest blocked.

Test from a server that the block works:

```bash
nslookup blocked-test.example.net 10.10.0.53
curl -I https://www.example.com
```

`nslookup` asks the resolver at `10.10.0.53` for the test name, and should return a refusal or the block-page address. `curl -I` requests only the headers of a page, and should fail because the server has no rule that allows it.

### Common mistakes

- Allowing any internal host to send DNS to any resolver on the internet.
- Blocking DoH by name only. Public DoH services share web ports and IP ranges with other services.
- Turning on default-deny egress for servers without first watching what they need.
- Treating DNSSEC as protection against malicious sites.
- Not logging DNS, so tunnelling goes unseen.

### Key ideas

- DNS filtering stops connections to known bad names before they begin and covers every device that uses the resolver.
- It sees only names, and encrypted DNS (DoT on 853, DoH on 443) can bypass it, so control which resolver clients use.
- DNSSEC proves answers are genuine. It does not make a site safe.
- DNS tunnelling hides data in queries, and only logs and analysis reveal it.
- Egress control with default deny and a short allow list limits what compromised systems can reach.

### Key terms

- **DNS filtering**: refusing to resolve names known to be harmful.
- **DoH and DoT**: DNS over HTTPS and DNS over TLS, encrypted forms of DNS.
- **DNS tunnelling**: hiding data in DNS queries to move it out of a network.
- **Egress control**: rules about what traffic may leave a network.
- **Default deny**: block everything except what is explicitly allowed.

## Lesson 5: Migrating a VPN user base

Example Ltd.'s VPN concentrator reaches the end of its support in six months, and the company has decided to move its 3,000 users to ZTNA. The technology is the easy part. If you switch it off over a weekend, Monday brings a flood of tickets from people whose application no longer works and a team that cannot tell which of them is serious. This lesson teaches how to move people in stages while the old VPN stays available, so that every step can be reversed.

### Find out what people actually use

You cannot migrate what you have not listed. Build an **application inventory**: each application reached over the VPN, its owner, its protocol and port, and who uses it. Start with the VPN logs and the firewall rules that VPN users hit, because real use is often very different from what people remember. Old rules grant access to servers nobody has touched in years, and there are always a few applications nobody on the project knew about. Each owner then confirms who should keep access, which gives you the policy for the new system and a chance to remove access that is no longer needed. Do not copy "VPN users to everything" into ZTNA, as that moves the original problem into the new tool.

### Sort applications by difficulty

Not everything moves equally easily. Web applications are the simplest: the connector forwards them as they are, and they can usually be published first. Applications with fixed ports or server-initiated connections, such as some file shares, voice systems and older thick clients, need testing in each case. Anything that needs full network access, such as server management or a developer who runs tools against many hosts, may stay on a VPN, reduced to a small group. Sorting like this lets the first waves show quick results and exposes the problems early.

### Move in waves with a way back

A **wave** is a group of users moved together. Start with the IT team, who can tolerate problems and report them well. Next comes a **pilot** of perhaps a hundred users across different roles, locations and device types, because a problem that affects only Macs, only a remote office or only people with a particular browser will show up there. Then move larger groups, department by department. Each wave has a start date, a success check, such as no more than a set number of tickets or every application confirmed by its owner, and a **rollback** plan. The simplest rollback is to keep the VPN running in parallel and move the affected users back to it.

### Prepare identity, devices and people

Before a wave starts, confirm that the pieces ZTNA depends on work. Single sign-on and MFA should be working for every user in the wave. The agent or browser configuration should be deployed to their devices, and device posture should report correctly. If posture checks fail for half the laptops, access would be refused to people who did nothing wrong, so test this with the pilot. Also prepare the people: tell users what changes, on which date, how to get help and what to do if an application stops working, and brief the help desk before the first wave, because they will see the first reports.

### What goes wrong in the first weeks

Expect a pattern of problems and plan for them. An application that worked over the VPN fails because it was reaching a second server nobody listed, so the connector must publish that server too. A file share needs a port the proxy does not support, and the owner has to decide between a different access method and leaving it on the VPN. Posture checks reject laptops that have not been restarted since their last update, and staff conclude that the new system is broken. Keep a short list of these known issues with fixes for the help desk, and update it after every wave, so that each wave meets fewer surprises than the one before.

### Know when the VPN can go

The VPN is retired when measurements show it is no longer needed, not when the calendar says so. Track connections, failed attempts, support tickets and the number of users still connecting to the VPN, and compare them against the application inventory. Keep a small **break-glass** group, administrators who can still reach the network if the ZTNA service or the identity provider is down, and test that access regularly. Switch off the VPN listener only when use is zero, the owners agree and the configuration is backed up in case you need to rebuild it.

### In practice

A plan for a VPN concentrator that reaches end of life in six months:

1. Week 1 to 2: export VPN logs, build the application inventory and find owners.
2. Week 3 to 4: deploy ZTNA to the IT team, publish the ten most used web applications.
3. Week 5 to 8: pilot with 100 users across roles, gather tickets, fix posture and DNS problems.
4. Week 9 to 16: move departments in waves of about 500, publish remaining applications.
5. Week 17 to 22: handle exceptions, move or retire last applications, reduce the VPN to a small break-glass group.
6. Week 23 to 24: turn off the VPN listener after a final usage check and confirm backups of its configuration.

Test a user's path before and after a wave:

```text
nslookup hr.example.com
Test-NetConnection hr.example.com -Port 443
```

`nslookup` confirms the name resolves, and `Test-NetConnection` is a PowerShell command that tries a TCP connection to the given port and reports whether it succeeded. Both should work from a laptop on home internet with the VPN disconnected.

### Common mistakes

- Turning off the VPN before the logs show no remaining use.
- Moving everyone at once, with no way back.
- Skipping the application inventory and finding out in production.
- Forgetting a small group of administrators who need network-level access for emergencies.
- Leaving no break-glass access if the ZTNA service or identity provider is down.
- Not training the help desk.

### Key ideas

- Begin with an inventory built from real VPN logs, with an owner and a policy for every application.
- Move easy web applications first and test the difficult protocols. Some may stay on a VPN.
- Migrate in waves, IT team then pilot then departments, each with a success check and a rollback.
- Check identity, MFA, device posture and the help desk before each wave.
- Retire the VPN only when use reaches zero, and keep tested break-glass access.

### Key terms

- **Application inventory**: a list of applications, owners, protocols and users.
- **Wave**: a group of users moved together in a migration.
- **Pilot**: a small first group that tests a change.
- **Rollback**: returning to the previous setup if a change fails.
- **Break-glass access**: an emergency path that works when normal access is unavailable.

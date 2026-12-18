# Module 47: Network Security Architecture: SASE and Remote Access

For years the office network was the safe zone and a VPN stretched it to remote staff. Today most applications live in cloud services, most users work from many places, and a VPN that backhauls everything through one concentrator is slow and gives each user a wide slice of the network. This module covers zero trust network access (ZTNA) compared with a VPN, secure web gateways and cloud access security brokers, the SASE and SSE architectures that bundle these services, DNS security and egress control, and how to move a VPN user base without locking anyone out. Vendor products differ in names and features, so the examples describe the ideas and use invented names and documentation addresses (`198.51.100.0/24`, `203.0.113.0/24`). Check your vendor's documentation before you configure a real service.

## Lesson 1: ZTNA vs VPN

A traditional VPN puts the user on the network. ZTNA gives the user access to one application at a time.

### Key ideas
- **A VPN grants network-level access.** After login, the user's laptop gets an address in the corporate range and can usually reach whatever the firewall rules allow, often far more than the user needs.
- **ZTNA grants application-level access.** The user is allowed to reach named applications, such as `hr.example.com`, and nothing else. Other servers are not reachable, and are often not even visible.
- **Zero trust means "verify every request".** Location is not trusted. Each request is checked against who the user is, the state of the device and the application being asked for.
- **Typical signals are identity, device posture and context.** Identity comes from single sign-on and multi-factor authentication. Posture asks whether the device is managed, patched and encrypted. Context can include location or time.
- **Most ZTNA uses outbound connections from the application side.** A small connector (sometimes called a broker or gateway) near the application makes an outbound connection to the service. The user also connects out to the service. The service joins the two, so no inbound port needs to open to the internet.
- **ZTNA reduces lateral movement.** A stolen laptop session can reach only the applications that user was granted, not the whole subnet.
- **A VPN is still sometimes right.** Some protocols and legacy systems do not work well through an application proxy. Network tools, server management and site-to-site links still often need a tunnel.

### In practice
Compare the access a contractor gets. With a VPN, the contractor receives an address on `10.10.0.0/16` and the firewall rule says "VPN users to the finance subnet". With ZTNA, the policy reads "contractor group may open the invoice portal, from a managed laptop, with MFA". The contractor cannot scan the subnet because the laptop is never placed on it.

When you review a policy, ask these questions for each application: who needs it, from which devices, and what happens when posture fails. Start by listing applications and their owners. That list is the main piece of work in a ZTNA project.

### Common mistakes
- Treating ZTNA as a new name for a VPN and giving every user "all applications".
- Granting access by IP range instead of by application and user group.
- Skipping device posture checks because they are hard to deploy.
- Assuming every application works behind a ZTNA connector. Test peer-to-peer and server-initiated protocols.
- Forgetting that the ZTNA service itself becomes a critical dependency.

### Key terms
- **ZTNA**: zero trust network access, per-application access based on identity and context.
- **Zero trust**: a design that verifies each request instead of trusting a network location.
- **Device posture**: the health and management state of a device.
- **Connector**: software near an application that makes an outbound connection to the access service.
- **Lateral movement**: an attacker moving from one system to others inside a network.

## Lesson 2: Secure web gateway and CASB

Staff use the web and cloud services all day. A secure web gateway and a CASB give the company control over that traffic.

### Key ideas
- **A secure web gateway (SWG) inspects web traffic.** Users connect through it, and it applies rules: block malicious or forbidden categories, scan downloads for malware, and log what happened.
- **It can be on premises or a cloud service.** A cloud SWG lets remote users get the same controls as office users, without sending their traffic through a headquarters proxy.
- **Traffic reaches it in one of several ways.** The usual ones are a proxy setting on the device (including a PAC file), an agent on the device that tunnels traffic, or a GRE or IPsec tunnel from an office router.
- **Inspecting HTTPS needs decryption.** The gateway acts as a middlebox: it terminates the user's TLS session with a certificate the device trusts (issued by a company CA), inspects the content, and opens a second session to the website. Some traffic should be exempt, such as banking, health sites and certificate-pinned apps, and the privacy and legal implications need approval.
- **A cloud access security broker (CASB) governs cloud applications.** It answers who uses which services, what data goes where, and whether use is allowed. It can find unsanctioned services ("shadow IT"), enforce rules inside sanctioned ones such as blocking external sharing, and detect risky behaviour.
- **A CASB works in two ways.** Inline, it sits in the traffic path, like a SWG. Through APIs, it connects to the cloud service and scans stored data and settings after the fact.
- **Data loss prevention (DLP) rules often live here.** For example, block uploads of files that contain payment card numbers to personal storage.

### In practice
An employee uploads a spreadsheet to a personal file-sharing site. The SWG sees the request, decrypts the session, matches the category "personal storage", and blocks it. The log entry shows the user, the site, the rule and the time. For a sanctioned tool such as the company's own storage, an API-based CASB policy could remove public sharing links that were created last week.

Plan decryption carefully. Deploy the company root certificate to managed devices, list the exemptions, and test with a pilot group before turning on blocking.

### Common mistakes
- Enabling TLS inspection without distributing the CA certificate, so users see certificate errors.
- Inspecting categories that should be exempt, such as banking or medical sites.
- Blocking by category without a way for users to request an exception.
- Believing a SWG protects unmanaged devices and applications that do not use the proxy.
- Collecting logs without anyone reviewing them.

### Key terms
- **SWG**: secure web gateway, which filters and inspects web traffic.
- **CASB**: cloud access security broker, which governs the use of cloud applications.
- **TLS inspection**: decrypting and re-encrypting HTTPS traffic to inspect it.
- **PAC file**: a script that tells a browser which proxy to use for each address.
- **DLP**: data loss prevention, rules that stop sensitive data leaving.

## Lesson 3: SASE and SSE architectures

SASE and SSE are ways of delivering networking and security from the cloud, close to where users are.

### Key ideas
- **SSE is security service edge.** It bundles the security services: SWG, CASB and ZTNA, often with DLP and firewall features, delivered from a cloud provider.
- **SASE is secure access service edge.** It is SSE plus the networking: SD-WAN and the connection between sites, users and the cloud. The term was introduced by Gartner in 2019. Vendors define it differently, so ask what is actually included.
- **The idea is a distributed edge.** The provider runs points of presence (PoPs) around the world. A user connects to a nearby PoP, which applies policy and sends the traffic on to the internet, a cloud service or a private application.
- **It replaces backhauling.** Without it, a remote user's traffic goes to headquarters through a VPN, then out to the internet. With it, traffic goes straight to the nearest PoP, which is usually faster.
- **Policy is written once.** One set of rules applies in the office, at home and in a branch, because all of them connect to the same service.
- **Branches connect by SD-WAN or tunnels.** A branch edge device sends internet and cloud traffic to the nearest PoP, and uses private paths for traffic between sites if needed.
- **Trade-offs.** The provider becomes a dependency, a mix of vendors can leave gaps between services, and the data path and logs sit with a third party. Contract, data residency and outage plans matter.

### In practice
A company with 40 branches and 2,000 remote staff replaces a headquarters proxy and VPN concentrators. Offices connect through an SD-WAN edge to the nearest PoP. Laptops run an agent that sends web traffic to the SWG and private application traffic to ZTNA. Policies are written once against user groups.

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

### Key terms
- **SSE**: security service edge, a cloud bundle of SWG, CASB and ZTNA.
- **SASE**: secure access service edge, SSE combined with SD-WAN.
- **PoP**: point of presence, a provider location where traffic is processed.
- **Backhaul**: sending traffic to a central site before it goes to its destination.
- **Agent**: software on a device that sends its traffic to the service.

## Lesson 4: DNS security and egress control

Almost every connection starts with a DNS lookup, and malware needs a way out. DNS filtering and egress control use both facts.

### Key ideas
- **DNS filtering blocks bad names before the connection.** A filtering resolver refuses to answer, or returns a block page address, for domains known to host malware, phishing or command-and-control servers.
- **It is cheap and wide.** DNS filtering protects every device that uses the resolver, including ones that cannot run an agent. It sees the name, not the content, so it cannot judge a specific page on an allowed site.
- **Encrypted DNS can bypass it.** DNS over HTTPS (DoH) and DNS over TLS (DoT) hide queries from the network. If a device uses a public DoH service directly, your resolver is skipped. Managed devices should be set to use your service, and unmanaged DoT (TCP 853) can be blocked at the firewall.
- **DNSSEC is not filtering.** DNSSEC proves that an answer has not been altered. It does not say whether the domain is safe.
- **DNS can carry data out.** DNS tunnelling hides data in long or unusual lookups for a domain the attacker controls. Signs are very long names, many lookups to one domain, and unusual record types such as TXT.
- **Egress control limits what may leave.** Servers rarely need to reach the whole internet. A default-deny outbound rule with a short allow list stops many attacks from calling home, and exposes ones that try.
- **Egress control works at several layers.** Use firewall rules by port and address, a proxy for web traffic, and DNS rules by name. Layers cover each other's gaps.
- **Logging makes it useful.** Blocked and unusual lookups often show an infection first.

### In practice
Point internal clients at an internal resolver that forwards to a filtering service, and allow outbound DNS from only that resolver:

```text
ip access-list extended OUTBOUND-FROM-SERVERS
 permit udp host 10.10.0.53 any eq 53
 permit tcp host 10.10.0.53 any eq 53
 permit tcp 10.10.20.0 0.0.0.255 host 203.0.113.80 eq 443
 deny   ip any any log
```

Servers can now ask only the internal resolver for names, and reach one approved update server. Everything else is logged. Review the log after a week, add genuine needs and keep the rest blocked.

Test from a server that the block works:

```bash
nslookup blocked-test.example.net 10.10.0.53
curl -I https://www.example.com
```

The first should return a refusal or block address, and the second should fail unless you allowed it.

### Common mistakes
- Allowing any internal host to send DNS to any resolver on the internet.
- Blocking DoH by name only. Public DoH services share web ports and IP ranges with other services.
- Turning on default-deny egress for servers without first watching what they need.
- Treating DNSSEC as protection against malicious sites.
- Not logging DNS, so tunnelling goes unseen.

### Key terms
- **DNS filtering**: refusing to resolve names known to be harmful.
- **DoH and DoT**: DNS over HTTPS and DNS over TLS, encrypted forms of DNS.
- **DNS tunnelling**: hiding data in DNS queries to move it out of a network.
- **Egress control**: rules about what traffic may leave a network.
- **Default deny**: block everything except what is explicitly allowed.

## Lesson 5: Migrating a VPN user base

Moving thousands of users from a VPN to ZTNA is a change project more than a technical one. The goal is to move people in stages while the old VPN stays available.

### Key ideas
- **Start with an inventory.** List every application users reach over the VPN, its owner, the protocol and port, and who uses it. VPN logs show real use, which is often different from what people believe.
- **Group applications by difficulty.** Web applications move first. Applications that use fixed ports or server-initiated connections, such as some file shares, voice and old thick clients, need testing. Anything that needs full network access may stay on a VPN.
- **Run both in parallel.** Keep the VPN while ZTNA grows, so a problem can be reversed by moving a user back.
- **Move in waves.** Start with the IT team, then a pilot group in different roles and locations, then larger groups. Each wave has a start date, a success check and a rollback plan.
- **Decide the policy before the move.** Write who may reach which application, from which devices, with which authentication. Do not copy "VPN users to everything" into the new system.
- **Prepare devices and identity.** Deploy the agent or browser setup, check single sign-on and MFA, and confirm device posture reports correctly before users depend on it.
- **Communicate.** Tell users what changes, the date, how to get help and what to do if an application stops working. Prepare the help desk.
- **Measure.** Track connections, failed attempts, support tickets and the number of users still on the VPN. Retire the VPN only when use reaches zero and the owners agree.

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

Both should work from a laptop on home internet, with the VPN disconnected.

### Common mistakes
- Turning off the VPN before the logs show no remaining use.
- Moving everyone at once, with no way back.
- Skipping the application inventory and finding out in production.
- Forgetting a small group of administrators who need network-level access for emergencies.
- Leaving no break-glass access if the ZTNA service or identity provider is down.
- Not training the help desk.

### Key terms
- **Application inventory**: a list of applications, owners, protocols and users.
- **Wave**: a group of users moved together in a migration.
- **Pilot**: a small first group that tests a change.
- **Rollback**: returning to the previous setup if a change fails.
- **Break-glass access**: an emergency path that works when normal access is unavailable.

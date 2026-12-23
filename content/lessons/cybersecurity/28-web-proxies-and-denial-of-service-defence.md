# Module 28: Web Proxies and Denial-of-Service Defence

Most of an organisation's exposure to the internet passes through a few chokepoints: the proxy that staff browse through, and the reverse proxy or load balancer in front of its own websites. These are the places to filter, log and absorb trouble. This module explains what proxies do for security, how content filtering and egress control limit damage, where reverse proxies and web application firewalls sit, how denial-of-service attacks work and are absorbed, and how rate limiting, content delivery networks and a written plan keep services up. It is about defending services you run.

## Lesson 1: What proxies do for security

Imagine Lakeside Accounting, forty staff whose laptops each connect straight out to any website they like. When a laptop starts talking to a malicious server, nobody can say which laptop, when, or what it downloaded, because forty machines made forty independent connections and nothing recorded them in one place. A proxy fixes that by putting one go-between in the path. This lesson explains what a proxy is, the two directions it can face, how traffic reaches it, and what you gain and do not gain. By the end you should be able to read a proxy log line and say why a proxy alone is not a boundary.

### A go-between with a record

A **proxy** is a server that makes requests on behalf of someone else. One side talks to the proxy, and the proxy talks to the other side. The two sides never connect directly, so the proxy sees every request and every reply, and it can decide what to do with each: pass it on, block it, change it, or answer from a saved copy.

There are two directions. A **forward proxy** sits in front of users. When a Lakeside employee types a web address, the browser sends the request to the proxy at, say, 192.168.1.5, and the proxy fetches the page from the internet and returns it. A **reverse proxy** sits in front of servers: visitors to Lakeside's public website connect to the proxy, which passes the request to the real web server behind it. The later lessons in this module use both. In either direction, the party on the far side sees the proxy's address, not the real one. Outside web servers see only Lakeside's proxy, which hides the internal addressing plan.

### How traffic ends up at the proxy

An **explicit proxy** is one the client knows about: the browser is told to use it, either by a setting or by a policy pushed from the directory. The browser addresses its requests to the proxy. A **transparent proxy** intercepts traffic without client settings, usually because the firewall redirects web traffic to it. Transparent mode saves configuration work but is harder with encrypted traffic, because the client does not know it is talking to a middleman.

What matters for security is that traffic cannot simply go around. A proxy sees only what is sent through it. If a laptop's malware opens its own connection to a server on port 8443, the proxy never knows. The reliable design is to make the firewall allow only the proxy to reach the internet on web ports, so that every other route is closed. Then bypassing the proxy is not a choice available to software on the user's machine.

### What a proxy gives a defender

With all web traffic through one point, you get three benefits. The first is **central logging**: who requested what, when, and what the result was. That record is one of the best tools in an investigation, as the example below shows. The second is **policy enforcement**: the proxy can refuse categories of site or file types for everyone at once, which Lesson 2 covers. The third is **caching**: if the same update is requested by forty laptops, the proxy can fetch it once, which saves bandwidth.

A proxy is not a firewall, and it does not understand most attacks inside the traffic. HTTPS is the clearest limit: the proxy can see which site was requested, but the pages and uploads inside encrypted connections stay hidden unless the proxy is set up to decrypt them, a trade-off Lesson 2 discusses. Treat a proxy as a chokepoint with good records, not as protection on its own.

The logs also depend on the user being identified. If the proxy asks staff to sign in, using the directory, each log line carries a name, not just an address, and the answer to "who downloaded that file?" no longer depends on remembering which laptop had which address that day. Without sign-in, you have to match the address and time against DHCP records, which is possible but slower. Either way, agree how long logs are kept before you need them, because an investigation often starts weeks after the first request.

### The proxy as a target

A proxy concentrates both visibility and risk. If it fails, everyone's browsing stops, so it is a single point of failure that needs a plan, such as a second proxy. If an attacker takes it over, they see traffic from everybody. Patch it promptly, limit who can administer it, and never leave a forward proxy reachable from the internet: an **open proxy** will be found within hours and used by strangers to hide their activity, and the abuse will be traced to your address.

### In practice

- Read a Squid access log. Each line records, in order, the time, the response time, the client, the result and status code, the bytes sent, the method, the URL, the user name, the route to the server and the content type:

```text
1765904400.123 142 192.168.1.50 TCP_MISS/200 5120 GET http://example.test/update.bin - HIER_DIRECT/203.0.113.9 application/octet-stream
```

`TCP_MISS/200` means the proxy had no saved copy and the server answered successfully; the client was 192.168.1.50 and the file was a download.
- List what one machine has requested, most frequent first (field 7 is the URL):

```bash
grep ' 192.168.1.50 ' /var/log/squid/access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head
```

- Force browsing through the proxy by allowing only the proxy to reach the internet on ports 80 and 443 at the firewall.

### Common mistakes

- Setting a proxy but leaving the firewall open, so anything can bypass it.
- Not logging, or keeping logs too briefly to investigate an incident.
- Forgetting that the proxy sees only what it is sent: HTTPS content is hidden unless inspected.
- Leaving an open forward proxy reachable from the internet, which strangers will abuse.

### Key ideas

- A proxy is a go-between that sees and can control every request passing through it.
- A forward proxy fronts users; a reverse proxy fronts servers.
- Explicit proxies are configured on clients; transparent ones intercept traffic.
- Central logging, policy and caching are the benefits.
- A proxy only protects traffic that must pass through it, so the firewall must force that.
- A proxy is a high-value target and a single point of failure.

### Key terms

- **Forward proxy**: a proxy that fetches sites for internal users.
- **Reverse proxy**: a proxy that receives visitors for internal servers.
- **Transparent proxy**: one that intercepts traffic without client configuration.
- **Egress**: traffic leaving your network.

## Lesson 2: Content filtering and egress control

Back at Lakeside, an employee clicks a link in a convincing email and the page tries to download a program. A few seconds later, if the program runs, it will try to contact its operator across the internet to receive instructions. Two controls can stop this attack: one that refuses the first request, and one that refuses the second. Both are about what is allowed to leave the network, which defenders call egress. This lesson explains content filtering, egress control and their companions, DNS filtering and TLS inspection, and the costs of each.

### Filtering web requests

**Content filtering** makes the proxy allow or refuse a request according to a policy. The decision can use several things: the **category** of the site, such as gambling, adult content or known malware; its **reputation**, which a vendor scores from how the site has behaved; the exact domain or URL; or the type of file being downloaded, for instance blocking executable files from sites that are not on an approved list. Most organisations block users by category and reputation, and add specific domains when the security team learns of one.

A **block page** matters more than it seems. When a request is refused, the user should see why and whom to contact, otherwise they will assume the network is broken and look for a way round it. The block also produces a log entry. A workstation that triggers dozens of blocks for malware categories in a morning is telling you something, even though every request failed.

### Egress control and default deny

A user's laptop needs the web, but a server usually does not. A database server has no reason to browse; it needs its backups, its patches and perhaps one or two named partners. **Egress control** limits what internal systems may connect out to, and its strongest form is **default deny**: block everything, then allow only the specific destinations a system needs, such as the vendor's update address.

This matters because most attacks need to go outward at some point: to download a second stage of malware, to talk to the operator, or to send stolen data away. A server that cannot connect to arbitrary internet addresses turns many successful intrusions into stalled ones, and the failed outbound attempts become a sign something is wrong. Allow lists like this are stronger than block lists but take more upkeep, so many organisations use an allow list for servers and category blocking for staff.

A practical way to start is to watch before you block. Run the servers' outbound traffic in log-only mode for a few weeks and list the destinations they actually contact: the update service, the time server, the backup target. Those become the allow list, and anything surprising on the list is worth asking about before approving it. Turning on default deny without this step usually breaks patching or backups on the first night, and the team then loses its appetite for the control. Record who approved each allowed destination and why, so the list can be reviewed later and entries nobody needs any more can be removed.

### DNS filtering

Before a device connects to a name, it must look it up. **DNS filtering** blocks known-bad names at that step, by having the resolver refuse to answer or return a harmless address. It acts before any connection starts, covers every device that uses the resolver, including phones and printers that cannot take a proxy setting, and costs little. Its limit is that malware using a raw IP address or its own encrypted DNS never asks your resolver, which is another reason to close direct outbound paths at the firewall.

### Looking inside HTTPS

Most web traffic is encrypted, so a proxy can see the site name but not the content. **TLS inspection**, also called SSL inspection, answers this: the proxy ends the user's encrypted connection, reads and scans the content, and sets up a second encrypted connection to the site. For it to work without warnings, the proxy's own certificate authority must be trusted by every client.

It has real costs. The proxy now holds the decrypted passwords and messages of users, which raises privacy and legal questions, and it slows traffic. Some applications refuse the substitute certificate and break. A sensible policy exempts sensitive categories such as banking and health, tells staff plainly that inspection is on, and protects the proxy itself like a domain controller.

### In practice

- A Squid configuration that blocks a list of domains and allows only the internal network. Squid reads rules top to bottom and uses the first that matches, so the order matters, and the final `deny all` blocks anything not allowed:

```text
acl localnet src 192.168.1.0/24
acl blocked dstdomain "/etc/squid/blocked-domains.txt"
http_access deny blocked
http_access allow localnet
http_access deny all
```

- Check the syntax before applying, then ask the running proxy to reload its configuration:

```bash
sudo squid -k parse
sudo squid -k reconfigure
```

- Review blocked requests regularly. A workstation hitting many blocked malware categories needs a look, even if every request was stopped.

### Common mistakes

- Blocking only by category and never reviewing the logs.
- Applying TLS inspection to everything, including banking and healthcare sites, without a policy.
- Allowing servers unrestricted internet access.
- Treating a blocked request as the end of the story rather than a sign the host may be infected.

### Key ideas

- Content filtering allows or blocks requests by category, reputation, URL or file type.
- Egress control limits outbound connections; default deny is the strongest form.
- Servers rarely need general web access.
- DNS filtering blocks bad names before any connection.
- TLS inspection lets the proxy scan encrypted traffic but has privacy and technical costs.
- Blocked requests are evidence worth reading.

### Key terms

- **Content filter**: a control that allows or blocks web requests by policy.
- **Default deny**: block everything except what is explicitly allowed.
- **DNS filtering**: blocking bad domains at name resolution.
- **TLS inspection**: decrypting and scanning encrypted web traffic at a proxy.

## Lesson 3: Reverse proxies, load balancers and WAF placement

Lakeside now runs a client portal on a web server, and it is on the internet. If that server faces visitors directly, then everything wrong with it, an unpatched component, a slow request handler, a hole in the code, is exposed to the world. A reverse proxy takes the first hit instead. This lesson explains what a reverse proxy does, how load balancing and a web application firewall (WAF) join it, where each sits in the network, and how to introduce a WAF without breaking the site.

### What a reverse proxy does

A **reverse proxy** ends the visitor's connection and opens its own, separate connection to the real server, called the **backend**. To the outside world only the proxy's address exists. This gives you one place to do work that every web service needs. The proxy can terminate TLS, meaning it holds the certificate and handles encryption, so the backends need not. It can drop malformed requests before they reach fragile code, set limits on request size and time, and keep logs.

For this to protect anything, the backend must accept connections only from the proxy. If the backend's address is also reachable from the internet, an attacker who finds it skips the proxy and everything it does. The backend firewall should allow the proxy's address and nothing else.

### Load balancers and health checks

A **load balancer** spreads requests across several identical servers, so no single server carries the whole load. It also runs **health checks**: it requests a test page from each server every few seconds, and stops sending visitors to one that fails. That helps availability in general and matters for the next lesson, because spare capacity behind a balancer gives room to absorb a surge. Many products combine the reverse proxy and load balancer roles in one device or cloud service.

### What a WAF does and does not do

A **web application firewall** reads HTTP requests and replies, understanding them as web traffic rather than as packets. It looks for patterns of known attacks, such as attempts to inject database commands into a form field or to read files outside the web folder, and it can block the request or just record it. The OWASP Core Rule Set is a widely used open rule set that many WAFs can load.

A WAF lowers risk but does not repair a flaw. A site with a vulnerable search form is still vulnerable if an attacker finds a request the rules do not recognise. The right view is that the WAF buys time and blocks the commonplace attacks, while secure code and patching remain the real fix.

### Where everything sits

The usual arrangement follows the network zones from the segmentation module. Traffic from the internet meets a firewall, then the reverse proxy with its WAF, placed in a **DMZ**: a zone for systems exposed to the internet, kept separate from the internal network. Behind it, in an internal zone, are the application servers, and behind those, in a still more restricted zone, the database. Each step allows only the connections the next one needs, so a compromise of the proxy does not hand over the database.

### The client address problem

Because the proxy makes the connection to the backend, the backend sees the proxy's address on every request, and its logs become useless for tracing visitors. The proxy solves this by adding the real client address to a header such as `X-Forwarded-For`. The catch is that clients can send their own `X-Forwarded-For` header with any value. The backend must therefore trust the header only when it was set by your own proxy, and the proxy should overwrite whatever the client sent.

### Introducing a WAF safely

A WAF turned on in blocking mode on day one often blocks legitimate customers, because real applications send odd-looking but harmless requests. Start in **detection mode**, where it logs what it would have blocked. Review the log for a few weeks, tune out the false positives, then switch rules to blocking one group at a time. Keep a note of each rule you disable and why, since a rule switched off to fix a false alarm can hide a real gap, and review those notes when the application changes. When a new version of the site is released, rerun the detection-mode check on it, because new forms and new request shapes are the usual source of fresh false alarms. A WAF kept in step with the application stays useful; one nobody maintains is eventually switched off. Keep the rule set updated too, as new attack patterns appear regularly.

### In practice

- A minimal nginx reverse proxy that limits request body size and passes the client address. Setting the header from `$remote_addr` replaces any value the client supplied, rather than trusting it:

```nginx
server {
    listen 443 ssl;
    server_name www.example.test;
    client_max_body_size 1m;

    location / {
        proxy_pass http://10.0.2.10:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

A real configuration also needs `ssl_certificate` and `ssl_certificate_key` lines.
- Test the configuration, and reload only if the test passes:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

- Make sure the backend firewall allows only the proxy's address to reach port 8080.

### Common mistakes

- Leaving the backend reachable directly, so attackers skip the WAF.
- Enabling every WAF rule in blocking mode on day one and breaking the site.
- Logging the proxy's address in the app and losing the real client address.
- Trusting `X-Forwarded-For` from the internet.

### Key ideas

- A reverse proxy is the only public face of a service and terminates TLS and filters requests.
- Backends must accept connections only from the proxy.
- A load balancer spreads traffic and uses health checks to drop failed servers.
- A WAF blocks common web attack patterns but does not fix flawed code.
- Place the proxy and WAF in a DMZ, with applications and databases in deeper zones.
- Trust forwarded client addresses only from your own proxy, and start a WAF in detection mode.

### Key terms

- **Reverse proxy**: a proxy in front of servers that handles visitors.
- **Load balancer**: a system that spreads requests across servers.
- **WAF**: a firewall that understands HTTP and blocks web attack patterns.
- **DMZ**: a network zone for systems exposed to the internet.

## Lesson 4: How denial-of-service attacks work and are absorbed

Security has three goals: confidentiality, integrity and availability. Most attacks go after the first two, stealing or changing data. A denial-of-service attack goes after the third. The attacker does not want anything on Lakeside's portal; they want it unavailable, perhaps because they are being paid by a competitor, or want a ransom, or are using the noise to hide something else. To defend against it you must know what is actually being exhausted, because the answer decides which defence works. This lesson sorts attacks by what they use up, and explains how defenders absorb them.

### One server, or many

A **denial-of-service (DoS)** attack makes a service unavailable by overloading it or breaking it. When the traffic comes from one source, you can block that source. A **distributed denial of service (DDoS)** comes from thousands of sources at once, often a **botnet**, a network of compromised devices, such as home routers and cameras with default passwords, controlled by one attacker. Blocking addresses one at a time cannot keep up, so the defence has to be built differently. Attackers also rent botnets by the hour from criminal services, so the person behind an attack does not need technical skill, only a small payment, and a small organisation can be targeted as easily as a large one.

### What gets exhausted

Think of the service as a shop. An attacker can block the road to it, fill the shop's door queue, or keep the assistants busy with pointless questions. Each corresponds to a class of attack.

**Volumetric attacks** fill the road: they send so much traffic that your internet link is full and real visitors cannot get through. They are measured in bits per second. A small organisation cannot beat them by itself, since the link between it and its provider is the limit, and a faster server behind a full link changes nothing.

**Protocol attacks** fill the queue: they use up the state that network devices keep. The classic is the **SYN flood**. A TCP connection begins with a three-step handshake. The client sends a SYN, the server replies and waits, and the client completes it. In a SYN flood, the attacker sends masses of first steps with no intention of finishing. The server holds a half-open entry for each, until its table is full and genuine clients are turned away.

**Application-layer attacks** keep the assistants busy. They send requests that look legitimate but are expensive to answer: a search that scans a large database, a report that takes seconds to build, repeated login attempts. They need far less traffic than a flood, and the requests resemble real users, so they are the hardest to tell apart.

### Amplification

In an **amplification** attack, the attacker does not send the traffic directly. They send small requests to many third-party servers, such as open DNS resolvers or misconfigured NTP servers, with the **source address forged** to be the victim's. Each server replies with a much larger answer, to the victim. The attacker spent little, the victim receives a flood, and it looks like it came from respectable servers. Your part in preventing it is not to run an open resolver, and to filter packets leaving your network whose source address does not belong to you, so your own network cannot be used to forge.

### Watch what else is happening

A DoS attack is sometimes cover. While your team deals with the outage, the attacker tries something quieter, so keep watching logins, changes and data movement during an incident. Some attackers also send a message demanding payment to stop; the team's plan should say in advance who handles that and that the answer is not to pay without advice. Another reason for caution is that the first message may be a bluff: an attacker can claim to have a large botnet while sending little traffic. Treat claims as unverified until your own monitoring shows what is really arriving, and pass the message to the incident lead rather than answering it.

### How attacks are absorbed

You cannot defeat a flood bigger than your link, so you move it somewhere with more capacity. Your internet provider or a DDoS protection service can **scrub** traffic: it takes it in on its much larger network, discards the attack and passes the clean remainder. Content delivery networks and **anycast** routing spread the load across many locations, so no single site is overwhelmed, and caching answers common requests without troubling your servers. Understanding normal traffic is a prerequisite. Without a baseline, you cannot say whether a surge is customers or an attack.

### In practice

- Spot a SYN flood on a Linux server by counting half-open connections, those in the `SYN-RECV` state. A normal server has few; thousands is a flood:

```bash
ss -tn state syn-recv | wc -l
```

- Check that SYN cookies are enabled. With cookies, the kernel can answer a SYN without storing state for it, so the table does not fill. A value of `1` means they are on:

```bash
sysctl net.ipv4.tcp_syncookies
```

- During a slowdown, look at the most-requested paths in the web log. Many addresses hammering one expensive URL suggests an application-layer attack:

```bash
awk '{print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head
```

- Record normal request rates and bandwidth in advance, so you can compare.

### Common mistakes

- Assuming a bigger server solves a volumetric attack on the link.
- Blocking source addresses one by one during a DDoS.
- Running an open DNS resolver or NTP server that can be used in amplification.
- Having no contact route to your ISP or protection provider until the attack is already happening.

### Key ideas

- A DoS attack targets availability; a DDoS comes from many sources, often a botnet.
- Volumetric attacks fill the link, protocol attacks exhaust device state, application attacks use expensive requests.
- A SYN flood leaves many half-open connections.
- Amplification uses forged source addresses and third-party servers.
- Absorb attacks with provider scrubbing, anycast and caching, and know your normal traffic.
- Keep watching the rest of the estate during an attack.

### Key terms

- **DoS / DDoS**: an attack that makes a service unavailable, from one or many sources.
- **Botnet**: a network of compromised devices controlled by an attacker.
- **SYN flood**: exhausting connection state with unfinished handshakes.
- **Amplification**: using a third-party server to turn a small request into a large reply.

## Lesson 5: Rate limiting, CDNs and a response plan

Preparation decides how an attack goes. If Lakeside's portal is attacked at nine on a Monday and nobody knows who to call, the outage is long even when the technical defence is good. This lesson covers the controls that keep a service up, and the written plan that guides the team. You should leave able to set a rate limit, explain how a content delivery network protects an origin, and draft a one-page runbook.

### Rate limiting

**Rate limiting** caps how many requests one client may make in a period of time. A person fills in a login form a few times a minute; a script guessing passwords, or a flood against an expensive search, makes hundreds. A limit stops the second without disturbing the first. It protects login pages, search and APIs from floods and from password guessing alike.

Choose carefully what the limit counts by. The client address is the simplest, but many staff behind one office address look like a single client, so too tight a limit blocks a whole branch. An account name or API key is often fairer. When a client exceeds the limit, return a clear answer. The standard HTTP status is **429 Too Many Requests**, optionally with a `Retry-After` header saying how long to wait, so that well-behaved software slows down rather than retrying at once.

### Content delivery networks

A **content delivery network (CDN)** is a global set of servers that sits between visitors and your **origin**, the real server. Visitors connect to the nearest CDN location, which serves saved copies of pages and images and only contacts the origin for what it does not have. Because the CDN network is huge, it absorbs enormous traffic, and the origin's real address stays hidden. Many CDNs also include a WAF and DDoS protection.

One condition makes all of this real: **lock the origin down** so it accepts connections only from the CDN. If an attacker learns the origin's address, through an old DNS record or a leaked email header, they can send traffic straight to it and skip everything the CDN does. Restrict the origin firewall to the CDN's published address ranges and keep the list current from the provider's documentation.

### Other controls that help

Several simple measures add resilience. **Caching** expensive pages means thousands of requests cost one computation. **Timeouts** stop slow or stalled connections holding resources open forever, which defeats attacks that trickle data. **Autoscaling**, adding servers automatically under load, helps if the budget allows, though an attack can also run up the bill, so set a spending alert. A plain **static fallback page** that can be served when the application is overwhelmed keeps customers informed. None of these stops a large flood on its own, but each makes the same traffic cost less, so each one moves the point at which the service fails further away.

Be careful with autoscaling in particular. A service that scales without limit under attack keeps answering, but the cost can arrive with the next bill, which is itself a form of damage. Set a maximum number of servers and a billing alert, so a person decides when to go beyond them.

Do not forget the dependencies. A service that stays up but cannot reach its login provider, payment gateway or DNS is still down for users. List the outside services each application needs, and ask for each what happens if it is slow or unreachable, so the plan covers them as well as your own servers.

### The response plan

A plan written in advance says: how an attack is recognised, who declares an incident, who phones the internet provider or protection service, which non-essential features can be switched off to save capacity, how customers will be told, and who makes the decisions. The incident is a business decision as well as a network one: someone must decide what the company can live without while it lasts.

Test the plan. A **tabletop exercise**, where the team talks through a made-up attack, finds out of date phone numbers and missing permissions cheaply. Keep a copy that does not depend on the affected network, such as a printed page or a phone note, because during an attack the shared drive may be unreachable. After any incident, record what worked, what did not and who will fix it. Never test your defences by flooding systems you do not own, or live production without agreement; use approved load testing in a test environment.

### In practice

- A rate limit on a login path in nginx: five requests a second per client address, with a burst of ten extra requests allowed through without delay, and a 429 status for the rest. The `limit_req_zone` line must sit in the `http` block; the rest goes in the `server` or `location` block. nginx rejects excess requests with 503 unless you set the status:

```nginx
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/s;

location /login {
    limit_req zone=login burst=10 nodelay;
    limit_req_status 429;
    proxy_pass http://10.0.2.10:8080;
}
```

- Restrict the origin to the CDN's address ranges at the firewall.
- Write a one-page runbook with the contacts of your ISP or provider, the escalation path and the first three checks: is it traffic, is it a dependency, did something change?
- During an incident, keep a time-stamped log of actions so the review afterwards is accurate.

### Common mistakes

- Setting rate limits so tight that real users, or many users behind one office address, are blocked.
- Putting a CDN in front but leaving the origin open.
- Writing a plan nobody has read, with out-of-date phone numbers.
- Treating a DoS as only a network problem when the business needs to decide what to keep running.

### Key ideas

- Rate limiting caps requests per client and answers with 429 Too Many Requests.
- A CDN absorbs traffic and hides the origin, but only if the origin accepts traffic from the CDN alone.
- Caching, timeouts, autoscaling and a static fallback page add resilience.
- A response plan names who decides, who calls the provider and what can be switched off.
- Test the plan in a tabletop exercise and keep an offline copy.
- Test defences only on systems you own, in a test environment.

### Key terms

- **Rate limiting**: capping how fast a client can make requests.
- **CDN**: a network that caches and serves content close to users and absorbs traffic.
- **Origin**: the real server behind a CDN or proxy.
- **Runbook**: a written procedure for responding to a known situation.

# Module 28: Web Proxies and Denial-of-Service Defence

Most of an organisation's exposure to the internet passes through a few chokepoints: the proxy that staff browse through, and the reverse proxy or load balancer in front of its own websites. These are the places to filter, log and absorb trouble. This module explains what proxies do for security, how content filtering and egress control limit damage, where reverse proxies and web application firewalls sit, how denial-of-service attacks work and are absorbed, and how rate limiting, content delivery networks and a written plan keep services up. It is about defending services you run.

## Lesson 1: What proxies do for security

Imagine a company of eighty people, Contoso Legal, where every laptop connects straight to the internet. When someone's laptop is infected, the security team has no single place to look. Each laptop reached out on its own, each leaves different traces, and nothing records what it downloaded last Tuesday. A proxy fixes this by putting one controlled point between users and the internet. By the end of this lesson you should be able to explain what a forward and a reverse proxy are, what a proxy can and cannot do for security, and how to read a proxy log when you investigate a machine.

### The idea of a go-between

A **proxy** is a program that sits in the middle of a conversation. One side talks to the proxy, and the proxy talks to the other side on its behalf. Because it relays every request, it can do things neither side can: record it, change it, refuse it or answer it from memory. Everything else in this module builds on that one fact.

There are two kinds, named for which side they protect. A **forward proxy** sits in front of users. A staff browser asks the proxy for `http://example.test/report`, and the proxy fetches the page and hands it back. The website sees the request come from the proxy, not from the laptop. A **reverse proxy** sits in front of servers. Visitors think they are talking to the website, but they are talking to the proxy, which passes each request to a real server behind it. The visitor never learns that server's address. Lessons 3 to 5 deal with the reverse kind. This lesson and the next are about forward proxies.

### How clients end up using a proxy

With an **explicit proxy**, the browser is told the proxy's address, usually by a company policy, so that it sends requests to the proxy deliberately. With a **transparent proxy**, the client is not configured at all. A firewall or router quietly redirects web traffic to the proxy as it passes. Transparent proxies are easier to roll out and harder to troubleshoot, because users do not know the proxy exists and HTTPS traffic cannot simply be redirected without extra work. Whichever you choose, write down which one you use, because the answer changes what an error message means: a user who gets a proxy error without ever having heard of a proxy will phone the help desk.

### What a proxy gives a defender

Because all web traffic passes through one point, the proxy provides several benefits at once. The first is **central logging**: a record of who requested what, when, and what happened. This is often the best evidence available when you investigate a suspect machine. The second is **policy enforcement**: block categories of sites, block downloads of risky file types, or demand a login before browsing. The third is **caching**: the proxy keeps copies of popular files, so the tenth person who downloads a software update gets it from the proxy instead of the internet. A fourth is **hiding the internal network**: outside servers see only the proxy's address, not the addresses of laptops.

### What a proxy cannot do

A proxy is not a firewall, and the difference is easy to forget. It only sees traffic that is sent to it. A piece of malware that opens its own connection to the internet on some other port never touches the proxy, and the proxy's rules do nothing. The fix is in the network: configure the firewall so that **only the proxy** may reach the internet on web ports, and block everything else leaving the user network. Then bypassing the proxy simply fails.

HTTPS also limits what a proxy sees. For an encrypted connection, an ordinary proxy sees the name of the site (it must, to connect) but not the pages, files or form data. Lesson 2 covers the option of decrypting.

Finally, a proxy is itself a high-value target and a single point of failure. If it is down, everyone's browsing stops. If an attacker controls it, they see everyone's web traffic. Patch it promptly, limit who can administer it, send its logs elsewhere and plan for what staff do if it fails.

### Reading a proxy log

Take the Squid proxy, a widely used open-source forward proxy. Each request appears as one line in its access log. The following line shows a download by the laptop at 192.168.1.50:

```text
1765904400.123 142 192.168.1.50 TCP_MISS/200 5120 GET http://example.test/update.bin - HIER_DIRECT/203.0.113.9 application/octet-stream
```

Read left to right. `1765904400.123` is the time in Unix seconds. `142` is how many milliseconds the request took. `192.168.1.50` is the client. `TCP_MISS/200` says the proxy did not have a cached copy (a miss) and the website answered with status 200, "OK". `5120` is the number of bytes returned. `GET` is the method, followed by the URL. `HIER_DIRECT/203.0.113.9` shows the proxy went directly to that server address, and `application/octet-stream` is the type of content, here a generic binary file. A laptop downloading an unknown binary at a strange hour is exactly the kind of detail that starts an investigation.

### In practice

Contoso's analyst suspects one laptop. To see which addresses it requested most, she searches the Squid log for its address, extracts the URL field and counts how often each appears:

```bash
grep ' 192.168.1.50 ' /var/log/squid/access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head
```

`grep` keeps lines containing the client address. `awk '{print $7}'` prints the seventh field, which is the URL. `sort | uniq -c` counts identical URLs, `sort -rn` puts the biggest counts first and `head` shows the top ten. A single address requested hundreds of times at regular intervals is often malware contacting its controller, a pattern called **beaconing**.

To make the proxy hard to bypass, the firewall rule allows web ports (80 and 443) from the proxy server's address to the internet and denies them from user networks. Browsers must then use the proxy, because nothing else works.

### Common mistakes

- Setting a proxy but leaving the firewall open, so anything can bypass it.
- Not logging, or keeping logs too briefly to investigate an incident.
- Forgetting that the proxy sees only what it is sent: HTTPS content is hidden unless inspected.
- Leaving an open forward proxy reachable from the internet, which strangers will abuse.

### Key ideas

- A forward proxy fetches sites for internal users. A reverse proxy receives visitors for internal servers.
- Explicit proxies are configured on clients. Transparent proxies intercept traffic on the network.
- A single point gives central logs, policy, caching and a hidden internal address range.
- A proxy sees only what is sent through it, so the firewall must force traffic to use it.
- Treat the proxy as a critical, patched, monitored system.

### Key terms

- **Forward proxy**: a proxy that fetches sites for internal users.
- **Reverse proxy**: a proxy that receives visitors for internal servers.
- **Transparent proxy**: one that intercepts traffic without client configuration.
- **Egress**: traffic leaving your network.
- **Beaconing**: regular, repeated connections from malware to its controller.

## Lesson 2: Content filtering and egress control

The previous lesson put a proxy between Contoso Legal's staff and the internet. A proxy that merely records traffic is a camera. This lesson turns it into a gate. Filtering what leaves the network stops a surprising amount of harm: staff reaching malicious sites, and malware, once on a machine, reaching its controller for instructions. By the end you should be able to describe the main filtering methods, explain default deny for servers, weigh the costs of inspecting encrypted traffic and write a basic Squid rule set.

### Filtering web requests

**Content filtering** is the practice of deciding, for each request, whether to allow it. It can decide by several properties. **Category**: a vendor classifies millions of sites as news, gambling, malware and so on, and you block whole categories. **Reputation**: a score based on how new, rare or abused a site is. **URL or domain**: you block or allow specific names. **File type**: you may allow web pages but refuse executable downloads.

Filtering by category and reputation is a bet that most harmful sites are known. It will not catch a brand-new phishing site, so it reduces risk and does not remove it. That is why the logs matter: a blocked request tells you something even though it failed.

### Egress control

**Egress** means traffic leaving your network. Users are not the only ones who send traffic out. Servers do too, and the strictest rule for them is **default deny**: a server may connect only to the destinations it needs, and everything else is blocked. A database server might need only the update repository and the backup service.

This matters because many attacks happen in two steps. An attacker gets a small foothold, then downloads the real tool from the internet. If the server cannot browse the internet, the second step fails. Servers rarely need to reach arbitrary websites, so blocking that is cheap and very effective. The same rule also prevents a compromised server from sending stolen data to an outside address. Building the allow list takes some observation. Run the server for a few weeks with logging on, list every outside destination it contacts, decide which are legitimate (the operating system's update service, the backup provider) and write rules for those only. The first time a server tries to reach something not on the list, you learn either that the list is incomplete or that something is wrong, and both are worth knowing.

Allow lists, which name what is permitted, are stronger than block lists, which name what is forbidden, because the internet always contains new bad sites. They are also harder to maintain, since every new need needs an entry. A common compromise is an allow list for servers and category blocking for ordinary users.

### Filtering at the DNS lookup

Before a laptop can connect to `bad.example`, it must ask a DNS server for the site's address. **DNS filtering** makes the DNS server refuse or redirect lookups for known-bad names. It happens before any connection, it is cheap and it covers every device that uses that resolver, including ones that never use the proxy, such as phones and printers. It can be bypassed by a device that uses a different DNS server or connects by IP address, so it complements the proxy and the firewall and does not replace them.

### Looking inside HTTPS

Most web traffic is encrypted, and so malicious downloads inside HTTPS are invisible to an ordinary proxy. **TLS inspection**, also called SSL inspection, solves this: the proxy ends the user's encrypted connection, reads the traffic, scans it, then opens a new encrypted connection to the website. For this to work, the laptop must trust a certificate belonging to the proxy, which is installed on managed devices by policy.

The benefits are real, but so are the costs. The proxy now sees passwords, health information and banking details in clear text, which raises privacy and legal questions. It uses processing power. It can break applications that check certificates strictly. For these reasons most policies exempt sensitive categories such as banking and healthcare and state the rules in writing. Decide deliberately which traffic to inspect.

### Telling users and learning from blocks

A good filter shows a **block page** that explains what was blocked and whom to ask for a review, so staff do not think the internet is broken. Filters sometimes block a legitimate site, and a clear route to ask for a review keeps people from looking for ways round the control, such as personal phones or tunnels. Behind the page, the blocked-request log is an early warning. One workstation that triggers dozens of blocks against malware categories in an hour deserves a look even though every request was stopped, because something on it is trying.

### In practice

Contoso's Squid configuration blocks a list of domains and allows only the internal network. Squid evaluates rules from top to bottom and uses the first line that matches, so order matters:

```text
acl localnet src 192.168.1.0/24
acl blocked dstdomain "/etc/squid/blocked-domains.txt"
http_access deny blocked
http_access allow localnet
http_access deny all
```

The first line defines `localnet` as the internal address range. The second defines `blocked` as the domains listed in a file. Requests to blocked domains are denied first, then anything from the internal range is allowed, and everything else is denied. If `allow localnet` came first, blocked sites would be reachable from the internal network.

Before applying a change, test the file and reload:

```bash
sudo squid -k parse
sudo squid -k reconfigure
```

`-k parse` checks the configuration for errors without applying it, and `-k reconfigure` makes the running proxy reload it.

### Common mistakes

- Blocking only by category and never reviewing the logs.
- Applying TLS inspection to everything, including banking and healthcare sites, without a policy.
- Allowing servers unrestricted internet access.
- Treating a blocked request as the end of the story rather than a sign the host may be infected.

### Key ideas

- Content filtering allows or blocks requests by category, reputation, name or file type. It lowers risk but cannot know every bad site.
- Egress control with default deny stops servers downloading a second stage or sending out stolen data.
- DNS filtering stops bad lookups for every device using the resolver.
- TLS inspection sees encrypted traffic at the cost of privacy, performance and compatibility, so exempt sensitive categories.
- Blocked requests are a signal worth reviewing.

### Key terms

- **Content filter**: a control that allows or blocks web requests by policy.
- **Default deny**: block everything except what is explicitly allowed.
- **DNS filtering**: blocking bad domains at name resolution.
- **TLS inspection**: decrypting and scanning encrypted web traffic at a proxy.

## Lesson 3: Reverse proxies, load balancers and WAF placement

Contoso Legal has a client portal where customers upload documents. The portal server runs an application written by a contractor. If that server faces the internet directly, every attacker on earth can talk to it, and a flaw in the application or the web server software is reachable from anywhere. A reverse proxy takes the first hit. By the end of this lesson you should be able to explain what a reverse proxy, a load balancer and a web application firewall each do, where they sit on a network, and how to configure and check a simple reverse proxy.

### What a reverse proxy does

Where a forward proxy protects users, a **reverse proxy** protects servers. A visitor's browser connects to the proxy and finishes its encrypted connection there. The proxy then opens a separate connection to the real server, called the **backend**, passes the request on and returns the answer. Only the proxy's address is public. The backend can sit on a private address that the internet cannot reach.

This one change gives defenders three things. The proxy can refuse malformed or oversized requests before they reach the application. The backend's software versions and address stay hidden. And the proxy gives you one place to install the certificate, set security headers and record every request.

### Load balancers

A **load balancer** is a reverse proxy that spreads requests across several identical servers. It uses **health checks**, small test requests to each server, and removes any server that stops answering properly. The security benefit is availability: a failed server drops out without visitors noticing, and the extra servers give room to absorb a surge, whether of customers or of attack traffic. Many products act as both reverse proxy and load balancer. In Contoso's case two copies of the portal run behind one balancer, so the firm can also patch one server at a time without taking the service down, which means security updates are applied sooner instead of waiting for a quiet weekend.

### The web application firewall

A **web application firewall** (WAF) understands HTTP. An ordinary network firewall decides by address and port, so it cannot tell a normal search from one carrying an injection attempt, where an attacker puts database commands into a form field. A WAF reads the request and compares it against rules for such patterns. The OWASP Core Rule Set is a widely used open collection of such rules. When a rule matches, the WAF can block the request or only log it.

A WAF reduces risk but does not fix flawed code. It will not catch every attack, and it adds false positives, where legitimate requests are blocked. Treat it as one layer next to secure development and patching, not a substitute for them. For that reason, start a WAF in **detection mode**, where it logs matches without blocking. Review the log, tune out the false positives and only then switch rules to blocking.

### Where the pieces sit

Contoso's layout follows a common pattern. From the outside in: the internet, a firewall, then the reverse proxy with the WAF in a **DMZ**, a network zone for systems exposed to the internet. Behind it come the application servers in an internal zone, then the database in a more restricted zone. Each step inward has its own firewall rule, and the key rule is that the backend accepts connections only from the proxy. If it also accepted connections from anywhere, an attacker who finds its address would skip the proxy and the WAF.

### Passing the visitor's address along

The backend sees every connection as coming from the proxy. Unless told otherwise, the application's logs then show the proxy's address for every visitor, which makes investigation and rate limiting useless. The fix is for the proxy to add the real address in a header, conventionally `X-Forwarded-For`. The catch: a header is just text, and a client can send its own. The backend must trust the header only when it was set by your own proxy, so the proxy should overwrite whatever the client sent instead of appending to it.

### Encryption on both sides

Ending TLS on the proxy lets you control its protocol versions and certificate in one place. Then decide what happens on the inside. Traffic from proxy to backend can stay plain over a protected network, which is simpler. For sensitive data, such as client documents, re-encrypt it, so it is not readable to anyone who gains a foothold on the internal network. The cost is a little more processing and a certificate to manage on each backend. A reasonable rule is to re-encrypt whenever the data would matter if someone read it, and to choose a current TLS version and remove old protocol versions and weak ciphers, which the proxy lets you do once instead of on every server.

### In practice

A minimal nginx reverse proxy for the portal:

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

`listen 443 ssl` accepts HTTPS. `client_max_body_size 1m` rejects bodies over one megabyte, which is a simple defence against oversized uploads (raise it on an upload page). `proxy_pass` names the backend. `proxy_set_header Host $host` passes along the name the visitor asked for. `proxy_set_header X-Forwarded-For $remote_addr` sets the header to the real connecting address and discards any forged value. A real configuration also needs the certificate settings, which are omitted here.

Always check the configuration before reloading, and make sure the backend firewall allows port 8080 only from the proxy:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

`nginx -t` tests the configuration. `&&` means the reload happens only if the test passes.

### Common mistakes

- Leaving the backend reachable directly, so attackers skip the WAF.
- Enabling every WAF rule in blocking mode on day one and breaking the site.
- Logging the proxy's address in the app and losing the real client address.
- Trusting `X-Forwarded-For` from the internet.

### Key ideas

- A reverse proxy ends the visitor's connection and talks to hidden backends.
- A load balancer spreads requests, removes failed servers and adds capacity.
- A WAF inspects HTTP for attack patterns. Start in detection mode, tune, then block. It does not replace secure code.
- Place the proxy in a DMZ and make the backend accept only the proxy.
- Pass the real client address in a header the backend trusts only from your own proxy.

### Key terms

- **Reverse proxy**: a proxy in front of servers that handles visitors.
- **Load balancer**: a system that spreads requests across servers.
- **WAF**: a firewall that understands HTTP and blocks web attack patterns.
- **DMZ**: a network zone for systems exposed to the internet.
- **Backend**: the real server behind a proxy.

## Lesson 4: How denial-of-service attacks work and are absorbed

On a Monday morning, Contoso's client portal becomes very slow, then stops answering. Staff cannot tell whether it is a fault, a surge of customers or an attack. Security rests on three goals: confidentiality (only the right people read data), integrity (data is not altered) and availability (the service works when needed). A **denial-of-service** (DoS) attack goes after the third. It does not steal anything: it tries to make the service unusable. Defenders need to know the types, because each needs a different defence. By the end of this lesson you should be able to name the main attack types, recognise their signs and describe how an attack is absorbed.

### One source or many

A DoS attack from one machine is easy to stop: block its address. A **distributed denial of service**, DDoS, comes from thousands of sources at once, frequently a **botnet**, a network of compromised devices such as home routers and cameras controlled by an attacker. Blocking one address achieves nothing, because the next thousand continue. MITRE ATT&CK lists this under Network Denial of Service, technique T1498. Some botnets are rented out by the hour, so the person ordering an attack needs no technical skill, which explains why small organisations are attacked too. Each device in the botnet sends what looks like an ordinary request, so there is no single address to block and no signature that identifies the whole attack.

### Volumetric attacks

A **volumetric attack** tries to fill the target's internet connection. If Contoso has a 1 Gbit/s link and the attacker sends 10 Gbit/s, legitimate visitors cannot get through, and nothing the server does can help because the link is full before traffic reaches it. Volume is measured in bits per second. A small organisation cannot out-bandwidth such an attack alone, which is why the defence is upstream help (below). The cheap and obvious reaction, buying a bigger server, does nothing: the saturated link is between the internet and your building, so the extra power is never reached. The same attack also hurts everything else on that link, such as staff email and phone calls over the internet, not just the website.

### Protocol attacks

A **protocol attack** exhausts the state that network devices keep. The classic case is a **SYN flood**. A TCP connection begins with a three-step handshake: the client sends SYN, the server replies SYN-ACK and keeps a record of the half-open connection, and the client finishes with ACK. In a SYN flood, the attacker sends huge numbers of SYN packets, often with forged source addresses, and never completes the handshake. The server's table of half-open connections fills, and real clients are refused. Firewalls and load balancers have similar tables and can be exhausted the same way.

### Application-layer attacks

An **application-layer attack** sends requests that look legitimate but are expensive to answer: thousands of searches that each query a large database, or login attempts that each compute a password hash. These need far less traffic than a volumetric flood, and they are hard to tell from real users because each request is valid on its own. The signs are in the application: one expensive path being requested far more than usual, from many addresses. Note also that a very slow attack can be effective. Some tools open many connections and send a few bytes every few seconds, holding the server's connection limit hostage with almost no bandwidth, and only the server's own connection counts reveal them.

### Amplification

In an **amplification** attack, the attacker sends a small request to a third-party server with a **spoofed** source address, one forged to be the victim's. The server answers the victim, and the reply is much larger than the request. Misconfigured DNS resolvers and NTP time servers that answer anyone have been used this way. Two defences are in your hands. Do not run open resolvers or other servers that answer the whole internet unless that is their purpose. And filter spoofed source addresses at your network edge, so packets leaving your network with an address that is not yours are dropped (the practice is described in RFC 2827, network ingress filtering).

### Why attackers do it

Some attackers want revenge or a political statement. Some demand payment to stop, and the safest policy is to treat that demand as a crime to report and not a bill to pay, because paying marks you as a customer for the next attack. Others use the outage as a **smokescreen**, drawing attention to the network while they break in elsewhere. During any attack, keep watching other systems, such as the authentication logs and the databases, for unusual activity, and make sure the people handling the attack are not the only ones watching the rest of the estate.

### How attacks are absorbed

You cannot out-fight a large attack with your own link, so you spread it across capacity bigger than the attack. Your internet provider or a DDoS protection service can **scrub** traffic: it sits upstream, drops the attack traffic and passes on the clean remainder. Content delivery networks use **anycast**, a technique in which one address is announced from many locations, so each location only takes a fraction of the traffic. **Caching** answers repeated requests without bothering your servers. Lesson 5 covers the controls you run yourself.

### Know normal first

Everything depends on a baseline. If Contoso knows that the portal usually receives about forty requests per second, then a thousand is obvious. Without that number, nobody can tell a surge of customers after a news story from an attack. Record normal traffic, response times and connection counts, and alert on large changes. Include the daily and weekly pattern, because a portal for a law firm is busy on weekday mornings and quiet at night, so a surge at three o'clock on Sunday morning is suspicious even if its total size is small. Keep a few weeks of history so that month-end peaks and known events are part of what counts as normal.

### In practice

During the Monday slowdown, an administrator checks whether the server is being hit by a SYN flood by counting half-open connections:

```bash
ss -tn -H state syn-recv | wc -l
```

`ss` shows sockets, `-t` selects TCP, `-n` skips name lookups and `state syn-recv` shows connections in the half-open state. `-H` leaves out the header line, so `wc -l` counts only connections. A count in the thousands on a server that normally has a handful is a sign of a SYN flood.

Check whether SYN cookies are on. They let the kernel answer a SYN without storing state until the handshake completes, so a flood cannot fill the table:

```bash
sysctl net.ipv4.tcp_syncookies
```

A value of `1` means the kernel sends SYN cookies when its queue of half-open connections overflows, which is the usual default, and `2` means it always does. Then look at what the web server is being asked for. This counts requests per path in an nginx log (the seventh field is the path):

```bash
awk '{print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head
```

If thousands of requests from many addresses hit one search URL, the attack is at the application layer, and a rate limit on that path is the right defence.

### Common mistakes

- Assuming a bigger server solves a volumetric attack on the link.
- Blocking source addresses one by one during a DDoS.
- Running an open DNS resolver or NTP server that can be used in amplification.
- Having no contact route to your ISP or protection provider until the attack is already happening.

### Key ideas

- A DoS attack targets availability. DDoS uses many sources, often a botnet, so blocking single addresses fails.
- Volumetric attacks fill the link, protocol attacks like SYN floods exhaust state and application attacks send costly valid-looking requests.
- Amplification uses spoofed requests to open servers. Do not run open resolvers and filter spoofed addresses.
- Absorb attacks with upstream scrubbing, anycast networks and caching.
- A baseline of normal traffic is needed to recognise an attack.

### Key terms

- **DoS / DDoS**: an attack that makes a service unavailable, from one or many sources.
- **Botnet**: a network of compromised devices controlled by an attacker.
- **SYN flood**: exhausting connection state with unfinished handshakes.
- **Amplification**: using a third-party server to turn a small request into a large reply.
- **Scrubbing**: filtering attack traffic upstream and passing on the clean traffic.

## Lesson 5: Rate limiting, CDNs and a response plan

The Monday attack on Contoso's portal ended after two hours. The review found three things: nobody had the provider's emergency number, anyone could request the search page unlimited times a second, and the real server's address was easy to find. Preparation decides how an attack goes. This lesson covers the controls that keep a service up and the plan that guides the team. By the end you should be able to configure a simple rate limit, explain how a CDN helps and how it can be bypassed, and outline a response plan.

### Rate limiting

**Rate limiting** caps how many requests a client may make in a time window. It protects login pages from password guessing, search from floods and APIs from abuse. A visitor who sends ten requests a second is almost certainly not a person.

Choose what to count by. The usual choice is client address. For logged-in users, counting by account or API key is fairer, since many people can share one office address. When a client goes over the limit, answer with HTTP status **429 Too Many Requests**, the standard for this (RFC 6585), so well-behaved software knows to slow down. Set limits above what real users reach, or you will block your own customers.

### Content delivery networks

A **content delivery network** (CDN) is a worldwide set of servers that holds cached copies of your content and answers visitors from the nearest one. It sits in front of your **origin**, the real server. For defence it does several jobs: it absorbs large amounts of traffic across many locations, serves cached pages without troubling the origin and hides the origin's address. Most CDNs also include a WAF and DDoS protection.

The trap is that the protection only works if traffic must go through the CDN. If an attacker finds the origin's real address, from old DNS records or a mail header, they can attack it directly and the CDN never sees it. So **lock the origin down**: the firewall accepts connections only from the CDN's published address ranges. Keep that list current from the provider's documentation.

### Other controls that help

**Caching** expensive pages means a popular report is generated once, not thousands of times. **Timeouts** close connections that are slow or idle, because a slow attack holds connections open to use up the server's limit. **Autoscaling** adds servers automatically when load rises, which absorbs surges but costs money, so set a limit. A **static fallback page**, a simple page served when the application is down, tells customers what is happening and takes almost no resources. None of these needs to be perfect. What matters is that you chose them before the attack, tested that they work and know how to turn each one on. A fallback page nobody knows how to activate, or an autoscaling limit nobody set, helps no one at two in the morning when the attack starts.

### The response plan

Controls fail unless people know what to do. A response plan answers, in advance, questions nobody can think about calmly mid-attack. How is an attack recognised, and what numbers prove it? Who declares an incident? Who calls the ISP or protection provider, and what are the contact details and account numbers? Which features can be switched off to keep the essentials running? How are customers told? Who decides?

Write it down as a **runbook**: a short, specific procedure for a known situation. A one-page runbook might list the contacts and the first three checks: is it traffic, is it a dependency such as DNS or the database, and did anything change recently. Keep a copy that does not depend on the network under attack, such as a printed page or a phone note. During an incident, keep a time-stamped log of what was done, because the review afterwards will be only as good as the notes.

### Testing the plan and the defences

An untested plan is a guess. Run a **tabletop exercise**, where the team talks through a scenario, to find missing phone numbers and unclear decisions. After every real incident, record what worked and fix what did not. Test technical defences only in ways you are permitted to: approved load testing in a test environment, or on production with agreement and a time window. Never launch floods at systems you do not own. That is illegal and nothing here is a licence to do it.

### In practice

Contoso adds a rate limit to its login path in nginx: five requests a second per client address, with a small burst allowed:

```nginx
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/s;

location /login {
    limit_req zone=login burst=10 nodelay;
    limit_req_status 429;
    proxy_pass http://10.0.2.10:8080;
}
```

`limit_req_zone` (placed at the top level of the configuration) creates a 10 MB memory area named `login` that tracks each client address and sets the rate. `limit_req` applies it to `/login`; `burst=10` lets a client briefly exceed the rate by up to ten requests, and `nodelay` serves those at once. `limit_req_status 429` sets the response code for requests refused. Test it from a machine you control, then watch the log for 429 responses.

At the firewall, restrict the origin to the CDN's ranges. Then check that a request sent straight to the origin address fails. Finally, add the provider's emergency contacts to the runbook, with an owner who checks them every quarter.

### Common mistakes

- Setting rate limits so tight that real users, or many users behind one office address, are blocked.
- Putting a CDN in front but leaving the origin open.
- Writing a plan nobody has read, with out-of-date phone numbers.
- Treating a DoS as only a network problem when the business needs to decide what to keep running.

### Key ideas

- Rate limiting caps requests per client and returns 429 when exceeded. Set it above normal use.
- A CDN absorbs traffic and hides the origin, but only if the origin accepts traffic from the CDN alone.
- Caching, timeouts, limited autoscaling and a static fallback page keep a service available.
- A response plan names who decides, who calls the provider and what can be switched off. Keep it as a short runbook and test it.
- Test defences only with permission, in approved ways.

### Key terms

- **Rate limiting**: capping how fast a client can make requests.
- **CDN**: a network that caches and serves content close to users and absorbs traffic.
- **Origin**: the real server behind a CDN or proxy.
- **Runbook**: a written procedure for responding to a known situation.
- **Tabletop exercise**: a team discussion that walks through a scenario to test a plan.

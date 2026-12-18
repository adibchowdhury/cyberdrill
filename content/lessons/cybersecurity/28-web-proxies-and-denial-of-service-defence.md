# Module 28: Web Proxies and Denial-of-Service Defence

Most of an organisation's exposure to the internet passes through a few chokepoints: the proxy that staff browse through, and the reverse proxy or load balancer in front of its own websites. These are the places to filter, log and absorb trouble. This module explains what proxies do for security, how content filtering and egress control limit damage, where reverse proxies and web application firewalls sit, how denial-of-service attacks work and are absorbed, and how rate limiting, content delivery networks and a written plan keep services up. It is about defending services you run.

## Lesson 1: What proxies do for security

A proxy is a go-between: one side talks to the proxy, and the proxy talks to the other side.

### Key ideas
- A **forward proxy** sits in front of users. Staff browsers send requests to it, and it fetches the site on their behalf. It can allow, block, log and cache.
- A **reverse proxy** sits in front of servers. Visitors talk to it, and it passes requests to the real servers behind it, which are never exposed directly.
- An **explicit proxy** is configured in the browser or by policy. A **transparent proxy** intercepts traffic without client settings, typically by a firewall redirect.
- Because all web traffic passes through one point, a proxy gives you **central logging** (who requested what, when, and the result), **policy enforcement** and **caching**.
- Proxies can hide internal addresses from the internet, since outside servers only see the proxy's address.
- A proxy is not a firewall, and it only sees traffic sent through it. Malware that connects directly, or uses other ports, avoids it unless the firewall only lets the proxy reach the internet.
- A proxy is also a high-value target and a single point of failure: patch it, restrict who administers it, and plan for it failing.

### In practice
- The proxy log is one of the best sources for investigating a suspect machine. A Squid access log line records time, client, result code, bytes, method and URL:

```text
1765904400.123 142 192.168.1.50 TCP_MISS/200 5120 GET http://example.test/update.bin - HIER_DIRECT/203.0.113.9 application/octet-stream
```

- Search a Squid log for everything one client requested:

```bash
grep ' 192.168.1.50 ' /var/log/squid/access.log | awk '{print $7}' | sort | uniq -c | sort -rn | head
```

- Force browsing through the proxy by allowing only the proxy to reach the internet on ports 80 and 443 at the firewall.

### Common mistakes
- Setting a proxy but leaving the firewall open, so anything can bypass it.
- Not logging, or keeping logs too briefly to investigate an incident.
- Forgetting that the proxy sees only what it is sent: HTTPS content is hidden unless inspected.
- Leaving an open forward proxy reachable from the internet, which strangers will abuse.

### Key terms
- **Forward proxy**: a proxy that fetches sites for internal users.
- **Reverse proxy**: a proxy that receives visitors for internal servers.
- **Transparent proxy**: one that intercepts traffic without client configuration.
- **Egress**: traffic leaving your network.

## Lesson 2: Content filtering and egress control

Filtering what leaves the network stops a lot of harm: staff reaching malicious sites, and malware reaching its controller.

### Key ideas
- **Content filtering** blocks or allows web requests by **category** (for example gambling or malware), by **reputation**, by URL or domain, or by file type.
- **Egress control** limits what internal systems may connect out to. The strongest form is **default deny**: servers may reach only the specific destinations they need, such as an update server.
- Servers rarely need to browse the web. Blocking general internet access from servers stops many attacks that depend on downloading a second stage.
- **DNS filtering** blocks known-bad domains at name lookup, before any connection. It is cheap and covers every device using the resolver.
- **TLS inspection** (also called SSL inspection) decrypts HTTPS at the proxy, scans it and re-encrypts it. It needs the proxy's certificate trusted on clients. It has costs: privacy, performance and legal considerations, and exemptions for sensitive categories such as banking and health.
- **Block pages and logging** tell users why a request failed and give you data on attempted visits to bad sites, which is a useful early signal.
- Allow lists are stronger than block lists but harder to maintain. Many organisations use allow lists for servers and category blocking for users.

### In practice
- A Squid configuration that blocks a list of domains and allows only a trusted internal network:

```text
acl localnet src 192.168.1.0/24
acl blocked dstdomain "/etc/squid/blocked-domains.txt"
http_access deny blocked
http_access allow localnet
http_access deny all
```

Squid reads rules top to bottom and uses the first that matches, so the order matters.
- Test the configuration before applying it, then reload:

```bash
sudo squid -k parse
sudo squid -k reconfigure
```

- Review the blocked requests regularly. A workstation hitting many blocked malware categories needs a look, even if every request was stopped.

### Common mistakes
- Blocking only by category and never reviewing the logs.
- Applying TLS inspection to everything, including banking and healthcare sites, without a policy.
- Allowing servers unrestricted internet access.
- Treating a blocked request as the end of the story rather than a sign the host may be infected.

### Key terms
- **Content filter**: a control that allows or blocks web requests by policy.
- **Default deny**: block everything except what is explicitly allowed.
- **DNS filtering**: blocking bad domains at name resolution.
- **TLS inspection**: decrypting and scanning encrypted web traffic at a proxy.

## Lesson 3: Reverse proxies, load balancers and WAF placement

Systems you publish to the internet should not face it directly. A reverse proxy takes the first hit.

### Key ideas
- A **reverse proxy** terminates the visitor's connection, and opens its own connection to the **backend** server. Only the proxy's address is public.
- A **load balancer** spreads requests across several servers, and removes unhealthy ones using **health checks**. This helps availability and also gives room to absorb surges.
- A **web application firewall (WAF)** inspects HTTP requests and responses for attack patterns such as injection attempts, and can block or alert. The OWASP Core Rule Set is a widely used open rule set for it.
- A WAF reduces risk but does not fix flawed code. It is a layer, not a replacement for secure development and patching.
- Typical placement: the internet, then a firewall, then the reverse proxy with WAF in a **DMZ**, then application servers in an internal zone, then the database in a more restricted zone. The backends should accept connections only from the proxy.
- The backend sees the proxy's address unless the proxy passes the real client address in a header such as `X-Forwarded-For`. Because clients can forge that header, only trust it when it was set by your own proxy.
- Terminate TLS on the proxy with a current protocol version and certificate, and decide whether to re-encrypt to the backend. For sensitive data, re-encrypt.
- Start a WAF in **detection (log-only) mode**, tune out false positives, then switch rules to blocking.

### In practice
- A minimal nginx reverse proxy that passes the client address and limits request body size:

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

Using `$remote_addr` rather than appending to an incoming header avoids trusting a forged value.
- Check the configuration before reloading:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

- Make sure the backend firewall allows only the proxy's address to reach port 8080.

### Common mistakes
- Leaving the backend reachable directly, so attackers skip the WAF.
- Enabling every WAF rule in blocking mode on day one and breaking the site.
- Logging the proxy's address in the app and losing the real client address.
- Trusting `X-Forwarded-For` from the internet.

### Key terms
- **Reverse proxy**: a proxy in front of servers that handles visitors.
- **Load balancer**: a system that spreads requests across servers.
- **WAF**: a firewall that understands HTTP and blocks web attack patterns.
- **DMZ**: a network zone for systems exposed to the internet.

## Lesson 4: How denial-of-service attacks work and are absorbed

A denial-of-service (DoS) attack tries to make a service unavailable. Defenders need to understand the types to choose the right defence.

### Key ideas
- Availability is one of the three goals of security, alongside confidentiality and integrity. A DoS attack targets availability.
- A **distributed denial of service (DDoS)** comes from many sources at once, often a **botnet** of compromised devices. Blocking one address does not help.
- **Volumetric attacks** try to fill your internet link with traffic. They are measured in bits per second, and a small organisation cannot out-bandwidth them alone.
- **Protocol attacks** exhaust state in devices such as firewalls and load balancers. A **SYN flood** sends many connection starts and never completes them, filling the table of half-open connections.
- **Application-layer attacks** send requests that look legitimate but are expensive to answer, such as many searches or login attempts. They need less traffic and are harder to tell from real users.
- **Amplification** attacks abuse open servers (for example misconfigured DNS or NTP servers) that send a large reply to a small request with a **spoofed** source address, so the reply floods the victim. You can help by not running open resolvers and by filtering spoofed source addresses at your network edge.
- Attackers may use DoS as a **smokescreen** while doing something else, so watch other systems during an attack. Some attackers demand payment to stop.
- Absorbing an attack means spreading it across capacity bigger than the attack: upstream **scrubbing** by your ISP or a DDoS protection provider, anycast networks, and caching.

### In practice
- Spot a SYN flood on a Linux server by counting half-open connections:

```bash
ss -tn state syn-recv | wc -l
```

- Check that SYN cookies are enabled, which lets the kernel survive a SYN flood without storing state for each request:

```bash
sysctl net.ipv4.tcp_syncookies
```

- Look at the top source addresses in a web log during a slowdown, and at the requested paths. Many addresses hitting one expensive URL suggests an application-layer attack:

```bash
awk '{print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head
```

- Know normal traffic levels first. Without a baseline you cannot tell a surge of customers from an attack.

### Common mistakes
- Assuming a bigger server solves a volumetric attack on the link.
- Blocking source addresses one by one during a DDoS.
- Running an open DNS resolver or NTP server that can be used in amplification.
- Having no contact route to your ISP or protection provider until the attack is already happening.

### Key terms
- **DoS / DDoS**: an attack that makes a service unavailable, from one or many sources.
- **Botnet**: a network of compromised devices controlled by an attacker.
- **SYN flood**: exhausting connection state with unfinished handshakes.
- **Amplification**: using a third-party server to turn a small request into a large reply.

## Lesson 5: Rate limiting, CDNs and a response plan

Preparation decides how an attack goes. This lesson covers the controls that keep a service up and the plan that guides the team.

### Key ideas
- **Rate limiting** caps how many requests a client may make in a time window. It protects login pages, search and APIs from floods and from password guessing.
- Limits should be applied by something meaningful, such as client address, account or API key, and return a clear status. HTTP status **429 Too Many Requests** is the standard.
- A **content delivery network (CDN)** serves cached copies of your content from many locations and sits in front of your origin. It absorbs traffic, hides the origin's address and often includes WAF and DDoS protection.
- If you use a CDN, **lock the origin down** so it only accepts traffic from the CDN. Otherwise an attacker who learns the origin address can bypass the CDN.
- Other helpful controls: **caching** of expensive pages, **timeouts** so slow connections cannot hold resources open forever, **autoscaling** where it is affordable, and a plain **static fallback page**.
- A **response plan** says in advance: how an attack is recognised, who declares an incident, who calls the ISP or protection provider, what can be switched off (non-essential features), how customers are told, and who decides.
- Test the plan, for example in a tabletop exercise, and measure the service levels it protects. After any incident, record what worked and fix what did not.
- Do not test your defences by launching floods at systems you do not own, or on live production without agreement. Use approved load testing in a test environment.

### In practice
- A rate limit on a login path in nginx, five requests a second per client address with a small burst:

```nginx
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/s;

location /login {
    limit_req zone=login burst=10 nodelay;
    limit_req_status 429;
    proxy_pass http://10.0.2.10:8080;
}
```

- Restrict the origin to the CDN's published address ranges at the firewall, and keep the list updated from the provider's documentation.
- Write a one-page runbook with the contact details of your ISP or provider, the escalation path and the first three checks (is it traffic, is it a dependency, did something change). Keep a copy that does not depend on the affected network.
- During an incident, keep a time-stamped log of actions so the review afterwards is accurate.

### Common mistakes
- Setting rate limits so tight that real users, or many users behind one office address, are blocked.
- Putting a CDN in front but leaving the origin open.
- Writing a plan nobody has read, with out-of-date phone numbers.
- Treating a DoS as only a network problem when the business needs to decide what to keep running.

### Key terms
- **Rate limiting**: capping how fast a client can make requests.
- **CDN**: a network that caches and serves content close to users and absorbs traffic.
- **Origin**: the real server behind a CDN or proxy.
- **Runbook**: a written procedure for responding to a known situation.

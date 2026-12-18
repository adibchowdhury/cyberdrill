# Module 57: Load Balancing

A load balancer sits in front of a group of servers and spreads incoming requests across them. It keeps a service available when one server fails and lets you add capacity by adding servers. This module covers why load balancing is used, the common balancing methods, health checks, TLS offload, and how the load balancer itself is made highly available. Products differ in names and features, so check your vendor's documentation. Addresses and names are invented examples.

## Lesson 1: Why load balance

One server has one set of limits: CPU, memory, network speed, and one point of failure. A load balancer removes both limits for stateless services.

### Key ideas
- **Virtual IP (VIP).** Clients connect to one address, the VIP. The load balancer forwards each connection to a real server behind it.
- **Pool.** The group of servers behind the VIP, also called a server farm or backend pool.
- **Availability.** If a server fails, the load balancer stops sending it traffic and the service carries on.
- **Scaling.** To handle more traffic, add servers to the pool. Clients still use the same VIP.
- **Layer 4 and layer 7.** A layer 4 balancer decides using IP addresses and ports. A layer 7 balancer reads the application request, such as the HTTP host name or URL path, and can route by it.
- **Single point of failure.** One load balancer is itself a server that can fail, which is why they are deployed in pairs (lesson 5).

### In practice
A company website runs on three web servers, 10.0.50.11 to 10.0.50.13. Clients use the VIP 10.0.50.10, which is reached through the name www.example.com. During a sale, traffic triples. Without a balancer, one server takes every request and falls over. With one, each server takes about a third. You can confirm which server answered by checking a header the servers add:

```bash
curl -sI http://10.0.50.10/ | grep -i x-served-by
```

The header name is an example. Repeated requests should show different servers.

### Common mistakes
- Forgetting that session data stored on one server is lost when the next request goes to another. Store sessions in a shared place or use persistence.
- Treating a load balancer as a backup system. It spreads load and removes failed servers, but it does not replace data backups.
- Adding servers when the real bottleneck is the database behind them.
- Leaving a single balancer in place and calling the design highly available.

### Key terms
- **Load balancer**: a device or service that spreads requests across servers.
- **Virtual IP (VIP)**: the address clients connect to.
- **Pool**: the servers behind a VIP.
- **Stateless**: a service that does not keep per-client data between requests.

## Lesson 2: Balancing methods

The method decides which server gets the next request.

### Key ideas
- **Round robin.** Servers take turns in order. Simple, and fair when requests cost about the same.
- **Weighted round robin.** Stronger servers get a larger share. A server with weight 2 gets twice the requests of one with weight 1.
- **Least connections.** The next request goes to the server with the fewest active connections. It suits requests that last different lengths of time.
- **Source IP hash.** The client address is hashed to choose a server, so the same client usually reaches the same one.
- **Persistence (sticky sessions).** The balancer remembers which server a client used, by source address or a cookie, and keeps sending that client there.
- **Layer 7 routing.** Requests for /api go to one pool and requests for /images go to another.

### In practice
In HAProxy, a pool with the least connections method looks like this:

```text
backend web_pool
    balance leastconn
    server web1 10.0.50.11:80 check
    server web2 10.0.50.12:80 check
    server web3 10.0.50.13:80 check weight 2
```

Here web3 has weight 2, so with equal load it receives more new connections. NGINX, F5, Citrix and cloud load balancers offer the same ideas with different syntax.

### Common mistakes
- Using round robin when requests vary a lot in cost. One server can end up with all the slow ones.
- Using source IP hash when many clients share one address behind NAT, which sends them all to one server.
- Turning on persistence when it is not needed. It makes the spread uneven and can send clients to a failed server.
- Setting weights once and never revisiting them after servers change.

### Key terms
- **Round robin**: servers take turns.
- **Least connections**: pick the server with the fewest active connections.
- **Persistence**: keeping one client on one server.
- **Weight**: a number that sets a server's share.

## Lesson 3: Health checks

A load balancer must know which servers can take traffic. It finds out by testing them.

### Key ideas
- **Active health check.** The balancer sends its own probe at an interval, such as a TCP connect or an HTTP request, and expects a good answer.
- **Passive health check.** The balancer watches real traffic and marks a server down after repeated errors or timeouts.
- **Thresholds.** A server is marked down after a set number of failed probes, and up again after a set number of good ones. This avoids flapping on one lost packet.
- **Check depth.** A TCP connect only proves the port is open. An HTTP check for a path such as /health proves the application answers, and can also test its dependencies.
- **Connection draining.** When a server is taken out on purpose, existing connections finish and new ones go elsewhere.
- **All servers down.** Decide in advance what happens: return an error page, or send clients to a standby site.

### In practice
An HTTP check in HAProxy, with a probe every 2 seconds, three failures to mark down and two successes to mark up:

```text
backend web_pool
    option httpchk GET /health
    server web1 10.0.50.11:80 check inter 2s fall 3 rise 2
```

Test the same endpoint yourself from the balancer's network:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://10.0.50.11/health
```

A 200 means the check will pass. A 503 or a timeout means it will fail.

### Common mistakes
- Checking only that the port is open, so a hung application still receives traffic.
- A /health page that always returns 200 without testing anything the application needs.
- Setting intervals so short that checks add load, or so long that failures go unnoticed for minutes.
- A health endpoint that is blocked by a firewall rule from the balancer's address.

### Key terms
- **Health check**: a test that decides whether a server can take traffic.
- **Active check**: a probe the balancer sends.
- **Passive check**: judging servers from real traffic.
- **Connection draining**: finishing existing connections before removing a server.

## Lesson 4: TLS offload

HTTPS traffic is encrypted with TLS. The load balancer can end that encryption on behalf of the servers.

### Key ideas
- **TLS termination (offload).** The balancer holds the certificate and private key, decrypts the client's traffic, and sends it to the servers. The servers do less cryptographic work, and there is one place to manage certificates.
- **Inspection.** Once decrypted, a layer 7 balancer can read the request to route it, add headers, or apply rules.
- **Plain HTTP to servers.** Sending traffic unencrypted on the internal network is simpler but exposes it to anyone with access to that network.
- **Re-encryption (TLS bridging).** The balancer decrypts, then opens a new TLS connection to the server. This keeps traffic encrypted end to end between devices.
- **Passthrough.** The balancer forwards encrypted traffic unchanged, at layer 4. It cannot read the request, but the servers hold the certificates.
- **Client address.** After termination, servers see the balancer's address. The balancer can pass the real client address in a header such as X-Forwarded-For.

### In practice
An NGINX server block that terminates TLS and forwards to a pool:

```text
upstream web_pool {
    server 10.0.50.11:8080;
    server 10.0.50.12:8080;
}
server {
    listen 443 ssl;
    server_name www.example.com;
    ssl_certificate     /etc/nginx/certs/www.example.com.crt;
    ssl_certificate_key /etc/nginx/certs/www.example.com.key;
    location / {
        proxy_pass http://web_pool;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

Check what certificate clients receive with OpenSSL:

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com
```

### Common mistakes
- Letting the certificate expire. Track expiry dates and automate renewal where you can.
- Forwarding plain HTTP across a network that is not trusted, when the data is sensitive or regulated.
- Logging the balancer's address as the client in the application, so every request looks like one user.
- Copying private keys around insecurely. Restrict who can read them.

### Key terms
- **TLS termination**: ending the encrypted session at the balancer.
- **TLS bridging**: decrypting, then re-encrypting to the server.
- **Passthrough**: forwarding encrypted traffic without decrypting it.
- **X-Forwarded-For**: a header carrying the original client address.

## Lesson 5: High availability for load balancers

If the load balancer fails, everything behind it becomes unreachable, so it needs a partner.

### Key ideas
- **Active-standby pair.** Two balancers share a VIP. The active one handles traffic. If it fails, the standby takes over the VIP.
- **First hop redundancy.** Protocols such as VRRP or vendor equivalents move the VIP between devices and are covered in the first hop redundancy module.
- **Active-active.** Both balancers carry traffic, usually with different VIPs or with routing that spreads clients between them. Capacity must still allow one to carry everything if the other fails.
- **State and configuration sync.** The standby needs the same configuration, and ideally the connection and persistence table, so existing sessions survive a failover.
- **Failover detection.** The pair exchange heartbeats. Too slow loses traffic. Too fast can cause a switchover on a brief glitch.
- **Split brain.** If the heartbeat link fails but both devices are fine, both may claim the VIP. A second heartbeat path prevents this.
- **Global balancing.** DNS-based services can send clients to different sites and remove a failed site from DNS answers.

### In practice
A common Linux pairing uses Keepalived, which implements VRRP, to float a VIP:

```text
vrrp_instance VI_1 {
    state MASTER
    interface eth0
    virtual_router_id 51
    priority 110
    virtual_ipaddress {
        10.0.50.10/24
    }
}
```

The standby uses state BACKUP and a lower priority, such as 100. Test it by stopping the active unit during a maintenance window and watching how long the VIP takes to move. You can see which unit holds it:

```bash
ip addr show eth0 | grep 10.0.50.10
```

### Common mistakes
- Never testing a failover until a real failure happens.
- Letting the two units' configuration drift apart.
- Putting both balancers on the same switch, power feed or host, so one fault takes out both.
- Sizing two units for full load each in normal operation, then finding one cannot carry it all after a failure.

### Key terms
- **Active-standby**: one unit serves, one waits.
- **Active-active**: both units serve.
- **Failover**: moving service to the standby.
- **Split brain**: both units believe they are active.

## Lesson 6: Global server load balancing and anycast

A local load balancer spreads traffic across servers in one site. Global server load balancing (GSLB) spreads it across sites, so users reach a healthy, nearby location and a whole site can fail without an outage.

### Key ideas
- **DNS-based GSLB.** The service name is answered by a smart DNS service. It returns the address of the best site for each query and stops returning a site that is down.
- **Selection policies.** Common choices are nearest site (by the resolver's location or measured latency), weighted split, active-passive failover and round robin between healthy sites.
- **Health checks across sites.** The GSLB probes each site's VIP, ideally with an application-level check, and removes a failed site from its answers.
- **TTL limits failover speed.** Resolvers and clients cache answers for the record's time to live (TTL). A short TTL, such as 30 to 60 seconds, makes failover faster but raises DNS query volume. Some clients ignore low TTLs, so failover is never perfectly instant.
- **Anycast.** The same IP prefix is announced from several sites using BGP. Routers send each client to the topologically closest announcement. If a site stops announcing the prefix, traffic shifts to the next closest site.
- **Anycast suits stateless or short exchanges.** DNS and content delivery networks use it heavily. A long TCP session can break if routing changes mid-session and moves the client to another site, so designs for stateful services need care.
- **Data and state.** Sending users to another site only helps if that site has the data. Replication between sites is part of the design.

### In practice
You can see a DNS-based GSLB at work by querying a name and noting the answer and the TTL:

```bash
dig +noall +answer www.example.com
```

The second column of each line is the remaining TTL in seconds. Query from two different networks and a GSLB may return different addresses. For anycast, many DNS providers publish a way to see which site answered. A traceroute to an anycast address from two regions normally ends at different physical locations:

```bash
traceroute 192.0.2.53
```

Before relying on failover, test it. Take one site's health check out of service in a maintenance window and measure how long clients take to move, including cached DNS answers.

### Common mistakes
- Setting a long TTL on a record that is meant to fail over, so clients keep using a dead site for minutes or hours.
- Failing traffic over to a site that does not have current data or enough capacity for the extra load.
- Health checks that only test whether the VIP answers, not whether the application works.
- Using anycast for a long-lived stateful session without planning for routing changes.
- Never rehearsing a site failure, so the first test is a real outage.

### Key terms
- **GSLB**: global server load balancing, directing users between sites.
- **TTL**: how long a DNS answer may be cached.
- **Anycast**: announcing one prefix from multiple sites so clients reach the nearest.
- **Site failover**: moving users from a failed site to a healthy one.

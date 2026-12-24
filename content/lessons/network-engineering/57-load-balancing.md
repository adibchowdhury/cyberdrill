# Module 57: Load Balancing

A load balancer sits in front of a group of servers and spreads incoming requests across them. It keeps a service available when one server fails and lets you add capacity by adding servers. This module covers why load balancing is used, the common balancing methods, health checks, TLS offload, and how the load balancer itself is made highly available. Products differ in names and features, so check your vendor's documentation. Addresses and names are invented examples.

## Lesson 1: Why load balance

A company website runs on one server. On a normal day it copes. Then the company announces a sale, ten times the usual number of shoppers arrive, the server runs out of processor time and memory, and pages stop loading. Worse, even on a quiet day, if that one server crashes or needs a patch, the website is gone. A single server has a limit on how much it can do and it is a single point of failure. A load balancer removes both problems for services that can run on several machines. After this lesson you should be able to explain what a load balancer does, what its main parts are, and when it helps and when it does not.

### The idea: one address in front of many servers

A **load balancer** is a device or a software service that accepts requests from clients and passes each one to one of several servers that do the actual work. Clients never learn the servers' addresses. They connect to a single address on the load balancer called the **virtual IP**, or **VIP**, which is usually the address that the service's DNS name points to. The group of servers behind the VIP is the **pool**, also called a server farm or backend pool.

Take the company website. It runs on three web servers at 10.0.50.11, 10.0.50.12 and 10.0.50.13. The load balancer holds the VIP 10.0.50.10, and www.example.com resolves to that address. A shopper's browser connects to 10.0.50.10. The balancer picks one of the three servers, forwards the request, receives the server's reply and passes it back. From the browser's point of view there is only one server.

### What this gives you

The first benefit is **scaling**. When traffic triples, you add a fourth and fifth server to the pool, and each takes its share. Clients still use the same VIP, so nothing changes for them. Adding servers to share load is called scaling out, and it is often cheaper than replacing one server with a much larger one, which has a ceiling anyway.

The second benefit is **availability**. The balancer constantly tests the servers (lesson 3). If one stops responding, it stops sending requests there and the service carries on with two servers instead of three. Administrators can also take one server out on purpose to patch it, and users notice nothing.

A third, quieter benefit is that the balancer is a single place to apply rules, such as which requests go to which servers, which clients are blocked, or where certificates are held (lesson 4).

### Layer 4 and layer 7 balancing

Load balancers work at two levels, and the difference determines what they can decide. A **layer 4** balancer looks only at transport-layer information: source and destination IP addresses and TCP or UDP ports. It sees a connection to 10.0.50.10 on port 443 and picks a server. It is fast and simple, and it works for any protocol, not only web traffic.

A **layer 7** balancer reads the application request itself. For web traffic, it can see the host name, the URL path and the cookies. That lets it send requests for /api to one pool of application servers and requests for /images to a pool tuned for static files, or send a logged-in user's requests to the server that holds their session. Layer 7 is more flexible and costs more processing, because the balancer must understand the protocol. For HTTPS, it also needs to decrypt the traffic first, which lesson 4 explains.

### What load balancing does not fix

A load balancer works best with **stateless** services, where any server can handle any request because no server keeps private data about the client between requests. If a shopping cart is stored in one server's memory, the shopper's next request may land on another server, and the cart vanishes. Solutions are to keep sessions in a shared store such as a database or cache that every server uses, or to configure persistence so the balancer keeps sending a client to the same server (lesson 2).

It also does not remove other bottlenecks. If all three web servers read from one database that is already struggling, adding more web servers only sends it more work. And a load balancer is not a backup: it keeps the service running when a server fails, but it does not preserve the data on that server.

Finally, the balancer is itself a device that can fail. A design with one load balancer has simply moved the single point of failure from the servers to the balancer. Lesson 5 shows how balancers are paired to avoid that.

### In practice

During the sale, the administrator wants to confirm that requests really are spread across the three servers. A simple method is to have each server add a header to its replies that names itself, and then ask for the page repeatedly:

```bash
curl -sI http://10.0.50.10/ | grep -i x-served-by
```

The `-s` option hides the progress meter, `-I` asks only for the response headers, and `grep -i` picks out the header line regardless of case. The header name `x-served-by` is an example you would configure on the servers. Repeating the command should show different server names, such as web1, web2 and web3. If you always see the same name, either the balancer is sending everything to one server, or persistence is keeping your test client in place. Try again from another computer, or without cookies, to tell the two apart.

### Common mistakes

- Forgetting that session data stored on one server is lost when the next request goes to another. Store sessions in a shared place or use persistence.
- Treating a load balancer as a backup system. It spreads load and removes failed servers, but it does not replace data backups.
- Adding web servers when the real bottleneck is the database behind them.
- Leaving a single balancer in place and calling the design highly available.

### Key ideas

- A load balancer presents one address, the VIP, and spreads requests across the pool of servers behind it.
- It gives scaling, because servers can be added to the pool, and availability, because failed servers stop receiving traffic.
- A layer 4 balancer decides from addresses and ports. A layer 7 balancer reads the application request and can route by host name, path or cookie.
- It works best for stateless services. Per-client data on one server needs shared storage or persistence.
- It does not remove other bottlenecks, replace backups, or avoid a single point of failure unless the balancer is paired.

### Key terms

- **Load balancer**: a device or service that spreads requests across servers.
- **Virtual IP (VIP)**: the address clients connect to.
- **Pool**: the servers behind a VIP.
- **Stateless**: a service that does not keep per-client data between requests.
- **Scaling out**: adding servers to share the load.

## Lesson 2: Balancing methods

Once a request arrives at the VIP, the balancer has to choose one of the servers. The rule it uses is the **balancing method**, also called the algorithm or scheduling method. A good choice spreads work evenly, and a poor choice leaves one server swamped while others sit idle. This lesson explains the common methods, how each one decides, when it goes wrong, and how persistence changes the picture.

### Taking turns: round robin

**Round robin** is the simplest method. The balancer keeps a list of servers and hands each new connection to the next one in the list, returning to the top after the last. With web1, web2 and web3, requests go to 1, 2, 3, 1, 2, 3 and so on. It needs no knowledge of the servers' state, and it is fair when requests cost about the same and the servers are equally powerful.

It fails when requests differ. Suppose every third request is a heavy report that takes ten seconds, and the rest take ten milliseconds. Round robin deals the reports in a repeating pattern, and one unlucky server can end up with all the slow ones while the others are idle. It also treats a small old server and a large new one identically.

### Unequal servers: weights

**Weighted round robin** fixes the second problem by giving each server a **weight**, a number that sets its share. If web3 is twice as powerful as web1 and web2, give it weight 2 and the others weight 1. Out of every four requests, web3 receives two and each of the others receives one. Weights are set by the administrator and are only as good as the estimate behind them, so review them when hardware changes. A weight is a share of new requests, not a measurement of load, so a heavily weighted server can still be overloaded if its requests are expensive. Watch the servers' real processor use before and after you change a weight.

### Following the real load: least connections

**Least connections** sends each new request to the server with the fewest active connections right now. This adapts to the actual workload. A server stuck with slow requests accumulates open connections and receives fewer new ones until it catches up. It suits services where connections last a long time and for different lengths, such as database or directory sessions and long downloads. The HAProxy manual recommends it where very long sessions are expected and says it is not well suited to protocols with short sessions such as HTTP, where round robin is the better fit. Picture two servers where web1 is stuck on three slow report requests and web2 has finished its work: round robin would still alternate between them, but least connections sends the next request to web2. Weights still count with this method, so a server with a higher weight is given a larger share of the connections.

The method needs the balancer to track connection counts, which is cheap. It does not know how heavy each connection is, so a server with few connections may still be busy.

### Keeping a client on one server: source hash and persistence

Sometimes the same client needs to reach the same server every time, for example when the server holds the client's session in memory. **Source IP hash** does this by calculating a number from the client's address and using it to choose the server. The same address gives the same number, so the same server is chosen as long as the pool does not change. Its weakness is that clients behind one NAT gateway share a single address. A whole office would land on one server.

**Persistence**, also called **sticky sessions**, is a more precise tool. After the first request, the balancer remembers which server the client used and keeps sending that client there. It can identify the client by source address, or by a cookie that the balancer or the application sets. Cookie persistence separates clients behind NAT, because each browser has its own cookie. Persistence solves the session problem without changing the application, but it has costs. It makes the spread uneven, since a few busy users can pin one server, and if that server fails, those clients are sent elsewhere and lose their session anyway. Keeping sessions in a shared store is more robust, and persistence is then unnecessary.

### Routing by content: layer 7 rules

A layer 7 balancer can add a decision before the method. It first chooses a pool from the content of the request, then applies a balancing method within that pool. Requests with the path /api go to the pool of application servers, and requests for /images go to a pool of static file servers, each with its own method. This lets you scale each part of a site separately and send specialised traffic to specialised servers. If the image pool is busy during a sale while the application servers are calm, you can add servers to the image pool alone, and a fault in one pool does not affect the other.

### In practice

HAProxy is a widely used open-source load balancer. This configuration defines a pool of three servers and uses the least connections method:

```text
backend web_pool
    balance leastconn
    server web1 10.0.50.11:80 check
    server web2 10.0.50.12:80 check
    server web3 10.0.50.13:80 check weight 2
```

The `backend` block names the pool. `balance leastconn` selects the method, and `roundrobin` or `source` would choose the others. Each `server` line names a server, its address and port, and `check` turns on health checking (lesson 3). The `weight 2` on web3 means that it receives twice the share of new connections that a weight 1 server does (the default weight is 1). Least connections is used here to show the syntax; for short web requests, match the method to your traffic, and the HAProxy manual favours `roundrobin` there. NGINX, F5, Citrix and cloud load balancers offer the same ideas with different syntax, so learn the concepts and then look up the product's words for them.

Test a method by sending a batch of requests and counting where they land. If you chose round robin, the counts should be close to equal. If they are very uneven, check for persistence or a server that is failing health checks.

### Common mistakes

- Using round robin when requests vary a lot in cost. One server can end up with all the slow ones.
- Using source IP hash when many clients share one address behind NAT, which sends them all to one server.
- Turning on persistence when it is not needed. It makes the spread uneven and can send clients to a failed server.
- Setting weights once and never revisiting them after servers change.

### Key ideas

- The balancing method decides which server gets each new request.
- Round robin takes turns. Weighted round robin gives stronger servers a larger share. Least connections favours the server with the fewest active connections.
- Source hash and persistence keep a client on one server, at the cost of an uneven spread.
- Behind NAT many clients share one address, so source hash suits them badly and cookie persistence suits them better.
- A layer 7 balancer can pick a pool by host name or path first, then apply a method inside it.

### Key terms

- **Round robin**: servers take turns.
- **Least connections**: pick the server with the fewest active connections.
- **Persistence**: keeping one client on one server.
- **Weight**: a number that sets a server's share.
- **Source IP hash**: choosing a server from a calculation on the client address.

## Lesson 3: Health checks

A balancer that sends traffic to a dead server is worse than none, because a third of the shoppers get an error page. The balancer must therefore know, at every moment, which servers can take work. It finds out by testing them. This lesson explains the two ways of testing, how to avoid marking healthy servers down by mistake, and why the depth of the test matters more than most people expect.

### Active checks: the balancer asks

With an **active health check**, the balancer sends its own probe to each server at a regular interval and judges the answer. The simplest probe is a TCP connect: the balancer opens a connection to the server's port and, if the connection succeeds, counts the server as up. A deeper probe is an HTTP request for a particular page, where the server must answer with a success code such as 200 within a time limit. Because probes are sent whether or not real users are present, an active check notices a failed server even at 3 a.m. when nobody is using the site.

### Passive checks: the balancer watches

With a **passive health check**, the balancer judges servers from the real traffic it carries. If a server resets connections, times out or returns errors several times in a row, it is marked down. This needs no extra traffic and notices problems that a probe would miss, such as a server that answers the probe correctly but fails on a particular kind of request. Its weakness is that real users meet the failures first. Most deployments combine the two, so that probes catch a dead server quickly and quietly, while real traffic reveals the faults that a simple probe cannot see. A passive check also reacts at the speed of traffic, which on a busy site is faster than waiting for the next probe.

### Thresholds prevent flapping

A single lost packet should not take a server out of service, and a server that has just restarted may not be ready for load. So balancers use thresholds. A server is marked down only after a set number of consecutive failed probes, and marked up again only after a set number of consecutive good ones. With a probe every 2 seconds and a fall threshold of 3, a failure is noticed in about six seconds. A low threshold reacts quickly but may remove servers over a brief glitch, and a server that keeps switching between up and down is said to be **flapping**. A high threshold is stable but leaves users hitting a dead server for longer.

### How deep should the check go

The depth of a check decides what it proves. A TCP connect proves that something is listening on the port. It does not prove that the application works. A web server whose application has hung, or whose database connection has been lost, will still accept TCP connections and the balancer will keep sending users to it.

An HTTP check for a path such as /health proves that the application answers. A good health endpoint also tests what the application depends on, for example by running a trivial database query, and returns 200 only if all is well. The opposite danger is to make the check too ambitious: if every server's health depends on one shared database and that database slows down, all servers fail the check at once and the balancer has no healthy server left. Decide deliberately which dependencies count.

### Taking a server out on purpose

Patching a server is easier if the balancer cooperates. With **connection draining**, you tell the balancer that a server is going out of service. It stops sending new connections there, lets the existing connections finish, and only then is the server stopped. Users in the middle of a checkout complete it. Without draining, anyone connected at that moment sees an error. Most balancers let you set a maximum drain time, after which remaining connections are cut, so that one stuck session cannot keep a server in the pool for hours. The same mechanism lets you add a freshly built server gradually, since a rise threshold and a slow-start setting stop it from receiving full load in its first seconds.

### When every server is down

Plan for the case where all servers fail their checks. What happens differs by product, so check yours. A balancer may keep sending traffic anyway, on the logic that a failing server is better than none, or it may return an error page, which you can customise, or send clients to a standby site or a static "we are back soon" server. The decision belongs in the design, not in the middle of an incident. If the checks themselves are wrong, for example because a firewall change blocks the probes, every server appears dead at once, and a balancer that refuses to send traffic turns a harmless mistake into a full outage. Sending traffic to the servers anyway can be the less harmful behaviour, but only if you know the servers are really healthy, so alert the team as soon as the number of healthy servers drops below what the service needs.

### In practice

This HAProxy configuration uses an HTTP check with a probe every 2 seconds, three failures to mark a server down and two successes to mark it up:

```text
backend web_pool
    option httpchk GET /health
    server web1 10.0.50.11:80 check inter 2s fall 3 rise 2
```

`option httpchk GET /health` makes the check an HTTP request for /health instead of a simple TCP connect. `inter 2s` is the interval, `fall 3` the number of failures needed to mark down, and `rise 2` the number of successes to mark up again. These three values are also HAProxy's defaults (2000 ms, 3 and 2), so you only write them to change them. Without any arguments, `option httpchk` sends `OPTIONS /`, which is why the example names a method and path.

Before relying on a check, run the same request yourself from the balancer's network:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://10.0.50.11/health
```

`-o /dev/null` discards the body, and `-w "%{http_code}\n"` prints the status code after the transfer (current curl documents the variable as `response_code`, formerly `http_code`, and both work). A 200 means the check will pass. A 503, or no answer, means it will fail. If the command works from your laptop but the balancer still marks the server down, check whether a firewall allows the balancer's own address to reach the health path.

### Common mistakes

- Checking only that the port is open, so a hung application still receives traffic.
- A /health page that always returns 200 without testing anything the application needs.
- Setting intervals so short that checks add load, or so long that failures go unnoticed for minutes.
- A health endpoint that is blocked by a firewall rule from the balancer's address.

### Key ideas

- Active checks are probes sent by the balancer. Passive checks judge servers from real traffic. Many designs use both.
- Fall and rise thresholds stop a single lost packet from taking a server out, and stop flapping.
- A TCP connect proves the port is open. An HTTP check on a health path proves the application answers.
- A health endpoint should test the dependencies the application cannot work without, but not so many that one shared fault removes every server.
- Connection draining lets existing sessions finish before a server is removed, and the all-servers-down case should be decided in advance.

### Key terms

- **Health check**: a test that decides whether a server can take traffic.
- **Active check**: a probe the balancer sends.
- **Passive check**: judging servers from real traffic.
- **Flapping**: a server repeatedly switching between up and down.
- **Connection draining**: finishing existing connections before removing a server.

## Lesson 4: TLS offload

Most websites use HTTPS, which is HTTP carried inside an encrypted session called TLS (Transport Layer Security). TLS protects traffic from eavesdroppers, but it creates a problem for a load balancer: a layer 7 balancer cannot read an encrypted request, and every server in the pool would need a copy of the site's certificate and the work of encrypting every reply. A balancer can solve both by ending the encryption itself. This lesson explains what that means, the three ways to set it up, and the points of care that come with it.

### What TLS needs from a server

To start a TLS session, a server presents a **certificate**, a document that ties the site's name, such as www.example.com, to a public key and is signed by an authority that browsers trust. The server also holds the matching **private key**, which it uses to prove it owns the certificate and to set up the session keys. Everything after that is encrypted. Doing this for thousands of connections takes processing power, and the certificate and its private key must be installed, renewed and protected on every machine that presents them.

### Termination: the balancer ends the encryption

With **TLS termination**, also called TLS offload, the balancer holds the certificate and private key. Clients open their TLS sessions with the balancer, which decrypts each request, chooses a server and forwards the request. The servers do less cryptographic work, and there is one place to install and renew certificates instead of many.

Because the balancer now sees the plain request, a layer 7 balancer can route by host name, path or cookie, add headers, apply security rules or cache responses. Without termination it could do none of that, since the request would be unreadable.

### What happens between the balancer and the servers

After termination, the balancer must decide how to send the request on. The simplest option is plain HTTP to the servers. It is fast and easy, but the traffic crosses the internal network unencrypted, so anyone with access to that network, or a compromised device on it, can read it. For many private data centre networks this is accepted. Where the data is sensitive or regulations require encryption inside the network, it is not. Privacy and payment rules often name this case, so ask what your organisation must follow before choosing plain HTTP.

The alternative is **TLS bridging**, also called re-encryption. The balancer decrypts the client's session, inspects the request, then opens a new TLS session to the chosen server. Traffic is encrypted on both legs, with the balancer as the only place where it appears in plain form. This costs processing on the servers again, but keeps the protection.

The third approach is **passthrough**. The balancer forwards the encrypted traffic without decrypting it, working at layer 4. The servers keep the certificates and do the cryptographic work. The balancer cannot read the request, so it cannot route by path or cookie, but the data is encrypted end to end between client and server.

| Approach | Balancer reads the request | Traffic inside the network | Certificates held on |
| --- | --- | --- | --- |
| Termination to plain HTTP | Yes | Unencrypted | The balancer |
| Bridging (re-encryption) | Yes | Encrypted | Balancer and servers |
| Passthrough | No | Encrypted | The servers |

### Telling servers who the client is

After termination or bridging, the connection reaching the server comes from the balancer, so the server's logs show the balancer's address for every request. The balancer can pass the real address in a header. The common one is **X-Forwarded-For**, which carries the client's address. The application must be configured to read it, and it should trust the header only when it comes from the balancer, since a client could otherwise forge it (RFC 7239, which defines the standard Forwarded header, warns that such headers can be modified by any node on the path, including the client). A client can add its own X-Forwarded-For line to a request, so the balancer should either replace the header or append to it, and the application should take the address that its own balancer added. Without this, logs, rate limits and access rules based on the client address are wrong.

### Certificates are an operations job

The balancer's certificate has an expiry date. For publicly trusted certificates, the CA/Browser Forum Baseline Requirements cap the lifetime at 200 days for certificates issued from 15 March 2026, falling to 100 days from 15 March 2027 and 47 days from 15 March 2029, so renewals become more frequent. When it expires, browsers show a warning to every visitor, and the site is effectively down. Track expiry dates, and automate renewal where you can. Many organisations use an automated certificate service so that renewal happens without anyone remembering it, and a monitoring check that warns thirty days before expiry catches the cases where automation quietly fails. Also protect the private key: it should be readable only by the service that needs it, never emailed or copied into a shared folder, because anyone holding it can impersonate your site.

### In practice

This NGINX configuration terminates TLS for www.example.com and forwards to a pool of two servers over plain HTTP on port 8080:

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

`listen 443 ssl` makes NGINX accept TLS on the HTTPS port. The two `ssl_certificate` lines name the certificate and its private key. `proxy_pass` forwards to the pool, and `proxy_set_header` sets the X-Forwarded-For header to the client's address, replacing any value the client sent. NGINX also offers the variable `$proxy_add_x_forwarded_for`, which appends the client's address to an existing header instead. To bridge instead, you would use `https://` in `proxy_pass`; NGINX does not verify the server's certificate unless you turn on `proxy_ssl_verify`, so set that and `proxy_ssl_trusted_certificate` if you want the second leg to be trustworthy.

To see what certificate clients are given, ask the balancer:

```bash
openssl s_client -connect www.example.com:443 -servername www.example.com
```

`-connect` names the address and port, and `-servername` sends the site name so the balancer picks the right certificate. The output shows the connection details and the certificate the balancer presented, from which you can read the subject and the validity dates to see whether it is the right certificate and when it expires.

### Common mistakes

- Letting the certificate expire. Track expiry dates and automate renewal where you can.
- Forwarding plain HTTP across a network that is not trusted, when the data is sensitive or regulated.
- Logging the balancer's address as the client in the application, so every request looks like one user.
- Copying private keys around insecurely. Restrict who can read them.

### Key ideas

- TLS termination moves certificates and encryption work from the servers to the balancer, and lets a layer 7 balancer read the request.
- After termination, traffic to the servers can be plain HTTP, or re-encrypted (bridging).
- Passthrough forwards encrypted traffic unchanged. It keeps end-to-end encryption but prevents routing by content.
- Servers see the balancer's address, so the balancer passes the client address in a header such as X-Forwarded-For.
- Certificates expire and private keys must be protected, so both need an owner and a process.

### Key terms

- **Certificate**: a signed document tying a site name to a public key.
- **TLS termination**: ending the encrypted session at the balancer.
- **TLS bridging**: decrypting, then re-encrypting to the server.
- **Passthrough**: forwarding encrypted traffic without decrypting it.
- **X-Forwarded-For**: a header carrying the original client address.

## Lesson 5: High availability for load balancers

The load balancer exists to remove single points of failure, and it is itself one. If the only balancer fails, the VIP disappears and the whole service is unreachable, even though every server behind it is healthy. So balancers are deployed in pairs. This lesson explains how a pair shares one VIP, how it detects failure, what can go wrong, and how to test it.

### The pair and the shared VIP

In the common design, two balancers hold the VIP between them. One is **active** and answers for the address. The other is **standby** and waits, watching the active one. If the active unit fails, the standby takes over the VIP and carries on. Clients keep using the same address, and after a short pause the service returns.

The takeover of an address between two devices is the same problem as first hop redundancy, which you studied earlier in this path. Protocols such as VRRP do exactly this: the active device announces itself at a regular interval, the standby listens, and when the announcements stop, the standby claims the address and tells the network, through a gratuitous ARP for an IPv4 address, that the address is now at its hardware address. Commercial balancers use their own protocols with the same idea.

### Active-active pairs

In an **active-active** design, both balancers carry traffic. One way is to give each balancer its own VIP and spread clients between them, for example with two DNS records. Another is to run both behind routing that distributes flows between them. The benefit is that no hardware sits idle. The catch is capacity: if each unit runs at 70% of its limit and one fails, the survivor must carry 140% and cannot. For true high availability, each unit must be able to carry the whole load alone, so active-active mostly pays off when load is well below half the capacity of both together, or when you accept reduced service during a failure. Active-standby is easier to reason about, because the standby always has full spare capacity, which is why many teams choose it even though it leaves one unit idle.

### Staying in step: configuration and state

The standby is only useful if it can do the active unit's job. It needs the same configuration, which is why many products synchronise it automatically, and teams that do not use such a feature must keep the files identical by process. Configuration drift, where the standby slowly differs from the active unit, is a common reason that a failover fails. A new server added to the pool on the active unit but never on the standby, or a certificate renewed on only one of them, goes unnoticed until the day the standby takes over and clients see a certificate warning or a missing server.

Better pairs also share **state**, the table of current connections and persistence entries. With state sharing, an existing shopping session continues after a failover. Without it, the standby starts with an empty table: new connections work, but existing connections are reset, and clients using persistence may be sent to different servers.

### Detecting failure without overreacting

The pair exchange heartbeats, small messages that say "I am alive". If the standby stops hearing them for a set time, it takes over. Set the time too long and users wait during an outage. Set it too short and a brief glitch, such as a busy device skipping a heartbeat, triggers a needless switchover, which interrupts connections.

The most dangerous failure is **split brain**. If the link that carries the heartbeats fails while both devices are healthy, each thinks the other is dead and both claim the VIP. Two devices answering for one address causes erratic behaviour, with some clients reaching one and some the other, and conflicting changes. The usual defence is to send heartbeats over two separate paths, such as a dedicated cable and the normal network, so that one failure is not mistaken for the death of a partner.

### Placing the pair so one fault does not take both

Redundancy is lost if both units share a weakness. Two balancers plugged into the same switch, the same power feed or the same virtual host are one fault away from a full outage. Put them on different switches, on different power circuits and, if virtual, on different hosts. The same applies to the servers behind them. List what the two units share, such as the switch, the power strip, the rack, the hypervisor and the uplink, and remove each shared item you can. A pair protects against the loss of a device, but not against the loss of a whole room or site. To survive that, services use global load balancing, which the next lesson covers.

### In practice

On Linux, Keepalived implements VRRP and is commonly used to float a VIP between two balancer machines. This is the configuration of the active unit:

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

`state MASTER` sets the state this unit starts in (the other value is `BACKUP`), `interface eth0` is the network interface that carries the VIP and the announcements, and `virtual_router_id 51` identifies this VRRP group, which must be the same on both units. The unit with the highest `priority` wins the election. The `virtual_ipaddress` block lists the VIP. The standby uses `state BACKUP` and a lower priority, such as 100, and the same `virtual_router_id`.

Test it in a maintenance window. Start a continuous request loop from a client, stop the active unit, and note how many requests fail before service resumes. You can see which machine holds the VIP:

```bash
ip addr show eth0 | grep 10.0.50.10
```

If the address appears in the output, that machine holds the VIP. After the test, restore the unit and check that the pair returns to its normal roles, then record the failover time in your documentation.

### Common mistakes

- Never testing a failover until a real failure happens.
- Letting the two units' configuration drift apart.
- Putting both balancers on the same switch, power feed or host, so one fault takes out both.
- Sizing two units for full load each in normal operation, then finding one cannot carry it all after a failure.

### Key ideas

- A single load balancer is a single point of failure, so balancers are paired.
- In an active-standby pair, one unit holds the VIP and the other takes it over, using a protocol such as VRRP.
- In active-active, both carry traffic, but each must still be able to carry everything if the other fails.
- The standby needs the same configuration and, ideally, shared connection state so sessions survive failover.
- Heartbeat timing balances speed against false alarms, and two heartbeat paths guard against split brain.

### Key terms

- **Active-standby**: one unit serves, one waits.
- **Active-active**: both units serve.
- **Failover**: moving service to the standby.
- **Heartbeat**: a regular message that tells a partner a device is alive.
- **Split brain**: both units believe they are active.

## Lesson 6: Global server load balancing and anycast

A pair of balancers protects one site. But a whole site can be lost to a power failure, a network outage or a fire, and users in another continent may be far from it even when it is healthy. **Global server load balancing (GSLB)** spreads traffic across sites, so that users reach a healthy, nearby location and a site can fail without an outage. This lesson covers the two main techniques, DNS-based GSLB and anycast, and what each can and cannot do.

### DNS as the steering wheel

The simplest way to steer users between sites is through DNS, the system that turns a name into an address. Normally a name such as www.example.com has fixed records. With DNS-based GSLB, the name is answered by a smart DNS service that chooses the answer for each query. A user in Paris may be given the address of the Frankfurt site, and a user in Chicago the address of the Virginia site.

The service chooses by a policy. Common policies are **nearest site**, judged from the resolver's location or from measured latency, **weighted split**, which sends set percentages to each site, **active-passive failover**, which uses a second site only when the first is down, and plain round robin between healthy sites. Whatever the policy, it applies only to sites that are healthy.

### Health across sites

To know that, the GSLB runs health checks against each site's VIP, much like the checks in lesson 3. A check that only asks whether the VIP answers can be fooled: the site's balancer is up, but every server behind it is down. A better check requests a real application page and tests the response, ideally from several places on the internet so that a problem on the path to one site is not mistaken for a failure of the site itself. When a site fails the check, the GSLB removes its address from the answers, and new queries go to the remaining sites.

### Why DNS failover is never instant

DNS answers are cached. Each answer carries a **time to live (TTL)**, a number of seconds for which resolvers and clients may reuse it without asking again. If the TTL is 300 seconds and a site fails, clients that cached the old answer keep going to the dead site for up to five minutes. A short TTL, such as 30 to 60 seconds, speeds up failover but increases the number of DNS queries. Even so, some clients and resolvers ignore low TTLs and hold answers longer, so DNS failover is fast, but not perfect. Because clients and resolvers may cache for longer than the TTL says, a measured failover test is worth more than the TTL figure.

### Anycast: one address, many places

**Anycast** takes a different approach. The same IP prefix is announced from several sites using BGP, the routing protocol that connects networks on the internet. Routers see several paths to that prefix and, for each client, choose the one that BGP path selection prefers, which is usually the nearest in network terms but not always the nearest geographically. A client in Paris reaches the European site and a client in Chicago reaches the American one, using the same address. If a site stops announcing the prefix, because it has failed or an operator withdrew it, routers converge on the next closest site, with no DNS change and no caching delay.

Anycast works best for short, stateless exchanges, which is why DNS servers use it (RFC 4786 describes this) and why DNS exchanges over UDP are its classic case. A long-lived TCP connection is at risk: if routing changes during the session, the client's packets can start arriving at a different site, which has no record of the connection, and the session resets. Stateful services therefore need careful design, or they use anycast only for the first contact and then hand the client a site-specific address. BGP also takes time to converge after a withdrawal, and how long depends on the networks involved, so anycast failover is not instant either.

### The data has to be there

Sending users to another site helps only if that site can serve them. It needs current data, which means replicating databases and files between sites, and enough capacity for the extra load. A site that gets all the traffic of a failed neighbour without room to carry it fails too. Plan how much each site can absorb, and what to turn off or degrade when one site carries the whole service. For databases, ask how far behind the second site's copy may be when the first fails, because any changes not yet replicated are lost or must be reconciled. Decide in advance whether the business accepts a short outage to avoid losing data, or the reverse.

### In practice

You can watch DNS-based GSLB at work by querying a name:

```bash
dig +noall +answer www.example.com
```

`+noall +answer` trims the output to the answer lines. In each line, the second column is the remaining TTL in seconds, and the last is the address. Run it twice a few seconds apart and the TTL falls, which shows caching. Run it from two networks in different regions and a GSLB may return different addresses.

To see anycast, trace the route to an anycast address from two regions:

```bash
traceroute 192.0.2.53
```

The address is an example from a documentation range. From different regions, the last few hops may end in different physical locations even though the destination address is identical. DNS servers can also identify which node answered through the NSID option, which RFC 4786 mentions.

Before relying on failover, rehearse it. In a maintenance window, take one site's health check out of service and measure how long it takes for clients to move, including those with cached answers. Record the result and compare it with what the business expects.

### Common mistakes

- Setting a long TTL on a record that is meant to fail over, so clients keep using a dead site for minutes or hours.
- Failing traffic over to a site that does not have current data or enough capacity for the extra load.
- Health checks that only test whether the VIP answers, not whether the application works.
- Using anycast for a long-lived stateful session without planning for routing changes.
- Never rehearsing a site failure, so the first test is a real outage.

### Key ideas

- GSLB directs users between sites, most often by answering DNS queries with the address of the best healthy site.
- Policies include nearest, weighted, active-passive and round robin, and health checks remove failed sites.
- TTL limits the speed of DNS failover, so a short TTL is used on records that must fail over.
- Anycast announces one prefix from several sites with BGP, and routing sends each client to the closest. Withdrawing the announcement moves traffic.
- Both techniques need the other site to have the data and the capacity, and both need rehearsal.

### Key terms

- **GSLB**: global server load balancing, directing users between sites.
- **TTL**: how long a DNS answer may be cached.
- **Anycast**: announcing one prefix from multiple sites so clients reach the nearest.
- **BGP**: the routing protocol that exchanges routes between networks.
- **Site failover**: moving users from a failed site to a healthy one.

# Module 34: Load Balancers, Application Gateways and CDN

One server is one point of failure. A load balancer gives users a single address, spreads their requests across several servers and stops sending traffic to a server that has failed. This module explains what load balancers do, how layer 4 and layer 7 services differ, how health probes decide which servers receive traffic, what an application gateway with a web firewall adds, and where a content delivery network fits in front of it all.

## Lesson 1: Why load balancing matters

Picture an online shop called Northwind Shop that runs on one virtual machine. On a normal day the VM copes. When the VM is patched and restarted, the shop is down for several minutes. When a sale starts and ten times the usual visitors arrive, the VM slows to a crawl, and when the VM fails, the shop is gone until someone rebuilds it. Every one of these problems has the same cause: everything depends on a single server. A **load balancer** is the standard remedy. By the end of this lesson you should be able to explain what a load balancer does, what makes a design behind it work or fail, and which services in Azure and AWS fill this role.

### One address in front of many servers

A load balancer is a service that sits between users and a group of identical servers. Users connect to one address, the load balancer's **frontend**. For each new connection or request it chooses one of the servers in its **backend pool** and passes the traffic on. The users never learn which server answered, and they never need to know there is more than one.

For Northwind Shop, that means two web servers, `vm-web01` and `vm-web02`, both running the same shop software, placed in the pool of a load balancer whose frontend is the public address `203.0.113.20`. The shop's name in DNS points to that one address. When a visitor opens the shop, the load balancer picks a server, perhaps `vm-web01`, and the next visitor may be sent to `vm-web02`.

### What you gain

The first gain is **availability**. A load balancer keeps checking whether each server is working (lesson 3). If `vm-web01` fails, it stops sending traffic there, and visitors keep being served by `vm-web02`. Nobody has to change DNS or tell users anything.

The second gain is **capacity**. When more visitors arrive, you add servers to the pool and the load balancer starts using them. The scale sets from module 23 do exactly this automatically: they create or remove servers as demand changes, and the load balancer spreads traffic across whatever is there.

The third gain is easier maintenance. To patch the shop you take `vm-web01` out of the pool, update and test it, put it back, and then do the same to `vm-web02`. The shop stays up throughout. This is called a rolling update, and it is impossible with one server.

### What the servers must be like

A load balancer can only do its job if any server in the pool can answer any request. That is why the servers should be **identical**: same software, same version, same configuration. It also means they should be **stateless**, which means a server keeps no user-specific data between requests.

Here is a failure that catches many beginners. Suppose the shop keeps each visitor's shopping basket in the memory of whichever server they first hit. A visitor adds a laptop to the basket on `vm-web01`. The next click goes to `vm-web02`, which has never heard of the visitor, and the basket is empty. The fix is to keep that state outside the web servers, in a database or a shared cache that both can reach. The servers then become interchangeable, and losing one loses nothing. Sticky sessions (lesson 2) are a workaround for applications that cannot be fixed this way.

### The load balancer must not be the weak point

A load balancer protects you against a failed server, but it does not protect you against a failed building. If both web servers are in the same availability zone (module 22) and that zone has an outage, both go down together. Spread the pool across at least two zones. The load balancer itself must also be built to survive a zone failure: in Azure, a Standard load balancer can be zone-redundant. Cloud load balancers are managed services, so you do not patch or size a VM for them. You choose the type, set the rules and pay for what flows through.

Also note that a Standard load balancer in Azure is **closed to inbound traffic by default**. Traffic reaches the servers only when a network security group allows it (module 31). A common first-day fault is a perfectly built load balancer that nobody can reach because no rule opens port 80.

### Which service to use

Azure and AWS each have several load-balancing services, and the next lessons explain how to choose between them. In short, they differ in how much of the traffic they understand and how far from the servers they sit. Some work inside one region on raw connections, some read web requests, and some sit at the edge of the provider's network around the world. The table gives the names to recognise; the choice itself comes once you know what each one can see.

| Job | Azure | AWS |
| --- | --- | --- |
| Distribute TCP or UDP connections | Azure Load Balancer | Network Load Balancer |
| Route web requests by host and path | Application Gateway | Application Load Balancer |
| Pass traffic through appliances | Gateway Load Balancer | Gateway Load Balancer |
| Global entry point and caching | Front Door | CloudFront |
| Steer users between regions with DNS | Traffic Manager | Route 53 routing policies |

AWS groups its first three under the name Elastic Load Balancing. Azure's Gateway Load Balancer is a special case: it does not serve users, it sends traffic through a fleet of appliances such as firewalls and keeps both directions of a conversation on the same one, the problem lesson 6 of module 32 described.

### In practice

- Create a Standard public load balancer in Azure with a public frontend and an empty backend pool. The first command reserves the address, and the second builds the load balancer around it:

```bash
az network public-ip create --resource-group rg-shop --name pip-lb --sku Standard
az network lb create --resource-group rg-shop --name lb-shop --sku Standard \
  --public-ip-address pip-lb --frontend-ip-name fe-shop --backend-pool-name be-web
```

- The same in PowerShell, starting with the frontend:

```powershell
$pip = Get-AzPublicIpAddress -ResourceGroupName rg-shop -Name pip-lb
$fe  = New-AzLoadBalancerFrontendIpConfig -Name fe-shop -PublicIpAddress $pip
$be  = New-AzLoadBalancerBackendAddressPoolConfig -Name be-web
New-AzLoadBalancer -ResourceGroupName rg-shop -Name lb-shop -Location eastus `
  -Sku Standard -FrontendIpConfiguration $fe -BackendAddressPool $be
```

- Put a VM's network interface into the pool. Without this step the pool stays empty and nothing is served:

```bash
az network nic ip-config address-pool add --resource-group rg-shop \
  --nic-name nic-web01 --ip-config-name ipconfig1 --lb-name lb-shop --address-pool be-web
```

### Common mistakes

- Adding a load balancer in front of a single server and calling it highly available.
- Storing sessions or uploaded files on one server's disk.
- Putting every server in one zone.
- Forgetting that the Standard load balancer is closed by default: a network security group must allow the traffic (module 31).

### Key ideas

- A load balancer gives users one frontend address and spreads traffic across the servers in a backend pool.
- It adds availability, capacity and the ability to patch servers one at a time.
- The servers must be identical and stateless, so any of them can answer any request.
- Spread the pool across availability zones, or a zone failure still takes the site down.
- Azure and AWS offer layer 4, layer 7, appliance and global services, and a Standard load balancer needs a security rule to admit traffic.

### Key terms

- **Load balancer**: a service that distributes traffic across a pool of servers.
- **Frontend**: the address users connect to.
- **Backend pool**: the servers that receive the traffic.
- **Stateless**: a server that keeps no user-specific data between requests.
- **Rolling update**: updating servers one at a time while the rest keep serving.

## Lesson 2: Layer 4 and layer 7 compared

Northwind Shop now has two web servers behind one address, and the owner wants three more things. The shop's API should run on separate servers from its image files. A second site, `blog.northwind.example`, should share the same public address. And certificates should be installed in one place instead of on every server. A plain load balancer cannot do these things, because it does not understand web requests. The choice between a load balancer that reads web requests and one that does not is the choice between layer 7 and layer 4. By the end of this lesson you should be able to explain the difference, choose the right service for a workload, and describe TLS termination and session affinity.

### What the layers mean

Network traffic is described in layers. Without going into the whole model, two of them matter here. At **layer 4**, the transport layer, traffic is TCP or UDP connections, identified by source and destination address and port. At **layer 7**, the application layer, traffic is the actual content, such as an HTTP request that asks for `GET /images/logo.png` on a particular host name.

A load balancer works at one of these. The layer decides what it can see, and what it can see decides what it can do.

### Layer 4: fast and protocol-blind

A **layer 4 load balancer** looks only at addresses and ports. It does not read the content, so it works for any protocol built on TCP or UDP: web traffic, databases, game servers, file transfer and remote desktop. Because it does little per packet, it is fast and handles very large numbers of connections.

**Azure Load Balancer** and the AWS **Network Load Balancer** are layer 4 services. By default, Azure Load Balancer picks a server by hashing the connection's source address, source port, destination address, destination port and protocol. All packets of one connection hash the same way and so land on one server, while different connections spread across the pool. It can also be set to keep a client on the same server by using the client address in the hash. What it cannot do is route by URL: to it, every request to port 443 looks alike.

### Layer 7: understands the web

A **layer 7 load balancer** reads HTTP and HTTPS. It can make decisions from the host name, the URL path, headers and cookies. This is what the shop needs. Azure **Application Gateway** and the AWS **Application Load Balancer** work at this layer.

With a layer 7 service, Northwind sends requests for `/api/*` to a pool of API servers and `/images/*` to a pool of image servers, while everything else goes to the web pool. It hosts the blog and the shop on one address, because the host name in each request tells the gateway where it belongs. It can also redirect plain HTTP to HTTPS and rewrite headers on the way through.

### TLS termination

HTTPS traffic is encrypted, and something has to decrypt it. With **TLS termination** the layer 7 service does this: visitors connect to it over HTTPS, it holds the certificate and private key, and it opens a separate connection to the server behind it. You then manage certificates in one place. The connection behind the gateway may stay plain HTTP, which is simple but leaves that leg unencrypted inside your network, or the gateway may encrypt it again, which is called end-to-end TLS. Regulated workloads usually need the second option, because the first leaves the data readable inside the virtual network.

### Session affinity

**Session affinity**, also called sticky sessions, sends one user to the same server on every request, usually with a cookie set by the load balancer. It exists for applications that keep a user's state on the server, such as the basket in lesson 1. It works, but it costs you: load spreads unevenly, a server failure still loses its users' sessions, and rolling updates get harder. Treat it as a stopgap and fix the application to be stateless when you can.

### Choosing

Start from the traffic. If it is not HTTP, such as a database protocol, a game or a custom TCP service, you need layer 4. If it is a website or API and you want routing by host or path, certificate handling or a web firewall (lesson 4), you need layer 7. Layer 4 is simpler and cheaper, and layer 7 is more capable. Many designs use both: a layer 7 gateway in front of the web tier and a layer 4 internal load balancer in front of the database tier.

### In practice

- Add a layer 4 rule in Azure that forwards port 80 on the frontend to port 80 on the pool. The rule refers to the probe from lesson 3, which must exist for the rule to work:

```bash
az network lb rule create --resource-group rg-shop --lb-name lb-shop --name rule-http \
  --protocol Tcp --frontend-port 80 --backend-port 80 \
  --frontend-ip-name fe-shop --backend-pool-name be-web --probe-name probe-http
```

- In AWS, create an Application Load Balancer across two subnets, then a listener that forwards to a target group (the group of servers, lesson 3):

```bash
aws elbv2 create-load-balancer --name alb-shop --type application \
  --subnets subnet-0aaa1111 subnet-0bbb2222 --security-groups sg-0123abcd
aws elbv2 create-listener --load-balancer-arn <alb-arn> --protocol HTTP --port 80 \
  --default-actions Type=forward,TargetGroupArn=<target-group-arn>
```

### Common mistakes

- Using a layer 4 service and expecting path-based routing.
- Using layer 7 for a protocol that is not HTTP.
- Enabling sticky sessions to hide an application that cannot share state.
- Forgetting that with TLS termination the traffic behind the load balancer may be unencrypted unless you re-encrypt it.

### Key ideas

- Layer 4 load balancers see addresses and ports and work for any TCP or UDP protocol. Layer 7 load balancers understand HTTP and route by host, path, header or cookie.
- Azure Load Balancer and the AWS Network Load Balancer are layer 4. Application Gateway and the Application Load Balancer are layer 7.
- TLS termination decrypts HTTPS at the load balancer so certificates live in one place. Re-encrypt to the servers when the data must stay encrypted inside the network.
- Session affinity pins a user to one server and is a workaround for stateful applications.
- Choose by traffic: non-HTTP needs layer 4, web routing needs layer 7, and designs often use both.

### Key terms

- **Layer 4 load balancing**: distributes TCP or UDP connections by address and port.
- **Layer 7 load balancing**: routes HTTP requests by hostname, path or header.
- **TLS termination**: decrypting HTTPS at the load balancer.
- **End-to-end TLS**: encrypting again between the load balancer and the servers.
- **Session affinity**: sending a user to the same server repeatedly.

## Lesson 3: Health probes

A load balancer that keeps sending visitors to a dead server is worse than none, because the failure now hits a share of users at random. The load balancer therefore has to know which servers are working, and it finds out by asking them. By the end of this lesson you should be able to explain how a health probe works, choose between a TCP and an HTTP probe, design a health endpoint that tells the truth, and avoid the Azure-specific trap that makes every server look dead.

### How a probe works

A **health probe** (AWS calls it a **health check**) is a small test that the load balancer runs against every server in its pool on a schedule. A probe is either a TCP connection to a port or an HTTP or HTTPS request to a path. Each probe has an **interval**, the time between tests, and a **threshold**, the number of results in a row needed to change a server's state. For a TCP probe the threshold counts every result. An Azure HTTP probe is stricter: an explicit non-200 answer marks the server down at once, and the threshold applies only when the server gives no answer before the timeout.

Follow the diagram. The load balancer probes each server, marks the ones that answer correctly as healthy, and sends new connections only to those. When a server stops answering, the load balancer marks it unhealthy and stops sending it new traffic. When it answers again, it is put back.

{{visual:lb-health-probe}}

For Northwind Shop, `vm-web01` and `vm-web02` are probed every 15 seconds. If `vm-web01`'s web service crashes, its probes start failing. Once the failures reach the load balancer's limit, it treats the server as down, and from then on every new visitor goes to `vm-web02`. When the service is restarted and a probe succeeds again, `vm-web01` takes traffic again.

### TCP and HTTP probes

A **TCP probe** opens a connection to the port and closes it. It passes if something accepts the connection. That proves only that a program is listening. A web server whose application is broken, returning errors for every page, still accepts connections, so a TCP probe reports it healthy.

An **HTTP probe** (or HTTPS) sends a request for a path such as `/health` and expects a successful answer. In Azure Load Balancer the answer must be HTTP status 200: any other code, such as 404, 403 or 500, marks the probe as failed, and so does no answer within the timeout. This tests much more, because the request travels through the web server into your application. Prefer HTTP probes for web applications, and use TCP only for services that do not speak HTTP.

### Designing a health endpoint

The path you probe is a **health endpoint**, a page you add to the application for the load balancer to ask. A good one is cheap and honest. Cheap, because probes arrive every few seconds from the load balancer, and a path that runs a heavy database query on each probe adds load of its own. Honest, because it must fail when the application cannot do its job. If the shop cannot reach its database, `/health` should return an error even though the web server itself is fine, so the load balancer stops sending visitors to a server that can only show them error pages.

There is a limit to honesty. If the endpoint fails whenever any dependency is slow, a short database hiccup removes every server from the pool at once, and a small problem becomes a total outage. Design the check to fail for problems that this one server has, and think about what should happen when the dependency is shared by all servers.

### What happens when servers fail

When one server fails, a Standard Azure load balancer keeps established TCP connections to it until they close or time out and sends new connections to the others. If **every** server fails its probe, Standard Load Balancer sends no new flows to the pool, although established TCP connections continue, and existing UDP flows end. Treat that last state as an outage and alert before it can happen, by watching the probe status metrics in Azure Monitor and alerting when the count of healthy servers drops, not only when the site is down.

Interval and threshold set how quickly you notice. Short intervals detect failures sooner but generate more probe traffic and can react to a brief slowdown that would have passed. In Azure, the portal defaults to an interval of 5 seconds while the CLI, PowerShell and templates default to 15 seconds. HTTP and HTTPS probes have a built-in 30-second timeout.

### The Azure trap: blocking the probe

In Azure, the probe requests do not come from the internet or from the load balancer's frontend. They come from a platform address, `168.63.129.16`, which the load balancer uses as the source of its health probes. If a network security group or the VM's own firewall blocks that address, every probe fails and every server looks unhealthy, even when the application is perfect. The service tag `AzureLoadBalancer` stands for this address, and default NSG rules already allow it. The trap appears when someone adds a deny-all rule with a higher priority, or a guest firewall rule that only allows known client addresses. Microsoft advises against blocking it.

### In practice

- Create an HTTP probe in Azure. It requests `/health` on port 80 and treats status 200 as healthy:

```bash
az network lb probe create --resource-group rg-shop --lb-name lb-shop --name probe-http \
  --protocol Http --port 80 --path /health
```

- In AWS, create a target group, which is the pool, with a health check path, and register two servers in it:

```bash
aws elbv2 create-target-group --name tg-web --protocol HTTP --port 80 \
  --vpc-id vpc-0abc1234 --health-check-path /health
aws elbv2 register-targets --target-group-arn <target-group-arn> \
  --targets Id=i-0aaa1111 Id=i-0bbb2222
```

- Test the failover instead of trusting it. Stop the web service on one server, then request the site ten times and look at the status codes:

```powershell
Stop-Service W3SVC            # run on vm-web01
1..10 | ForEach-Object { (Invoke-WebRequest http://203.0.113.20/ -UseBasicParsing).StatusCode }
```

For the first few seconds some requests may fail, because the load balancer needs a failed probe, or several if the server simply stops answering, before it removes the server. After that, all ten should return 200 from `vm-web02`. Start the service again and confirm that the server rejoins.

### Common mistakes

- Probing a path that always returns 200, so a broken app still looks healthy.
- Blocking the platform's probe address with a firewall rule.
- Probing a path that requires a login, so every probe fails.
- Making the health check so heavy that the probes themselves load the server.
- Never testing failover until a real failure.

### Key ideas

- A health probe tests each server on a schedule, and servers that fail the threshold stop receiving new traffic until they pass again.
- TCP probes prove only that something is listening. HTTP probes prove that the application answers, and Azure requires status 200.
- A health endpoint should be cheap, honest about this server's ability to work, and not dependent on a login.
- Azure probes come from `168.63.129.16`, so security rules and guest firewalls must allow it.
- Test failover on purpose, and alert on the count of healthy servers.

### Key terms

- **Health probe / health check**: a periodic test of whether a server can serve traffic.
- **Healthy and unhealthy**: whether a server is currently in rotation.
- **Interval and threshold**: the time between probes and the number of results in a row needed to change state.
- **Failover**: traffic moving to the remaining servers when one fails.
- **Health endpoint**: a path the application provides for probes.

## Lesson 4: Application gateways and web firewalls

Northwind Shop's layer 7 load balancer already routes by host and path. Now the owner reads a news story about a shop whose customer data leaked through a search box, and asks whether the same could happen here. The honest answer is that it depends on the code. What an administrator can add is a filter in front of the application that inspects every request and blocks the ones that look like attacks. By the end of this lesson you should be able to explain what Application Gateway adds to a plain load balancer, what a web application firewall (WAF) does and does not do, and how to introduce one without blocking real customers.

### What Application Gateway adds

**Azure Application Gateway** is Azure's layer 7 load balancer for web traffic, and the current version is v2 (version 1 was retired on 28 April 2026, so any new work uses v2). It routes by host name and path, ends TLS and can re-encrypt to the servers, redirects HTTP to HTTPS, rewrites request and response headers, and supports cookie-based session affinity. The v2 version autoscales with traffic and spreads across availability zones by default, and its address stays fixed for the life of the gateway.

It is deployed into its own **dedicated subnet**, which holds only gateway instances. That keeps its network rules simple and lets it add instances without running out of addresses. It is also a public front: the usual design makes the gateway the only thing with a public address, and places the web servers in a private subnet where only the gateway can reach them.

### What a web application firewall does

A **web application firewall (WAF)** inspects HTTP requests and decides whether they look like attacks. It is a different kind of filter from a network security group. An NSG decides by address and port, so it would happily let an attack through on port 443. A WAF reads the request, so it can see that a search box contains `' OR 1=1 --`, a classic **SQL injection**, in which an attacker sends database commands disguised as input. It also spots **cross-site scripting (XSS)**, where script code is slipped into a page so that it runs in another user's browser, and many other common attacks such as command injection and malformed requests.

Follow the diagram. A normal request passes through the WAF to the application. A request carrying an injection attempt is stopped at the WAF and never reaches the application.

{{visual:waf-blocks-injection}}

### Where the rules come from

You do not write these detection rules yourself. On Application Gateway, the WAF uses managed rule sets based on the Core Rule Set from OWASP, the Open Worldwide Application Security Project, a community that publishes web security guidance. The provider keeps the rule sets up to date. Everything lives in a **WAF policy**, which holds the managed rules, any custom rules you add, exclusions and settings such as the upload limit. A policy can apply to a whole gateway, to one site on it, or to one URL path, so the blog and the shop can have different settings.

Modern rule sets score requests instead of blocking on the first match. Each matched rule adds to an **anomaly score** according to its severity, and in prevention mode the request is blocked when the total reaches 5. A single critical rule match is enough, while one warning (3 points) is not.

### Detection and prevention

A WAF runs in one of two modes. In **detection** mode it logs what it would catch and blocks nothing. In **prevention** mode it blocks matching requests, and the sender gets a 403 response. 

The safe way to introduce a WAF is to start in detection mode. Run it against real traffic for a period, read the logs and look for **false positives**, legitimate requests that the rules flagged. A shop's product search may contain words that resemble attack patterns, and a login form posts tokens that look odd. For each false positive you add an **exclusion**, which tells the WAF to skip that field of that request. When the logs are clean you switch to prevention. Switching on prevention without this step is how a WAF blocks paying customers on its first day.

### What a WAF does not do

A WAF is one layer of defence, not a cure. It does not fix a vulnerable application: the code is still wrong, and a clever attacker may find a request the rules miss. Use the WAF to reduce exposure while developers fix the real flaw, and keep patching. It also protects only what passes through it. If the web servers also have public addresses, or an NSG rule that lets anyone reach them directly, an attacker simply goes around the gateway. The servers should accept traffic only from the gateway's subnet.

### The same idea in AWS

AWS offers **AWS WAF**, which you attach to an Application Load Balancer, CloudFront or other supported resources. You create a **web ACL**, a list of rules with an action for each, and associate it with the resource. AWS provides managed rule groups, and you can write your own. The same staged approach applies: use a counting action first, review, then switch to blocking. In AWS a rule's action can be allow, block or count, and counting is the equivalent of detection mode, because it records the match and lets the request through. Sampled requests and metrics show what the rules matched, so you can find false positives before any customer is turned away.

### In practice

- List the WAF policies in the subscription and see which mode one is in. The mode is `Detection` or `Prevention`:

```bash
az network application-gateway waf-policy list --output table
az network application-gateway waf-policy show --resource-group rg-shop --name waf-shop \
  --query policySettings.mode
```

- In AWS, create a web ACL for a regional resource, with a default action to allow and metrics on. You add rules to it afterwards:

```bash
aws wafv2 create-web-acl --name waf-shop --scope REGIONAL --default-action Allow={} \
  --visibility-config SampledRequestsEnabled=true,CloudWatchMetricsEnabled=true,MetricName=waf-shop
```

### Common mistakes

- Turning on prevention mode with no testing, which blocks real users.
- Leaving the backend servers reachable directly, so the WAF can be bypassed.
- Treating the WAF as a reason not to patch the application.
- Putting an Application Gateway in a subnet shared with other resources.

### Key ideas

- Application Gateway v2 is Azure's layer 7 load balancer, with host and path routing, TLS handling, header rewriting and autoscaling, in its own subnet.
- A WAF reads HTTP requests and blocks common attacks such as SQL injection and cross-site scripting, using managed rules from the OWASP Core Rule Set.
- Start in detection mode, review the logs, add exclusions for false positives, then switch to prevention.
- A WAF reduces exposure but does not fix a vulnerable application, and it protects only traffic that passes through it.
- AWS WAF attaches a web ACL to an Application Load Balancer or CloudFront.

### Key terms

- **Application Gateway**: Azure's layer 7 load balancer for web traffic.
- **Web application firewall (WAF)**: filters HTTP requests for common attacks.
- **WAF policy**: the settings, managed rules, custom rules and exclusions of a WAF.
- **Detection and prevention mode**: log only, or log and block.
- **False positive**: a legitimate request the WAF blocks.
- **SQL injection**: an attack that sends database commands inside ordinary input.

## Lesson 5: Content delivery and choosing the right front door

Northwind Shop has a working load balancer and a firewall, and sales are growing in Australia while every server sits in the United States. An Australian visitor's request travels across the Pacific and back for every image, script and stylesheet on the page, and the page feels slow even though the servers are idle. Distance cannot be removed by faster servers. It can only be shortened by putting a copy of the content closer to the visitor. That is what a **content delivery network (CDN)** does. By the end of this lesson you should be able to explain how caching at the edge works, control how long a copy lives, and choose which of the load-balancing and delivery services belongs in front of a given application.

### How a CDN works

A CDN is a worldwide network of servers called **edge locations**, placed close to users. Your own servers become the **origin**, the place where the content really lives. When a visitor in Sydney requests `/logo.png`, DNS sends them to a nearby edge location. If the edge already has a copy, it answers at once. This is a **cache hit**. If it does not, it fetches the file from the origin, passes it to the visitor and keeps a copy for the next person: a **cache miss**. After the first miss, every other visitor near that edge gets the file quickly, and the origin is asked only once.

Besides speed, this takes load off the origin and absorbs spikes. If a promotion sends a hundred thousand visitors to the same images, the origin serves them to the edge locations a few times instead of to every visitor.

### What can be cached

Static content gains the most: images, stylesheets, scripts, fonts and downloads, which are the same for every visitor. A page that is built differently for each signed-in user, such as an account page, cannot be shared between users, and caching it would be dangerous, because one customer could be shown another's data. Good practice is to cache static paths and mark personal pages as not cacheable. Modern services can also speed up uncached content by keeping fast connections to the origin and terminating TLS near the user.

### How long a copy lives

Each cached copy has a **time to live (TTL)**, the time the edge may serve it without checking back with the origin. The origin sets this in response headers such as `Cache-Control`, and the CDN's own rules can override it. A long TTL means more hits and a lighter origin. A short one means changes appear sooner.

That trade-off causes the classic problem. Northwind replaces `logo.png` with a new logo, but visitors still see the old one for hours, because every edge keeps serving its copy until the TTL expires. You have two ways out. You can **purge** (AWS says **invalidate**) the file, which tells the edges to drop it. Or you can avoid the problem by changing the file name whenever the content changes, such as `logo.v2.png`, so a new URL is a cache miss by definition. Many sites combine long TTLs with versioned names. The mistake to avoid is long TTLs on files that change under the same name and are never purged.

### The services in Azure and AWS

**Azure Front Door** is a global entry point, built on Microsoft's own edge network. It combines CDN caching, layer 7 routing across origins in different regions, TLS handling at the edge, health probes, and an optional WAF in one service. **Amazon CloudFront** is AWS's CDN and is placed in front of origins such as load balancers or storage buckets. Both can hide the origin: you can configure the origin to accept traffic only from the CDN, which stops attackers from going around the cache and firewall.

### Choosing the right front door

The services in this module do different jobs, so choose by the need.

| Need | Choose |
| --- | --- |
| Spread TCP or UDP traffic over servers in one region | Layer 4 load balancer (Azure Load Balancer, Network Load Balancer) |
| Route web traffic by host or path in one region, with a WAF | Application Gateway or Application Load Balancer |
| Serve users worldwide, cache static content, protect the edge | Front Door or CloudFront |
| Steer users between regions using DNS only | Traffic Manager or Route 53 routing policies |

**Traffic Manager** and Route 53 work at the DNS level. They answer name lookups with the address of a healthy or nearby region, and then the user connects directly. That is simple and cheap, but they never see the traffic itself, so they cannot cache, inspect or end TLS. The other services sit in the path of the traffic.

The layers combine. A typical shop has users first reach a CDN, which passes uncached requests to an Application Gateway with a WAF, which sends them to the web servers in a private subnet, which use an internal layer 4 load balancer to reach the database tier. Each layer does the job it is good at. Do not add layers you cannot justify, though. Each one adds cost, another place for settings to go wrong, and another step when troubleshooting.

### In practice

- Check whether a response came from a cache. Look for headers such as `Age` (how long the copy has been cached) and a cache status header, whose name differs between services:

```bash
curl -sI https://static.example.com/logo.png | grep -i "cache\|age\|x-"
```

- Purge a changed file from an Azure Front Door endpoint:

```bash
az afd endpoint purge --resource-group rg-shop --profile-name fd-shop \
  --endpoint-name shop --content-paths "/logo.png"
```

- Invalidate a path in CloudFront:

```bash
aws cloudfront create-invalidation --distribution-id E1EXAMPLE --paths "/logo.png"
```

### Common mistakes

- Caching pages that contain personal data.
- Changing a file and wondering why users still see the old one, because the cached copy has not expired or been purged.
- Setting long TTLs on files that change often.
- Leaving the origin open to the internet, so the CDN can be bypassed.

### Key ideas

- A CDN keeps copies of content at edge locations near users, serving them from the cache and fetching from the origin only on a miss.
- Static, shared content benefits most. Personal pages must not be cached.
- The TTL decides how long a copy lives. Purge or invalidate a file, or change its name, so changes show at once.
- Front Door and CloudFront are global entry points. Traffic Manager and Route 53 only steer users with DNS.
- Choose the layer 4 balancer, application gateway, CDN or DNS steering by what the workload needs, and open the origin only to the front layer.

### Key terms

- **CDN**: a network of edge servers that cache and deliver content close to users.
- **Edge location**: a CDN site close to users.
- **Origin**: the server the CDN fetches content from.
- **Cache hit and miss**: a request answered from the cache, or one that must go to the origin.
- **TTL**: the time a cached copy may be served before it is checked again.
- **Purge / invalidate**: removing cached copies before they expire.


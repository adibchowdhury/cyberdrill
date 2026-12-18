# Module 34: Load Balancers, Application Gateways and CDN

One server is one point of failure. A load balancer gives users a single address, spreads their requests across several servers and stops sending traffic to a server that has failed. This module explains what load balancers do, how layer 4 and layer 7 services differ, how health probes decide which servers receive traffic, what an application gateway with a web firewall adds, and where a content delivery network fits in front of it all.

## Lesson 1: Why load balancing matters

A load balancer sits between users and a group of identical servers.

### Key ideas
- A **load balancer** receives traffic on a **frontend** address and forwards each connection or request to one server in a **backend pool**.
- It gives you **availability** (if a server fails, the others keep serving) and **capacity** (add servers to the pool to handle more load, as in module 23).
- Users see one address. You can patch, restart or replace servers one at a time without an outage.
- The servers in the pool should be **identical and stateless**. If a server keeps a user's session in its own memory, a user sent to another server loses it. Keep state in a shared store.
- A load balancer is only as available as the design around it. Spread the pool across availability zones (module 22) or one failed zone still takes the site down.
- Cloud load balancers are managed services: you do not patch or size a VM for them.
- Main services: in Azure, **Azure Load Balancer**, **Application Gateway**, **Front Door** and **Traffic Manager**. In AWS, **Elastic Load Balancing** (Network, Application and Gateway load balancers) and **CloudFront**.

### In practice
- Create a Standard public load balancer in Azure with a public frontend and an empty backend pool:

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

- Put a VM's network interface into the pool:

```bash
az network nic ip-config address-pool add --resource-group rg-shop \
  --nic-name nic-web01 --ip-config-name ipconfig1 --lb-name lb-shop --address-pool be-web
```

### Common mistakes
- Adding a load balancer in front of a single server and calling it highly available.
- Storing sessions or uploaded files on one server's disk.
- Putting every server in one zone.
- Forgetting that the Standard load balancer is closed by default: a network security group must allow the traffic (module 31).

### Key terms
- **Load balancer**: a service that distributes traffic across a pool of servers.
- **Frontend**: the address users connect to.
- **Backend pool**: the servers that receive the traffic.
- **Stateless**: a server that keeps no user-specific data between requests.

## Lesson 2: Layer 4 and layer 7 compared

Load balancers work at different layers of the network model, and the layer decides what they can see and decide.

### Key ideas
- A **layer 4** load balancer works with TCP and UDP connections. It sees addresses and ports, not the content. It is fast and handles any protocol. **Azure Load Balancer** and the AWS **Network Load Balancer** are layer 4.
- A **layer 7** load balancer understands HTTP and HTTPS. It can route by hostname or URL path, read cookies and headers, redirect, and end TLS. **Application Gateway** and the AWS **Application Load Balancer** are layer 7.
- Layer 4 distribution in Azure Load Balancer uses a hash of the connection's addresses and ports by default, so one connection always lands on one server.
- Layer 7 lets you do things like send `/api/*` to one pool and `/images/*` to another, or serve several sites from one address by hostname.
- **TLS termination** means the load balancer decrypts HTTPS, so you manage the certificate in one place and the servers behind it can speak plain HTTP, or be re-encrypted to them.
- **Session affinity** (sticky sessions) sends one user to the same server each time. Use it only when you cannot make the application stateless.
- Choose by need: a database or game server protocol needs layer 4. A website with several apps or path rules needs layer 7.

### In practice
- Add a layer 4 rule that forwards port 80 on the frontend to port 80 on the pool (the health probe it needs is in lesson 3):

```bash
az network lb rule create --resource-group rg-shop --lb-name lb-shop --name rule-http \
  --protocol Tcp --frontend-port 80 --backend-port 80 \
  --frontend-ip-name fe-shop --backend-pool-name be-web --probe-name probe-http
```

- In AWS, create an Application Load Balancer and a listener:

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

### Key terms
- **Layer 4 load balancing**: distributes TCP or UDP connections by address and port.
- **Layer 7 load balancing**: routes HTTP requests by hostname, path or header.
- **TLS termination**: decrypting HTTPS at the load balancer.
- **Session affinity**: sending a user to the same server repeatedly.

## Lesson 3: Health probes

A load balancer only helps if it stops sending traffic to servers that are not working. Health probes tell it which ones those are.

{{visual:lb-health-probe}}

### Key ideas
- A **health probe** (AWS: **health check**) is a small test the load balancer runs against each server on a schedule: a TCP connection to a port, or an HTTP or HTTPS request to a path.
- A server that fails the probe a set number of times in a row is marked **unhealthy** and receives no new traffic. When it passes again it returns to the pool.
- A **TCP probe** only proves that something is listening. An **HTTP probe** to a path such as `/health` can prove that the application and its dependencies work. Prefer HTTP.
- A health endpoint should be cheap and honest: fast to answer, and failing if the app cannot do its job (for example, cannot reach its database).
- In Azure, probe requests come from the platform address `168.63.129.16`. Your security rules and the VM's firewall must allow it, or every server looks unhealthy.
- If **every** server in the pool is unhealthy, behaviour depends on the service. Do not rely on it: alert before that happens.
- The probe interval and failure threshold set how fast a failure is noticed. Quicker detection costs more probe traffic and risks flapping on a brief slow response.
- Send the probe results to monitoring and alert on unhealthy servers, not just on the site being down.

### In practice
- Create an HTTP probe in Azure:

```bash
az network lb probe create --resource-group rg-shop --lb-name lb-shop --name probe-http \
  --protocol Http --port 80 --path /health
```

- In AWS, create a target group with a health check, then register servers:

```bash
aws elbv2 create-target-group --name tg-web --protocol HTTP --port 80 \
  --vpc-id vpc-0abc1234 --health-check-path /health
aws elbv2 register-targets --target-group-arn <target-group-arn> \
  --targets Id=i-0aaa1111 Id=i-0bbb2222
```

- Test the failover: stop the web service on one server, then request the site several times and watch the results:

```powershell
Stop-Service W3SVC            # on vm-web01
1..10 | ForEach-Object { (Invoke-WebRequest http://203.0.113.20/ -UseBasicParsing).StatusCode }
```

### Common mistakes
- Probing a path that always returns 200, so a broken app still looks healthy.
- Blocking the platform's probe address with a firewall rule.
- Probing a path that requires a login, so every probe fails.
- Making the health check so heavy that the probes themselves load the server.
- Never testing failover until a real failure.

### Key terms
- **Health probe / health check**: a periodic test of whether a server can serve traffic.
- **Healthy and unhealthy**: whether a server is currently in rotation.
- **Failover**: traffic moving to the remaining servers when one fails.
- **Health endpoint**: a path the application provides for probes.

## Lesson 4: Application gateways and web firewalls

An application gateway is a layer 7 load balancer with extra features for web applications.

{{visual:waf-blocks-injection}}

### Key ideas
- **Azure Application Gateway** (v2) provides layer 7 routing by hostname and path, TLS termination, redirects, header rewriting and autoscaling. It sits in its own dedicated subnet.
- A **web application firewall (WAF)** inspects HTTP requests and blocks common attacks such as SQL injection and cross-site scripting. Azure offers it on Application Gateway and Front Door. In AWS, **AWS WAF** attaches to an Application Load Balancer or CloudFront.
- WAF rule sets are based on the **OWASP Core Rule Set** and are kept up to date by the provider. You can run a WAF in **detection** mode (log only) or **prevention** mode (block).
- Start in detection mode, review what would be blocked, add **exclusions** for false positives, then switch to prevention.
- A WAF is one layer of defence. It does not fix a vulnerable application; it reduces exposure while you fix it.
- Design choice: use an Application Gateway for web apps inside one region, and put the application servers in a private subnet that only the gateway can reach.

### In practice
- List the WAF policies in a subscription and see their mode:

```bash
az network application-gateway waf-policy list --output table
az network application-gateway waf-policy show --resource-group rg-shop --name waf-shop \
  --query policySettings.mode
```

- In AWS, create a web ACL on a regional resource (rules are added after):

```bash
aws wafv2 create-web-acl --name waf-shop --scope REGIONAL --default-action Allow={} \
  --visibility-config SampledRequestsEnabled=true,CloudWatchMetricsEnabled=true,MetricName=waf-shop
```

### Common mistakes
- Turning on prevention mode with no testing, which blocks real users.
- Leaving the backend servers reachable directly, so the WAF can be bypassed.
- Treating the WAF as a reason not to patch the application.
- Putting an Application Gateway in a subnet shared with other resources.

### Key terms
- **Application Gateway**: Azure's layer 7 load balancer for web traffic.
- **Web application firewall (WAF)**: filters HTTP requests for common attacks.
- **Detection and prevention mode**: log only, or log and block.
- **False positive**: a legitimate request the WAF blocks.

## Lesson 5: Content delivery and choosing the right front door

A content delivery network puts copies of your content close to your users, and adds a global entry point in front of your origin servers.

### Key ideas
- A **content delivery network (CDN)** has many **edge locations** around the world. A user's request goes to a nearby edge, which returns a **cached** copy of the content or fetches it once from your **origin**.
- Static files such as images, scripts and downloads benefit most. Pages that differ for every user cannot be cached in the same way.
- Caching rules and **TTLs** decide how long a copy is kept. A change to a file can take that long to appear unless you **purge** (invalidate) it.
- **Azure Front Door** is a global layer 7 entry point: routing, caching, TLS and WAF at the edge. **Amazon CloudFront** is AWS's CDN.
- A CDN also takes load off the origin and absorbs traffic spikes.
- Choosing a front door: one region and simple TCP traffic, use a layer 4 load balancer. A web app in one region, an Application Gateway or Application Load Balancer. Users worldwide or lots of static content, Front Door or CloudFront in front. **Traffic Manager** and Route 53 routing policies work at the DNS level and are a simpler way to steer users between regions.
- Layers can combine: users, then a CDN, then a gateway with a WAF, then the servers.

### In practice
- Check that a response came from a cache:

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

### Key terms
- **CDN**: a network of edge servers that cache and deliver content close to users.
- **Edge location**: a CDN site close to users.
- **Origin**: the server the CDN fetches content from.
- **Purge / invalidate**: removing cached copies before they expire.

# Module 35: Web Application Security at the Edge

Network security groups and firewalls (module 31) decide which addresses and ports may connect. They cannot tell a normal checkout request from a request carrying an attack in a form field. This module covers the controls at the front door of a web application: web application firewalls, protection against floods of traffic, and the TLS connections that carry it all.

## Lesson 1: WAF policies on Front Door and Application Gateway

Contoso Shop's checkout page lives at `https://shop.example.com`. The network rules from module 31 allow port 443 from the internet, as they must, or customers could not buy anything. But port 443 is also the door an attacker uses. A request that sends `' OR '1'='1` in a search box, hoping to trick the database behind the shop into returning every customer's record, arrives on exactly the same port, from an allowed address, over a valid connection. An NSG or firewall that looks at addresses and ports sees nothing wrong. The tool that does look inside the request is the web application firewall. By the end of this lesson you should be able to explain what one does, where it runs in Azure and AWS, and how its rules are organised.

### What a WAF does

A **web application firewall (WAF)** reads HTTP and HTTPS requests and blocks the ones that look like attacks. It works at layer 7, the application layer, which is why it complements the layer 3 and 4 filters from earlier modules. The attacks it targets are the well-known web ones. **SQL injection** puts database commands into a field the application then passes to the database. **Cross-site scripting (XSS)** puts script into a page so it runs in another user's browser. Others include attempts to read files outside the web folder and requests from known malicious scanners.

To judge a request, the WAF must be able to read it. This is why a WAF sits where encrypted traffic is decrypted, which lesson 4 explains.

### Where the WAF runs

Azure offers a WAF in two places, and the choice follows the shape of the application. **Azure Front Door** is a global entry point at Microsoft's edge locations around the world. It suits internet-facing apps, especially across regions, and stops malicious requests close to where they start, before they enter your network. **Application Gateway**, which module 34 introduced, is a regional load balancer, and its WAF v2 tier protects apps in one region and one virtual network. Contoso Shop runs in a single region, so Application Gateway fits; a company serving customers worldwide would put Front Door in front.

The AWS equivalent is **AWS WAF**, attached to Amazon CloudFront, an Application Load Balancer or API Gateway. Its rules live in a **web ACL**, and it is built from the same ideas that follow.

### The policy: where the rules live

The rules do not belong to the gateway itself. They live in a **WAF policy**, a separate resource that you associate with the service. On Front Door the policy is linked to one or more domains. On Application Gateway it can apply to the whole gateway, to one listener (a single site) or to one URL path, which lets a strict policy protect the checkout while a lighter one covers the brochure pages. A policy that exists but is associated with nothing protects nothing.

A policy contains two sets of rules. **Managed rules** are collections of attack signatures that Microsoft writes and updates, such as the Azure Default Rule Set and the older OWASP Core Rule Set, so you get protection against known attack types without writing patterns yourself. **Custom rules** are yours. They match on things such as an IP address, a country, a header or a URL, and each is given a **priority** number. The WAF checks custom rules first, in priority order, with the lowest number first. A custom rule can allow, block or log a request. An allow or block ends the evaluation at the first match, while a log action writes the entry and lets the remaining rules run.

### How managed rules decide: anomaly scoring

A single suspicious pattern is not always an attack, so the managed rules do not block on the first match. They use **anomaly scoring**. Each rule has a severity, and every rule that matches a request adds points to its score: Microsoft documents Critical as 5, Error as 4, Warning as 3 and Notice as 2. The request is blocked when the total reaches the threshold of 5 in Prevention mode. Anomaly scoring is the default in Application Gateway with CRS or DRS 2.1 and later, and in Front Door with DRS 2.0 and later. A single Critical match is enough on its own, while one Warning match is not, but two Warnings together are. This reduces mistakes, because ordinary requests rarely trip several rules.

### Detection and Prevention

A policy runs in one of two **modes**. In **Detection** mode it logs what the rules would have done and lets everything through. In **Prevention** mode it blocks matching requests. New policies should start in Detection, so you can see what would be blocked before real customers are affected, which lesson 2 develops. The corresponding danger is leaving a policy in Detection forever: it feels protected, and it logs attacks without stopping them. Make switching to Prevention a dated task with an owner, so the testing period has an end.

### Tiers, and what a WAF does not do

Features depend on the tier. On Front Door, the full WAF with managed rule sets belongs to the Premium tier, and Standard supports custom rules only, so check the current feature tables before choosing. A WAF also does not fix a vulnerable application. Its job is to reduce noise and buy time while developers correct the code, and it should be one layer among several, alongside patching, secure coding, least-privilege access to the database and the network rules from module 31. An attacker who finds one bypass should still meet a second control behind it.

### In practice

Create a policy for Application Gateway, then put it in Detection mode first. The CLI creates the policy with a managed rule set and version (here the OWASP Core Rule Set 3.2; if you leave out `--type` and `--version`, the CLI uses the Microsoft default rule set, which is newer and usually the better choice for a new policy), and the second command sets the mode:

```bash
az network application-gateway waf-policy create --resource-group rg-web --name waf-shop \
  --type OWASP --version 3.2

az network application-gateway waf-policy policy-setting update --resource-group rg-web \
  --policy-name waf-shop --mode Detection --state Enabled
```

Associate the policy with the gateway in the portal (Web application firewall blade) or on a single listener to test on one site first. Turn on diagnostic settings that send the WAF logs to a Log Analytics workspace (module 49), or you will have no way to see what the rules matched. For Front Door, choose the policy and the domains under Security policies, then confirm the association shows on the domain. Write down which mode each policy is in, because a policy left in Detection protects nothing.

### Common mistakes

- Creating a policy and never associating it with a gateway or domain.
- Starting in Prevention mode on a live site without a testing period.
- Leaving Detection mode on after tuning, so attacks are logged but not stopped.
- Expecting the WAF to protect an app that can still be reached directly by its public address, bypassing the front door.
- Choosing the Front Door tier without checking which rule sets it includes.

### Key ideas

- A WAF reads HTTP requests at layer 7 and blocks attacks such as SQL injection and cross-site scripting that address-and-port filters cannot see.
- Front Door is the global edge WAF and Application Gateway the regional one; AWS WAF uses a web ACL.
- Rules live in a WAF policy that must be associated with a domain, listener or gateway.
- Custom rules run first by priority; managed rules use anomaly scoring with a threshold of 5.
- Detection mode logs only; Prevention mode blocks.

### Key terms

- **WAF (web application firewall)**: a filter that inspects HTTP requests for attacks.
- **WAF policy**: the resource that holds a WAF's rules, mode and settings.
- **Managed rules**: attack signatures maintained by the provider.
- **Custom rule**: a rule you write, matched by priority before managed rules.
- **Anomaly scoring**: adding up the severity of every rule a request matches and blocking when a threshold is reached.
- **Detection mode**: a mode that logs matches without blocking.

## Lesson 2: Tuning managed rules and false positives

A week after Contoso Shop switches its WAF to Prevention, support receives a call. A customer named O'Brien cannot save an address, and the page returns a "403 Forbidden" error. The apostrophe in the name looks to a rule like the start of a SQL injection. The customer is genuine and the rule is doing what it was written to do, yet the shop is losing a sale. A WAF that blocks real customers has failed, however well it blocks attackers. This lesson teaches the routine that prevents this, called tuning.

### Why false positives happen

Managed rules are written for the average web application, not for yours. They cannot know that your address field legitimately contains apostrophes, that your support form accepts HTML from a rich text editor, or that your payment provider posts odd-looking data to a callback address. When a rule blocks a legitimate request, that is a **false positive**. The opposite failure, an attack that no rule catches, is a **false negative**. Every exception you make to cure a false positive risks creating a false negative, which is why the exceptions must be narrow. Tuning reduces the first without causing the second.

### The safe order of work

Do not turn on blocking and wait for complaints. The reliable sequence is as follows.

1. Deploy the policy in **Detection** mode.
2. Let real traffic flow through it, ideally for several days that include the busiest period.
3. Read the logs to see what would have been blocked.
4. Add targeted exceptions for the legitimate matches.
5. Switch to **Prevention**.
6. Keep reviewing the logs afterwards, because every release can add a form field or an API call that triggers a rule.

Each step has a reason. Detection mode costs nothing, because nothing is blocked while you learn. Real traffic matters because test traffic never contains the odd names, pasted text and mobile browsers that real customers produce. Including the busiest period matters because month-end or sale-day behaviour often differs. And the log review is where you convert a vague worry into a list of specific rule IDs, each of which you either fix or consciously accept.

### Reading a WAF log entry

With anomaly scoring, one blocked request produces several log entries. Each rule that matched is logged with the action **Matched**, which means the rule saw something but the decision is still pending. When the total score reaches 5, a further entry records the final decision, **Blocked** in Prevention mode or **Detected** in Detection mode. So to find why a request was stopped, look at the Matched entries that share its transaction ID, because those name the individual rules. A WAF log entry for a match names the **rule ID**, the rule group it belongs to, the part of the request that matched (for example a form field called `address`), the URL and the action taken. The rule ID is the key. For the O'Brien case you would ask for the time of the failure, find that request, and note the rule ID and the field. You now know exactly what to fix, and you can tell the customer what happened instead of guessing.

### Choose the narrowest fix

There are several ways to stop a rule blocking a legitimate request, and they differ greatly in how much protection they remove. Prefer them in this order.

The best is an **exclusion**. An exclusion tells one rule, a rule group or a whole rule set to ignore one named part of the request, such as the form field `address` or the cookie `session`. Everything else in the request is still checked, and that field is still checked by every other rule you did not exclude it from.

Next is **disabling a single rule**. This removes that rule's protection for every request to everything the policy covers, so use it only when an exclusion cannot describe the problem.

Last is disabling a whole rule group or the policy. This removes protection from every request and is a last resort, never a way to quieten one noisy rule.

A **custom rule with an Allow action** is a different tool. It lets matching traffic skip the checks entirely, which is appropriate for something such as a payment provider's callback from a known address. Make the match as narrow as you can, because every request that matches is let through unchecked.

Exclusions and overrides apply per policy, so tuning the policy attached to the checkout does not change the policy on another site. AWS WAF has a similar routine: set a rule to **Count** mode to see what it would block without blocking, then override the rule action or add a scope-down statement that limits where it applies.

### Keep a record

Every change should be written down: the rule ID, why it was made, who approved it and the date. Keep the record somewhere the whole team can read, such as the change log for the policy. Without it, nobody can say a year later whether an exclusion is still needed, and they tend to accumulate until the policy is full of holes. Tune from data, not from guesses. A sudden jump in blocks right after a release usually means a new form field or API call, and the log tells you which.

### In practice

Find which rules block most often over the last day. This query is for Application Gateway logs in Log Analytics (the exact column names depend on how logging is configured):

```kusto
AzureDiagnostics
| where Category == "ApplicationGatewayFirewallLog"
| where TimeGenerated > ago(1d)
| summarize hits = count() by ruleId_s, action_s, requestUri_s
| order by hits desc
```

The query counts matches per rule, action and URL and puts the noisiest at the top. For the O'Brien case, add an exclusion for that one field on that one rule, then repeat the test while still in Detection mode. Check that the exclusion did not hide real attacks by searching the logs for the same rule ID on other URLs. When the log has been quiet for a few days of normal traffic, switch to Prevention and watch the first hours closely.

### Common mistakes

- Disabling a rule group because one rule in it is noisy.
- Excluding an entire header or the whole request body when one field is the problem.
- Skipping the log review and tuning from a customer's screenshot alone.
- Adding broad allow rules, such as a whole country, to make a complaint go away.
- Never revisiting exclusions after the application that needed them was retired.

### Key ideas

- A false positive blocks a legitimate request; a false negative misses an attack.
- Deploy in Detection, run real traffic, read the logs, tune, then switch to Prevention and keep reviewing.
- The rule ID and the matched field in the log tell you what to fix.
- Prefer an exclusion for one field, then disabling one rule; never disable groups or the policy to silence noise.
- Record every change with its reason and approver.

### Key terms

- **False positive**: a legitimate request that a rule wrongly blocks.
- **False negative**: an attack that no rule catches.
- **Exclusion**: an instruction that a rule ignores one named part of a request.
- **Rule ID**: the number that identifies the rule that matched in a WAF log.
- **Count mode**: in AWS WAF, a rule action that records a match without blocking.

## Lesson 3: DDoS Protection tiers

On the day of its biggest sale, Contoso Shop's site becomes unreachable. Nothing is wrong with the servers' code. The site is simply drowning in traffic: thousands of machines around the world are sending requests, and real customers cannot get through. This is a **distributed denial of service (DDoS)** attack, and it works by exhausting something finite, such as bandwidth, connection capacity or the application's processing power. A single web server cannot out-shout it. The defence is mostly capacity and detection at the provider's edge, and your decision is how much protection each workload deserves.

### Three kinds of flood

Attacks fall into three broad groups, and the group tells you which tool helps. **Volumetric** attacks fill the network link with so much traffic that nothing else fits. **Protocol** attacks exhaust the memory a server or device uses to track connections; a SYN flood, for example, opens thousands of half-finished connections. **Application layer** attacks send many requests that look valid, such as repeated searches or logins, to use up the application's own resources. The first two work at layers 3 and 4, and the third at layer 7.

### What Azure gives you for free, and what you can add

Every Azure public IP address gets **infrastructure protection** at no extra charge. It defends Azure's platform as a whole, and needs no configuration, but it is sized for the platform, not tuned to what normal traffic looks like for your application.

For more, Azure sells two tiers of **Azure DDoS Protection**. **DDoS Network Protection** is enabled on a **virtual network** and covers the public IP addresses of resources in it. **DDoS IP Protection** applies the same mitigation engine to individual public IP addresses and is charged per protected IP. According to Microsoft's comparison, both provide always-on detection, automatic layer 3 and 4 mitigation, mitigation policies tuned to your application's traffic, metrics, alerts, mitigation reports and flow logs. The extra things that only Network Protection offers are access to the **DDoS Rapid Response** team during an active attack, **cost protection** (credits for scale-out charges caused by an attack) and a discount on WAF costs, and it can also protect Basic-SKU public IPs.

As a rule of thumb, IP Protection suits a handful of exposed addresses where you want the mitigation engine at a lower cost, and Network Protection suits large or critical estates where the response team and cost protection matter. Both are priced differently, and Network Protection is priced per 100 protected public IP addresses, which makes it a significant fixed monthly cost, so check current pricing before recommending either tier.

### What DDoS protection does not cover

Both tiers work at layers 3 and 4. They do not read HTTP content, so a flood of valid-looking web requests is a layer 7 problem. That is the job of a **WAF**, together with rate limits and caching (module 34). Treat the two as partners: DDoS Protection keeps the pipe clear, and the WAF inspects what comes through it.

Services placed behind Front Door benefit from the global edge, which absorbs traffic far from your origin. This only helps if the origin accepts connections solely from the front door; if attackers can reach the origin's own public address, they will bypass the protected entrance.

### Design still matters

Protection buys time, but resilient design makes use of that time. Autoscaling (module 23) gives the application room to grow while mitigation works, redundancy across availability zones removes single points of failure, and a plan to serve a cut-down page keeps the most important function running. In AWS, the counterparts are **AWS Shield Standard**, which is on by default for AWS resources, and **Shield Advanced**, a paid tier with extra detection, response support and cost protection. CloudFront and Route 53 are common ways to put capacity in front of an application.

### Noticing an attack

A DDoS attack rarely announces itself. What you see first is a symptom: response times climb, errors appear, and the traffic graph shows a sharp rise that does not match a campaign or a sale. Azure DDoS Protection publishes metrics, such as whether a public IP is under attack and how much traffic was dropped, and writes mitigation logs and reports. Wire these to an alert so the person on call hears about the attack from the system and not from customers. After an incident the mitigation report shows what was seen and what the platform did, which is the evidence you need for a post-incident review.

### In practice

Create a DDoS protection plan and link it to a virtual network, which enables Network Protection:

```bash
az network ddos-protection create --resource-group rg-net --name ddos-prod
az network vnet update --resource-group rg-net --name vnet-prod \
  --ddos-protection true --ddos-protection-plan ddos-prod
```

List the public IPs in scope and note which services own them, so you know what is protected. Send the DDoS metrics and logs to a Log Analytics workspace, and create an alert on the metric that shows when a public IP is under attack, routed to an action group (module 48). Write a short runbook: who is called, what is checked first and how to reach the provider's support during an attack. Rehearse only during a planned test with an approved provider, because running a flood test against infrastructure without permission is illegal.

### Common mistakes

- Assuming the default infrastructure protection is tuned to your application.
- Paying for network-level protection on a network with one small, low-risk public IP, or leaving a critical network on the default.
- Treating DDoS protection as a replacement for a WAF.
- Leaving the origin servers reachable on public addresses, so attackers skip the protected front door.
- Having no alert, so the first sign of an attack is a customer complaint.

### Key ideas

- Attacks are volumetric, protocol or application layer, and layers 3 and 4 are handled differently from layer 7.
- Azure infrastructure protection is free and untuned; DDoS Network Protection and IP Protection add tuned mitigation, metrics and logs.
- Only Network Protection adds Rapid Response, cost protection and the WAF discount.
- Neither tier reads HTTP, so you still need a WAF and rate limits.
- Lock the origin so traffic can only arrive through the protected front door, and design for scale and resilience.

### Key terms

- **DDoS (distributed denial of service)**: an attack that floods a service from many sources.
- **Volumetric attack**: an attack that consumes bandwidth.
- **Infrastructure protection**: the default, platform-wide DDoS defence on Azure public IPs.
- **DDoS Network Protection**: an Azure tier enabled per virtual network, with adaptive tuning and attack support.
- **DDoS IP Protection**: an Azure tier enabled per public IP address.
- **AWS Shield**: the AWS DDoS protection service, with Standard and Advanced tiers.

## Lesson 4: TLS termination and end-to-end TLS

Contoso Shop's checkout carries card details, so the connection between the customer's browser and the shop must be encrypted. That encryption is **Transport Layer Security (TLS)**, the technology behind the padlock in the browser and the `https` in an address. What many administrators overlook is that a modern web application has more than one connection in a row: the browser talks to an edge service, and the edge service talks to the web servers. Each of those is its own connection, and where the encryption ends decides what the edge can see and what an attacker inside your network can read.

### How TLS is set up

When a browser connects, the server presents a **certificate**. This is a file that proves the server's identity: it names the host, such as `shop.example.com`, and is signed by a certificate authority that browsers trust. The browser checks the name and signature, and then both sides agree on keys used to encrypt the rest of the conversation. The server holds a **private key** that matches the certificate, and it is never shared.

A server with many sites on one IP address needs to know which certificate to present. The browser tells it by sending the host name at the start of the connection, an extension called **Server Name Indication (SNI)**, so one address can serve many certificates.

### TLS termination

The simplest design is **TLS termination**, also called offloading. The edge service, such as Application Gateway, Front Door or an AWS load balancer, holds the certificate and private key and decrypts the customer's connection there. It saves the web servers the work of the encryption, and it has a second benefit that matters for this module: once the request is decrypted, the WAF can read it. A WAF cannot inspect traffic it cannot decrypt.

The cost appears on the next hop. If the edge then forwards plain HTTP to the backend, that last stretch of network carries card details unencrypted. This is acceptable only when the network is fully trusted and the data is not sensitive, and many compliance rules say it is not acceptable for payment data.

### End-to-end TLS

**End-to-end TLS**, or re-encryption, fixes the weakness. The edge decrypts the customer's connection so it can inspect it, then opens a **new TLS connection** to the backend and sends the request through that. The backend needs its own certificate. The two connections are independent, so they may use different certificates, host names and TLS versions. The customer sees the public certificate for `shop.example.com`, while the edge validates whatever certificate the backend presents.

Validation is where problems arise. The edge checks that the backend's certificate comes from an authority it trusts and that the name on it matches the host name the edge uses to reach the backend. If the backend uses a certificate from a private authority, you must give Application Gateway that authority's root certificate. A backend certificate with the wrong name makes the health probe fail with a certificate error, and the gateway then marks the backend unhealthy.

### TLS passthrough

A third option is **TLS passthrough**. A layer 4 service forwards the encrypted bytes untouched, and the backend terminates the TLS itself. Nothing in the middle can see inside, so nothing at layer 7 can inspect or route based on the contents, such as the URL path or cookies. A WAF placed in front of a passthrough service is blind. Use passthrough when the backend must hold the key, for example when a client certificate must be checked by the backend itself, and accept that you give up edge inspection. If you need both inspection and an encrypted backend hop, choose end-to-end TLS instead.

### Certificates and good settings

Certificates expire, and an expired certificate takes a site down as completely as a failure of the servers. Keep certificates in **Key Vault** (module 61) and let the gateway fetch them, or use certificates the provider manages and renews, such as Front Door managed certificates or AWS Certificate Manager. Even with automatic renewal, put expiry dates in a calendar or alert.

Set a minimum TLS version of 1.2: Microsoft states that since 31 August 2025 clients and backends talking to Application Gateway must use TLS 1.2 or higher, because 1.0 and 1.1 support ended. Redirect HTTP to HTTPS at the edge, and consider the **HTTP Strict Transport Security (HSTS)** header, which tells browsers to use HTTPS only for the site from then on.

### In practice

On Application Gateway, import a certificate from Key Vault and make the backend connection use HTTPS:

```bash
az network application-gateway ssl-cert create --resource-group rg-web --gateway-name agw-shop \
  --name cert-shop --key-vault-secret-id https://kv-shop.vault.azure.net/secrets/shop-cert

az network application-gateway http-settings update --resource-group rg-web --gateway-name agw-shop \
  --name backend-https --protocol Https --port 443 --host-name-from-backend-pool true
```

The first command registers the certificate from its Key Vault secret; the second tells the gateway to talk to the backend over HTTPS on port 443 and to use the backend's own name. A backend health probe that uses HTTPS shows whether the gateway trusts the backend certificate, so read its message if the backend shows Unhealthy. On Front Door, set the origin forwarding protocol to HTTPS only and make sure the origin host header matches a name on the origin's certificate.

Test from outside with a command-line client and read the certificate chain and the expiry date:

```bash
openssl s_client -connect shop.example.com:443 -servername shop.example.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates
```

The `-servername` option sends the SNI name. The output shows who the certificate was issued to, who issued it, and the dates it is valid.

### Common mistakes

- Terminating TLS at the edge and sending plain HTTP over a network that carries sensitive data.
- A backend certificate with the wrong name, which makes the health probe fail with a certificate error.
- Uploading a certificate without its intermediate certificates, so some clients fail.
- Letting a certificate expire because renewal depended on one person.
- Passing TLS through a service and then expecting a layer 7 WAF to filter it.

### Key ideas

- TLS termination decrypts at the edge, which lets a WAF inspect the request, but plain HTTP behind it leaves the last hop unprotected.
- End-to-end TLS decrypts for inspection and re-encrypts to the backend, which needs a valid backend certificate with the right name.
- Passthrough forwards encrypted bytes, so nothing at layer 7 can inspect them.
- The browser and backend connections are independent.
- Keep certificates in Key Vault or use managed ones, require TLS 1.2 or higher, redirect HTTP to HTTPS and monitor expiry.

### Key terms

- **TLS termination**: decrypting the client connection at an edge service.
- **End-to-end TLS**: decrypting at the edge for inspection and re-encrypting to the backend.
- **TLS passthrough**: forwarding encrypted traffic without decrypting it.
- **SNI (Server Name Indication)**: the host name a client sends so the server presents the right certificate.
- **HSTS**: a header that tells browsers to use HTTPS only for a site.

# Module 35: Web Application Security at the Edge

Network security groups and firewalls (module 31) decide which addresses and ports may connect. They cannot tell a normal checkout request from a request carrying an attack in a form field. This module covers the controls at the front door of a web application: web application firewalls, protection against floods of traffic, and the TLS connections that carry it all.

## Lesson 1: WAF policies on Front Door and Application Gateway

A web application firewall (WAF) reads HTTP and HTTPS requests and blocks the ones that look like attacks, such as SQL injection or cross-site scripting. It works at layer 7, which is why it complements the layer 3 and 4 filters you built earlier.

### Key ideas
- Azure has two main places to run a WAF. **Azure Front Door** is a global entry point at Microsoft's edge locations, suited to internet-facing apps across regions. **Application Gateway** (module 34) is a regional load balancer, and its WAF v2 tier protects apps in one region and virtual network.
- The rules live in a **WAF policy**, a separate resource that you associate with the service. On Front Door the policy is linked to one or more domains. On Application Gateway it can apply to the whole gateway, to one listener (a site) or to one URL path.
- A policy has **managed rules** and **custom rules**. Managed rules are maintained by Microsoft and cover common attack classes. The Azure Default Rule Set and the older OWASP Core Rule Set are the main ones. Custom rules are yours: they match on things such as IP address, country, header or URL.
- Custom rules run before managed rules and have a **priority** number. A lower number is evaluated first. A rule can allow, block or log a request.
- Managed rules use **anomaly scoring**. Each matching rule adds to a request's score according to its severity, and the request is blocked once the total passes a threshold, rather than on the first match.
- A policy runs in one of two **modes**. **Detection** logs what the rules would do but lets everything through. **Prevention** blocks the requests that match.
- Which managed rules you get depends on the tier. On Front Door the managed rule sets belong to the Premium tier, and Standard supports custom rules only. Check current feature tables before choosing.
- The AWS equivalent is **AWS WAF**, which uses a **web ACL** with rules and managed rule groups, attached to CloudFront, an Application Load Balancer or API Gateway.
- A WAF is one layer. It does not fix a vulnerable application. It buys time and reduces noise while the code is fixed.

### In practice
- Create a policy for Application Gateway in Detection mode first:

```bash
az network application-gateway waf-policy create --resource-group rg-web --name waf-shop \
  --type OWASP --version 3.2

az network application-gateway waf-policy policy-setting update --resource-group rg-web \
  --policy-name waf-shop --mode Detection --state Enabled
```

- Associate the policy with the gateway in the portal (Web application firewall blade) or on a single listener to test on one site first.
- Turn on diagnostic settings that send the WAF logs to a Log Analytics workspace (module 49), or you will have no way to see what the rules matched.
- For Front Door, choose the policy and the domains under Security policies, then confirm the association shows on the domain.
- Write down which mode each policy is in. A policy left in Detection protects nothing.

### Common mistakes
- Creating a policy and never associating it with a gateway or domain.
- Starting in Prevention mode on a live site without a testing period.
- Leaving Detection mode on after tuning, so attacks are logged but not stopped.
- Expecting the WAF to protect an app that can still be reached directly by its public address, bypassing the front door.
- Choosing the Front Door tier without checking which rule sets it includes.

### Key terms
- **WAF (web application firewall):** a filter that inspects HTTP requests for attacks.
- **WAF policy:** the resource that holds a WAF's rules, mode and settings.
- **Managed rules:** attack signatures maintained by the provider.
- **Custom rule:** a rule you write, matched by priority before managed rules.
- **Anomaly scoring:** adding up the severity of every rule a request matches and blocking when a threshold is reached.
- **Detection mode:** a mode that logs matches without blocking.

## Lesson 2: Tuning managed rules and false positives

A WAF that blocks real customers is a failed deployment. Managed rules are written for the average application and will sometimes match your normal traffic. Tuning is the routine of finding those matches and removing them precisely.

### Key ideas
- A **false positive** is a legitimate request that a rule blocks, for example a customer's address field containing an apostrophe that looks like SQL, or a rich text editor posting HTML.
- The safe order is: deploy in **Detection**, run real traffic through it, read the logs, tune, then switch to **Prevention**. Keep reviewing logs afterwards, because the application changes.
- Each logged match shows the **rule ID**, the rule group, the matched part of the request, the URL and the action taken. The rule ID is what you work from.
- The least damaging fix is an **exclusion**. An exclusion tells a rule, rule group or rule set to ignore one named part of the request, such as the cookie `session` or the form field `comment`. Everything else is still checked.
- Disabling a single rule is the next option. Disabling a whole rule group, or the whole policy, removes protection from every request, so it is the last resort.
- A **custom rule with an Allow action** can let trusted traffic skip checks, for example a payment provider's callback address. Use a narrow match, because any request that matches it is let through.
- Exclusions and overrides apply per policy. A policy attached to one site does not change the others.
- Keep a record of every change: the rule ID, why it was changed, who approved it and the date. Without it nobody knows later whether an exclusion is still needed.
- AWS WAF has a similar routine. Set a rule to **Count** mode to see matches without blocking, then override the rule or add a scope-down statement.
- Tune with data, not by guesswork: a spike of blocks right after a release often points to a new form field or API call.

### In practice
- Find which rules block most often in the last day. This query is for Application Gateway logs in Log Analytics (the column names depend on your logging mode):

```kusto
AzureDiagnostics
| where Category == "ApplicationGatewayFirewallLog"
| where TimeGenerated > ago(1d)
| summarize hits = count() by ruleId_s, action_s, requestUri_s
| order by hits desc
```

- For a blocked checkout, ask the customer for the time of the failure and find that request in the log. Note the rule ID, and the field named as the match.
- Add an exclusion for that one field on that one rule, then repeat the test while still in Detection mode.
- Check that the exclusion did not hide real attacks: search the logs for the same rule ID on other URLs.
- When the log has been quiet for a few days of normal traffic, switch to Prevention and watch the first hours closely.

### Common mistakes
- Disabling a rule group because one rule in it is noisy.
- Excluding an entire header or the whole request body when one field is the problem.
- Skipping the log review and tuning from a customer's screenshot alone.
- Adding broad allow rules, such as a whole country, to make a complaint go away.
- Never revisiting exclusions after the application that needed them was retired.

### Key terms
- **False positive:** a legitimate request that a rule wrongly blocks.
- **False negative:** an attack that no rule catches.
- **Exclusion:** an instruction that a rule ignores one named part of a request.
- **Rule ID:** the number that identifies the rule that matched in a WAF log.
- **Count mode:** in AWS WAF, a rule action that records a match without blocking.

## Lesson 3: DDoS Protection tiers

A distributed denial of service (DDoS) attack tries to make a service unavailable by flooding it with traffic from many sources. The defence is mostly capacity and detection at the provider's edge, and the question for you is which level of protection a workload deserves.

### Key ideas
- Attacks come in three broad kinds. **Volumetric** attacks fill the network link. **Protocol** attacks, such as SYN floods, exhaust connection tables. **Application layer** attacks send many requests that look valid to use up the app's resources.
- Every Azure public IP gets **infrastructure protection** by default at no extra charge. It defends Azure's platform as a whole, not your application's specific traffic profile.
- **Azure DDoS Network Protection** is enabled on a **virtual network**. It covers the public IP addresses of resources in that network, learns what normal traffic looks like for each and adapts its thresholds. It adds attack metrics, diagnostic logs, access to the DDoS Rapid Response team and cost protection that can credit scale-out charges caused by an attack.
- **Azure DDoS IP Protection** applies the same mitigation engine to **individual public IPs** at a lower cost, without the extras such as Rapid Response and cost protection. It fits a small number of exposed addresses.
- Both tiers protect layers 3 and 4. They do not read HTTP content. A flood of valid-looking web requests is a layer 7 problem that a **WAF**, rate limits and caching (module 34) help with.
- Services behind Front Door benefit from the global edge, which absorbs traffic away from your origin. Keep the origin locked so it only accepts traffic from the front door.
- The AWS equivalents are **AWS Shield Standard**, on by default for AWS resources, and **Shield Advanced**, a paid tier with extra detection, response support and cost protection. CloudFront and Route 53 are common ways to put capacity in front of an app.
- Protection does not remove the need for design. Autoscaling (module 23), redundancy across zones and a way to serve a cut-down page give you room while mitigation works.
- Check current pricing and feature differences between the tiers before recommending one. A per-network plan is a significant fixed monthly cost.

### In practice
- Create a DDoS protection plan and link it to a virtual network:

```bash
az network ddos-protection create --resource-group rg-net --name ddos-prod
az network vnet update --resource-group rg-net --name vnet-prod \
  --ddos-protection true --ddos-protection-plan ddos-prod
```

- List the public IPs in scope and note which services own them, so you know what is protected.
- Send the DDoS metrics and logs to a Log Analytics workspace, and create an alert on the metric that shows when a public IP is under attack, routed to an action group (module 48).
- Write a short runbook: who is called, what is checked first and how to reach the provider's support during an attack.
- Rehearse by watching the platform's own metrics during a planned test with an approved provider. Never run a flood test against infrastructure without permission.

### Common mistakes
- Assuming the default infrastructure protection is tuned to your application.
- Paying for network-level protection on a network with one small, low-risk public IP, or leaving a critical network on the default.
- Treating DDoS protection as a replacement for a WAF.
- Leaving the origin servers reachable on public addresses, so attackers skip the protected front door.
- Having no alert, so the first sign of an attack is a customer complaint.

### Key terms
- **DDoS (distributed denial of service):** an attack that floods a service from many sources.
- **Volumetric attack:** an attack that consumes bandwidth.
- **Infrastructure protection:** the default, platform-wide DDoS defence on Azure public IPs.
- **DDoS Network Protection:** an Azure tier enabled per virtual network, with adaptive tuning and attack support.
- **DDoS IP Protection:** an Azure tier enabled per public IP address.
- **AWS Shield:** the AWS DDoS protection service, with Standard and Advanced tiers.

## Lesson 4: TLS termination and end-to-end TLS

TLS encrypts traffic between a browser and a service. Where that encryption ends decides what your edge devices can see and what an attacker on the inside of your network can read.

### Key ideas
- **TLS termination** (or **offloading**) means the edge service, such as Application Gateway, Front Door or an AWS load balancer, decrypts the connection. It holds the certificate and the private key, and does the cryptographic work.
- Termination is what lets a WAF read the request. A WAF cannot inspect traffic it cannot decrypt.
- If the edge then sends plain HTTP to the backend, the last hop is unencrypted. This is acceptable only when that network is trusted and the data is not sensitive, and many compliance rules say it is not.
- **End-to-end TLS** (re-encryption) decrypts at the edge for inspection and then opens a **new TLS connection** to the backend. The backend needs its own certificate.
- With **TLS passthrough**, a layer 4 service forwards the encrypted bytes untouched, so the backend terminates TLS. Nothing at layer 7 in between can inspect or route on the contents.
- When the edge connects to a backend over HTTPS, it validates the backend's certificate. The certificate must come from a trusted authority and the name on it must match the host name the edge uses. Application Gateway lets you upload the trusted root certificate for a private authority.
- The browser connection and the backend connection are independent. They can use different certificates, names and TLS versions.
- Certificates expire. Store them in **Key Vault** (module 61) and let the gateway fetch them, or use certificates the provider manages, such as Front Door managed certificates or AWS Certificate Manager, which renew automatically.
- Set a minimum TLS version of 1.2 and redirect HTTP to HTTPS at the edge. Consider the **HTTP Strict Transport Security (HSTS)** header so browsers insist on HTTPS.
- **Server Name Indication (SNI)** lets one frontend IP address serve many certificates by host name.

### In practice
- On Application Gateway, create an HTTPS listener with a certificate, an HTTPS backend setting and a redirect from port 80:

```bash
az network application-gateway ssl-cert create --resource-group rg-web --gateway-name agw-shop \
  --name cert-shop --key-vault-secret-id https://kv-shop.vault.azure.net/secrets/shop-cert

az network application-gateway http-settings update --resource-group rg-web --gateway-name agw-shop \
  --name backend-https --protocol Https --port 443 --host-name-from-backend-pool true
```

- A backend health probe that uses HTTPS shows whether the gateway trusts the backend certificate. Read the health message if the backend shows Unhealthy.
- On Front Door, set the origin forwarding protocol to HTTPS only, and make sure the origin host header matches a name on the origin's certificate.
- Test from outside with a command line client and check the certificate chain and expiry date:

```bash
openssl s_client -connect shop.example.com:443 -servername shop.example.com </dev/null 2>/dev/null | openssl x509 -noout -subject -issuer -dates
```

- Put certificate expiry dates in a calendar or an alert, even if renewal is automatic.

### Common mistakes
- Terminating TLS at the edge and sending plain HTTP over a network that carries sensitive data.
- A backend certificate with the wrong name, which makes the health probe fail with a certificate error.
- Uploading a certificate without its intermediate certificates, so some clients fail.
- Letting a certificate expire because renewal depended on one person.
- Passing TLS through a service and then expecting a layer 7 WAF to filter it.

### Key terms
- **TLS termination:** decrypting the client connection at an edge service.
- **End-to-end TLS:** decrypting at the edge for inspection and re-encrypting to the backend.
- **TLS passthrough:** forwarding encrypted traffic without decrypting it.
- **SNI (Server Name Indication):** the host name a client sends so the server presents the right certificate.
- **HSTS:** a header that tells browsers to use HTTPS only for a site.

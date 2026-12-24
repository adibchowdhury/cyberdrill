# Module 29: API Management and Integration

Most cloud applications are a set of services that talk to each other through APIs, and many of those APIs are used by people outside the team that built them. Putting every service on its own public address with its own login and its own limits does not scale. This module covers the layer that sits in front of APIs: what Azure API Management is and which tier to choose, how policies add security and limits without changing the service, how to publish an API privately, how Logic Apps connects systems with little code, and how Amazon API Gateway compares.

## Lesson 1: API Management tiers and gateways

Suppose Contoso has an orders service that its own web shop uses. Now a delivery partner wants to look up order status, and a mobile team wants to build an app on the same data. If you simply give each of them the address of the orders service, you quickly meet problems. Every consumer needs its own credentials. One partner's badly written loop can flood the service with calls. A change to the service's address breaks everybody at once. And you cannot tell who is calling what. Azure API Management (APIM) is the service that solves this by standing in front of your back-end APIs as a single, controlled front door. By the end of this lesson you should be able to describe the parts of an APIM instance, explain products and subscription keys, compare the tiers, and say when APIM is the wrong tool.

### What an API is, and what APIM adds

An **API** is a contract: a set of web addresses, the methods you may use on them (such as GET to read and POST to create) and the data formats they accept and return. One system calls another by following that contract. APIM does not replace your back-end services. It publishes them through one gateway so that consumers see a consistent interface while the services behind it stay private to the team that owns them.

An APIM instance has three parts. The **gateway** is the component that receives each API call, applies rules to it and forwards it to the back end. The **management plane** is where administrators define APIs, products, policies and users, through the portal, the CLI, ARM templates or Bicep. The **developer portal** is a website generated for you where consumers read the documentation, try calls and obtain their keys.

### APIs, products and subscription keys

Inside APIM you add each back-end API, often by importing an OpenAPI definition, which is a machine-readable description of an API's operations. APIM then creates those operations for you. The back end can be anything the gateway can reach: an App Service, a function, a container app, a VM or a service in your own datacenter.

APIs are grouped into **products**. A product is a bundle of APIs offered to consumers on common terms. A product is either **open**, so anyone can call it, or **protected**, which requires a subscription key. It may carry its own call limits and show its own terms of use, and an administrator can choose whether a subscription request is approved automatically or by hand. A consumer subscribes to a product and receives a **subscription key**, which they send in the `Ocp-Apim-Subscription-Key` header with every call. For Contoso, you might create a "Partner" product containing only the order-status API, with a modest rate limit, and give the delivery partner a key for that product alone. The key tells APIM who is calling, so that limits and usage reports are per consumer. It is an identification tool. It is not strong security on its own, which is the subject of lesson 2.

### Choosing a tier

APIM comes in several tiers, and the choice affects cost, availability and networking, so make it early. The **classic tiers** are Developer, Basic, Standard and Premium, plus the **Consumption** tier, which is serverless: it scales automatically and bills per call. The **v2 tiers** (Basic v2, Standard v2 and Premium v2) are a newer design that offers fast provisioning and scaling and different networking options. Microsoft describes Basic v2 as for development and testing, and Standard v2 and Premium v2 as for production.

The details that matter most are these. **Developer** is for evaluation and non-production work, has no SLA and has one scale unit. **Premium** is the enterprise tier: it adds multiple regions (classic Premium only), availability zones (also in Premium v2) and virtual network injection (also in Developer and Premium v2). Basic, Basic v2, Standard and Standard v2 cannot be injected into a virtual network, and Basic v2 does not support private endpoints either. The Consumption tier has neither private endpoints nor a developer portal, and it does not offer the Azure Monitor and Log Analytics request logs that the other tiers do. Microsoft keeps a feature table that changes as tiers evolve, so read the current comparison before you commit. Creating or changing an instance can take many minutes, and some changes, such as moving tier or network mode, are disruptive, so decide before you build on it.

### Self-hosted gateways and where APIM does not fit

A **self-hosted gateway** is a Linux-based container version of the gateway that you run yourself, commonly on Kubernetes, in your own datacenter or in another cloud, while still managing it from the same APIM instance. It is useful when a back end cannot move and you want API traffic to stay close to it, or local rules require it. It is available only in the Developer and Premium tiers.

APIM is not always the right answer. If one internal service has a single consumer and needs nothing more than a load balancer, APIM adds cost and one more hop to troubleshoot. Do not confuse it with Azure Application Gateway, which is a web load balancer (module 34) and not an API management product. On AWS, the closest equivalent to APIM is Amazon API Gateway (lesson 5).

### In practice

Create a Developer-tier instance for a lab. The name must be globally unique and creation takes a while:

```bash
az group create --name rg-api-lab --location westeurope
az apim create --resource-group rg-api-lab --name apim-contoso-lab \
  --publisher-name "Contoso" --publisher-email api-admin@contoso.example \
  --sku-name Developer
```

The publisher name and email appear in the developer portal and in notifications. Import the orders API from its OpenAPI definition and list the APIs:

```bash
az apim api import --resource-group rg-api-lab --service-name apim-contoso-lab \
  --api-id orders --path orders --display-name "Orders API" \
  --specification-format OpenApi --specification-url https://app-orders.example.net/openapi.json
az apim api list --resource-group rg-api-lab --service-name apim-contoso-lab --output table
```

`--path orders` makes the API available under `/orders` on the gateway. Call it through the gateway with a subscription key:

```bash
curl -H "Ocp-Apim-Subscription-Key: $APIM_KEY" https://apim-contoso-lab.azure-api.net/orders/12345
```

A `200` response with the order data means the call went through the gateway to the back end. A `401` with a message about a missing or invalid key means the header was absent or the key belongs to a product that does not include this API. Finally, write a short tier recommendation for the ticket: production or not, regions needed, network isolation needed, expected call volume, and the SLA the business asks for.

### Common mistakes

- Using the Developer tier for production. It has no SLA and one unit.
- Choosing a tier by price alone, then discovering it lacks the network or zone feature required.
- Treating the subscription key as strong security. It identifies a consumer for limits and billing. It is not a replacement for sign-in (lesson 2).
- Leaving the back end publicly reachable, so callers can skip the gateway and its policies.
- Putting the subscription key in a mobile app or in a public repository.

### Key ideas

- APIM publishes back-end APIs through one controlled gateway. It has a gateway, a management plane and a developer portal.
- APIs are bundled into products. A consumer subscribes to a product and sends its key in a header, so you can limit and measure each consumer.
- Tiers differ in SLA, regions, zones and networking, and the table changes over time, so check it before choosing.
- A self-hosted gateway keeps traffic close to back ends that cannot move.
- APIM adds cost and a hop, so it is wrong for a single internal service with one consumer.

### Key terms

- **Gateway**: the component that receives API calls and applies policies.
- **Product**: a bundle of APIs offered to consumers with shared rules.
- **Subscription key**: a secret that identifies an API consumer to APIM.
- **Developer portal**: the website where consumers read documentation and get keys.
- **Self-hosted gateway**: a gateway you run yourself, managed from APIM.

## Lesson 2: Policies for authentication, rate limits and transformation

The Contoso orders API now has three kinds of caller: the web shop, the delivery partner and the mobile app. Each needs different treatment. The partner must be proven to be who it claims, the mobile app must not call more than sixty times a minute, and the back end should never see the internal path names that the gateway uses. You could build all this into the orders service, but then every other service needs the same code. The strength of a gateway is that behaviour can be added in one place, as **policies**. A policy is a small piece of configuration that runs on each request or response. By the end of this lesson you should be able to read a policy document, explain the four sections and the scopes, and use policies to validate tokens, limit callers and reshape traffic.

### How a policy document is organised

Policies are written in XML and run in four sections. The **inbound** section runs on the request before it goes to the back end. The **backend** section controls the call to the back end itself. The **outbound** section runs on the response before it returns to the caller. The **on-error** section runs if something fails in any of the others.

A policy can be set at several **scopes**, from broadest to narrowest: **global** (all APIs), **workspace** (the APIs of one team's workspace, where workspaces are in use), **product**, **API** and **operation**. A narrower scope inherits the wider one through an element named `<base />`. This is the most important detail in the lesson. If you leave `<base />` out of a section, you drop the policies of the wider scope, which could silently remove a security check with no error message, because the policy document is still perfectly valid. Microsoft's advice is to put `<base />` at the start of every section, and there is a built-in Azure Policy definition that audits for it. One more detail: a subscription that covers all APIs, a single API, or the built-in all-access subscription does not trigger product-scope policies, because the call is not made through a product.

### Authentication: who is calling?

The subscription key from lesson 1 only identifies a consumer. To know who a person or application really is, the caller should present a signed token, normally a **JSON Web Token (JWT)** issued by Microsoft Entra ID. The `validate-jwt` policy checks the token's signature against the identity provider's published keys, then checks the issuer, the intended audience and any required **claims**, which are facts carried in the token such as a role or a scope. By default it also insists on an expiry (`exp`) claim. If any check fails, the gateway returns `401 Unauthorized` (you can change the code with `failed-validation-httpcode`) and the back end never sees the request. The gateway reads the identity provider's key list from the `openid-config` address and caches it for about an hour. Microsoft also provides a policy named `validate-azure-ad-token` made specifically for tokens issued by Microsoft Entra, which is worth reading about before you build on `validate-jwt` for Entra tokens.

Authentication to the back end is a separate step. The `authentication-managed-identity` policy has APIM obtain a token for its own managed identity (module 14) and attach it to the call, so the back end can know the call came from the gateway without anyone storing a secret.

### Limits: how much may they call?

`rate-limit` caps the calls a subscription can make in a period, for example sixty per minute. It is applied only when the call carries a subscription key, it works at product, API and operation scope, and its window can be at most 300 seconds. `rate-limit-by-key` does the same for a key you choose, such as the caller's IP address or a claim in their token, so limits can apply to users rather than to a shared subscription. It is not available in the Consumption tier, and it uses one counter per key value across every scope where you set it, so add the scope name to the key if you want separate counters. Two cautions from the documentation: the counting is spread across gateway instances, so a limit is never completely accurate, and each gateway (including each region of a multi-region deployment) counts on its own. `quota` sets a longer total, such as calls per month. A caller who exceeds a limit receives `429 Too Many Requests`, and the response carries a `Retry-After` header with the number of seconds to wait. Limits protect your back end and also make one customer's runaway code a smaller problem for everyone else.

### Transformation and protection

Policies can also change traffic. `set-header` adds, replaces or removes headers. `rewrite-uri` changes the path the back end sees, so a public `/orders/{id}` can map to an internal path. `set-body` and Liquid templates change content, and `cors` tells browsers which web origins may call the API. Use these to hide back-end details, for example by removing a `Server` or `X-Powered-By` header that reveals technology.

For protection, `ip-filter` allows or blocks address ranges, and `validate-content` checks that a request body matches the API's schema, rejecting malformed requests early. Together with a web application firewall in front (module 34) they reduce bad traffic reaching the back end.

### Writing policies safely

Policy expressions let a policy use values from the request, written as C# inside `@(...)`. Keep them short and test them, because an error in an expression returns a `500` to the caller. Store constants and secrets as **named values**, which can reference Key Vault, instead of pasting them into the XML. And return plain, generic error messages: never stack traces or internal host names. A caller who sees `Database server sql-prod-01 refused the connection` has just learned the name of an internal system. A caller who sees `Service temporarily unavailable` has learned nothing useful, while your own logs still record the full detail. The `on-error` section is the right place to turn internal failures into short, safe responses.

### In practice

An API-scope policy that validates an Entra token, applies a limit and passes the caller's identity to the back end:

```xml
<policies>
  <inbound>
    <base />
    <validate-jwt header-name="Authorization" failed-validation-httpcode="401"
                  failed-validation-error-message="Unauthorized">
      <openid-config url="https://login.microsoftonline.com/{tenant-id}/v2.0/.well-known/openid-configuration" />
      <audiences>
        <audience>api://orders-api</audience>
      </audiences>
      <required-claims>
        <claim name="roles" match="any">
          <value>Orders.Read</value>
        </claim>
      </required-claims>
    </validate-jwt>
    <rate-limit-by-key calls="60" renewal-period="60"
                       counter-key="@(context.Request.IpAddress)" />
    <set-header name="X-Caller-Id" exists-action="override">
      <value>@(context.Request.Headers.GetValueOrDefault("Authorization","").AsJwt()?.Subject)</value>
    </set-header>
  </inbound>
  <backend><base /></backend>
  <outbound>
    <base />
    <set-header name="X-Powered-By" exists-action="delete" />
  </outbound>
  <on-error><base /></on-error>
</policies>
```

Read it from the top. `<base />` keeps the wider policies. `validate-jwt` looks up Entra's signing keys from the `openid-config` address, accepts only tokens meant for `api://orders-api`, and requires the role `Orders.Read`. `rate-limit-by-key` allows sixty calls in sixty seconds per caller IP address. `set-header` passes the token's subject, which identifies the caller, to the back end in a header called `X-Caller-Id`. In the outbound section a header that reveals technology is removed.

Test each rule on purpose and record the status codes in the change ticket: no token (`401`), a token with the wrong audience (`401`), a valid token above the rate limit (`429`) and a valid token inside the limit (`200`). Use the trace feature in the portal's test console to see which policies ran and in what order.

### Common mistakes

- Deleting `<base />`, which silently removes inherited policies.
- Checking only that a token exists, not its issuer, audience and claims.
- Setting a rate limit per subscription and then sharing one subscription among many users.
- Forgetting that policies do not protect a back end that is directly reachable from the internet.
- Copying a tenant ID, secret or key into the XML instead of using a named value.

### Key ideas

- Policies add behaviour at the gateway in four sections (inbound, backend, outbound, on-error) and four scopes (global, product, API, operation).
- `<base />` keeps wider policies. Removing it drops them without any error.
- `validate-jwt` checks signature, issuer, audience and claims. A failure returns `401` before the back end is reached.
- `rate-limit`, `rate-limit-by-key` and `quota` cap calls and return `429` when exceeded.
- Transformation hides back-end details. Named values and Key Vault keep secrets out of the XML.

### Key terms

- **Policy**: a configuration step that runs on an API request or response.
- **Scope**: where a policy applies: global, product, API or operation.
- **validate-jwt**: the policy that checks a signed token and its claims.
- **Rate limit / quota**: a cap on calls per short period, and a cap over a longer period.
- **Named value**: a stored constant or secret that policies can reference.

## Lesson 3: Exposing internal APIs privately

Not every API belongs on the internet. The Contoso orders API is used by the web shop in the same network, by an on-premises warehouse system over a VPN, and by a few partners. Exposing it publicly means anyone on the internet can find the gateway's address and try their luck against it. Exposing it privately shrinks what an attacker can see and reach. In APIM this is really two separate questions: how callers reach the gateway, and how the gateway reaches the back ends. By the end of this lesson you should be able to choose between virtual network injection and a private endpoint, explain why DNS must be planned, and lock a back end so callers cannot go around the gateway.

### Inbound and outbound

**Inbound** is the path from callers to the gateway. **Outbound** is the path from the gateway to the back ends. Each can be public or private, and each needs its own design. A common half-finished job is a private gateway in front of a back end that is still reachable from the internet, which gives a false sense of safety. Another is a back end that is properly private but a gateway that is public with no token checks. Draw both paths on one diagram, caller to gateway and gateway to back end, and mark each as public or private. If you cannot say which, you do not yet have a design. Decide what each of your real callers needs, because the answer will often differ between the web shop, a warehouse system and a partner.

### Virtual network injection

With **virtual network injection** you place the APIM instance inside a subnet of your own virtual network (module 30). In **internal** mode the gateway has only a private IP address and is reachable only from that network, from peered networks and over VPN or ExpressRoute connections (modules 32 and 36). In **external** mode the gateway still has a public address but can reach private back ends. Injection needs a dedicated subnet and carefully written network security group rules. In the classic design it is available only in the Developer and Premium tiers. Premium v2 has its own injection model, which uses a delegated subnet, covers the gateway only and is set when you create the instance. The tier you choose in lesson 1 therefore decides what is possible.

### Private endpoints and outbound integration

A **private endpoint** (module 37) gives the gateway a private IP address in your virtual network for inbound traffic without injecting the whole instance. It is usually simpler, it works on more tiers (Developer, Basic, Standard, Standard v2, Premium and Premium v2 at the time of writing, but not Basic v2 or Consumption), and once it is configured you can turn off public network access. It affects inbound traffic only, and public network access can be switched off only after a private endpoint exists. For the outbound side, the Standard v2 and Premium v2 tiers offer **virtual network integration**, which lets the gateway reach back ends in a delegated subnet or peered networks. Combining an inbound private endpoint with outbound integration on Standard v2 gives end-to-end isolation. Check Microsoft's current networking table before designing, because tier support changes.

### DNS: the part that is easy to forget

A private gateway still has a name, such as `apim-contoso-lab.azure-api.net`, and callers will use that name. For private access to work, the name must resolve to the gateway's private IP address when asked from inside your network. Without that, callers get the public address, or no answer at all, and the design looks broken. The usual fix is a **private DNS zone** (module 33) linked to the virtual network, with a record for the gateway's host name, or an entry in the DNS service your company already runs.

### Serving a private API to the internet in a controlled way

Sometimes a private API must still be reachable from the outside, but only through a path you choose. The standard pattern puts an **Application Gateway with a web application firewall** in front of an internal-mode APIM (module 34). The firewall inspects traffic, gives you a single public address, and forwards only the paths you publish. Everything else, including the APIM management endpoints and any paths for internal consumers, stays unreachable from outside. This pattern costs more than a bare public gateway because you now run two services, and it adds another place to troubleshoot, so use it when you really need to expose some APIs externally while keeping APIM itself inside the network.

### Locking down the back end and the subnet

Whatever the front looks like, the back end must stop accepting calls from anywhere but the gateway. Turn off public access on the back end or restrict it to the gateway's address, so a caller who discovers the back end's address cannot go around APIM and its policies. Authentication still matters too: private networking reduces exposure but does not replace token validation, and the internal network should be treated as untrusted. If APIM sits in a subnet with a network security group, that group must allow the management and dependency traffic APIM needs. A blocked required rule can stop the service from working, so follow Microsoft's current list.

AWS reaches the same goal with a **private API**, which is reachable only through an interface VPC endpoint (lesson 5).

### In practice

Show the network mode of an instance and its addresses:

```bash
az apim show --resource-group rg-api-lab --name apim-contoso-lab \
  --query "{mode:virtualNetworkType, privateIp:privateIpAddresses, publicIp:publicIpAddresses}"
```

`mode` reports `None`, `External` or `Internal`. For an internal gateway, `privateIp` holds the address that DNS must point at. Create a private DNS zone and an A record for the gateway (the private IP is an example here):

```bash
az network private-dns zone create --resource-group rg-api-lab --name azure-api.net
az network private-dns link vnet create --resource-group rg-api-lab \
  --zone-name azure-api.net --name link-hub --virtual-network vnet-hub --registration-enabled false
az network private-dns record-set a add-record --resource-group rg-api-lab \
  --zone-name azure-api.net --record-set-name apim-contoso-lab --ipv4-address 10.10.5.4
```

The first command creates the zone, the second links it to the virtual network so that VMs there use it, and the third adds the record. Then test from a VM in the virtual network and from a laptop outside it:

```bash
nslookup apim-contoso-lab.azure-api.net
curl -i https://apim-contoso-lab.azure-api.net/orders/12345
```

From inside, the name should resolve to a `10.x` address and the call should reach the gateway. From outside, it should fail to resolve or connect. Test from both places, because a test from the internet alone proves nothing about the private path. Finish with a short design note: who calls the API, from where, which path they take, how the back end is locked to the gateway, and what DNS must contain.

### Common mistakes

- Making the gateway private and leaving the back end public.
- Forgetting DNS, so callers get a public address or no answer.
- Blocking APIM's required traffic in the subnet's NSG.
- Using the public name in a test from the internet and concluding the private design works.
- Assuming private access means no authentication is needed.

### Key ideas

- Inbound (callers to gateway) and outbound (gateway to back end) are separate designs.
- Injection puts the gateway in your subnet (internal or external mode). A private endpoint gives it a private inbound address and works on more tiers.
- The tier decides which options exist, so check the current table.
- Private access needs DNS that resolves the gateway name to its private IP.
- Lock the back end to the gateway and keep token validation, because the internal network is not trusted by default.

### Key terms

- **Inbound / outbound**: the path to the gateway, and the path from the gateway to the back end.
- **Virtual network injection**: placing the gateway in your own subnet.
- **Internal mode**: a gateway that has only a private IP address.
- **Private endpoint**: a private IP address in your network for a service.
- **Private DNS zone**: DNS records that resolve only inside linked networks.

## Lesson 4: Integrating systems with Logic Apps

Not all integration work is an API. When Contoso's shop receives an order, several things must happen: the order is copied to the finance system, a message goes to a chat channel, and if the amount is large, a manager must approve it. Each step talks to a different system with its own login and its own way of failing. Writing and maintaining code for each such flow is slow, and the person who wrote it eventually leaves. Azure Logic Apps lets you build these flows from ready-made steps in a visual designer and run them without managing servers. By the end of this lesson you should be able to explain triggers, actions and connectors, choose between the Consumption and Standard models, handle failures and duplicate messages, and say when Logic Apps is the wrong tool.

### Workflows, triggers and actions

A Logic Apps **workflow** is a recipe. It always starts with exactly one **trigger**, the event that starts a run, such as a message arriving in a queue, a file landing in storage, an HTTP request or a timer. After the trigger come **actions**, the steps that do the work, run in order, with conditions, loops and parallel branches. In the Contoso flow the trigger is "a message arrives in the `orders` queue", and the actions parse the order, call the finance API and post to chat, with a condition that decides whether approval is needed. The platform records each run, including the inputs and outputs of every step, which makes troubleshooting straightforward: you open the failed run and see exactly where it stopped and what data it held.

### Connectors

You rarely write the code that talks to other services, because Logic Apps provides **connectors**, prebuilt integrations of which Microsoft's documentation lists more than 1,400: Azure services, Microsoft 365, Salesforce, SAP, SQL Server, file transfer and many more. There are two kinds. **Built-in** connectors run natively inside the Logic Apps runtime, which makes them fast, and they cover workflow control, data handling and common services. **Managed** connectors are shared services hosted by Microsoft that act as proxies for other systems' APIs, and most need an authenticated connection. They may be priced differently, so check before building a flow that calls one in a tight loop.

### Consumption or Standard

There are two main hosting models. A **Consumption** logic app runs in the shared multitenant service, holds a single workflow, and is billed per execution, so it suits light or unpredictable work and is the easiest way to start. A **Standard** logic app runs on a hosting plan you size, holds several workflows, and offers integrated support for virtual networks and private endpoints, local development and your own static IP addresses, which suits steady volumes or network-isolated work. The documentation lists further options, such as running Standard in an App Service Environment. Choose by looking at current pricing and features, because both change over time.

Workflows work well with the rest of this module. They can call APIs you manage in APIM, and APIM can publish a logic app's HTTP trigger as an API with policies in front of it.

### Authentication, reliability and duplicates

A connection is how a workflow signs in to another service. Prefer a **managed identity** wherever the connector supports it, so that no password is stored or rotated (module 14). Where a connector needs a user sign-in, use a dedicated service account with the least access and record who owns it, because a workflow that runs under an employee's account stops when that person leaves.

Make workflows reliable. Set **retry policies** on actions that call other systems, so a brief outage does not fail the run. Add a branch that runs after a failure, for example to alert the integration team. And design for duplicates: Microsoft's documentation states that Logic Apps delivers a message at least once, so on rare occasions a message is delivered twice. If a second run would create a second invoice, the workflow must be **idempotent**, for example by checking whether the order number has already been recorded.

### Where Logic Apps fits among its neighbours

Logic Apps is for orchestration and integration, not for heavy computation. Custom code and high volumes belong in Functions (module 27), Service Bus (module 28) or a container. Related services overlap: **Power Automate** is for business users working on Microsoft 365 data, **Azure Automation** runbooks suit infrastructure tasks such as restarting VMs, and **Azure Data Factory** moves and transforms data at scale. On AWS, **Step Functions** orchestrates workflows and **EventBridge** routes events. Treat workflow definitions as code: store them in Git and deploy them with Bicep or ARM templates (module 51), not by editing production in the portal.

### In practice

Create a Consumption logic app from a definition file and check its state:

```bash
az extension add --name logic
az logic workflow create --resource-group rg-api-lab --name logic-order-notify \
  --location westeurope --definition @workflow-definition.json
az logic workflow show --resource-group rg-api-lab --name logic-order-notify --query state
```

The first line installs the CLI extension that contains the `az logic` commands. The definition file holds the workflow in JSON, which the designer produces. The state should read `Enabled`. In outline, the workflow looks like this:

```text
Trigger:  When a message arrives in the Service Bus queue "orders"
Action 1: Parse JSON (order)
Action 2: HTTP call to the ERP API through APIM (managed identity)
Condition: status code is 200
  Yes: Post a message in the "Orders" chat channel
  No:  Send an email to the integration team and keep the message for review
```

Open a failed run in the portal, find the step that failed, read its input and output, and write what you found in the ticket. Then test the duplicate case: send the same test message twice and check that the second run does not create a second record.

### Common mistakes

- Putting passwords in workflow steps instead of using a managed identity or Key Vault.
- No failure handling, so a failed step stops the workflow and nobody knows.
- Not designing for duplicates, so a retry creates duplicate orders.
- Letting a trigger poll every few seconds, which adds cost for little gain.
- Building a large workflow in production by hand, with no copy in Git.

### Key ideas

- A workflow is one trigger followed by actions, with every run recorded step by step.
- Connectors are prebuilt integrations: built-in ones run inside the runtime, managed ones are shared services.
- Consumption is pay-per-run, multitenant and one workflow per app. Standard is plan-based, hosts several workflows and supports virtual networks.
- Use managed identities, retry policies, failure branches and idempotent design.
- Logic Apps orchestrates. Heavy code belongs in Functions or containers, and workflow definitions belong in Git.

### Key terms

- **Workflow**: the sequence of a trigger and actions that makes up an integration.
- **Trigger**: the event that starts a workflow run.
- **Connector**: a prebuilt integration with another service.
- **Consumption / Standard**: the pay-per-run multitenant model and the plan-based model.
- **Run history**: the recorded inputs and outputs of each run's steps.

## Lesson 5: AWS API Gateway compared

Contoso's parent company runs on AWS, and in a joint design review someone asks, "How is Amazon API Gateway different from the API Management you set up?" Most large organisations use more than one cloud, and you will be asked to compare equivalent services. Amazon API Gateway does the same basic job as APIM, publishing and protecting APIs, but it is built differently, bills differently and has a different set of strengths. By the end of this lesson you should be able to describe the API types, map the main APIM features to their AWS counterparts, and give a reasoned recommendation for a scenario.

### Three kinds of API

Amazon API Gateway offers three API types. **HTTP APIs** are the simpler, lower-priced choice, designed with minimal features for proxying to Lambda functions and HTTP back ends. **REST APIs** carry more features: API keys, per-client throttling, request validation, caching, resource policies, AWS WAF integration, private endpoints and a developer portal feature. HTTP APIs have none of these. AWS's guidance is to choose REST APIs if you need those features and HTTP APIs if you do not. **WebSocket APIs** keep a two-way connection open for chat and live-update applications. The split between HTTP and REST features has changed over the years, so check AWS's current comparison page before deciding.

### Stages and the serverless model

An API Gateway API is deployed to a **stage**, a named version such as `dev` or `prod`, and each stage has its own address, settings and throttling. There is no instance to size or patch: it is serverless, and you pay per request. Stages are also how you separate environments: the same API definition can be deployed to `dev` for testing and to `prod` for customers, each with its own throttling limits and settings. Because the service scales on its own, a sudden burst of traffic is handled without any action from you, but your Lambda functions and databases behind it still have to cope, which is another reason to set throttling limits. That is a real difference from APIM's classic tiers, which are provisioned units billed by the hour, although APIM's Consumption tier is the pay-per-call comparison.

### Security: from validate-jwt to authorizers

Where APIM uses the `validate-jwt` policy, API Gateway uses **authorizers**. The options include IAM permissions, where callers sign requests with AWS credentials, **Amazon Cognito** user pools, JWT authorizers for tokens from an identity provider, and **Lambda authorizers**, which run your own function to decide whether a call is allowed. A Lambda authorizer is the flexible escape hatch: any logic you can write can be used to decide, for example looking up a customer in a database or checking a custom header. The price is that you now maintain a function on the critical path of every request, and its speed and failures become the API's speed and failures. Whichever you use, the back end should still validate input and check that the caller is allowed, because neither product replaces good back-end design.

### Limits and transformation

Throttling is set per stage and per method. **Usage plans** with **API keys** apply per-customer limits and quotas, and they are features of REST APIs. In APIM the same jobs are done by `rate-limit`, `quota` and subscription keys. As in Azure, an API key identifies a customer for limits and billing and is not authentication. For changing requests and responses, REST APIs use mapping templates and parameter mappings. APIM's XML policies and Liquid templates are the more flexible tool for complex cases, and API Gateway's approach is simpler for basic ones.

### Private APIs, portals and monitoring

A **private API** (a REST API feature, not available on HTTP APIs) is reachable only through an **interface VPC endpoint** in your VPC, and a resource policy controls who may call it. It plays the same role as an APIM internal-mode gateway or private endpoint from lesson 3. AWS lists a developer portal as a REST API feature and not an HTTP API one, whereas APIM includes one in every tier except Consumption. Custom domains use certificates from AWS Certificate Manager, logs go to CloudWatch (module 47), and AWS WAF attaches to REST APIs. In Azure the equivalents are Azure Monitor and a web application firewall through Application Gateway or Front Door.

### Choosing

Choose by feature need and volume, not by name. A partner API that needs per-customer quotas, request validation and published documentation points to a REST API on AWS or any APIM tier on Azure. A simple, high-volume proxy to Lambda that needs only a JWT check points to an HTTP API. Compare prices only after comparing request volumes, features and the extra services each design needs. For example, an APIM tier includes a developer portal and policy engine in its price, while an API Gateway design may need Cognito, WAF and a Lambda authorizer billed separately. Write down the monthly request count you expect, list the features the design needs, and price each option for that volume. Present the trade-offs honestly, and mark any claim about current features or prices as something to verify on the provider's pages.

### In practice

Create an HTTP API that proxies to a Lambda function, with the AWS CLI:

```bash
aws apigatewayv2 create-api --name orders-api --protocol-type HTTP \
  --target arn:aws:lambda:eu-west-1:111122223333:function:orders-handler
aws apigatewayv2 get-apis --query "Items[].{Name:Name,Endpoint:ApiEndpoint}" --output table
```

The account ID shown is a placeholder. `--target` makes a quick-create proxy with a default route and stage. The function also needs a resource-based permission that lets API Gateway invoke it, and that step is not shown here. The second command lists your APIs and the endpoint URL of each. Fill in a comparison table for a design review:

```text
Need                     Azure API Management            Amazon API Gateway
Publish and version APIs APIs, products, revisions       APIs, stages
Token validation         validate-jwt policy             Cognito / JWT / Lambda authorizer
Per-customer limits      rate-limit, quota, product      Usage plans and API keys (REST)
Private publishing       Internal mode, private endpoint Private API + interface endpoint
Developer portal         Built in                        Available (check current docs)
Billing                  Tier units, or per call         Per request
```

Choose one for a short scenario, such as a partner API needing per-customer quotas and documentation, and write the reasons and the trade-offs.

### Common mistakes

- Assuming the two products have the same features under different names. The details differ.
- Choosing a REST API when an HTTP API is enough, or the reverse, without reading the feature comparison.
- Leaving the Lambda function open to any caller, or the API open with no authorizer.
- Forgetting that API keys are for tracking and limits, not authentication.
- Comparing prices without comparing request volumes, features and the extra services each design needs.

### Key ideas

- API Gateway has HTTP, REST and WebSocket APIs. REST has more features (keys, per-client limits, validation, WAF, private APIs). HTTP is simpler and cheaper.
- APIs deploy to stages, and the service is serverless and billed per request.
- Authorizers (IAM, Cognito, JWT, Lambda) do the job of APIM's `validate-jwt` and other policies.
- Usage plans and API keys correspond to APIM's limits and subscription keys, and keys are not authentication.
- Private APIs use an interface VPC endpoint, matching APIM's private endpoint or internal mode.

### Key terms

- **Stage**: a named, deployed version of an API, such as `prod`.
- **Usage plan**: per-customer throttling and quota settings, linked to API keys.
- **Lambda authorizer**: your own function that decides whether to allow a call.
- **Interface VPC endpoint**: a private address in a VPC for an AWS service.
- **Private API**: an API reachable only from inside a network, through such an endpoint.

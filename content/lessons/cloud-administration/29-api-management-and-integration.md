# Module 29: API Management and Integration

Most cloud applications are a set of services that talk to each other through APIs, and many of those APIs are used by people outside the team that built them. Putting every service on its own public address with its own login and its own limits does not scale. This module covers the layer that sits in front of APIs: what Azure API Management is and which tier to choose, how policies add security and limits without changing the service, how to publish an API privately, how Logic Apps connects systems with little code, and how Amazon API Gateway compares.

## Lesson 1: API Management tiers and gateways

An API is a contract: a set of addresses, methods and data formats that one system uses to call another. API Management (APIM) is a managed service that publishes your back-end APIs through one front door, so consumers see a consistent, controlled interface and the back ends stay private to the team that owns them.

### Key ideas
- An APIM instance has three parts. The **gateway** receives API calls, applies policies and forwards them to the back end. The **management plane** is where administrators define APIs, products, policies and users (portal, CLI, ARM or Bicep). The **developer portal** is a website where API consumers read documentation, try calls and get keys.
- APIs are grouped into **products**. A product bundles APIs, can require a **subscription key**, and can carry its own limits and terms. Consumers subscribe to a product and send their key in the `Ocp-Apim-Subscription-Key` header.
- A back end can be anything the gateway can reach: an App Service, a function, a container app, a VM or an on-premises service. APIM can import an API from an OpenAPI definition so the operations are created for you.
- The **classic tiers** are Developer, Basic, Standard and Premium, plus the serverless **Consumption** tier. Developer is for evaluation and non-production work and has no SLA. Consumption bills per call and scales to zero. Premium adds multiple regions, availability zones and full virtual network support. The newer **v2 tiers** (Basic v2, Standard v2 and a Premium v2 tier) start faster, scale faster and have different networking options. Tier features change, so check Microsoft's current comparison table before choosing.
- A **self-hosted gateway** is a container you run in your own datacenter or another cloud, managed from the same APIM instance. It keeps API traffic close to back ends that cannot move.
- APIM takes a long time to create on some tiers (minutes to tens of minutes) and changing the tier or network mode can be disruptive, so plan the choice before building on it.
- Do not use APIM when a single internal service with one consumer needs nothing more than its own load balancer. It adds cost and one more hop to troubleshoot.
- On AWS the closest service is Amazon API Gateway (lesson 5). Azure also has Application Gateway, which is a web load balancer (module 34), not an API management product.

### In practice
- Create a Developer-tier instance for a lab. The name must be globally unique, and creation takes a while:

```bash
az group create --name rg-api-lab --location westeurope
az apim create --resource-group rg-api-lab --name apim-contoso-lab \
  --publisher-name "Contoso" --publisher-email api-admin@contoso.example \
  --sku-name Developer
```

- Import an API from an OpenAPI definition and list the APIs:

```bash
az apim api import --resource-group rg-api-lab --service-name apim-contoso-lab \
  --api-id orders --path orders --display-name "Orders API" \
  --specification-format OpenApi --specification-url https://app-orders.example.net/openapi.json
az apim api list --resource-group rg-api-lab --service-name apim-contoso-lab --output table
```

- Call it through the gateway with a subscription key:

```bash
curl -H "Ocp-Apim-Subscription-Key: $APIM_KEY" https://apim-contoso-lab.azure-api.net/orders/12345
```

- Write a short tier recommendation: production or not, regions needed, network isolation needed, expected call volume, and the SLA the business asks for.

### Common mistakes
- Using the Developer tier for production. It has no SLA and one unit.
- Choosing a tier by price alone, then discovering it lacks the network or zone feature required.
- Treating the subscription key as strong security. It identifies a consumer for limits and billing; it is not a replacement for sign-in (lesson 2).
- Leaving the back end publicly reachable, so callers can skip the gateway and its policies.
- Putting the subscription key in a mobile app or in a public repository.

### Key terms
- **Gateway**: the component that receives API calls and applies policies.
- **Product**: a bundle of APIs offered to consumers with shared rules.
- **Subscription key**: a secret that identifies an API consumer to APIM.
- **Developer portal**: the website where consumers read documentation and get keys.
- **Self-hosted gateway**: a gateway you run yourself, managed from APIM.

## Lesson 2: Policies for authentication, rate limits and transformation

The strength of an API gateway is that behaviour can be added in one place, as policies, instead of in every service. A policy is a small piece of configuration that runs on each request or response. This is where you check who is calling, slow down a caller who is too fast, and change what is sent to the back end.

### Key ideas
- Policies are written in XML and run in four sections: **inbound** (before the call goes to the back end), **backend**, **outbound** (before the response goes to the caller) and **on-error**.
- A policy can be set at four scopes: **global** (all APIs), **product**, **API** and **operation**. Each narrower scope inherits the wider one through the `<base />` element. If you leave `<base />` out, you drop the policies above it, which may remove a security check without any error.
- **Authentication**: `validate-jwt` checks a token from Microsoft Entra ID (or another identity provider): the signature, the issuer, the audience, and required claims such as a role or scope. A request without a valid token is rejected with a 401 before it reaches the back end. Authentication to the back end is a separate step: `authentication-managed-identity` gets a token for the APIM instance's managed identity (module 14), so no secret is stored.
- **Limits**: `rate-limit` caps calls per period for each subscription, and `rate-limit-by-key` does the same for a key you choose, such as the caller's IP address or a claim. `quota` sets a longer total, such as calls per month. Exceeding a limit returns 429 Too Many Requests.
- **Transformation**: `set-header` adds or removes headers, `rewrite-uri` changes the path the back end sees, `set-body` and Liquid templates change content, and `cors` allows browser apps from named origins. Use these to hide back-end details such as internal paths and a `Server` header.
- **Protection**: `ip-filter` allows or blocks address ranges, and `validate-content` can check that a request body matches the API's schema. Together with a web application firewall in front (module 34), they limit bad requests early.
- Policy expressions let you use values in the request, with C# expressions in `@(...)`. Keep them short and test them, because a policy error returns a 500 to the caller.
- **Named values** hold constants and secrets, and can reference Key Vault, so values are not pasted into policy XML.
- Return clear, generic error messages. Do not return stack traces or internal host names to callers.

### In practice
- An API-scope policy that validates an Entra token, applies a limit and passes an identity header to the back end:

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

- Test each rule on purpose: no token (401), a token with the wrong audience (401), a valid token above the rate limit (429), and a valid token inside the limit (200). Record the status codes in the change ticket.
- Use the trace feature in the portal's test console to see which policies ran and in what order.

### Common mistakes
- Deleting `<base />`, which silently removes inherited policies.
- Checking only that a token exists, not its issuer, audience and claims.
- Setting a rate limit per subscription and then sharing one subscription among many users.
- Forgetting that policies do not protect a back end that is directly reachable from the internet.
- Copying a tenant ID, secret or key into the XML instead of using a named value.

### Key terms
- **Policy**: a configuration step that runs on an API request or response.
- **Scope**: where a policy applies: global, product, API or operation.
- **validate-jwt**: the policy that checks a signed token and its claims.
- **Rate limit / quota**: a cap on calls per short period, and a cap over a longer period.
- **Named value**: a stored constant or secret that policies can reference.

## Lesson 3: Exposing internal APIs privately

Not every API belongs on the internet. Many are used only by other systems in the company, by apps in the same network, or by partners over private links. Exposing them privately shrinks what an attacker can see and reach. In APIM this is a question of two directions: how callers reach the gateway, and how the gateway reaches the back ends.

### Key ideas
- **Inbound** is the path from callers to the gateway. **Outbound** is the path from the gateway to the back ends. Each can be public or private, and each needs its own design.
- **Virtual network injection** puts the gateway inside your virtual network (module 30). In **internal** mode the gateway has only a private IP address and is reachable from the virtual network, peered networks and VPN or ExpressRoute connections (modules 32 and 36). In **external** mode the gateway is still public but can reach private back ends. Injection needs a dedicated subnet and network security group rules, and which tiers support it depends on the classic or v2 tier; check the current documentation.
- A **private endpoint** (module 37) gives the gateway a private address for inbound traffic without injecting it. This is usually simpler, and can be combined with turning off public network access. Check which tiers support it.
- Internal mode requires DNS: callers must resolve the gateway's name to its private IP. Create a private DNS zone (module 33) with records for the gateway host name, or use the DNS service you already use.
- To serve a private API to the internet in a controlled way, put an **Application Gateway with a web application firewall** in front of an internal APIM, and publish only the paths you choose (module 34). The firewall adds inspection and a single public address.
- For outbound, the back end can be reached over the virtual network, peering or private endpoints. Turn off public access on the back end, or restrict it to the gateway's address, so callers cannot go around APIM.
- Authentication still matters. Private network access reduces exposure, but it does not replace token validation. Treat the internal network as untrusted by default.
- Use an NSG on the APIM subnet. APIM needs specific inbound and outbound rules to its management endpoint and dependencies, and a blocked required rule can stop the service from working. Follow Microsoft's current list.
- On AWS the same goal is a **private API** reachable only through an interface VPC endpoint (lesson 5).

### In practice
- Show the network mode of an instance and its private IPs:

```bash
az apim show --resource-group rg-api-lab --name apim-contoso-lab \
  --query "{mode:virtualNetworkType, privateIp:privateIpAddresses, publicIp:publicIpAddresses}"
```

- Create a private DNS zone and an A record for an internal gateway (the private IP comes from the command above; it is an example here):

```bash
az network private-dns zone create --resource-group rg-api-lab --name azure-api.net
az network private-dns link vnet create --resource-group rg-api-lab \
  --zone-name azure-api.net --name link-hub --virtual-network vnet-hub --registration-enabled false
az network private-dns record-set a add-record --resource-group rg-api-lab \
  --zone-name azure-api.net --record-set-name apim-contoso-lab --ipv4-address 10.10.5.4
```

- Check from a VM in the virtual network, and from a laptop outside it:

```bash
nslookup apim-contoso-lab.azure-api.net
curl -i https://apim-contoso-lab.azure-api.net/orders/12345
```

From inside, the name should resolve to a 10.x address and the call should reach the gateway. From outside it should fail to resolve or connect.

- Write a short design note: who calls the API, from where, which path they take, how the back end is locked to the gateway, and what DNS must contain.

### Common mistakes
- Making the gateway private and leaving the back end public.
- Forgetting DNS, so callers get a public address or no answer.
- Blocking APIM's required traffic in the subnet's NSG.
- Using the public name in a test from the internet and concluding the private design works.
- Assuming private access means no authentication is needed.

### Key terms
- **Inbound / outbound**: the path to the gateway, and the path from the gateway to the back end.
- **Virtual network injection**: placing the gateway in your own subnet.
- **Internal mode**: a gateway that has only a private IP address.
- **Private endpoint**: a private IP address in your network for a service.
- **Private DNS zone**: DNS records that resolve only inside linked networks.

## Lesson 4: Integrating systems with Logic Apps

Some integration work is not an API at all: when an order is placed, copy it to the finance system, send a message to a chat channel and wait for an approval. Writing code for each such flow is slow. Azure Logic Apps lets you build these workflows from ready-made steps, and run them without managing servers.

### Key ideas
- A **workflow** starts with one **trigger** (an event such as a new message, a file in storage, an HTTP request or a timer) and then runs **actions** in order, with conditions, loops and parallel branches. Each run is recorded with the inputs and outputs of every step, which makes troubleshooting straightforward.
- **Connectors** are prebuilt integrations for hundreds of services: Azure services, Microsoft 365, Salesforce, SAP, SQL Server, file transfer and many more. **Built-in** connectors run inside the Logic Apps service. **Managed** connectors run as separate shared services and may be billed differently.
- There are two main hosting models. **Consumption** logic apps are multitenant and billed per execution, and suit light, unpredictable work. **Standard** logic apps run on a plan you size (they can be placed in your virtual network, host several workflows and be developed locally), and suit steady or network-isolated work. Check the current feature and price differences before choosing.
- Workflows can call the APIs you manage in APIM, and APIM can expose a logic app's HTTP trigger as an API with policies in front.
- **Connections** authenticate to other services. Prefer a **managed identity** wherever a connector supports it, so there is no password to store or rotate (module 14). Where a connector needs a user sign-in, use a service account with the least access and record who owns it.
- Make workflows **reliable**: set retry policies on actions, handle failures with a "run after" branch (for example, send an alert when an action fails), and design for the same message arriving twice, so a retry does not create two invoices.
- Use Logic Apps for orchestration and integration, not heavy computation. For custom code and high volume, use Functions (module 27), Service Bus (module 28) or a container.
- Related tools: **Power Automate** is aimed at business users on Microsoft 365 data, and **Azure Data Factory** moves and transforms data at scale. On AWS, **Step Functions** orchestrates workflows and **EventBridge** routes events.
- Treat workflow definitions as code. Store them in Git and deploy them with Bicep or ARM templates (module 51), not by editing production in the portal.

### In practice
- Create a Consumption logic app from a definition file and list its run history:

```bash
az extension add --name logic
az logic workflow create --resource-group rg-api-lab --name logic-order-notify \
  --location westeurope --definition @workflow-definition.json
az logic workflow show --resource-group rg-api-lab --name logic-order-notify --query state
```

- A workflow in outline, as the portal designer would show it:

```text
Trigger:  When a message arrives in the Service Bus queue "orders"
Action 1: Parse JSON (order)
Action 2: HTTP call to the ERP API through APIM (managed identity)
Condition: status code is 200
  Yes: Post a message in the "Orders" chat channel
  No:  Send an email to the integration team and keep the message for review
```

- Open a failed run in the portal, find the step that failed, read its input and output, and write what you found in the ticket.
- Test the duplicate case by sending the same test message twice, and check the second run does not create a second record.

### Common mistakes
- Putting passwords in workflow steps instead of using a managed identity or Key Vault.
- No failure handling, so a failed step stops the workflow and nobody knows.
- Not designing for duplicates, so a retry creates duplicate orders.
- Letting a trigger poll every few seconds, which adds cost for little gain.
- Building a large workflow in production by hand, with no copy in Git.

### Key terms
- **Workflow**: the sequence of a trigger and actions that makes up an integration.
- **Trigger**: the event that starts a workflow run.
- **Connector**: a prebuilt integration with another service.
- **Consumption / Standard**: the pay-per-run multitenant model and the plan-based model.
- **Run history**: the recorded inputs and outputs of each run's steps.

## Lesson 5: AWS API Gateway compared

Most large organisations use more than one cloud, and you will be asked to compare the equivalent services. Amazon API Gateway does the same job as APIM, publishing and protecting APIs, but it is built differently and bills differently.

### Key ideas
- Amazon API Gateway has three API types. **HTTP APIs** are the lower-cost, simpler choice for proxying to Lambda functions and HTTP back ends. **REST APIs** have more features, such as usage plans with API keys, request validation, caching and private endpoints. **WebSocket APIs** keep a two-way connection open. The feature split between HTTP and REST APIs changes over time, so check the current comparison.
- An API is deployed to a **stage** (such as `dev` and `prod`), and each stage has its own address, settings and throttling.
- It is serverless: there is no instance to size, and you pay per request. APIM's classic tiers are provisioned units you pay for by the hour, with Consumption as the pay-per-call option.
- **Authorisation** options include IAM permissions (callers sign requests with AWS credentials), **Amazon Cognito** user pools, **Lambda authorizers** that run your own logic, and JWT authorizers on HTTP APIs. In APIM, the same job is done by `validate-jwt` and other policies.
- **Throttling** is set per stage and method, and **usage plans** with API keys apply per-customer limits and quotas on REST APIs. In APIM these are `rate-limit`, `quota` and subscription keys.
- **Transformation** uses mapping templates and parameter mappings in API Gateway. APIM uses XML policies and Liquid templates. APIM is more flexible here, and API Gateway is simpler for basic cases.
- **Private APIs** (REST APIs) are reachable only through an **interface VPC endpoint** in your VPC, controlled by a resource policy. This matches APIM internal mode or a private endpoint (lesson 3).
- API Gateway has no built-in developer portal comparable to APIM's. Teams publish documentation themselves or use a separate portal solution, which is a real difference to weigh.
- **Custom domains** use certificates from AWS Certificate Manager. Logs go to CloudWatch (module 47), and AWS WAF can be attached to REST APIs. In Azure, the logs go to Azure Monitor and WAF is added through Application Gateway or Front Door.
- Neither product replaces good back-end design: the back end should validate input and authorise the caller too.

### In practice
- Create an HTTP API that proxies to a Lambda function, with the AWS CLI:

```bash
aws apigatewayv2 create-api --name orders-api --protocol-type HTTP \
  --target arn:aws:lambda:eu-west-1:111122223333:function:orders-handler
aws apigatewayv2 get-apis --query "Items[].{Name:Name,Endpoint:ApiEndpoint}" --output table
```

The account ID shown is a placeholder. The function also needs a resource-based permission that lets API Gateway invoke it, and that step is not shown here.

- Fill in a comparison table for a design review:

```text
Need                     Azure API Management            Amazon API Gateway
Publish and version APIs APIs, products, revisions       APIs, stages
Token validation         validate-jwt policy             Cognito / JWT / Lambda authorizer
Per-customer limits      rate-limit, quota, product      Usage plans and API keys (REST)
Private publishing       Internal mode, private endpoint Private API + interface endpoint
Developer portal         Built in                        Not built in
Billing                  Tier units, or per call         Per request
```

- Choose one for a short scenario, such as a partner API needing per-customer quotas and documentation, and write the reasons and the trade-offs.

### Common mistakes
- Assuming the two products have the same features under different names. The details differ.
- Choosing a REST API when an HTTP API is enough, or the reverse, without reading the feature comparison.
- Leaving the Lambda function open to any caller, or the API open with no authoriser.
- Forgetting that API keys are for tracking and limits, not authentication.
- Comparing prices without comparing request volumes, features and the extra services each design needs.

### Key terms
- **Stage**: a named, deployed version of an API, such as `prod`.
- **Usage plan**: per-customer throttling and quota settings, linked to API keys.
- **Lambda authorizer**: your own function that decides whether to allow a call.
- **Interface VPC endpoint**: a private address in a VPC for an AWS service.
- **Private API**: an API reachable only from inside a network, through such an endpoint.

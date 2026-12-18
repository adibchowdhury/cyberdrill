# Module 64: Governing AI Workloads in the Cloud

Teams now ask cloud administrators for AI model endpoints the same way they once asked for databases. The administrator's job is not to build the model. It is to make sure the endpoint is private, authenticated without shared secrets, limited in how much it can consume, charged to the right team and filtered for harmful content. This module uses Azure OpenAI (part of Azure AI Foundry) as the main example and compares Amazon Bedrock at the end. Services, model names and limits change often, so always confirm current values in the provider's documentation before you write them into a design.

## Lesson 1: Hosting models for AI services

An **AI endpoint** is a web API that accepts a prompt and returns a model's answer. Before you secure one, you need to know where the model runs and how it is billed.

### Key ideas
- A hosted model is a **managed service**. The provider runs the model and the hardware. You create a resource, **deploy** a model into it under a deployment name, and call the deployment's endpoint. You do not patch or scale servers.
- In Azure, an Azure OpenAI resource is a Cognitive Services-type resource. A single resource can hold several **deployments**, each pointing at one model version.
- A deployment has a **deployment type** that sets where processing happens and how you pay. Names and options change over time, but the pattern is stable: a **global** type may process in any region for the best availability, a **regional** (or data zone) type keeps processing inside a chosen geography, and a **provisioned** type reserves fixed capacity for predictable speed.
- **Pay-as-you-go** (standard) deployments bill per token and can be throttled when demand is high. **Provisioned throughput** deployments bill for reserved capacity by the hour whether or not you use it, and suit steady, latency-sensitive workloads.
- Where data is processed matters for compliance. If a policy says data must stay in a region or a geography, choose the deployment type and region to match, and check where the service documents it processes and stores data.
- Governance starts before deployment. Decide who may create AI resources, in which regions, and which models are approved. Azure Policy (module 57) can restrict locations and require settings such as disabled public access.

### In practice
- Create the resource, then a deployment, with the Azure CLI:

```bash
az cognitiveservices account create \
  --name aoai-contoso-prod --resource-group rg-ai \
  --kind OpenAI --sku S0 --location uksouth

az cognitiveservices account deployment create \
  --name aoai-contoso-prod --resource-group rg-ai \
  --deployment-name chat-prod \
  --model-name gpt-4o --model-version "2024-08-06" \
  --model-format OpenAI \
  --sku-name GlobalStandard --sku-capacity 50
```

- The model name, version and available SKUs depend on region and change. List what your region offers instead of copying a version from an old tutorial.
- Record in the ticket which deployment type was chosen and why: cost, data location and expected load.

### Common mistakes
- Treating an AI endpoint as "just an app" and skipping the review a database would get.
- Choosing a global deployment without checking whether policy requires data to stay in one geography.
- Paying for provisioned capacity for an experiment that could run on pay-as-you-go.
- Copying a model version from a blog post without checking it is still available.

### Key terms
- **Deployment**: a named instance of a model inside an AI resource.
- **Deployment type**: the setting that decides processing location and billing model.
- **Provisioned throughput**: reserved model capacity billed whether or not it is used.
- **Managed service**: a service where the provider runs the underlying infrastructure.

## Lesson 2: Private networking and keys for AI endpoints

A new AI resource is reachable from the internet and protected by API keys. Anyone who holds a key can call it from anywhere and run up the bill. Governing it means closing the network path and removing shared keys.

### Key ideas
- Turn **public network access** off and add a **private endpoint** (module 37) so the service gets a private IP address inside your virtual network. Callers reach it only from that network or a connected one.
- A private endpoint needs matching DNS. For Azure OpenAI the private DNS zone is `privatelink.openai.azure.com`, linked to the virtual network. Without it, the name still resolves to a public address and the call fails once public access is off. The Cognitive Services zone `privatelink.cognitiveservices.azure.com` is also used for some endpoints, so check the service's documentation for the zones your resource type needs.
- **API keys** are shared secrets. They cannot say who made a call, they are easy to leak into code and chat, and rotating them means updating every app.
- **Microsoft Entra authentication** replaces keys. The calling app uses a **managed identity** (module 14) and is granted a role such as Cognitive Services OpenAI User at the resource scope (module 11). Calls are then tied to an identity and appear in logs.
- Once every caller uses identities, set **local authentication to disabled** so keys stop working entirely.
- Keep the people who manage the resource separate from the identities that call it. Management roles (such as Contributor) do not need to be able to run prompts, and callers do not need to manage the resource.

### In practice
- Disable public access and key authentication:

```bash
az cognitiveservices account update \
  --name aoai-contoso-prod --resource-group rg-ai \
  --public-network-access Disabled

az resource update \
  --ids $(az cognitiveservices account show -n aoai-contoso-prod -g rg-ai --query id -o tsv) \
  --set properties.disableLocalAuth=true
```

- Grant an app's managed identity permission to call the models:

```bash
az role assignment create \
  --assignee <managed-identity-principal-id> \
  --role "Cognitive Services OpenAI User" \
  --scope <resource-id>
```

- Test from a VM inside the virtual network: `nslookup aoai-contoso-prod.openai.azure.com` should return a `10.x` address. A public address means the DNS link is missing.
- Switch applications to identities first and disable keys last, or you will cause an outage.

### Common mistakes
- Disabling public access without creating the private DNS zone and link.
- Leaving keys enabled "just in case", which keeps the leak risk alive.
- Disabling local authentication before every app has moved to an identity.
- Granting the powerful Contributor role to an application that only needs to call the models.

### Key terms
- **Private endpoint**: a private IP address in your network that maps to a service.
- **Local authentication**: authentication with shared keys instead of an identity.
- **Managed identity**: an identity Azure manages for a resource, with no secret to store.
- **Public network access**: the setting that allows or blocks internet callers.

## Lesson 3: Quotas, throttling and cost per token

AI models are billed by usage and limited by quotas. One busy application can use up the capacity the whole subscription shares, or spend a month's budget in a weekend.

### Key ideas
- A **token** is a small piece of text, often part of a word. Models read and write tokens, and bills are based on them. Providers usually price **input tokens** (the prompt) and **output tokens** (the answer) separately, and output tokens usually cost more. Prices are commonly quoted per million tokens. Always read the current price list.
- A longer prompt, a long conversation history or a large attached document all raise input tokens on every call. A request that allows long answers can raise output tokens.
- Capacity is limited by **quota**, measured in **tokens per minute** (TPM) and requests per minute. In Azure OpenAI, quota is granted per subscription, per region and per model and deployment type, and you divide it between deployments. Unused quota on one deployment is not available to another until you reassign it.
- When a caller exceeds its limit, the service returns **HTTP 429** (too many requests). Well-written clients **retry with exponential backoff** and respect the `Retry-After` header. Retrying instantly in a loop makes the problem worse.
- To **charge back** cost, give each team its own deployment or resource, tag it (module 7), and use cost analysis (module 65) to group by tag. When many teams share one endpoint, place an API gateway in front (module 29) that identifies callers, limits each one's tokens and records usage per caller.
- Add a **budget and an alert** (module 65) on the AI resource group. Token spend can change faster than most other services.

### In practice
- Check a deployment's capacity and quota usage, then lower a runaway deployment's capacity:

```bash
az cognitiveservices usage list --location uksouth -o table

az cognitiveservices account deployment create \
  --name aoai-contoso-prod --resource-group rg-ai \
  --deployment-name chat-prod \
  --model-name gpt-4o --model-version "2024-08-06" \
  --model-format OpenAI \
  --sku-name GlobalStandard --sku-capacity 20
```

- Rough cost estimate: monthly input tokens divided by one million, times the input price, plus monthly output tokens divided by one million, times the output price. Show the working in the proposal.
- Tag the resource so the bill reaches the right team:

```bash
az tag update --resource-id <resource-id> --operation merge --tags owner=support-team costcenter=cc-4410
```

### Common mistakes
- Sharing one deployment between many teams with no per-caller limit, so one team exhausts it.
- Estimating cost from the number of requests instead of the number of tokens.
- Letting clients retry immediately after a 429.
- Assuming a quota increase is automatic. It may need a request and approval.
- Forgetting that conversation history is sent again on every turn.

### Key terms
- **Token**: a unit of text that models process and bills count.
- **Quota**: the maximum capacity a subscription may allocate to a model.
- **Throttling**: the service refusing calls because a limit was reached, usually with HTTP 429.
- **Chargeback**: billing a team for the cost it caused.

## Lesson 4: Content filtering and data handling

Models can be asked for, or can produce, harmful content, and prompts often contain business or personal data. Governance covers both what the model says and where the data goes.

### Key ideas
- Azure OpenAI includes **content filtering** powered by Azure AI Content Safety. It checks prompts and answers against categories such as hate, sexual content, violence and self-harm, each at severity levels. A default filter configuration is applied to every deployment.
- Administrators can create **custom content filter configurations** and attach them to a deployment. Making a filter looser than the default can require approval from the provider, and should need a documented business reason.
- Other protections include detecting **prompt injection** attempts (text that tries to override the model's instructions) and checking answers for protected material. Features and names change, so check the current list.
- Filtering is a safety net, not a guarantee. Applications should still validate inputs, limit what tools and data a model can reach, and review answers where mistakes are costly.
- **Data handling** questions to answer before launch: does the provider use your prompts and answers to train its models, how long are they kept for abuse monitoring, which region are they processed in, and who inside your company can read the logs?
- For Azure OpenAI, Microsoft states that prompts and completions are not used to train the underlying models without your permission. Some data can be retained for a short period for abuse monitoring unless an exemption is approved. Confirm the current terms in the product's data privacy documentation.
- Logging prompts is a trade-off. Logs help investigations but may store personal data. Decide what is recorded, who can read it, how long it is kept, and apply classification rules (module 63).

### In practice
- Review filter settings with a checklist: which categories and severity thresholds apply, whether prompt-attack detection is on, and which deployments use a custom filter.
- Send diagnostic logs of the AI resource to a Log Analytics workspace (module 49) so you can see who called what and when, and restrict access to that workspace.
- Write the data decisions into the design in plain language, for example "Prompts may contain customer names. Processing stays in the UK. Logs are kept for 30 days."

### Common mistakes
- Relying on the default filter as the only control.
- Pasting customer data into an unapproved public AI service because the approved one is slow to request.
- Logging full prompts with personal data into a workspace the whole team can read.
- Assuming every provider handles data the same way.

### Key terms
- **Content filter**: a check on prompts and answers for harmful content.
- **Prompt injection**: input crafted to override a model's instructions.
- **Abuse monitoring**: provider checks to detect misuse of the service.
- **Data retention**: how long prompts and logs are stored.

## Lesson 5: Amazon Bedrock compared

**Amazon Bedrock** is AWS's managed service for foundation models. The governance questions are the same as in Azure, but the controls have different names.

### Key ideas
- Bedrock gives one API to models from several providers, plus AWS's own. You call the runtime API (`InvokeModel` or the `Converse` API) with the model's ID.
- **Access** is controlled with IAM (module 12). A policy allows `bedrock:InvokeModel` on specific model ARNs, so you can approve some models and deny the rest. Depending on the model and provider, access may need to be enabled or terms accepted first.
- **Private networking** uses an interface VPC endpoint for the Bedrock runtime, so traffic stays on the AWS network. Policies can require calls to come through the endpoint.
- **Quotas** are in tokens per minute and requests per minute per model and region. Over the limit, calls fail with a `ThrottlingException`, handled with retries and backoff. Pricing is on-demand per token, or **Provisioned Throughput** for reserved capacity.
- **Guardrails for Amazon Bedrock** is the content filtering feature: configurable filters, denied topics and sensitive information detection that you attach to calls.
- **Invocation logging** is off until you enable it. It can send prompts and answers to CloudWatch Logs or S3. Calls to the API are also recorded in CloudTrail (module 63).
- Cost allocation uses tags and, where supported, application inference profiles, so each team's usage can be separated.

### In practice
- Allow one approved model only:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
    "Resource": "arn:aws:bedrock:eu-west-2::foundation-model/<approved-model-id>"
  }]
}
```

- Create an interface endpoint for `com.amazonaws.<region>.bedrock-runtime`, then test from inside the VPC.
- Compare in a table for the team: Azure OpenAI private endpoint and Entra roles, Bedrock VPC endpoint and IAM policies; Content Safety filters and Guardrails; Azure quota and Bedrock quotas.

### Common mistakes
- Allowing `bedrock:*` on all resources.
- Assuming invocation logging is on by default.
- Forgetting that a model must be available in the region you use.
- Designing for one provider's feature names instead of the underlying control.

### Key terms
- **Foundation model**: a large general-purpose model offered as a service.
- **Guardrails**: Bedrock's configurable content and data filters.
- **Interface VPC endpoint**: a private network interface for an AWS service.
- **Invocation logging**: recording of prompts and answers for model calls.

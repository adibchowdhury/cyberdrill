# Module 74: Platform Engineering and Self-Service

By this point in the path you can build, secure and operate cloud resources. In a growing company that knowledge does not scale if every developer has to open a ticket and wait for you. Platform engineering is the answer many organizations have adopted: a small team builds a safe, easy way for other teams to get what they need, and treats that as a product. This module covers what a platform team does, golden paths and templates, self-service environments, internal developer portals with Backstage, and how to tell whether the platform is working.

## Lesson 1: What a platform team does

Imagine you have just joined a company as a developer and your first task is a small web service. Before you can write a line of the feature, you need a cloud environment. You open a ticket with the cloud team and wait four days. Then you learn that your service must sit in a private network, use a managed identity, send logs to the right workspace, carry six tags and deploy through an approved pipeline, and nobody has written all of that down in one place. Multiply this by fifty developers and a small cloud team, and the cloud team becomes the slowest part of the company. A **platform team** is the usual answer: a team that builds and runs the shared tools, templates and services that other engineering teams use to ship software. Those other teams are its customers. By the end of this lesson you should be able to explain why such a team exists, what it offers, how it differs from DevOps and from a ticket queue, and how to start without building something nobody wants.

### The problem: cognitive load

**Cognitive load** is the mental effort a person needs to do their work. A developer who must learn networking, identity, policy, pipelines, monitoring and cost tagging before shipping a feature spends most of the week on things that are not the feature. Each of those topics took you a whole module of this path. Expecting every developer to master all of them is not realistic, and getting any one of them slightly wrong (a public storage account, a missing tag) creates risk or cost. A platform team absorbs that complexity once, on behalf of everyone, so the developers can concentrate on the product.

### The platform is a product, not a project

This is the most important idea in platform engineering and the one most often missed. A project has an end date. A **product** has users, a roadmap, documentation, support and feedback, and it is judged by whether people choose to use it. A platform that nobody adopts has failed, however clever it is. So the platform team treats developers as **internal customers**: it interviews them, tracks what slows them down, and improves the platform in response. If the team behaves like a project team it builds what it finds interesting, hands it over and moves on, and the result is shelfware.

### Platform engineering and DevOps

The two ideas are related but not identical. DevOps is a culture: development and operations share responsibility for running software, instead of throwing it over a wall. Platform engineering is one way to put that culture into practice at scale. Instead of every team separately working out how to build a pipeline or a private network, the platform team builds those capabilities once, reusably, and the teams use them while still owning their own services. The platform does not take over responsibility for the applications. It takes over the repeated plumbing.

### What a platform typically offers

Common capabilities are a way to create a new project or environment, standard build and release pipelines, standard networking and identity, shared monitoring and logging, secrets handling, cost visibility, and guardrails from policy (module 57). The goal is **enablement with guardrails**: teams move quickly inside boundaries that keep them secure, compliant and affordable. A **guardrail** is a built-in limit that keeps work safe without blocking it, such as a policy that only allows approved regions. Because the boundaries are part of the platform, they are not argued about ticket by ticket.

### Start thin

A frequent failure is a large platform designed in advance. A better rule is the **thinnest viable platform**: find the one or two things that slow developers most, build those well, and grow from evidence. If most waiting is for new environments, build self-service environments first and leave the portal and the dashboards for later. Write down the measure you expect to move, such as days waiting for an environment, so that in three months you can show whether the first piece paid off. A platform that begins as a handful of well-made templates and one pipeline can earn trust, and trust is what lets you ask developers to adopt the next piece.

### Where a cloud administrator fits

You already have most of the foundation. Landing zones (module 58), infrastructure as code (modules 51 to 53), policy and identity are exactly what a platform is made of. Many platform teams are staffed by people from infrastructure and cloud administration together with developers who write the automation and portals. The change is in how you work: instead of doing a request, you turn the request into something no one has to ask for. The change is in how you work. Before, a developer sent you a request and you did it by hand in the portal. Now you notice that the same request arrives every week, write it once as a template with checks, and publish it so nobody has to ask again. Your knowledge of why each setting matters is what makes the template safe.

### In practice
- Find the pain first. Interview a few development teams and collect numbers: how long it takes to get a new environment, how many tickets the cloud team gets per week, the most repeated requests.
- Write a one-page platform charter: who the customers are, what the platform offers, what it does not do, how to get help, and how to ask for changes.
- Publish a simple "service catalogue" list the teams can read:

```text
Capability              How to get it            Time to get it
New service skeleton    Template in the portal   10 minutes
Dev environment         Self-service workflow    15 minutes
Production deployment   Standard pipeline        Automatic on merge
Secrets                 Key Vault via template   Automatic
```

- Review the ticket queue for the cloud team. Requests that are repeated and predictable are the first candidates to turn into self-service.

### Common mistakes
- Building a platform nobody asked for, based on what the team finds interesting.
- Forcing teams onto the platform with no regard for their needs, so they work around it.
- Treating the platform as a project that ends, with no owner afterwards.
- Becoming a gatekeeper team that approves everything by hand.
- Measuring only what the platform team ships, not whether developers are faster.

### Key ideas

- A platform team builds and runs shared tools, templates and services for the engineering teams that are its customers.
- It exists to reduce cognitive load, so developers do not need to master every cloud topic to ship a feature.
- The platform is a product with users, a roadmap, documentation and support, judged by adoption.
- Platform engineering applies DevOps culture at scale by building reusable capabilities, not by taking over responsibility for applications.
- The aim is enablement with guardrails, and the best start is the thinnest viable platform built on evidence.

### Key terms
- **Platform team**: a team that builds shared tooling for other engineering teams.
- **Cognitive load**: the mental effort a person needs to do their work.
- **Guardrail**: a built-in limit that keeps work safe without blocking it.
- **Internal customer**: a team inside the company that uses the platform.

## Lesson 2: Golden paths and templates

Suppose the platform team in the last lesson learns that the most common request is "a new web API with a database". Today each team builds it differently, and about half forget the diagnostic settings. A **golden path** (also called a paved road) is the answer: the supported, easiest way to do a common job, with the good practices already built in. It is attractive, not compulsory. Teams follow it because it is faster than starting from nothing. This lesson explains what a golden path is made of, how to build it from the infrastructure as code you already know, how to version it, and how to keep it useful. By the end you should be able to design a template that a developer can use with three inputs and that deploys something safe.

### What a golden path is made of

A golden path is built from **templates** plus automation and documentation. An example is "a new web API on Azure App Service with a database, monitoring, a pipeline and the right tags". Another is "a new storage account that is private, encrypted and logged". The template encodes the standards from earlier modules, so developers get them without having to know them: private networking (module 37), managed identities (module 14), diagnostic settings (module 49), tags (module 7), policy compliance (module 57) and a pipeline with checks (module 56). This is the practical meaning of "guardrails built into the platform".

### The building blocks you already have

You do not need a new technology. Templates are the infrastructure as code from modules 51 to 53, packaged so others can reuse them. On Azure, a **Bicep module** is a reusable unit of Bicep code with parameters. A **template spec** is an Azure resource that stores a versioned template in Azure, so people can deploy it by name and you control who can use it with Azure RBAC. They can deploy it without having write access to the template itself. **Azure Verified Modules** is a library of Microsoft-maintained Bicep and Terraform modules you can build on instead of writing everything yourself. With Terraform, the equivalent is a shared **module** published in a registry. On AWS, you have CloudFormation modules and **AWS Service Catalog**, which lets an administrator publish approved products that other users can launch.

### Few inputs, sensible defaults

The test of a golden path is how much the developer must decide. A template with sixty parameters is as hard as building from scratch. Ask for a name, a size and an owner, and let the platform fill the rest. For size, offer words such as small, medium and large, and map them to real SKUs inside the template, so the platform team can change the SKU behind "small" later without every team editing anything. The tags `owner` and `service` go onto every resource automatically, which makes cost and ownership questions answerable.

### Version everything

If a template changes in place, every environment built from it, and every team about to build from it, is affected at once and unexpectedly. Give templates **versions**, for example 1.2.0, publish a changelog, and describe how to upgrade. Teams then choose when to move. A template spec supports this directly: each version is stored separately, and deployments name the version they use. Follow the semantic versioning habit: a patch number (1.2.1) for a fix that changes nothing visible, a minor number (1.3.0) for a backwards-compatible addition, and a major number (2.0.0) for a change that may break existing users. When a security fix must reach everyone, announce it, give a deadline and help teams upgrade rather than quietly changing what they run.

### Opinionated but escapable

A golden path makes decisions for the user, which is what makes it simple, so it is **opinionated**. It must also be possible to leave it. Some teams have a real need the template cannot meet, such as a specialised database. Provide a documented way to step off the path, with the extra responsibility and review that comes with it. Policy still applies off the path, so the organisation's rules do not depend on everyone using the template. If the only road has no exits, teams build in secret, which is called shadow IT, and you lose both visibility and goodwill. Measure how often teams leave the path and why. If many leave for the same reason, the path is missing something, and that is a roadmap item, not a discipline problem.

### Test the templates like software

A template is code and fails like code. Lint it, deploy it into a test subscription from a pipeline, run checks on what came out (for example that the storage account is private), and only then publish a new version. A template that has never been deployed by a pipeline will fail on a developer's first attempt, and that is the moment they stop trusting the platform. A good pipeline for a template has three stages: static checks such as `az bicep build` or a linter to catch syntax and style problems, a test deployment into a throwaway resource group that is deleted afterwards, and checks on the result, for example confirming that public network access is disabled and the required tags exist. Only a version that passes all three is published.

### In practice
- A Bicep module with few parameters and safe defaults. The developer supplies a service name, a size word and an owner. The `skuMap` variable turns the size into a real SKU, and the tags are applied automatically:

```bicep
@description('Short service name, for example orders')
param serviceName string
@allowed(['small', 'medium', 'large'])
param size string = 'small'
param owner string

var skuMap = {
  small: 'B1'
  medium: 'P1v3'
  large: 'P2v3'
}

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'asp-${serviceName}'
  location: resourceGroup().location
  sku: { name: skuMap[size] }
  tags: { owner: owner, service: serviceName }
}
```

- Publish the template as a versioned template spec. `az ts create` stores version 1.0.0 in the platform team's resource group:

```bash
az ts create --name web-service --version 1.0.0 \
  --resource-group rg-platform --location westeurope \
  --template-file main.bicep
```

- A team deploys from the spec by naming the version. They need permission to read the spec and to deploy into their own resource group, but not to edit the template:

```bash
az deployment group create --resource-group rg-orders-dev \
  --template-spec "/subscriptions/<sub-id>/resourceGroups/rg-platform/providers/Microsoft.Resources/templateSpecs/web-service/versions/1.0.0" \
  --parameters serviceName=orders owner=team-orders
```

- Use Azure Policy to check what comes out of the template, so a hand-built resource that skips the path still gets caught.

### Common mistakes
- A template with so many parameters that it is as hard as building from scratch.
- No versioning, so one change surprises every team.
- Making the golden path the only path with no exception process, which drives teams to shadow IT.
- Letting the template go stale while standards move on.
- Writing templates that were never deployed by a test pipeline.

### Key ideas

- A golden path is the supported, easiest route for a common job, made of templates, automation and documentation, and it is followed because it is easier.
- Templates encode earlier standards such as private networking, managed identities, diagnostics, tags and policy.
- Use the tools you know: Bicep modules, template specs, Azure Verified Modules, Terraform modules, CloudFormation modules and AWS Service Catalog.
- Ask the developer for few inputs, with sensible defaults, and map words such as small to real SKUs inside the template.
- Version templates, allow a documented way off the path, and test every template in a pipeline before publishing.

### Key terms
- **Golden path**: the supported, easiest route for a common task.
- **Template spec**: a versioned Azure resource that stores a deployable template.
- **Module**: a reusable, parameterised unit of infrastructure code.
- **Opinionated**: making decisions for the user to keep things simple and safe.

## Lesson 3: Self-service environments

A golden path is only useful if developers can reach it without waiting for someone. **Self-service** means a developer can get a working, compliant environment without a person in the loop, by asking through an approved route. The cloud team stops being a queue and becomes the people who built the vending machine. This lesson follows a request from the form to the running environment, shows three ways to offer it, and covers the parts people forget: safe identity, expiry and cost. By the end you should be able to design a self-service flow that is quick for the developer and safe for the company.

### The flow every self-service request follows

Whatever tool you use, the steps are the same. The developer **asks**, through a form, a pull request or a button. The platform **checks** the request against policy, quota and cost limits, and asks for approval only if the request is risky. The platform then **provisions** the environment using the golden-path template. Finally it **reports back** with links to the new resources, how to get access, and who owns it. If any of the four steps is missing, the process breaks down: without checks it is unsafe, without provisioning it is only a form, and without a report the developer opens a ticket asking where their environment is.

### Three ways to offer it

The first is a **pull-request workflow**. The developer adds a small file describing the environment to a Git repository, reviewers or automated checks approve it, and a pipeline provisions it (module 55). Everything is recorded in Git, which gives you history and review for free. The second is a **pipeline with inputs**, such as a GitHub Actions workflow that a developer starts from a form using `workflow_dispatch` inputs. The third is a **portal or service**: a catalogue in a developer portal (lesson 4), or a cloud product such as **AWS Service Catalog**, where administrators publish approved products that users launch on their own within the constraints the administrators set. Azure had a similar product, **Azure Deployment Environments**, in which the platform team defines **environment definitions** (templates held in a Git catalogue) and developers in a **project** create environments from them. Microsoft has announced that Azure Deployment Environments retires on 22 February 2027 and recommends moving to Bicep or ARM templates, Azure Verified Modules, or CI/CD workflows. So on Azure, build self-service from the first two options, a pull-request workflow or a pipeline with inputs, and check the current documentation before relying on any managed service, because services change and retire.

### Provision with a safe identity

The provisioning pipeline has powerful rights, so how it signs in matters. It should use workload identity federation (OpenID Connect), described in modules 14 and 56, so the pipeline gets a short-lived token and there is no stored secret to leak. Give it permission only for the scope it needs, for example the subscription where development environments live, never the whole tenant. If a developer can change the workflow inputs or the workflow file itself and thereby make the pipeline do something wider, your guardrail is only decoration.

### Treat the form input as untrusted

The inputs a developer types, such as a service name, end up in commands. If you paste them straight into a script, a crafted value can run extra commands. The safe habit, shown in the example below, is to pass inputs through environment variables, quote them, and check them against a pattern such as lowercase letters and digits. The same applies to naming rules: a name that breaks Azure's limits should fail early with a clear message, not halfway through a deployment.

### Build in expiry, cost control and guardrails

Development environments that nobody deletes are a classic waste. Give every environment a **time to live**: an expiry date in a tag, an automatic shutdown or both, plus an owner tag so you know whom to ask. Put a budget and alert (module 65) on its resource group. Add guardrails with policy: allowed regions and SKUs, and quotas on how many environments one team may hold. Most requests should need no human approval. Reserve approval for the risky ones, such as production or very large sizes, so people trust that a request will usually be fast.

### Make the result usable

A new environment should arrive with its link, a dashboard, instructions for requesting access, and the owner and expiry tags already set. Give the developer a role (module 11) scoped to their own resource group and nothing wider. After creation, run a short check that the environment really works: the owner can sign in, the application's managed identity can reach its database, and the logs are arriving in the workspace. The environment you hand over is judged by whether the developer can start working in the next five minutes, not by whether the deployment succeeded. An environment they cannot sign in to, or do not know how to use, is a failed delivery. Send the information where developers already look, such as a comment on the pull request or a message in the team's chat channel, and keep the instructions short enough to read in a minute.

### In practice
- A GitHub Actions workflow a developer can run from a form. Its `permissions` block lets the job request an OIDC token, `azure/login` exchanges that token for Azure access with no stored secret, and the last step creates a resource group tagged with an owner and an expiry date 14 days away before deploying the template into it. The inputs are passed through environment variables, not pasted into the script, so a crafted input cannot inject commands:

```yaml
name: create-dev-environment
on:
  workflow_dispatch:
    inputs:
      service:
        description: Service name
        required: true
      size:
        description: small, medium or large
        default: small

permissions:
  id-token: write
  contents: read

jobs:
  provision:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v3
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      - name: Create the environment
        env:
          SERVICE: ${{ inputs.service }}
          SIZE: ${{ inputs.size }}
          OWNER: ${{ github.actor }}
        run: |
          az group create --name "rg-$SERVICE-dev" --location westeurope \
            --tags owner="$OWNER" expires="$(date -u -d '+14 days' +%F)"
          az deployment group create --resource-group "rg-$SERVICE-dev" \
            --template-file main.bicep \
            --parameters serviceName="$SERVICE" size="$SIZE" owner="$OWNER"
```

- Clean-up is part of the design. A scheduled clean-up job lists resource groups whose `expires` tag is in the past and deletes them after a warning.
- Check what the developer can do after the environment exists: they should have a role (module 11) scoped to their resource group, and nothing wider.

### Common mistakes
- Self-service that still waits for a manual approval for every request.
- No expiry, so development environments pile up and cost money.
- A provisioning pipeline with wide permissions that any developer can abuse by changing the workflow inputs.
- No input validation, so a service name can inject extra commands or break naming rules. Pass inputs as environment variables and check them against a pattern.
- Giving developers a result with no instructions on how to use it.

### Key ideas

- Self-service lets a developer get a compliant environment without waiting for a person, through an approved route.
- Every request follows the same four steps: ask, check, provision, report back.
- Offer it through a pull-request workflow, a pipeline with inputs, or a portal or service such as AWS Service Catalog (Azure Deployment Environments retires on 22 February 2027).
- Provision with workload identity federation and narrow permissions, and treat form input as untrusted.
- Add a time to live, owner tags, budgets and policy guardrails, and approve only risky requests by hand.

### Key terms
- **Self-service**: letting users get a resource themselves through an approved route.
- **Environment definition**: a template a platform offers for creating an environment.
- **Time to live**: how long an environment may exist before it is removed.
- **Workload identity federation**: signing a pipeline in to the cloud without a stored secret.

## Lesson 4: Internal developer portals with Backstage

Once a platform has templates and self-service flows, a new problem appears: people cannot find things. A developer joining a team does not know which services exist, who owns them, where the runbook is or which template to use. An **internal developer portal** is a single website where developers find services, documentation, owners and templates. **Backstage** is a widely used open-source framework for building one. It was created at Spotify and is hosted by the Cloud Native Computing Foundation as an incubation-level project. By the end of this lesson you should be able to explain what Backstage's main parts do, how a service gets into it, and why a portal is only as good as its data.

### The problem a portal solves

Think about an incident at two in the morning. A service called `orders-api` is failing. The engineer on call needs to know who owns it, what it depends on, where it is deployed, and where its runbook (module 68) lives. Without a portal that information sits in a wiki page that is out of date, a chat thread and somebody's memory. With a portal it is one page. The same page shows a new developer which services exist and who to ask. This is the real benefit: **ownership and discovery** in one place, not the look of the website.

### Backstage is a framework, not a product

Backstage is not something you install and finish. It is a framework: your platform team installs it, configures it, adds plugins and runs it like any application, with upgrades and an owner. Some organisations use a hosted distribution to reduce that work. Plan for its upkeep before you choose it, because an unmaintained portal drifts out of date quickly. That means someone owns the upgrades, the plugins and the hosting, and someone can answer a developer who reports that the portal is down. Backstage runs on Node.js and is developed in the open, so teams usually need at least some web development skills to customise it. If your platform team has none, a hosted distribution or a simpler solution may fit better.

### The software catalog

The **software catalog** is the central inventory of components, APIs, systems, resources, teams and people. The key design choice is where the data lives. Each piece of software describes itself in a file named `catalog-info.yaml` kept in its own repository. The file says what it is, who owns it, which system it belongs to and what it depends on. Because the description sits next to the code, the people who change the service update it, and Backstage reads these files to build the catalogue. Compare this with a central spreadsheet that one person maintains and nobody trusts.

### Software templates: the golden path as a button

Backstage's **scaffolder** creates new projects from templates. A developer fills in a short form, and Backstage creates a repository from a skeleton, registers it in the catalogue and can start the pipeline that provisions its cloud resources. This is how the golden path from lesson 2 becomes a button instead of a document. If the skeleton includes a `catalog-info.yaml`, every new service is registered from day one, which keeps the catalogue complete without anyone remembering to do it. The same idea works for documentation: the skeleton can include a starter README and a docs folder, so every new service begins with a place to write the runbook. Over time the catalogue becomes a map of the company: which services exist, how they connect and who looks after each one.

### TechDocs and plugins

**TechDocs** renders documentation written in Markdown in the service's own repository, so the docs live with the code and are reviewed with it. **Plugins** add views for pipelines, cost, Kubernetes status or security findings. They are how the portal pulls scattered tools into one place. Add them slowly, because every plugin is more to maintain, and a portal full of half-working plugins is worse than a plain one. A sensible first set is the ones that answer questions people actually ask during incidents: the latest deployments, the open pull requests, the current alerts and the cloud cost of the service. If you cannot name a developer who would use a plugin this month, leave it out.

### Keep the portal honest, and consider alternatives

A portal is only as good as its data. If it is incomplete or out of date, people stop opening it. The portal should link to the cloud and the repositories as the source of truth, not replace them. And Backstage is not the only choice. Some organisations buy a commercial portal, and some build a lightweight one from a Git repository and a documentation site. Choose the smallest thing that solves the discovery problem. If the real problem is that nobody can find the owner of a service, a well-kept shared page may do more than a large framework.

### In practice
- A catalog entry for a service, saved as `catalog-info.yaml` in its repository. The `spec` says the service is in production, owned by `team-orders`, part of the `ordering` system, and depends on a database:

```yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: orders-api
  description: Accepts and validates customer orders
  annotations:
    github.com/project-slug: contoso/orders-api
spec:
  type: service
  lifecycle: production
  owner: team-orders
  system: ordering
  dependsOn:
    - resource:orders-sql
```

- A shortened software template definition. The `parameters` section becomes the form, and each `steps` entry is an action the scaffolder runs, here fetching a skeleton and filling in the name and owner:

```yaml
apiVersion: scaffolder.backstage.io/v1beta3
kind: Template
metadata:
  name: web-service
  title: New web service
spec:
  owner: team-platform
  type: service
  parameters:
    - title: Service details
      required: [name, owner]
      properties:
        name: { type: string }
        owner: { type: string }
  steps:
    - id: fetch
      name: Fetch the skeleton
      action: fetch:template
      input:
        url: ./skeleton
        values:
          name: ${{ parameters.name }}
          owner: ${{ parameters.owner }}
```

- Start small: catalogue ten services with real owners and links before adding more plugins.

### Common mistakes
- Treating the portal as a launch project with no owner and no maintenance.
- Filling the catalog by hand once and never keeping it current.
- Installing many plugins before the basics (owners and docs) are reliable.
- Hiding the real source of truth: the portal should link to the cloud, not replace it.
- Building a portal when a shared README would solve the actual problem.

### Key ideas

- An internal developer portal is a single site where developers find services, owners, documentation and templates.
- Backstage is an open-source framework that your team installs and maintains, not a finished product.
- The software catalog is built from a `catalog-info.yaml` file in each repository, so the people who own the code keep it current.
- The scaffolder turns golden-path templates into a form, and TechDocs and plugins bring documentation and tools into one place.
- A portal is only as good as its data, and a smaller solution is sometimes the right one.

### Key terms
- **Internal developer portal**: a site where developers find services, owners, docs and templates.
- **Backstage**: an open-source framework for building a developer portal.
- **Software catalog**: the inventory of services and their owners.
- **Scaffolder**: the Backstage feature that creates new projects from templates.

## Lesson 5: Measuring the platform

Six months after launch, the platform team feels busy and proud. But is it working? A platform that nobody measures drifts toward what its builders enjoy. Measurement tells you whether developers are actually faster and safer, and where to spend next month. The difficulty is that the obvious numbers are the wrong ones: counting the templates you published says nothing about whether anyone is better off. By the end of this lesson you should be able to choose a small set of measures for a platform, set a baseline, run a feedback loop with developers and avoid the traps that make measures misleading.

### Measure outcomes for developers

The question is whether the people who use the platform deliver better, not how much the platform team produced. A useful starting set comes from the **DORA metrics**, from the DevOps Research and Assessment programme, which describe software delivery: **deployment frequency** (how often a team releases), **lead time for changes** (how long a change takes from commit to running in production), **change failure rate** (how often a release causes a failure) and **time to restore service** after one. Recent DORA reports call that last measure failed deployment recovery time and have added a measure of rework, so check the current definitions. If teams on the platform improve on these over time, the platform is doing its job.

### Add measures about the platform itself

DORA is about delivery in general. To see the platform's contribution, add measures that describe it. **Time to first environment** is how long a new service or a new developer waits for a working environment. **Time to first deploy** is how long until their first release. **Adoption** is the share of services built on a golden path. You can also track the number of platform-related tickets and the cost per environment. Each of these ties directly to something you built, so a change in the number is a signal about the platform. You can usually collect them from systems you already have: pipeline run history gives lead time and failure rate, Git or the portal shows how many services use a golden path, the ticket system gives request volumes, and the cost reports from module 65 give cost per environment. Record the baseline before you change anything. Without a "before" figure, an "after" figure proves nothing.

### Ask developers

Numbers miss friction. A short regular survey, with questions such as "How easy was it to get an environment?" and "What slowed you down this month?", plus a simple satisfaction score, shows problems the data hides. **Developer experience** is how smooth or frustrating it is to build and ship software. Frameworks such as SPACE remind you to combine satisfaction, performance, activity, communication and efficiency instead of relying on one number. When a survey comment says "I never found the template", no dashboard would have told you.

### Measure safety and reliability too

A fast platform that is not safe has failed. Track the share of resources that pass policy, the number of security findings per service, and how quickly they are fixed. And remember that the platform is itself a service with users. Give it SLOs (module 50), for example: the self-service workflow succeeds 99% of the time, and a new environment is ready within 20 minutes. When the platform breaks, many teams stop at once, so it deserves the reliability practices you would apply to any production service.

### Beware Goodhart's law

**Goodhart's law** says that when a measure becomes a target, it stops being a good measure. If you reward teams for deployment frequency, they will split changes into meaningless tiny releases. If you rank individual developers by it, they will game it. Use the numbers to find problems in the system, such as a slow approval step, and never to judge people. Tell teams that this is how the numbers will be used, or they will stop being honest with you.

### Close the loop

Measurement matters only if it changes decisions. Hold a short monthly or quarterly review with your customers: show the numbers and the survey results, explain what you will fix next, and keep a public roadmap. Teams that see their feedback turn into changes keep giving it. Publish what you decided not to do and why as well, because a clear no is better than silence. When a number gets worse, treat it as information, not blame: a rising ticket count may only mean that more teams have started using the platform and found its rough edges.

### In practice
- A starter scorecard. The "Before" column is the baseline recorded before the platform changes, which is what lets you show improvement; the figures are examples, not benchmarks:

```text
Measure                         Before   Now     Target
Time to a new dev environment   4 days   25 min  under 30 min
Services on a golden path       10%      55%     80%
Self-service success rate       -        94%     99%
Platform-related tickets/week   42       15      under 10
Cost per dev environment/month  -        EUR 38  under EUR 50
Developer satisfaction (1-5)    2.9      3.8     4.0
```

- Pull data from places you already have: pipeline run history for lead time and failure rate, the portal or Git for adoption, cost reports (module 65) for cost per environment, and the ticket system for request volumes.
- Show the scorecard in the developer portal so it is public and the platform team is accountable.

### Common mistakes
- Measuring only platform team output, such as number of templates.
- Using metrics to compare individual developers.
- Collecting data and never acting on it.
- Not recording a baseline, so improvement cannot be shown.
- Ignoring the survey comments because the numbers look good.

### Key ideas

- Measure outcomes for developers, not what the platform team produced.
- DORA metrics (deployment frequency, lead time for changes, change failure rate, time to restore service) are a common starting set.
- Add platform measures such as time to first environment, adoption, ticket volume and cost per environment, and ask developers directly with short surveys.
- Measure safety, and give the platform its own SLOs.
- Goodhart's law means measures that become targets mislead, so use numbers to improve the system, record a baseline, and review them with customers.

### Key terms
- **DORA metrics**: measures of software delivery speed and stability.
- **Adoption**: the share of teams or services using the platform's recommended path.
- **Developer experience**: how smooth or frustrating it is to build and ship software.
- **Goodhart's law**: a measure that becomes a target stops being a good measure.


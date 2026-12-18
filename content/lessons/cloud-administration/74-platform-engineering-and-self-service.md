# Module 74: Platform Engineering and Self-Service

By this point in the path you can build, secure and operate cloud resources. In a growing company that knowledge does not scale if every developer has to open a ticket and wait for you. Platform engineering is the answer many organizations have adopted: a small team builds a safe, easy way for other teams to get what they need, and treats that as a product. This module covers what a platform team does, golden paths and templates, self-service environments, internal developer portals with Backstage, and how to tell whether the platform is working.

## Lesson 1: What a platform team does

A **platform team** builds and runs the shared tools, templates and services that other engineering teams use to ship software. Those other teams are its **customers**.

### Key ideas
- The problem it solves is **cognitive load**. A developer who must learn networking, identity, policy, pipelines, monitoring and cost tagging before shipping a feature spends most of their time on things that are not the feature. A platform team absorbs that complexity.
- The platform is a **product**, not a project. It has users, a roadmap, documentation, support, and feedback. It is judged by whether people choose to use it, not by what it can do on paper.
- Platform engineering is related to DevOps but not the same. DevOps is a culture of shared responsibility between development and operations. Platform engineering is one way to apply it: build reusable capabilities so each team does not rebuild them.
- Typical platform capabilities: a way to create a new project or environment, standard pipelines, standard networking and identity, shared monitoring and logging, secrets handling, cost visibility and guardrails from policy (module 57).
- A platform team's goal is **enablement with guardrails**. Teams move fast inside boundaries that keep them secure, compliant and affordable. The boundaries are built into the platform, so they are not argued about ticket by ticket.
- Keep it small at first. A good rule is the **thinnest viable platform**: start with the one or two things that slow developers most, build those well, and grow from evidence. A huge platform nobody asked for is shelfware.
- Where does a cloud administrator fit? Many platform teams are staffed by people from infrastructure and cloud administration, with developers who write the automation and portals. Your skills in landing zones (module 58), infrastructure as code (modules 51 to 53), policy and identity are the foundation.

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

### Key terms
- **Platform team**: a team that builds shared tooling for other engineering teams.
- **Cognitive load**: the mental effort a person needs to do their work.
- **Guardrail**: a built-in limit that keeps work safe without blocking it.
- **Internal customer**: a team inside the company that uses the platform.

## Lesson 2: Golden paths and templates

A **golden path** (also called a paved road) is the supported, easiest way to do a common job, with the good practices already built in. The idea is popular because it is attractive, not mandatory: teams follow it because it is faster.

### Key ideas
- A golden path is made of **templates** plus automation and documentation. Examples: "a new web API on Azure App Service with a database, monitoring, a pipeline and the right tags", or "a new storage account that is private, encrypted and logged".
- The template encodes your standards from earlier modules: private networking (module 37), managed identities (module 14), diagnostic settings (module 49), tags (module 7), policy compliance (module 57) and a pipeline with checks (module 56).
- Build templates from the infrastructure as code you already know. In Azure: **Bicep modules**, **template specs** (a versioned template stored in Azure and shared by access control) and the **Azure Verified Modules** library of Microsoft-maintained Bicep and Terraform modules. Terraform: shared **modules** in a registry. AWS: **CloudFormation** modules and **AWS Service Catalog** products.
- **Version** templates, for example with semantic versions such as 1.2.0. A change should not silently alter every environment built from it. Publish a changelog and a path to upgrade.
- Keep the path **opinionated but escapable**. If a team has a real need the template cannot meet, there should be a documented way to step off it, with the extra responsibility and review that brings. Policy still applies off the path.
- Include **sensible defaults** and few choices. Ask the developer for a name, a size (small, medium, large) and an owner, not for sixty parameters. The platform maps "small" to the right SKU.
- Test the template like software: lint it, deploy it to a test subscription in the pipeline, run checks, then publish a new version.

### In practice
- A Bicep module with few parameters and safe defaults:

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

- Publish a versioned template spec:

```bash
az ts create --name web-service --version 1.0.0 \
  --resource-group rg-platform --location westeurope \
  --template-file main.bicep
```

- Deploy from the spec:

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

### Key terms
- **Golden path**: the supported, easiest route for a common task.
- **Template spec**: a versioned Azure resource that stores a deployable template.
- **Module**: a reusable, parameterised unit of infrastructure code.
- **Opinionated**: making decisions for the user to keep things simple and safe.

## Lesson 3: Self-service environments

**Self-service** means a developer can get a working, compliant environment without waiting for a person, by asking through an approved route.

### Key ideas
- The request flow is: the developer **asks** (a form, a pull request or a button), the platform **checks** it (policy, quota, cost limit, approval if needed), **provisions** it with the golden-path template, and **reports back** with links and access details.
- Three common ways to expose it. A **pull-request workflow**: the developer adds a small file to a Git repository, reviewers or checks approve, a pipeline provisions the environment (see module 55). A **pipeline with inputs**: for example a GitHub Actions workflow with `workflow_dispatch` inputs that a developer starts with a form. A **portal or service**: a catalogue in a developer portal or a cloud product such as **Azure Deployment Environments**, or **AWS Service Catalog**.
- **Azure Deployment Environments** lets a dev center offer **environment definitions** (templates stored in a Git catalog) and lets developers in a **project** create environments from them, within limits set by the platform team. Check the current documentation for supported template formats and regions.
- The provisioning identity must be **safe**. The pipeline should log in with workload identity federation (OIDC), not a stored secret, and have permission only for the target scope (modules 14 and 56).
- Build in **cost and cleanup**. Development environments should have a **time to live**: an expiry date or an automatic shutdown, and an owner tag, so they do not run for months unused. Add a budget and alert (module 65) on the environment's resource group.
- Add **guardrails**: allowed regions and SKUs by policy, quotas on how many environments one team can have, and approval only for risky requests such as production or large sizes. Most requests should need none.
- Make results **visible**: a new environment should come with a link to its resources, dashboards, a way to request access and the owner and expiry tags already set.

### In practice
- A GitHub Actions workflow a developer can run from a form, using OIDC to sign in to Azure. The inputs are passed through environment variables, not pasted into the script, so a crafted input cannot inject commands:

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
      - uses: azure/login@v2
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

- A scheduled clean-up job lists resource groups whose `expires` tag is in the past and deletes them after a warning.
- Check what the developer can do after the environment exists: they should have a role (module 11) scoped to their resource group, and nothing wider.

### Common mistakes
- Self-service that still waits for a manual approval for every request.
- No expiry, so development environments pile up and cost money.
- A provisioning pipeline with wide permissions that any developer can abuse by changing the workflow inputs.
- No input validation, so a service name can inject extra commands or break naming rules. Pass inputs as environment variables and check them against a pattern.
- Giving developers a result with no instructions on how to use it.

### Key terms
- **Self-service**: letting users get a resource themselves through an approved route.
- **Environment definition**: a template a platform offers for creating an environment.
- **Time to live**: how long an environment may exist before it is removed.
- **Workload identity federation**: signing a pipeline in to the cloud without a stored secret.

## Lesson 4: Internal developer portals with Backstage

An **internal developer portal** is a single website where developers find services, documentation, owners and templates. **Backstage** is a widely used open-source framework for building one. It was created at Spotify and is a project of the Cloud Native Computing Foundation.

### Key ideas
- Backstage is a **framework**, not a finished product: your platform team installs it, configures it and runs it (or uses a hosted distribution). Plan for its upkeep like any application.
- Its **software catalog** is a central inventory of components, APIs, systems, resources, teams and people. Each piece of software describes itself in a **`catalog-info.yaml`** file kept in its own repository, so the catalog stays near the code and is updated by the people who own it.
- **Software templates** (the "scaffolder") create new projects from a template. A developer fills in a form, and Backstage creates a repository from the skeleton, registers it in the catalog and can start the pipeline that provisions its resources. This is how the golden path from lesson 2 becomes a button.
- **TechDocs** renders documentation written in Markdown from the repository, so docs sit with the code.
- **Plugins** add views such as pipelines, cost, Kubernetes status or security findings. This is where the portal pulls scattered tools into one place.
- Ownership is the key benefit. At 2 a.m., an engineer sees a failing service and can find in one place who owns it, where the runbook is, what it depends on and where it is deployed.
- A portal is only as good as its data. If the catalog is incomplete or out of date, nobody trusts it. Require a `catalog-info.yaml` in templates so every new service is registered from day one.
- Backstage is not the only choice. Some organizations buy a commercial portal, or build a lighter one from a Git repository and a docs site. Pick the smallest thing that solves the discovery problem.

### In practice
- A catalog entry for a service:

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

- A shortened software template definition:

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

### Key terms
- **Internal developer portal**: a site where developers find services, owners, docs and templates.
- **Backstage**: an open-source framework for building a developer portal.
- **Software catalog**: the inventory of services and their owners.
- **Scaffolder**: the Backstage feature that creates new projects from templates.

## Lesson 5: Measuring the platform

A platform that nobody measures drifts toward what its builders like. Measurement tells you whether developers are actually faster and safer, and where to spend the next month.

### Key ideas
- Measure outcomes for developers, not only activity of the platform team. Counting templates published says little. How quickly a new service reaches production says a lot.
- The **DORA metrics** from the DevOps Research and Assessment programme are a common starting set for software delivery: **deployment frequency**, **lead time for changes**, **change failure rate** and **time to restore service** (recent DORA reports call this failed deployment recovery time, and have added a measure of rework). Teams that use the platform should improve on these over time.
- Add platform-specific measures: **time to first environment** (how long a new developer or new service waits), **time to first deploy**, the share of services built on a golden path (**adoption**), the number of platform-related tickets, and the **cost per environment**.
- Add **developer experience** measures. Short regular surveys ("How easy was it to get an environment? What slowed you down this month?") and a simple satisfaction or net promoter style score show friction that numbers hide. The SPACE framework and similar models remind us to combine satisfaction, performance, activity, communication and efficiency, not rely on a single number.
- Measure **safety and compliance** too: the share of resources that pass policy, the number of findings per service, and how quickly they are fixed. A fast platform that is not safe has failed.
- Use **platform reliability** measures as well. The platform is a service, so give it SLOs (module 50): the self-service workflow succeeds 99% of the time, and a new environment is ready within 20 minutes.
- Beware **Goodhart's law**: when a measure becomes a target it stops being a good measure. Do not rank individual developers by deployment frequency or reward teams for ticket counts. Use the numbers to find problems in the system, not to judge people.
- Review regularly with customers. A short monthly or quarterly review of the numbers and the survey results, then a public roadmap, shows teams that their feedback changes things.

### In practice
- A starter scorecard:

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

### Key terms
- **DORA metrics**: measures of software delivery speed and stability.
- **Adoption**: the share of teams or services using the platform's recommended path.
- **Developer experience**: how smooth or frustrating it is to build and ship software.
- **Goodhart's law**: a measure that becomes a target stops being a good measure.

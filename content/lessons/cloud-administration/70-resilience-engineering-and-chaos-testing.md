# Module 70: Resilience Engineering and Chaos Testing

Module 46 covered disaster recovery plans and module 69 covered designing for reliability. This module is about proving it. A design that has never been broken on purpose is a hope, not a fact. You will learn to find the ways a system can fail, choose between zonal and zone-redundant services, write client code that survives transient faults, run controlled failure experiments with Azure Chaos Studio and AWS Fault Injection Service, and run a game day with a team. The aim is simple: find the weakness on a Tuesday afternoon with everyone watching, not at 3 a.m. with nobody ready.

## Lesson 1: Failure mode analysis

Every system fails eventually, and the ones that fail badly are usually the ones where nobody wrote down how. Failure mode analysis is the habit of listing, before an outage, the ways each part of a system can go wrong and deciding which of them you will design around. By the end of this lesson you should be able to map a request path, build a failure mode table for it, spot single points of failure, and say which failures matter most. Throughout, we use one example: the order system of an online shop called Contoso Shop, where a customer clicks "Place order".

### Start with the path of one request

You cannot list everything that might break in a whole company, so pick one thing users do that matters and follow it. For Contoso Shop that is placing an order. Write down every component the request touches, in order. The customer's browser looks up the shop's name in **DNS** (the system that turns a name into an address). The request reaches a front door or load balancer, then a web tier of virtual machines, then an order API. The API checks who the user is with an identity provider, reads a database password from a secrets store such as Azure Key Vault, writes the order to a database, puts a message on a queue for shipping, and calls an outside payment service.

This picture is a **dependency map**. Most teams are surprised by it. They thought of "the application" as three servers, but the request actually depends on a dozen things, and a failure in any one of them can stop an order. Notice that several of those things, such as DNS, the identity provider and a TLS certificate (the file that lets browsers trust the site's HTTPS), are not servers you built. They still belong on the map.

### Asking four questions of every component

For each box on the map, ask the same four questions. How can it fail? How would we notice? What does the customer see? What do we do about it? A **failure mode** is one specific answer to the first question, and the word "specific" matters. "The database fails" is too vague to act on. "The primary database instance becomes unavailable, so writes fail but reads from a replica still work" can be tested and mitigated.

When you list ways to fail, go beyond "down". A component can be **down**, **slow**, **wrong** (returning bad answers), **full** (out of disk, connections or quota) or **throttled** (the provider is limiting your calls). Slow is often worse than down. A down service produces an error at once and callers can react. A slow service makes every caller wait, their waiting threads pile up, and soon the slowness has spread to components that were healthy. Engineers also talk about **gray failure**: a node that passes its health check but gives bad answers, so nothing removes it from rotation.

Teams often record the answers in a table known as an FMEA, short for failure mode and effects analysis, and rank each row by how likely it is, how bad the effect is and how hard it is to detect. The ranking is the point. You will never mitigate every row, so you spend effort where users would be hurt most.

### Single points of failure and blast radius

Two ideas help you read the table. A **single point of failure** is a component with no spare, so that when it fails the whole service stops. One virtual machine, one database instance and one certificate are single points of failure. So is one person who knows a password. Look for them by asking, for each component, "if this disappeared now, what still works?" If the answer is "nothing", you have found one.

**Blast radius** is how much of the service one failure takes with it. If all of Contoso Shop runs in one subscription and one availability zone (a physically separate data centre within a region), a single mistake or fault can take everything down. If the shop is split across three zones, a zone failure takes a third of capacity. Smaller blast radius comes from separation: several zones, several subscriptions or accounts, several small clusters instead of one large one. Be honest about hidden sharing. Two servers in the same zone talking to the same database are not independent, so a table that says "two instances" can still hide a single point of failure.

### Connecting failures to recovery targets

A failure mode only matters in proportion to what it would cost. Module 46 introduced two numbers for that. The **RTO** (recovery time objective) is how long the business can tolerate being down. The **RPO** (recovery point objective) is how much recent data it can afford to lose. Test each row against them. If a failure would take longer to fix than the RTO allows, it needs a mitigation. If it would not break either target, you may decide to accept the risk, as long as someone writes that decision down with a name and a date. An accepted risk that nobody recorded is just something forgotten.

A useful exercise for finding rows you missed is the **pre-mortem**. Gather the team and say: it is six months from now, the order system had a major outage, what happened? People name things a component-by-component review misses, such as an expired credential, a quota nobody watched or a deployment that went wrong on a Friday.

### In practice

- A failure mode table for the order system. Each row names the component, the failure, the effect, how you detect it and the mitigation:

```text
Component        Failure             Effect                  Detect          Mitigation
Order API (VMs)  one zone down       half capacity           health probe    zone-redundant scale set
SQL database     primary unavailable writes fail              availability    zone-redundant tier, failover test
Payment partner  slow responses      checkout hangs          latency alert   timeout, circuit breaker
Key Vault        throttled           app cannot start        429 count       cache secrets, retry
TLS certificate  expires             all HTTPS fails         expiry alert    auto-renewal, runbook
```

- Find likely single points of failure by listing your VMs with their zones. A VM with an empty `zones` value and no availability set is one machine in one place:

```bash
az vm list --query "[].{name:name, zones:zones, avset:availabilitySet.id}" -o table
```

The command lists every VM in the subscription and prints only its name, its zone list and its availability set. Rows with `null` in both columns deserve a closer look.

- Record what the platform already protects you from, using the provider's published SLAs and the reliability guidance in the Azure Architecture Center or the AWS Well-Architected Framework, and write down what it does not.

### Common mistakes

- Analysing only your own servers and forgetting identity, DNS, certificates, quotas and third-party services.
- Treating "down" as the only failure and ignoring slow or partly working.
- Writing the table once and never updating it after the architecture changes.
- Mitigating every row equally instead of ranking by impact on users.
- Assuming that two instances means no single point of failure when both sit in one zone or share one database.

### Key ideas

- Pick one important user action and map every component its request touches.
- For each component, ask how it fails, how you would notice, what the user sees and what you will do.
- Failure includes slow, wrong, full and throttled, not only down; slow is often the most damaging.
- A single point of failure has no spare; blast radius is how much one failure takes down.
- Rank failures using your RTO and RPO, and write down every risk you choose to accept.
- A pre-mortem finds failures a component review misses.

### Key terms

- **Failure mode**: a specific way a component can fail.
- **Dependency map**: a diagram of every component a request depends on.
- **Single point of failure**: a component whose failure stops the service.
- **Blast radius**: how much a single failure affects.
- **Gray failure**: a component that looks healthy to its checks but behaves badly.
- **FMEA**: a table listing failure modes, their effects and how to handle them.
- **Pre-mortem**: imagining a future outage to find its causes in advance.

## Lesson 2: Zone-redundant versus zonal services

Once you know how a system can fail, the first big decision is how much physical separation to buy. Cloud providers offer the same service in different resilience shapes, and choosing the wrong one is how teams end up with "highly available" systems that go down with a single data centre. This lesson explains the shapes, what each protects against and what it does not, so you can pick the right one for each resource. Module 4 introduced regions and availability zones; here we use them to make decisions.

### Regions, zones and the three shapes

A **region** is a geographic area, such as West Europe, containing several data centres. In regions that support them, an **availability zone** is a separate location inside the region with its own power, cooling and networking, close enough for fast connections but far enough that a fire or power cut in one zone should not affect another. Azure and AWS both use zones, and AWS calls them Availability Zones.

For almost any resource, you meet one of three shapes. A **zonal** resource is pinned to one zone that you choose. An Azure virtual machine in zone 1, or an AWS EC2 instance in one Availability Zone, is zonal. If that zone fails, the resource is gone until the zone comes back, and any resilience has to come from you running copies in other zones. A **zone-redundant** resource is spread across zones by the platform, which handles replication and failover for you. A **non-zonal** (or regional) resource is one where you did not pick a zone and the platform placed it somewhere. You do not control where, and you should not assume it survives a zone failure.

### Which services behave which way

Let us follow Contoso Shop's order system, which needs compute, a load balancer, a database and storage. Virtual machines are zonal, so to survive losing a zone you create a virtual machine scale set (a group of identical VMs) spread over zones 1, 2 and 3. Azure's Standard Load Balancer and Standard public IP can be zone-redundant, meaning one address keeps working while any one zone is down. Azure SQL Database offers zone-redundant options in some tiers, and Azure storage offers **ZRS**, zone-redundant storage, which keeps copies in three zones of one region.

AWS follows the same idea with different names. S3 Standard stores objects across several zones. An Application Load Balancer spans subnets in several zones. An RDS database configured as **Multi-AZ** keeps a standby copy in a second zone and fails over to it automatically. Support differs by service, tier and region, so before relying on any of it, check the provider's current documentation for that exact service.

### What zone redundancy does not protect against

It is easy to read "zone-redundant" as "safe". It protects against one thing: a zone failing. It does not protect against a whole region failing, which needs a second region. It does not protect against a bad deployment, because the platform will faithfully replicate your broken release into every zone. It does not protect against deleted or corrupted data, which is copied everywhere too; for that you need backups and change control. Matching the protection to the failure mode from lesson 1 is the whole skill.

Cost is the other side. Zone redundancy often needs a particular tier or SKU, more instances or extra data transfer, and some zone-redundant database tiers cost more. Spending that money everywhere is wasteful. A common approach is to use zone redundancy for the parts of the request path that sit on your critical user actions and accept simpler designs elsewhere.

### Sizing for the loss of a zone

Spreading across zones only helps if the survivors can carry the load. Suppose Contoso Shop runs three web instances, one per zone, each running at 70 percent of capacity. When one zone fails, two instances must now serve the traffic of three, which needs 105 percent of one instance's capacity each, so they collapse. The usual rule is **N+1** across zones: size so that the loss of any one zone still leaves enough capacity. Autoscaling (module 23) can add instances after the failure, but it takes minutes, so keep headroom for those minutes.

The data tier deserves the most attention because it is hardest to rebuild. For storage, **LRS** keeps three copies inside one data centre, so it is not zone-safe. **ZRS** spreads them over three zones. **GRS** adds an asynchronous copy in a second region. **GZRS** combines zone redundancy in the primary region with a second region. Module 40 covers these in detail.

### In practice

- Deploy one VM into a chosen zone, then a scale set across three zones:

```bash
az vm create --resource-group rg-prod --name vm-web-1 \
  --image Ubuntu2204 --zone 1 --admin-username azureuser --generate-ssh-keys

az vmss create --resource-group rg-prod --name vmss-web \
  --image Ubuntu2204 --zones 1 2 3 --instance-count 3 \
  --admin-username azureuser --generate-ssh-keys
```

The first command creates a zonal VM; `--zone 1` pins it. The second creates three instances and tells Azure to spread them over zones 1, 2 and 3.

- Check how a storage account replicates its data:

```bash
az storage account show --name stcontosoprod --resource-group rg-prod \
  --query sku.name -o tsv
```

A result such as `Standard_ZRS` means zone-redundant. `Standard_LRS` means three copies in one data centre, which is not zone-safe.

- On AWS, list the zone each instance runs in:

```bash
aws ec2 describe-instances \
  --query "Reservations[].Instances[].[InstanceId,Placement.AvailabilityZone]" --output table
```

If every row shows the same zone, you have a single-zone design however many instances there are.

- Put a zone-redundant front end over zonal back ends: a load balancer whose health probe stops sending traffic to a dead zone (module 34).

### Common mistakes

- Putting two VMs in the same zone and calling it highly available.
- Assuming "regional" means zone-redundant.
- Paying for zone-redundant compute but leaving the database on a single-zone tier.
- Not sizing for the loss of a zone, so the survivors collapse under the full load.
- Believing zone redundancy covers region loss or data corruption.

### Key ideas

- A zonal resource lives in one zone you pick; a zone-redundant one is spread by the platform; a non-zonal one is placed by the platform where it likes.
- Zone redundancy protects against a zone failing, not against a region failing, a bad deployment or lost data.
- Support and price vary by service, tier and region, so check the current documentation.
- Size for N+1: the remaining zones must carry the whole load.
- The data tier matters most; LRS is not zone-safe, ZRS is, and GRS or GZRS add a second region.

### Key terms

- **Availability zone**: a separate data centre location within a region.
- **Zonal**: pinned to one availability zone.
- **Zone-redundant**: spread across zones by the platform.
- **Non-zonal**: placed by the platform in an unspecified zone.
- **ZRS**: storage replicated across three zones in one region.
- **N+1**: capacity sized so the service survives losing one unit.

## Lesson 3: Retry, timeout and circuit-breaker patterns

Cloud services fail in small, brief ways all the time: a throttled request, a dropped connection, a node restarting, a database failover that takes thirty seconds. Software that treats each of these as a disaster turns a blip into an outage; software that expects them rides through. This lesson teaches the three client-side patterns that make the difference: timeouts, retries and circuit breakers. You will be able to explain what each does, how they combine and how they go wrong. The patterns are described in the Azure Architecture Center and the AWS Builders' Library. Our running example is the Contoso Shop order API calling an outside payment service.

### Transient faults and why the client must cope

A **transient fault** is a short-lived error that usually goes away by itself if you try again a moment later. Cloud platforms produce them by design. Resources are shared, so a provider may throttle a busy caller; machines are moved and restarted for maintenance; databases fail over to a standby. None of this is a bug in the provider. It is the normal cost of running huge shared systems, so every client of a cloud service should be written to expect it.

There are two bad ways to react. One is to give up on the first error, so a half-second failover produces an error page. The other is to retry blindly and forever, which can turn a small fault into a large one. The patterns below sit between those extremes.

### Timeouts come first

Before anything else, every call your code makes to another system needs a **timeout**: the longest it will wait for an answer. Without one, a slow dependency holds your threads or connections open, and each waiting request occupies resources that other requests need. Soon your own service looks down, though nothing is wrong with it. This is how slowness spreads upstream.

Pick the timeout from measurements. If the payment service normally answers in 300 milliseconds and its slowest normal responses take 2 seconds, a timeout of about 3 to 5 seconds is reasonable. "Infinite" is wrong, and so is a habitual 60 seconds, because a user will have given up long before.

### Retrying safely

A **retry** repeats a failed call. It is only worth it for faults likely to be temporary: timeouts, connection resets, HTTP 429 (too many requests) and 503 (service unavailable). Errors that will never succeed, such as 400 (bad request), 401 (not authenticated) or 404 (not found), should not be retried, because repeating them wastes time and load.

How long you wait between attempts matters. **Exponential backoff** doubles the wait each time: 1 second, then 2, then 4. **Jitter** adds a random amount to each wait. Without jitter, a thousand clients that failed together all retry at the same instants, and the recovering service is hit by waves of load, a **retry storm**. If a response includes a `Retry-After` header, the service is telling you how long to wait; use it.

Retries also have to be safe. Suppose the order API calls the payment service to charge a card, the charge succeeds, but the reply is lost. A retry would charge the customer twice. The fix is to make the operation **idempotent**, meaning running it twice has the same effect as running it once. A common way is an **idempotency key**: the client sends a unique ID with the request, and the service ignores a second request with the same ID. Reads are naturally safe to retry. Be careful with anything that creates or changes something.

Finally, limit retries with a budget: a small maximum count and an overall deadline. Retrying at every layer multiplies the load. If the browser retries three times, the web tier retries three times and the API retries three times, one user action can become 27 calls to the struggling service.

### Circuit breakers, fallbacks and bulkheads

Retries help when a fault is brief. When a dependency is truly down, retrying just adds load and makes every request slow. A **circuit breaker**, named after the electrical device, stops calling a dependency that keeps failing. It has three states. While **closed**, calls pass through and failures are counted. When failures cross a threshold, it moves to **open**: calls fail immediately without touching the dependency, which gives that dependency room to recover and spares your threads. After a wait, it becomes **half-open** and allows a few trial calls. If they succeed it closes again; if not, it reopens.

Failing fast is only half the answer, so pair the breaker with a **fallback**: what the user sees instead. For the shop it might be "We could not confirm payment; your basket is saved, please try again in a few minutes", or a cached product price. A **bulkhead**, named after the compartments in a ship's hull, gives each dependency its own pool of threads or connections, so one slow dependency cannot use them all up and sink the others.

You rarely need to write this yourself. Azure SDKs and AWS SDKs include configurable retry policies, and libraries such as Polly for .NET and resilience4j for Java provide retries, circuit breakers and bulkheads.

### In practice

- Configure the AWS CLI and SDKs to use the standard retry mode with up to five attempts:

```bash
aws configure set retry_mode standard
aws configure set max_attempts 5
```

These write to your AWS config file. The `standard` mode is already the default in AWS CLI version 2. It retries only transient and throttling errors, and each retry waits exponentially longer, with a base factor of 2 and a maximum wait of 20 seconds. `max_attempts` counts the first call, so `5` means one call plus up to four retries, where the default of `3` means one call plus up to two.

- A hand-written retry for an admin script that checks an API. The `--fail` flag makes curl treat HTTP errors as failures and `--max-time 10` is the timeout. The sleep grows with each attempt and adds up to two random seconds:

```bash
for attempt in 1 2 3 4 5; do
  if curl --fail --max-time 10 https://api.contoso.example/health; then
    break
  fi
  sleep $(( (2 ** attempt) + RANDOM % 3 ))
done
```

- Look for retry storms in metrics: request counts climbing while successful responses stay flat, and rising 429 responses. Alert on both (module 48).
- Services such as Azure Storage, Cosmos DB and Key Vault throttle with 429 and often `Retry-After`. Clients should slow down, not speed up.

### Common mistakes

- No timeout, so one slow dependency stops everything.
- Retrying instantly, in a tight loop, with no jitter.
- Retrying non-idempotent operations and creating duplicates.
- Retries at every layer of the stack, multiplying the load on a struggling service.
- A circuit breaker with no fallback and no alert, so the team never learns it opened.

### Key ideas

- Transient faults are normal in the cloud, so clients must expect them.
- Set a timeout on every call, based on measured latency.
- Retry only temporary errors, with exponential backoff and jitter, and honour `Retry-After`.
- Make retried operations idempotent and cap retries with a count and a deadline.
- A circuit breaker (closed, open, half-open) stops hammering a failing dependency; pair it with a fallback.
- Prefer the retry features of the SDKs and proven libraries to hand-written code.

### Key terms

- **Transient fault**: a short-lived error that usually goes away on its own.
- **Timeout**: the longest a caller waits for a response.
- **Exponential backoff**: increasing the wait between retries.
- **Jitter**: randomness added to waits so clients do not retry together.
- **Idempotent**: safe to run more than once with the same result.
- **Circuit breaker**: a guard that stops calls to a failing dependency.
- **Bulkhead**: separate resource pools per dependency, so one cannot exhaust all.

## Lesson 4: Chaos experiments with Azure Chaos Studio and AWS Fault Injection Service

Lessons 1 to 3 describe how a system should survive failure. This lesson is about checking, by causing failures on purpose in a controlled way. **Chaos engineering** means running experiments that inject faults into a system to learn whether it behaves as designed. After this lesson you will be able to write an experiment as a hypothesis, explain how Azure Chaos Studio and AWS Fault Injection Service (FIS) run one, and describe the safeguards that keep an experiment from becoming an outage.

### Why break things on purpose

Your failure mode table and your zone-redundant design are predictions. Predictions about complex systems are often wrong in small ways that matter: a health probe that is too slow, a secret that exists only in one region, a retry setting that makes things worse. You can discover these during a real outage, at the worst moment, or in an experiment you scheduled, with the right people present and a way to stop. The second is cheaper in every way. Chaos engineering does not mean recklessness. It is a controlled, scientific method.

### The experiment method

An experiment has four parts. First define the **steady state**: the normal, measurable behaviour of the service, such as "99.9 percent of checkouts succeed in under 2 seconds". If you cannot measure normal, you cannot tell whether the experiment hurt. Second, state a **hypothesis**: "If one web server in zone 1 is stopped, the steady state holds." Third, run the experiment, injecting the fault for a limited time while you watch the metrics. Fourth, compare. If the steady state held, your confidence is earned. If it did not, you have found a weakness to fix before a real failure finds it.

A chaos experiment is not a load test, which checks capacity, nor a penetration test, which checks security. It tests how the system copes when a part fails.

### How Azure Chaos Studio works

Azure Chaos Studio is Microsoft's managed service for this. Microsoft's current model is the **Workspace**: you connect a workspace to a scope (a subscription or resource group), it discovers the resources there and recommends **Scenarios**, which are prepared tests of real outage patterns such as a compute zone going down. After a run you get a report to compare with your own monitoring. Microsoft documents the older model, **Experiments (classic)**, as a legacy model it is replacing, and you will still meet it in existing environments.

In the classic model you build the experiment yourself. You onboard a resource as a **target**, enable the **capabilities** (faults) allowed on it, and then define an experiment of steps, branches and actions. Steps run one after another, branches within a step run in parallel, and an action injects a fault or waits. Faults come in two kinds. **Service-direct** faults act through the Azure management API with no software on the machine, for example shutting down a VM or failing over a SQL database. **Agent-based** faults run inside a VM through an installed agent, for example applying CPU or memory pressure or killing a process.

Whichever model you use, the experiment acts through an identity, and that identity must be granted permission on the targets. Give it only what the chosen faults need, following least privilege (module 14), because an over-powered chaos identity is itself a risk.

### How AWS Fault Injection Service works

In AWS FIS the blueprint is an **experiment template**. It contains **actions** (what FIS does, such as stopping EC2 instances), **targets** (which resources it does it to, chosen by ID, tag or count), an **IAM role** that FIS assumes to carry out the actions, and **stop conditions**. FIS does real things to real resources, which is why AWS recommends planning carefully and starting in pre-production. You are charged per minute that an action runs. An experiment is complete when all its actions have run, and while it runs you can follow its status. For the shop, a template might target one tagged web instance, stop it, and wait ten minutes before restarting it, while a stop condition watches the checkout error alarm.

### Safeguards: scope, stop conditions and observation

Three habits make experiments safe. First, keep the **scope** small: begin in a non-production environment, with one target and a short duration, and widen only when you are confident. Tag the resources that may be targeted, so a mistake in the template cannot reach anything else. Second, define a **stop condition**: a rule that ends the experiment early. In FIS you link a CloudWatch alarm, and if it fires, FIS stops the experiment. In both services you can also stop an experiment by hand. Decide before you start what level of harm ends it. Third, observe. Use the monitoring from modules 47 and 48 and have a dashboard open while the experiment runs. An experiment nobody watches teaches nothing.

Many mature teams do eventually run experiments in production, because only production has real traffic and real configuration. They do it with good monitoring, a tested abort and the agreement of the service owner, not as a first step.

### In practice

- A minimal FIS experiment template that stops one tagged instance for ten minutes and ends early if an alarm fires. The `COUNT(1)` selects one matching instance, and `PT10M` is an ISO 8601 duration meaning ten minutes, after which FIS starts the instance again:

```json
{
  "description": "Stop one web instance and check the site stays up",
  "targets": {
    "webInstances": {
      "resourceType": "aws:ec2:instance",
      "resourceTags": { "chaos-ready": "true" },
      "selectionMode": "COUNT(1)"
    }
  },
  "actions": {
    "stopOne": {
      "actionId": "aws:ec2:stop-instances",
      "parameters": { "startInstancesAfterDuration": "PT10M" },
      "targets": { "Instances": "webInstances" }
    }
  },
  "stopConditions": [
    { "source": "aws:cloudwatch:alarm", "value": "arn:aws:cloudwatch:eu-west-1:111122223333:alarm:checkout-errors-high" }
  ],
  "roleArn": "arn:aws:iam::111122223333:role/fis-experiment-role"
}
```

```bash
aws fis create-experiment-template --cli-input-json file://stop-web.json
aws fis start-experiment --experiment-template-id EXT123abc456def
aws fis stop-experiment --id EXP123abc456def
```

The first command registers the template from the file, the second runs it, and the third ends a running experiment by hand. The IDs shown are placeholders; the create command prints the real template ID. The account number and alarm name are examples.

- In Azure, open **Chaos Studio** in the portal and either create a Workspace and pick a Scenario such as a zone-down test, or, for classic experiments, enable a target with the fault capability you need, create the experiment and give its managed identity the required role on the target. Good first tests are a VM shutdown in one zone, or added network latency to a dependency.
- Record the result of every run: what you expected, what happened, how long recovery took and what you will fix.

### Common mistakes

- Running with no hypothesis, so nobody knows what "good" looks like.
- No stop condition or abort plan.
- Starting in production, at full scale, on the first try.
- Giving the experiment identity broad permissions.
- Running the experiment and never fixing what it exposed.

### Key ideas

- Chaos engineering tests predictions about failure by causing small, controlled failures.
- Each experiment has a steady state, a hypothesis, a fault and a comparison.
- Azure Chaos Studio uses Workspaces and Scenarios, with classic experiments as the older model; AWS FIS uses experiment templates of actions, targets, a role and stop conditions.
- Faults are either service-direct or, in Azure, agent-based inside the VM.
- Safety comes from small scope, stop conditions, least-privilege identities and live monitoring.
- An experiment is only worth running if you fix what it finds.

### Key terms

- **Chaos engineering**: running controlled fault experiments to test resilience.
- **Steady state**: the normal, measurable behaviour of the service.
- **Hypothesis**: the expected result the experiment tests.
- **Stop condition**: a rule that ends an experiment early.
- **Experiment template (FIS)**: the definition of actions, targets and safeguards.
- **Scenario (Chaos Studio)**: a prepared test of a real outage pattern.
- **Service-direct fault**: a fault applied through the cloud's management API.
- **Agent-based fault**: a fault applied inside a VM by an installed agent.

## Lesson 5: Running a game day

A chaos experiment tests software. A **game day** tests everything around it: the people, the alerts, the runbooks and the decisions. It is a planned session in which a team practises a failure together, as realistically as is safe. By the end of this lesson you will be able to plan a game day for a region outage, run it, and turn what you learn into fixes. Our example is the question leadership of Contoso Shop would ask: "If our primary region disappeared, would orders keep flowing?"

### Choosing a scenario and writing the plan

Pick one scenario that matters to the business and links back to your failure mode table from lesson 1. "The primary region is unavailable" is a good one. "Everything breaks" is not, because nobody can plan for it or learn from it. Then write a short plan before anyone touches a system. It states the **hypothesis** ("orders resume in the second region within 30 minutes with under 5 minutes of data lost"), the scope, the date and time window, who takes which role, how success is measured and the **abort criteria**, the conditions under which the exercise stops because real customers are being hurt.

Choose a quiet window, and tell the people who need to know: support, the on-call team and stakeholders. A game day is announced. Testing the team without warning is a different and riskier exercise.

### Roles

Use the roles from module 68. An **incident commander** directs the response. Responders investigate and fix. A communications lead handles updates. A **scribe** records everything with timestamps. A game day adds two roles: a **facilitator**, who injects the failure and watches the clock, and **observers**, who fix nothing and only note what they see. Keeping the facilitator and observers separate from the responders is what keeps the exercise honest, because the responders can then behave as they would in a real incident.

### Running it like a real incident

On the day, the facilitator injects the failure. For the region outage that might mean disabling the primary origin in the front door and blocking the primary database endpoint. The responders must then find out what is wrong from their monitoring and alerts, not from being told. They follow the runbooks, make real decisions and communicate as they would at 3 a.m. The facilitator does not coach, unless an abort is needed.

What the team checks during a region outage is specific. Does traffic move to the second region, through Azure Front Door or Traffic Manager, or AWS Route 53 health checks? Is the database promoted or failed over, and how much data was lost compared with the RPO? Are the secrets, container images and configuration the application needs also present in the second region? Are DNS and certificates correct there? A common discovery is that the second region has the servers but not the secrets, or that the failover works and nobody remembers how to fail back.

### The debrief is the real output

The exercise ends when service is restored or the abort criteria are met, but the learning starts afterwards. Hold a **debrief** within a few days, run as a blameless review in the style of module 68: the question is never "who made a mistake" but "what in our system made that mistake easy". Walk through the timeline. What went as expected? What surprised us? What was slow? Which runbook step was wrong or missing? Convert each finding into a tracked action with an owner and a date, then update the runbooks and the failure mode table.

A good game day also tests more than the technology. Does the on-call phone actually ring? Does the commander know where the runbook is? Can the communications lead write a customer message without a template? These are the gaps a software-only experiment never shows, and they are the reason to involve real people instead of running a script. Also decide in advance who may call an abort, and make sure everyone knows that person's name, so a worried responder never has to guess. Keep the session honest by timing it: note how long it took to notice the failure, to decide on failover and to finish, and compare those numbers with your RTO.

Finally, repeat. A passed game day does not stay valid: systems change, people join and leave, and runbooks go stale. Schedule game days on a regular rhythm and run again any that failed once the fixes are in.

### In practice

- A one-page game day plan for the region outage:

```text
Scenario: West Europe region unavailable
Hypothesis: Orders resume in North Europe within 30 minutes with under 5 minutes of data loss
Window: Thursday 10:00 to 12:00, off-peak, announced to support and leadership
Roles: Commander - Sam, Comms - Priya, Scribe - Lee, Facilitator - Alex
Failure injected: Disable the primary Front Door origin and block the primary database endpoint
Abort if: Real checkout errors rise above 1% or any customer data is at risk
Measure: Time to detect, time to failover, time to full service, data lost
```

The names are examples. The measures at the bottom are what turn the day into numbers you can compare with the RTO and RPO.

- Keep a timeline in a shared document, with the time of each event: failure injected, alert fired, first responder acknowledged, failover started, service restored. The differences between these times are your real detection and recovery times.
- After the debrief, log each fix as a ticket and schedule the follow-up test.

### Common mistakes

- A game day that is really a demo, with scripted steps everyone has rehearsed.
- Fixing problems silently during the session instead of recording them.
- A debrief that assigns blame or ends with no owned actions.
- Never testing the restore side, only the failover.
- Running it once and treating the system as proven forever.

### Key ideas

- A game day tests people, process and systems together, with one clear scenario.
- Write a plan first: hypothesis, window, roles, measures and abort criteria.
- Announce it, and keep facilitator and observers separate from the responders.
- Run it like a real incident and record every step with a time.
- For a region outage check traffic, data, secrets, images, DNS and certificates in the second region.
- The blameless debrief and its tracked actions are the main output, and the exercise must be repeated.

### Key terms

- **Game day**: a planned exercise that simulates a failure to test people, process and systems.
- **Hypothesis**: the expected outcome that the exercise tests.
- **Abort criteria**: the conditions that end an exercise early.
- **Facilitator**: the person who injects the failure and runs the clock.
- **Scribe**: the person who records the timeline.
- **Debrief**: the blameless review that turns findings into actions.

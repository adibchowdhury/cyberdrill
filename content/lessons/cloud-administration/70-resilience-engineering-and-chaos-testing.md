# Module 70: Resilience Engineering and Chaos Testing

Module 46 covered disaster recovery plans and module 69 covered designing for reliability. This module is about proving it. A design that has never been broken on purpose is a hope, not a fact. You will learn to find the ways a system can fail, choose between zonal and zone-redundant services, write client code that survives transient faults, run controlled failure experiments with Azure Chaos Studio and AWS Fault Injection Service, and run a game day with a team. The aim is simple: find the weakness on a Tuesday afternoon with everyone watching, not at 3 a.m. with nobody ready.

## Lesson 1: Failure mode analysis

A **failure mode** is a specific way a component can stop working or misbehave. Failure mode analysis is the habit of listing them before they happen, so you can decide which ones to design around.

### Key ideas
- Start from a **dependency map**. Draw the request path of one important user action (for example "place an order") and list every component it touches: DNS, front door, web tier, API, database, queue, identity provider, secrets store, third-party payment service.
- For each component ask: **how can it fail** (down, slow, wrong answers, full, throttled), **how would we notice**, **what is the effect** on the user, and **what do we do about it**. Teams sometimes record this in a table called an FMEA (failure mode and effects analysis) and rank each row by likelihood, impact and how hard it is to detect.
- A **single point of failure** is a component with no spare, where its failure stops the whole service. One VM, one database instance, one certificate, one person who knows the password: all of these count.
- **Blast radius** is how much of the service one failure takes down. Smaller blast radius comes from separating things: several zones, several subscriptions or accounts, several small clusters instead of one large one.
- Failures are rarely clean. **Slow** is often worse than **down**, because callers wait, threads pile up and the slowness spreads. Also consider **partial** failure (one zone, one region, one dependency) and **gray** failure (a node that passes its health check but gives bad answers).
- Tie the analysis to your targets from module 46: **RTO** (how long you can be down) and **RPO** (how much data you can lose). A failure that would break an RTO needs a mitigation. One that would not may be an acceptable risk, as long as someone wrote that decision down.
- A **pre-mortem** is a useful exercise: "It is six months from now and this service had a major outage. What happened?" It surfaces failure modes that a component-by-component review misses, such as expired credentials or a quota nobody watched.

### In practice
- A small failure mode table for the order system:

```text
Component        Failure             Effect                  Detect          Mitigation
Order API (VMs)  one zone down       half capacity           health probe    zone-redundant scale set
SQL database     primary unavailable writes fail              availability    zone-redundant tier, failover test
Payment partner  slow responses      checkout hangs          latency alert   timeout, circuit breaker
Key Vault        throttled           app cannot start        429 count       cache secrets, retry
TLS certificate  expires             all HTTPS fails         expiry alert    auto-renewal, runbook
```

- Find single points of failure quickly by listing resources and looking for count of one:

```bash
az vm list --query "[].{name:name, zones:zones, avset:availabilitySet.id}" -o table
```

- Check what the platform already protects you from, then record what it does not. Provider SLAs and the Azure Architecture Center or AWS Well-Architected reliability guidance give per-service detail.

### Common mistakes
- Analysing only your own servers and forgetting identity, DNS, certificates, quotas and third-party services.
- Treating "down" as the only failure and ignoring slow or partly working.
- Writing the table once and never updating it after the architecture changes.
- Mitigating every row equally instead of ranking by impact on users.
- Assuming that two instances means no single point of failure when both sit in one zone or share one database.

### Key terms
- **Failure mode**: a specific way a component can fail.
- **Single point of failure**: a component whose failure stops the service.
- **Blast radius**: how much a single failure affects.
- **FMEA**: a table listing failure modes, their effects and how to handle them.

## Lesson 2: Zone-redundant versus zonal services

Module 4 introduced regions and availability zones. This lesson is about the practical choice you make on each resource, because providers offer the same service in different resilience shapes.

### Key ideas
- A **zonal** resource is pinned to one availability zone that you choose. A virtual machine in Azure zone 1, or an AWS EC2 instance or EBS volume in one Availability Zone, is zonal. If that zone fails, the resource is gone until the zone returns. Resilience comes from running copies in other zones yourself.
- A **zone-redundant** resource is spread across zones by the platform, which handles replication and failover. Azure zone-redundant storage (ZRS), zone-redundant Standard Load Balancer and public IP, and the zone-redundant options of Azure SQL Database and several other services work this way. On AWS, S3 Standard stores data across several zones, an Application Load Balancer can span subnets in several zones, and RDS **Multi-AZ** keeps a standby in another zone.
- A **regional** or **non-zonal** resource is one where you did not pick a zone, and the platform places it. You do not control which zone it lands in, and it may or may not survive a zone failure. Do not assume it does.
- Zone redundancy usually costs more or needs a specific tier or SKU (for example, App Service zone redundancy needs a supported plan size and several instances, and some zone-redundant database tiers cost extra). Check the current documentation for each service, because support differs by service, tier and region.
- Zone redundancy protects against **a zone failing**. It does not protect against a whole **region** failing, against a bad deployment, against deleted or corrupted data, or against a misconfiguration that you replicate everywhere. Those need regions, backups and change control.
- Zonal services need **capacity design**. If you run three zones and one fails, the remaining two must carry the load. Size for N+1 across zones, and let autoscaling (module 23) add instances.
- Data tier choices matter most. Compare **ZRS** (copies in three zones of one region), **GRS** (a second region, asynchronous), and **GZRS** (three zones plus a second region). See module 40 for the details.

### In practice
- Deploy a VM into a specific zone, then a scale set across three:

```bash
az vm create --resource-group rg-prod --name vm-web-1 \
  --image Ubuntu2204 --zone 1 --admin-username azureuser --generate-ssh-keys

az vmss create --resource-group rg-prod --name vmss-web \
  --image Ubuntu2204 --zones 1 2 3 --instance-count 3 \
  --admin-username azureuser --generate-ssh-keys
```

- Check how a storage account is replicated:

```bash
az storage account show --name stcontosoprod --resource-group rg-prod \
  --query sku.name -o tsv
```

A result such as `Standard_ZRS` means zone-redundant. `Standard_LRS` means three copies in one datacenter, which is not zone-safe.

- On AWS, list where instances run:

```bash
aws ec2 describe-instances \
  --query "Reservations[].Instances[].[InstanceId,Placement.AvailabilityZone]" --output table
```

- Put a zone-redundant front end over zonal back ends: a load balancer with a health probe that stops sending traffic to a dead zone (module 34).

### Common mistakes
- Putting two VMs in the same zone and calling it highly available.
- Assuming "regional" means zone-redundant.
- Paying for zone-redundant compute but leaving the database on a single-zone tier.
- Not sizing for the loss of a zone, so the survivors collapse under the full load.
- Believing zone redundancy covers region loss or data corruption.

### Key terms
- **Zonal**: pinned to one availability zone.
- **Zone-redundant**: spread across zones by the platform.
- **Non-zonal**: placed by the platform in an unspecified zone.
- **ZRS**: storage replicated across three zones in one region.

## Lesson 3: Retry, timeout and circuit-breaker patterns

Cloud services have **transient faults**: a brief throttle, a dropped connection, a node restart, a failover that takes thirty seconds. Well-written clients expect them. These patterns are described in the Azure Architecture Center and the AWS Builders' Library.

### Key ideas
- **Timeouts** come first. Every call to another system needs a limit. Without one, a slow dependency holds your threads or connections forever and the slowness spreads upstream. Set a timeout a little above the normal worst-case latency, not "infinite" and not "60 seconds" by habit.
- **Retry** repeats a failed call, but only for faults likely to be temporary: timeouts, connection resets, HTTP 429 (too many requests) and 503. Do not retry errors that will never succeed, such as 400, 401 or 404.
- Use **exponential backoff with jitter**: wait 1 second, then 2, then 4, with a random amount added. Without jitter, thousands of clients retry at the same instant and hammer a recovering service (a "retry storm"). If a response carries a `Retry-After` header, honour it.
- Retries must be **safe**. Retrying a payment charge can charge twice. Make operations **idempotent** (the same request run twice has the same effect as once), for example with an idempotency key, or only retry reads.
- Limit retries with a **budget**: a small maximum count and an overall deadline. Retrying at every layer multiplies: three retries at each of three layers is 27 calls for one user request.
- A **circuit breaker** stops calling a dependency that keeps failing. In the **closed** state calls pass through and failures are counted. After too many failures it moves to **open**, and calls fail immediately, giving the dependency room to recover. After a wait it goes **half-open** and lets a few trial calls through. If they succeed it closes again.
- Combine with a **fallback**: a cached value, a default, or a friendly "try again soon" message. A **bulkhead** goes further and gives each dependency its own pool of threads or connections, so one slow dependency cannot use them all.
- Do not write this from scratch if you can avoid it. Azure SDKs and AWS SDKs have built-in retry policies you can configure, and libraries such as Polly (.NET) and resilience4j (Java) provide retries and circuit breakers.

### In practice
- Configure the AWS CLI and SDK retry mode and attempts:

```bash
aws configure set retry_mode standard
aws configure set max_attempts 5
```

- A hand-written retry with backoff and jitter in a shell script, for an admin task that calls an API:

```bash
for attempt in 1 2 3 4 5; do
  if curl --fail --max-time 10 https://api.contoso.example/health; then
    break
  fi
  sleep $(( (2 ** attempt) + RANDOM % 3 ))
done
```

- Look for retry storms in metrics: a spike in request count with a flat success count, and rising 429 responses. Alert on both (module 48).
- Check that platform services cooperate. Azure Storage, Cosmos DB and Key Vault throttle with 429 and `Retry-After`. Clients should slow down, not speed up.

### Common mistakes
- No timeout, so one slow dependency stops everything.
- Retrying instantly, in a tight loop, with no jitter.
- Retrying non-idempotent operations and creating duplicates.
- Retries at every layer of the stack, multiplying the load on a struggling service.
- A circuit breaker with no fallback and no alert, so the team never learns it opened.

### Key terms
- **Transient fault**: a short-lived error that usually goes away on its own.
- **Exponential backoff**: increasing the wait between retries.
- **Idempotent**: safe to run more than once with the same result.
- **Circuit breaker**: a guard that stops calls to a failing dependency.

## Lesson 4: Chaos experiments with Azure Chaos Studio and AWS Fault Injection Service

**Chaos engineering** means running controlled experiments that inject faults into a system to learn whether it behaves as designed. Both providers offer a managed service for this.

### Key ideas
- The method is scientific. First define the **steady state**: the normal measurable behaviour, such as "99.9% of checkouts succeed in under 2 seconds". Then form a **hypothesis**: "If one web zone fails, the steady state holds". Run the experiment and compare. If the hypothesis fails, you found a weakness to fix.
- **Azure Chaos Studio** runs **experiments**. You first **onboard** a resource as a **target** and enable the **capabilities** (faults) you allow. An experiment contains steps, branches and actions that apply faults for a set duration. **Service-direct** faults act through the Azure control plane (for example shutting down a VM, or failing over a Cosmos DB account). **Agent-based** faults run inside a VM with the Chaos agent (for example CPU or memory pressure, or stopping a process).
- The experiment runs as a **managed identity** that needs permissions on the targets. Give it only what the chosen faults need, in line with least privilege (module 14).
- **AWS Fault Injection Service (FIS)** uses **experiment templates** made of **actions** (such as `aws:ec2:stop-instances` or `aws:ec2:terminate-instances`), **targets** (chosen by resource tags, IDs or a count), an **IAM role** and **stop conditions**.
- **Stop conditions** are the safety net. In FIS you link a CloudWatch alarm, and if it goes into alarm the experiment stops. In both services you can also stop an experiment by hand. Always define when an experiment must end early.
- Start small and safe: a **non-production** environment first, one target, a short duration, then widen. Run in production only when you have good monitoring, a tested abort and the agreement of the service owner. Many mature teams do, because production has the real traffic and the real configuration.
- Observe with the monitoring from module 47 and 48. An experiment with no dashboard watching it teaches nothing.
- Chaos experiments are **not** load tests or security tests. They test how the system copes when a part fails.

### In practice
- A minimal FIS experiment template that stops one tagged instance for ten minutes, and ends early if an alarm fires:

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

- In Azure, open **Chaos Studio** in the portal, choose **Targets**, enable the VM (or other resource) with the fault capability you need, create an experiment, assign its managed identity the needed role on the target, and start it. Typical first experiments are a VM shutdown in one zone, or network latency to a dependency.
- Tag resources that are allowed to be targeted (for example `chaos-ready=true`) so experiments cannot touch anything else by accident.
- Record the result: what you expected, what happened, how long recovery took and what you will fix.

### Common mistakes
- Running with no hypothesis, so nobody knows what "good" looks like.
- No stop condition or abort plan.
- Starting in production, at full scale, on the first try.
- Giving the experiment identity broad permissions.
- Running the experiment and never fixing what it exposed.

### Key terms
- **Chaos engineering**: running controlled fault experiments to test resilience.
- **Steady state**: the normal, measurable behaviour of the service.
- **Stop condition**: a rule that ends an experiment early.
- **Experiment template (FIS)**: the definition of actions, targets and safeguards.

## Lesson 5: Running a game day

A **game day** is a planned session where a team practises failure together, with people and processes in the loop, not only software. Where chaos experiments test the system, a game day tests the whole response.

### Key ideas
- Pick a **scenario** that matters to the business and links to your failure mode table: "the primary region is unavailable", "the database primary fails", "an expired certificate takes down sign-in". Choose one scenario per session.
- Write a short **plan** beforehand: the hypothesis, the scope, the date and time window, the people and their roles, the success measures (for example "failover completes inside the 30-minute RTO"), and the **abort criteria** that end the exercise if real customers are hurt.
- Assign roles as in module 68: an **incident commander**, responders, a communications lead and a **scribe**. Add a **facilitator** who injects the failure and watches the clock, and **observers** who do not fix anything but note what happens.
- Tell the people who need to know: support, the on-call team and stakeholders. A game day is announced. An unannounced test is a different exercise with more risk.
- **Run it** like a real incident. Inject the failure, let responders find it through their monitoring and alerts, follow the runbooks, and make the real decisions. Do not coach them while it runs, unless an abort is needed. Record every step with a timestamp.
- For a **region outage**, typical checks are: does traffic move to the second region (Azure Front Door or Traffic Manager, or Route 53 health checks), is the database promoted or failed over, are secrets, container images and configuration available in the second region, is DNS and certificate handling right, and how much data was lost compared with the RPO?
- The **debrief** is the main output. Hold a blameless review within a few days (module 68): what went as expected, what surprised us, what was slow, which runbook step was wrong. Turn findings into tracked actions with owners and dates.
- Repeat. A passed game day does not stay valid. Systems and people change, so schedule game days regularly and re-run the ones that failed.

### In practice
- A one-page game day plan:

```text
Scenario: West Europe region unavailable
Hypothesis: Orders resume in North Europe within 30 minutes with under 5 minutes of data loss
Window: Thursday 10:00 to 12:00, off-peak, announced to support and leadership
Roles: Commander - Sam, Comms - Priya, Scribe - Lee, Facilitator - Alex
Failure injected: Disable the primary Front Door origin and block the primary database endpoint
Abort if: Real checkout errors rise above 1% or any customer data is at risk
Measure: Time to detect, time to failover, time to full service, data lost
```

- Keep a timeline in a shared document, with the time of each event: failure injected, alert fired, first responder acknowledged, failover started, service restored.
- After the debrief, update the runbooks and the failure mode table, and log each fix as a ticket.

### Common mistakes
- A game day that is really a demo, with scripted steps everyone has rehearsed.
- Fixing problems silently during the session instead of recording them.
- A debrief that assigns blame or ends with no owned actions.
- Never testing the restore side, only the failover.
- Running it once and treating the system as proven forever.

### Key terms
- **Game day**: a planned exercise that simulates a failure to test people, process and systems.
- **Hypothesis**: the expected outcome that the exercise tests.
- **Abort criteria**: the conditions that end an exercise early.
- **Debrief**: the blameless review that turns findings into actions.

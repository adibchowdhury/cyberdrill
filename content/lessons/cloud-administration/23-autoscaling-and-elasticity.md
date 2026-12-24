# Module 23: Autoscaling and Elasticity

A shop that needs ten servers on sale day and two the rest of the year should not pay for ten all year. Elasticity is the cloud answer: capacity follows demand, up when traffic rises and down when it falls. This module covers the two ways to add capacity, how autoscale rules read metrics, how schedules and cool-down stop the system from overreacting, how it looks in Azure scale sets and AWS Auto Scaling groups, and how to test a policy before real traffic does. One example runs through all five lessons: an online shop called Contoso Shop, with a web tier in a scale set called `vmss-shop-web`.

## Lesson 1: Scaling up versus scaling out

Contoso Shop runs its website on one virtual machine. In normal weeks the VM is comfortable. On the first day of the summer sale it is not: pages slow down, the CPU sits near 100 percent and customers give up. The team has to add capacity, and before anyone writes an automatic rule they must decide what the rule will change. There are two ways to add capacity, and only one of them suits automation.

### Scaling up: a bigger machine

**Scaling up**, also called vertical scaling, means moving the workload to a larger VM size: more virtual CPUs (vCPUs) and more memory in the same single machine. It is the easiest idea to grasp, because nothing about the application changes. The shop is simply running on stronger hardware.

It has three limits. First, changing a VM's size usually means a restart, so the website is down for a short time while it happens, which is a poor fit for a sudden spike. Second, every size has a ceiling: eventually there is no bigger VM to move to. Third, one bigger VM is still one VM. If it fails, the whole shop goes with it, which is the single point of failure problem you met in Module 22.

### Scaling out: more machines

**Scaling out**, or horizontal scaling, means adding more VMs of the same size and putting a load balancer in front of them. The load balancer is a service that receives each customer request and passes it to one of the machines. Ten small servers can serve what one very large one cannot, and if one dies the others carry on. The ceiling is your account's quota, not the biggest machine the provider makes. Scaling in is the reverse: removing machines when demand falls.

Scaling out has a requirement. Any instance must be able to serve any request, which is called being **stateless**. Imagine a customer adds shoes to a basket and the basket is stored in memory on instance 1. The next click is sent to instance 2, which knows nothing about the basket, and the shoes vanish. A scalable design keeps shared data outside the instances, in a database, a cache or a storage service (Module 44), so every instance sees the same basket. This is the most common reason an application cannot simply be autoscaled.

### Scalability and elasticity

People mix up two words. **Scalability** is the ability to handle more load by adding resources, whether you add them by hand or not. **Elasticity** is stronger: capacity is added and removed automatically as demand changes, so you pay for what you use. Autoscaling is how a cloud gives you elasticity, and the rest of this module concerns scaling out and in, because that is what can be automated safely. Notice what elasticity does to the bill: the shop pays for two servers on an ordinary Tuesday and for ten on sale day, and nothing in between has to be bought, installed or sold on afterwards. The same goes for the work of the people running it, who change a number and not a rack of equipment.

### Choosing the metric

An autoscale rule watches a **metric**, a number that the platform measures, such as CPU use. The metric must move when the real bottleneck is reached. CPU suits applications whose work is computing, such as rendering pages. Memory suits applications that hold large amounts of data in RAM. For a shop whose individual requests are cheap but very numerous, the number of requests per instance, or the length of a queue of waiting work, tells the truth sooner than CPU does. A metric that does not change with load gives a rule that never fires, and the team discovers this on sale day.

### Why the design comes before the rule

Teams often try to autoscale an application that was never built for it, and are surprised when adding servers does not help. If every request waits on one overloaded database, ten web servers simply form a longer queue in front of it. So before writing a rule, ask where the bottleneck is. Web servers can be added in numbers. A database is usually scaled differently, with a larger size, read copies or caching (Module 44). Autoscale fixes the layer you point it at, and no other.

### Limits that surprise people

Two facts decide how much autoscale can help. The first is boot time. A new instance takes minutes to be created, start, install or load the application and pass its health check, so autoscale reacts to load that has already arrived. It cannot save you from a spike that arrives faster than instances can start, which is why schedules (Lesson 3) exist. The second is quota. Azure enforces vCPU quotas for each subscription in each region, at two levels: a total regional vCPU quota and a quota for each VM family, such as the D-series. A request must fit under both. A rule that asks for more capacity than the quota allows simply fails to scale, and it does so exactly when you need it. Check the quota, and ask for an increase, well before a big event.

### In practice

To scale up by hand in Azure, first list the sizes the VM can move to, then resize it. The VM restarts:

```bash
az vm list-vm-resize-options --resource-group rg-prod-shop --name vm-shop-web-01 --output table
az vm resize --resource-group rg-prod-shop --name vm-shop-web-01 --size Standard_D4s_v5
```

To scale out by hand in a scale set (a group of identical VMs, Module 22), change the instance count:

```bash
az vmss scale --resource-group rg-prod-shop --name vmss-shop-web --new-capacity 5
```

Before an event, check how much of each vCPU quota you have used. The query shows the name, current use and limit of every quota in the region:

```bash
az vm list-usage --location westeurope \
  --query "[].{name:name.localizedValue,used:currentValue,limit:limit}" --output table
```

Look at the total regional vCPU line and the line for your VM family. If `used` is close to `limit`, request a higher quota before the sale.

### Common mistakes

- Scaling up to fix a traffic spike, then crashing anyway because one server is still one server.
- Scaling out an app that keeps user sessions or files on the instance itself, so users lose their cart when a request lands on another instance.
- Picking a metric that does not reflect the real bottleneck.
- Forgetting the quota, so the scale-out request is refused at the worst moment.
- Expecting autoscale to catch a sudden spike that arrives faster than instances can boot.

### Key ideas

- Scaling up means a bigger VM and usually a restart; scaling out means more VMs behind a load balancer.
- Scaling out needs stateless instances, with shared data kept in a database, cache or storage service.
- Elasticity is automatic scaling out and in with demand, so you pay for what you use.
- The metric must reflect the real bottleneck, and boot time and quota limit what autoscale can do.

### Key terms

- **Scaling up (vertical)**: moving to a larger VM size.
- **Scaling out (horizontal)**: adding more instances.
- **Elasticity**: capacity that grows and shrinks automatically with demand.
- **Stateless**: an instance that holds no data other instances need.

## Lesson 2: Autoscale rules and metrics

Contoso Shop now runs in a scale set with several identical web servers. Setting the instance count by hand, at three in the morning during a sale, is not a plan. The team wants the scale set to add servers when the shop is busy and remove them when it is quiet. In Azure, a **rule** does this: it says "when this number crosses this line, add or remove this many instances". Getting the numbers right is the whole skill.

### The pieces of an Azure autoscale setting

Azure autoscale belongs to Azure Monitor, the platform's monitoring service. A resource that can be scaled, such as a scale set or an App Service plan, has a single **autoscale setting**. The setting contains one or more **profiles**, and each profile defines three instance counts. The **minimum** is the fewest instances autoscale will ever leave running, and it keeps the shop redundant at night. The **maximum** caps the bill. The **default** matters in one case: if autoscale cannot read the metric, and the current count is below the default, it scales out to the default so that the service stays available. Pick a count you would be happy to run with no information.

A profile then holds **rules**. Each rule has a metric, a time window, a statistic (usually the average), a comparison and a threshold, and an action: raise or lower the instance count by a number or a percentage, or set it to a fixed value. For example: "if the average CPU across instances over the last 10 minutes is above 70 percent, add 2 instances."

### Always create rules in pairs

A scale-out rule on its own makes the group grow and never shrink, so you keep paying for sale-day capacity in February. Always write a **scale-out** rule and a **scale-in** rule together. When there are several rules, Azure evaluates them in a way worth knowing: it scales out if any scale-out rule is met, but it scales in only when all the scale-in rules are met. That protects you from removing capacity while one resource, say memory, is still under pressure. It also means that if you scale out on CPU and memory, you should scale in on both.

### Thresholds, windows and flapping

The gap between the two thresholds is important. Suppose the shop scales out above 70 percent CPU and in below 60 percent. With four instances at 72 percent, autoscale adds two, giving six, and the load is spread so each instance now sits at about 48 percent. That is below 60, so autoscale removes one, and load rises again, and the cycle repeats. This back-and-forth is called **flapping**, and it wastes money and causes needless instance starts and stops. Azure's autoscale engine checks each pending scale-in before it acts. If the scale-in would trigger a scale-out straight away, the engine may skip it and look again on the next run, or remove fewer instances than the rule says, and it writes a flapping entry to the activity log. It does not hold back scale-out, so availability comes first. A better design avoids the situation in the first place. A common pattern is to scale out at 70 percent and in below 30 percent, and to think about what the metric will be after the change, not before it.

The **time window** smooths the number. Averaging CPU over 10 minutes ignores a 30-second burst; a window of one minute reacts fast but fires often. Longer windows suit scale in, because you want to be sure the quiet is real. As a rule, scale out in larger steps than you scale in: adding two instances and removing one is a safe default, because running short of capacity costs customers and running over costs a little money.

### Which metrics need extra setup

Host-level metrics, such as CPU percentage, are measured by Azure from outside the VM and need nothing installed. Metrics from inside the operating system, such as memory use, need a monitoring agent or diagnostics extension on each instance to collect them (Module 47). If you write a rule on a guest metric that nobody collects, it never has any data to act on. When a rule seems not to fire, check first that the metric exists for your instances and has recent values, and only then suspect the threshold. Remember too that Azure works out thresholds per instance, as the average across the set, so ten instances averaging 40 percent do not trip a 70 percent rule even if one instance is at 100.

### The AWS way

An AWS Auto Scaling group has a minimum, a maximum and a **desired capacity**, the number it is trying to run right now. Instead of writing paired rules you often use **target tracking**: choose a metric and a target value, such as average CPU of 50 percent, and AWS adds or removes instances to hold the metric near it. It handles both directions and creates the alarms itself. **Step scaling** is closer to Azure rules, with bands of thresholds and different step sizes for each.

{{visual:autoscale-scale-out-in}}

In the diagram, follow the instance count against the load line: it rises when the metric crosses the scale-out threshold, holds while the new instances start, and falls only after load has stayed below the scale-in threshold.

### In practice

Create the autoscale setting for the shop's scale set, with a minimum of two, a maximum of ten and a default of two:

```bash
az monitor autoscale create --resource-group rg-prod-shop \
  --resource vmss-shop-web --resource-type Microsoft.Compute/virtualMachineScaleSets \
  --name autoscale-shop-web --min-count 2 --max-count 10 --count 2
```

Then add the pair of rules. The first adds two instances when average CPU over 10 minutes is above 70 percent. The second removes one when it is below 30 percent:

```bash
az monitor autoscale rule create --resource-group rg-prod-shop \
  --autoscale-name autoscale-shop-web \
  --condition "Percentage CPU > 70 avg 10m" --scale out 2

az monitor autoscale rule create --resource-group rg-prod-shop \
  --autoscale-name autoscale-shop-web \
  --condition "Percentage CPU < 30 avg 10m" --scale in 1
```

For AWS target tracking, save this as `cpu50.json`, which says "keep average CPU of the group near 50":

```json
{
  "PredefinedMetricSpecification": { "PredefinedMetricType": "ASGAverageCPUUtilization" },
  "TargetValue": 50.0
}
```

```bash
aws autoscaling put-scaling-policy --auto-scaling-group-name asg-shop-web \
  --policy-name cpu-50 --policy-type TargetTrackingScaling \
  --target-tracking-configuration file://cpu50.json
```

### Common mistakes

- Creating a scale-out rule with no scale-in rule.
- Setting thresholds so close together that the group flaps.
- Setting the minimum to one, which removes the redundancy from Module 22.
- Leaving the maximum very high, so a bug or an attack runs up a large bill.
- Using a metric from the guest operating system without installing the agent that collects it.

### Key ideas

- An autoscale setting holds profiles with a minimum, maximum and default count, and rules inside each profile.
- Write scale-out and scale-in rules in pairs: any scale-out rule can fire, but scale in needs all scale-in rules to agree.
- Keep a wide gap between thresholds, and think about the metric after the change, to avoid flapping.
- Scale out in larger steps than you scale in, and cap the maximum.
- AWS target tracking holds a metric near a target value instead of using paired rules.

### Key terms

- **Autoscale setting**: the Azure Monitor object that holds profiles and rules for one resource.
- **Autoscale rule**: a metric condition and the scaling action it triggers.
- **Flapping**: repeated scale-out and scale-in caused by thresholds that are too close.
- **Target tracking**: an AWS policy that adjusts capacity to keep a metric near a target value.

## Lesson 3: Schedules and cool-down periods

Contoso Shop's sale starts at 09:00 every Monday, when thousands of customers arrive within minutes. A metric rule that waits for CPU to climb will react late, because new instances need minutes to start. Meanwhile an overeager rule can do the opposite damage and add far too many instances because it measured the load before the earlier ones arrived. Two tools handle this. Schedules prepare for load you already know about, and a cool-down stops the system from overreacting.

### What a cool-down does

A **cool-down** is a pause after a scaling action, during which the same rule may not act again. It exists because scaling is not instant. Suppose a rule adds two instances at 09:02 because CPU is at 85 percent. For the next several minutes those two instances are starting, and the metric still shows 85 percent because they are not yet serving traffic. Without a cool-down, the rule fires again at 09:03 and 09:04, and the shop ends up with eight extra instances when two were enough. A cool-down gives the new capacity time to take its share, so that the next decision is based on the new reality.

In Azure the cool-down is set on each rule, in minutes, and Azure checks every rule's cool-down independently. The portal and the CLI default to 5 minutes. A good value is longer than the time a new instance needs to boot, start the application and pass its health probe. Measure that time once, by creating an instance and timing it, instead of guessing, and add a margin. Scale in more slowly than you scale out: give the scale-in rule a longer cool-down, such as 15 minutes, so that a short dip in traffic does not remove capacity that must be rebuilt a few minutes later. Removing an instance is quick, but bringing one back takes the full boot time, which is why the two directions deserve different caution.

### Scheduled profiles

A **scheduled profile** changes the limits at set times. You use it when demand is predictable. A shop that knows its sale starts on Monday at 09:00 can raise the minimum instance count to 6 at 08:30, so the capacity is already running when customers arrive, and lower it to 2 again on Monday evening. A profile can recur weekly on chosen days or apply to a fixed date range, such as a Black Friday weekend, and it has a time zone, which you must set deliberately: a schedule written in the wrong zone puts the peak before the capacity.

Schedules and metric rules cooperate. The schedule sets the floor and the ceiling for that period, and the metric rules adjust the count between them. Do not drop the metric rules because you have a schedule. A schedule helps only with load you can predict, and the metric rules remain the safety net for the Monday when twice as many customers appear as forecast.

### The AWS equivalents

AWS has the same ideas under other names. **Scheduled actions** set a group's minimum, maximum or desired capacity at a time given as a cron expression, a compact text pattern for dates and times, evaluated in UTC unless you choose a time zone. The **default cooldown** is 300 seconds, and applies to simple scaling policies; AWS recommends target tracking or step scaling instead of simple scaling, and these two do not use the cooldown. They use **instance warmup** instead, which AWS recommends you set because it is not enabled by default. Instance warmup tells those policies to leave a new instance's metrics out of the average until it has had time to start, so that its early, lightly loaded readings do not hide how busy the rest are. AWS also offers **predictive scaling**, which studies the group's past patterns and scales ahead of the load without you writing a schedule.

### Putting it together for the sale

For Contoso Shop the design is therefore: a default profile with minimum 2 and maximum 10; a scheduled profile for Monday morning that raises the minimum to 6 and the maximum to 20; scale-out and scale-in rules in both profiles; a 5-minute cool-down on scale out and 15 minutes on scale in. The quota must allow 20 instances. Each part has a job, and removing any one of them leaves a gap: without the schedule the shop is late to the peak, without the metric rules it cannot cope with a bigger crowd, and without the cool-downs it either overshoots or sheds capacity too early. Afterwards compare what happened with what you planned, and adjust the schedule's numbers for the next sale.

### In practice

Set the cool-down on an Azure rule when you create it. Here, scale in waits 15 minutes between actions:

```bash
az monitor autoscale rule create --resource-group rg-prod-shop \
  --autoscale-name autoscale-shop-web \
  --condition "Percentage CPU < 30 avg 10m" --scale in 1 --cooldown 15
```

View the setting, including its profiles and rules, to check what is actually configured:

```bash
az monitor autoscale show --resource-group rg-prod-shop --name autoscale-shop-web --output json
```

In AWS, raise the minimum every day at 07:00 UTC, before the morning peak. The `--recurrence` text is a cron expression meaning "minute 0, hour 7, every day":

```bash
aws autoscaling put-scheduled-update-group-action --auto-scaling-group-name asg-shop-web \
  --scheduled-action-name morning-peak --recurrence "0 7 * * *" \
  --min-size 4 --max-size 12 --desired-capacity 4
```

### Common mistakes

- Setting no cool-down, or one shorter than the boot time of an instance.
- Using the same short cool-down for scale-in as for scale-out, so capacity drops during a brief lull and has to be rebuilt.
- Writing a schedule in the wrong time zone, so the peak arrives before the capacity does.
- Relying only on a schedule and having no metric rules when traffic differs from the forecast.
- Forgetting that a scheduled action sets the capacity again when it runs, so a count you changed by hand earlier is replaced.

### Key ideas

- A cool-down pauses a rule after it acts, so new instances can start before the next decision.
- Make the cool-down longer than boot time, and longer for scale in than for scale out.
- A scheduled profile raises or lowers limits at known times; metric rules still handle surprises.
- AWS uses scheduled actions, default cooldown, instance warmup and predictive scaling for the same jobs.

### Key terms

- **Cool-down**: a pause after a scaling action before the next one is allowed.
- **Scheduled profile**: autoscale limits that apply at set times.
- **Instance warmup**: the period when a new instance's metrics are ignored.
- **Predictive scaling**: scaling ahead of demand using past patterns.

## Lesson 4: Scale sets and AWS Auto Scaling groups

Rules and schedules decide how many instances should run. Something else must actually create them, and that something is the **scale set** in Azure or the **Auto Scaling group** in AWS. At three in the morning there is no administrator to log in to the new machine and install the shop. The instance must arrive ready. This lesson explains how scale sets and Auto Scaling groups build instances and what keeps them healthy as they come and go.

### Every instance comes from one template

A scale set builds each instance from a single definition: an image, a size, a network configuration and a startup configuration. AWS stores the equivalent in a **launch template**. When autoscale says "add two", the platform creates two VMs from that definition, in minutes, with no human involved. This means the instances must be ready to serve with no manual work. If the template yields an empty server and the shop is meant to be installed by hand, autoscale will happily add broken servers, and the load balancer will send customers to them.

There are two common ways to make an instance ready. You can build the application into the image (Module 21), so a new VM starts already complete, which is fast and predictable. Or you can start from a plain image and install the application through a startup script or a VM extension. That is more flexible but slower, and it can fail if the download source is down at the moment of scaling. Keep configuration that differs between environments out of the instance, in shared storage, a parameter service or a key vault, because an instance can be deleted at any moment and anything stored only on it is lost.

### The load balancer and health

A **load balancer** spreads requests across the instances, and a **health probe** checks each instance regularly, for example by requesting a page and expecting a normal answer. An instance that fails the probe stops receiving traffic. Autoscale and the load balancer must agree on what "healthy" means. If the probe succeeds as soon as the web server process starts, but the shop needs another two minutes to load its data, customers hit a half-started server. AWS adds a **health check grace period** for this: it gives a new instance time to start before its health checks can mark it unhealthy. Without it, a slow-starting instance can be judged failed, terminated and replaced, over and over.

### Zones and removing instances

If the scale set is spread across availability zones (Module 22), each scale-out also adds resilience, because the platform spreads new instances across the zones. On scale in, a **scale-in policy** chooses which instances are removed. In Azure the default policy balances instances across zones first, then across fault domains as best it can, and then removes the instance with the highest ID. Other options remove the newest or the oldest VM. AWS offers termination policies in the same spirit. If one instance is doing something that must not be interrupted, such as a long report, you can mark it protected from scale in. Azure calls this "protect from scale-in" and AWS calls it instance scale-in protection. Neither one stops you deleting the instance yourself, and in AWS it does not stop a failed health check from replacing the instance.

Removal should also be gentle. **Connection draining** means the load balancer stops sending new requests to an instance that is about to be removed and lets the requests already in progress finish. Without it, a customer in the middle of paying can see an error because the instance was deleted under them.

### What it costs, and what it can scale

Azure states there is no extra cost for using scale sets, and in AWS you pay for the EC2 instances you use; in both you pay for the instances while they exist, along with their disks and any licences. So the minimum, the maximum and how long the group spends between them decide the bill. Azure's autoscale also scales services other than scale sets, such as App Service plans (Module 27), using the same rule model, so what you learn here carries over. Whatever you scale, make sure the parts behind it can cope. Twenty web servers that each open fifty database connections can overwhelm a database sized for ten, so the maximum is limited by the weakest part of the system.

When you design the template, think about what happens at the very first moment of an instance's life. It must get its network address, mount whatever storage it needs, fetch its settings, start the application and only then report healthy. Walk through that sequence on paper and ask of each step what it needs from outside, such as a package source or a key vault, and what happens if that dependency is slow. Most "autoscale made things worse" stories come from one of these steps failing under load.

### In practice

List the scale sets with their current capacity and size:

```bash
az vmss list --resource-group rg-prod-shop \
  --query "[].{name:name,capacity:sku.capacity,size:sku.name}" --output table
```

Show an AWS group's limits and its current instances:

```bash
aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names asg-shop-web \
  --query "AutoScalingGroups[].{min:MinSize,desired:DesiredCapacity,max:MaxSize,instances:Instances[].InstanceId}"
```

Protect one instance from scale in during a long job. This stops the group from choosing it for removal until you turn the protection off:

```bash
aws autoscaling set-instance-protection --auto-scaling-group-name asg-shop-web \
  --instance-ids i-0123456789abcdef0 --protected-from-scale-in
```

### Common mistakes

- Building instances by hand, so the ones autoscale creates are empty.
- Allowing scale in to remove an instance that is still handling requests.
- Letting the health check fire before the app has started, so new instances are replaced in a loop.
- Storing uploads or sessions on an instance's local disk.
- Raising the maximum without checking the downstream database can take the extra connections.

### Key ideas

- A scale set or Auto Scaling group creates every instance from one template, so each must be ready with no manual work.
- Build the application into the image or install it by script or extension, and keep state off the instance.
- Health probes, grace periods and connection draining stop customers reaching starting or leaving instances.
- A scale-in policy decides which instance goes, and protection keeps a busy one.
- The maximum is limited by the weakest dependency, such as the database.

### Key terms

- **Launch template**: the AWS definition an Auto Scaling group uses to create instances.
- **Scale-in policy**: the rule that chooses which instance to remove.
- **Connection draining**: finishing current requests before an instance is removed.
- **Health check grace period**: the time a new instance is given before health checks count.

## Lesson 5: Testing a scaling policy

The shop's autoscale is configured. It looks right, and it is still a guess. You find out whether the thresholds, the cool-downs, the template and the load balancer work together only when load arrives, and you do not want to learn that during the sale. Testing a scaling policy means making the load arrive on purpose, while you watch.

### Decide what you expect before you start

A test is only useful if you know what a pass looks like. Before generating any load, write down the answers to a few questions. At what load should the group scale out? How many instances should it reach, and how long should that take? What should happen when the load stops? For Contoso Shop you might write: "At 70 percent average CPU for 10 minutes the group adds 2 instances; it should reach 6 instances within 25 minutes; after load stops it should return to 2 within 60 minutes." Without these numbers you cannot tell whether what you saw is correct or merely something happened.

Run the test in a **non-production** copy of the shop where you can. If you must test in production, do it at a quiet time and with agreement from the people who run the service, because load against a live shop is a change like any other and can affect real customers.

### Make load that touches your metric

The load must move the metric your rule watches. For a CPU rule, use a tool that makes each instance's processors busy, such as `stress-ng`. For a rule based on request count, use a load-testing tool such as Apache Bench or a cloud load-testing service that sends many requests to the shop's address. Load that does not touch the metric, such as requests for a tiny static page that costs almost no CPU, will leave a CPU rule silent and you will wrongly conclude that autoscale is broken.

### What to watch

Watch three things at once: the metric itself, the instance count and the **scale activity log**, which records what autoscale did and why. In Azure the activity log shows autoscale actions, including when the engine detected flapping. In AWS the group's scaling history records each activity with its cause. Watching all three lets you see not only that the group scaled but why it did so at that moment. If the count did not change, look for the reason: a cool-down was still running, the group was already at its maximum, the quota was exhausted or the engine judged that the action would cause flapping. In Azure the activity log records flapping and failed scale actions, the setting's Run history tab lists recent scale actions, and the autoscale resource logs (Autoscale Evaluations and Autoscale Scale Actions) record each evaluation and whether it led to a scale action, once you send them to a Log Analytics workspace.

### Test the whole cycle and the edges

Do not stop at scale out. Remove the load and check scale in: are instances removed in the order and at the speed you intended, and did the cool-down hold? Then test the limits. Push enough load to reach the **maximum**, and confirm that the group stops there and the shop degrades gracefully, becoming slower or showing a polite waiting page instead of failing completely, and that the bill does not keep growing. Finally test a failure while scaling: stop one instance by hand and confirm that the health probe notices and the group replaces it. A group that scales well but cannot replace a failed instance is not ready. An AWS group replaces an instance that fails its health check by itself. An Azure scale set does so only if automatic instance repairs are enabled and the scale set has health monitoring from the Application Health extension or a load balancer health probe.

### Keep a record that others can repeat

Write the test as a short script of steps: the environment, the load command, the length of the test, which graphs to watch and where the log lives. A test that only you can run is used once. One that anyone can repeat can be run again whenever someone changes a threshold, the image or the instance size, and that is exactly when a scaling policy tends to break unnoticed. Store the script next to the autoscale definition, so that a change to one reminds people to retest the other, and note the date and result of the last run in the ticket.

### Report with numbers

A test report that says "it works" is not evidence. Record the starting state (the baseline), the time to the first scale out, the peak instance count, the time to return to the minimum and what the test cost. Put the numbers in the ticket next to the expectations you wrote down. If they differ, change one setting at a time, such as a cool-down or a threshold, and test again. And remember to put the test environment back to its minimum afterwards, since forgotten test capacity bills like any other.

### In practice

Generate CPU load on a test instance. Run this on a test instance, never on production by habit. `--cpu 0` means one worker for every CPU, and `--timeout 900s` stops after 15 minutes:

```bash
sudo apt-get install -y stress-ng
stress-ng --cpu 0 --timeout 900s
```

Watch the instance count while the test runs. The `watch` command repeats the query every 30 seconds:

```bash
watch -n 30 "az vmss list-instances --resource-group rg-test-shop --name vmss-shop-web \
  --query 'length(@)'"
```

Read what autoscale did, from the Azure activity log, over the last two hours:

```bash
az monitor activity-log list --resource-group rg-test-shop --offset 2h \
  --query "[?contains(operationName.value,'Autoscale')].{time:eventTimestamp,op:operationName.localizedValue,status:status.value}" \
  --output table
```

In AWS, read the group's scaling history:

```bash
aws autoscaling describe-scaling-activities --auto-scaling-group-name asg-shop-web \
  --max-items 10 --query "Activities[].{start:StartTime,cause:Cause,status:StatusCode}"
```

### Common mistakes

- Testing only the scale out and finding out in production that scale in removes too much.
- Using a load that does not touch the metric the rule watches.
- Not recording the starting state, so the results cannot be compared.
- Leaving the test environment at maximum size afterwards and paying for it.
- Writing "it works" with no numbers in the report.

### Key ideas

- Write down the expected scale-out, instance count and timing before generating load.
- Use load that moves the metric the rule watches, and test in a non-production copy where possible.
- Watch the metric, the instance count and the scale activity log together.
- Test scale in, the maximum and the replacement of a failed instance, not only scale out.
- Report numbers and change one setting at a time.

### Key terms

- **Load test**: deliberately generating traffic or CPU use to see how the system responds.
- **Scale activity log**: the record of scaling actions and their causes.
- **Baseline**: the measurements taken before the test, used for comparison.
- **Graceful degradation**: slower or reduced service under extreme load rather than failure.

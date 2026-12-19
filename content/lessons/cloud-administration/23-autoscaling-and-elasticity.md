# Module 23: Autoscaling and Elasticity

A shop that needs ten servers on sale day and two the rest of the year should not pay for ten all year. Elasticity is the cloud answer: capacity follows demand, up when traffic rises and down when it falls. This module covers the two ways to add capacity, how autoscale rules read metrics, how schedules and cool-down stop the system from overreacting, how it looks in Azure scale sets and AWS Auto Scaling groups, and how to test a policy before real traffic does.

## Lesson 1: Scaling up versus scaling out

Before writing a rule you must choose what the rule changes. There are two ways to add capacity, and only one of them suits automation.

### Key ideas
- **Scaling up** (vertical scaling) means moving to a bigger VM size: more vCPUs and memory in one machine. **Scaling out** (horizontal scaling) means adding more VMs of the same size behind a load balancer.
- Scaling up usually needs a resize, which restarts the VM, and every size has a ceiling. One bigger VM is also still one point of failure (Module 22).
- Scaling out has no fixed ceiling short of your quota, and the instances also give you redundancy. It works best when instances are **stateless**: any instance can serve any request, and shared data lives in a database or storage service.
- **Scalability** is the ability to handle more load by adding resources. **Elasticity** goes further: resources are added and removed automatically as demand changes, so you pay for what you use.
- Autoscale in this module means scaling out and in. Scaling in is the reverse: removing instances when demand falls.
- Choose the **metric** that matches the bottleneck. CPU suits compute-heavy apps. Request count or queue length suits apps where each request is cheap but there are many. Memory suits apps that hold data in RAM. A metric that does not move with load gives a rule that never fires.
- Plan for boot time. A new instance takes minutes to start and pass its health check, so autoscale reacts to load, it does not predict it.
- Regional **quotas** limit how many vCPUs you can run. A rule that wants more capacity than the quota allows fails to scale, so check the quota before a big event.

### In practice
- Scaling up by hand in Azure: list the sizes a VM can move to, then resize it. The VM restarts.

```bash
az vm list-vm-resize-options --resource-group rg-prod-shop --name vm-shop-web-01 --output table
az vm resize --resource-group rg-prod-shop --name vm-shop-web-01 --size Standard_D4s_v5
```

- Scaling out by hand in a scale set means changing the instance count:

```bash
az vmss scale --resource-group rg-prod-shop --name vmss-shop-web --new-capacity 5
```

- Check how much of the vCPU quota you have used before an event:

```bash
az vm list-usage --location westeurope --query "[?contains(name.value,'cores')]" --output table
```

### Common mistakes
- Scaling up to fix a traffic spike, then crashing anyway because one server is still one server.
- Scaling out an app that keeps user sessions or files on the instance itself, so users lose their cart when a request lands on another instance.
- Picking a metric that does not reflect the real bottleneck.
- Forgetting the quota, so the scale-out request is refused at the worst moment.
- Expecting autoscale to catch a sudden spike that arrives faster than instances can boot.

### Key terms
- **Scaling up (vertical)**: moving to a larger VM size.
- **Scaling out (horizontal)**: adding more instances.
- **Elasticity**: capacity that grows and shrinks automatically with demand.
- **Stateless**: an instance that holds no data other instances need.

## Lesson 2: Autoscale rules and metrics

A rule says "when this number crosses this line, add or remove this many instances". Getting the numbers right is the whole skill.

### Key ideas
- Azure autoscale is a feature of Azure Monitor. An **autoscale setting** is attached to a scale set (or to another scalable resource such as an App Service plan) and holds one or more **profiles**.
- A profile has an instance **minimum**, a **maximum** and a **default** count. The minimum keeps the service redundant at night, and the maximum caps the bill.
- A **rule** has a metric, a time window, a statistic (usually average), an operator and a threshold, and an action: increase or decrease the count by a number or a percentage, or set it to a fixed value.
- Always create rules in pairs: a **scale-out** rule and a **scale-in** rule. With only a scale-out rule, the group grows and never shrinks.
- Leave a gap between the two thresholds. Scaling out at 70% CPU and in below 30% is a common pattern. Thresholds that are too close cause **flapping**: the group adds an instance, load per instance drops under the scale-in line, an instance is removed, and the cycle repeats.
- The time window smooths out spikes. Averaging CPU over 10 minutes ignores a 30-second burst. A short window reacts fast but triggers more often.
- Scale out in larger steps than you scale in. Adding two instances at a time and removing one is a safe default.
- Host-level metrics such as CPU percentage need nothing extra. Guest metrics such as memory need a monitoring agent or diagnostics extension to be collected.
- AWS Auto Scaling groups have a minimum, a **desired** capacity and a maximum. Instead of writing rules you often use **target tracking**: you choose a metric and a target value, such as average CPU of 50%, and AWS adds or removes instances to hold it. **Step scaling** uses threshold bands like Azure rules.

{{visual:autoscale-scale-out-in}}

### In practice
- Create an autoscale setting for a scale set with a minimum of two, a maximum of ten and a default of two:

```bash
az monitor autoscale create --resource-group rg-prod-shop \
  --resource vmss-shop-web --resource-type Microsoft.Compute/virtualMachineScaleSets \
  --name autoscale-shop-web --min-count 2 --max-count 10 --count 2
```

- Add the pair of rules:

```bash
az monitor autoscale rule create --resource-group rg-prod-shop \
  --autoscale-name autoscale-shop-web \
  --condition "Percentage CPU > 70 avg 10m" --scale out 2

az monitor autoscale rule create --resource-group rg-prod-shop \
  --autoscale-name autoscale-shop-web \
  --condition "Percentage CPU < 30 avg 10m" --scale in 1
```

- AWS target tracking keeps average CPU near 50%. Save this as `cpu50.json`:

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

### Key terms
- **Autoscale setting**: the Azure Monitor object that holds profiles and rules for one resource.
- **Autoscale rule**: a metric condition and the scaling action it triggers.
- **Flapping**: repeated scale-out and scale-in caused by thresholds that are too close.
- **Target tracking**: an AWS policy that adjusts capacity to keep a metric near a target value.

## Lesson 3: Schedules and cool-down periods

Metrics react after load arrives. Schedules prepare for load you already know about, and cool-down stops the system from overreacting.

### Key ideas
- A **cool-down** is a pause after a scaling action during which no further scaling happens for that rule. It gives new instances time to start and take their share of traffic, so the metric reflects the new capacity before the next decision. Azure lets you set it per rule, in minutes, and the default is 5. Check Microsoft Learn for the current limits.
- Without cool-down, a spike can trigger a second and third scale-out before the first batch of instances is ready, and you overshoot.
- Scale in more slowly than you scale out. A longer cool-down on the scale-in rule keeps capacity through a short dip.
- A **scheduled profile** changes the minimum, maximum or count at set times. Use it when demand is predictable: raise the minimum before the 9am sale, lower it overnight. It can recur weekly or run on a fixed date range.
- Schedules and metric rules work together. The schedule sets the floor and ceiling, and metrics adjust within them.
- Schedules only help for load you can predict. Keep the metric rules as the safety net for the rest.
- In AWS, the equivalents are **scheduled actions** (set minimum, maximum or desired at a time given as a cron expression, in UTC unless you set a time zone), the **default cooldown** (300 seconds, used by simple scaling), and **instance warmup**, which tells target tracking and step scaling to ignore a new instance's metrics until it is ready. AWS also offers **predictive scaling**, which uses past patterns to scale ahead of time.

### In practice
- Set the cool-down on an Azure rule when you create it. Here scale in waits 15 minutes between actions:

```bash
az monitor autoscale rule create --resource-group rg-prod-shop \
  --autoscale-name autoscale-shop-web \
  --condition "Percentage CPU < 30 avg 10m" --scale in 1 --cooldown 15
```

- View the setting, including its profiles and rules:

```bash
az monitor autoscale show --resource-group rg-prod-shop --name autoscale-shop-web --output json
```

- In AWS, raise the minimum every day at 07:00 UTC, before the morning peak:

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
- Forgetting that a scheduled action overrides the manual count until the next one.

### Key terms
- **Cool-down**: a pause after a scaling action before the next one is allowed.
- **Scheduled profile**: autoscale limits that apply at set times.
- **Instance warmup**: the period when a new instance's metrics are ignored.
- **Predictive scaling**: scaling ahead of demand using past patterns.

## Lesson 4: Scale sets and AWS Auto Scaling groups

Autoscale needs something to scale. This lesson ties the pieces together in the two services you will meet most: the Azure scale set and the AWS Auto Scaling group.

### Key ideas
- A scale set (Azure) or Auto Scaling group (AWS) builds each instance from one template: an image, a size, a network and a startup configuration. New instances must be ready to serve with no manual work, or autoscale will add broken servers.
- Put the application in the image, or install it through a startup script or extension. Keep configuration in shared storage or a parameter service, not on the instance.
- A **load balancer** sends traffic to the instances and uses a **health probe** to stop sending to one that fails. Autoscale and the load balancer must agree on what "healthy" means.
- Instances are spread across zones, so a scale-out in a zone-spread set also strengthens resilience (Module 22).
- On scale in, a **scale-in policy** chooses which instances to remove. The default balances across zones first. Check the current options in the docs, and use an instance protection setting for an instance that must not be removed.
- **Draining** matters: the load balancer should stop sending new requests to an instance and let current ones finish before it is deleted.
- Azure autoscale can also scale other services, such as App Service plans (Module 27), using the same rule model.
- AWS Auto Scaling groups have a **health check grace period**, so a new instance is not replaced as unhealthy while it is still starting.
- Autoscale itself is free. You pay for the instances while they exist, so the minimum, the maximum and the time spent between them are what set the bill.

### In practice
- List scale sets and their current capacity and size:

```bash
az vmss list --resource-group rg-prod-shop \
  --query "[].{name:name,capacity:sku.capacity,size:sku.name}" --output table
```

- Show the AWS group's limits and its current instances:

```bash
aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names asg-shop-web \
  --query "AutoScalingGroups[].{min:MinSize,desired:DesiredCapacity,max:MaxSize,instances:Instances[].InstanceId}"
```

- Protect one instance from scale in during a long job:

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

### Key terms
- **Launch template**: the AWS definition an Auto Scaling group uses to create instances.
- **Scale-in policy**: the rule that chooses which instance to remove.
- **Connection draining**: finishing current requests before an instance is removed.
- **Health check grace period**: the time a new instance is given before health checks count.

## Lesson 5: Testing a scaling policy

A policy you have not tested is a guess. Test it before the event, using the load you expect and some you do not.

### Key ideas
- Test in a **non-production** copy, or in production at a quiet time with agreement. Generating load against a live shop is a change like any other .
- Know the expected result first: at what load should the group scale out, how many instances should it reach, and how long should that take? Write it down, then compare.
- Generate load that targets your chosen metric. For a CPU rule, use a tool that makes the CPUs busy on each instance. For a request rule, use a load-testing tool such as Apache Bench or a cloud load-testing service.
- Watch three things: the metric, the instance count and the **scale activity log** that records what autoscale did and why.
- Test scale in too. Stop the load and check instances are removed in the order and at the speed you intended.
- Test the limits. Push enough load to hit the **maximum**, and confirm the group stops there and the site degrades gracefully instead of the bill growing.
- Test a failure while scaling: stop one instance and confirm the health probe and replacement work.
- Report results as numbers: time to first scale-out, peak instance count, time to return to the minimum, and the cost of the test.

### In practice
- Generate CPU load on an instance (run it on a test instance, never on production by habit):

```bash
sudo apt-get install -y stress-ng
stress-ng --cpu 0 --timeout 900s
```

- Watch the instance count while the test runs:

```bash
watch -n 30 "az vmss list-instances --resource-group rg-test-shop --name vmss-shop-web \
  --query 'length(@)'"
```

- Read what autoscale did, from the Azure activity log:

```bash
az monitor activity-log list --resource-group rg-test-shop --offset 2h \
  --query "[?contains(operationName.value,'Autoscale')].{time:eventTimestamp,op:operationName.localizedValue,status:status.value}" \
  --output table
```

- In AWS, read the group's scaling history:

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

### Key terms
- **Load test**: deliberately generating traffic or CPU use to see how the system responds.
- **Scale activity log**: the record of scaling actions and their causes.
- **Baseline**: the measurements taken before the test, used for comparison.
- **Graceful degradation**: slower or reduced service under extreme load rather than failure.

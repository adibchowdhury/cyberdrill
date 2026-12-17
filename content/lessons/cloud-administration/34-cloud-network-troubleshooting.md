# Module 34: Cloud Network Troubleshooting

"The app cannot reach the database" is one of the most common tickets a cloud administrator receives, and the cause is nearly always one of a few things: a security rule, a route, DNS or the service itself. This module gives you a method, then the provider tools that show the effective rules and routes, test a connection end to end and record traffic in flow logs.

## Lesson 1: A method for network problems

Random changes make network problems worse. A short, repeatable method finds the cause faster and leaves a record.

### Key ideas
- **Define the symptom exactly**: from what source, to what destination, on what port, and since when. "The app cannot reach the database" becomes "web01 (`10.20.2.4`) times out on TCP 1433 to `10.20.3.5` since yesterday's deployment".
- **Ask what changed.** Rules, routes, peering, DNS settings, a new subnet or a policy are all common causes. The activity log shows who changed what and when.
- **Work along the path**, one layer at a time: name resolution, then the source's outbound rules, then routing, then the destination's inbound rules, then the service listening on the port.
- **Tell the failure types apart.** A **timeout** usually means something dropped the packets silently (a firewall or a missing route). A **connection refused** means the packets arrived but nothing listens on that port. A **name error** means DNS.
- **Change one thing at a time** and retest after each change.
- **Use the narrowest fix.** Open one port from one source, not everything from everywhere.
- Write down the cause and fix. The next person with the same ticket will thank you.

### In practice
- Test from the source machine first, so you know the symptom is real:

```powershell
Resolve-DnsName sql-shop.internal.example
Test-NetConnection -ComputerName 10.20.3.5 -Port 1433
```

- Check the activity log for recent changes to the resource group:

```bash
az monitor activity-log list --resource-group rg-shop --offset 2d \
  --query "[].{time:eventTimestamp, who:caller, what:operationName.localizedValue}" \
  --output table
```

- Read the result: `TcpTestSucceeded : False` with a resolved address points past DNS, to rules, routes or the service.

### Common mistakes
- Changing several settings at once and not knowing which one fixed it.
- Opening the destination to everyone "to test" and leaving it open.
- Testing from your laptop instead of from the affected machine.
- Skipping DNS: the name resolves to an old or public address and the rest of the path looks fine.

### Key terms
- **Symptom**: the exact failure, with source, destination, port and time.
- **Timeout**: no answer, often caused by a silent drop.
- **Connection refused**: the destination answered that nothing is listening.
- **Activity log**: the record of changes made to cloud resources.

## Lesson 2: Effective security rules and routes

The rules and routes that matter are the combined, effective ones, not the single rule you are looking at.

### Key ideas
- A network interface can be covered by several rule sets at once: an NSG on its subnet and an NSG on the interface itself, plus platform rules and any network firewall (module 28). Traffic must be allowed by all of them.
- **Effective security rules** show the merged list for a network interface, in priority order. The lowest priority number wins, and the first match decides.
- **Effective routes** show the route table the interface really uses: the system routes, any custom (user-defined) routes, peering routes and routes learned from a gateway (module 29). The most specific prefix wins.
- A custom route that sends `0.0.0.0/0` to a firewall appliance can quietly break traffic if the appliance has no rule for it.
- **Next hop** tools tell you where a packet to a given address would go: the virtual network, a gateway, an appliance or nowhere (`None`).
- **IP flow verify** checks one 5-tuple (direction, protocol, source, destination, port) against the effective rules and names the rule that allows or denies it.
- AWS has the same ideas split across **security groups** (stateful, allow rules only), **network ACLs** (stateless, allow and deny, numbered) and **route tables**.

### In practice
- Show the effective rules and routes of the web server's network interface:

```bash
az network nic list-effective-nsg --resource-group rg-shop --name nic-web01
az network nic show-effective-route-table --resource-group rg-shop \
  --name nic-web01 --output table
```

- Ask which rule applies to the failing connection, and where the next hop is:

```bash
az network watcher test-ip-flow --resource-group rg-shop --vm vm-web01 \
  --direction Outbound --protocol TCP --local 10.20.2.4:50000 --remote 10.20.3.5:1433

az network watcher show-next-hop --resource-group rg-shop --vm vm-web01 \
  --source-ip 10.20.2.4 --dest-ip 10.20.3.5
```

- Read the answer: `Access: Deny` with a rule name tells you which rule to fix. A next hop of `None` means a route is missing or blackholed.

### Common mistakes
- Fixing the subnet's NSG while a second NSG on the interface still blocks the traffic.
- Looking at the rule list, not the effective rules.
- Adding an allow rule with a lower priority than an existing deny (a larger number), so it never matches.
- Forgetting that AWS network ACLs are stateless, so return traffic needs its own rule.

### Key terms
- **Effective rules**: the combined rules that apply to one network interface.
- **Effective routes**: the route table the interface actually uses.
- **Next hop**: the place a packet is sent for a given destination.
- **Priority**: the order in which rules are checked; the lowest number first.

## Lesson 3: Connection troubleshooting tools

Network Watcher in Azure and Reachability Analyzer in AWS test a path end to end and name the point where it breaks.

### Key ideas
- **Azure Network Watcher** is a set of diagnostic tools for a region. It is created automatically in most subscriptions when you create a virtual network, but check it exists in the region you are working in.
- **Connection troubleshoot** sends real probe traffic between a source VM and a destination and reports where it fails, with the hop and the blocking rule. It needs the Network Watcher agent extension on the source VM.
- **Packet capture** records the packets on a VM for a set time, so you can open the file in Wireshark and see exactly what was sent and what came back (a SYN with no reply, a reset, a certificate error).
- **Topology** views draw how resources in a network are connected.
- **AWS Reachability Analyzer** analyses the configuration between a source and a destination in a VPC and reports which component blocks the path. It does not send real packets.
- Tools like these cost little but produce evidence: name the blocking rule in your notes instead of saying "it looked like the firewall".
- On the machines themselves, `Test-NetConnection`, `tracert`, `nslookup`, `curl` and `nc` remain the first and quickest checks.

### In practice
- Test the path from the web VM to the database port:

```bash
az network watcher test-connectivity --resource-group rg-shop \
  --source-resource vm-web01 --dest-address 10.20.3.5 --dest-port 1433
```

- Check the result for `connectionStatus` and the hop list: `Unreachable` with an issue such as a security rule names the cause.
- The AWS equivalent defines a path and analyses it:

```bash
aws ec2 create-network-insights-path --source eni-0example \
  --destination eni-0example2 --protocol tcp --destination-port 1433
aws ec2 start-network-insights-analysis --network-insights-path-id nip-0example
```

- Capture traffic when the rules look right but connections still fail, and read it in Wireshark.

### Common mistakes
- Testing connections from a machine in a different subnet from the one that is failing.
- Reading "reachable" from a configuration analysis as proof that the application works. The service must still be listening.
- Leaving packet captures running, which fills disks and may hold sensitive data.
- Not having the Network Watcher extension installed on the VM, so the test cannot run.

### Key terms
- **Network Watcher**: Azure's network diagnostic toolset.
- **Connection troubleshoot**: a probe test that finds where a path breaks.
- **Packet capture**: a recording of the network traffic on a machine.
- **Reachability Analyzer**: AWS's configuration-based path analysis.

## Lesson 4: Flow logs

Flow logs record which connections were allowed or denied, which lets you investigate problems after they happen.

### Key ideas
- A **flow log** records one entry per connection summary: source and destination address and port, protocol, and whether the traffic was **allowed or denied**. It does not record the content of the traffic.
- In Azure, **virtual network flow logs** are the current feature. Older **network security group flow logs** are being retired: check Microsoft's current announcement before creating new ones, and plan to move existing ones.
- Logs are stored in a storage account and can be sent to a **Log Analytics workspace** for queries (modules 42 and 44 cover monitoring and querying in depth).
- In AWS, **VPC Flow Logs** can be turned on for a VPC, subnet or network interface, and sent to CloudWatch Logs or S3. Each record shows `ACCEPT` or `REJECT`.
- Flow logs help in three ways: finding the denied connection behind a ticket, proving that traffic did or did not arrive, and spotting unexpected traffic during a security review.
- Flow logs are not real time. There is a delay of minutes, and they must be enabled before the problem occurs for the history to exist.
- Storing them costs money. Set a **retention** period that matches your policy, not forever.

### In practice
- A denied connection to the database shows up in a record with the source `10.20.2.4`, destination `10.20.3.5`, port `1433` and a result of denied. Query it in Log Analytics (the table and field names depend on the flow log version you enabled; check the schema in your workspace):

```text
// Pseudocode of the question to ask the logs:
// all denied flows to 10.20.3.5 on port 1433 in the last 24 hours,
// grouped by source address and by the rule that denied them
```

- Turn on VPC Flow Logs for rejected traffic to see what is being blocked:

```bash
aws ec2 create-flow-logs --resource-type VPC --resource-ids vpc-0example \
  --traffic-type REJECT --log-destination-type cloud-watch-logs \
  --log-group-name vpc-flow-logs \
  --deliver-logs-permission-arn arn:aws:iam::111122223333:role/flow-logs-role
```

### Common mistakes
- Enabling flow logs only after the problem happened and then finding nothing to read.
- Expecting to see the application data inside flow logs.
- Keeping flow logs forever and paying for storage nobody reads.
- Creating the retiring NSG flow logs for a new design.

### Key terms
- **Flow log**: a record of connections and whether they were allowed.
- **Retention**: how long a log is kept.
- **ACCEPT / REJECT**: the AWS flow log result for a connection.
- **Log Analytics workspace**: Azure's store for querying logs.

## Lesson 5: Common mistakes

Most cloud network faults come from a short list. Check these first.

### Key ideas
- **A rule is missing or in the wrong order.** The allow rule has a higher priority number than a deny, or it is on the wrong NSG.
- **The wrong direction.** An inbound rule was added where an outbound rule was needed, or a stateless network ACL lacks a return rule.
- **A new subnet or a new network interface.** It is covered by a different NSG or route table than the old one, or by none.
- **Routing.** A custom route sends traffic to an appliance that drops it, or peering does not allow forwarded traffic or gateway transit (module 29).
- **DNS.** The name resolves to a public address, an old address or a private zone that is not linked (module 33).
- **The service itself.** The port is closed on the destination, the service has stopped, or its own firewall (Windows Firewall, `iptables`) blocks the connection.
- **A deployment replaced something.** An infrastructure-as-code run reset a rule to its template value, so a manual fix disappeared.
- A good habit: after each fix, **retest from the original source**, then record the root cause, the fix and the evidence.

### In practice
- A quick checklist for "A cannot reach B on port P":

```text
1. Does the name resolve to the right private address?
2. Is the source's outbound traffic allowed (effective rules)?
3. Is there a route to the destination (effective routes, next hop)?
4. Is the destination's inbound traffic allowed?
5. Is something listening on the port (Test-NetConnection, ss -tlnp)?
6. What changed recently (activity log, deployment history)?
```

- Fix with the narrowest rule: allow TCP 1433 from the web subnet `10.20.2.0/24` to the database subnet only.

```bash
az network nsg rule create --resource-group rg-shop --nsg-name nsg-data \
  --name allow-web-to-sql --priority 200 --direction Inbound --access Allow \
  --protocol Tcp --source-address-prefixes 10.20.2.0/24 \
  --destination-address-prefixes 10.20.3.0/24 --destination-port-ranges 1433
```

- Write the note: symptom, cause, fix, evidence of the retest, and the template change needed so the fix survives the next deployment.

### Common mistakes
- Allowing `Any` source "temporarily".
- Fixing the live resources and leaving the infrastructure-as-code template unchanged.
- Closing the ticket without retesting from the original source.
- Not writing down the root cause, so the same fault returns.

### Key terms
- **Root cause**: the underlying reason for a failure, not just the symptom.
- **Narrowest rule**: the smallest change that allows only what is needed.
- **Drift**: live settings that no longer match the template that created them.
- **Retest**: repeating the original failing test after the fix.

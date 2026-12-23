# Module 38: Cloud Network Troubleshooting

"The app cannot reach the database" is one of the most common tickets a cloud administrator receives, and the cause is nearly always one of a few things: a security rule, a route, DNS or the service itself. This module gives you a method, then the provider tools that show the effective rules and routes, test a connection end to end and record traffic in flow logs.

## Lesson 1: A method for network problems

The ticket arrives at 09:10: "The shop website shows an error and the orders page will not load." Somewhere between a web server and a database a connection is failing, and a dozen settings could be responsible. The temptation is to open the portal and change rules until something works. That sometimes fixes the symptom, but it leaves you not knowing why, it can open security holes, and it can hide a second fault. This lesson gives you a repeatable method, using one example all the way through: a web server `web01` at `10.20.2.4` in the web subnet cannot reach the SQL database `sql01` at `10.20.3.5` in the data subnet, which listens on TCP port 1433. By the end you should be able to describe a fault precisely, follow a connection along its path, and tell the main failure types apart.

### Describe the symptom exactly

A report such as "the app cannot reach the database" is a story, not a symptom. A useful symptom names five things: the **source** that is trying to connect, the **destination** it is trying to reach, the **protocol and port**, what actually **happens** (an error message, a delay, nothing), and **since when**. For the example the exact version is: "web01 (`10.20.2.4`) times out when connecting to `10.20.3.5` on TCP 1433, since yesterday's 17:00 deployment."

Writing it that way does real work. The source and destination tell you which network interfaces, subnets and rules are involved. The port tells you which rules matter, because a rule that allows port 443 says nothing about port 1433. The time tells you what to compare against, because something usually changed just before it. If the person who reported the problem cannot give these details, get them yourself by testing from the affected machine before you touch anything.

### Test from the source and read the failure type

Run the first test from the machine that has the problem, never from your own laptop. Your laptop sits in a different network with different rules, so a success there proves nothing about web01. On a Windows server you can use PowerShell:

```powershell
Resolve-DnsName sql-shop.internal.example
Test-NetConnection -ComputerName 10.20.3.5 -Port 1433
```

`Resolve-DnsName` asks the configured DNS server which address a name maps to. `Test-NetConnection` tries to open a TCP connection to an address and port and reports the outcome in a field called `TcpTestSucceeded`. On Linux, `nc -vz 10.20.3.5 1433` or `curl -v` do the same job.

How the attempt fails is the best clue you have, because different faults fail in different ways:

| What you see | What it usually means |
| --- | --- |
| The name does not resolve, or resolves to an unexpected address | A DNS problem: wrong record, wrong DNS server, or a private zone this network cannot see |
| The attempt hangs and then times out | Something dropped the packets without answering: a security rule, a firewall or a missing route |
| The attempt fails at once with "connection refused" | The packets arrived and the destination machine answered that nothing listens on that port |
| The connection opens but the application reports an error | The network works; the fault is in the application, its login or its certificate |

The timeout case needs a moment of thought. Cloud security rules and firewalls normally **drop** packets they do not allow instead of replying with an error. The sender hears nothing, waits and gives up. A refused connection is the opposite: a working machine received your request and said no, which proves that the whole network path works and points at the service itself.

### Ask what changed

A network that worked yesterday and fails today has usually been changed. Candidates include a security rule, a route table, a peering link, a DNS setting, a new subnet, a policy assignment or an infrastructure-as-code deployment. Azure keeps an **activity log** that records the changes made to resources through the management layer: who made each one, what it was and when. Comparing the time of the first failure with the log narrows hundreds of settings down to a handful:

```bash
az monitor activity-log list --resource-group rg-shop --offset 2d \
  --query "[].{time:eventTimestamp, who:caller, what:operationName.localizedValue}" \
  --output table
```

The command lists the activity in the resource group `rg-shop` over the last two days. The `--query` option takes an expression in a language called JMESPath and keeps three fields so the table stays readable. If one line says someone updated a network security group at 17:02, that is where you look first. If nothing relevant appears, the cause may lie outside the resource group, such as a policy, another subscription, or the destination service itself.

### Follow the path one layer at a time

A connection from web01 to sql01 passes several checkpoints in a fixed order, and checking them in that order stops you from guessing:

1. **Name resolution.** Does the name turn into the right private address?
2. **The source's outbound rules.** Is web01 allowed to send this traffic?
3. **Routing.** Does a route lead to the destination, and is the next stop sensible?
4. **The destination's inbound rules.** Is sql01 allowed to receive it?
5. **The service.** Is something listening on port 1433, and does its own firewall allow the source?

When a step fails you have found the layer, and the later layers do not matter until it is fixed. When every step passes and the connection still fails, you have learned something just as useful: the problem is not where you were looking. The next three lessons give you the tools for steps 2 to 4.

### Change one thing, then retest

Once you think you know the cause, make one change and repeat the original test from the original source. If it works, you have the fix and you know it was this change. If it does not, undo the change before trying the next idea, so you never end up with three half-fixes you cannot tell apart. Use the narrowest fix that solves the problem: allow TCP 1433 from the web subnet only, not every port from every address. A wide rule added "just to test" is the most common way a troubleshooting session leaves the network less secure than it started.

Finish by writing down the cause, the fix and the evidence that the retest passed. A note such as "rule `allow-web-to-sql` was removed by the 17:02 deployment; restored in the template; web01 connects on 1433" takes two minutes and saves the next person an hour.

### In practice

- You are handed the ticket above. First reproduce it from web01 with `Test-NetConnection -ComputerName 10.20.3.5 -Port 1433`. If the output shows `TcpTestSucceeded : False`, the address was reachable by name or number but the connection failed, so you move on to rules and routes. If `Resolve-DnsName` had failed instead, you would stop at step 1.
- Check what changed in the last two days with the `az monitor activity-log list` command above, and compare the times with the start of the failure.
- Read the result against the table: a timeout with no recent change points at rules or routes, which the next lessons show how to inspect.

### Common mistakes

- Changing several settings at once and not knowing which one fixed the problem.
- Opening the destination to everyone "to test" and leaving it open.
- Testing from your laptop instead of from the affected machine.
- Skipping DNS: the name resolves to an old or public address and the rest of the path looks fine.

### Key ideas

- Define the symptom with source, destination, port, behaviour and time.
- Test from the source machine, and read the failure type: no name, timeout, refused or application error.
- Ask what changed, using the activity log.
- Check the path in order: name, outbound rules, routes, inbound rules, service.
- Change one thing at a time, use the narrowest fix, retest and write it down.

### Key terms

- **Symptom**: the exact failure, with source, destination, port and time.
- **Timeout**: no answer at all, often caused by a silent drop.
- **Connection refused**: the destination replied that nothing is listening on that port.
- **Activity log**: the record of changes made to cloud resources.

## Lesson 2: Effective security rules and routes

Steps 2 to 4 of the method are about rules and routes, and this is where most cloud network faults hide. The trap is that you rarely look at the whole picture. You open the network security group (NSG) on the database subnet, see an allow rule for port 1433, and conclude the rules are fine, while a second NSG on the network interface, or a route you did not know about, is quietly stopping the traffic. This lesson shows how to ask the platform for the **effective** rules and routes, meaning the combined result that really applies to one network interface, and how to test a single connection against them. We keep the example: `web01` (`10.20.2.4`) to `sql01` (`10.20.3.5`) on TCP 1433.

### Why one rule list is not the whole story

In Azure, an NSG is a list of allow and deny rules, each with a **priority** number, and it can be attached to a subnet, to a network interface, or both. When both exist, traffic must be allowed by each of them. For inbound traffic the subnet's NSG is evaluated first and then the interface's NSG; for outbound traffic the interface's NSG is evaluated first and then the subnet's. A single deny anywhere on the way stops the connection, however many allow rules sit elsewhere.

Inside one NSG the rules are checked from the lowest priority number to the highest, and the first rule that matches the traffic decides. A deny rule with priority 150 therefore beats an allow rule with priority 200 for the same traffic, because 150 is checked first. Every NSG also ends with default rules that cannot be removed, such as one that denies all inbound traffic from the internet and one that allows traffic inside the virtual network. For our example the default rule that allows traffic within the virtual network lets web01 reach sql01, so a failure means somebody added a rule that overrides it, or some other layer is involved.

Other things can sit in the path as well: a network firewall appliance (module 31), rules from a central security administration service, and the machine's own operating system firewall. That is why reading one rule list is never enough, and why Azure provides tools that merge the layers for you.

### Reading the effective rules

The **effective security rules** view shows, for one network interface, every rule that applies to it after all the NSGs are combined. In the portal you find it on the network interface under Help, "Effective security rules". The command line equivalent is:

```bash
az network nic list-effective-nsg --resource-group rg-shop --name nic-sql01
```

Run it for the destination's interface to see what is allowed to arrive, and for the source's interface to see what is allowed to leave. The output lists each NSG that applies, its association (subnet or interface) and its rules in priority order. Read it as the platform would: take the traffic you care about (inbound, TCP, source `10.20.2.4`, destination port 1433) and find the first rule from the top whose direction, protocol, source, destination and port all match. If that rule's access is `Deny`, you have your cause, and the rule's name tells you what to change.

A typical finding in the example: a deny rule named `deny-all-to-data` with priority 100 was added by a hardening change, and the allow rule `allow-web-to-sql` has priority 200. The deny is checked first, matches, and the allow is never reached. The fix is to give the allow rule a lower number than the deny, for example 90, so the more specific permission wins.

### Reading the effective routes

Rules decide whether a packet is allowed; **routes** decide where it goes. A subnet starts with **system routes** that Azure creates for you, such as one that sends traffic for the virtual network's own address range straight to the destination inside the network. Administrators can add **custom routes** in a route table attached to the subnet, and routes can also be learned from a peered network or a VPN gateway (module 32). When several routes match a destination, the one with the **most specific prefix** wins: a route for `10.20.3.0/24` beats one for `10.20.0.0/16`, which beats `0.0.0.0/0`.

The effective route table shows the result for a network interface:

```bash
az network nic show-effective-route-table --resource-group rg-shop \
  --name nic-web01 --output table
```

Each row gives a source (Default, User or a gateway), the address prefix, the next hop type and the next hop address. Look for the row that covers `10.20.3.5` and read its next hop. `VnetLocal` is normal for traffic inside the network. `VirtualAppliance` sends it to a firewall or router machine, which must be configured to forward it; if it is not, the packets vanish. `None` means the route deliberately drops the traffic. A common accident is a custom route sending `0.0.0.0/0` to a firewall appliance that has no rule for the internal traffic, so connections that used to work between subnets now time out.

### Asking about one connection: IP flow verify and next hop

Reading long tables is slow, so Network Watcher offers two tools that answer a specific question about one connection. **IP flow verify** takes a direction, protocol, local address and port, and remote address and port, checks them against the effective rules, and tells you whether the traffic would be allowed and which rule decides:

```bash
az network watcher test-ip-flow --resource-group rg-shop --vm vm-web01 \
  --direction Outbound --protocol TCP --local 10.20.2.4:50000 --remote 10.20.3.5:1433
```

The local port, `50000` here, is an arbitrary high number because clients are given a temporary port for each connection; any value will do. A reply of `Access: Deny` plus a rule name is exactly the evidence you need. **Next hop** answers the routing half of the question:

```bash
az network watcher show-next-hop --resource-group rg-shop --vm vm-web01 \
  --source-ip 10.20.2.4 --dest-ip 10.20.3.5
```

It reports the next hop type and address that a packet from the source to the destination would use. A next hop of `None` means a route is missing or the traffic is deliberately dropped. Both tools check configuration, they do not send traffic, and they need Network Watcher to exist in the region of the virtual machine.

### The same ideas in AWS

AWS splits the same job across three objects. A **security group** is attached to a network interface or instance and holds allow rules only; it is stateful, which means that reply traffic for an allowed connection is allowed automatically. A **network ACL** is attached to a subnet, holds numbered allow and deny rules checked from the lowest number, and is stateless, so return traffic needs its own rule. A **route table** decides where each destination goes, again by most specific prefix. A connection is allowed only if the security group, the network ACL and the route table all permit it, which is the same "every layer must agree" idea you met in Azure.

### In practice

- web01 cannot reach sql01 on 1433. You run `test-ip-flow` outbound from web01 and get `Access: Allow` through `DefaultOutboundRule`. Run the inbound check for sql01 and the result is `Deny` with rule `deny-all-to-data`. The next step is to fix that rule order, not to touch web01.
- If both checks allow the traffic, run `show-next-hop` from web01. A result of `VirtualAppliance` with the address of a firewall machine means the packets are being sent to it; check that its rules allow the flow and that IP forwarding is enabled on its network interface.
- In AWS, check the security group on the database instance for an inbound rule on 1433 from the web servers' security group, then the network ACL on both subnets for rules in both directions.

### Common mistakes

- Fixing the subnet's NSG while a second NSG on the network interface still blocks the traffic.
- Reading one rule list instead of the effective rules.
- Adding an allow rule with a larger priority number than an existing deny, so it is never reached.
- Forgetting that AWS network ACLs are stateless, so return traffic needs its own rule.

### Key ideas

- Traffic must pass every NSG, network firewall and route that applies; one deny or one missing route is enough to stop it.
- Within an NSG the lowest priority number is checked first and the first match decides.
- Effective security rules and effective routes show the merged result for one network interface.
- The most specific route prefix wins; a next hop of `None` drops traffic.
- IP flow verify and next hop test one connection and name the deciding rule or hop.
- In AWS, security groups are stateful, network ACLs are stateless and numbered, and route tables follow the same longest-prefix idea.

### Key terms

- **Effective rules**: the combined rules from all NSGs that apply to one network interface.
- **Effective routes**: the route table a network interface really uses, after system, custom and learned routes are merged.
- **Next hop**: the place a packet is sent for a given destination.
- **Priority**: the order in which NSG rules are checked; the lowest number first.
- **Stateful**: replies to allowed traffic are allowed automatically.

## Lesson 3: Connection troubleshooting tools

Effective rules and routes tell you what the configuration says. Sometimes that is not enough: the rules look right, the routes look right, and the connection still fails. Maybe the destination's own firewall blocks it, or nothing is listening on the port, or DNS answers with a different address than you assumed. For these cases the providers offer tools that test the path as a whole and name the point where it breaks. This lesson covers the Azure tools in **Network Watcher** (connection troubleshoot and packet capture), the AWS equivalent called Reachability Analyzer, and the simple commands on the machine itself that you should always try first.

### Network Watcher and what it offers

**Network Watcher** is a regional collection of network diagnostic tools in Azure. It is normally created for you in a region automatically when you create a virtual network there, as a resource in a resource group called `NetworkWatcherRG`, so before you use it, check that it exists in the region of the machines you are investigating. It includes the IP flow verify and next hop checks from the last lesson, plus the tools below, and a topology view that draws how the resources in a virtual network are connected.

### Connection troubleshoot: testing the whole path

**Connection troubleshoot** tests whether one resource can reach a destination, and it checks more than the network configuration. You give it a source (a virtual machine, a scale set, an Azure Bastion host or a v2 application gateway) and a destination (a virtual machine, an IP address, a fully qualified domain name or a URI) and a TCP or ICMP test. It then probes the path and reports whether the destination is `Reachable` or `Unreachable`, the latency, how many of the probes failed, and a hop-by-hop path. When it finds a fault on a hop, it names the type: for example a network security rule (and which rule), a user-defined route that sends traffic to a next hop of `None`, a DNS resolution failure, a guest operating system firewall blocking traffic, high CPU or memory on a machine, or **no process listening** on the destination port.

For our running example, the call looks like this:

```bash
az network watcher test-connectivity --resource-group rg-shop \
  --source-resource vm-web01 --dest-address 10.20.3.5 --dest-port 1433
```

Read the answer in this order: first `connectionStatus`, then the list of hops, then any `issues` on a hop. A result of `Unreachable` with an issue of type `NetworkSecurityRule` and a rule name tells you which rule to fix. An issue such as `NoListenerOnDestination` tells you the network is fine and you should be looking at the database service. Microsoft's documentation notes that connection troubleshoot used to require the Network Watcher agent extension on the source virtual machine and now supports an agentless experience, but older documentation and some command line paths still mention the extension, so if a test reports that the agent has stopped or is missing, check that first.

### Packet capture: when you need to see the packets

Sometimes the tools say everything is allowed and you still cannot explain the failure. **Packet capture** records the network packets going in and out of a virtual machine for a set time or until a size limit, and saves them to a file that you open in a tool such as Wireshark. Reading the capture, you can see exactly what happened to the connection. A TCP connection begins with the client sending a **SYN** packet and the server answering with **SYN-ACK**. If you see the client's SYN repeated and no reply, something on the way is dropping it. If you see a **reset** (RST) in reply, the destination received the packet and refused it. If the handshake completes and the failure comes later, the problem is in the application or its encryption, for example a certificate error.

Treat captures with care. They can contain passwords, tokens and personal data, so store them securely, delete them when the investigation ends, and capture only the machine and the time window you need. A capture left running also fills the disk of the machine it records on.

### AWS Reachability Analyzer

The AWS counterpart is **Reachability Analyzer**, part of the VPC service. You define a **path** with a source and destination (network interfaces, instances, gateways and so on), a protocol and a port, and then start an **analysis**. It examines the configuration of security groups, network ACLs, route tables and other components along the way, and either shows the hop-by-hop path or names the component that blocks it. The important point is that it is a configuration analysis: it does not send packets across your network. A "reachable" result therefore means the configuration allows the connection, not that the application will answer.

```bash
aws ec2 create-network-insights-path --source eni-0example \
  --destination eni-0example2 --protocol tcp --destination-port 1433
aws ec2 start-network-insights-analysis --network-insights-path-id nip-0example
```

The first command creates the path and prints its ID, and the second runs the analysis. You then read the result in the console, or with `aws ec2 describe-network-insights-analyses`, where an unreachable path lists an explanation naming the blocking component. AWS charges for each analysis run, which is small but means you should not run it in a loop.

### Checks on the machine itself

No cloud tool replaces the commands on the affected machine, and they answer what the cloud tools cannot: what the operating system sees. From web01, `Test-NetConnection` shows whether a TCP connection opens. On the database server, `ss -tlnp` on Linux, or `netstat -an` on Windows, lists the ports where a program is listening; if 1433 is missing, the database is not running or is bound to another address. `nslookup` or `Resolve-DnsName` show what name resolution returns, `tracert` and `traceroute` show the hops a packet takes, and `curl -v` shows how far an HTTP or HTTPS request gets. Use these first, because they take seconds and often finish the job.

### In practice

- Rules and routes look right for web01 and sql01, yet the connection fails. Run `test-connectivity` and read the first issue it lists. If it says `NoListenerOnDestination`, log in to sql01 and check with `ss -tlnp` or `netstat -an` whether SQL Server is running and listening on 1433, and whether the machine's firewall allows `10.20.2.4`.
- The tools disagree with what users see, for instance a result of `Reachable` while the application still fails. Take a packet capture on web01 for two minutes while a user retries, and look at whether the TCP handshake completes and what happens after it.
- In AWS, run Reachability Analyzer for the same pair. If it names a network ACL as the blocker, remember that ACLs are stateless and check the return direction too.

### Common mistakes

- Testing from a machine in a different subnet from the one that is failing.
- Reading "reachable" from a configuration analysis as proof that the application works; the service must still be listening.
- Leaving packet captures running, which fills disks and may collect sensitive data.
- Assuming Network Watcher exists in every region without checking.

### Key ideas

- Network Watcher is Azure's regional set of network diagnostics, including IP flow verify, next hop, connection troubleshoot, packet capture and topology.
- Connection troubleshoot probes a path and reports status, hops and the issue type, such as a named NSG rule, a bad route, DNS failure or no listener.
- Packet capture shows the real packets, so you can see a SYN with no reply or a reset.
- AWS Reachability Analyzer analyses configuration between two points and does not send traffic.
- The commands on the machine itself remain the first and fastest check.

### Key terms

- **Network Watcher**: Azure's toolset for network diagnostics, created per region.
- **Connection troubleshoot**: a probe test that finds where a path breaks and why.
- **Packet capture**: a recording of the network traffic on a machine.
- **Reachability Analyzer**: the AWS tool that analyses the configuration of a path without sending packets.
- **SYN**: the first packet of a TCP connection, asking to open it.

## Lesson 4: Flow logs

Every tool so far tests the network as it is now. But many problems are not there when you arrive: the connection failed at 03:12 and works again by the time you look, or the question is "who has been trying to connect to the database from outside?" For questions about the past you need a record, and in cloud networks that record is the **flow log**. This lesson explains what a flow log contains, how Azure and AWS produce them, how to read one record, and what they cost. The running example continues: web01 (`10.20.2.4`) talking to sql01 (`10.20.3.5`) on TCP 1433.

### What a flow log records

A **flow** is a conversation between two endpoints, identified by five values called the **5-tuple**: source address, destination address, source port, destination port and protocol. A flow log writes one summary entry for each flow over a short period, together with the decision the platform made about it, allow or deny, and usually counts of packets and bytes. It records metadata only. It never contains the content of the traffic, so you can see that web01 tried to connect to port 1433 but not what it asked the database.

Two things follow from this design. First, a flow log shows what the network did, which is what you need to prove that traffic did or did not arrive and which rule decided. Second, it only exists if it was switched on before the event. Turning flow logs on after an outage gives you nothing about the outage, which is why important networks have them enabled in advance.

### Flow logs in Azure

Azure produces flow logs through Network Watcher in two forms. **Network security group flow logs** record traffic at the NSG level. Microsoft has announced that they retire on 30 September 2027 and no longer allow new ones to be created, so for new designs you use **virtual network flow logs** instead. The newer type is enabled on a virtual network, a subnet or a network interface, covers all supported traffic in that scope without needing a log for each NSG, and also shows traffic decided by Virtual Network Manager security admin rules and the encryption state of traffic. Microsoft recommends turning off NSG flow logs on the same workload before enabling virtual network flow logs, otherwise you pay for duplicate records.

Both types write JSON files into a **storage account** in the same region, collecting data at one-minute intervals. The storage account must be a standard one, not premium. Flow logs can also feed **traffic analytics**, which processes them in a **Log Analytics workspace**, Azure's store for querying log data with the Kusto query language (modules 47 and 49 cover monitoring and queries in depth).

A virtual network flow record has fields such as a timestamp, the source and destination address and port, the protocol number (6 means TCP), a direction (`I` for inbound, `O` for outbound), a flow state, and counts of packets and bytes. Alongside the tuples the log names the **rule** that allowed or denied the flow. A denied inbound flow in our example would read like this:

```text
1663145998065,203.0.113.50,10.20.3.5,55188,1433,6,I,D,NX,0,0,0,0
```

Read it from left to right: at that time, a machine at `203.0.113.50` on source port 55188 tried to reach `10.20.3.5` on port 1433 over TCP, inbound, and the state `D` means the flow was denied. The `NX` is the encryption status, "not encrypted", and the four zeros show that no packets were exchanged. The record sits under a rule name in the file, and that name is what you take to the NSG to correct. Flow states are `B` for begin, `C` for continuing, `E` for end and `D` for deny. The exact fields depend on the log version, so check the schema documentation before you build queries against it.

### Flow logs in AWS

In AWS the feature is **VPC Flow Logs**. You create a flow log for a VPC, a subnet or a single network interface, choose which traffic to record (`ACCEPT`, `REJECT` or `ALL`) and a destination: CloudWatch Logs, an S3 bucket or Amazon Data Firehose. The default record is a line of space-separated fields, for example:

```text
2 123456789010 eni-1235b8ca123456789 172.31.9.69 172.31.9.12 49761 3389 6 20 4249 1418530010 1418530070 REJECT OK
```

The fields are the version, the account, the network interface, the source and destination addresses and ports, the protocol number (6 is TCP), packets, bytes, the start and end time, the action and a log status. Here a connection to port 3389 (remote desktop) was `REJECT`ed. AWS adds a useful detail: a record is rejected when a security group or a network ACL denies it, and because network ACLs are stateless, a flow log can show an `ACCEPT` for a request and a `REJECT` for the reply, which tells you the return rule is missing.

```bash
aws ec2 create-flow-logs --resource-type VPC --resource-ids vpc-0example \
  --traffic-type REJECT --log-destination-type cloud-watch-logs \
  --log-group-name vpc-flow-logs \
  --deliver-logs-permission-arn arn:aws:iam::111122223333:role/flow-logs-role
```

This command records only rejected traffic for the whole VPC into a CloudWatch log group, using an IAM role that lets the service write there. Recording only `REJECT` keeps the volume and cost down while still showing what is being blocked.

### Using flow logs to solve problems

Flow logs help in three ways. They answer "was the connection denied, and by which rule?", which turns a guess into evidence. They prove that traffic did or did not reach a destination, which settles arguments between the application team and the network team. And in a security review they show unexpected traffic, such as outside addresses probing port 1433 or 3389, or a server talking to a destination it never should.

Remember their limits. Records are written in batches, so they appear minutes after the event and are not a live view. They show decisions at the network layer, so they cannot tell you why an application returned an error after a successful connection. And they cost money twice: a charge for the volume of flow data collected, and a charge for storing it. Set a **retention** period that matches your policy, and do not keep records forever if nobody will read them.

### In practice

- A ticket says the database was unreachable between 03:00 and 03:20. The query to run against the logs is: all flows to `10.20.3.5` on port 1433 in that window with a denied decision, grouped by source address and rule name. If the only denied source is web01 and the rule is the same each time, you have the cause and the time it started, and you can compare that with the activity log.
- A security review asks who is probing the database. List denied inbound flows to the data subnet from outside addresses, grouped by source. A handful of repeated sources in the list is evidence you can hand to the security team.
- In AWS, `ACCEPT` then `REJECT` for the same pair of addresses and ports points at a network ACL that lacks the return rule.

### Common mistakes

- Enabling flow logs only after the problem happened and then finding nothing to read.
- Expecting to see the application data inside flow logs; they hold metadata only.
- Keeping flow logs forever and paying for storage nobody reads.
- Creating NSG flow logs for a new design, when virtual network flow logs are the supported choice.

### Key ideas

- A flow log records one summary per flow: 5-tuple, direction, decision and counts, never the content.
- Logs only exist from the moment they are turned on, and appear minutes late.
- Azure virtual network flow logs replace the retiring NSG flow logs; they go to a storage account and can be analysed in Log Analytics.
- AWS VPC Flow Logs go to CloudWatch Logs, S3 or Firehose and mark each record `ACCEPT` or `REJECT`.
- They answer which rule denied a connection, whether traffic arrived, and what unexpected traffic exists.
- Volume and storage both cost money, so choose the scope, traffic type and retention deliberately.

### Key terms

- **Flow log**: a record of the connections on a network and whether each was allowed.
- **5-tuple**: source address, destination address, source port, destination port and protocol.
- **Retention**: how long a log is kept before it is deleted.
- **ACCEPT / REJECT**: the AWS flow log result for a connection.
- **Log Analytics workspace**: Azure's store for querying logs.

## Lesson 5: Common mistakes

After a few months of cloud support, you notice that the faults repeat. The tickets look different, but the causes come from a short list, and knowing the list lets you check the likely causes first instead of starting from nothing. This lesson walks through that list, one cause at a time, using the same example as the rest of the module: `web01` at `10.20.2.4` cannot reach `sql01` at `10.20.3.5` on TCP 1433. For each cause it says what the symptom looks like and which tool confirms it, so you can connect the method of lesson 1 with the tools of lessons 2 to 4.

### Rules that exist but never match

The most frequent fault is not a missing rule but a rule that does not do what its author intended. An allow rule for port 1433 was added with priority 200, while an older deny rule has priority 100, so the deny is checked first and wins. Or the rule was added to the NSG of the web subnet when the traffic is blocked at the data subnet. Or its source is `10.20.2.0/24` while the web servers have moved to a new subnet, `10.20.4.0/24`.

The symptom is a timeout, because a denied packet is silently dropped. IP flow verify gives the proof: it reports `Deny` and the name of the deciding rule. The fix is to correct the rule, not to add a second one on top. If you only add more allow rules with larger priority numbers, the list grows, nobody can tell which are needed, and the original deny keeps winning.

### The wrong direction, or a second layer

Traffic has a direction, and a rule applies to only one. An inbound rule on the database side does not let the web server send the traffic out; if the web server's interface has an outbound deny, the packet never leaves. In Azure NSGs the reply to an allowed connection is allowed automatically because they are stateful. In AWS a network ACL is stateless, so a rule allowing inbound 1433 must be matched by an outbound rule for the reply ports, which are high temporary numbers (commonly 1024 to 65535). Forgetting the return rule gives a strange symptom: the request arrives, as flow logs show an `ACCEPT`, and the reply is rejected.

There is also the second layer: a team fixes the subnet NSG, and a different NSG on the network interface still blocks. Effective security rules, which merge all layers for one interface, catch this. Security groups in AWS behave the same way when several are attached to one interface: the rules from all of them are combined, and a network ACL on the subnet applies on top.

### New things that the old rules do not cover

A new subnet, a new virtual machine or a new network interface is covered by different NSGs and route tables than the old ones, or by none. A web server redeployed into a new subnet might be outside the source range that the database allows. Scale sets add machines with addresses nobody listed. The symptom appears right after a deployment and affects only the new machines, which is a strong clue: if web01 works and web02 does not, compare their subnets, their NSGs and their effective rules instead of testing what is the same.

### Routing and peering

When the source and destination are in different virtual networks, the path depends on peering (module 32) or a gateway. Peering must be set up in both directions, and options such as allowing forwarded traffic or gateway transit must be enabled where traffic goes through a gateway or appliance. A custom route that sends all traffic, `0.0.0.0/0`, to a firewall appliance is a classic: if the appliance has no rule allowing the internal traffic, or IP forwarding is not enabled on its interface, packets are dropped there. The tools are the effective routes (does the next hop look right?), next hop, and connection troubleshoot, which can name issues such as a missing route, a blackhole route or forwarding not enabled.

### DNS

If the name resolves to the wrong address, everything after it can be perfect and still fail. The name might resolve to a public address instead of the private one, to an old address left over from before a migration, or not at all because a private DNS zone is not linked to the virtual network (module 37). `Resolve-DnsName` or `nslookup` from the affected machine shows the answer in seconds. Always run it first when a service is addressed by name.

### The service itself and the machine's firewall

When the network is fine, the fault is on the destination. The database may be stopped, listening on a different port, or listening only on `127.0.0.1`, which is the machine itself and not reachable from outside. The operating system firewall, such as Windows Firewall or `iptables`, may allow only some sources. A **connection refused** reply, or a connection troubleshoot issue saying no process is listening, points here, and `ss -tlnp` or `netstat -an` on the destination confirms it. No change to NSGs will help, and adding one wastes time and opens things up for no reason.

### When a fix does not last

Sometimes you fix it, the ticket closes, and a week later the problem is back. The usual reason is **drift**: the live resources were changed by hand, but the infrastructure-as-code template that created them still has the old values, so the next deployment overwrites your fix. That is the case in our example if the deployment at 17:00 reset the rule. After any manual fix, change the template as well, in the same piece of work, and run the deployment's preview to confirm the live state and the template now agree.

Close the ticket properly. Retest from the original source with the original test, and record the root cause (the underlying reason, not the symptom), the fix, and the evidence. "Port 1433 connection from web01 now succeeds; cause was rule priority; template updated" is a complete note.

### In practice

A quick checklist for "A cannot reach B on port P", in the order you run it:

```text
1. Does the name resolve to the right private address?
2. Is the source's outbound traffic allowed (effective rules, IP flow verify)?
3. Is there a route to the destination (effective routes, next hop)?
4. Is the destination's inbound traffic allowed?
5. Is something listening on the port (Test-NetConnection, ss -tlnp)?
6. What changed recently (activity log, deployment history)?
```

When step 4 shows the web subnet is not allowed to reach the database subnet, create the narrowest rule, with a priority number lower than the deny it must beat:

```bash
az network nsg rule create --resource-group rg-shop --nsg-name nsg-data \
  --name allow-web-to-sql --priority 90 --direction Inbound --access Allow \
  --protocol Tcp --source-address-prefixes 10.20.2.0/24 \
  --destination-address-prefixes 10.20.3.0/24 --destination-port-ranges 1433
```

The command adds an inbound allow rule to `nsg-data` that permits TCP 1433 from the web subnet to the data subnet only. After it, retest from web01, then update the template so the rule survives the next deployment.

### Common mistakes

- Allowing `Any` as the source "temporarily" and never removing it.
- Fixing the live resources and leaving the infrastructure-as-code template unchanged.
- Closing the ticket without retesting from the original source.
- Not writing down the root cause, so the same fault returns.

### Key ideas

- Most faults are one of: a rule that never matches, a wrong direction or a second layer, a new subnet or interface, routing or peering, DNS, the destination service, or drift.
- A timeout points at rules or routes, a refusal at the service, a name error at DNS.
- The tools map to the causes: effective rules and IP flow verify, effective routes and next hop, connection troubleshoot, flow logs and the commands on the machine.
- The narrowest fix is one port from one source range.
- A fix is finished only when it is retested from the original source, put in the template and written down.

### Key terms

- **Root cause**: the underlying reason for a failure, not just the symptom.
- **Narrowest rule**: the smallest change that allows only what is needed.
- **Drift**: live settings that no longer match the template that created them.
- **Retest**: repeating the original failing test after the fix.
- **Peering**: a link between two virtual networks that lets them exchange traffic.

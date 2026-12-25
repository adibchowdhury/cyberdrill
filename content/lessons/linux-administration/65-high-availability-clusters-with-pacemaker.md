# Module 65: High Availability Clusters with Pacemaker

A high availability cluster keeps a service running when a server fails. Two or more nodes watch each other, and when one stops responding the others start its services, usually with a floating IP address and shared storage so users notice only a short pause. On RHEL-family systems the tools are Corosync (messaging and membership), Pacemaker (the resource manager) and `pcs` (the command line). Ubuntu and Debian ship the same components, but package names and some `pcs` syntax differ between versions, so check `pcs --version` and the distribution's documentation. Practise on lab machines only: several commands in this module deliberately fence or crash a node. Addresses in the examples are documentation addresses from 192.0.2.0/24.

## Lesson 1: Cluster concepts: quorum, split brain and fencing

Picture the shop's web server on `node1`. If the machine dies at 03:00, the shop is closed until someone wakes up, notices and fixes it. A high availability cluster removes that wait: a second machine, `node2`, watches the first, and when `node1` stops answering it starts the same service itself. That sounds simple, but one question makes it dangerous. When `node2` stops hearing from `node1`, is `node1` really dead, or has only the network between them failed? If `node1` is still alive and still writing to the shared disk while `node2` starts the same service and writes there too, the data is destroyed. This lesson explains the three ideas that make a cluster answer that question safely: quorum, split brain and fencing. You will be able to say what each protects against and why a cluster without fencing is not safe.

### What a cluster does

A **cluster** is a group of servers, called **nodes**, that cooperate so a service survives the loss of a node. The nodes exchange small "I am alive" messages, the **heartbeat**, over the network. Each node knows the **membership**: which nodes are currently in the group. When the membership changes because a node stopped answering, software called the **resource manager** decides what to do: which services (the cluster calls them **resources**) must now start on which surviving node.

On Red Hat systems the work is split between two programs. **Corosync** carries the heartbeat and keeps track of membership. **Pacemaker** is the resource manager that starts, stops and moves services. You configure both with the command `pcs`. The next lessons build a working cluster. This lesson is about the rules that stop it from doing harm.

### Quorum: only a majority may act

Suppose the cluster has three nodes and the network splits so that `node1` can see only itself, while `node2` and `node3` can see each other. Each side believes the other side is down. If both sides start the service, you have two copies of the shop.

**Quorum** prevents this. Every node holds one vote, and a group of nodes may act only if it holds a majority of the votes: more than half of all of them. After the split, `node2` and `node3` hold two of three votes, so they have quorum and continue. `node1` holds one vote, so it has no quorum and stops its resources. There can never be two majorities, so there can never be two sides both acting. A cluster that has lost quorum stops its resources on purpose, which is the safe choice.

The arithmetic has a consequence. Two nodes cannot have a clear majority, because after a split each has exactly half. Clusters with an even number of nodes need a tiebreaker. Corosync has a special `two_node` mode in which a surviving node is allowed to keep running, and in that setup it is fencing, described below, that decides who wins. For larger or more robust clusters you add a **quorum device**: a small separate server running `corosync-qnetd`, which each node reaches through `corosync-qdevice` and which casts an extra vote.

### Split brain: two nodes in charge

**Split brain** is the failure that quorum and fencing exist to prevent. The nodes lose contact with each other, but both stay up, and each decides to take over. If they both mount the same shared filesystem, they write over each other's changes and corrupt it. If they both claim the same IP address, clients reach one or the other unpredictably. The damage is silent, and it often shows up days later.

Look at the diagram and follow the sequence. The nodes lose contact, the cluster has to decide who is still allowed to act, and a node that cannot be proven dead is cut off before its resources are started elsewhere.

{{visual:cluster-fencing}}

### Fencing: making sure the other node is really gone

Quorum tells a node whether it may act. It does not help when a node hangs rather than dies. A node stuck in a kernel lock-up cannot talk to the cluster, yet it may wake up a minute later and write to the shared disk. The surviving node cannot tell "dead" from "frozen" by waiting.

**Fencing**, also called **STONITH** ("shoot the other node in the head"), removes the uncertainty by forcing the node offline. The cluster does something to the node that is certain to stop it: cut its power, reset it through its management controller, or block its access to the shared storage. Only after the fencing action succeeds does the cluster start the failed node's resources elsewhere. If fencing fails, the cluster waits instead of guessing, because waiting costs an outage while guessing wrong costs data.

Fencing needs a **fence agent** that matches your hardware. `fence_ipmilan` talks to the management controller (IPMI or BMC) built into most servers and can power-cycle the machine. `fence_scsi` uses SCSI persistent reservations on shared storage to lock a node out of the disk. Virtual machines use an agent for their hypervisor or cloud. The fence device must not share a weakness with the node it fences. A power switch on the same power feed, or a controller reached only over the same network, may fail together with the node.

Production clusters keep the property `stonith-enabled=true`, which is the default. (Newer Pacemaker releases, from 3.0, call it `fencing-enabled`. The Red Hat releases this module follows use `stonith-enabled`, so check which name your version accepts.) It is tempting to turn it off to get a cluster to start in a lab, and it works, but it removes the protection that justifies the cluster. A cluster without fencing and with shared storage is not highly available. It is a data-corruption risk with extra steps.

### In practice

- You inherit a cluster and want to know whether it is healthy. `pcs quorum status` shows how many votes exist, how many are present and whether the cluster is quorate. The tool `corosync-quorumtool -s` prints similar information from Corosync directly.
- You are asked whether the cluster can survive losing a node. `pcs stonith list` shows which fence agents are installed, and `pcs property config stonith-enabled` shows whether fencing is on. If the answer is `false`, that is the first thing to raise.
- A new colleague proposes four nodes. You point out that a four-node cluster split two against two has no majority on either side, and propose three nodes or a quorum device.

### Common mistakes

- Building a two-node cluster with no fencing device and hoping network redundancy is enough.
- Using fencing that depends on the same power feed or network as the node it is supposed to kill.
- Adding an even number of nodes without a tiebreaker.
- Disabling STONITH to silence a startup problem and leaving it that way.

### Key ideas

- A cluster restarts a failed node's services elsewhere, but it must be sure the node is really out of action first.
- Quorum is a majority of votes. Only the group with quorum may run resources, so two sides can never both act.
- Split brain is two nodes both believing they are in charge, and it corrupts shared data.
- Fencing forces an unreachable node offline, and the cluster starts its resources elsewhere only after fencing succeeds.
- Two-node clusters need `two_node` mode and fencing, or a quorum device, to break ties.

### Key terms

- **Node**: one server in a cluster.
- **Heartbeat**: the small messages nodes exchange to show they are alive.
- **Quorum**: a majority of cluster votes, needed to act.
- **Split brain**: nodes that cannot see each other both believing they are in charge.
- **STONITH / fencing**: forcing a failed or unreachable node offline.
- **Quorum device**: an outside vote that breaks ties in a small cluster.

## Lesson 2: Corosync and Pacemaker with pcs

You now know what a cluster must guarantee. This lesson builds one: two lab machines, `node1` and `node2`, that form a cluster named `labcluster`. The steps follow the RHEL 8 and 9 workflow. Doing the preparation correctly matters, because most "the cluster will not start" problems come from a missing firewall rule, a name that does not resolve or a clock that is wrong, not from the cluster software. By the end you will know what each piece does, what to prepare on every node, how to create the cluster from one node, and how to read the first status output.

### What runs where

Three pieces run on every node. **Corosync** is the messaging and membership layer from Lesson 1: it sends the heartbeat and decides who is in the cluster. **Pacemaker** is the resource manager that decides where services run and carries out starts, stops and moves. The third piece is `pcsd`, a daemon that lets the `pcs` command talk to every node. Without it you would have to configure each node by hand and keep the settings identical yourself. `pcsd` signs in to the other nodes using a dedicated operating-system account called `hacluster`, which the package creates.

Configuration lives in two places. Corosync's settings, such as the node list and heartbeat links, go in `/etc/corosync/corosync.conf`, which has to be identical on every node. `pcs` writes it for you and copies it to all of them. Pacemaker's settings and resources are stored in the **cluster information base** (CIB), a database the cluster itself synchronises. You change the CIB with `pcs` commands, not by editing a file.

### Preparing every node

Before the cluster exists, prepare each node in the same way. Install the packages, start `pcsd` so that it comes up after reboots, give the `hacluster` account a password, and open the firewall:

```bash
sudo dnf install -y pcs pacemaker fence-agents-all
sudo systemctl enable --now pcsd
sudo passwd hacluster
sudo firewall-cmd --permanent --add-service=high-availability
sudo firewall-cmd --reload
```

`fence-agents-all` installs the fence agents from Lesson 1. The `high-availability` service is a predefined firewalld service that opens every port the cluster uses, so you do not have to look up the numbers. If you skip it, the nodes can authenticate with each other over the `pcsd` port yet never form a cluster, because the heartbeat traffic is blocked.

Use the same password for `hacluster` on all nodes, because `pcs` needs it once to authenticate them. Beyond the packages, three things must be right. Each node must resolve the others' names: entries in `/etc/hosts` are fine in a lab. Clocks must be in sync (Module 35 covers time synchronisation), because timestamps in the logs of different nodes must line up, and certificates and tokens can depend on it. And, ideally, the heartbeat has its own network. If a busy application network drops heartbeats, the cluster believes nodes have failed. Corosync supports several links, so you can give it a second path.

### Creating the cluster

From one node only, authenticate the nodes to each other, create the cluster, start it and enable it at boot:

```bash
sudo pcs host auth node1 node2 -u hacluster
sudo pcs cluster setup labcluster node1 node2
sudo pcs cluster start --all
sudo pcs cluster enable --all
sudo pcs status
```

`pcs host auth` asks for the `hacluster` password and stores a token, so later commands need no password. `pcs cluster setup` writes `corosync.conf` on both nodes and prepares the cluster. `pcs cluster start --all` starts Corosync and Pacemaker everywhere. The `enable` step is easy to forget: without it the cluster services do not start after a reboot, and a node that restarts does not rejoin by itself. That is sometimes chosen on purpose, so that an administrator checks a fenced node before it returns.

### Reading pcs status

`pcs status` is the first command to run whenever you suspect a problem. Its output starts with the cluster name and the current designated coordinator, then lists the nodes and the resources:

```
Cluster name: labcluster
Cluster Summary:
  * Stack: corosync
  * Current DC: node1 - partition with quorum
  * 2 nodes configured
Node List:
  * Online: [ node1 node2 ]
```

The words to look for are `partition with quorum`, which means the cluster may act, and the `Online` list, which names the nodes that are members. Nodes marked `OFFLINE` or `UNCLEAN` need attention, since an unclean node is one whose state the cluster is unsure about, and fencing may follow. To see the heartbeat links themselves, run `sudo corosync-cfgtool -s` on a node. It lists each link and whether it is connected.

A new cluster with fencing on and no fence device configured will show a warning and refuse to start resources. That is correct behaviour, not a bug. Configure a fence device before you add resources. Lab clusters often use a virtual-machine fence agent for that.

### In practice

- Two nodes show as `Online` in `pcs status` but resources never start. The output also complains that no fencing devices exist. You add a fence device for each node, which is the supported fix, rather than disabling STONITH.
- `pcs host auth` fails on one node. The `hacluster` passwords differ, or `pcsd` is not running there. `sudo systemctl status pcsd` and a password reset fix both.
- After a planned reboot a node does not come back into the cluster. `pcs cluster enable --all` was never run, so you start it by hand with `sudo pcs cluster start node2` and enable it.

### Common mistakes

- Forgetting the firewall rule, so nodes authenticate but cannot form a cluster.
- Different passwords for `hacluster` on each node.
- Skipping `pcs cluster enable --all`, so the cluster does not start after a reboot.
- Editing `corosync.conf` on one node only.

### Key ideas

- Corosync carries the heartbeat and membership. Pacemaker decides where resources run. `pcsd` lets `pcs` manage every node.
- Prepare every node first: packages, `pcsd` running, the same `hacluster` password, the `high-availability` firewall service, resolvable names and synchronised clocks.
- Run `pcs host auth`, `pcs cluster setup`, `pcs cluster start --all` and `pcs cluster enable --all` from one node.
- `corosync.conf` is written by `pcs` and must stay identical. Resources live in the CIB.
- Start every investigation with `pcs status`.

### Key terms

- **Corosync**: the cluster messaging and membership layer.
- **Pacemaker**: the resource manager that starts, stops and moves services.
- **pcs**: the command-line and daemon interface for both.
- **pcsd**: the daemon that lets `pcs` manage every node.
- **CIB**: the cluster information base that stores resource configuration.

## Lesson 3: Resources, groups and constraints

A running cluster does nothing useful until you tell it what to look after. The shop needs a web server and an address that customers can reach no matter which node runs it. In cluster language those are resources, and a cluster is mostly a set of rules about where each one may run. After this lesson you will be able to create resources from the right agent, keep related ones together and in the right order, and steer where they run without making them bounce around.

### What a resource is

A **resource** is anything the cluster starts, stops and watches: a floating IP address, a mounted filesystem, a database, a web server. Pacemaker does not know how to control each of these itself. It uses **resource agents**, small scripts that follow a common contract: start the thing, stop it, and report whether it is running. Agents are named by a standard, a provider and a name. `ocf:heartbeat:IPaddr2` manages a floating IP, `ocf:heartbeat:Filesystem` mounts a filesystem, and `ocf:heartbeat:apache` manages the Apache web server. There is also `systemd:<unit>`, which lets the cluster control any ordinary systemd service, such as `systemd:httpd`. `pcs resource list` shows which agents are installed.

### The monitor operation

Every resource needs a **monitor operation**: a check the cluster runs at a set interval, for example every 30 seconds. The monitor is how the cluster learns that a service has failed. Without one, Pacemaker starts the resource and assumes it stays up, so a crashed web server is never noticed and no recovery happens. When you create a resource with `pcs`, it adds a monitor for you, using the interval the resource agent suggests or 60 seconds if the agent gives none, so you normally set the interval yourself and check it with `pcs resource config`. When a monitor reports a failure, the cluster's default is to restart the resource on the same node. It moves the resource elsewhere only when a start fails, or when the failure count passes the resource's `migration-threshold`, which Lesson 5 explains.

### Groups

The web server is useless without the IP address, and the IP address is useless without the web server. They must run on the same node, and in a sensible order. A **group** expresses this directly: its members start in the order listed, stop in the reverse order and always stay on the same node. It is the simplest way to build one service. Here, the address comes first, then the web server:

```bash
sudo pcs resource create web_ip ocf:heartbeat:IPaddr2 \
  ip=192.0.2.50 cidr_netmask=24 op monitor interval=30s --group webgroup
sudo pcs resource create web_srv systemd:httpd \
  op monitor interval=30s --group webgroup
```

The first command creates a resource named `web_ip` that holds `192.0.2.50/24` on whichever node it runs on, with a monitor every 30 seconds, and puts it in a new group called `webgroup`. The second adds `httpd` to the same group. Read `op monitor interval=30s` as "and monitor it every 30 seconds". A systemd service controlled by the cluster must **not** also be enabled in systemd, so run `sudo systemctl disable httpd` on both nodes. Otherwise systemd starts it at boot on both nodes while the cluster believes it is running on one.

### Constraints

A group covers the common case. For everything else there are **constraints**, rules that limit where and when resources run. They come in three kinds. A **location** constraint says which nodes a resource prefers or must avoid. An **order** constraint says that one resource must start before another. A **colocation** constraint says resources must run on the same node, or must never run on the same node. A group is shorthand for order and colocation constraints combined.

Preferences are expressed as scores. A score of `100` is a mild preference and `INFINITY` is a requirement. To make `node1` the preferred home for the web service:

```bash
sudo pcs constraint location webgroup prefers node1=100
```

### Stickiness

What should happen when `node1` fails, the group moves to `node2`, and then `node1` returns? With a location preference alone, the cluster moves the group back as soon as it can, causing a second interruption for no reason. **Stickiness** is the counterweight: a score that expresses how strongly a resource prefers to stay where it already runs. Set a default for all resources:

```bash
sudo pcs resource defaults update resource-stickiness=200
```

Pacemaker adds up the scores for each node and picks the highest. After the failure the group runs on `node2`, which gives `node2` a score of `200` from stickiness. `node1` has only its location preference of `100`, so the group stays on `node2` after `node1` returns. Had the stickiness also been `100`, the two nodes would tie, and you could not predict the result. Set stickiness to zero if you want resources to always return to the preferred node, and plan a quiet moment for that move. Whatever values you choose, write them down with the reason, because the next administrator will otherwise see a resource that "refuses to move back" and not know that this was your design. The syntax of `pcs resource defaults` has changed between versions, so use `update` as shown on current releases.

Review what you have created. The first command lists constraints, so you can see the preference you added, and the second prints every resource with its options and operations, which is the quickest way to check that each one has a monitor:

```bash
sudo pcs constraint
sudo pcs resource config
```

### In practice

- You are asked to build a highly available web service. You create the IP and the web server in one group, disable `httpd` in systemd, and check `sudo pcs status`. The group should show `Started node1`.
- The IP and the web server end up on different nodes. They were created as separate resources with no colocation. Put them in a group, or add a colocation constraint.
- After a failure, the service flips back to `node1` the moment it returns and users see another outage. You raise the default stickiness so the group stays on the node it recovered to.

### Common mistakes

- Leaving the service enabled in systemd as well as in the cluster.
- Creating resources separately and forgetting colocation, so the IP and the service end up on different nodes.
- Setting a location preference that outweighs stickiness, so resources fail back at awkward times.
- Copying a `pcs` command from an old guide: the `resource defaults` syntax changed between versions.

### Key ideas

- A resource is anything the cluster manages, and a resource agent knows how to start, stop and monitor it.
- Every resource needs a monitor operation, or failures go unnoticed.
- A group starts members in order, stops them in reverse and keeps them on one node.
- Location, order and colocation constraints control where and when resources run, using scores.
- Stickiness keeps a recovered resource on the node it moved to.

### Key terms

- **Resource agent**: a script that knows how to start, stop and monitor a resource.
- **Group**: resources started in order and kept together.
- **Constraint**: a rule for location, order or colocation.
- **Score**: a number that expresses how strongly the cluster prefers a placement. `INFINITY` means a requirement.
- **Stickiness**: a resource's tendency to stay where it runs.

## Lesson 4: Floating IP and shared filesystem failover

The web server from the last lesson serves pages, but the pages and the customer data live on the failed node's own disk, and the second node has none of them. For a real service to fail over, its data has to be reachable from whichever node takes over. This lesson adds shared storage to the group and explains the rules that keep it safe: why an ordinary filesystem may be mounted on only one node at a time, how the volume, mount, address and service must start in sequence, and how clients find the service after it moves. You will finish with the complete active/passive pattern, in which one node runs everything and the other waits.

### The pieces of an active/passive service

In an **active/passive** cluster, one node, the active one, runs the whole service and the other waits as a standby. A typical service has four parts that must start and stop together: the storage, the mounted filesystem, the address and the program. The shared storage is a disk that both nodes can see, for example from a SAN or iSCSI target (Module 23). Both nodes can see it, but only one may use it at a time.

The order of the parts is fixed by what depends on what. The volume group has to be active before a filesystem on it can be mounted, the filesystem must be mounted before the service can read its data, and the address should come up before clients are sent to the service. So the group starts in this order: activate the volume, mount it, bring up the IP, start the service. Stopping happens in reverse: stop the service, take down the address, unmount, deactivate. Groups give you this behaviour for free, since members start in the listed order and stop in the opposite one.

### Why only one node may mount it

An ordinary filesystem such as XFS or ext4 assumes it is the only writer. It keeps recent changes in memory and expects the disk to change only through itself. If two nodes mount the same filesystem at once, each caches its own view and writes its own changes, and the filesystem is corrupted within minutes, often beyond repair. Mounting it on both nodes is therefore the worst mistake in an HA cluster, and fencing, from Lesson 1, is what stops a hung node from writing to the disk after another node has taken over.

Two consequences follow. Never put the shared filesystem in `/etc/fstab` on either node, because the operating system would mount it at boot on both. The cluster mounts it, by means of a `Filesystem` resource. And keep the volume group from being activated on both nodes at the same time, which the `LVM-activate` agent does, using `vg_access_mode=system_id` for the simple case. The volume group is then owned by one node's system ID, and only that node can activate it. The alternative is a **cluster filesystem** such as GFS2, which really is designed for several nodes to mount at once, but it needs extra components, including a distributed lock manager, and is beyond a basic active/passive lab.

### Building the full group

Add the storage resources ahead of the existing address and service with `--before`:

```bash
sudo pcs resource create web_vg ocf:heartbeat:LVM-activate \
  vgname=vg_ha vg_access_mode=system_id --group webgroup --before web_ip
sudo pcs resource create web_fs ocf:heartbeat:Filesystem \
  device=/dev/vg_ha/lv_data directory=/var/www fstype=xfs \
  --group webgroup --before web_ip
```

The group `webgroup` now holds four resources in the order `web_vg`, `web_fs`, `web_ip`, `web_srv`. `device` is the logical volume, `directory` is where it will be mounted, and `fstype` is the filesystem type. The volume group and logical volume must already exist, created once with the tools from Module 21 on one node. The web server's data, here the content of `/var/www`, must live on this shared filesystem. If it sits on each node's own disk, the second node serves different pages after a failover.

### How clients find the service

Clients must never connect to `node1` or `node2` directly. They use the **floating IP**, `192.0.2.50`, which is not the address of any machine but an extra address that the `IPaddr2` resource adds to a network interface on the active node. When the group moves, the old node removes the address and the new node adds it. The agent also announces the change on the local network with ARP messages, so that switches and neighbours learn that the address now belongs to a different machine. The client keeps using the same address, and sees only a short pause while the group starts.

Because the service configuration is read from each node's own disk, keep it the same on both. If `httpd.conf` differs, the service behaves differently after a failover, even though the data is the same.

### Checking that it works

Find where everything runs, test the address, and confirm that the filesystem is mounted on the active node only:

```bash
sudo pcs status resources
ip -brief address show
curl -s http://192.0.2.50/
findmnt /var/www
```

`pcs status resources` shows each resource and the node it started on. `ip -brief address show` on the active node lists `192.0.2.50` among its addresses, and on the passive node it is absent. `findmnt /var/www` prints a line on the active node and nothing on the passive one. If it prints on both, stop and investigate before anything else, because two active mounts of one filesystem are the exact situation fencing was meant to prevent, and every further minute raises the risk of corruption.

### In practice

- Users report the site shows old content after a failover. You run `findmnt /var/www` on both nodes and find the site is served from a local copy, because the shared mount was missing. The group order and the data path were wrong.
- After a test failover the filesystem will not mount on the new node. `pcs status` shows `web_vg` failed. The volume group is still claimed by the old node's system ID, so you check that the old node was really fenced and read the failed action in `pcs status` before touching anything.
- A colleague asks for a quick way to test. You run `curl -s http://192.0.2.50/` from a third machine before and after a failover. The same address answers both times.

### Common mistakes

- Putting an ext4 or XFS volume in `/etc/fstab` on both nodes.
- Setting up shared storage without fencing, so a hung node can still write while the other takes over.
- Clients using a node's own IP address instead of the floating one.
- Storing the web content on local disk, so the second node serves something different.

### Key ideas

- An active/passive service has storage, filesystem, address and program, started in that order and stopped in reverse.
- An ordinary filesystem must be mounted on one node at a time. The cluster mounts it, never `/etc/fstab`.
- `LVM-activate` with `vg_access_mode=system_id` keeps the volume group active on one node only. GFS2 is the cluster filesystem for several writers.
- Clients use the floating IP, which moves with the group.
- Service data must be on the shared filesystem, and configuration must match on both nodes.

### Key terms

- **Floating IP**: a service address that moves between nodes.
- **LVM-activate**: the resource agent that activates a volume group on the active node.
- **Active/passive**: one node runs the service while the other waits.
- **GFS2**: a cluster filesystem that can be mounted on several nodes at once.

## Lesson 5: Testing failover and maintenance mode

A cluster that has never failed over is a guess. It may look perfect in `pcs status` and still fail the first time it is needed, because of a missing firewall rule, a fence device with the wrong password or a service that does not start on the second node. This lesson gives you the controls for testing a cluster on purpose and for working on it afterwards without triggering failovers by accident: standby, move, maintenance mode and cleanup. You will learn what each does, when to use which, and how to read the log to understand a decision.

### Taking a node out: standby

Suppose `node1` needs kernel updates. You do not want to just reboot it, because the cluster would count that as a failure and fence it. Put the node into **standby** first. A standby node stays in the cluster but is not allowed to run resources, so everything on it moves to another node in an orderly way:

```bash
sudo pcs node standby node1
sudo pcs status
sudo pcs node unstandby node1
```

After the first command, `pcs status` shows `node1` as `standby` and the group started on `node2`. Patch and reboot `node1`, then run the last command to let it take resources again. Whether resources return to `node1` depends on your location preference and stickiness from Lesson 3.

### Moving a resource: move and clear

To move one group on request, for example to rebalance load, use `pcs resource move`:

```bash
sudo pcs resource move webgroup node2
sudo pcs resource clear webgroup
```

The `move` command works by adding a constraint that forces the group off its current node, and Red Hat's documentation tells you to remove it afterwards with `pcs resource clear` (or `pcs constraint delete`). Skip the `clear` and the constraint stays, which can stop the group from running on its original node when you later need it to. Clearing does not necessarily move anything back. Where the group runs afterwards depends on the scores.

### Maintenance mode

Sometimes you must restart a service or edit its configuration, and you do not want the cluster to react. If you stop `httpd` by hand, the monitor sees it down, restarts it, or counts a failure. **Maintenance mode** tells the cluster to leave resources alone: it stops starting, stopping and recovering them while the mode is on.

```bash
sudo pcs property set maintenance-mode=true
# restart services, edit configuration
sudo pcs property set maintenance-mode=false
```

The danger is forgetting the second command. A cluster left in maintenance mode will not handle a real failure, and `pcs status` is the only place where that is shown. Make a habit of checking `pcs status` before you end any maintenance window. The same applies to a node left in standby: it is healthy and in the cluster, but it carries no load, so the cluster has no spare capacity until someone notices.

### Failures, failure counts and cleanup

Each time a resource fails on a node, Pacemaker adds to a **failure count** for that resource on that node. What the count does depends on the resource option `migration-threshold`, the number of failures after which the node is no longer allowed to run that resource. Its default is `INFINITY`, a very large number, so by default a failing monitor leads to a restart on the same node again and again and never to a move. Set a small value, for example `pcs resource defaults update migration-threshold=3`, if you want a resource to move after three failures. There are two exceptions. A failed start sets the count to `INFINITY` at once, because the property `start-failure-is-fatal` is true by default, so the resource moves immediately. A failed stop makes the cluster fence the node when fencing is enabled, since it is the only safe way to start the resource elsewhere. Once a node is excluded, it stays excluded until the resource's `failure-timeout` passes or you clear the history, and repairing the cause does not clear it by itself. **Cleanup** clears the history and makes the cluster look at the resource again:

```bash
sudo pcs resource cleanup web_srv
```

`pcs status` lists failed actions near the bottom. Read them: the message names the resource, the node and the operation that failed. Then read the log to see why a decision was made, since Pacemaker logs each one:

```bash
sudo journalctl -u pacemaker -u corosync --since "1 hour ago"
```

### Testing failures for real

A clean `standby` shows that the cluster can move a service when everything is healthy. It does not show that it survives a real failure, and the failures you fear are not polite. In a lab, test the harder cases one at a time: stop the service by killing its process and watch the monitor restart or move it, cut a node's network link to see whether the other node fences it, and crash a node outright. On the node you want to lose, `echo c | sudo tee /proc/sysrq-trigger` forces a kernel crash. Watch from the surviving node that the lost node is fenced, the group starts there, `curl -s http://192.0.2.50/` answers again, and the crashed node can rejoin afterwards.

`pcs stonith fence node2` really fences a node, which means rebooting or powering it off, and it is a quick way to test that your fence device works. Do these tests only in a lab or in a booked change window on a production cluster. Afterwards, write down what you saw and how long the pause lasted, so you can tell the business what to expect and notice if a later change makes failover slower.

### In practice

- Patch night for a two-node cluster: standby `node1`, patch and reboot it, unstandby it, confirm with `pcs status`, then repeat for `node2`. Users see one short pause per node.
- A resource shows `Failed Resource Actions` and will not restart after you fixed the missing config file. You run `pcs resource cleanup web_srv` and the cluster starts it.
- An engineer ran `pcs resource move webgroup node2` last week. `pcs constraint` shows a leftover location constraint. You clear it with `pcs resource clear webgroup`.
- After maintenance, `pcs status` shows `maintenance mode`. You turn it off before closing the ticket.

### Common mistakes

- Leaving maintenance mode on, so a real failure is never handled.
- Forgetting `pcs resource clear` after a move, so the resource stays pinned.
- Testing only a clean stop, never a crash or a network cut.
- Running a failover test on a production cluster without a change window.

### Key ideas

- Standby moves resources off a node in an orderly way, so you can patch it. Unstandby brings it back.
- `pcs resource move` creates a constraint, so follow it with `pcs resource clear`.
- Maintenance mode stops the cluster reacting while you work, and must be switched off afterwards.
- Failure counts exclude a node for a resource only once `migration-threshold` is reached (the default is `INFINITY`), and `pcs resource cleanup` clears them after the fix.
- Test crashes and network cuts in a lab, and read the journal to see why Pacemaker decided what it did.

### Key terms

- **Standby**: a node state in which it runs no resources.
- **Maintenance mode**: a cluster state in which resources are left alone.
- **Failure count**: the number of failures recorded for a resource on a node.
- **Cleanup**: clearing a resource's failure history so it can run again.

# Module 65: High Availability Clusters with Pacemaker

A high availability cluster keeps a service running when a server fails. Two or more nodes watch each other, and when one stops responding the others start its services, usually with a floating IP address and shared storage so users notice only a short pause. On RHEL-family systems the tools are Corosync (messaging and membership), Pacemaker (the resource manager) and `pcs` (the command line). Ubuntu and Debian ship the same components, but package names and some `pcs` syntax differ between versions, so check `pcs --version` and the distribution's documentation. Practise on lab machines only: several commands in this module deliberately fence or crash a node. Addresses in the examples are documentation addresses from 192.0.2.0/24.

## Lesson 1: Cluster concepts: quorum, split brain and fencing

A cluster must answer one question safely: is that node really dead, or can I just not reach it? Getting this wrong corrupts data.

{{visual:cluster-fencing}}

### Key ideas
- **Quorum** means a majority of votes. A three-node cluster keeps quorum with two nodes. A cluster without quorum stops its resources, so a minority group cannot act on its own.
- **Split brain** is when nodes lose contact with each other but both keep running. If two nodes mount the same filesystem or claim the same IP, data is damaged.
- **Fencing** (also called STONITH, "shoot the other node in the head") forcibly removes a node from the cluster by cutting its power, resetting it through a management controller, or cutting its access to shared storage. The cluster only takes over a failed node's resources after fencing succeeds.
- Two-node clusters have no natural majority. Corosync's `two_node` mode lets one node keep running, and fencing decides who wins. A quorum device (`corosync-qdevice` with a `corosync-qnetd` server) adds a tiebreaker vote.
- Fencing needs an agent that fits your hardware: `fence_ipmilan` for IPMI or BMC controllers, `fence_scsi` for SCSI persistent reservations on shared storage, a cloud or hypervisor agent for virtual machines.
- Production clusters keep `stonith-enabled=true`. Turning it off to "make the cluster start" removes the protection that makes it safe.

### In practice
- Check quorum and votes on a running cluster:

```bash
pcs quorum status
corosync-quorumtool -s
```

- List the fence agents installed:

```bash
pcs stonith list
```

- Read the fencing property:

```bash
pcs property config stonith-enabled
```

### Common mistakes
- Building a two-node cluster with no fencing device and hoping network redundancy is enough.
- Using fencing that depends on the same power feed or network as the node it is supposed to kill.
- Adding an even number of nodes without a tiebreaker.
- Disabling STONITH to silence a startup problem and leaving it that way.

### Key terms
- **Quorum**: a majority of cluster votes, needed to act.
- **Split brain**: nodes that cannot see each other both believing they are in charge.
- **STONITH / fencing**: forcing a failed or unreachable node offline.
- **Quorum device**: an outside vote that breaks ties in a small cluster.

## Lesson 2: Corosync and Pacemaker with pcs

`pcs` configures every node from one place. The steps below follow the RHEL 8 and 9 workflow with two lab nodes named `node1` and `node2`.

### Key ideas
- Corosync carries the heartbeat and membership between nodes. Pacemaker decides where resources run. The `pcsd` daemon lets `pcs` talk to all nodes, and it uses the `hacluster` user.
- Cluster traffic needs its own firewall rules: the `high-availability` firewalld service opens the ports.
- Nodes must resolve each other's names, keep their clocks in sync and, ideally, use a dedicated network for the heartbeat (Corosync supports more than one link).
- `pcs cluster setup` writes `/etc/corosync/corosync.conf`, which must be identical on every node. Resource configuration lives in the cluster information base (CIB), not in a file you edit.
- `pcs status` is the first command to run whenever you suspect a problem.

### In practice
- Prepare every node:

```bash
sudo dnf install -y pcs pacemaker fence-agents-all
sudo systemctl enable --now pcsd
sudo passwd hacluster
sudo firewall-cmd --permanent --add-service=high-availability
sudo firewall-cmd --reload
```

- From one node, authenticate and create the cluster:

```bash
sudo pcs host auth node1 node2 -u hacluster
sudo pcs cluster setup labcluster node1 node2
sudo pcs cluster start --all
sudo pcs cluster enable --all
sudo pcs status
```

- Look at the heartbeat links:

```bash
sudo corosync-cfgtool -s
```

### Common mistakes
- Forgetting the firewall rule, so nodes authenticate but cannot form a cluster.
- Different passwords for `hacluster` on each node.
- Skipping `pcs cluster enable --all`, so the cluster does not start after a reboot.
- Editing `corosync.conf` on one node only.

### Key terms
- **Corosync**: the cluster messaging and membership layer.
- **Pacemaker**: the resource manager that starts, stops and moves services.
- **pcs**: the command-line and daemon interface for both.
- **CIB**: the cluster information base that stores resource configuration.

## Lesson 3: Resources, groups and constraints

A resource is anything the cluster manages: an IP address, a filesystem, a service. Constraints tell Pacemaker where resources may run and in what order.

### Key ideas
- Resource types come from agents: `ocf:heartbeat:IPaddr2` for a floating IP, `ocf:heartbeat:Filesystem`, `ocf:heartbeat:apache`, or `systemd:<unit>` to manage an ordinary systemd service.
- Every resource needs a **monitor operation**. Without one, the cluster never notices the service has failed.
- A **group** starts its members in the listed order, stops them in reverse and keeps them on the same node. It is the simplest way to build one service.
- Constraints come in three kinds. **Location** says which nodes are preferred or forbidden. **Order** sets start order. **Colocation** keeps resources together or apart.
- **Stickiness** is how strongly a resource prefers to stay where it is. A positive default stops resources from moving back after every recovery.
- A systemd service managed by the cluster must be disabled in systemd (`systemctl disable`) so the two do not fight.

### In practice
- Create a floating IP and a web service, in one group:

```bash
sudo pcs resource create web_ip ocf:heartbeat:IPaddr2 \
  ip=192.0.2.50 cidr_netmask=24 op monitor interval=30s --group webgroup
sudo pcs resource create web_srv systemd:httpd \
  op monitor interval=30s --group webgroup
```

- Prefer a node, and set stickiness:

```bash
sudo pcs constraint location webgroup prefers node1=100
sudo pcs resource defaults update resource-stickiness=100
```

- Review the result:

```bash
sudo pcs constraint
sudo pcs resource config
```

### Common mistakes
- Leaving the service enabled in systemd as well as in the cluster.
- Creating resources separately and forgetting colocation, so the IP and the service end up on different nodes.
- Setting a location preference that outweighs stickiness, so resources fail back at awkward times.
- Copying a `pcs` command from an old guide: the `resource defaults` syntax changed between versions.

### Key terms
- **Resource agent**: a script that knows how to start, stop and monitor a resource.
- **Group**: resources started in order and kept together.
- **Constraint**: a rule for location, order or colocation.
- **Stickiness**: a resource's tendency to stay where it runs.

## Lesson 4: Floating IP and shared filesystem failover

A typical active/passive service has three parts that must move together: the storage, the address and the program.

### Key ideas
- Order inside the group matters: activate the volume, mount it, bring up the IP, then start the service. Stopping happens in reverse.
- A shared disk is visible to both nodes, but an ordinary filesystem such as XFS or ext4 must be mounted on **one node at a time**. Mounting it on both corrupts it. Use the cluster to guarantee that.
- To keep LVM from activating the volume group on both nodes, use `ocf:heartbeat:LVM-activate` with a system ID or a cluster lock manager, according to your storage setup.
- Only a cluster filesystem such as GFS2 can be mounted on several nodes at once, and it needs extra components (a distributed lock manager) that are beyond a basic lab.
- The floating IP is an alias on one node's interface. Clients connect to the service address, never to a node address. The new node announces the address with gratuitous ARP.
- Service data must live on the shared filesystem, and the service configuration must be the same on both nodes.

### In practice
- Add storage resources ahead of the existing ones in the group:

```bash
sudo pcs resource create web_vg ocf:heartbeat:LVM-activate \
  vgname=vg_ha vg_access_mode=system_id --group webgroup --before web_ip
sudo pcs resource create web_fs ocf:heartbeat:Filesystem \
  device=/dev/vg_ha/lv_data directory=/var/www fstype=xfs \
  --group webgroup --before web_ip
```

- Find where the service lives and test the address:

```bash
sudo pcs status resources
ip -brief address show
curl -s http://192.0.2.50/
```

- Confirm the filesystem is mounted only on the active node:

```bash
findmnt /var/www
```

### Common mistakes
- Putting an ext4 or XFS volume in `/etc/fstab` on both nodes.
- Setting up shared storage without fencing, so a hung node can still write while the other takes over.
- Clients using a node's own IP address instead of the floating one.
- Storing the web content on local disk, so the second node serves something different.

### Key terms
- **Floating IP**: a service address that moves between nodes.
- **LVM-activate**: the resource agent that activates a volume group on the active node.
- **Active/passive**: one node runs the service while the other waits.
- **GFS2**: a cluster filesystem that can be mounted on several nodes at once.

## Lesson 5: Testing failover and maintenance mode

A cluster that has never failed over is a guess. Test it before you need it, and know how to work on it without causing a failover.

### Key ideas
- **Standby** tells a node not to run resources, so they move to another node. It is the clean way to take a node out for patching.
- **Move** relocates a resource on request. It creates a location constraint that keeps the resource there, so clear it afterwards or the resource will not return as you intended.
- **Maintenance mode** stops the cluster from starting, stopping or recovering resources while you work. Use it when you must restart a service or edit configuration without triggering failover.
- A **failure count** records resource failures. After too many, the node is excluded for that resource until you clean it up.
- Tests that crash a node, such as pulling power or forcing a kernel panic, belong in a lab. Fencing a node with `pcs stonith fence` really restarts it.
- Read the cluster log in the journal to see why a decision was made.

### In practice
- Take a node out and bring it back:

```bash
sudo pcs node standby node1
sudo pcs status
sudo pcs node unstandby node1
```

- Move a resource group and remove the temporary constraint:

```bash
sudo pcs resource move webgroup node2
sudo pcs resource clear webgroup
```

- Work without triggering failover:

```bash
sudo pcs property set maintenance-mode=true
# restart services, edit configuration
sudo pcs property set maintenance-mode=false
```

- After fixing a failed resource, clear its history, then read the logs:

```bash
sudo pcs resource cleanup web_srv
sudo journalctl -u pacemaker -u corosync --since "1 hour ago"
```

- In a lab only, simulate a node crash on the node you want to lose: `echo c | sudo tee /proc/sysrq-trigger`.

### Common mistakes
- Leaving maintenance mode on, so a real failure is never handled.
- Forgetting `pcs resource clear` after a move, so the resource stays pinned.
- Testing only a clean stop, never a crash or a network cut.
- Running a failover test on a production cluster without a change window.

### Key terms
- **Standby**: a node state in which it runs no resources.
- **Maintenance mode**: a cluster state in which resources are left alone.
- **Failure count**: the number of failures recorded for a resource on a node.
- **Cleanup**: clearing a resource's failure history so it can run again.

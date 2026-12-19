# Module 58: Network Virtualization

Virtual machines and containers need networks too, and they move between hosts far more often than physical servers do. Network virtualization gives them switching, addressing and isolation in software, and lets a network span racks or data centers without recabling. This module covers virtual switches inside a host, overlay networks, VXLAN, network functions virtualization and the core ideas of software-defined networking. Names and features vary by platform, so check your vendor's documentation for details. Addresses and names are invented examples.

## Lesson 1: Virtual switches

A virtual switch is software inside a hypervisor host that connects virtual machines to each other and to the physical network.

### Key ideas
- **Virtual NICs.** Each virtual machine has one or more virtual network interface cards (vNICs). Each vNIC has its own MAC address and plugs into a port on the virtual switch.
- **Uplinks.** The virtual switch connects to the physical network through one or more physical NICs on the host, called uplinks. Several uplinks can be grouped for redundancy or more bandwidth.
- **Local switching.** Two virtual machines on the same host and the same virtual switch can exchange frames without the traffic ever leaving the host.
- **Port groups and VLANs.** A virtual switch uses VLAN tags (IEEE 802.1Q) to separate traffic. The physical switch port facing the host must be a trunk that allows the same VLANs.
- **Common implementations.** Linux bridges and Open vSwitch on Linux hosts, the standard and distributed switches in VMware vSphere, and the Hyper-V virtual switch on Windows Server.
- **Not a full physical switch.** A virtual switch normally does not run Spanning Tree Protocol. It avoids loops by never forwarding frames received from an uplink back out another uplink.

### In practice
A host has two VMs and one uplink trunk carrying VLANs 10 and 20. On a Linux host you can build a simple bridge and attach an interface:

```bash
ip link add name br0 type bridge
ip link set dev eth1 master br0
ip link set dev br0 up
bridge link show
```

The names are examples. `bridge link show` lists the interfaces attached to the bridge. If a VM cannot reach the network, the usual first checks are the VLAN ID on its port group and whether the physical switch port is a trunk that allows that VLAN.

### Common mistakes
- Configuring a VLAN on the virtual switch but not allowing it on the physical trunk.
- Plugging a host uplink into an access port when the virtual switch sends tagged frames.
- Assuming traffic between two VMs on the same host passes through the physical firewall. If they share a virtual switch and VLAN, it does not.
- Giving two VMs the same MAC address after cloning, which causes intermittent connectivity.

### Key terms
- **Virtual switch**: software that switches frames between virtual machines and the physical network.
- **vNIC**: a virtual machine's virtual network interface.
- **Uplink**: a physical NIC that connects a virtual switch to the physical network.
- **Trunk**: a link that carries traffic for several VLANs using 802.1Q tags.
- **Hypervisor**: software that runs virtual machines on a physical host.

## Lesson 2: Overlay networks

An overlay is a virtual network built on top of another network, called the underlay.

### Key ideas
- **Underlay.** The physical network that provides IP reachability between hosts. It only needs to route ordinary IP packets.
- **Overlay.** A logical network whose traffic is wrapped (encapsulated) inside packets of the underlay. The underlay does not see the overlay's addresses.
- **Tunnel endpoints.** Devices at the edge of the overlay add and remove the wrapping. They can be hypervisors or physical switches.
- **Why use overlays.** They allow a layer 2 or layer 3 network to span racks or sites regardless of the physical design, give many isolated tenants their own address space, and avoid the limit of 4,094 usable VLAN IDs.
- **Cost.** Encapsulation adds header bytes, so the underlay needs a larger maximum transmission unit (MTU) to avoid fragmenting packets. Troubleshooting needs both the overlay and the underlay in view.
- **Familiar examples.** GRE and IPsec tunnels are overlays. VXLAN and Geneve are overlay protocols designed for data centers.

### In practice
Two hosts have underlay addresses 10.0.0.1 and 10.0.0.2. VM A (192.168.50.10) on host 1 talks to VM B (192.168.50.20) on host 2. Host 1 wraps A's frame in a packet from 10.0.0.1 to 10.0.0.2. The underlay routes that packet like any other, and host 2 unwraps it and delivers the original frame to B. If the underlay is not reachable between the hosts, the overlay fails even though the VMs are configured correctly. Test the underlay first:

```text
ping 10.0.0.2
```

### Common mistakes
- Debugging only the overlay when the underlay is broken.
- Forgetting the extra header overhead, so large packets are dropped or fragmented.
- Reusing overlapping address ranges in the overlay and the underlay without understanding which one is being routed.
- Treating an overlay as secure. Encapsulation hides addresses from the underlay's routing, but it does not encrypt the traffic.

### Key terms
- **Overlay**: a virtual network carried inside another network's packets.
- **Underlay**: the physical network that carries the encapsulated traffic.
- **Encapsulation**: wrapping one packet or frame inside another.
- **Tunnel endpoint**: a device that adds or removes the overlay wrapping.
- **MTU**: the largest packet a link carries without fragmenting it.

## Lesson 3: VXLAN basics

Virtual Extensible LAN (VXLAN) is the most widely used overlay for data center layer 2 networks. It is defined in RFC 7348.

{{visual:vxlan-encapsulation}}

### Key ideas
- **What it does.** VXLAN carries layer 2 Ethernet frames inside UDP packets, so a layer 2 segment can stretch across a routed layer 3 underlay.
- **VNI.** Each VXLAN segment has a 24-bit VXLAN Network Identifier (VNI), which allows about 16 million segments, compared with 4,094 usable VLAN IDs. Traffic in different VNIs is isolated.
- **VTEP.** A VXLAN tunnel endpoint (VTEP) encapsulates frames going into the overlay and removes the wrapping on the way out. A VTEP can be a hypervisor or a leaf switch.
- **Transport.** The outer packet uses UDP, with the IANA-assigned destination port 4789. The source port is usually derived from the inner frame, which helps equal-cost multipath spread the traffic.
- **Overhead.** VXLAN adds about 50 bytes to each frame (outer Ethernet, IP, UDP and VXLAN headers). With a standard 1,500-byte inner packet, the underlay should allow an MTU of about 1,550 bytes or more. Many data centers use jumbo frames, such as 9,000 bytes.
- **Learning MAC addresses.** Basic VXLAN learns remote MAC addresses by flooding, using multicast or head-end replication. Many modern designs use BGP EVPN (RFC 7432 and RFC 8365) as a control plane instead, so VTEPs learn MAC and IP routes through BGP rather than by flooding.

### In practice
A Linux host can create a VXLAN interface to experiment with:

```bash
ip link add vxlan100 type vxlan id 100 dstport 4789 \
  local 10.0.0.1 remote 10.0.0.2 dev eth0
ip link set vxlan100 up
```

This makes a point-to-point tunnel for VNI 100 between two example hosts. On a Cisco Nexus switch, a VNI is mapped to a VLAN under the NVE interface, and the show commands report the peers:

```text
show nve peers
show nve vni
```

If two VMs in the same VNI cannot talk, check that the VTEPs can reach each other, that both ends use the same VNI, that UDP 4789 is not blocked, and that the MTU is large enough.

### Common mistakes
- Leaving the underlay MTU at 1,500 and then seeing large transfers stall while small pings work.
- Mapping a VLAN to different VNIs on the two ends.
- Blocking UDP 4789 with a firewall in the underlay.
- Assuming VXLAN adds encryption. It does not; use IPsec or MACsec where confidentiality is needed.

### Key terms
- **VXLAN**: an overlay that carries Ethernet frames in UDP packets.
- **VNI**: the 24-bit identifier of a VXLAN segment.
- **VTEP**: the device that adds and removes VXLAN encapsulation.
- **BGP EVPN**: a BGP-based control plane that distributes MAC and IP reachability for VXLAN.
- **Head-end replication**: sending a copy of a broadcast or unknown frame to each remote VTEP.

## Lesson 4: Network functions virtualization

Network functions virtualization (NFV) runs network functions as software on standard servers instead of dedicated hardware appliances.

### Key ideas
- **Network function.** A job a network device does, such as routing, firewalling, load balancing, NAT, intrusion detection or WAN optimization.
- **Virtual network function (VNF).** A network function packaged as software, usually as a virtual machine, such as a virtual router or virtual firewall. Cloud-native versions run as containers.
- **Benefits.** Functions can be deployed in minutes, scaled by adding instances, and run on common hardware. Cloud providers offer virtual firewalls and routers this way.
- **Trade-offs.** Software forwarding can be slower than hardware ASICs. Performance depends on the host, the virtual switch and techniques such as SR-IOV (giving a VM direct access to a physical NIC) or DPDK (a fast user-space packet library).
- **Service chaining.** Traffic can be steered through a sequence of functions, for example firewall, then load balancer, then application.
- **Licensing and operations.** Virtual appliances still need patching, monitoring, backups and licences. Virtual does not mean maintenance-free.

### In practice
A company replaces a physical branch router and firewall with a virtual router and a virtual firewall on one small server. They are deployed from templates, and a second copy can be started for failover. Before choosing this design, check the throughput the vendor supports for your instance size, since limits are usually published per model or licence.

### Common mistakes
- Expecting a virtual appliance on a busy shared host to match a hardware appliance's throughput without testing.
- Placing a virtual firewall where traffic can bypass it, for example between VMs on the same virtual switch.
- Forgetting to size the host's CPU and NIC for the traffic the functions will process.
- Not treating a VNF as a system to patch and back up.

### Key terms
- **NFV**: running network functions as software on standard servers.
- **VNF**: a network function delivered as software.
- **Service chaining**: sending traffic through an ordered series of network functions.
- **SR-IOV**: a technique that lets a VM use a slice of a physical NIC directly.
- **DPDK**: a library for fast packet processing in user space.

## Lesson 5: Software-defined networking concepts

Software-defined networking (SDN) separates the part of a device that decides where traffic goes from the part that forwards it.

### Key ideas
- **Planes.** The **data plane** forwards packets. The **control plane** decides how, by building routing and forwarding tables. The **management plane** is how administrators configure and monitor devices.
- **Centralised control.** In SDN, a controller holds the network-wide view and programs the forwarding devices. Traditional networks run control logic on each device.
- **Southbound and northbound.** Southbound interfaces connect the controller to devices. Examples include OpenFlow, NETCONF and gNMI. Northbound interfaces, often REST APIs, connect applications and automation tools to the controller.
- **Intent and policy.** Administrators describe what they want, such as which groups may talk, and the controller works out the device configuration.
- **Where it appears.** Data center fabrics, campus controllers, SD-WAN and cloud virtual networks all use these ideas, with different degrees of centralisation.
- **Risks.** The controller becomes a critical component. It needs redundancy, secure access and backups. Devices usually keep forwarding with their last programmed state if the controller is lost, but you should confirm how your platform behaves.

### In practice
An automation script asks a controller for a list of networks through its REST API and creates a new one. The exact URL and fields depend on the product, so use its API documentation. A generic request looks like this:

```bash
curl -s -H "Authorization: Bearer $TOKEN" https://controller.example.net/api/networks
```

The hostname is a documentation example, and the token is read from an environment variable instead of being typed into the command.

### Common mistakes
- Believing SDN removes the need to understand routing and switching. The underlay still has to work.
- Making changes by hand on devices a controller manages, so the controller overwrites them or they drift out of sync.
- Running a single controller with no backup.
- Putting API tokens in scripts or shared files.

### Key terms
- **SDN**: networking in which a controller programs the forwarding devices.
- **Control plane**: the part that decides how traffic is forwarded.
- **Data plane**: the part that forwards packets.
- **Controller**: software that holds the network view and configures devices.
- **Southbound interface**: the interface between a controller and the devices it manages.

# Module 53: Hybrid Connectivity

A hybrid network joins an on-premises network, such as an office or data centre, to one or more cloud networks so they work as one. This module covers common designs, IPsec VPNs to the cloud, dedicated connections, routing between the two sides, and how to troubleshoot them. Product names and limits change, so check the provider documentation. Addresses, names and AS numbers are invented examples from private and documentation ranges.

## Lesson 1: Hybrid network designs

Hybrid links exist because some systems stay on premises while others move to the cloud, and the two sides must exchange traffic privately.

### Key ideas
- **Why hybrid.** Common reasons are a gradual migration, data that must stay on site, legacy systems, and shared services such as Active Directory or DNS used by both sides.
- **Two connection types.** A site-to-site VPN runs encrypted over the internet. A dedicated connection is a private circuit from your site, or from a provider's facility, to the cloud provider.
- **Trade-offs.** A VPN is quick to set up and cheap but its performance depends on the internet path. A dedicated link gives steadier latency and bandwidth but takes longer to order and costs more.
- **Common pattern.** A dedicated link as the main path, with a VPN as backup.
- **No overlapping addresses.** The on-premises ranges and the cloud ranges must be different, or routing cannot tell them apart.
- **Hub design.** With many cloud networks, connect on premises to one hub, such as a transit gateway, instead of building a link to each.

### In practice
An office uses 192.168.0.0/16 and a data centre uses 10.10.0.0/16. The cloud network uses 10.20.0.0/16. No ranges overlap, so all three can be routed. The design is a VPN from the office and a dedicated link from the data centre, both ending at one cloud hub.

### Common mistakes
- Finding an address overlap after the cloud network is already built.
- Treating a VPN as if it had the speed and consistency of a private circuit.
- Having a single connection with no backup.
- Forgetting that DNS must work across the link too, so names resolve on both sides.

### Key terms
- **Hybrid network**: on-premises and cloud networks joined together.
- **Site-to-site VPN**: an encrypted tunnel between two networks.
- **Dedicated connection**: a private circuit to a cloud provider.
- **Hub**: a central cloud network or gateway that other networks attach to.

## Lesson 2: VPN to the cloud

Cloud providers offer a managed VPN gateway that terminates IPsec tunnels from your on-premises firewall or router.

### Key ideas
- **Two ends.** In AWS they are the virtual private gateway (or transit gateway) and the customer gateway, which describes your device. Azure uses a VPN gateway and a local network gateway.
- **IPsec.** The tunnel uses IKE to negotiate keys and ESP to encrypt traffic. Both sides must agree on the IKE version, encryption, integrity algorithm, Diffie-Hellman group and pre-shared key or certificate.
- **Two tunnels.** AWS gives two tunnels per VPN connection, each ending in a different provider endpoint, so one can fail. Configure both on your device.
- **Static or dynamic.** Static routing lists remote prefixes by hand. Dynamic routing uses BGP over the tunnel to exchange routes.
- **NAT traversal.** If your device sits behind NAT, IPsec uses UDP 4500 as well as UDP 500.
- **MTU.** IPsec adds overhead. Lower the TCP maximum segment size on the tunnel (for example to about 1,350 bytes) so packets are not fragmented or dropped. Check the provider's recommended value.
- **Throughput limit.** Each tunnel has a bandwidth cap that is far lower than a dedicated link. Check the current figure.

### In practice
On a Cisco IOS router the tunnel's phase 1 policy looks like this. The values must match what the provider shows for your connection.

```text
crypto ikev2 proposal CLOUD-PROP
 encryption aes-cbc-256
 integrity sha256
 group 14
crypto ikev2 policy CLOUD-POL
 proposal CLOUD-PROP
```

Check the tunnel with:

```text
show crypto ikev2 sa
show crypto ipsec sa
```

In the cloud console, the VPN connection shows each tunnel as UP or DOWN. A tunnel is only up while both sides agree on the settings.

### Common mistakes
- Mismatched IKE or IPsec settings, which keep the tunnel down.
- Configuring only one of the two tunnels, so a provider maintenance event drops the connection.
- Letting a firewall block UDP 500 and 4500 or ESP (IP protocol 50).
- Never lowering the MSS, so large transfers stall while pings work.

### Key terms
- **IPsec**: a suite of protocols that encrypts IP traffic.
- **IKE**: the protocol that negotiates IPsec keys and settings.
- **Customer gateway**: the cloud's record of your on-premises VPN device.
- **MSS**: the largest TCP payload in one segment.

## Lesson 3: Dedicated cloud connections

A dedicated connection is a private circuit that does not cross the public internet.

### Key ideas
- **Provider products.** AWS Direct Connect, Azure ExpressRoute and Google Cloud Interconnect.
- **Where it ends.** Your equipment connects at a colocation facility where the provider has a presence. A telecom provider can carry the circuit from your site to that facility.
- **Virtual interfaces and circuits.** One physical link carries several logical connections, separated by VLAN tags: a private one to your cloud networks and a public one to the provider's public services.
- **BGP.** A dedicated link normally uses BGP to exchange routes. You advertise your on-premises prefixes, and the cloud advertises its ranges.
- **Not encrypted by default.** The circuit is private, not encrypted. Where policy needs encryption, add an IPsec VPN over the link or use MACsec or another option the provider offers.
- **Lead time and redundancy.** Ordering takes days or weeks. For high availability use two circuits in two facilities, or a VPN backup.

### In practice
A data centre orders a 1 Gbps dedicated connection and sets up a private virtual interface with BGP:

```text
router bgp 65010
 neighbor 169.254.10.1 remote-as 64512
 neighbor 169.254.10.1 description CLOUD-PRIVATE-VIF
 address-family ipv4
  network 10.10.0.0 mask 255.255.0.0
  neighbor 169.254.10.1 activate
```

The AS numbers shown are private examples. Check the session with `show ip bgp summary`. The state should show a number of received prefixes rather than Idle or Active.

### Common mistakes
- Assuming a dedicated link is encrypted.
- Having one circuit and no backup, then losing the connection during a fibre cut.
- Ordering a circuit and finding the facility is far from the site.
- Advertising more routes than needed, or accepting any route the provider sends.

### Key terms
- **Direct Connect and ExpressRoute**: AWS and Azure dedicated connection products.
- **Colocation facility**: a shared data centre where networks meet.
- **Virtual interface**: a logical connection carried over a physical link.
- **MACsec**: layer 2 encryption between directly connected devices.

## Lesson 4: Routing between on-premises and cloud

Traffic only flows if both sides know the other's routes.

### Key ideas
- **Cloud side.** Route tables in the cloud network need routes to the on-premises ranges, pointing at the gateway. Many gateways can propagate routes learned over BGP into the tables automatically.
- **On-premises side.** Your routers need routes to the cloud ranges, pointing at the tunnel or the dedicated link.
- **Static or BGP.** Static routes are simple but a failed link keeps its routes. BGP withdraws routes when the session drops, so traffic can move to a backup.
- **Preferring one path.** With both a dedicated link and a VPN, make the dedicated link preferred. In BGP you can lengthen the AS path on the backup, or set local preference. Providers also document which path they prefer when routes are equal.
- **Summarise.** Advertise a few summary prefixes, not hundreds of small ones. Providers limit the number of routes you can advertise.
- **Return path.** Check both directions. A one-way route gives a connection that starts and then times out.
- **Firewalls.** Security groups, NSGs and on-premises firewalls must allow the other side's ranges.

### In practice
The on-premises side advertises 10.10.0.0/16 and the cloud advertises 10.20.0.0/16. On the router, confirm what was learned:

```text
show ip route 10.20.0.0
show ip bgp neighbors 169.254.10.1 advertised-routes
```

In AWS, route propagation can be enabled on a route table for the virtual private gateway:

```bash
aws ec2 enable-vgw-route-propagation --route-table-id rtb-0abc --gateway-id vgw-0abc
```

### Common mistakes
- Adding a route on one side only.
- Letting the backup VPN carry traffic while the dedicated link is healthy, because the preferences are equal.
- Advertising a default route 0.0.0.0/0 by accident and pulling all internet traffic through the link.
- Forgetting DNS forwarding, so on-premises hosts cannot resolve cloud names.

### Key terms
- **Route propagation**: a gateway adding learned routes to route tables automatically.
- **AS path prepending**: adding AS numbers to a route to make it less preferred.
- **Local preference**: a BGP value that sets which exit is preferred.
- **Summary route**: one prefix that covers several smaller ones.

## Lesson 5: Troubleshoot hybrid connectivity

Work from the bottom up, and test each part of the path.

### Key ideas
- **Layer 1 and 2 first.** Is the circuit or tunnel up? A dedicated link shows light levels and interface state. A VPN shows the tunnel status.
- **Then routing.** Is the BGP session established? Are the right prefixes received and advertised? Does each side have a route to the other?
- **Then security rules.** Check cloud security groups and NACLs, and on-premises firewalls, for the source and destination.
- **Then names and MTU.** If an address works but a name does not, check DNS. If small packets work and large ones fail, check MTU and MSS.
- **Test from both ends.** A test from a cloud instance to an on-premises server shows a different half of the path than the reverse.
- **Use the provider's tools.** Cloud providers offer flow logs and reachability analysers that show where a packet was allowed or dropped.

### In practice
A server at 10.10.5.20 cannot reach a cloud server at 10.20.11.15. Work through it:

```bash
ping 10.20.11.15
traceroute 10.20.11.15
ping -M do -s 1372 10.20.11.15
```

The last command sets the do-not-fragment bit with a 1372-byte payload (1400 bytes with headers). If it fails while the smaller pings work, the path has a lower MTU than expected. Then check the routes on the router, the cloud route table and the security groups. Check the VPN or BGP status last only if nothing above explains it, or first if everything is down.

### Common mistakes
- Changing settings before finding which layer is failing.
- Testing only from one direction.
- Blaming the provider before checking your own routes and firewall rules.
- Ignoring MTU because ping works.

### Key terms
- **Flow logs**: records of the traffic a cloud network allowed and dropped.
- **Reachability analyser**: a provider tool that checks whether a path is open.
- **Do not fragment (DF)**: a flag that stops a packet being split, used to test MTU.
- **Asymmetric routing**: traffic that leaves by one path and returns by another.

# Module 25: Azure Kubernetes Service Operations

Module 24 showed what containers and Kubernetes are. This module is about running a managed cluster as an administrator: what Azure looks after and what you still own, how the nodes and the network are laid out, how pods and people prove who they are, how to keep a cluster patched without an outage, and how to find out why a pod is not running. Azure Kubernetes Service (AKS) is the main example, with the AWS and Google equivalents (Amazon EKS and GKE) named where they differ.

## Lesson 1: AKS architecture: control plane and node pools

Imagine you work for a small company, Northwind Shop, that sells goods online. The developers have packaged the shop into containers, and your job is to run them on Kubernetes so the shop stays up. You could build a Kubernetes cluster yourself on virtual machines, but then you would also have to install, patch, back up and repair the cluster's own brain. AKS exists so that you do not have to. By the end of this lesson you should be able to say which parts of an AKS cluster Azure runs and which parts are yours, explain what a node pool is, choose between a system and a user pool, and pick a pricing tier.

### What a cluster is made of

Module 24 introduced the pieces, and they are worth restating because the whole lesson hangs on the line between them. A Kubernetes cluster has two halves. The first half decides what should run and where. It is called the **control plane**. It includes the **API server**, which is the front door that every command and every tool talks to, the **scheduler**, which picks a machine for each new pod, the **controllers**, which keep nudging the cluster toward the state you asked for, and **etcd**, the database that stores that state. The second half is the **worker nodes**, which are ordinary virtual machines that actually run your pods. A **pod** is the smallest unit Kubernetes runs: one or more containers that share an address.

When you ask for "three copies of the checkout service", you are writing down a wish. The control plane records it in etcd, the scheduler places three pods on nodes with spare room, and the nodes start the containers. If a node dies, the controllers notice that only two copies exist and ask the scheduler for a third.

### What Azure runs and what you run

In AKS, Azure operates the control plane for you. The API server, scheduler, controllers and etcd run on machines you never see. You cannot sign in to them and you do not patch them. Microsoft keeps them running, upgrades them when you ask (lesson 4), and on the paid tiers backs the API with an uptime commitment.

The worker nodes are different. They are real virtual machines in your own subscription, and you pay for them as you would for any VM. AKS creates them in a separate resource group of its own, called the **node resource group**. By default its name follows the pattern `MC_<resource-group>_<cluster>_<region>`, so a cluster `aks-shop` in resource group `rg-shop` in West Europe gets `MC_rg-shop_aks-shop_westeurope`. In that group you will find the scale sets that hold the nodes, their disks, the virtual network pieces and the load balancer. AKS manages these resources, so the rule is to look but not to edit: if you rename a disk or change a scale set by hand, you are outside what Microsoft supports, and its documentation warns that such changes cause cluster operation failures.

This split follows the shared responsibility model from Module 2. Azure is responsible for the control plane. You remain responsible for how many nodes you have and how big they are, for the applications you deploy, for who may reach the cluster, and for the network around it. A common surprise for newcomers is that "managed" does not mean the nodes patch themselves in every case or that Azure fixes a badly written application. It means Azure runs the part you cannot easily run yourself.

### Node pools: groups of identical nodes

You rarely want all nodes to look the same. The shop's web pods need little memory, a reporting job needs a lot, and a legacy invoicing program needs Windows. AKS handles this with **node pools**. A node pool is a group of nodes that share one VM size and one operating system image, and each pool is backed by a virtual machine scale set, the same Azure feature you met in Module 22. You scale a pool by changing its node count, and you can give each pool a different size.

Every cluster has two kinds of pool. A **system node pool** runs the cluster's own essential pods, such as CoreDNS, which answers name lookups inside the cluster, and the metrics server, which reports resource use. A **user node pool** runs your applications. The first pool created with a cluster is a system pool, and pools you add later are user pools unless you say otherwise with `--mode System`.

Azure documents a few rules for system pools. They must run Linux, must have at least two nodes (three is the recommendation for production), and need VMs of at least 4 vCPUs and 4 GB of memory, with burstable B-series sizes not allowed. User pools may run Linux or Windows and may be scaled down to zero nodes. A cluster must always keep at least one system pool.

Why keep them apart? If your applications share nodes with CoreDNS and a runaway pod eats all the memory, cluster DNS suffers and everything else slows down with it. A dedicated system pool protects the cluster's own services from your workloads.

### Steering pods to the right pool

By default the scheduler may place a pod on any node with room. To control placement you use four related tools. A **label** is a name and value attached to a node, for example `workload=memory-heavy`. A **node selector** in a pod's specification says "only schedule me on nodes carrying this label". A **taint** works in the opposite direction: it is a mark on a node that repels pods unless they carry a matching **toleration**. AKS uses this itself. Azure's documentation recommends tainting a dedicated system pool with `CriticalAddonsOnly=true:NoSchedule`, which keeps ordinary application pods off it while the cluster's own components, which tolerate that taint, can still run.

For Northwind Shop, a sensible layout is a three-node system pool, a general user pool called `apps` for the web and checkout pods, and later a memory-heavy pool for reporting. Each pod then lands where it belongs, and you can resize each pool independently.

### What happens when a node is replaced

Nodes do not live forever. You replace them when you upgrade, when the cluster scales down, and when a node fails. To remove a node without dropping traffic, Kubernetes first **cordons** it, which marks it unschedulable so no new pods arrive, and then **drains** it, which evicts the pods one by one so the scheduler recreates them on other nodes. Only when the node is empty is it deleted. Follow the node in the diagram as it goes through those steps and watch where its pods reappear.

{{visual:aks-node-drain}}

This is why you should run at least two copies of anything important. With one copy, a drain removes the whole service for as long as the replacement pod takes to start. Lesson 4 returns to drains, because they are where upgrades succeed or stall.

### Choosing a tier and spreading across zones

AKS has three **pricing tiers** for the managed control plane. The Free tier has no financially backed uptime commitment and Microsoft recommends it for development, learning and small test clusters of fewer than 10 nodes. The Standard tier adds an uptime SLA for the API server: 99.95 percent when the cluster uses availability zones and 99.9 percent without, and it is the usual choice for production. The Premium tier adds the same SLA plus 24 months of long-term support (LTS) for a Kubernetes version, which suits regulated environments that cannot upgrade often. Premium and the LTS plan are switched on together (`--tier premium --k8s-support-plan AKSLongTermSupport`). Check Microsoft's pricing page for current prices before you decide.

Separately from the tier, you can spread a node pool across **availability zones**, the physically separate locations inside a region that Module 4 described. With nodes in zones 1, 2 and 3, the loss of one data center takes out only a third of your capacity. The control plane is spread across zones for you in regions that support them. Amazon EKS and Google GKE follow the same pattern as AKS: a managed control plane plus worker nodes in node groups or node pools.

### In practice

Create a small test cluster for Northwind Shop, connect to it and list its nodes:

```bash
az group create --name rg-aks-lab --location westeurope
az aks create \
  --resource-group rg-aks-lab --name aks-lab \
  --node-count 2 --zones 1 2 3 \
  --generate-ssh-keys
az aks get-credentials --resource-group rg-aks-lab --name aks-lab
kubectl get nodes
```

`az aks create` builds the control plane and a first system pool of two nodes spread over three zones. `az aks get-credentials` downloads the connection details into your kubeconfig file, which is where `kubectl` looks to find out which cluster to talk to. `kubectl get nodes` should then list two nodes with the status `Ready`. If it shows `NotReady`, give the nodes a minute and try again.

Add a user node pool for the shop's applications and list the pools:

```bash
az aks nodepool add --resource-group rg-aks-lab --cluster-name aks-lab \
  --name apps --node-count 2 --node-vm-size Standard_D4s_v5 --mode User
az aks nodepool list --resource-group rg-aks-lab --cluster-name aks-lab --output table
```

The table shows each pool's name, mode, VM size and node count. You should see the original pool in `System` mode and `apps` in `User` mode. Pool names must be lowercase letters and numbers, starting with a letter, and at most 12 characters for Linux pools (6 for Windows pools).

Finally, open the node resource group in the portal and see the scale sets, disks and load balancer AKS created. Do not rename or change them by hand. When the lab is over, delete the whole resource group with `az group delete --name rg-aks-lab --yes --no-wait`, because the nodes cost money for as long as they run.

### Common mistakes

- Running every workload in the system pool, so one noisy application can starve CoreDNS.
- Editing resources in the node resource group directly, which is unsupported and can break cluster operations.
- Choosing very small VM sizes, so the system pods use most of each node.
- Using the Free tier for a production workload and expecting an uptime SLA.
- Believing Azure patches the nodes and your applications automatically in every case. Node updates need configuration (lesson 4).

### Key ideas

- The control plane (API server, scheduler, controllers, etcd) is run and patched by Azure. The worker nodes are VMs in your subscription that you pay for.
- Nodes live in node pools, each a scale set of identical VMs. A cluster needs one system pool and usually has one or more user pools.
- Labels, node selectors, taints and tolerations steer pods to the right pool.
- Replacing a node means cordon, drain, delete, so important services need at least two replicas.
- Free, Standard and Premium tiers differ in uptime commitment and support length. Zones protect against the loss of a data center.
- You own capacity, workloads, network and identities. Azure owns the control plane.

### Key terms

- **Control plane**: the managed part of Kubernetes that holds the API, scheduler, controllers and state.
- **Node pool**: a group of identical worker nodes backed by a scale set.
- **System node pool**: the pool that runs core cluster components.
- **Node resource group**: the resource group where AKS creates the cluster's VMs, disks and network resources.
- **Taint and toleration**: a rule that keeps pods off a node unless they explicitly accept it.
- **Cordon and drain**: marking a node unschedulable, then moving its pods away.

## Lesson 2: Cluster networking: kubenet and Azure CNI

Every pod needs an IP address, and every other pod, service and user needs a way to reach it. How AKS hands those addresses out is a design decision you make when you create the cluster, and some of the choices are painful to change later. This lesson explains the three kinds of address a cluster uses, compares the available network models, shows how to plan address ranges so they do not collide, and covers how traffic gets in and how you restrict it.

### The addressing problem

On a single VM, networking is simple: the machine has one address. In Kubernetes one node may run dozens of pods, and each pod is expected to have its own address and to be able to talk to every other pod directly, even on a different node. Something has to give each pod an address, and something has to carry packets between nodes. That something is a **network plugin**, and in Kubernetes the standard interface for plugins is called the **Container Network Interface (CNI)**.

Return to Northwind Shop. Its cluster has three nodes in a subnet `10.240.0.0/24` of a virtual network. The checkout service runs as three pods. Where should those pods get their addresses from? The answer differs between network models, and that difference decides how many addresses you must reserve and who can reach a pod.

### Three address ranges

A cluster uses three kinds of address, and mixing them up is a frequent source of confusion. **Node addresses** belong to the VMs and come from a subnet of your virtual network. **Pod addresses** belong to the pods. **Service addresses** belong to Kubernetes **services**. A service is a stable virtual address placed in front of a changing set of pods: pods come and go with new addresses, so other programs connect to the service address, and Kubernetes forwards each connection to a healthy pod. Service addresses exist only inside the cluster and come from a range you choose called the service CIDR. (CIDR is the slash notation for an address range, such as `10.0.0.0/16`, from Module 5.)

### kubenet: the older model

With **kubenet**, nodes get addresses from your virtual network subnet, but pods get addresses from a separate private range that the network itself does not know about. To make traffic between pods on different nodes work, Azure needs route table entries that say "this pod range lives behind that node", and traffic takes an extra hop through the node. That makes setup more fiddly, supports at most 400 nodes, and works only with Linux nodes. The model is being retired: Microsoft's documentation states that from 31 March 2028 AKS no longer supports kubenet. Treat it as something you migrate away from on existing clusters and do not choose for new ones.

### Azure CNI with flat addressing

The **flat** variants of Azure CNI give each pod an address taken from the virtual network itself. In the **node subnet** form, which Microsoft now calls legacy, pods draw from the same subnet as the nodes. In the **pod subnet** form, which Microsoft recommends for flat networking, pods draw from a separate subnet that you reserve. Either way pods are first-class citizens of the network: a database VM elsewhere in the virtual network can connect to a pod directly. With pod subnet the pod keeps its own address across connected networks; with node subnet, destinations outside the cluster's virtual network see the node's address instead.

The price is address consumption. Each node reserves addresses for the pods it might run, so a pool of 20 nodes with 30 pods each uses several hundred addresses. A `/24` subnet holds only 256 addresses, and Azure reserves five in every subnet, so a small subnet runs out quickly and you cannot add nodes. Choose flat networking when you have plenty of address space, when resources outside the cluster must reach pods directly, or when you need features such as virtual nodes.

### Azure CNI Overlay

**Azure CNI Overlay** takes a different approach and is the usual choice for new clusters. Only the nodes receive addresses from your virtual network subnet. Pods receive addresses from a private range you give at creation, the pod CIDR, and each node gets a `/24` slice of that range, which allows up to 250 pods per node. The pod range is not part of your virtual network, so a large cluster does not consume your subnet. Overlay supports up to 5,000 nodes and avoids the route-table work that kubenet needs.

Two consequences follow. When a pod talks to something outside the cluster, such as a database in a peered network, the node translates the pod's address to its own address (network address translation, NAT), so the destination sees the node. And nothing outside the cluster can connect to a pod directly. Inbound traffic must come through a service or ingress, described below.

| | kubenet | Azure CNI Overlay | Azure CNI flat |
| --- | --- | --- | --- |
| Pod addresses come from | Separate private range | Separate private range (pod CIDR) | Your virtual network |
| VNet addresses used | Nodes only | Nodes only | Nodes and pods |
| Reach a pod from outside | No | No | Yes |
| Status | Retiring 31 March 2028 | Recommended for most new clusters | Use when pods must be directly addressable |

### Planning ranges so they do not collide

Plan every range before you build, because several cannot be changed afterwards. You need the node subnet, the pod CIDR (for overlay), the service CIDR and the IP of the cluster's DNS service, which must be inside the service range and must not be its first address. The rule is that none of these may overlap each other or any network the cluster will ever connect to, whether through peering, a VPN or ExpressRoute (Module 32).

Why does overlap matter? Suppose the pod CIDR is `10.244.0.0/16` and your office network also uses `10.244.1.0/24`. When a pod tries to reach a file server at `10.244.1.5`, the node believes that address is another pod and sends the packet into the overlay, so the real server is unreachable. The failure is silent and hard to diagnose, so write the ranges in a table and check them before the cluster exists.

### Getting traffic in

Services come in types. A **ClusterIP** service is reachable only inside the cluster and is the default. A **NodePort** service opens the same port on every node. A **LoadBalancer** service asks Azure to create a load balancer with a public or internal IP address that forwards to the pods. If every service were a LoadBalancer, each would cost a separate public address, so most clusters put an **ingress controller** in front. It is a web router running in the cluster: one public address receives all HTTP and HTTPS traffic and sends it to the right service by host name and path, so `shop.example.com/checkout` and `shop.example.com/catalog` can share one entry point. AKS offers a managed application routing add-on for this, and Application Gateway for Containers as an Azure-native alternative. The community Ingress NGINX project that the add-on's NGINX ingress is built on has ended maintenance, so check Microsoft's current guidance before you choose an ingress for a new cluster.

### Controlling traffic between pods

By default every pod can talk to every other pod. That is convenient and dangerous: if an attacker takes over one web pod, nothing stops it from probing the database pod. A **network policy** is a Kubernetes object that limits which pods may talk to which, such as "only pods labeled `app=checkout` may connect to the database on port 5432". Policies are only enforced if the cluster has an engine that does so. On AKS, Microsoft's documentation recommends Azure CNI powered by Cilium. Calico and Azure Network Policy Manager (NPM) are the alternatives, and Microsoft has announced that NPM for Linux nodes ends support on 30 September 2028. Cilium is chosen as the cluster's data plane, so decide on the engine when you design the cluster; Azure NPM and Calico can also be installed on an existing cluster.

### In practice

Create a cluster that uses the overlay model:

```bash
az aks create \
  --resource-group rg-aks-lab --name aks-overlay \
  --network-plugin azure --network-plugin-mode overlay \
  --pod-cidr 192.168.0.0/16 \
  --generate-ssh-keys
```

`--network-plugin azure` selects Azure CNI, `--network-plugin-mode overlay` makes it the overlay variant, and `--pod-cidr` sets the pod range. A `/16` holds 256 node slices of `/24`, so this cluster can grow to 256 nodes before the range runs out, which is a quick sanity check worth making for any range you choose.

See how pods and services are addressed:

```bash
kubectl get pods --all-namespaces -o wide
kubectl get svc --all-namespaces
```

The `-o wide` output adds an `IP` column and a `NODE` column. In an overlay cluster the pod IPs fall inside `192.168.0.0/16`, while the node IPs are in your subnet. The services output lists the `CLUSTER-IP` of each service, from the service range, and an `EXTERNAL-IP` for the LoadBalancer ones. If `EXTERNAL-IP` stays `<pending>` for several minutes, Azure could not create the load balancer, and `kubectl describe svc` will show the reason in its events.

Before connecting a cluster to a hub network, write down every address range involved and check them for overlap. Then test a policy: run a temporary pod, try to reach another service, apply a network policy, and test again to see the connection now fail.

### Common mistakes

- Choosing flat Azure CNI with a `/24` subnet, then being unable to add nodes.
- Overlapping the service CIDR or pod range with an on-premises network, which breaks routing later.
- Assuming pods are protected from each other when no network policy exists.
- Exposing every service with type LoadBalancer, so each gets its own public IP and cost.
- Choosing a network model without checking whether it can be changed on an existing cluster.
- Building a new cluster on kubenet when its end of support is already announced.

### Key ideas

- A cluster uses node, pod and service addresses. Pods need an address and must be able to talk to each other.
- kubenet is the older model, limited and retiring. Flat Azure CNI puts pods in the virtual network and uses many addresses.
- Overlay gives pods addresses from a separate range, scales to large clusters, and hides pods from the outside.
- Plan node subnet, pod CIDR, service CIDR and DNS IP so that none overlap each other or connected networks.
- Services and an ingress controller bring traffic in. Network policies restrict traffic between pods.

### Key terms

- **kubenet**: the basic AKS network plugin that gives pods addresses outside the VNet and routes through nodes.
- **Azure CNI**: the plugin that gives pods addresses from the VNet or, in overlay mode, from a separate range.
- **Overlay network**: a separate private address range used for pods and carried over the node network.
- **Service**: a stable virtual address in front of a changing set of pods.
- **Ingress controller**: the component that routes web traffic into services by host name and path.
- **Network policy**: a rule that limits which pods may talk to which.

## Lesson 3: Identity for clusters and workloads

There are two separate identity questions in a cluster. Who may manage and use it, and how do the applications inside it prove who they are to Azure services such as Key Vault and storage? Mixing these up produces over-powered cluster admins and passwords baked into configuration files. This lesson separates the questions, shows how AKS answers each, and walks through the modern way for a pod to get an Azure identity without any stored secret.

### Four identities, not one

It helps to list every identity a cluster involves. First, the **people** who run `kubectl` against the cluster. Second, the **cluster's own identity**, which AKS uses to act on your behalf in Azure: it creates load balancers, attaches disks and joins subnets. Third, the **node identity** (the kubelet identity), which lets the nodes pull container images from Azure Container Registry. Fourth, the **workloads**, the applications in pods, which may need to read a secret or write to storage. Each has a different solution, and the rest of the lesson takes them in turn.

### Signing in people with Microsoft Entra ID

A freshly created AKS cluster can be reached with an admin credential that anyone holding it can use. That is a shared password in spirit: no individual name, no multi-factor prompt, no record of who did what. The better design is to integrate the cluster with **Microsoft Entra ID**, so users sign in with their work identity. Then the controls from Module 13 apply: multi-factor authentication, Conditional Access and sign-in logs. You turn this on with `--enable-aad` when you create the cluster.

Signing in only proves who someone is. A separate question is what they may do once inside, and AKS offers two ways to answer it. **Kubernetes RBAC** uses objects stored in the cluster: a Role lists allowed actions (for example, "get and list pods in the namespace `shop`") and a RoleBinding attaches that role to a user or group. **Azure RBAC for Kubernetes authorization** moves this into Azure itself, so you grant built-in roles such as *Azure Kubernetes Service RBAC Reader* or *Azure Kubernetes Service RBAC Writer* through ordinary role assignments (Module 11), at the cluster or at a single namespace. The Azure approach has one advantage for a Windows-trained administrator: one place to manage access, with the same audit trail as the rest of Azure. In both cases, assign roles to **groups**, not individuals, so that joining or leaving a team is one membership change.

To close the back door, disable **local accounts** once Entra integration works. Local accounts are the shared admin credential, and leaving them on means anyone who obtains it bypasses all of the above. On an existing cluster, people who already used a local account may still hold certificates, so Microsoft says to rotate the cluster certificates after disabling them. Keep a documented break-glass procedure (Module 15) in case Entra itself is unavailable.

### The cluster's own identities

AKS needs permission to act in Azure, and it uses a **managed identity** (Module 14) for this: an identity that Azure creates and rotates, with no password for you to look after. The cluster identity creates the load balancer when you make a LoadBalancer service. The separate kubelet identity gets the *AcrPull* role on a container registry when you attach the registry, which is what lets nodes download your images. You rarely touch these day to day, but when a service sits in `<pending>` or an image will not pull, a missing permission on one of these identities is a likely cause.

### Giving pods an identity

Now the fourth identity. The shop's checkout pods need a database connection string stored in Azure Key Vault. The tempting shortcut is to put the secret in an environment variable in the deployment file. That file lives in Git, is readable by everyone who can read the deployment, and the secret stays valid until someone rotates it. A plain Kubernetes Secret is little better: its values are only base64-encoded, which is an encoding anyone can reverse, so anyone allowed to read the Secret can read the value.

**Microsoft Entra Workload ID** solves this by letting a pod prove its identity with a short-lived token, so there is nothing to steal from the manifest. It replaces the older pod-managed identity, which Microsoft has deprecated. The mechanism has four parts that you create and one that Azure does for you:

1. Every pod runs as a Kubernetes **service account**, which is the identity a pod has inside the cluster.
2. The cluster publishes an **OIDC issuer**, a public web address from which Entra ID can fetch the keys that sign this cluster's tokens.
3. You create an Azure **user-assigned managed identity** and give it the Azure roles it needs, for example *Key Vault Secrets User* on one vault.
4. You create a **federated credential** on that managed identity. It says: "trust tokens from this cluster's issuer, but only for the service account `checkout-sa` in the namespace `shop`".
5. When the pod starts, a component in the cluster injects a signed token for its service account. The application's Azure library sends that token to Entra ID, which checks it against the federated credential and returns a normal Azure access token.

The token is short-lived and refreshed automatically, and it only works for that one service account. Nobody ever holds a password.

### Setting it up

On the cluster, workload identity and the OIDC issuer are switched on by flags. Then the four objects are created and linked. The pod is told to take part by a label, and the service account carries the identity's client ID in an annotation.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: checkout-sa
  namespace: shop
  annotations:
    azure.workload.identity/client-id: <managed-identity-client-id>
---
# in the pod template of the deployment:
#   metadata.labels: azure.workload.identity/use: "true"
#   spec.serviceAccountName: checkout-sa
```

Azure's documentation stresses that the pod label is required: without `azure.workload.identity/use: "true"` the pod receives no token and its sign-in fails after a restart. A change to the service account annotation only takes effect when the pod restarts. The application must also use a current Azure Identity library, whose `DefaultAzureCredential` finds the injected token on its own. For secrets that applications read as files, the Azure Key Vault provider for the Secrets Store CSI driver mounts Key Vault secrets into the pod, using the same workload identity to fetch them. On AWS the equivalents are IAM roles for service accounts (IRSA) and EKS Pod Identity.

### In practice

Create a cluster with Entra sign-in, Azure RBAC and workload identity, and local accounts disabled:

```bash
az aks create \
  --resource-group rg-aks-lab --name aks-secure \
  --enable-aad --enable-azure-rbac --disable-local-accounts \
  --enable-oidc-issuer --enable-workload-identity \
  --generate-ssh-keys
```

Give a platform-team group read-only access to the `shop` namespace and nothing else:

```bash
az role assignment create \
  --assignee-object-id <group-object-id> --assignee-principal-type Group \
  --role "Azure Kubernetes Service RBAC Reader" \
  --scope <cluster-resource-id>/namespaces/shop
```

The scope is the cluster's resource ID with `/namespaces/shop` appended, so the assignment applies to that namespace only. Members will also need a role that lets them download cluster credentials, such as *Azure Kubernetes Service Cluster User Role*, on the cluster itself.

Link a managed identity to the checkout service account. First read the issuer address, then create the federated credential:

```bash
az aks show --resource-group rg-aks-lab --name aks-secure \
  --query "oidcIssuerProfile.issuerUrl" --output tsv
az identity federated-credential create \
  --name checkout-fic --identity-name id-checkout --resource-group rg-aks-lab \
  --issuer <issuer-url-from-previous-command> \
  --subject system:serviceaccount:shop:checkout-sa \
  --audience api://AzureADTokenExchange
```

The `--subject` value is exactly `system:serviceaccount:<namespace>:<service-account-name>`. Check what a signed-in user can do with `kubectl auth can-i delete pods --namespace shop`, which answers `yes` or `no`. When a pod cannot read its secret, compare the issuer, the namespace and the service account name in the federated credential character by character with the real objects, because a mismatch in any one produces a sign-in error that gives little away.

### Common mistakes

- Leaving local accounts enabled, so a shared credential bypasses Entra and its logs.
- Giving every developer cluster-admin because it is quick.
- Putting connection strings in environment variables in a manifest checked into Git.
- Giving the workload's identity Owner or Contributor rather than the one role it needs.
- Forgetting the `azure.workload.identity/use` pod label, or restarting nothing after changing the annotation.
- Typing the wrong namespace or service account name in the federated credential, then spending hours on a sign-in error.

### Key ideas

- A cluster involves four identities: people, the cluster, the nodes and the workloads. Each has its own solution.
- Integrate with Entra ID so people sign in with their own account, with MFA and logs. Bind roles to groups and disable local accounts.
- Authorize with Kubernetes RBAC inside the cluster or with Azure RBAC roles at cluster or namespace scope.
- Managed identities give the cluster and its nodes the Azure access they need without passwords.
- Workload ID federates one service account with one managed identity through the cluster's OIDC issuer, so pods use short-lived tokens and store no secret.

### Key terms

- **Kubernetes RBAC**: roles and bindings stored inside the cluster.
- **Azure RBAC for Kubernetes**: Azure role assignments that authorize actions inside the cluster.
- **Service account**: the identity a pod uses inside Kubernetes.
- **Workload identity**: a federation that lets a pod's service account obtain Azure tokens without a stored secret.
- **OIDC issuer**: the cluster's token-signing endpoint that Entra is told to trust.
- **Federated credential**: a trust rule on a managed identity naming the issuer and the one service account allowed to use it.

## Lesson 4: Upgrades, node image patching and maintenance windows

A cluster that is never updated slowly becomes unsupported and insecure. Updating is also where most outages happen when it is done carelessly. This lesson explains the two different things that need updating in AKS, what actually happens to your pods during an upgrade, what blocks one, and how to let AKS do the work on a schedule you control.

### Why a cluster cannot be left alone

Kubernetes ships a new minor version, such as 1.31 after 1.30, roughly every four months, and each version is supported for a limited time. AKS supports only a few recent minor versions at once. A cluster left on an old version eventually falls out of support, and Microsoft's documentation warns that from 1 June 2027 AKS will itself upgrade clusters that stay unsupported past a 60-day grace period, without following your maintenance window and possibly overriding a disruption budget. It is far better to upgrade on your own terms. Separately, the operating system on each node needs security fixes whatever the Kubernetes version is.

### Two things to keep current

AKS separates two kinds of update, and mixing them up is a classic mistake. A **Kubernetes version upgrade** moves the cluster to a newer Kubernetes release: the control plane first, then each node pool. A **node image upgrade** replaces the node operating system image with a newer one that contains the latest security patches, without changing the Kubernetes version. You can have a cluster on a perfectly current Kubernetes version whose nodes carry months-old operating system code, so both need a routine. One more rule applies to version upgrades: you move one minor version at a time, so a cluster on 1.29 goes to 1.30, then 1.31, and cannot jump straight to 1.31. Microsoft documents one exception: clusters on Long Term Support may skip minor versions when moving to a higher LTS version.

### What happens to your pods during a node upgrade

Consider the shop's `apps` pool of three nodes, with two checkout pods spread across them. AKS does not upgrade a node in place. It uses a technique called **surge**. First it adds one or more extra nodes already running the new version, so capacity never drops. By default AKS surges one extra node. The setting is `--max-surge` on the node pool, as a number or a percentage, and Microsoft recommends 33 percent for production pools. A higher value upgrades faster but drains more nodes at once. You can set `--max-unavailable` to upgrade using existing nodes when you cannot get extra capacity. Then, for each old node, AKS cordons it, drains it, and deletes it. The drain is polite: it asks each pod to leave, and Kubernetes starts a replacement on a node that still has room.

During the drain, a pod is told to shut down. If a service has two replicas on different nodes and one is evicted, the other keeps answering while the replacement starts. If the service has only one replica, there is a window with no pod at all. That is the whole reason for "run at least two replicas", and for **readiness probes**, which are checks Kubernetes runs against a pod to learn whether it can take traffic. A replacement pod only receives requests once its probe passes.

### What blocks an upgrade

Most failed upgrades fall into a few categories, and AKS runs checks for several of them before it starts. The first is a **PodDisruptionBudget (PDB)**, an object that tells Kubernetes how many pods of an application may be unavailable at once, for example "at least one checkout pod must always be running". A PDB is good protection, but one that allows zero disruptions, or one on an application with a single replica, means the drain can never evict the pod and the upgrade stalls. Azure's documentation shows the error: `Cannot evict pod as it would violate the pod's disruption budget`. The second blocker is capacity. Surge nodes need spare vCPU quota in your subscription and free addresses in the subnet, and AKS reports `SubnetIsFull` or allocation errors when they are missing. The third is removed APIs: newer Kubernetes versions delete old API versions, and a manifest that still uses one will fail, which is why you read the deprecation notes before you upgrade. The fourth is a resource lock on the node resource group, which stops AKS from changing it.

### Letting AKS do it: upgrade channels

You can upgrade by hand with a command, or you can pick an **auto-upgrade channel**. There are four for Kubernetes versions on AKS Standard clusters:

| Channel | What it does |
| --- | --- |
| `none` | No automatic version upgrades. The default. |
| `patch` | Applies the latest supported patch of your current minor version. Never moves to a new minor version. |
| `stable` | Moves to the latest patch of the minor version one behind the newest (N-1). |
| `rapid` | Moves to the latest supported minor version and patch. |

Note that `patch` keeps you secure but still leaves you needing a separate plan for minor versions, or you will eventually fall out of support. Azure's documentation points out that `stable` and `rapid` keep the cluster inside the support window. For AKS Automatic clusters, `stable` is preconfigured. Whichever you choose, test new versions on a non-production cluster first, because automatic upgrades are the same operation as manual ones, just on a timetable.

Node images have their own **node OS upgrade channel**. Setting it to `NodeImage` refreshes node images automatically, and its schedule is controlled by a separate maintenance configuration named `aksManagedNodeOSUpgradeSchedule`. The older `node-image` value of the cluster channel is marked legacy and no longer recommended, so use the node OS channel for this.

### Planned maintenance windows

Automatic upgrades could start at the worst moment, so you can restrict them with **planned maintenance**, a schedule of days and hours when AKS may perform its own upgrade work. Azure recommends a window of at least four hours so a node pool has time to finish. Pick off-peak hours and set the time zone or UTC offset explicitly, because a window you believe is 02:00 local but is actually 02:00 UTC may land in the middle of a business day.

### Before every upgrade

A short routine prevents most trouble. List the available versions and read the release notes and deprecation warnings. Check that no PDB allows zero disruptions and that important services have at least two replicas with readiness probes. Confirm there is quota and subnet space for surge nodes. Upgrade a non-production cluster first, watch it, and only then do production. Afterward, run `kubectl get nodes` to check that every node reports the new version, and `kubectl get pods --all-namespaces` to check that pods are `Running` and ready. If something is wrong, you will want to find out in the maintenance window, while you are watching, and not from a customer the next morning.

### In practice

See which versions the shop's cluster can move to, and the state of the pools:

```bash
az aks get-upgrades --resource-group rg-aks-lab --name aks-lab --output table
az aks nodepool list --resource-group rg-aks-lab --cluster-name aks-lab --output table
```

The first command lists the current version and the versions you may upgrade to, with the one-minor-version rule applied. Upgrade a test cluster to a specific version (use a version your own output offers, not the example below):

```bash
az aks upgrade --resource-group rg-aks-lab --name aks-lab --kubernetes-version 1.31.2
```

Set an auto-upgrade channel and a weekly window. AKS may change the cluster during the four hours starting at 02:00 UTC on Sunday:

```bash
az aks update --resource-group rg-aks-lab --name aks-lab --auto-upgrade-channel patch
az aks maintenanceconfiguration add \
  --resource-group rg-aks-lab --cluster-name aks-lab \
  --name aksManagedAutoUpgradeSchedule \
  --schedule-type Weekly --day-of-week Sunday --interval-weeks 1 \
  --start-time 02:00 --duration 4 --utc-offset +00:00
```

The configuration must be named `aksManagedAutoUpgradeSchedule` for Kubernetes version upgrades to follow it. Azure notes that a change to the auto-upgrade setting can take up to 24 hours to take effect.

Before any upgrade, run `kubectl get pdb --all-namespaces`. The `ALLOWED DISRUPTIONS` column should be at least 1 for every budget. A `0` there means that application's pods cannot be drained, and the upgrade will stall on that node.

### Common mistakes

- Leaving a cluster on an unsupported version because "it works".
- Upgrading production first, with no test.
- Running a single replica of a service, then being surprised by downtime during a drain.
- Setting a PodDisruptionBudget that never lets a pod move.
- Choosing the `patch` channel and then never planning minor version upgrades.
- Setting the maintenance window at business peak, or forgetting its time zone.
- Treating node image updates as optional, so known vulnerabilities stay on the nodes.

### Key ideas

- Two things need updating: the Kubernetes version and the node operating system image. They are separate and need separate routines.
- Versions upgrade one minor version at a time, control plane first, then node pools.
- Node pools upgrade with surge: add a node, cordon and drain an old one, delete it, repeat.
- PDBs, single replicas, missing quota or subnet addresses and removed APIs are the usual blockers.
- Channels automate upgrades. Planned maintenance fixes when they may run. Test on non-production first.

### Key terms

- **Minor version upgrade**: moving to the next Kubernetes version, for example 1.30 to 1.31.
- **Node image upgrade**: updating the OS image of the nodes without changing the Kubernetes version.
- **Surge**: extra nodes added temporarily so an upgrade can replace nodes one at a time.
- **PodDisruptionBudget**: a limit on how many replicas of an app may be unavailable at once.
- **Auto-upgrade channel**: a setting that tells AKS which versions to move to automatically.
- **Planned maintenance**: the window in which AKS may perform automatic upgrades.

## Lesson 5: Troubleshooting pods with kubectl

When a release breaks, you rarely see a clear error message. You see a pod that is `Pending`, `CrashLoopBackOff` or `ImagePullBackOff`, and the question is why. This lesson gives you a repeatable routine: read the pod's status, which tells you which stage failed, then read its events and logs for the reason, then fix the cause in the deployment instead of in the running pod. The example throughout is Northwind Shop's new `checkout` release, which has just stopped working.

### Start with the cluster, then narrow down

Troubleshooting goes fastest when you move from wide to narrow. First confirm the cluster itself is healthy with `kubectl get nodes`: if nodes are `NotReady`, the problem is below the pods and no amount of pod debugging will help. Then list the pods in the namespace with `kubectl get pods --namespace shop`. Each row shows the pod's name, how many of its containers are ready (`READY`), its `STATUS`, how many times it has restarted and its age. The `STATUS` column is your first clue because each value points at a different stage of a pod's life.

### Reading the status

A pod goes through stages: it must be scheduled onto a node, its image must be pulled, its container must start, and it must pass its readiness check. The status tells you where it got stuck.

`Pending` means no node has been chosen. The scheduler could not place the pod. The usual reasons are that no node has enough free CPU or memory for the pod's **requests** (the amounts it asked to reserve), that every node carries a taint the pod does not tolerate, that a node selector matches nothing, or that a volume cannot be attached. Nothing has run yet, so there are no logs.

`ErrImagePull` and then `ImagePullBackOff` mean a node was chosen but could not download the container image. Look for a typo in the image name or tag, a tag that was never pushed, a private registry the cluster is not allowed to read (for Azure Container Registry, check that it is attached to the cluster so the node identity holds the pull permission), or no network path to the registry.

`CrashLoopBackOff` means the container starts, exits, and Kubernetes keeps restarting it with growing delays between attempts. The problem is inside the application: a missing environment variable, a wrong connection string, a failing start-up command or an exception on boot. If the container's last state is `OOMKilled`, it exceeded its memory limit and the kernel killed it.

`Running` with `READY 0/1` means the container is alive but its **readiness probe** is failing, so Kubernetes keeps it out of rotation and the service sends it no traffic.

### Events and logs: the reason behind the status

The status says where; the next two commands say why. `kubectl describe pod <name>` prints everything Kubernetes knows about the pod, and the part that matters most is the **Events** list at the bottom, which records what the scheduler and the node did: "Failed to pull image", "0/3 nodes are available: 3 Insufficient memory", "Back-off restarting failed container". Read the events first when a pod never started.

When the container did start, `kubectl logs <name>` shows what the application printed. There is a trap here. In a crash loop, the container you see now has just restarted and has hardly printed anything yet, while the useful error was printed by the previous one. Add `--previous` to read the logs of the container that just died. Remember too that every `kubectl` command applies to the `default` namespace unless you pass `--namespace` (or `-n`). Forgetting this and concluding that a pod does not exist is one of the most common mistakes.

### The pod is healthy but nothing arrives

Sometimes every pod is `Running` and `1/1` ready, yet users get errors. Look at the service. A service finds its pods by a **selector**, a set of labels that must match the labels on the pods. If the labels differ even slightly, for example `app: checkout` on the service and `app: check-out` on the pods, the service points at nothing. `kubectl get endpointslices --namespace shop -l kubernetes.io/service-name=checkout` shows the pod addresses a service actually uses (EndpointSlices are the current Kubernetes mechanism; the older Endpoints API is deprecated). An empty list means the selector matches no ready pod, which is either a label mismatch or pods that are failing their readiness probe.

### Fixing safely and rolling back

Once you know the cause, fix it where it comes from. Pods are disposable: Kubernetes will replace one that you edit or delete, and the replacement is built from the **deployment**, the object that describes the desired pods. If you fix the live pod by hand, the next release brings the fault straight back. Change the deployment, or better the manifest in Git that creates it, and let Kubernetes roll out new pods gradually.

If the cause was the release itself, the fastest remedy is a **rollback**. `kubectl rollout undo deployment/checkout` returns the deployment to its previous revision, and `kubectl rollout status` tells you when the new pods are ready. Roll back first when users are affected, then investigate calmly.

Two last checks catch problems that look like application bugs. Resource **requests and limits** matter: a request that is larger than any node can offer leaves a pod `Pending` forever, and a memory limit that is too small gets it killed repeatedly. And when pods have been replaced, `kubectl` forgets the history. Container Insights and Azure Monitor logs (Module 49) keep logs and events after the pods are gone, so you can investigate a failure that happened at 3 a.m.

### In practice

Work through this routine when the new `checkout` release fails:

```bash
kubectl get nodes
kubectl get pods --namespace shop
kubectl describe pod checkout-7c9d8b6f5-x2k4p --namespace shop
kubectl logs checkout-7c9d8b6f5-x2k4p --namespace shop --previous
kubectl get events --namespace shop --sort-by=.metadata.creationTimestamp
```

Typical output from the second command looks like this, and tells you most of what you need:

```text
NAME                        READY   STATUS             RESTARTS      AGE
catalog-5f8c7d9b4-9wq2z     1/1     Running            0             3d
checkout-7c9d8b6f5-x2k4p    0/1     CrashLoopBackOff   6 (40s ago)   9m
```

The catalog pod is fine, so the cluster is healthy and only `checkout` is broken. Six restarts in nine minutes confirm a crash loop, so `--previous` is the right way to read its logs. If the logs say a setting is missing, compare the deployment's environment variables with what the application expects:

```bash
kubectl get deployment checkout --namespace shop -o yaml
kubectl get secret checkout-config --namespace shop
```

Roll back while you investigate, then confirm the rollout finished:

```bash
kubectl rollout undo deployment/checkout --namespace shop
kubectl rollout status deployment/checkout --namespace shop
```

For a pod that is running but not serving, check where its service points and, if needed, open a shell inside it:

```bash
kubectl get svc checkout --namespace shop
kubectl get endpointslices --namespace shop -l kubernetes.io/service-name=checkout
kubectl exec --stdin --tty checkout-7c9d8b6f5-x2k4p --namespace shop -- sh
```

`exec` starts a shell in the running container so you can test, for example, whether it can resolve the database's name. It is for looking around. Any change you make there is lost when the pod is replaced.

### Common mistakes

- Reading only `kubectl get pods` and guessing, without `describe` and `logs`.
- Reading the logs of the new container when the crash happened in the previous one.
- Forgetting the `--namespace` flag and concluding that a resource does not exist.
- Deleting pods again and again, which hides the events that explain the failure.
- Setting no resource limits, so one pod can starve the whole node.
- Fixing a live pod by hand, so the next deployment brings the fault back.

### Key ideas

- Work from wide to narrow: nodes, then pods, then events and logs.
- The status shows which stage failed: `Pending` is scheduling, `ImagePullBackOff` is the image, `CrashLoopBackOff` is the application, and `Running` but not ready is the readiness probe.
- `describe` gives the events and `logs --previous` gives the dead container's output.
- If a service has no traffic, compare its selector with the pod labels and check its EndpointSlices.
- Fix the deployment, not the pod, and roll back first when users are affected.

### Key terms

- **CrashLoopBackOff**: a pod whose container keeps starting and failing, with growing waits between restarts.
- **ImagePullBackOff**: a pod that cannot download its container image.
- **Pending**: a pod that has not been placed on any node.
- **Events**: the cluster's record of what happened to a resource.
- **Readiness probe**: a check that decides whether a pod should receive traffic.
- **Rollback**: returning a deployment to its previous version with `kubectl rollout undo`.

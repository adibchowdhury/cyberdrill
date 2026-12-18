# Module 25: Azure Kubernetes Service Operations

Module 24 showed what containers and Kubernetes are. This module is about running a managed cluster as an administrator: what Azure looks after and what you still own, how the nodes and the network are laid out, how pods and people prove who they are, how to keep a cluster patched without an outage, and how to find out why a pod is not running. Azure Kubernetes Service (AKS) is the main example, with the AWS and Google equivalents (Amazon EKS and GKE) named where they differ.

## Lesson 1: AKS architecture: control plane and node pools

A Kubernetes cluster has two halves: the part that decides what runs where, and the machines that run it. AKS manages the first half for you. Knowing the line between them tells you what to fix and what to raise with Microsoft.

{{visual:aks-node-drain}}

### Key ideas
- The **control plane** holds the Kubernetes API server, the scheduler, the controllers and **etcd**, the database of cluster state. In AKS, Azure runs and patches it. You do not see these machines and you do not log in to them.
- **Worker nodes** are VMs that run your pods. They belong to you in the sense that they appear in your subscription, in an automatically created **node resource group** (named `MC_<resource-group>_<cluster>_<region>` by default), and you pay for them.
- Nodes are grouped into **node pools**. Each pool is a virtual machine scale set (Module 22) of one VM size and one operating system image, so all nodes in a pool are alike.
- Every cluster needs at least one **system node pool**, which runs core components such as CoreDNS and the metrics server. **User node pools** run your applications. Separating them stops a noisy app from starving the cluster's own services.
- Use several user pools when workloads differ: for example a small general pool, a pool of memory-heavy VMs for a database, and a Windows pool for a legacy app. Pods are directed to a pool with **labels**, **node selectors**, **taints** and **tolerations**.
- AKS offers **pricing tiers**. The Free tier has no uptime SLA and suits learning and testing. The Standard tier adds a financially backed API availability SLA (higher when the cluster uses availability zones) and is the usual production choice. A Premium tier adds long-term support for older Kubernetes versions. Check Microsoft's current pricing page for details.
- Spread nodes across **availability zones** when the region supports them, so one zone failure does not take out the whole cluster (Module 22).
- You still own the nodes' capacity, your workloads' configuration, the network and the identities. The shared responsibility model (Module 2) applies: Azure secures the control plane, you secure what runs on the cluster.
- Amazon EKS and Google GKE follow the same pattern: a managed control plane and worker nodes in node groups or node pools.

### In practice
- Create a small test cluster and connect to it:

```bash
az group create --name rg-aks-lab --location westeurope
az aks create \
  --resource-group rg-aks-lab --name aks-lab \
  --node-count 2 --zones 1 2 3 \
  --generate-ssh-keys
az aks get-credentials --resource-group rg-aks-lab --name aks-lab
kubectl get nodes
```

- Add a user node pool and list the pools:

```bash
az aks nodepool add --resource-group rg-aks-lab --cluster-name aks-lab \
  --name apps --node-count 2 --node-vm-size Standard_D4s_v5 --mode User
az aks nodepool list --resource-group rg-aks-lab --cluster-name aks-lab --output table
```

- Look in the node resource group to see the scale sets, disks and load balancer AKS created. Do not rename or change these by hand: AKS expects to manage them.
- Delete lab clusters when finished. Nodes cost money while they run.

### Common mistakes
- Running every workload in the system pool.
- Editing resources in the node resource group directly, which AKS may undo or break.
- Choosing very small VM sizes, so system pods use most of each node.
- Using the Free tier for a production workload and expecting an SLA.
- Believing Azure patches the applications and the worker nodes' contents automatically in every case. Node updates need configuration (lesson 4).

### Key terms
- **Control plane**: the managed part of Kubernetes that holds the API, scheduler and state.
- **Node pool**: a group of identical worker nodes backed by a scale set.
- **System node pool**: the pool that runs core cluster components.
- **Node resource group**: the resource group where AKS creates the cluster's VMs, disks and network resources.
- **Taint and toleration**: a rule that keeps pods off a node unless they explicitly accept it.

## Lesson 2: Cluster networking: kubenet and Azure CNI

Every pod needs an IP address, and every other pod, service and user needs a way to reach it. How AKS gives out those addresses is a design choice you make when you create the cluster, and some choices are hard to change later.

### Key ideas
- Kubernetes has a **pod network** (addresses for pods), a **service network** (virtual addresses for services) and the node network (the VNet subnet the VMs sit in).
- **kubenet** is the older basic plugin. Nodes get VNet IP addresses, but pods get addresses from a separate, private range and traffic is translated and routed through the node. It saves VNet addresses but adds route-table complexity and limits. Microsoft has announced that kubenet is being retired, so use it only for existing clusters and check the retirement date on Microsoft Learn before you plan around it.
- **Azure CNI** gives pods IP addresses from the **VNet subnet itself**. Pods are reachable directly from other VNet resources and from on-premises networks. The trade-off is **IP consumption**: a node may reserve dozens of addresses for its pods, so a small subnet runs out quickly.
- **Azure CNI Overlay** gives pods addresses from a private overlay range that is separate from the VNet, while nodes stay in the VNet. It scales to large clusters without using many VNet addresses and is the usual recommendation for new clusters. Pods are not directly addressable from outside the cluster, so inbound traffic goes through services and ingress.
- Plan address ranges before you build: the node subnet, the pod range (for overlay), the service CIDR and the DNS service IP must **not overlap** each other or any network you will connect through peering or VPN (Module 32).
- Services expose pods inside the cluster. A **ClusterIP** service is internal only, **NodePort** opens a port on each node and **LoadBalancer** asks Azure to create a load balancer with a public or internal IP (Module 34).
- An **ingress controller** (for example the managed application routing add-on or Application Gateway for Containers) routes HTTP and HTTPS by host name and path, so many services can share one public IP.
- **Network policies** are firewall rules between pods. By default every pod can talk to every other pod. Azure supports network policy engines that enforce rules such as "only the web pods may reach the database pods".
- Amazon EKS uses the **VPC CNI**, which, like Azure CNI, gives pods VPC addresses.

### In practice
- Create a cluster that uses the overlay model:

```bash
az aks create \
  --resource-group rg-aks-lab --name aks-overlay \
  --network-plugin azure --network-plugin-mode overlay \
  --pod-cidr 192.168.0.0/16 \
  --generate-ssh-keys
```

- See how pods and services are addressed:

```bash
kubectl get pods --all-namespaces -o wide
kubectl get svc --all-namespaces
```

- Before connecting the cluster to a hub network, write down every address range involved and check them for overlap.
- Test a policy by running a temporary pod and trying to reach another service. Then apply a network policy and test again.

### Common mistakes
- Choosing Azure CNI with a /24 subnet and then not being able to add nodes.
- Overlapping the service CIDR or pod range with an on-premises network, which breaks routing later.
- Assuming a pod can only be reached from inside the cluster, or that it is protected, with no network policy in place.
- Exposing every service with type LoadBalancer, so each one gets its own public IP and cost.
- Picking a network plugin without checking whether it can be changed on an existing cluster.

### Key terms
- **kubenet**: the basic AKS network plugin that gives pods addresses outside the VNet and routes through nodes.
- **Azure CNI**: the plugin that gives pods addresses from the VNet subnet.
- **Overlay network**: a separate private address range used for pods and carried over the node network.
- **Ingress controller**: the component that routes web traffic into services by host name and path.
- **Network policy**: a rule that limits which pods may talk to which.

## Lesson 3: Identity for clusters and workloads

There are two separate identity questions in a cluster: who may manage and use it, and how do the apps inside it prove who they are to Azure services. Mixing these up leads to over-powered cluster admins and secrets stored in manifests.

### Key ideas
- **People** reach the Kubernetes API with `kubectl`. AKS can use **Microsoft Entra ID** for authentication, so users sign in with their work identity, MFA and Conditional Access apply (Module 13), and no shared admin certificate is needed.
- **Authorization** decides what a signed-in user can do. Two options exist: Kubernetes **RBAC** (Roles and RoleBindings inside the cluster, bound to Entra users or groups) or **Azure RBAC for Kubernetes authorization**, where Azure role assignments such as *Azure Kubernetes Service RBAC Reader* or *Writer* are made at the cluster or namespace scope (Module 11). Bind roles to **groups**, not individuals.
- Disable **local accounts** when Entra integration is on, so the shared cluster-admin credential cannot be used as a back door. Keep a break-glass plan (Module 15).
- The **cluster's own identity** is separate. AKS uses a **managed identity** (Module 14) to create load balancers, attach disks and join subnets. Another **kubelet identity** lets nodes pull images from Azure Container Registry when you attach the registry.
- **Apps in pods** need identity too, to reach Key Vault, storage or databases. Do not put keys in container images or in plain Kubernetes Secrets.
- **Microsoft Entra Workload ID** is the current approach: a pod's Kubernetes **service account** is federated with a managed identity (or app registration). The pod gets a short-lived token with no secret to store, and you give that identity only the Azure roles it needs. It replaces the older **pod-managed identity**, which is deprecated.
- To use workload identity the cluster needs the **OIDC issuer** and the workload identity feature turned on. You then create a managed identity, a **federated credential** that trusts the cluster's issuer and one specific service account, and label the pod so it receives the token.
- Use the **Azure Key Vault provider for the Secrets Store CSI driver** to mount Key Vault secrets into pods without copying them into the cluster.
- On AWS the same ideas are **IAM roles for service accounts (IRSA)** or **EKS Pod Identity**.

### In practice
- Turn on Entra integration and Azure RBAC at creation, and block local accounts:

```bash
az aks create \
  --resource-group rg-aks-lab --name aks-secure \
  --enable-aad --enable-azure-rbac --disable-local-accounts \
  --enable-oidc-issuer --enable-workload-identity \
  --generate-ssh-keys
```

- Give a platform team group read access to one namespace only:

```bash
az role assignment create \
  --assignee-object-id <group-object-id> --assignee-principal-type Group \
  --role "Azure Kubernetes Service RBAC Reader" \
  --scope <cluster-resource-id>/namespaces/shop
```

- Check what a user can do inside the cluster:

```bash
kubectl auth can-i delete pods --namespace shop
```

- When a pod fails to read a secret, check that its service account matches the federated credential exactly: the namespace, name and issuer must all match.

### Common mistakes
- Leaving local accounts enabled, so a shared credential bypasses Entra and its logs.
- Giving every developer cluster-admin because it is quick.
- Putting connection strings in environment variables in a manifest checked into Git.
- Giving the workload's identity Owner or Contributor rather than the one role it needs.
- Typing the wrong namespace or service account name in the federated credential, then spending hours on a `403` or sign-in error.

### Key terms
- **Kubernetes RBAC**: roles and bindings stored inside the cluster.
- **Azure RBAC for Kubernetes**: Azure role assignments that authorize actions inside the cluster.
- **Service account**: the identity a pod uses inside Kubernetes.
- **Workload identity**: a federation that lets a pod's service account obtain Azure tokens without a stored secret.
- **OIDC issuer**: the cluster's token-signing endpoint that Entra is told to trust.

## Lesson 4: Upgrades, node image patching and maintenance windows

A cluster that is never updated slowly becomes unsupported and insecure. Updating is also where most outages happen if it is done carelessly. AKS has two separate things to keep current, and different tools for each.

### Key ideas
- **Kubernetes version upgrades** move the control plane and nodes to a newer minor version (for example 1.30 to 1.31). Kubernetes releases a new minor version about every four months, and AKS supports only a few recent minor versions at a time. Check the AKS supported-versions page for the exact policy.
- Upgrades go **one minor version at a time**. You cannot jump over a version. Upgrade the control plane first, then the node pools.
- **Node image upgrades** update the operating system image on the nodes (security fixes and kernel updates) without changing the Kubernetes version. Linux node images are refreshed regularly, and Windows images roughly monthly. Check the AKS release notes for current cadence.
- During a node upgrade AKS uses **surge**: it adds extra nodes (the default is one extra, or a percentage you set with `--max-surge`), **cordons and drains** an old node so pods are rescheduled, replaces it, and repeats. Pods that cannot be rescheduled hold the upgrade up.
- A **PodDisruptionBudget (PDB)** tells Kubernetes how many replicas of an app must stay up during a drain. A PDB that allows no disruption can block the upgrade completely.
- Run **at least two replicas** of important apps and give them **readiness probes**, so traffic only goes to pods that are ready.
- **Auto-upgrade channels** let AKS upgrade for you: `none`, `patch`, `stable`, `rapid` and `node-image`. A separate **node OS upgrade channel** controls how node images are updated. Pick the least aggressive channel that keeps you supported, and try new versions in a **non-production cluster first**.
- **Planned maintenance** sets the days and hours when AKS may run these automatic upgrades. It is a window for AKS's own work, so choose off-peak time and your time zone.
- Read **deprecation warnings** before upgrading. Kubernetes removes old API versions in newer releases, and manifests that use them fail.
- EKS and GKE offer comparable features (managed node group updates and release channels).

### In practice
- See what versions are available and check the pools:

```bash
az aks get-upgrades --resource-group rg-aks-lab --name aks-lab --output table
az aks nodepool list --resource-group rg-aks-lab --cluster-name aks-lab --output table
```

- Upgrade the cluster to a specific version in a test environment first:

```bash
az aks upgrade --resource-group rg-aks-lab --name aks-lab --kubernetes-version 1.31.2
```

- Set an auto-upgrade channel and a maintenance window:

```bash
az aks update --resource-group rg-aks-lab --name aks-lab --auto-upgrade-channel patch
az aks maintenanceconfiguration add \
  --resource-group rg-aks-lab --cluster-name aks-lab \
  --name aksManagedAutoUpgradeSchedule \
  --schedule-type Weekly --day-of-week Sunday --interval-weeks 1 \
  --start-time 02:00 --duration 4 --utc-offset +00:00
```

- Before every upgrade, run `kubectl get pdb --all-namespaces` and check no budget allows zero disruptions.

### Common mistakes
- Leaving a cluster on an unsupported version because "it works".
- Upgrading production first, with no test.
- Running a single replica of a service, then being surprised by downtime during a drain.
- Setting a PodDisruptionBudget that never lets a pod move.
- Setting the maintenance window at business peak, or forgetting its time zone.
- Treating node image updates as optional, so known vulnerabilities stay on the nodes.

### Key terms
- **Minor version upgrade**: moving to the next Kubernetes version, for example 1.30 to 1.31.
- **Node image upgrade**: updating the OS image of the nodes without changing the Kubernetes version.
- **Surge**: extra nodes added temporarily so an upgrade can replace nodes one at a time.
- **Cordon and drain**: marking a node as unschedulable and moving its pods away.
- **PodDisruptionBudget**: a limit on how many replicas of an app may be unavailable at once.
- **Planned maintenance**: the window in which AKS may perform automatic upgrades.

## Lesson 5: Troubleshooting pods with kubectl

When a release breaks, you rarely see a clear error. You see a pod that is `Pending`, `CrashLoopBackOff` or `ImagePullBackOff`. A calm, repeatable routine finds the cause fast.

### Key ideas
- Start broad and narrow down. Cluster and nodes first, then the pod, then its logs and events.
- A pod's **status** tells you which stage failed:
  - `Pending`: the scheduler cannot place it. Common causes are not enough CPU or memory on any node, a taint with no toleration, a node selector that matches nothing, or a volume that cannot be attached.
  - `ImagePullBackOff` or `ErrImagePull`: the node cannot pull the image. Check for a typo in the image name or tag, a private registry with no permission (for AKS and Azure Container Registry, check the registry is attached to the cluster) and network access to the registry.
  - `CrashLoopBackOff`: the container starts, exits and is restarted with growing delays. The cause is inside the app: a missing environment variable, a bad connection string, a failed start-up command, or running out of memory.
  - `OOMKilled` (shown in the last state): the container used more memory than its limit.
  - `Running` but `0/1 Ready`: a **readiness probe** is failing, so the pod receives no traffic.
- `kubectl describe pod` shows the **events** at the bottom, usually the quickest clue.
- `kubectl logs` shows the app's output. After a crash, use `--previous` to read the logs of the container that just died, because the current one has only just started.
- If the pod is healthy but the service has no traffic, check the **service selector** matches the pod labels. `kubectl get endpoints` shows which pods a service actually points at.
- Do not edit running pods to fix a problem. Change the **deployment** (or the manifest in Git) and let Kubernetes roll the change out. If a bad release is the cause, `kubectl rollout undo` restores the previous version.
- Check **resource requests and limits**. A request that is too large leaves a pod unschedulable. A limit that is too small kills it.
- Look beyond the cluster when needed: node health, **Container Insights** and Azure Monitor logs (Module 49) keep history that disappears from `kubectl` after pods are replaced.

### In practice
- Work through this routine for a failing release:

```bash
kubectl get nodes
kubectl get pods --namespace shop
kubectl describe pod checkout-7c9d8b6f5-x2k4p --namespace shop
kubectl logs checkout-7c9d8b6f5-x2k4p --namespace shop --previous
kubectl get events --namespace shop --sort-by=.lastTimestamp
```

- If the logs say a setting is missing, compare the deployment's environment variables with what the app expects:

```bash
kubectl get deployment checkout --namespace shop -o yaml
kubectl get secret checkout-config --namespace shop
```

- Roll back while you investigate, then confirm the rollout:

```bash
kubectl rollout undo deployment/checkout --namespace shop
kubectl rollout status deployment/checkout --namespace shop
```

- For a pod that is running but not serving, check the service and where it points:

```bash
kubectl get svc,endpoints checkout --namespace shop
kubectl exec --stdin --tty checkout-7c9d8b6f5-x2k4p --namespace shop -- sh
```

### Common mistakes
- Reading only `kubectl get pods` and guessing, without `describe` and `logs`.
- Reading the logs of the new container when the crash happened in the previous one.
- Forgetting the `--namespace` flag and concluding that a resource does not exist.
- Deleting pods again and again, which hides the events that explain the failure.
- Setting no resource limits, so one pod can starve the whole node.
- Fixing a live pod by hand, so the next deployment brings the fault back.

### Key terms
- **CrashLoopBackOff**: a pod whose container keeps starting and failing, with growing waits between restarts.
- **ImagePullBackOff**: a pod that cannot download its container image.
- **Pending**: a pod that has not been placed on any node.
- **Events**: the cluster's record of what happened to a resource.
- **Readiness probe**: a check that decides whether a pod should receive traffic.
- **Rollback**: returning a deployment to its previous version with `kubectl rollout undo`.

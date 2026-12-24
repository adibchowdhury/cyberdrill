# Module 26: Kubernetes Workloads, Scaling and GitOps

Module 25 covered the cluster itself: control plane, node pools, networking, identity and upgrades. This module is about what you run on it. You will describe an application to Kubernetes, give it the right amount of CPU and memory, let it scale, package it so it can be installed the same way every time, keep the cluster in step with a Git repository, and stop one bad pod from becoming a cluster-wide problem. The examples use AKS, and the Kubernetes parts apply the same way on Amazon EKS and Google GKE.

## Lesson 1: Deployments, services, config maps and secrets

Imagine a small online shop whose web front end runs as a container (module 24). On a single VM you would start the container, hope it stays up, and log in to restart it when it crashes. A Kubernetes cluster has many nodes and many containers, so nobody starts things by hand. Instead you write down the state you want, such as "three copies of this image, reachable on port 80", and controllers inside the cluster keep making reality match. This lesson covers the objects you will write most often, using the shop's web app as the example throughout.

### Describing the state you want with a Deployment

A **pod** is the smallest thing Kubernetes runs: one or more containers that share an address and are scheduled together onto a node. A pod on its own is fragile. If its node fails, nothing brings the pod back. A **Deployment** fixes that. It is an object that declares the desired state for a set of identical pods: which container image to run, how many copies (called **replicas**), and how to update them.

A Deployment does not create pods directly. It creates a **ReplicaSet**, and the ReplicaSet creates and replaces the pods. The ReplicaSet's only job is to count. If you asked for three replicas and a node dies and takes one pod with it, the ReplicaSet sees two, and starts a third on another node. You never log in to fix it. This loop, where a controller compares what you asked for with what exists and closes the gap, is how almost everything in Kubernetes works.

You choose which pods a Deployment owns with **labels**, which are key-value pairs attached to objects. The Deployment's `selector` says "I own pods labelled `app: web`", and its pod template gives new pods that same label. If the two do not match, Kubernetes rejects the Deployment. The label idea returns in the next section, because Services use it too.

### Rolling updates and readiness probes

Version 1.4.3 of the shop is ready. You change the image in the Deployment, and Kubernetes does not stop all three pods and start three new ones, which would leave customers with an error page for a minute. By default a Deployment does a **rolling update**: it creates a new ReplicaSet for the new version, scales it up one step, scales the old ReplicaSet down one step, and repeats. Two settings control the pace. `maxSurge` is how many extra pods may exist above the replica count during the update, and `maxUnavailable` is how many pods may be missing. Both default to 25%, so with three replicas Kubernetes rounds up the surge to one extra pod and rounds down the unavailable count to zero, which means capacity never drops below three.

There is a trap. A container that has started is not necessarily ready to serve. The shop's web app may need ten seconds to load its settings and connect to a database. If Kubernetes counted a pod as healthy the moment its process started, it would remove an old pod and send customers to a new one that cannot answer yet. A **readiness probe** prevents this. It is a small check, such as requesting `/healthz`, that Kubernetes repeats; a pod only receives traffic, and only counts toward the rollout, once the check succeeds. If the new version is broken and its probe never passes, the rollout stalls with the old pods still serving, which is exactly the safe failure you want.

Every update is kept as a numbered revision. If 1.4.3 turns out to misbehave anyway, `kubectl rollout undo` returns the Deployment to the previous revision, and `kubectl rollout status` lets you watch either direction until it finishes.

### Giving pods a stable address with a Service

Pods are temporary. Each new pod gets a new IP address, and during that rolling update the addresses of every pod change. If another part of the shop needs to call the web app, it cannot hard-code a pod address. A **Service** solves this. It gives a set of pods one stable name and one virtual IP address, and forwards traffic to whichever pods currently match its **label selector**. The Service watches the pods, and only pods that pass their readiness probe are included, so the probe protects normal traffic as well as rollouts.

The Service `type` decides who can reach it. `ClusterIP`, the default, is reachable only from inside the cluster, which suits an internal API. `NodePort` opens a fixed port on every node. `LoadBalancer` asks the cloud to build a real load balancer; on AKS this is an Azure Load Balancer with a public IP address, or an internal one if you add the internal-load-balancer annotation described in the AKS documentation. Inside the cluster, other pods reach the Service by its name, for example `web.shop`, because the cluster has its own DNS.

For web traffic, giving every site its own load balancer gets expensive. An **Ingress**, or the newer Gateway API, lets many Services share one entry point, with rules that route by host name and path. A controller you install (module 25) does the work. If a Service has no pods behind it, the usual cause is a selector that does not match the pod labels, and `kubectl get endpoints web --namespace shop` shows an empty list.

### Keeping settings outside the image with ConfigMaps and Secrets

The shop needs a log level in testing different from production, and a database password. If you bake those into the image, you need a separate image per environment, and the password sits in the image for anyone who can pull it. Kubernetes keeps settings in separate objects. A **ConfigMap** holds ordinary settings, and a **Secret** holds sensitive values. Both can be given to a pod as environment variables or as files mounted into the container, so one image can run unchanged in test and in production.

Be clear about what a Secret is. Its values are stored encoded with base64, which is a way of writing bytes as text, not encryption. Anyone who can read the Secret object can decode it in one command. The protections are around it: Kubernetes RBAC controls who can read Secrets, and AKS can encrypt Secrets at rest in its etcd store using keys that you manage. For real credentials, many teams keep them in Azure Key Vault and mount them into pods with the Secrets Store CSI driver and its Azure Key Vault provider, using a workload identity (module 14) so that the pod proves who it is without any password in the cluster.

Last, **namespaces** divide one cluster into named areas. Putting the shop in a `shop` namespace, rather than `default`, lets you give it its own RBAC rules and quotas and keeps its objects apart from other teams'.

### In practice

- A small Deployment and Service, saved as `web.yaml`. The `selector` and the pod `labels` match, and the readiness probe checks `/healthz`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: shop
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: myregistry.azurecr.io/shop/web:1.4.2
          ports:
            - containerPort: 8080
          envFrom:
            - configMapRef:
                name: web-settings
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  type: ClusterIP
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 8080
```

- Create the namespace and the config, apply the file, and watch the rollout. `kubectl apply` sends the desired state to the cluster, and `rollout status` waits until the new pods are ready:

```bash
kubectl create namespace shop
kubectl create configmap web-settings --namespace shop --from-literal=LOG_LEVEL=info
kubectl apply -f web.yaml
kubectl rollout status deployment/web --namespace shop
kubectl get pods,svc --namespace shop
```

- Roll out a new image and, if it misbehaves, go back:

```bash
kubectl set image deployment/web web=myregistry.azurecr.io/shop/web:1.4.3 --namespace shop
kubectl rollout undo deployment/web --namespace shop
```

- Pin the image to a version tag or a digest, not `latest`, so a rollout is predictable and can be repeated.

### Common mistakes

- Treating a base64 Secret as if it were encrypted, or committing it to a Git repository.
- Using the `latest` image tag, so two pods can run different code.
- Having a Service selector that does not match the pod labels, which leaves the Service with no endpoints.
- Leaving out the readiness probe, so traffic reaches pods that are not ready.
- Running everything in the `default` namespace with no separation.

### Key ideas

- A Deployment declares the image, the replica count and the update method. It creates a ReplicaSet, which creates and replaces the pods.
- A rolling update replaces pods gradually, paced by `maxSurge` and `maxUnavailable` (both default 25%). A readiness probe decides when a new pod may receive traffic, and `kubectl rollout undo` goes back a revision.
- A Service gives changing pods one stable name and IP, found by label selector. `ClusterIP` is internal, `NodePort` opens a node port, and `LoadBalancer` creates a cloud load balancer.
- ConfigMaps and Secrets keep settings out of the image. A Secret is encoded, not encrypted, so control who can read it or use Key Vault.
- Namespaces separate teams and environments in one cluster.

### Key terms

- **Deployment**: the object that keeps a set of identical pods running and updates them gradually.
- **ReplicaSet**: the controller, created by a Deployment, that keeps the pod count right.
- **Readiness probe**: a repeated check that decides whether a pod may receive traffic.
- **Service**: a stable name and IP in front of a changing set of pods.
- **ConfigMap**: non-secret configuration passed to pods.
- **Secret**: a Kubernetes object for sensitive values, encoded but not encrypted by default in the API.

## Lesson 2: Resource requests, limits and autoscaling

The shop's cluster has three nodes, each with four CPU cores and 16 GiB of memory, and dozens of pods. If you say nothing about how much each pod needs, the scheduler has to guess where to put them, and one greedy pod can slow or crash its neighbours. This lesson shows how to describe a pod's needs, what Kubernetes does when a pod exceeds them, and how the number of pods and nodes follows demand. It also covers the setting that protects an app during node upgrades, which matters when you must upgrade a cluster in business hours.

### Requests: what a container is promised

A **request** is the amount of CPU and memory a container is guaranteed. The **scheduler**, the control plane component that picks a node for each new pod, adds up the requests of the pods already on each node and only places a new pod where its requests fit. The node's kubelet also reserves that amount. A request is not a ceiling: a container may use more than its request if the node has spare capacity.

CPU is measured in cores. `1` is one core and `500m` is 500 millicores, or half a core. Memory is measured in bytes with binary suffixes, so `256Mi` is 256 mebibytes. Suppose the shop's web container requests `250m` CPU and `256Mi` of memory. A node with four cores and 16 GiB can hold many of them, and the scheduler keeps track of what is left. When no node has enough unreserved room, the pod stays in the **Pending** state until room appears.

Requests also cost money. You pay for the nodes whether or not their capacity is used, and requests decide how many pods fit on a node. A request ten times larger than the real need means ten times fewer pods per node.

### Limits: what happens at the ceiling

A **limit** is the most a container may use, and the two resources are enforced differently because they behave differently. CPU can be shared out moment by moment, so a container that wants more than its CPU limit is **throttled**: the kernel gives it less processor time and it simply runs slower. Memory cannot be taken back gently. A container that goes over its memory limit can be killed by the kernel's out-of-memory handler; Kubernetes reports the reason as `OOMKilled` and restarts the container. A pod that restarts again and again with `OOMKilled` has a limit that is too low for its real needs, or a memory leak.

The settings also decide who loses when a node runs short of memory. Kubernetes assigns each pod a quality-of-service class. A pod with no requests or limits is `BestEffort` and is evicted first. A pod whose requests equal its limits is `Guaranteed` and is evicted last. Everything between is `Burstable`. Production apps should at least set requests, so they are never BestEffort.

Many teams set a memory limit and leave out a CPU limit, because CPU throttling can slow an app even when the node has idle processors. That is a team choice, so follow your organisation's standard.

### Scaling the number of pods and nodes

Demand changes. The shop is quiet at night and busy at lunch. The **Horizontal Pod Autoscaler (HPA)** changes the number of replicas to keep a metric near a target, for example average CPU at 70% **of the request**. That last phrase matters. If the web pods request `250m` and are using `175m` each, utilisation is 70%. If they are using more, the HPA adds replicas; if far less, it removes them, never going below the minimum or above the maximum you set. The HPA reads its numbers from the metrics server, which AKS includes. Without CPU requests there is no percentage to calculate, so the HPA cannot work.

New pods need room, and room means nodes. The **cluster autoscaler** adds a node to a node pool when pods are Pending because nothing fits, and removes nodes that are mostly empty. You give each pool a minimum and a maximum. The two autoscalers work as a chain: the HPA adds pods, and the cluster autoscaler adds the nodes to hold them. If the HPA's maximum would need more nodes than the pool's maximum allows, the extra pods stay Pending.

Other tools cover other needs. The **Vertical Pod Autoscaler** recommends or sets requests for a pod, and should not act on the same CPU or memory metric as the HPA. **KEDA**, an AKS add-on, scales on events such as the length of a queue. On EKS, the cluster autoscaler or Karpenter adds nodes, and GKE has its own node pool autoscaler, while the pod-level objects stay the same.

### Protecting availability with a PodDisruptionBudget

Scaling down, draining a node for maintenance and upgrading a cluster all remove pods on purpose. These are **voluntary disruptions**, as opposed to a node crashing. When a node is drained, Kubernetes **evicts** its pods, meaning it asks them to leave and lets their controller start replacements elsewhere. If all of the shop's web pods sat on the node being drained, the site would go down while it happened.

A **PodDisruptionBudget (PDB)** limits this. It names a set of pods by label and says either `minAvailable` (how many must stay up) or `maxUnavailable` (how many may be down), but not both. With three web replicas and `minAvailable: 2`, a drain may evict one web pod, wait until its replacement is ready, and only then evict the next. An eviction that would break the budget is refused and retried. This is how a node-by-node cluster upgrade keeps traffic flowing, and it only works if the app has more than one replica and a working readiness probe, because a new pod counts as available only when it is ready.

A budget can also be too strict. `maxUnavailable: 0` blocks every voluntary eviction, so the node drain waits until it times out and the upgrade stops. Pick a budget that lets at least one pod move.

### In practice

- Set requests and limits in the container section of the Deployment:

```yaml
          resources:
            requests:
              cpu: 250m
              memory: 256Mi
            limits:
              memory: 512Mi
```

- Add a Horizontal Pod Autoscaler and watch it. `kubectl autoscale` creates the HPA, `get hpa` shows current against target, and `top pods` shows real usage:

```bash
kubectl autoscale deployment web --namespace shop --cpu-percent=70 --min=3 --max=10
kubectl get hpa --namespace shop
kubectl top pods --namespace shop
```

- Turn on the cluster autoscaler for the `apps` node pool:

```bash
az aks nodepool update --resource-group rg-aks-lab --cluster-name aks-lab \
  --name apps --enable-cluster-autoscaler --min-count 2 --max-count 6
```

- Keep at least two web pods up during drains and upgrades:

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: web
  namespace: shop
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: web
```

- Find out why a pod is not running, and look for `Insufficient cpu` (the request does not fit), `OOMKilled` (the memory limit is too low) or `FailedScheduling`:

```bash
kubectl describe pod web-6d9f7c5b8-abcde --namespace shop
kubectl get events --namespace shop --sort-by=.lastTimestamp
```

### Common mistakes

- Creating pods with no requests, so scheduling and HPA percentages are meaningless.
- Setting the memory limit below what the application really needs, then seeing restarts.
- Copying the same numbers to every app instead of measuring with `kubectl top` or Azure Monitor.
- Setting the HPA maximum higher than the cluster autoscaler maximum, so new pods stay Pending.
- Having one replica and no PodDisruptionBudget, then losing the app during a node upgrade, or setting a budget that allows no eviction at all.

### Key ideas

- A request is the guaranteed amount and drives scheduling. A limit is the ceiling: over the CPU limit a container is throttled, over the memory limit it is killed.
- Pods without requests are `BestEffort` and are evicted first.
- The HPA changes the replica count to hold a metric, such as CPU at 70% of the request, near its target. The cluster autoscaler adds and removes nodes so that the pods fit.
- A PodDisruptionBudget limits how many pods may be down during drains and upgrades, and needs more than one replica and a readiness probe to be useful.

### Key terms

- **Request**: the resources a container is guaranteed and the scheduler reserves.
- **Limit**: the most a container may use. Over the memory limit it is killed.
- **HPA**: the autoscaler that changes the number of pods.
- **Cluster autoscaler**: the component that adds and removes nodes in a pool.
- **PodDisruptionBudget**: a limit on how many pods may be unavailable during voluntary disruptions.

## Lesson 3: Packaging applications with Helm

A real application is never one YAML file. The shop's web app is a Deployment, a Service, a ConfigMap, a PodDisruptionBudget and an Ingress, and the production values differ from test: more replicas, bigger requests, a different host name. Copying those files into a folder per environment and editing them by hand leads to drift, where test and production slowly stop matching and nobody remembers why. Helm solves this by packaging the files as one versioned unit with settings you can change. This lesson explains how a chart turns into running objects, and how to install, upgrade and undo a release safely.

### Charts, values and releases

**Helm** is the package manager for Kubernetes, in the same sense that `apt` is for Ubuntu. A package is called a **chart**: a folder containing templates, which are YAML files with gaps in them, and a file named `values.yaml` that fills the gaps with defaults. A template might say `replicas: {{ .Values.replicaCount }}`, and the values file says `replicaCount: 2`. Installing the chart renders the templates with the values and sends the result to the cluster.

The installed result is a **release**: one named, versioned instance of a chart in a namespace. You can install the same chart twice under different release names, one for test and one for production, and Helm tracks each separately. The point is that the chart stays the same while the values change. You override the defaults with `--set replicaCount=5` for a quick change, or better with your own file, such as `values-prod.yaml`, which you keep in Git where changes are reviewed.

Helm 3 has no server component in the cluster. It stores each release's history as Secrets in the release's namespace, with one record per revision. That history is what makes `helm rollback` possible, because Helm can look up exactly what it applied last time.

### The release workflow: preview, upgrade, roll back

Before changing a running system, look at what you are about to send. `helm lint` checks a chart for mistakes, and `helm template` renders the final YAML on your machine without installing anything. Reading that output, ideally in a code review, catches problems such as a wrong image tag before the cluster ever sees them.

To change a release you use `helm upgrade`. In a pipeline you usually write `helm upgrade --install`, which installs the release if it does not exist and upgrades it if it does, so one command works the first time and every time after. Adding `--atomic` makes Helm roll the release back automatically if the upgrade does not become healthy (Helm 4 renames the option `--rollback-on-failure` and keeps `--atomic` as a deprecated name), so a bad version does not stay half-applied. Helm waits for readiness the same way a Deployment does, so the rolling update and readiness probe from lesson 1 still protect you.

When you need to step back by hand, `helm history` lists the revisions and `helm rollback web 1` returns the release to revision 1. A rollback creates a new revision rather than erasing the failed one, which keeps the record honest.

### Getting charts, and trusting them

Charts are published in repositories, which are web servers with an index of charts, and in OCI registries. An **OCI registry** is the same kind of store that holds container images. Azure Container Registry can hold Helm charts as OCI artifacts next to your images, so a single registry serves both. You add a repository with `helm repo add`, refresh its index with `helm repo update`, and install from it by name.

A third-party chart is code that runs in your cluster, often with permission to create powerful objects. Treat it like any dependency. Pin the version so an upgrade cannot silently change behaviour, read what it creates with `helm template`, and prefer charts from maintainers you trust. Each chart documents its own install steps and settings, and these change between versions, so check them when you pick a version.

### Kustomize as the other approach

Templates are not the only way to handle environment differences. **Kustomize**, which is built into `kubectl` (`kubectl apply -k`), keeps plain YAML and applies **overlays** on top: a base folder holds the shared files, and a `prod` overlay says "change replicas to 5 and the image tag to 1.4.3". There are no gaps and no template language, which some teams find easier to read, and Helm's templating is more powerful for software that many people install with different options. Both are in common use, and the GitOps tools in the next lesson work with either.

### In practice

- Install a chart from an OCI registry, with a pinned version and a values file. Bitnami's own README now installs its charts this way. The version below is an example; look up the current one on the chart's page before you use it. (For a classic chart repository you would run `helm repo add` and `helm repo update` first, then install by `repo/chart` name):

```bash
helm install cache oci://registry-1.docker.io/bitnamicharts/redis --version 20.0.0 \
  --namespace shop --create-namespace -f values-test.yaml
helm list --namespace shop
```

- Preview, upgrade and roll back the shop's own chart:

```bash
helm template web ./charts/web -f values-prod.yaml | less
helm upgrade --install web ./charts/web --namespace shop -f values-prod.yaml --atomic
helm history web --namespace shop
helm rollback web 1 --namespace shop
```

- Store a chart in Azure Container Registry. `helm package` creates the `.tgz` file and `helm push` uploads it as an OCI artifact:

```bash
az acr login --name myregistry
helm package ./charts/web
helm push web-1.4.2.tgz oci://myregistry.azurecr.io/helm
```

### Common mistakes

- Running `helm install` from a laptop with local value changes that are not in Git.
- Using a chart without pinning its version, so an upgrade changes behaviour unexpectedly.
- Putting passwords in a values file in the repository.
- Editing resources by hand with `kubectl edit` after Helm created them. The next upgrade may overwrite the change, or fail on the conflict.
- Skipping `helm template` and finding mistakes only in the cluster.

### Key ideas

- A chart is templates plus default values. Installing it creates a release, a named and versioned instance in a namespace.
- Override values with a file kept in Git, rather than with edits made on the cluster.
- `helm template` and `helm lint` check before you change anything. `helm upgrade --install --atomic` is the safe pipeline command, and `helm rollback` returns to an earlier revision.
- Charts come from repositories or OCI registries such as Azure Container Registry. Pin versions and read third-party charts.
- Kustomize changes plain YAML with overlays and is an alternative to templates.

### Key terms

- **Chart**: a package of Kubernetes templates and default values.
- **Release**: one installed, named instance of a chart.
- **values.yaml**: the file of settings a chart's templates use.
- **Helm repository / OCI registry**: places charts are published and pulled from.
- **Kustomize**: a tool that changes plain YAML with overlays, without templates.

## Lesson 4: GitOps with Flux and Argo CD

Suppose three engineers on the shop team each run `kubectl apply` from their own laptop. One evening the site misbehaves, and nobody can say what is actually running, who changed it, or why. GitOps removes that problem by making a Git repository the single place where the cluster's desired state is written, and having the cluster pull its state from there. This lesson explains how that loop works, what Flux and Argo CD each provide, and how to avoid the ways it goes wrong.

### The idea: Git holds the truth, the cluster follows

In **GitOps** you store the desired state of the cluster in Git as YAML, Helm values or Kustomize files. A change is a pull request: someone proposes it, a colleague reviews it, and merging it is the approval. Git already records the author, the date and the reason for every commit, and undoing a bad change is a revert. A deployment stops being a command someone typed and becomes a reviewed, recorded change.

A controller running inside the cluster does the applying. It **pulls**: at an interval you set (the Flux documentation's own example uses five minutes, and the Azure command has an `--interval` option) it fetches the repository, compares it with what is in the cluster, and fixes any difference. Repeating that comparison is called **reconciliation**. This differs from the older approach in which a pipeline **pushes** changes using credentials for the cluster. With pull, the cluster's credentials never leave the cluster, and the controller also notices **drift**, which is any difference between the cluster and Git. If someone edits a Deployment by hand, the next reconciliation can put it back, called **self-heal**.

### Flux and Argo CD

The two main tools are both open-source projects of the CNCF, the foundation behind Kubernetes. **Flux** is a set of small controllers, each driven by its own object type. A `GitRepository` says where to fetch from, a `Kustomization` says which path to apply, and a `HelmRelease` installs a chart. **Argo CD** is built around one object, the `Application`, which names a repository path and a destination, and it comes with a web interface that shows whether each application is in sync and healthy. Teams pick on taste: Flux is lean and composable, Argo CD is easier to see.

Follow one change through either tool. An engineer edits `apps/web/deployment.yaml` in the shop's configuration repository to raise the replica count from three to five, and opens a pull request. A colleague reads the one-line difference and approves, and the merge lands on `main`. Within one interval the controller fetches the new commit, sees that the cluster has three replicas where Git says five, and applies the difference. Nobody needed cluster credentials on their laptop, and the pull request is the record of who asked for the change and who agreed to it. If the extra pods cause trouble, reverting the commit puts the cluster back the same way.

AKS includes a GitOps extension based on Flux v2. You create a configuration with `az k8s-configuration flux create`, naming the cluster, the repository and branch, and one or more kustomizations, each with a path. Creating the first configuration installs the `microsoft.flux` extension on the cluster. Azure Arc-enabled Kubernetes clusters (module 72) use the same commands, so one approach covers clusters in more than one place. The first time in a subscription you may need to register the resource providers and add the two CLI extensions, as shown below.

### Designing the repository

How you lay out the repository decides how safe GitOps is. A common layout keeps application source code in one repository and the deployment configuration in another, so a code commit does not itself change production. Within the configuration repository, each environment gets its own folder or branch, and promotion from test to production is a pull request that copies a version across, so production changes are always deliberate and reviewed. One branch that every environment reads is a trap: a test change reaches production at the next sync.

**Pruning** is a setting worth deciding carefully. With prune on, deleting a file from Git deletes the matching object from the cluster, making Git the full truth. That is usually what you want, but a wrong path in the configuration can make the controller see an empty folder and delete things. Check paths before enabling it.

### Secrets and access

The repository must never hold secrets in plain text, because everyone with read access to the repository would see them and the history keeps them for ever. Options are to keep secrets in Key Vault and mount them with the CSI driver (lesson 1), or to commit them encrypted with a tool such as SOPS or Sealed Secrets, following your organisation's standard.

The controller also needs credentials to read a private repository. Prefer a read-only deploy key or a token with the least access, and give the controller only the cluster permissions it needs: a configuration scoped to one namespace should not run as cluster admin.

### In practice

- Register the providers and add the CLI extensions (the first time in a subscription), then create a Flux configuration. The `--kustomization` option takes a name, a path and settings such as `prune=true`:

```bash
az extension add --name k8s-configuration
az extension add --name k8s-extension
az provider register --namespace Microsoft.KubernetesConfiguration

az k8s-configuration flux create \
  --resource-group rg-aks-lab --cluster-name aks-lab \
  --cluster-type managedClusters \
  --name shop-config --namespace flux-system --scope cluster \
  --url https://github.com/contoso/shop-config --branch main \
  --kustomization name=apps path=./apps prune=true
```

- See the state:

```bash
az k8s-configuration flux show --resource-group rg-aks-lab --cluster-name aks-lab \
  --cluster-type managedClusters --name shop-config
kubectl get kustomizations --namespace flux-system
```

- With Argo CD, an Application that watches a path and heals drift looks like this:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: shop
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/contoso/shop-config
    targetRevision: main
    path: apps
  destination:
    server: https://kubernetes.default.svc
    namespace: shop
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
```

- Test the loop: change the replica count in Git and watch the cluster follow. Then change it with `kubectl scale` and watch the controller put it back.

### Common mistakes

- Making manual fixes in the cluster during an incident and never writing them back to Git. The next sync removes them.
- Committing secrets to the repository.
- Turning on automatic pruning with a wrong path.
- Giving the GitOps controller more permissions than it needs, such as cluster admin for a namespace-level app.
- Using one repository branch for every environment, so a test change reaches production.

### Key ideas

- GitOps stores the desired state in Git, so every change is a reviewed pull request with a history and a revert.
- A controller in the cluster pulls and reconciles repeatedly, which keeps credentials inside the cluster and detects and can undo drift.
- Flux (several small controllers) and Argo CD (an Application object and a web interface) are the main tools. AKS offers Flux v2 as an extension.
- Separate environments by folder or branch, promote by pull request, be careful with prune, and keep secrets out of Git.

### Key terms

- **GitOps**: running the cluster from the desired state stored in Git.
- **Reconciliation**: the controller repeatedly comparing the cluster with Git and fixing the difference.
- **Drift**: a difference between the cluster and the desired state.
- **Flux / Argo CD**: the two main GitOps tools for Kubernetes.
- **Prune**: delete cluster objects that are no longer in Git.

## Lesson 5: Pod security and network policies

By default every pod in a cluster can talk to every other pod, and a container may run as the root user with powers it does not need. Suppose an attacker finds a flaw in the shop's web app and gets a shell inside its container. What they can do next depends entirely on those defaults. If the container is root, can write to its whole file system, and can reach the database pod directly, a single flaw becomes a breach. This lesson covers the two basic controls that limit the damage: what a pod is allowed to do, and what it is allowed to talk to. Both are about defence in depth, so that one mistake does not become the whole incident.

### Limiting what a container can do

A **securityContext** is a block of settings, on the pod or on a container, that limits what the process may do. The settings you will use most are `runAsNonRoot: true`, which refuses to start a container whose user is root; `allowPrivilegeEscalation: false`, which stops a process gaining more rights than its parent; `readOnlyRootFilesystem: true`, so an attacker cannot drop tools into the container's file system; dropping all Linux capabilities, which are the small slices into which root's powers are divided; and using the container runtime's default seccomp profile, which blocks rarely needed system calls. A web app rarely needs any of these powers, and removing them costs nothing. If the image was built to run as root, you will need to rebuild it for a normal user, which is a one-time fix.

### Enforcing it with Pod Security Admission

Asking every team to remember those settings does not scale, so Kubernetes can check them. The **Pod Security Standards** define three profiles. `privileged` has no limits. `baseline` blocks the settings known to allow easy escapes. `restricted` follows current hardening practice and expects the settings above.

**Pod Security Admission** is the built-in controller that applies a profile to a namespace through labels. It replaced PodSecurityPolicy, which was removed in Kubernetes 1.25. Each namespace can use three modes. `enforce` rejects pods that break the profile, `audit` records violations in the audit log, and `warn` shows the person applying the pod a warning. A safe rollout starts with `warn` and `audit`, lets you see what would fail, lets you fix the workloads, and only then turns on `enforce`. Turning on enforcement first is a common way to stop existing apps from restarting. Enforcement applies to pods, so a Deployment is accepted but its pods are refused, and the evidence is in the ReplicaSet's events.

For rules your organisation writes itself, the **Azure Policy add-on for Kubernetes**, built on the open-source Gatekeeper admission controller, offers built-in policies such as no privileged containers, required resource limits and images only from your own registry (module 57).

### Limiting what a pod can talk to

Even a locked-down container can be reached by anything inside the cluster unless you say otherwise. A **NetworkPolicy** is a firewall rule at the pod level. It selects pods by label and lists what traffic is allowed in (`ingress`) and out (`egress`). The rule that surprises people is this: while no policy selects a pod, everything is allowed; once any policy selects it for a direction, only what a policy allows is permitted in that direction.

That makes a two-step pattern. First a **default-deny** policy for the namespace, which selects every pod and allows nothing. Then small policies that allow only the flows the app needs: the ingress controller to the web pods, the web pods to the API, the API to the database, and DNS so that names resolve.

A policy does nothing unless the cluster has an engine to enforce it, and Kubernetes accepts the objects without complaint either way. AKS offers three engines: Cilium, which Microsoft recommends and which needs Azure CNI Powered by Cilium; Azure Network Policy Manager; and Calico. Choose when you create the cluster with `--network-policy`, and check the AKS network policy page before choosing, because support changes: Microsoft has announced that Azure Network Policy Manager on Linux nodes is retired on 30 September 2028, so new clusters should not start with it. Network policies only cover traffic between pods. They do not replace NSGs and firewalls on the virtual network (module 31) or private endpoints for the services pods call (module 37).

### In practice

- Apply the restricted profile to a namespace, starting in warn and audit mode, then enforce once the warnings are gone:

```bash
kubectl label namespace shop \
  pod-security.kubernetes.io/warn=restricted \
  pod-security.kubernetes.io/audit=restricted
# when the warnings are gone:
kubectl label namespace shop pod-security.kubernetes.io/enforce=restricted --overwrite
```

- A container that passes the restricted profile looks like this:

```yaml
      securityContext:
        runAsNonRoot: true
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: web
          image: myregistry.azurecr.io/shop/web:1.4.2
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
```

- Deny all traffic into the namespace, then allow only the ingress controller to reach the web pods (the namespace label shown is the one Kubernetes adds automatically):

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: shop
spec:
  podSelector: {}
  policyTypes: ["Ingress"]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-ingress-to-web
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: ingress-nginx
      ports:
        - port: 8080
```

- Test from a temporary pod that the blocked path times out and the allowed path works, and write the results in the change record. If you also deny egress, remember to allow DNS (port 53) to the cluster DNS pods.

### Common mistakes

- Writing network policies on a cluster with no policy engine. They are accepted and do nothing.
- Enforcing `restricted` on a namespace without testing, which stops existing workloads from restarting.
- Running containers as root because the image was never built for a normal user.
- Denying egress and forgetting DNS.
- Treating pod security as the only layer, with no image scanning, RBAC or network controls around it.

### Key ideas

- A securityContext removes powers a container does not need: root, privilege escalation, a writable root file system and extra capabilities.
- The Pod Security Standards (`privileged`, `baseline`, `restricted`) are applied per namespace by Pod Security Admission in `enforce`, `audit` or `warn` mode. Start with warn and audit.
- A NetworkPolicy allows traffic between pods and denies the rest once a pod is selected. Start with default deny, then allow each needed flow, including DNS.
- Policies need an enforcing engine. On AKS prefer Cilium, and note Azure Network Policy Manager on Linux is retiring in 2028.
- Pod security is one layer beside RBAC, image scanning, supported Kubernetes versions and network controls.

### Key terms

- **securityContext**: the pod and container settings that limit what a process may do.
- **Pod Security Standards**: the privileged, baseline and restricted profiles.
- **Pod Security Admission**: the built-in controller that enforces those profiles per namespace.
- **NetworkPolicy**: a rule that allows traffic between pods, with everything else denied once a pod is selected.
- **Default deny**: a policy that blocks all traffic in a direction until others allow specific flows.

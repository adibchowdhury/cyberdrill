# Module 26: Kubernetes Workloads, Scaling and GitOps

Module 25 covered the cluster itself: control plane, node pools, networking, identity and upgrades. This module is about what you run on it. You will describe an application to Kubernetes, give it the right amount of CPU and memory, let it scale, package it so it can be installed the same way every time, keep the cluster in step with a Git repository, and stop one bad pod from becoming a cluster-wide problem. The examples use AKS, and the Kubernetes parts apply the same way on Amazon EKS and Google GKE.

## Lesson 1: Deployments, services, config maps and secrets

You do not start pods by hand in Kubernetes. You write down the state you want, such as "three copies of this container image, reachable on port 80", and controllers keep making reality match. The objects in this lesson are the ones you will write most often.

### Key ideas
- A **Deployment** declares the desired state for a set of identical pods: the container image, how many **replicas**, and how to update them. A Deployment creates a **ReplicaSet**, and the ReplicaSet creates and replaces the pods. If a pod or its node dies, a new pod is started to keep the count right.
- A Deployment updates with a **rolling update** by default: new pods are started and old pods are removed gradually, controlled by `maxSurge` and `maxUnavailable` (both default to 25%). A **readiness probe** tells Kubernetes when a new pod can receive traffic, so a rollout does not send users to a pod that is still starting. `kubectl rollout undo` returns to the previous revision.
- Pods are temporary and their IP addresses change. A **Service** gives a set of pods one stable name and virtual IP, and finds its pods by **label selector**. `ClusterIP` (the default) is reachable only inside the cluster, `NodePort` opens a port on every node, and `LoadBalancer` asks the cloud to create a load balancer. On AKS that is an Azure Load Balancer with a public IP, or an internal one when you add the internal annotation.
- For HTTP traffic, many services share one entry point through an **Ingress** or the newer Gateway API, handled by an ingress controller (module 25).
- A **ConfigMap** holds non-secret settings, and a **Secret** holds sensitive values. Both can be passed to a pod as environment variables or as files. Keeping settings outside the image means one image can run in test and in production.
- A Kubernetes Secret is **encoded with base64, not encrypted**. Anyone who can read the Secret object can decode it. Restrict access with RBAC, and know that AKS encrypts cluster data in etcd at rest. For real secrets, keep them in Azure Key Vault and mount them into pods with the Secrets Store CSI driver and the Azure Key Vault provider, using a workload identity (module 14).
- Use **namespaces** to separate teams or environments in one cluster, and give each its own RBAC and quotas.

### In practice
- A small Deployment and Service, saved as `web.yaml`:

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

- Create the namespace and the config, apply the file, and watch the rollout:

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
- Having a Service selector that does not match the pod labels, which leaves the Service with no endpoints. `kubectl get endpoints` shows this.
- Leaving out the readiness probe, so traffic reaches pods that are not ready.
- Running everything in the `default` namespace with no separation.

### Key terms
- **Deployment**: the object that keeps a set of identical pods running and updates them gradually.
- **ReplicaSet**: the controller, created by a Deployment, that keeps the pod count right.
- **Service**: a stable name and IP in front of a changing set of pods.
- **ConfigMap**: non-secret configuration passed to pods.
- **Secret**: a Kubernetes object for sensitive values, encoded but not encrypted by default in the API.

## Lesson 2: Resource requests, limits and autoscaling

A cluster shares its nodes among many pods. If you say nothing about how much each pod needs, the scheduler is guessing, and a single greedy pod can slow its neighbours. Requests and limits are how you describe the need. Autoscaling then adjusts the number of pods and the number of nodes as demand changes (module 23 covered the same idea for VMs).

### Key ideas
- A **request** is the amount of CPU and memory a container is guaranteed, and the amount the scheduler uses to choose a node. A **limit** is the most it may use. CPU is measured in cores or millicores (`500m` is half a core). Memory is measured in bytes (`256Mi`).
- The two limits behave differently. A container that wants more CPU than its limit is **throttled**: it runs slower. A container that goes over its memory limit is **killed** (status `OOMKilled`) and restarted, because memory cannot be taken back gently.
- Pods are given a quality of service class from their settings. With no requests or limits a pod is `BestEffort` and is the first to be evicted when a node runs short of memory. With requests equal to limits it is `Guaranteed`. Anything between is `Burstable`.
- A pod whose requests do not fit on any node stays **Pending**. Requests that are far too high waste money, because you pay for the nodes whether or not the capacity is used.
- The **Horizontal Pod Autoscaler (HPA)** changes the number of replicas to keep a metric near a target, for example average CPU at 70% **of the request**. It reads metrics from the metrics server, which AKS includes. It needs CPU requests to be set: with none, there is no percentage to calculate.
- The **Vertical Pod Autoscaler (VPA)** recommends or sets requests for you. Do not let HPA and VPA both act on the same CPU or memory metric.
- The **cluster autoscaler** adds nodes to a node pool when pods are Pending for lack of room, and removes nodes that are mostly empty. You set a minimum and maximum per pool. HPA adds pods; the cluster autoscaler adds the room for them.
- For scaling on events instead of CPU, such as queue length, use **KEDA**, available as an AKS add-on.
- A **PodDisruptionBudget** limits how many pods of an app can be down at once during node drains and upgrades.
- On EKS the cluster autoscaler or Karpenter adds nodes; on GKE the node pool autoscaler does it. The pod-level objects are the same.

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

Many teams set a memory limit and leave out a CPU limit to avoid needless throttling. That is a choice, so follow your team's standard.

- Add a Horizontal Pod Autoscaler and watch it:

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

- Find out why a pod is not running:

```bash
kubectl describe pod web-6d9f7c5b8-abcde --namespace shop
kubectl get events --namespace shop --sort-by=.lastTimestamp
```

Look for `Insufficient cpu` (the request does not fit), `OOMKilled` (the memory limit is too low) or `FailedScheduling`.

### Common mistakes
- Creating pods with no requests, so scheduling and HPA percentages are meaningless.
- Setting the memory limit below what the application really needs, then seeing restarts.
- Copying the same numbers to every app instead of measuring with `kubectl top` or Azure Monitor.
- Setting the HPA maximum higher than the cluster autoscaler maximum, so new pods stay Pending.
- Having one replica and no PodDisruptionBudget, then losing the app during a node upgrade.

### Key terms
- **Request**: the resources a container is guaranteed and the scheduler reserves.
- **Limit**: the most a container may use. Over the memory limit it is killed.
- **HPA**: the autoscaler that changes the number of pods.
- **Cluster autoscaler**: the component that adds and removes nodes in a pool.
- **PodDisruptionBudget**: a limit on how many pods may be unavailable during voluntary disruptions.

## Lesson 3: Packaging applications with Helm

A real application is not one YAML file. It is a Deployment, a Service, a ConfigMap, an Ingress and more, and the values differ between test and production. Copying and editing those files by hand leads to drift and mistakes. Helm packages them as one versioned unit with settings you can change.

### Key ideas
- **Helm** is the package manager for Kubernetes. A **chart** is a folder of templates plus a `values.yaml` file of defaults. Installing a chart creates a **release**: a named, versioned instance in a namespace.
- Templates use values, so one chart can produce a small test install and a large production install. You override defaults with `--set` or with your own values file (`-f values-prod.yaml`). Keep the values files in Git.
- Helm 3 has no server-side component. It keeps release history as Secrets in the namespace, which is what makes `helm rollback` possible.
- `helm upgrade --install` installs a release if it does not exist and upgrades it if it does, which is convenient in pipelines. Adding `--atomic` rolls the release back if the upgrade fails.
- `helm template` shows the rendered YAML without installing anything, and `helm lint` checks a chart. Run both before a release, and review the output in a change.
- Charts come from repositories or from an OCI registry. Azure Container Registry can store Helm charts as OCI artifacts next to your images, so one registry holds both.
- A third-party chart is code that runs in your cluster. Pin its version, read what it creates, and prefer charts from maintainers you trust. Check the chart's own documentation for the current install steps.
- A different tool, **Kustomize** (built into `kubectl`), changes plain YAML with overlays instead of templates. Many teams use it for environment differences. Flux and Argo CD (lesson 4) work with both.

### In practice
- Install a chart from a repository, with a pinned version and a values file:

```bash
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update
helm install cache bitnami/redis --version 20.0.0 \
  --namespace shop --create-namespace -f values-test.yaml
helm list --namespace shop
```

The version number here is an example. Look up a current version with `helm search repo bitnami/redis --versions`.

- Preview, upgrade and roll back:

```bash
helm template web ./charts/web -f values-prod.yaml | less
helm upgrade --install web ./charts/web --namespace shop -f values-prod.yaml --atomic
helm history web --namespace shop
helm rollback web 1 --namespace shop
```

- Store a chart in Azure Container Registry:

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

### Key terms
- **Chart**: a package of Kubernetes templates and default values.
- **Release**: one installed, named instance of a chart.
- **values.yaml**: the file of settings a chart's templates use.
- **Helm repository / OCI registry**: places charts are published and pulled from.
- **Kustomize**: a tool that changes plain YAML with overlays, without templates.

## Lesson 4: GitOps with Flux and Argo CD

If people deploy with `kubectl apply` from their own machines, nobody can say exactly what is running or why. GitOps fixes this by making a Git repository the single place where the desired state of the cluster is written. A controller inside the cluster pulls from it and applies it.

### Key ideas
- In **GitOps**, the desired state is stored in Git as YAML, Helm values or Kustomize files. A change is a pull request. The review, the approval and the history are Git's, so every change has an author, a reason and a way back (revert the commit).
- A controller in the cluster **pulls** the repository and reconciles the cluster toward it, repeatedly. This is different from a pipeline that **pushes** with credentials to the cluster. With pull, the cluster's credentials never leave the cluster, and a manual change that drifts from Git is detected and can be reverted automatically (**self-heal**).
- **Flux** and **Argo CD** are the two main open-source tools, and both are projects of the CNCF. Flux is a set of controllers driven by objects such as `GitRepository`, `Kustomization` and `HelmRelease`. Argo CD is built around an `Application` object and has a web interface that shows sync and health status.
- AKS has a **GitOps extension** based on Flux v2, configured with `az k8s-configuration flux`. Azure Arc-enabled clusters (module 72) use the same extension, so one approach covers clusters in more than one place.
- **Pruning** removes cluster objects whose files are deleted from Git. Turn it on knowingly: it makes Git the full truth, and a wrong path in the configuration could delete things.
- Use separate repositories or folders for each environment, with promotion by pull request from test to production. A common layout keeps application code in one repository and the deployment configuration in another.
- Secrets still must not sit in plain text in Git. Use Key Vault with the CSI driver, or an encrypting approach such as SOPS or Sealed Secrets, and follow your organisation's standard.
- The cluster still needs to authenticate to a private repository. Prefer a read-only deploy key or a token with the least access.

### In practice
- Add the extension and register the providers (the first time in a subscription), then create a Flux configuration:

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

### Key terms
- **GitOps**: running the cluster from the desired state stored in Git.
- **Reconciliation**: the controller repeatedly comparing the cluster with Git and fixing the difference.
- **Drift**: a difference between the cluster and the desired state.
- **Flux / Argo CD**: the two main GitOps tools for Kubernetes.
- **Prune**: delete cluster objects that are no longer in Git.

## Lesson 5: Pod security and network policies

By default, every pod can talk to every other pod, and a container can ask for powers it does not need, such as running as root. One compromised pod then has a lot of room to move. This lesson covers the two basic controls that limit it: what a pod is allowed to do, and what it is allowed to talk to.

### Key ideas
- A **securityContext** sets what a container can do: run as a non-root user (`runAsNonRoot`), block privilege escalation (`allowPrivilegeEscalation: false`), use a read-only root file system, drop Linux capabilities, and use the runtime's default seccomp profile.
- The **Pod Security Standards** define three levels: `privileged` (no limits), `baseline` (blocks known dangerous settings) and `restricted` (follows current hardening practice). **Pod Security Admission** is built into Kubernetes and applies a level to a namespace through labels. It replaced PodSecurityPolicy, which was removed in Kubernetes 1.25.
- Each namespace can use the modes `enforce` (reject pods), `audit` (record them) and `warn` (tell the user). A safe rollout is to start with `warn` and `audit`, fix the workloads, and then enforce.
- For rules your organisation writes itself, AKS offers the **Azure Policy add-on for Kubernetes**, which uses the open-source Gatekeeper admission controller. Built-in policies cover things such as disallowing privileged containers, requiring resource limits and allowing only images from your registry (module 57).
- **Network policies** control traffic between pods, like a firewall at the pod level. Once any policy selects a pod, traffic not allowed by a policy is denied for that direction. Policies are only enforced when the cluster has a network policy engine. On AKS the choices are Azure Network Policy Manager, Calico, and Cilium. Choose it when you create the cluster, because switching engines later is limited.
- A good starting point is a **default-deny** policy in each namespace, followed by policies that allow only the flows the application needs: ingress controller to web, web to API, API to database, and DNS.
- Network policies apply to pod traffic inside the cluster. They do not replace NSGs or firewalls on the VNet (module 31), or private endpoints for the services pods call (module 37).
- Also scan images, keep the Kubernetes version supported (module 25), and give pods the minimum RBAC and cloud permissions. EKS and GKE use the same Pod Security Standards and the same NetworkPolicy objects, with their own engines for enforcement.

### In practice
- Apply the restricted level to a namespace, starting in warn and audit mode:

```bash
kubectl label namespace shop \
  pod-security.kubernetes.io/warn=restricted \
  pod-security.kubernetes.io/audit=restricted
# when the warnings are gone:
kubectl label namespace shop pod-security.kubernetes.io/enforce=restricted --overwrite
```

- A container that passes the restricted level looks like this:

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

### Key terms
- **securityContext**: the pod and container settings that limit what a process may do.
- **Pod Security Standards**: the privileged, baseline and restricted profiles.
- **Pod Security Admission**: the built-in controller that enforces those profiles per namespace.
- **NetworkPolicy**: a rule that allows traffic between pods, with everything else denied once a pod is selected.
- **Default deny**: a policy that blocks all traffic in a direction until others allow specific flows.

# Module 64: Container and Kubernetes Security

Containers package an application and its dependencies so it runs the same everywhere, and Kubernetes runs many containers across many machines. Both make deployment fast, and both make it easy to ship risk quickly: a vulnerable base image, a container running as root, or a cluster where every workload can talk to every other. This module teaches a defender's view: what containers isolate, how to trust images, how to limit privileges, how to lock down a Kubernetes cluster and how to watch workloads while they run. It builds on cloud security (module 61 to 63) and on dependencies and the supply chain (module 54). Examples use invented teams and systems.

## Lesson 1: Containers and what they isolate

A container looks like a small machine, but it is an ordinary process on the host with limits placed around it. Knowing where those limits end tells you what a container can and cannot protect.

### Key ideas
- Containers on one host **share the host kernel**. A virtual machine has its own kernel on top of a hypervisor, so a VM is a stronger boundary than a container.
- Linux builds containers from two features. **Namespaces** limit what a process can see (its own process list, network interfaces, mounts and hostname). **Control groups (cgroups)** limit how much CPU, memory and other resources it can use.
- An **image** is a read-only template made of layers. A **container** is a running instance of an image.
- A kernel flaw or a badly configured container can let code escape to the host. This is a **container escape**. One compromised container should never mean a compromised host, so you plan for both.
- The main risk areas are named in NIST SP 800-190, the container security guide: images, registries, orchestrators, containers and the host operating system.
- Kubernetes adds a **control plane** (API server, scheduler, a datastore called etcd) and **nodes** that run **pods**. A pod is one or more containers that share a network identity.

### In practice
Check what a container shares with its host. These commands list running containers and show the user and mounts of one of them:

```bash
docker ps
docker inspect --format '{{.Config.User}} {{.HostConfig.Privileged}}' web01
docker inspect --format '{{json .Mounts}}' web01
```

An empty user means root inside the container. `true` for privileged, or a mount of `/var/run/docker.sock` or `/`, means the container has far more reach than an application needs. Flag both in a review.

### Common mistakes
- Treating a container as a security boundary equal to a virtual machine.
- Assuming "it is in a container" means "it is safe".
- Mounting the Docker socket into a container. Whoever controls that socket controls the host.

### Key terms
- **Namespace**: a kernel feature that limits what a process can see.
- **cgroup**: a kernel feature that limits the resources a process can use.
- **Image**: a read-only layered template used to start containers.
- **Container escape**: breaking out of a container to reach the host.
- **Pod**: the smallest deployable unit in Kubernetes.

## Lesson 2: Image scanning and trusted registries

Every container starts from an image, and an image is someone else's code. Most image risk is inherited: the base operating system, packages and libraries inside it.

### Key ideas
- An image contains many packages, and each can have known vulnerabilities (CVEs). An **image scanner** compares them with vulnerability databases and reports findings. Open source examples are Trivy and Grype; registries and cloud platforms offer built-in scanning too.
- A scan is a snapshot. New CVEs appear after an image is built, so scan in the build pipeline **and** rescan stored images regularly.
- Prefer small, official or verified base images. Fewer packages means fewer vulnerabilities and less for an attacker to use. "Distroless" and minimal images follow this idea.
- Tags such as `latest` can change. A **digest** (`image@sha256:...`) identifies exact content and cannot be silently replaced.
- Use a **private or approved registry**, and allow only images from it. Control who can push.
- **Image signing** proves an image came from your build and was not altered. Tools such as Sigstore cosign sign images; the cluster can then check signatures before running them.
- Never bake secrets into an image. Anyone who can pull the image can read its layers.

### In practice
Scan an image and fail the pipeline on serious findings:

```bash
trivy image --severity HIGH,CRITICAL --exit-code 1 registry.example.internal/shop/web:1.4.2
```

Then pin the deployment to a digest, so what you scanned is what runs:

```yaml
image: registry.example.internal/shop/web@sha256:3b5c...e91a
```

Record the base image and its owner. When a CVE lands, you must be able to say which workloads use it.

### Common mistakes
- Pulling public images straight into production with no scan and no review.
- Scanning once at build time and never again.
- Using `latest` so nobody knows what is actually running.
- Treating every scanner finding as equal. Prioritise by severity, whether a fix exists and whether the vulnerable code is reachable (see module 49).

### Key terms
- **Image scanner**: a tool that finds known vulnerabilities in image contents.
- **Digest**: a hash that identifies exact image content.
- **Registry**: a service that stores and serves images.
- **Image signing**: attaching a verifiable signature to an image.
- **Base image**: the image a new image is built on.

## Lesson 3: Running containers with least privilege

A secure image can still be run in an unsafe way. Least privilege means giving a container only the access it needs and nothing more.

### Key ideas
- **Do not run as root.** Set a non-root user in the image (`USER` in the Dockerfile) or in the pod settings. Root in a container is still dangerous if an escape exists.
- **Capabilities** split root's powers into small pieces. Drop them all and add back only what is needed.
- **Never use privileged mode** (`--privileged` in Docker, `privileged: true` in Kubernetes) except for rare, reviewed system components. It removes most isolation.
- Use a **read-only root filesystem**, and set `no-new-privileges` so a process cannot gain more rights than it started with.
- Apply **seccomp** (limits system calls) and an **AppArmor or SELinux** profile. Container runtimes ship a default seccomp profile; do not switch it off.
- Set **resource limits** so one container cannot starve the host.
- Avoid **host namespaces and mounts** (`hostNetwork`, `hostPID`, `hostPath`).
- In Kubernetes, **Pod Security Admission** enforces the three **Pod Security Standards**: privileged, baseline and restricted. It replaced PodSecurityPolicy, which was removed in Kubernetes 1.25.
- The CIS Docker and Kubernetes Benchmarks list these settings as checks you can audit against.

### In practice
A hardened container in Docker, then the same ideas in a pod:

```bash
docker run -d --user 10001:10001 --read-only --cap-drop=ALL \
  --security-opt no-new-privileges --memory 256m shop-web:1.4.2
```

```yaml
securityContext:
  runAsNonRoot: true
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: ["ALL"]
  seccompProfile:
    type: RuntimeDefault
```

Enforce the restricted standard on a namespace with a label:

```bash
kubectl label namespace shop pod-security.kubernetes.io/enforce=restricted
```

### Common mistakes
- Running as root "because it works" and never revisiting it.
- Adding `--privileged` to fix a permission error instead of finding the one capability needed.
- Hard-coding fixes in each team's manifests instead of enforcing a standard for the whole namespace.

### Key terms
- **Capability**: one slice of root's powers.
- **seccomp**: a filter that limits which system calls a process may make.
- **Privileged container**: a container with almost no isolation from the host.
- **Pod Security Standards**: Kubernetes' privileged, baseline and restricted policy levels.
- **securityContext**: the pod or container setting that holds these controls.

## Lesson 4: Kubernetes RBAC, secrets and network policy

Kubernetes is controlled through its API. Who may call it, what secrets workloads can read and which pods can talk to each other decide how far one mistake can spread.

### Key ideas
- **RBAC** (role-based access control) grants permissions. A **Role** lists allowed actions on resources in one namespace; a **ClusterRole** applies cluster-wide. A **RoleBinding** or **ClusterRoleBinding** attaches a role to a user, group or service account.
- Apply least privilege. Avoid binding `cluster-admin`, and avoid wildcards (`*`) for verbs and resources. Be especially careful with permission to read secrets, create pods or change RBAC itself.
- Each pod runs as a **service account**. Create dedicated ones, and turn off automatic token mounting (`automountServiceAccountToken: false`) for pods that do not call the API.
- A Kubernetes **Secret** is only **base64-encoded** by default, which is not encryption. Enable **encryption at rest** for etcd, restrict who can read Secrets, and consider an external secrets manager (see module 54).
- By default, **every pod can reach every other pod**. A **NetworkPolicy** limits that traffic. Policies only take effect if the cluster's network plugin enforces them.
- The safe pattern is **default deny**, then allow only the flows an application needs.
- Protect the API server: no public exposure without strong authentication, and turn on audit logging.

### In practice
Check what an account can do, then apply a default-deny policy to a namespace:

```bash
kubectl auth can-i list secrets --as=system:serviceaccount:shop:web -n shop
kubectl get clusterrolebindings -o wide
```

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: shop
spec:
  podSelector: {}
  policyTypes: ["Ingress", "Egress"]
```

Then add small allow policies, for example web to database on one port. Remember to allow DNS egress, or lookups will fail.

### Common mistakes
- Granting `cluster-admin` to make an error go away.
- Believing base64 hides a secret, or committing Secret manifests to a repository.
- Writing NetworkPolicies on a cluster whose network plugin ignores them, then assuming traffic is blocked.
- Leaving the default service account with extra rights.

### Key terms
- **RBAC**: permissions granted through roles and bindings.
- **Service account**: the identity a pod uses to call the Kubernetes API.
- **Secret**: a Kubernetes object holding sensitive data such as a password.
- **NetworkPolicy**: a rule limiting which pods can exchange traffic.
- **Default deny**: block everything first, then allow what is needed.

## Lesson 5: Runtime monitoring

Scanning and hardening reduce risk before launch. Runtime monitoring catches what is left: a new vulnerability, a stolen credential or a misconfiguration nobody noticed.

### Key ideas
- Containers are short-lived, so logs and evidence disappear when a pod is replaced. Send logs to central storage (see module 30 and 34) before you need them.
- Collect several sources: container and application logs, node logs, **Kubernetes audit logs** (who called the API and what happened) and cloud provider logs.
- **Runtime detection tools** watch system calls and container behaviour. Falco is a common open source example. They alert on unexpected events such as a shell opening in a production container, a write to a system directory, an unexpected outbound connection or a privileged container starting.
- Build a baseline of normal behaviour. A web container that suddenly runs a package manager or reads service account tokens is worth a look.
- Watch the control plane too: new cluster role bindings, secrets read in bulk, pods created with host mounts.
- Detection is only useful with a response plan. Know how to isolate a pod (for example with a quarantine NetworkPolicy), preserve evidence and replace the workload from a clean image. Cloud incident response is covered in module 68.
- Keep nodes and the cluster patched, and watch for drift between what was deployed and what is running.

### In practice
Check recent events and who read secrets, then look for risky pods:

```bash
kubectl get events -n shop --sort-by=.lastTimestamp
kubectl get pods -A -o jsonpath='{range .items[*]}{.metadata.namespace}/{.metadata.name} {.spec.containers[*].securityContext.privileged}{"\n"}{end}'
```

A simple detection rule in plain words: alert when a shell starts inside a container in the `shop` namespace outside a deployment window. Route it to the SOC with the pod name, image digest and node, so the analyst can act quickly.

### Common mistakes
- Relying on logs stored inside the container, which vanish with it.
- Turning on audit logging but never reading or alerting on it.
- Alerting on everything, so the team ignores the tool.
- Deleting a suspicious pod immediately and losing the evidence.

### Key terms
- **Runtime security**: detecting and stopping bad behaviour while workloads run.
- **Kubernetes audit log**: a record of requests to the API server.
- **Falco**: an open source runtime detection tool for containers.
- **Baseline**: a picture of normal behaviour used to spot oddities.
- **Drift**: a running workload that no longer matches what was deployed.

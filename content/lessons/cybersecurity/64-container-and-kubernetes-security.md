# Module 64: Container and Kubernetes Security

Containers package an application with the files it needs so it runs the same way everywhere. Teams adopt them because they are fast and consistent, and often adopt them before anyone has asked how they fail. This module is for defenders: what a container does and does not isolate, how to check the images you run, how to run containers with the fewest privileges, how Kubernetes controls access and traffic, and what to watch at runtime. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and only systems you are authorised to review.

## Lesson 1: Containers and what they isolate

A container is not a small virtual machine. It is an ordinary process on the host, given a restricted view of the system.

### Key ideas
- A **container** is a process started from an **image** (a read-only bundle of files and settings). Linux **namespaces** limit what the process can see (its own process list, network and mount points), and **control groups (cgroups)** limit how much CPU and memory it can use.
- Containers share the host's **kernel**. A virtual machine has its own kernel, so the boundary between VMs is stronger. A kernel flaw, or a container started with excess privileges, can let a process escape to the host.
- An **image** is built in layers from a **Dockerfile** or similar file. Everything in those layers, including old packages and leftover secrets, ships with the image.
- A **registry** stores images. Public registries are convenient, and anyone can publish to them.
- **Kubernetes** is an orchestrator: it schedules containers (in groups called **pods**) across many machines (**nodes**) and manages their networking, storage and configuration.
- The main risks: vulnerable or malicious images, containers running as root, over-broad permissions, exposed management interfaces, secrets stored in images or plain configuration, and flat networks where any pod can reach any other.

### In practice
- Explain isolation to the team in one sentence: containers separate applications, but they share a kernel, so they are not a security boundary on their own.
- List what runs, on a host you are authorised to review:

```bash
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}"
```

- Identify where the container runs: a shared host with sensitive workloads needs stronger separation than a development laptop.

### Common mistakes
- Assuming a container is as isolated as a virtual machine.
- Treating "it runs in a container" as a reason to skip patching.
- Exposing the container runtime socket or the Kubernetes API to the internet.

### Key terms
- **Image**: the read-only template a container starts from.
- **Namespace**: a Linux feature that limits what a process can see.
- **Pod**: the smallest unit Kubernetes schedules, holding one or more containers.
- **Registry**: a service that stores and serves images.

## Lesson 2: Image scanning and trusted registries

Most container risk arrives inside the image before it ever runs.

### Key ideas
- An image contains an operating system layer, libraries and your code. Each can contain known vulnerabilities (CVEs, module 41), so images need the same vulnerability management as servers.
- **Image scanning** compares the packages in an image with vulnerability databases. Open-source scanners such as Trivy and Grype exist, and registries and cloud platforms often include scanning.
- Reduce the attack surface: use **minimal base images** (for example "slim" or distroless variants) so there are fewer packages to patch and fewer tools for an intruder to use.
- Use **trusted registries**: pull from an internal registry that holds approved images, and from official or verified publishers. Typosquatted names and images from unknown publishers are a supply chain risk (module 46).
- **Pin by digest.** A tag such as `latest` can change under you. A digest (`sha256:...`) identifies exact content.
- **Image signing** (for example with Sigstore Cosign) lets you verify an image came from your build pipeline and was not altered. An admission policy can then refuse unsigned images.
- Never put secrets in an image or Dockerfile: anyone who can pull the image can read them from its layers.

### In practice
- Scan an image you are authorised to test and review the severity and fixability of findings:

```bash
trivy image --severity HIGH,CRITICAL example-registry.internal/web-app:1.4.2
```

- Add scanning to the build pipeline so a critical, fixable finding stops the release, and rescan stored images regularly because new CVEs appear after a build.
- Record the allowed registries, and block pulls from anywhere else.

### Common mistakes
- Scanning once at build time and never again.
- Using `latest` in production.
- Treating every finding as equal: prioritise by severity, whether a fix exists, and whether the vulnerable code is reachable.

### Key terms
- **Image scanning**: checking an image's contents for known vulnerabilities.
- **Digest**: a hash that identifies exact image content.
- **Distroless image**: an image with only the application and its runtime dependencies.
- **Image signing**: a cryptographic proof of where an image came from.

## Lesson 3: Running containers with least privilege

How a container is started decides how much damage a compromise can do.

### Key ideas
- **Do not run as root.** If the process inside runs as user 0 and escapes, it may be root on the host. Set a non-root user in the image.
- **Drop Linux capabilities.** Capabilities split root's powers into pieces. Most applications need none of the extras, so drop all and add back only what is proven necessary.
- **Never use privileged mode** (`--privileged`) for ordinary applications: it removes most isolation.
- **Use a read-only root filesystem** where possible, so an intruder cannot change the application or drop tools, and mount only the writable paths the application needs.
- **Block privilege escalation** (the `no-new-privileges` setting) and keep the default **seccomp** profile, which limits the system calls a container may make.
- **Set resource limits** so one container cannot starve others.
- **Do not mount** the host's filesystem or the container runtime socket (`/var/run/docker.sock`) into containers unless unavoidable: access to the socket is effectively control of the host.
- The Kubernetes **Pod Security Standards** define three profiles (privileged, baseline and restricted); the restricted profile reflects current hardening practice. The Pod Security Admission controller can enforce them per namespace.

### In practice
A hardened Kubernetes pod specification shows the settings together:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-app
spec:
  securityContext:
    runAsNonRoot: true
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: web
      image: example-registry.internal/web-app@sha256:0123abcd...
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      resources:
        limits:
          cpu: "500m"
          memory: "256Mi"
```

- Enforce the restricted profile on a namespace you own with a label, after testing that your applications still start:

```bash
kubectl label namespace web pod-security.kubernetes.io/enforce=restricted
```

### Common mistakes
- Running as root because "it was easier to get working".
- Granting `--privileged` to fix a permissions error rather than finding the missing permission.
- Mounting the Docker socket into a build or monitoring container.

### Key terms
- **Capability**: a slice of root's powers that can be granted or dropped.
- **seccomp**: a filter on the system calls a process may make.
- **Security context**: the Kubernetes settings that control a pod's privileges.
- **Pod Security Standards**: Kubernetes' baseline and restricted hardening profiles.

## Lesson 4: Kubernetes RBAC, secrets and network policy

A cluster is a shared system. Three controls decide who can act, what they can read and who can talk to whom.

### Key ideas
- **Role-based access control (RBAC)** decides what each user or service account may do. A **Role** (within a namespace) or **ClusterRole** (cluster-wide) lists permitted verbs on resources, and a **RoleBinding** or **ClusterRoleBinding** grants it to a subject.
- Apply least privilege: avoid binding the powerful `cluster-admin` role to people or applications, avoid wildcards (`*`) in verbs and resources, and be careful with permission to read secrets, create pods or change RBAC itself, because each can lead to wider control.
- Every pod runs as a **service account**. Create a dedicated one per application and disable automatic mounting of its token (`automountServiceAccountToken: false`) when the application does not call the API.
- **Secrets** hold passwords, tokens and keys. By default they are only base64-encoded, which is not encryption. Enable encryption at rest for the cluster's data store, limit who can read secrets with RBAC, and consider an external secrets manager (module 46).
- By default every pod can reach every other pod. A **NetworkPolicy** restricts traffic, but only if the cluster's network plugin enforces it.
- A good pattern is **default deny**, then allow only the flows the application needs.
- Protect the control plane: the API server should not be open to the internet, and administrators should use strong authentication (modules 6 and 48).

### In practice
- Check what a service account can do before and after tightening, on a cluster you are authorised to review:

```bash
kubectl auth can-i --list --as=system:serviceaccount:web:web-app -n web
```

- A default-deny ingress policy for a namespace, followed by an allow rule for one required flow:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: web
spec:
  podSelector: {}
  policyTypes:
    - Ingress
```

- Review who holds `cluster-admin`, and remove any binding without a clear owner and reason.

### Common mistakes
- Believing base64 means a secret is protected.
- Using the default service account for everything.
- Writing NetworkPolicies on a cluster whose network plugin does not enforce them, so they silently do nothing.

### Key terms
- **RBAC**: permissions granted through roles and bindings.
- **Service account**: the identity a pod uses to call the Kubernetes API.
- **Secret**: a Kubernetes object for sensitive values.
- **NetworkPolicy**: a rule limiting which pods may exchange traffic.

## Lesson 5: Runtime monitoring

Prevention will miss something. Runtime monitoring tells you when a container behaves in a way it should not.

### Key ideas
- Containers are usually **predictable**: a web container serves requests, and does not normally start a shell, install packages or make unusual outbound connections. That predictability makes deviations easy to alert on.
- Useful signals include: a shell started inside a container, unexpected child processes, writes to system directories, new outbound connections to unfamiliar addresses, and attempts to access the service account token or the container socket.
- **Runtime security tools** such as Falco watch system calls and apply rules. Many EDR and cloud security products also cover containers.
- Collect logs centrally, because containers are short-lived and their local logs disappear when they stop. Include **Kubernetes audit logs** (who called the API and what they did) as well as application and node logs. Send them to the SIEM (module 31).
- Map alerts to attacker behaviour with MITRE ATT&CK for Containers, such as executing commands in a container or abusing a mounted service account token.
- Plan the response: isolate the pod (for example with a restrictive network policy), preserve evidence such as logs and the image digest, then replace the pod from a clean image rather than "cleaning" it in place.

### In practice
- A Falco-style rule describes behaviour in plain terms: alert when a shell starts in a container in the `web` namespace. Tune it against normal activity, such as an administrator's approved debugging session, before turning on paging.
- Check cluster audit logging is on, and that the logs leave the cluster.
- Write a short runbook: who is alerted, how to isolate a pod, where the evidence is kept.

### Common mistakes
- Relying only on build-time scanning and having no view of running containers.
- Keeping logs only inside containers that are deleted when they stop.
- Fixing a compromised container by hand instead of rebuilding it from a trusted image and finding the cause.

### Key terms
- **Runtime security**: monitoring what containers do while they run.
- **Kubernetes audit log**: a record of requests made to the Kubernetes API.
- **Falco**: an open-source tool that alerts on suspicious system activity in containers.
- **Immutable infrastructure**: replacing workloads with new ones instead of changing them in place.

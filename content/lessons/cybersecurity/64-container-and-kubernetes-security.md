# Module 64: Container and Kubernetes Security

Containers package an application with the files it needs so it runs the same way everywhere. Teams adopt them because they are fast and consistent, and often adopt them before anyone has asked how they fail. This module is for defenders: what a container does and does not isolate, how to check the images you run, how to run containers with the fewest privileges, how Kubernetes controls access and traffic, and what to watch at runtime. Examples use invented names and documentation address ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24), and only systems you are authorised to review.

## Lesson 1: Containers and what they isolate

Brightwater Logistics, a made-up freight company, moves its tracking website onto containers. A developer tells the security team, "It's isolated now, it runs in its own container." That sentence is half true, and the half that is false is where the risk sits. By the end of this lesson you should be able to explain what a container is, what separates it from the machine underneath and from its neighbours, why that separation is weaker than the one between virtual machines, and which mistakes make it weaker still.

### What a container is

Start with the problem containers solve. An application needs a particular version of a language runtime, a handful of libraries and some configuration. On a shared server, two applications that need different versions of the same library fight each other, and "it works on my laptop" becomes a daily complaint. A **container** solves this by bundling the application with everything it needs, so it behaves the same on a laptop, a test server and production.

The bundle is called an **image**: a read-only package of files and settings. Starting a container means asking the **container runtime** (Docker, containerd and similar programs) to take an image and run the program inside it. The key point for a defender is that the running container is an ordinary **process** on the host machine. It is not a separate computer. The host's operating system starts it, schedules it and lets it use memory and the network like any other program, only with a restricted view of the system.

### How the restricted view is built

Two features of the Linux kernel do the restricting. **Namespaces** limit what a process can see. A process in its own process-ID namespace sees only its own processes and thinks it is process number 1; one in its own network namespace sees only its own network interfaces; one in its own mount namespace sees only the files in its image. Think of namespaces as blinkers: they hide things but do not stop a determined process from asking the kernel for them.

**Control groups (cgroups)** limit how much a process may use: so much memory, so much CPU time, so many processes. Their main job is fairness and stopping one container from starving the rest, though a memory limit also stops a runaway process from taking the host down.

### Why this is weaker than a virtual machine

A virtual machine runs its own **kernel**, the core of the operating system that controls hardware and decides what every process may do. Between two virtual machines sits a hypervisor, a small, heavily reviewed layer. Containers, in contrast, all share the host's one kernel. Every system call a container makes goes to that same kernel. If the kernel has a flaw, a process inside a container may be able to use it to break out and act on the host, and from there reach every other container on the machine. This is called a **container escape**.

That does not make containers unsafe; it means they are one layer of protection, not a wall. For most business applications the isolation is adequate if the other layers (patched hosts, restricted privileges, monitoring) are in place. For workloads that mix very different levels of trust, such as running customers' own code, stronger separation, such as one virtual machine per tenant, is worth paying for.

### What goes into an image

An image is built in **layers**, usually from a text file called a **Dockerfile** that says "start from this base, copy these files, install these packages". Each step adds a layer, and every layer ships with the image. This has two consequences. The base image brings an entire operating-system userland with it, including old packages with known flaws. And anything that was ever added in a layer, even if a later step deleted it, can still be read from that layer. A password copied in at step three and removed at step five is still in the image.

Images are stored and shared through a **registry**, a server that holds images by name and tag. Public registries are convenient, and anyone can publish to them, so a name that looks familiar may belong to someone else.

### Kubernetes in one paragraph

Running a few containers by hand is simple. Running hundreds across many machines needs an **orchestrator**, and the most common is **Kubernetes**. You tell Kubernetes what you want, such as "three copies of the tracking website", and it decides where to run them. Its vocabulary matters for the rest of the module. A **node** is a machine in the cluster. A **pod** is the smallest thing Kubernetes schedules: one or more containers that share a network address and storage. The **control plane** is the set of components, including the **API server**, that holds the cluster's desired state and takes instructions. Whoever can talk to the API server with enough rights controls everything the cluster runs.

### Where the risks come from

Pulling the pieces together, the main container risks are vulnerable or malicious images, containers that run as root or with extra privileges, permissions that are too broad, management interfaces left open to the internet, secrets baked into images or stored in plain configuration, and flat networks where any pod can reach any other. The lessons that follow take these in turn: the image (Lesson 2), how it is started (Lesson 3), how the cluster controls access and traffic (Lesson 4) and how you notice trouble while it runs (Lesson 5).

### In practice

- Explain isolation to the team in one sentence: containers separate applications from each other, but they share a kernel, so they are not a security boundary on their own.
- List what runs on a host you are authorised to review. The command prints one line for each running container, with its name, the image it came from and how long it has been up:

```bash
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}"
```

- Identify where the container runs. A shared host that also holds sensitive workloads needs stronger separation than a developer's laptop.

### Common mistakes

- Assuming a container is as isolated as a virtual machine.
- Treating "it runs in a container" as a reason to skip patching the host, whose kernel every container shares.
- Exposing the container runtime socket or the Kubernetes API to the internet.

### Key ideas

- A container is a process started from an image, given a restricted view by namespaces and limited by cgroups.
- All containers on a host share its kernel, so a kernel flaw or an over-privileged container can lead to an escape.
- Image layers keep everything ever added, including old packages and secrets.
- Kubernetes schedules pods onto nodes, and whoever controls the API server controls the cluster.

### Key terms

- **Image**: the read-only template a container starts from.
- **Namespace**: a Linux feature that limits what a process can see.
- **Control group (cgroup)**: a Linux feature that limits how much CPU, memory and other resources a process may use.
- **Kernel**: the core of the operating system, shared by every container on a host.
- **Pod**: the smallest unit Kubernetes schedules, holding one or more containers.
- **Registry**: a service that stores and serves images.

## Lesson 2: Image scanning and trusted registries

Most container risk arrives inside the image before it ever runs. When Brightwater's developers build the tracking website image, they start from a public base image, add a web framework and copy in their own code. Almost none of what ends up in production was written by them. This lesson shows how to find out what is inside, decide whether to trust where it came from, and stop untrusted images from running.

### What is inside an image

Open an image and you find three kinds of content: an operating-system layer (a minimal Linux userland with a package manager and shell tools), the libraries and runtime the application uses, and the application's own code. Each of the first two can contain known vulnerabilities, recorded as CVEs (module 41) and ranked as you saw in module 49. An image built a year ago and never rebuilt carries a year of newly disclosed flaws, even though nothing in it has changed. So images need the same vulnerability management as servers, with one difference: you do not patch a running container. You rebuild the image with updated packages and replace the container.

### How image scanning works

An **image scanner** unpacks the image, lists every package and library it finds, and compares the list with vulnerability databases. The report names each vulnerable package, the CVE, the severity, the version installed and, where one exists, the version that fixes it. Open-source scanners such as Trivy and Grype do this, and many registries and cloud platforms have scanning built in.

Scanning tells you what is known, not what is exploitable. A critical flaw in a package that your application never loads is less urgent than a medium one in the web framework facing the internet. Rank findings by severity, by whether a fixed version exists, and by whether the vulnerable code is reachable, then give each an owner, as in module 47. A finding that lists "fixed in 3.0.2" is a simple job: update the base image or the dependency and rebuild. A finding with no fix needs a decision: accept it, work around it or choose a different component.

Scanning also has a timing problem. An image that scans clean on Monday can be vulnerable on Friday, because new CVEs are published daily. Scan in the build pipeline so a critical, fixable finding stops the release, and rescan stored and running images on a schedule.

### Making images smaller

Every package in an image is something to patch and something an intruder can use. A **minimal base image**, such as a "slim" variant or a **distroless** image that contains only the application and its runtime with no shell or package manager, removes most of both. A smaller image shows fewer findings and gives an attacker who gets in far fewer tools to work with. The trade-off is that debugging inside the container is harder, so teams usually add separate debugging tools they can attach when needed rather than shipping them in every image.

### Trusting where an image came from

The second question is origin. Anyone can publish an image to a public registry, and attackers do: they upload images under names close to popular ones (typosquatting), or hide cryptocurrency miners and backdoors in an image that otherwise works. Pulling such an image is a **supply chain** attack, the same family as the poisoned packages in module 46. The defence is to restrict where images may come from. Keep an internal registry that holds images your organisation has reviewed and built, mirror the public base images you need into it, and configure clusters so they can pull only from approved registries.

### Pinning, signing and secrets

Image names carry a **tag**, such as `web-app:1.4.2` or `latest`. A tag is only a label, and whoever controls the registry can move it to different content. `latest` in particular changes whenever someone pushes. A **digest** is different: a `sha256:` hash of the image's exact content. Referring to an image by digest means that if even one byte changes, the reference no longer matches and the pull fails.

**Image signing** adds proof of origin. With a tool such as Cosign from the Sigstore project, your build pipeline signs each image it produces. Before running one, a check verifies the signature, and an **admission policy** in the cluster can refuse any image that is unsigned or signed by the wrong party. Together, pinned digests and signatures mean the image that runs is the image your pipeline built.

Finally, never put secrets in an image or Dockerfile. Because layers are kept, anyone who can pull the image can read a password out of its history, and registries are copied around far more freely than anyone expects. Pass secrets in when the container starts (Lesson 4).

### In practice

- Scan an image you are authorised to test. The command lists vulnerabilities rated high or critical in the named image, with the fixed version when one exists:

```bash
trivy image --severity HIGH,CRITICAL example-registry.internal/web-app:1.4.2
```

- Add scanning to the build pipeline and fail the build on a critical finding that has a fix. Rescan stored images regularly, because the findings change without the image changing.
- Record the allowed registries and block pulls from anywhere else.

### Common mistakes

- Scanning once at build time and never again.
- Using `latest` in production, so nobody can say which version is running.
- Treating every finding as equal instead of ranking by severity, fix availability and reachability.
- Pulling an image because its name looks right, without checking the publisher.

### Key ideas

- Images contain an operating-system layer, libraries and your code, and all can hold known vulnerabilities.
- Scanners compare an image's packages with vulnerability databases, and must be rerun because new CVEs appear daily.
- Minimal and distroless images reduce what needs patching and what an intruder can use.
- Pull from approved registries, pin by digest, sign images and refuse unsigned ones.
- Secrets never belong in an image.

### Key terms

- **Image scanning**: checking an image's contents for known vulnerabilities.
- **Digest**: a hash that identifies exact image content.
- **Distroless image**: an image with only the application and its runtime dependencies.
- **Image signing**: a cryptographic proof of where an image came from.
- **Admission policy**: a cluster rule that accepts or rejects workloads before they run.

## Lesson 3: Running containers with least privilege

Two containers started from the same image can be very different in risk, depending on how they are started. Brightwater's tracking website only needs to listen on a port, read its own files and call one database. If someone finds a flaw in the web framework and takes over the process, the question that matters is: what can that process do next? Least privilege means the honest answer is "very little".

### Why root in a container matters

By default, many images run their process as **root**, the all-powerful user (user ID 0). Inside the container's namespaces, root is limited. But root inside the container is the same user ID as root on the host. If the process escapes through a kernel flaw or a misconfiguration, it arrives on the host as root. A process that runs as an ordinary, unprivileged user must also escape and then escalate. The fix is cheap: create a non-root user in the Dockerfile with a `USER` instruction, and in Kubernetes require it with `runAsNonRoot: true`, which makes Kubernetes refuse to start the container (it reports `CreateContainerConfigError`) if the image tries to run as root.

### Capabilities: splitting root into pieces

Linux divides root's powers into units called **capabilities**: binding to low-numbered ports, changing file ownership, loading kernel modules, changing the system clock, and so on. A container started normally receives a default set. Most applications need none of them. Dropping all capabilities and adding back only what is proven necessary shrinks what a compromised process can do. Ports below 1024 are privileged on Linux, so an application that must listen on port 80 needs one capability for that (`NET_BIND_SERVICE`) and no others. Better still, have it listen on a port of 1024 or above and let a service or load balancer map port 80 to it; the restricted profile (below) allows adding back only that one capability.

### The danger of privileged mode

Starting a container in **privileged mode** (`--privileged` in Docker, `privileged: true` in Kubernetes) removes most of the separation: the container gets nearly every capability, sees the host's devices and can often mount the host's disks. It exists for rare infrastructure tasks. People reach for it to fix a "permission denied" error, and in doing so remove the barrier that made the container a container. The right response to a permission error is to find the one permission that is missing.

Two related habits are just as dangerous. Mounting the host's filesystem into a container gives it direct access to host files. Mounting the container runtime's socket (`/var/run/docker.sock`) lets the container ask the runtime to start new containers, including privileged ones, so access to the socket is effectively control of the host. Build servers and monitoring tools are the usual offenders.

### Limiting what the process can change and call

Several more settings narrow the process further. A **read-only root filesystem** stops an intruder changing the application's files or dropping tools onto disk. You then mount specific writable paths, such as a temporary folder, for the few places the application must write. If the tracking website only writes to `/tmp`, that is the only place an intruder can write too.

**Blocking privilege escalation** (`allowPrivilegeEscalation: false` in Kubernetes, which sets the `no-new-privileges` flag) stops the process or its children gaining more privilege than they started with, for example by running a setuid program, a file that runs with its owner's rights rather than the caller's.

**seccomp** is a kernel filter on the system calls a process may make. Container runtimes ship a default profile that blocks dozens of rarely needed and risky calls, so a flaw that depends on one of them cannot be reached. In Kubernetes you ask for that profile with `seccompProfile: RuntimeDefault`; without it, pods may run with no filtering at all.

Finally, **resource limits** on CPU and memory stop one container from starving its neighbours, whether through a bug or a deliberate attack. A container that uses more memory than its limit can be terminated by the kernel (an out-of-memory kill) instead of taking the whole node down with it. Together these settings mean that even a successful attack on the web framework lands the intruder in a small, read-only, unprivileged box with few tools.

### Pod Security Standards

Kubernetes groups these ideas into three **Pod Security Standards** profiles. The **privileged** profile has no restrictions. The **baseline** profile blocks the known worst settings, such as privileged mode and host namespaces. The **restricted** profile follows current hardening practice: non-root, no escalation, dropped capabilities and the default seccomp profile. The **Pod Security Admission** controller built into Kubernetes enforces a chosen profile for each namespace using labels, rejecting pods that break it. A sensible approach is to start a namespace in warn or audit mode, which reports violations without blocking, fix what is reported, and then enforce.

### In practice

A hardened pod specification shows the settings together. The first block applies to the whole pod, the second to the container. Read it from the top: non-root, default seccomp, no escalation, read-only files, all capabilities dropped, limits set.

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

Enforce the restricted profile on a namespace you own with a label. Test first that your applications still start, because some will fail until their images are fixed:

```bash
kubectl label namespace web pod-security.kubernetes.io/enforce=restricted
```

### Common mistakes

- Running as root because "it was easier to get working".
- Granting `--privileged` to fix a permissions error rather than finding the missing permission.
- Mounting the Docker socket into a build or monitoring container.
- Making the whole filesystem writable when only one folder needs to be.

### Key ideas

- Run as a non-root user, because root in a container is root on the host if the process escapes.
- Drop all capabilities and add back only what is proven necessary.
- Avoid privileged mode, host mounts and the runtime socket.
- Use a read-only filesystem, block privilege escalation, keep the default seccomp profile and set resource limits.
- The restricted Pod Security Standard captures these settings and can be enforced per namespace.

### Key terms

- **Capability**: a slice of root's powers that can be granted or dropped.
- **seccomp**: a filter on the system calls a process may make.
- **Security context**: the Kubernetes settings that control a pod's privileges.
- **Pod Security Standards**: Kubernetes' privileged, baseline and restricted profiles.
- **Privileged mode**: a container setting that removes most isolation from the host.

## Lesson 4: Kubernetes RBAC, secrets and network policy

A cluster is a shared system: many teams, many applications and one API server that can start, stop and read almost anything. Brightwater's tracking website, its payments service and a test application from an intern all run in the same cluster. Three controls decide what any one of them can do if it goes wrong: who may act (RBAC), what they can read (secrets) and who can talk to whom (network policy).

### Who may do what: RBAC

**Role-based access control (RBAC)** is how Kubernetes decides whether a request to its API is allowed. It has four building blocks. A **Role** is a list of permitted actions on kinds of objects within one namespace, for example "get and list pods". A **ClusterRole** is the same list but cluster-wide. A **RoleBinding** attaches a role to a **subject** (a person, a group or a service account) in one namespace, and a **ClusterRoleBinding** does so across the whole cluster. Nothing is allowed unless a binding grants it.

Least privilege applies in the usual way, with a few Kubernetes-specific traps. Avoid binding the built-in `cluster-admin` role, which can do anything, to people for daily work or to applications at all. Avoid wildcards (`*`) in the verbs or resources of a role. And watch for permissions that look modest but lead to more: the right to read secrets exposes every password in the namespace; the right to create pods lets someone run a pod that mounts a powerful service account or secret; and the rights to `escalate` roles, `bind` roles or `impersonate` other users let someone get around the API's built-in rule that you cannot grant permissions you do not already hold. Plain permission to edit roles and bindings is guarded by that rule, so treat those three verbs as administrator-level rights.

### Service accounts: the identity of a pod

People sign in; pods use a **service account**. Every pod runs as one, and a token for it is normally mounted inside the container so the application can call the API. If an attacker takes over a container, that token is the first thing worth stealing, because it carries whatever permissions the service account has. Two steps reduce the risk. Create a dedicated service account for each application, rather than using the namespace's `default` for everything. And set `automountServiceAccountToken: false` for applications that never call the Kubernetes API, as a web server usually does not, so there is no token to steal.

### Secrets

A Kubernetes **Secret** holds a password, key or token so that it is kept out of the image and the pod specification. Understand its limit: by default a secret is only **base64-encoded**, which is a way of writing bytes as text, not encryption, and anyone who can read the object can decode it in one command. To protect secrets properly, switch on **encryption at rest** for the cluster's data store (etcd) through the API server's encryption configuration, use RBAC to restrict who can read secrets, and consider an external secrets manager that holds the values outside the cluster and hands them to pods as needed (module 54). Never pass secrets as command arguments or bake them into images.

### Who can talk to whom: NetworkPolicy

By default, any pod in a cluster can open a connection to any other pod, in any namespace. That is convenient and dangerous: one compromised test pod can scan and attack the payments database. A **NetworkPolicy** is a Kubernetes object that says which pods may exchange traffic, selected by labels. The policy has an effect only if the cluster's **network plugin** enforces it. Some plugins do not, in which case the object is accepted and silently ignored, so confirm that yours does.

The strongest pattern is **default deny**: first apply a policy to a namespace that selects every pod and allows no incoming traffic, then add small policies that allow exactly the flows needed, such as "the website pods may call the tracking-database pods on port 5432". Do the same for outgoing traffic where you can, so a compromised pod cannot call out to an attacker's server.

### Protecting the control plane

Everything above relies on the API server being reachable only by the right people. Do not expose it, or the node management ports, to the internet; restrict them to a management network or VPN, because anything reachable from the internet is probed by automated scanners, and every guessed or leaked credential then becomes a way in. Require strong authentication for administrators, with multi-factor sign-in through your identity provider (modules 6 and 48), and remove access when people change roles. Review the cluster's role bindings on a regular schedule, because permissions granted for a one-off task tend to stay forever, and cluster-wide rights quietly accumulate.

### In practice

Check what a service account can do before and after tightening, on a cluster you are authorised to review. The command lists every action the `web-app` service account in the `web` namespace is allowed to perform. If the list is long for a web server, the account has too much:

```bash
kubectl auth can-i --list --as=system:serviceaccount:web:web-app -n web
```

A default-deny ingress policy for a namespace. The empty `podSelector` means "every pod", and listing `Ingress` with no rules means nothing may come in until another policy allows it:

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

Review who holds `cluster-admin`, and remove any binding that has no clear owner and reason.

### Common mistakes

- Believing base64 means a secret is protected.
- Using the default service account for everything, with its token mounted everywhere.
- Writing NetworkPolicies on a cluster whose network plugin does not enforce them, so they silently do nothing.
- Giving an application cluster-wide rights when one namespace would do.

### Key ideas

- RBAC grants permissions through roles and bindings; grant the least, and watch for rights that lead to more, such as reading secrets or creating pods.
- Use a dedicated service account per application and do not mount its token when the application does not need it.
- Secrets are only base64-encoded by default: encrypt the data store, limit read access and consider an external secrets manager.
- NetworkPolicy defaults to open; use default deny and allow only needed flows, on a network plugin that enforces it.
- Keep the API server off the internet and require strong authentication.

### Key terms

- **RBAC**: permissions granted through roles and bindings.
- **Service account**: the identity a pod uses to call the Kubernetes API.
- **Secret**: a Kubernetes object for sensitive values.
- **NetworkPolicy**: a rule limiting which pods may exchange traffic.
- **Default deny**: a policy that blocks all traffic until specific flows are allowed.

## Lesson 5: Runtime monitoring

Prevention will miss something. A new flaw appears after the image was scanned, a developer's token leaks, or a setting is changed in a hurry. Runtime monitoring tells you when a container behaves in a way it should not. Suppose Brightwater's tracking website is compromised through a flaw in its framework. This lesson explains what you would see, where you would see it and what to do.

### Why containers are easy to watch

A container is usually predictable. A web container accepts requests, reads its own files and talks to a database. It does not normally start a shell, install software, scan the network or read other processes' files. That predictability is a gift to defenders: you describe normal in a few lines and alert on anything else, which is much easier than doing the same for a general-purpose server where people legitimately do all of those things. The same property is what attackers lose when they land in a container: whatever they do first, whether it is exploring, downloading tools or stealing credentials, is likely to look different from the application's routine.

### What to watch for

Useful signals fall into a few groups. The clearest is a **shell** started inside a container, or another unexpected child process. A web server spawning `sh` is a classic sign that someone has found a way to run commands through the application, because the application itself never needs a shell.

Next come **file changes**: writes to system directories, or new executables appearing, in a container that should have a read-only filesystem. Then **network behaviour**: new outbound connections to unfamiliar addresses, connections to the cloud provider's metadata address (a special internal address that can hand out credentials), or one pod suddenly talking to many others, which suggests scanning.

Watch also for **credential access**, such as reading the service account token when the application has no reason to, or any contact with the container runtime socket, and for **privilege changes**, such as attempts to gain capabilities or become root. No single signal proves an attack, but two or three together, such as a shell followed by an outbound connection to a new address, is the kind of sequence worth an immediate look.

### Tools and logs

**Runtime security tools** watch the system calls containers make on each node and apply rules to them. Falco is an open-source example. Its default rules include "Terminal shell in container", which fires when a shell with an attached terminal starts (for instance through `kubectl exec`), and "Run shell untrusted", which fires when a shell starts below a program that should not need one, such as a web server; many EDR and cloud security products offer similar coverage for containers. Tune any rule against normal activity first, such as an administrator's approved debugging session, so that the alerts you page someone for are worth waking up for.

Logs need extra thought, because containers are short-lived: when one stops, its local logs vanish with it. Ship logs off the node as they are written. Collect three kinds: application logs, node and container runtime logs, and **Kubernetes audit logs**, which record each request to the API server: who asked, what for and whether it was allowed. Audit logs show an attacker creating a privileged pod or reading secrets. Send everything to the SIEM (module 31) where it can be correlated with sign-in and network logs.

When an alert fires, map it to attacker behaviour using MITRE ATT&CK for Containers, which lists techniques such as running a command inside a container or using a mounted service account token. That helps you judge what the attacker probably did before and what they will try next.

### Responding to a compromised container

Containers are meant to be replaceable, and the response follows from that. First **contain**: isolate the pod, for example by applying a restrictive network policy to it, so it can no longer talk to anything, while leaving it running so evidence is kept (module 67). Second **preserve evidence**: save its logs, record the image digest and the node it ran on, and, if your process calls for it, capture its filesystem or memory. Third **replace** it: delete the pod and let Kubernetes start a fresh one from a trusted image. Do not clean the compromised container by hand; you cannot be sure what the intruder changed. Finally, **find the cause**. Replacing the pod removes the intruder's foothold, but if the flaw that let them in is still in the image, they will be back. This approach of replacing workloads instead of changing them in place is called **immutable infrastructure**.

### In practice

- A Falco-style rule describes behaviour in plain terms: alert when a shell starts in a container in the `web` namespace. Tune it before turning on paging.
- Check that cluster audit logging is switched on and that the logs leave the cluster.
- Write a short runbook: who is alerted, how to isolate a pod, where the evidence goes and who decides to rebuild.

### Common mistakes

- Relying only on build-time scanning, with no view of running containers.
- Keeping logs only inside containers that are deleted when they stop.
- Fixing a compromised container by hand instead of rebuilding it from a trusted image and finding the cause.
- Leaving the Kubernetes audit log off, which removes the record of what an attacker did with the API.

### Key ideas

- Containers behave predictably, so a shell, a new executable or an unexpected outbound connection stands out.
- Runtime tools such as Falco apply rules to system calls; tune them before they page anyone.
- Ship logs off the node, including Kubernetes audit logs, to the SIEM.
- Respond by isolating the pod, preserving evidence, replacing it from a clean image and fixing the root cause.

### Key terms

- **Runtime security**: monitoring what containers do while they run.
- **Kubernetes audit log**: a record of requests made to the Kubernetes API.
- **Falco**: an open-source tool that alerts on suspicious system activity in containers.
- **Immutable infrastructure**: replacing workloads with new ones instead of changing them in place.

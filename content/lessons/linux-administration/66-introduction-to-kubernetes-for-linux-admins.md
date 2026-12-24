# Module 66: Introduction to Kubernetes for Linux Admins

Containers made it easy to run one application. Running hundreds of them across many servers, restarting the ones that fail and updating them without downtime is a different problem. Kubernetes is the most widely used system for that. This module is an introduction for Linux administrators: why orchestration exists, the core objects, how to use `kubectl`, how to write a manifest and how to troubleshoot a pod that will not start. You will not build a production cluster here; the aim is to read and operate one with confidence.

## Lesson 1: Why orchestration

Imagine you run a web shop as a container on one Linux server. A container is a packaged application that carries its own libraries and runs isolated from the rest of the system, and a runtime such as Podman or Docker starts it with one command. That is easy to understand and perfectly adequate for a small service. Then the shop grows. One server is no longer enough, so you want five copies of the container on three servers. At three in the morning one server loses power. Somebody has to notice, start the missing copies elsewhere, and make sure customers are sent only to copies that are alive. Doing that by hand, or with scripts you maintain yourself, is the problem **orchestration** solves. This lesson explains what an orchestrator does, how Kubernetes approaches the job, what its parts are, and when you should not use it.

### The problem of many containers on many hosts

A container runtime knows only about its own host. It will start a container when told and, with the right restart policy, restart it if it exits. It has no idea that a second server exists. As soon as an application spans several machines, new questions appear that the runtime cannot answer. Which server has enough free memory for another copy? What happens to the containers on a server that dies? How do you replace version 1 with version 2 across ten containers without a gap in service? How do other programs find the shop when its containers keep moving around?

An **orchestrator** is software that answers these questions for you. It places containers on machines, restarts or replaces the ones that fail, scales the number of copies up and down, and routes network traffic to the copies that are healthy. **Kubernetes**, often shortened to K8s, is the most widely used orchestrator. It began at Google and is now maintained by the Cloud Native Computing Foundation. As a Linux administrator you will meet it on almost every team that runs containers at scale, so it is worth understanding even if you never build a cluster yourself.

### Desired state and the reconciliation loop

The central idea of Kubernetes is that you do not tell it what to do, you tell it what you want. You write down a **desired state**: "five copies of the shop container, using this image, reachable on port 80". Kubernetes stores that statement and then works continuously to make reality match it. Programs called **controllers** run in a loop. Each one looks at the desired state, looks at what is actually running, and if the two differ, it acts: starting a missing container, stopping an extra one, replacing a failed one. This is the **reconciliation loop**.

Seeing it once makes it clear. You ask for five copies and Kubernetes starts five. A server fails and takes two of them down. Nobody gives a command, yet within moments the controller notices that only three are running and the target is five, so it starts two more on the surviving servers. You wrote the goal once, and the system kept it true.

This has a consequence every administrator must absorb. If you log into a running container and change something by hand, you have changed reality but not the desired state. The next time Kubernetes replaces that container, which it does freely, your change disappears. Lasting changes go into the declared configuration, not into running containers.

### The parts of a cluster

A set of machines running Kubernetes together is a **cluster**, and it has two kinds of machine. The **control plane** is the group of programs that make decisions. Its main parts are the **API server**, which is the front door through which every request passes; the **scheduler**, which chooses which node should run each new container; the **controller manager**, which runs the controllers described above; and **etcd**, a small, reliable database in which the cluster keeps all its desired state. The **worker nodes** are the machines that actually run your containers. Each node runs a container runtime and an agent called the **kubelet**, which receives instructions from the control plane, tells the runtime to start the containers assigned to that node, and reports their health back. A network component on each node, `kube-proxy`, helps direct traffic to the right containers.

All management goes through the API server. The command-line tool `kubectl`, which lesson 3 covers, is nothing special. It is an ordinary client that sends requests to the API server, as do the kubelets and the controllers. That uniformity is why you can inspect and change a cluster from your own laptop with the right credentials.

### When Kubernetes is the wrong answer

Kubernetes is powerful and it is complex. It brings its own concepts, its own failure modes and its own maintenance: the nodes still need operating system patches, the control plane needs upgrades, and etcd needs backups. For one server running a few containers, Podman or Docker with Compose, or containers managed as systemd services, is often easier and more reliable than a cluster. Kubernetes starts to pay for itself when you have many services, several machines, frequent releases and a need for automatic recovery.

Many organisations avoid running the control plane themselves. Managed services such as Amazon EKS, Azure AKS and Google GKE run the control plane for you and leave you responsible for your workloads and, to varying degrees, the nodes. If you work with Kubernetes as a Linux administrator, it is most likely on one of these, or on a cluster built by a platform team. Your job is usually to operate and troubleshoot what runs there.

### In practice

Suppose a colleague hands you access to a cluster and asks you to confirm it is healthy. Three commands establish the basics. The first shows the versions of your client and the cluster's API server, which tells you the cluster responds. The second shows where the control plane is. The third lists the nodes with their status, and every node should read `Ready`:

```bash
kubectl version
kubectl cluster-info
kubectl get nodes
```

To practise without a real cluster, tools such as `kind`, `minikube` and `k3s` run a small cluster inside containers or a virtual machine on your own computer. They are meant for learning and testing, not for production.

### Common mistakes

- Adopting Kubernetes for a small workload that does not need it.
- Editing running containers by hand, so the change vanishes when the controllers replace them.
- Forgetting that the cluster, its nodes and etcd still need patching and backups.
- Thinking an orchestrator makes an application reliable by itself. A program that crashes on start is simply restarted forever.

### Key ideas

- A container runtime manages one host. An orchestrator manages containers across many hosts: placement, restarts, scaling and traffic.
- Kubernetes works from a declared desired state, and controllers keep reality matching it in a reconciliation loop.
- The control plane (API server, scheduler, controller manager, etcd) decides. Worker nodes, each with a kubelet and a runtime, run the containers.
- Everything goes through the API server, and `kubectl` is just a client of it.
- Use Kubernetes when scale and automation justify its complexity. Managed services run the control plane for you.

### Key terms

- **Orchestrator**: software that schedules and manages containers across machines.
- **Control plane**: the components that make decisions for the cluster.
- **Node**: a machine that runs containers for the cluster.
- **Desired state**: the configuration you declare and Kubernetes works to maintain.
- **Reconciliation loop**: a controller repeatedly comparing desired and actual state and correcting the difference.
- **etcd**: the database that holds the cluster's state.

## Lesson 2: Core objects

Kubernetes has its own vocabulary, and nearly every confusing moment for a newcomer comes from not knowing what one of its words means. This lesson teaches the handful of objects you will meet every day: pods, deployments, services, namespaces, ConfigMaps and Secrets, and the labels that tie them together. We follow one small application, a web page served by nginx that we call `web`, from a single container to a set of replicated, reachable copies. By the end you should be able to look at a cluster and say what each thing is for and why it exists.

### Objects: everything is a record with a kind

Kubernetes describes everything it manages as an **object**, a record stored in the cluster. Each object has a **kind** that says what type it is, a **name** that identifies it, and a **specification**, called the `spec`, that says what you want. A controller then makes the real world match the spec. A pod is an object, a deployment is an object, even a namespace is an object. Once you know that, the system becomes a small number of kinds with one pattern: you declare an object, and Kubernetes works to make it true.

### Pods: the smallest unit

A **pod** is the smallest thing Kubernetes runs. It contains one or more containers that always run together on the same node and share a network address and, if you configure it, storage. Most pods have a single container. The shared address means the containers in a pod reach each other on `localhost`, which suits an application with a helper, such as a log shipper, running alongside it.

The key property of pods is that they are **disposable**. Kubernetes does not repair a broken pod. It replaces it with a new one, with a new name and a new IP address. A bare pod you create by hand is also not rebuilt if its node dies, because nothing is responsible for it. This is why you rarely create pods directly, and why you should never treat a pod's name or address as permanent.

### Deployments: keeping pods running

To keep pods running you use a **deployment**. A deployment describes a pod template and a number of **replicas**, identical copies, and Kubernetes creates a helper object called a ReplicaSet to maintain that number. If one pod dies, the deployment starts another. If you ask for five replicas, you get five.

A deployment also manages change. When you update the container image, it performs a **rolling update**: it starts a pod with the new version, waits until it is ready, stops an old pod and repeats, so some copies are always serving. If the new version is bad, you can roll back to the previous one. For stateless applications, such as a web front end, the deployment is the normal way to run them.

### Services: a stable address

Pods come and go and their addresses change, so you cannot give another program a pod's IP address and expect it to keep working. A **service** solves this. It gives a group of pods one stable name and virtual address, and it spreads the traffic it receives across the healthy pods behind it. A service called `web` in the cluster can always be reached at the name `web`, while the pods behind it change freely.

The common service types differ in who can reach them. `ClusterIP`, the default, is reachable only from inside the cluster, which is right for a database or an internal API. `NodePort` also opens a port on every node. `LoadBalancer` asks the cloud provider to create an external load balancer, which is how a public web page is usually exposed on a managed cluster.

### Labels and selectors: how objects find each other

A service needs to know which pods belong to it, and a deployment needs to know which pods it owns. Kubernetes does this with **labels**, key and value pairs you attach to objects, such as `app: web`. A **selector** is a rule that picks objects by their labels. The deployment's pod template carries the label `app: web`, and the service has the selector `app: web`, so it sends traffic to exactly those pods. There are no hard links between them, only matching labels, which is flexible and also the source of a classic mistake: if the label and the selector differ by one character, the service quietly matches nothing, and traffic goes nowhere.

### Namespaces, ConfigMaps and Secrets

A **namespace** is a named partition of a cluster. Teams or environments such as `dev` and `prod` can share one cluster, with their object names separate and their permissions scoped to their namespace. Every `kubectl` command works in one namespace, `default` unless you say otherwise.

Applications need configuration. A **ConfigMap** holds ordinary settings, such as a feature flag or a URL, that you can hand to a pod as environment variables or as files. A **Secret** holds sensitive values such as passwords and tokens. Treat the word with care. By default a Secret is only **base64 encoded**, a way of writing bytes as text that anyone can reverse, and the Kubernetes documentation notes that Secrets are by default stored unencrypted in the API server's data store. What protects them is who is allowed to read them, plus encryption at rest if the cluster has it enabled. A Secret is a labelled place to put sensitive data, not a vault.

### In practice

List the objects of each kind in the current namespace. Each command prints a table, and the `READY`, `STATUS` and `AGE` columns tell you quickly whether things are running:

```bash
kubectl get pods
kubectl get deployments
kubectl get services
kubectl get namespaces
```

Two commands help you learn what you do not know. `kubectl api-resources` lists every kind the cluster understands, and `kubectl explain` prints the documentation for a field, which is faster than searching the web:

```bash
kubectl api-resources | head -n 20
kubectl explain pod.spec.containers
```

System components live in their own namespace. Add `-n` to look in a specific one, or `-A` to look in all of them:

```bash
kubectl get pods -n kube-system
kubectl get pods -A
```

### Common mistakes

- Creating a bare pod for something that must stay running, instead of a deployment that replaces it.
- Writing a service selector that does not match the pod labels, so the service has no pods.
- Treating a Secret as encrypted storage, or committing its contents to version control.
- Using a pod's IP address or name in configuration. Use the service name.

### Key ideas

- Kubernetes manages objects, each with a kind, a name and a spec.
- A pod is the smallest unit and is disposable. A deployment keeps a set of replicas running and does rolling updates.
- A service gives a changing group of pods one stable name and balances traffic across them.
- Labels and selectors connect objects, so a typo breaks the link without an error.
- Namespaces separate teams and environments. ConfigMaps hold settings. Secrets hold sensitive values but are only encoded by default.

### Key terms

- **Pod**: one or more containers that run together on a node.
- **Deployment**: an object that keeps a set of pods running and updates them.
- **ReplicaSet**: the object a deployment uses to keep the requested number of pods.
- **Service**: a stable address that balances traffic to a group of pods.
- **Label**: a key and value attached to an object, used for selecting it.
- **Namespace**: a named partition of a cluster.

## Lesson 3: Using kubectl

Every action you take on a Kubernetes cluster, from reading a log to scaling an application, goes through one tool: `kubectl`. If you are comfortable with the Linux shell, you will find it familiar, with verbs such as `get` and `delete` followed by the thing they act on. This lesson explains how `kubectl` knows which cluster to talk to, why you must always check that before you change anything, and the small set of commands that cover most daily work. Our running example continues: a deployment called `web` runs in a namespace called `web` on a development cluster.

### How kubectl knows where to go

`kubectl` itself holds no information about your cluster. It reads a **kubeconfig** file, by default `~/.kube/config`, which holds three kinds of entry. A **cluster** entry has the address of an API server and the certificate to trust. A **user** entry holds credentials such as a certificate or a token. A **context** pairs a cluster, a user and a default namespace under a name, such as `dev-cluster`. One context is current at any time, and every command you type goes to that cluster as that user in that namespace.

This design is flexible and dangerous in the same moment. An administrator may have contexts for a laptop lab, a staging cluster and production, and the commands look identical in all of them. Running `kubectl delete deployment web` against production when you meant the lab is a classic and painful mistake. The habit that prevents it is simple: check the current context and namespace before anything that changes data, and consider showing them in your shell prompt. The kubeconfig file also contains credentials, so it must be private. Set its permissions to owner-only with `chmod 600 ~/.kube/config` and never paste it into a chat or a ticket.

### The main verbs

A handful of verbs do most of the work. `get` lists objects as a table. `describe` prints the details of one object and, importantly, its recent **events**, which are short messages the cluster records about what happened to it, such as "failed to pull image" or "pod scheduled". Events often explain a failure in one line. `logs` prints what a container wrote to its standard output. `exec` runs a command inside a running container, so you can look around from the inside. `apply` creates or updates objects from a file, which lesson 4 covers. `scale` changes the number of replicas, and `delete` removes objects.

You can change how `get` prints. Adding `-o wide` shows extra columns such as the node and the pod's IP address. `-o yaml` and `-o json` print the full object as stored, which is useful to see fields the table hides. Add `--dry-run=client` to many commands and `kubectl` shows what it would create without sending anything, a cheap way to check a change before making it. Shell completion saves a lot of typing and avoids typos: `kubectl completion bash` prints a script that adds it to bash.

### Reading, then acting

A good working pattern has two phases. First read: list the objects, describe the one that interests you, read its logs, and form a view of what is wrong. Only then act, and act in the smallest way that works. Because controllers recreate what they manage, many actions are less drastic than they seem. Deleting a pod that belongs to a deployment just makes the deployment start a new one, which is sometimes a legitimate way to restart something. Deleting the deployment removes the application. Knowing which object owns which is what turns the commands from risky into routine.

When a command returns nothing, do not conclude that nothing exists. The usual cause is the wrong namespace. `kubectl get pods` shows only the current namespace. Use `-n name` to look elsewhere or `-A` for everywhere before you decide an object is missing.

### Getting help without leaving the terminal

You do not have to memorise every option. `kubectl --help` lists the commands, and adding `--help` after a command, such as `kubectl logs --help`, prints its options with examples. For the structure of an object, `kubectl explain` documents each field and what it means, straight from the API the cluster itself serves, so the answer matches the version you are running. When a table hides the detail you need, ask for the whole object with `-o yaml`. It shows the spec you wrote and also a `status` section the cluster fills in, which records what is actually happening, such as how many replicas are ready. Comparing spec and status is often the quickest way to see where reality has drifted from what you asked for.

### In practice

Start every session by confirming where you are. The first command lists all contexts with the current one marked, the second prints the current context's name, and the last two switch to the development cluster and make `web` the default namespace for it:

```bash
kubectl config get-contexts
kubectl config current-context
kubectl config use-context dev-cluster
kubectl config set-context --current --namespace=web
```

Everyday inspection of a pod, using the generated name Kubernetes gave it. `describe` shows events at the bottom, `logs -f` follows new output until you press Ctrl+C, and `exec -it` opens an interactive shell in the container, where the `--` separates the `kubectl` options from the command to run:

```bash
kubectl get pods -o wide
kubectl describe pod web-5d8f7c6b9-abcde
kubectl logs web-5d8f7c6b9-abcde
kubectl logs -f web-5d8f7c6b9-abcde
kubectl exec -it web-5d8f7c6b9-abcde -- /bin/sh
```

Scale the deployment to three replicas, and remove it when you are finished. Check twice before the second command:

```bash
kubectl scale deployment web --replicas=3
kubectl delete deployment web
```

### Common mistakes

- Running `kubectl delete` without checking the current context and namespace first.
- Looking in the wrong namespace and concluding that nothing exists.
- Sharing or committing a kubeconfig file. It contains credentials.
- Using `exec` to fix a container by hand. The fix is lost when the pod is replaced.

### Key ideas

- `kubectl` reads a kubeconfig file. A context combines a cluster, a user and a namespace, and one is current.
- Always check the context and namespace before changing anything.
- `get` lists, `describe` shows details and events, `logs` shows output, `exec` runs a command inside a container, `apply` makes objects match a file, `scale` and `delete` change them.
- `-o wide`, `-o yaml` and `--dry-run=client` help you see more or check before acting.
- Read first, then make the smallest change that works.

### Key terms

- **kubectl**: the command-line client for the Kubernetes API.
- **kubeconfig**: the file holding cluster addresses, credentials and contexts.
- **Context**: a saved combination of cluster, user and namespace.
- **Event**: a short record the cluster keeps of something that happened to an object.

## Lesson 4: Writing a manifest

Typing `kubectl` commands one at a time works for exploring, but it leaves nothing behind: nobody can tell later what was run, and rebuilding the same setup on a second cluster means remembering it all. Kubernetes expects you to work another way. You describe what you want in a file, keep the file in version control and tell the cluster to match it. That file is a **manifest**. In this lesson you learn how a manifest is built, how to write the deployment and service for our `web` application, how to set the resource values that keep one pod from harming its neighbours, and how to apply, update and roll back.

### The shape of a manifest

A manifest is written in YAML, a plain-text format that expresses structure through indentation. Every Kubernetes manifest has the same four top-level fields. `apiVersion` says which version of the API defines the kind, for example `apps/v1` for deployments. `kind` says what you are creating. `metadata` holds the object's name and labels. `spec` holds what you want, and its contents depend on the kind.

YAML is strict in ways that surprise people. It uses spaces for indentation and never tabs, and the indentation is the structure: a line indented two spaces too far belongs to a different parent and changes the meaning, or makes the file invalid. A list item starts with a dash. Use an editor that shows whitespace, and check files before you apply them.

### The deployment, piece by piece

A deployment's spec has three parts to understand. `replicas` is how many pods you want. `template` is a blueprint for the pods: its own metadata, which must carry labels, and its own spec, which lists the containers, each with a name, an image and ports. `selector.matchLabels` tells the deployment which pods it owns, and it must match the labels in the template. If they differ, Kubernetes refuses the deployment, since it would never find its own pods.

Inside each container, two settings protect the cluster. A **resource request** is the amount of CPU or memory the scheduler reserves for the container when it chooses a node. A **limit** is the maximum the container may use. CPU is measured in cores or millicores, so `100m` is a tenth of a core. Memory is in bytes with suffixes such as `Mi`. The difference between the two matters. A container that goes over its CPU limit is slowed down, but one that goes over its memory limit is killed, because memory cannot be taken back. Without requests, the scheduler cannot make sensible placement decisions, and without limits, one runaway container can starve everything else on its node.

Two kinds of **probe** let Kubernetes judge health. A **readiness probe** answers "can this pod receive traffic yet?". A pod that fails it stays out of the service until it passes, which prevents users reaching an application that is still starting. A **liveness probe** answers "is this container stuck?". If it keeps failing, Kubernetes restarts the container. Use readiness for almost everything. Use liveness carefully, since a badly set one can restart a healthy but slow application over and over.

### Applying a manifest

The command to use is `kubectl apply -f file.yaml`. It reads the file and creates the objects if they do not exist, or updates them to match the file if they do. Because it is declarative, you can run it again and again with the same file and nothing changes, and you can edit the file and apply to change what is running. This is the normal way to manage objects. Before applying, `--dry-run=client` checks the file without sending anything to the cluster.

After applying, a deployment does not become ready instantly, so watch it. `kubectl rollout status` waits and reports progress as the new pods start. If you change the image later, the deployment performs a rolling update, replacing pods one at a time. When the new version fails, `kubectl rollout undo` returns to the previous revision. For anything beyond a quick experiment, make the change in the file and apply it, so that the file in version control stays the truth. Commands such as `kubectl set image` are fine for a quick test but leave the file out of date.

### Version tags

The image you name matters more than it looks. The tag `latest` means "whatever is newest right now", so two nodes pulling it on different days can run different code, and you cannot say afterwards what was running. Pin a specific version such as `nginx:1.27`. Your manifests then describe a repeatable setup, and a rollback really returns you to a known version. Even a version tag is something the image's publisher can move to a new build, so teams that need exact repeatability pin an image by its digest, a hash of the content that cannot be reused. When you upgrade, change the tag in the file, apply it, and let the rolling update run. If something breaks, the previous tag is in version control and you can return to it.

### In practice

This file, `web.yaml`, holds a deployment and a service separated by `---`. Read it from the top: two replicas of an nginx container, each reserving a tenth of a core and 64 MiB, allowed up to 128 MiB, and only sent traffic once the readiness probe gets a successful answer on port 80. The service selects pods labelled `app: web` and listens on port 80:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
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
          image: nginx:1.27
          ports:
            - containerPort: 80
          resources:
            requests:
              cpu: 100m
              memory: 64Mi
            limits:
              memory: 128Mi
          readinessProbe:
            httpGet:
              path: /
              port: 80
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 80
```

Check the file, apply it, wait for the rollout and list the pods the label selects:

```bash
kubectl apply -f web.yaml --dry-run=client
kubectl apply -f web.yaml
kubectl rollout status deployment/web
kubectl get pods -l app=web
```

To try a new image and go back if it fails, set the image and undo if needed. Then put the change into the file so it is not lost:

```bash
kubectl set image deployment/web web=nginx:1.27.1
kubectl rollout undo deployment/web
```

### Common mistakes

- Using the image tag `latest`, which makes it impossible to know or reproduce what is running.
- Putting a tab in the YAML or misaligning a list item.
- Leaving out resource requests and limits.
- Changing live objects with commands and never updating the manifest, so the file and the cluster disagree.
- Using a liveness probe that is stricter than the application can meet, causing restart loops.

### Key ideas

- A manifest is a YAML file with `apiVersion`, `kind`, `metadata` and `spec`, kept in version control.
- YAML uses spaces, not tabs, and indentation is structure.
- A deployment's selector must match its pod template labels.
- Requests reserve resources for scheduling. Limits cap use, and exceeding a memory limit kills the container.
- Readiness probes keep traffic away from pods that are not ready. Liveness probes restart stuck containers.
- `kubectl apply -f` makes the cluster match the file. Pin image versions, and use `rollout status` and `rollout undo` to follow and reverse changes.

### Key terms

- **Manifest**: a YAML file describing one or more Kubernetes objects.
- **`kubectl apply`**: create or update objects to match a manifest.
- **Resource request and limit**: the CPU or memory reserved for a container, and the most it may use.
- **Probe**: a check the cluster runs to learn whether a container is ready or alive.
- **Rolling update**: replacing pods gradually so the application stays available.

## Lesson 5: Troubleshooting a pod

Sooner or later you will be told "the application is down" and handed a cluster. Kubernetes helps you here, because it records a pod's state and the events that led to it, but only if you read them in a sensible order. Guessing and deleting pods rarely teaches you anything. This lesson gives you a method that works from the outside in: first the status, then the events, then the logs, then the service and the node. We follow a deployment called `web` whose pods are not working, and learn what each status tells you.

### Start with the status

The first command is always `kubectl get pods`, and the column to read is `STATUS`, together with `READY` and `RESTARTS`. The status is a summary, and each common value points at a different area.

`Pending` means the pod exists but has not been placed on a node. The scheduler could not find a node with enough free CPU or memory for the pod's requests, or a rule such as a node selector matched nothing. `ImagePullBackOff` or its earlier form `ErrImagePull` means the node could not download the container image: the name or tag is wrong, the image does not exist, or the registry needs credentials the pod does not have. `CrashLoopBackOff` means the container starts, exits, is restarted, exits again, and Kubernetes now waits longer between attempts. The application itself is failing, so the answer is in its logs. A pod that is `Running` but shows `0/1` under `READY` is alive but failing its readiness probe, so it is receiving no traffic. Finally, if `describe` shows the last state as `OOMKilled`, the container used more memory than its limit and the kernel ended it.

### Events: the best first clue

For any status that is not healthy, run `kubectl describe pod` and go straight to the bottom, where the **Events** are listed in time order. They read like a diary: the scheduler assigned the pod to a node, the kubelet pulled the image, it created the container, the probe failed. A line such as `0/3 nodes are available: 3 Insufficient memory` explains a `Pending` pod in one sentence, and `Failed to pull image "web:v2": not found` explains an `ImagePullBackOff`. Experienced administrators look at events before anything else, since they usually give the cause outright. Events are short-lived, kept for about an hour by default, so read them promptly.

### Logs, including the dead container's

When a container is crashing, you want its output. `kubectl logs` prints the logs of the current container, but in a crash loop the current container may have just started and have nothing to say. Add `--previous` to read the logs of the last container that ran and died, which usually contains the error message. This is the single most useful flag in troubleshooting. A pod with more than one container needs `-c` to name the container you want, and `-f` follows the output live. If the application writes its log to a file inside the container instead of to standard output, `kubectl logs` shows nothing, which is a reason to configure applications to log to standard output when they run in Kubernetes.

### If the pod is fine, check the service

Sometimes every pod is `Running` and ready, yet users cannot connect. Then the fault is in how traffic reaches the pods. Check the service's endpoints, the list of pod addresses it currently sends traffic to. An empty list means the service's selector matches no ready pods: either the labels differ, or no pod is ready. Kubernetes now stores this information in **EndpointSlice** objects, and the older Endpoints API is deprecated, though the older `kubectl get endpoints` still works on many clusters. To test from the user's side, run a temporary pod inside the cluster and request the service by name. If that works but outside access does not, the problem is in the external route, such as a `NodePort` or load balancer.

### When the node is the problem

If several pods on one node misbehave, or pods stay `Pending` for no clear reason, look at the nodes. `kubectl get nodes` shows each node's status, and a node that is `NotReady` is not accepting work. `kubectl describe node` shows its conditions and events, including whether the node reports memory, disk or process pressure. Compare the sick pods: if they all share a node and the same symptom, the node is the suspect, not the application. Pods that are `Pending` on every node point to a cluster that is full or a constraint that nothing satisfies. Lesson 6 covers node faults in detail.

### Fix the cause, not the pod

Once you know the cause, fix it where it lives. A wrong image tag is fixed in the manifest. Too little memory is fixed by raising the limit or the application's use. Then apply the manifest and follow `kubectl rollout status`. Do not patch a running pod by hand and do not delete a pod hoping it behaves, because the deployment will start an identical one with the same fault. Deleting is only a fix when the cause was a one-off, and you should be able to say why.

### In practice

A repeatable sequence for `web`. First look at all pods, then read the events of the sick one, then the logs of the container that crashed, then the namespace's events in time order, then the service's endpoints:

```bash
kubectl get pods
kubectl describe pod web-5d8f7c6b9-abcde
kubectl logs web-5d8f7c6b9-abcde --previous
kubectl get events --sort-by=.metadata.creationTimestamp
kubectl get endpointslices -l kubernetes.io/service-name=web
kubectl describe node worker-1
```

To test the service from inside the cluster, start a temporary pod. `--rm` removes it afterwards, `-it` attaches your terminal, and `--restart=Never` makes it a single pod and not a deployment. It requests the page by service name and prints it:

```bash
kubectl run tmp --rm -it --image=busybox:1.36 --restart=Never -- wget -qO- http://web
```

A sample of what `describe` might show for a pod stuck in `ImagePullBackOff`, and what to conclude:

```text
Events:
  Normal   Scheduled  45s   default-scheduler  Successfully assigned web/web-5d8f7c6b9-abcde to worker-2
  Normal   Pulling    30s   kubelet            Pulling image "nginx:1.277"
  Warning  Failed     28s   kubelet            Failed to pull image "nginx:1.277": not found
  Warning  Failed     28s   kubelet            Error: ErrImagePull
```

The tag has a typo. Fix `web.yaml`, apply it and watch the rollout.

### Common mistakes

- Reading only the current logs when the container has already restarted. Use `--previous`.
- Skipping `describe` and guessing.
- Deleting a pod to fix it without learning why it failed.
- Checking the pod when the fault is in the service selector, or the reverse.
- Patching a running pod and not the manifest.

### Key ideas

- Read `STATUS`, `READY` and `RESTARTS` first. `Pending`, `ImagePullBackOff`, `CrashLoopBackOff`, not-ready and `OOMKilled` each point to a different cause.
- `kubectl describe pod` and its Events at the bottom usually explain the fault directly.
- `kubectl logs --previous` shows why the last container died.
- If the pods are healthy, check that the service has endpoints, then test it from inside the cluster.
- Look at nodes when many pods on one node fail. Fix the cause in the manifest and apply it.

### Key terms

- **CrashLoopBackOff**: a container keeps starting and exiting, so Kubernetes waits longer between restarts.
- **ImagePullBackOff**: the node cannot pull the container image.
- **Endpoints**: the pod addresses that currently back a service. Stored as EndpointSlices.
- **OOMKilled**: the kernel ended the container for exceeding its memory limit.
- **Readiness probe**: the check that decides whether a pod receives traffic.

## Lesson 6: Node-level troubleshooting with kubelet, crictl and evictions

Sometimes nothing is wrong with the pod. Its manifest is correct and its application works elsewhere, yet it will not start, or it vanishes with the status `Evicted`. The fault is on the node, the machine that runs the pod. This is where your Linux skills pay off, because a Kubernetes node is an ordinary Linux server and the tools you already know apply: `systemctl`, `journalctl`, `df` and `free`. This lesson teaches you to tell a node problem from a pod problem, to read a node's health from the cluster side, to work on the node with the kubelet's logs and the `crictl` tool, to understand why Kubernetes evicts pods, and to take a node out of service safely. Our example is a node called `worker-1` whose pods have started disappearing.

### The kubelet and the container runtime

The **kubelet** is the agent on every node. It runs as a systemd service, receives from the API server the list of pods assigned to its node, tells the container runtime to start the containers, runs the probes you configured and reports the state of the node and its pods upward. The **container runtime**, usually containerd or CRI-O, is the program that actually creates and runs the containers. If the kubelet stops, the node stops reporting, and after a delay the control plane marks the node `NotReady`. If the runtime fails, the kubelet cannot start containers even though it is healthy.

A node turns `NotReady` for a short list of reasons: the kubelet is stopped or crashing, the runtime is stopped, the network plugin that connects pods is not ready, the node cannot reach the API server, or a resource such as disk has run out. Because it is a Linux machine, you diagnose it as you would any service: is the unit running, what do its logs say, is there space and memory.

### Reading the node from the cluster side

Start from where you already are, with `kubectl`. `kubectl get nodes` shows each node's status. `kubectl describe node worker-1` prints, among other things, a table of **conditions** and a list of events. The conditions `Ready`, `MemoryPressure`, `DiskPressure` and `PIDPressure` are the node's own report of its health, so a line reading `DiskPressure True` points straight at the cause. The same output shows how much CPU and memory the node has, and how much its pods have requested, which tells you whether it is simply full.

### Evictions: Kubernetes protecting the node

The kubelet watches the node's resources. When one runs low, it removes pods to protect the node from failing completely. This is **eviction**. The kubelet compares measured values, called **signals**, with thresholds. Common signals are `memory.available`, `nodefs.available` (free space on the file system holding the kubelet's data), `imagefs.available` (free space where container images live) and the free inode count. The kubelet has default hard thresholds, for example less than 100 MiB of memory available, less than 10 percent free on the node's file system, or less than 15 percent free where images live, and you can change them in the kubelet configuration. When a signal crosses its threshold, the node reports the matching pressure condition and the kubelet terminates pods until the signal recovers. The terminated pod is left with the status `Evicted`.

Not all pods are treated equally. Kubernetes assigns each pod a **quality of service class** from its requests and limits. A `Guaranteed` pod has, for every container, a CPU and a memory request that each equal the matching limit. A `Burstable` pod is not Guaranteed but has at least one CPU or memory request or limit. A `BestEffort` pod has none at all. Under pressure, pods that use more than they requested and pods with no requests are evicted before pods that stay within what they asked for. This is a strong reason to set realistic requests in your manifests, as lesson 4 taught.

It is important not to confuse two similar events. An `OOMKilled` container was ended by the Linux kernel because it exceeded its own memory limit: the fault is one container's. An `Evicted` pod was removed by the kubelet because the node as a whole was running short: the fault is the node's, or the way pods are packed onto it. The first is fixed by tuning one application. The second is fixed by finding what is consuming the node.

### Working on the node with crictl

When you log in to a broken node, `kubectl` may not help, since the API server might be unreachable from there. `crictl` is a command-line client that talks to the container runtime directly through the Container Runtime Interface, so it works without the cluster. It lists the pods and containers the runtime knows about, shows their logs and lists the images. It is a debugging tool for inspecting what is running. Do not use it to manage the cluster, since the kubelet would fight any container you start or stop by hand.

`crictl` has to be told where the runtime's socket is. You can pass `--runtime-endpoint` on each command, set the environment variable, or write the endpoint into `/etc/crictl.yaml` once. If you set none of them, `crictl` tries a list of known endpoints, which can be slow and can end in a connection error that is about the socket, not about containers. It is easy to conclude wrongly that the runtime is broken.

### Taking a node out of service

To work on a node, such as patching or fixing its disk, you first move work off it. **Cordon** marks the node unschedulable, so no new pods arrive, while existing pods keep running. **Drain** cordons it and then evicts the pods, politely, so their deployments recreate them on other nodes. Drain refuses to move pods that belong to DaemonSets, which run one copy per node, so you add `--ignore-daemonsets`, and it protects pods using temporary `emptyDir` storage unless you allow their data to be lost with `--delete-emptydir-data`. When the work is done, **uncordon** to let the node take pods again. Drain only helps if other nodes have room: on a one-node lab the evicted pods have nowhere to go and stay `Pending`.

### In practice

From the cluster side, find the sick node and read its conditions and events:

```bash
kubectl get nodes
kubectl describe node worker-1
```

On the node, treat the kubelet and the runtime as any other service. Check their status and read the kubelet's recent log:

```bash
systemctl status kubelet
journalctl -u kubelet --since "30 minutes ago" --no-pager
systemctl status containerd
```

Look at what the runtime sees. The first command points `crictl` at containerd's socket and lists containers. The others list pods, show a container's logs, and list the images stored on the node:

```bash
sudo crictl --runtime-endpoint unix:///run/containerd/containerd.sock ps
sudo crictl pods
sudo crictl logs <container-id>
sudo crictl images
```

Check the resources that cause pressure: memory, disk space and inodes (the file-system entries that can run out even when space remains) on the filesystems the kubelet and the runtime use:

```bash
free -h
df -h /var/lib/kubelet /var/lib/containerd
df -i /var/lib/kubelet
```

Find evicted pods. They end in the `Failed` phase and their `describe` output names the signal that triggered the eviction:

```bash
kubectl get pods -A --field-selector=status.phase=Failed
kubectl describe pod web-5d8f7c6b9-abcde
```

Then fix the cause: free the disk, add memory, or set realistic `requests` and `limits` in the manifests so pods are packed onto nodes that can hold them. To work on the node safely, cordon and drain it first, and uncordon afterwards:

```bash
kubectl cordon worker-1
kubectl drain worker-1 --ignore-daemonsets --delete-emptydir-data
kubectl uncordon worker-1
```

### Common mistakes

- Treating `Evicted` pods as application bugs instead of checking the node's conditions first.
- Deleting evicted pods without finding what filled the disk or used the memory, so the pressure returns.
- Running `crictl` without permission or a runtime endpoint, then deciding the runtime is broken.
- Running `kubectl drain` without `--ignore-daemonsets`, which makes it refuse to continue.
- Draining the only node that can run a workload and wondering why pods stay `Pending`.

### Key ideas

- The kubelet starts pods on its node and reports health. A `NotReady` node usually has a stopped kubelet or runtime, a network plugin fault or a full disk.
- `kubectl describe node` shows conditions such as `DiskPressure` and the node's events.
- The kubelet evicts pods when signals such as available memory or disk space cross thresholds. Pods without requests, or using more than they requested, go first.
- `OOMKilled` means a container hit its own limit. `Evicted` means the node ran short.
- `crictl` inspects the runtime directly and needs its endpoint. Cordon, drain and uncordon take a node out of service and back.

### Key terms

- **kubelet**: the node agent that starts the pods assigned to its node and reports their health.
- **crictl**: a command-line client for container runtimes that implement the Container Runtime Interface.
- **Eviction**: the kubelet ending pods to reclaim resources when the node is under pressure.
- **Node condition**: a status such as `Ready`, `MemoryPressure` or `DiskPressure` reported for a node.
- **Quality of service class**: Guaranteed, Burstable or BestEffort, which sets the order of eviction.
- **Cordon and drain**: marking a node unschedulable, then moving its pods to other nodes.


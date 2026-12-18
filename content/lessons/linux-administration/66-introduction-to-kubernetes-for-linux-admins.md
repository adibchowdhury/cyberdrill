# Module 66: Introduction to Kubernetes for Linux Admins

Containers made it easy to run one application. Running hundreds of them across many servers, restarting the ones that fail and updating them without downtime is a different problem. Kubernetes is the most widely used system for that. This module is an introduction for Linux administrators: why orchestration exists, the core objects, how to use `kubectl`, how to write a manifest and how to troubleshoot a pod that will not start. You will not build a production cluster here; the aim is to read and operate one with confidence.

## Lesson 1: Why orchestration

A container runtime such as Podman or Docker runs containers on one host. Once an application spans several hosts, you need something to decide where each container runs and to keep it running.

### Key ideas
- An **orchestrator** places containers on machines, restarts them when they fail, scales them up and down, and routes traffic to them.
- Kubernetes works from a **desired state**. You declare what should be running, and its controllers keep comparing that with reality and correcting the difference. This is called a **reconciliation loop**.
- A cluster has a **control plane** (the API server, the scheduler, the controller manager and the `etcd` data store) and **worker nodes**. Each node runs a container runtime and an agent called the **kubelet**.
- All management goes through the **API server**. `kubectl` is just a client that talks to it.
- Kubernetes adds complexity. A single server running a few containers with Compose or systemd is often the better answer.
- Managed services such as Amazon EKS, Azure AKS and Google GKE run the control plane for you. Many Linux administrators work with those, not with self-built clusters.

### In practice
- Check whether a cluster is reachable and which one you are talking to:

```bash
kubectl version
kubectl cluster-info
kubectl get nodes
```

- For a practice cluster on your own machine, tools such as `kind`, `minikube` or `k3s` run a small cluster inside containers or a VM.

### Common mistakes
- Adopting Kubernetes for a small workload that does not need it.
- Editing running containers by hand. The controllers will replace them and your change is lost.
- Forgetting that the cluster itself, its nodes and `etcd` still need patching and backups.

### Key terms
- **Orchestrator**: software that schedules and manages containers across machines.
- **Control plane**: the components that make decisions for the cluster.
- **Node**: a machine that runs containers for the cluster.
- **Desired state**: the configuration you declare and Kubernetes works to maintain.

## Lesson 2: Core objects

Kubernetes describes everything as an **object** with a type (its `kind`), a name and a specification.

### Key ideas
- A **pod** is the smallest unit you run. It holds one or more containers that share a network address and storage. Pods are disposable and are not repaired, only replaced.
- A **deployment** manages a set of identical pods. It keeps the requested number of **replicas** running and performs **rolling updates**.
- A **service** gives a group of pods one stable address and name, and balances traffic across them. Pods come and go, so you connect to the service, not to a pod. Common types are `ClusterIP` (inside the cluster only), `NodePort` and `LoadBalancer`.
- A **namespace** is a named partition of the cluster. It separates teams or environments and scopes names and permissions.
- A **ConfigMap** holds ordinary configuration. A **Secret** holds sensitive values, but by default it is only base64-encoded, not encrypted, so restrict access to it.
- Pods are matched to deployments and services using **labels**, key and value pairs such as `app: web`, and **selectors**.

### In practice
- List what exists and what each thing is for:

```bash
kubectl get pods
kubectl get deployments
kubectl get services
kubectl get namespaces
kubectl api-resources | head -n 20
kubectl explain pod.spec.containers
```

- Look at objects in a different namespace with `-n`, or in all of them with `-A`:

```bash
kubectl get pods -n kube-system
kubectl get pods -A
```

### Common mistakes
- Creating a bare pod for something that should stay running. Use a deployment so it is replaced when it fails.
- Mismatched labels and selectors, so a service finds no pods.
- Treating a Secret as encrypted storage.

### Key terms
- **Pod**: one or more containers that run together on a node.
- **Deployment**: an object that keeps a set of pods running and updates them.
- **Service**: a stable address that balances traffic to a group of pods.
- **Label**: a key and value attached to an object, used for selecting it.

## Lesson 3: Using kubectl

`kubectl` is the command-line client for the cluster. It reads its connection details from a **kubeconfig** file, by default `~/.kube/config`.

### Key ideas
- A kubeconfig holds **clusters**, **users** and **contexts**. A context pairs a cluster, a user and a default namespace.
- Always know which context you are in before you change anything. Running a command against production by mistake is a classic error.
- The main verbs are `get`, `describe`, `logs`, `exec`, `apply`, `delete` and `scale`.
- `kubectl get` lists. `kubectl describe` shows details and recent **events**, which often explain a failure.
- `-o wide`, `-o yaml` and `-o json` change the output format. `--dry-run=client` shows what would be created without sending it.
- Shell completion saves time. `kubectl completion bash` prints the script.

### In practice
- Check and switch context and namespace:

```bash
kubectl config get-contexts
kubectl config current-context
kubectl config use-context dev-cluster
kubectl config set-context --current --namespace=web
```

- Everyday inspection:

```bash
kubectl get pods -o wide
kubectl describe pod web-5d8f7c6b9-abcde
kubectl logs web-5d8f7c6b9-abcde
kubectl logs -f web-5d8f7c6b9-abcde
kubectl exec -it web-5d8f7c6b9-abcde -- /bin/sh
```

- Scale and remove a deployment:

```bash
kubectl scale deployment web --replicas=3
kubectl delete deployment web
```

### Common mistakes
- Running `kubectl delete` without checking the current context and namespace.
- Looking in the wrong namespace and concluding that nothing exists.
- Sharing a kubeconfig file. It contains credentials; keep it private with `chmod 600 ~/.kube/config`.

### Key terms
- **kubectl**: the command-line client for the Kubernetes API.
- **kubeconfig**: the file holding cluster addresses, credentials and contexts.
- **Context**: a saved combination of cluster, user and namespace.
- **Event**: a short record the cluster keeps of something that happened to an object.

## Lesson 4: Writing a manifest

A **manifest** is a YAML file that describes an object. You keep manifests in version control and apply them, instead of typing commands by hand.

### Key ideas
- Every manifest has `apiVersion`, `kind`, `metadata` and usually a `spec`.
- YAML uses indentation with spaces, never tabs. A wrong indent changes the meaning or breaks the file.
- `kubectl apply -f file.yaml` creates or updates the object to match the file. This is the normal way to manage objects.
- A deployment's `selector.matchLabels` must match the labels in its pod template.
- Set **resource requests** (what the scheduler reserves) and **limits** (the maximum the container may use). Without them, one pod can starve others.
- A **readiness probe** tells the cluster when a pod can receive traffic. A **liveness probe** tells it when to restart a stuck container.

### In practice
- A deployment and a service in one file, `web.yaml`:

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

- Check, apply and watch the rollout:

```bash
kubectl apply -f web.yaml --dry-run=client
kubectl apply -f web.yaml
kubectl rollout status deployment/web
kubectl get pods -l app=web
```

- Change the image and, if it goes wrong, roll back:

```bash
kubectl set image deployment/web web=nginx:1.27.1
kubectl rollout undo deployment/web
```

### Common mistakes
- Using the image tag `latest`. You cannot tell what is running or reproduce it. Pin a version.
- Putting a tab in YAML, or misaligning a list item.
- Leaving out resource requests and limits.

### Key terms
- **Manifest**: a YAML file describing one or more Kubernetes objects.
- **`kubectl apply`**: create or update objects to match a manifest.
- **Resource request / limit**: the amount of CPU or memory reserved for a container, and the most it may use.
- **Probe**: a check the cluster runs to learn whether a container is ready or alive.

## Lesson 5: Troubleshooting a pod

When something is wrong, the pod's status and events point you to the cause. Work from the outside in.

### Key ideas
- Read the `STATUS` column of `kubectl get pods` first. Common values and what they usually mean:
  - `Pending`: the scheduler could not place the pod, often for lack of CPU or memory, or an unmet constraint.
  - `ImagePullBackOff` or `ErrImagePull`: the image name or tag is wrong, or the registry needs credentials.
  - `CrashLoopBackOff`: the container starts and exits repeatedly. Read its logs.
  - `Running` but `0/1` ready: the readiness probe is failing.
  - `OOMKilled` (shown in `describe`): the container exceeded its memory limit.
- `kubectl describe pod` shows the **Events** at the bottom, which are the best first clue.
- `kubectl logs --previous` shows the output of the last crashed container, not the new one.
- If the pod is fine but the service is not, check that the service has **endpoints**. An empty list means the selector matches nothing.
- Nodes can be the problem. `kubectl get nodes` shows `NotReady` nodes.

### In practice
- A repeatable sequence:

```bash
kubectl get pods
kubectl describe pod web-5d8f7c6b9-abcde
kubectl logs web-5d8f7c6b9-abcde --previous
kubectl get events --sort-by=.metadata.creationTimestamp
kubectl get endpoints web
kubectl describe node worker-1
```

- Test a service from inside the cluster with a temporary pod:

```bash
kubectl run tmp --rm -it --image=busybox:1.36 --restart=Never -- wget -qO- http://web
```

- Fix the manifest, apply it again and watch with `kubectl rollout status`. Do not patch the running pod.

### Common mistakes
- Reading only the pod's current logs when the container has already restarted. Use `--previous`.
- Skipping `describe` and guessing.
- Deleting a pod to "fix" it without learning why it failed. The deployment starts an identical one with the same fault.

### Key terms
- **CrashLoopBackOff**: a container keeps starting and exiting, so Kubernetes waits longer between restarts.
- **ImagePullBackOff**: the node cannot pull the container image.
- **Endpoints**: the pod addresses that currently back a service.
- **OOMKilled**: the kernel ended the container for exceeding its memory limit.

## Lesson 6: Node-level troubleshooting with kubelet, crictl and evictions

Sometimes the fault is not in the pod but on the node that runs it. The node is an ordinary Linux server, so the tools you already know apply: `systemctl`, `journalctl`, `df` and `free`. Two Kubernetes-specific pieces matter here: the kubelet, which is the agent that starts and watches the pods on a node, and `crictl`, a command-line client for the container runtime.

### Key ideas
- The **kubelet** runs on every node as a systemd service. It talks to the API server, tells the container runtime (such as containerd or CRI-O) to start containers, runs probes and reports the node's status.
- A node shows `NotReady` when the kubelet stops reporting or reports that something it needs is broken. Typical causes are a stopped kubelet, a stopped or failing container runtime, a network plugin that is not ready, or a full disk.
- `crictl` talks to the runtime directly, using the Container Runtime Interface. It works even when the API server cannot be reached, which makes it useful when you are logged in to a broken node. It is a debugging tool and does not manage the cluster.
- **Node pressure.** The kubelet watches resources on its node and sets conditions such as `MemoryPressure`, `DiskPressure` and `PIDPressure`. When a resource runs low, it **evicts** pods to protect the node. An evicted pod is terminated and shows the status `Evicted`.
- Eviction triggers on **signals** such as `memory.available`, `nodefs.available` and `imagefs.available`. The kubelet has default hard thresholds (for example, less than 100Mi of memory available, or less than 10% free on the node's file system), which you can change in its configuration.
- Pods have a **quality of service class** that depends on their requests and limits: `Guaranteed`, `Burstable` or `BestEffort`. Pods that use more than they requested, and pods with no requests at all, are evicted before pods that stay within what they asked for.
- Evicting a pod is not the same as the kernel's out-of-memory killer. An `OOMKilled` container was ended by the kernel because it hit its own memory limit. An `Evicted` pod was removed by the kubelet because the whole node was running short.

### In practice
- Start from the cluster side, then log in to the node:

```bash
kubectl get nodes
kubectl describe node worker-1
```

In the `describe` output, read the `Conditions` table and the `Events` at the bottom. A line such as `DiskPressure True` points you straight at the cause.

- On the node, treat the kubelet like any other service:

```bash
systemctl status kubelet
journalctl -u kubelet --since "30 minutes ago" --no-pager
systemctl status containerd
```

- If the runtime is the problem, check it with `crictl`. It needs to know the runtime socket, which you can pass with `--runtime-endpoint` or store in `/etc/crictl.yaml`:

```bash
sudo crictl --runtime-endpoint unix:///run/containerd/containerd.sock ps
sudo crictl pods
sudo crictl logs <container-id>
sudo crictl images
```

- Check the resources that cause pressure:

```bash
free -h
df -h /var/lib/kubelet /var/lib/containerd
df -i /var/lib/kubelet
```

- Find evicted pods and read why they were removed. The pod keeps its record until it is deleted, and its `Message` field names the signal:

```bash
kubectl get pods -A --field-selector=status.phase=Failed
kubectl describe pod web-5d8f7c6b9-abcde
```

- To work on a node safely, **cordon** it so nothing new is scheduled there, then **drain** it so its pods move elsewhere:

```bash
kubectl cordon worker-1
kubectl drain worker-1 --ignore-daemonsets --delete-emptydir-data
kubectl uncordon worker-1
```

- Fix the cause, not the symptom. Free disk space, add memory, or set realistic `requests` and `limits` in the manifests so the scheduler places pods on nodes that can hold them.

### Common mistakes
- Treating `Evicted` pods as application bugs. Look at the node's conditions first.
- Deleting the evicted pods without finding out what filled the disk or used the memory. The pressure returns and the next pods are evicted.
- Running `crictl` without permission or without a runtime endpoint, then concluding that the runtime is broken. The error is about the connection, not the containers.
- Running `kubectl drain` without `--ignore-daemonsets`. The command refuses to continue because daemon set pods cannot be moved.
- Using `kubectl drain` on a single-node lab or on the only node that can run a workload, then wondering why pods stay `Pending`.

### Key terms
- **kubelet**: the node agent that starts the pods assigned to its node and reports their health.
- **crictl**: a command-line client for container runtimes that implement the Container Runtime Interface.
- **Eviction**: the kubelet ending pods to reclaim resources when the node is under pressure.
- **Node condition**: a status such as `Ready`, `MemoryPressure` or `DiskPressure` reported for a node.
- **Cordon and drain**: marking a node unschedulable, then moving its pods to other nodes.

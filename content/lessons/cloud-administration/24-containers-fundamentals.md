# Module 24: Containers in the Cloud

A virtual machine carries a whole operating system just to run one small API. A container carries only the app and what it needs, starts in seconds and packs many more workloads onto the same hardware. This module explains how containers differ from VMs, how images and registries work, how to run a container in Azure without managing a server, what Kubernetes adds, and how to choose between the services, with the AWS equivalents named along the way.

## Lesson 1: Containers versus virtual machines

Containers and VMs both isolate workloads, but at different layers. Knowing the layer tells you what each one is good for.

### Key ideas
- A **virtual machine** runs a full guest operating system on virtual hardware that a hypervisor provides. Each VM has its own kernel, so a Linux VM and a Windows VM can share one host (Module 18).
- A **container** is an isolated process, or group of processes, that shares the host's operating system kernel. It brings its own files, libraries and settings, but not its own kernel.
- Because there is no guest operating system to boot, containers are small (often tens to hundreds of megabytes) and start in seconds. A VM is usually gigabytes and starts in minutes.
- Containers give less isolation than VMs. A kernel flaw can affect every container on a host. Cloud services that run untrusted code often add a lightweight VM boundary around containers for that reason.
- A Linux container needs a Linux kernel and a Windows container needs a Windows kernel. A Linux container cannot run directly on a Windows host kernel.
- The big gain is **portability**: the same container runs the same way on a laptop, in Azure and in AWS. This ends "it works on my machine".
- Containers are meant to be **ephemeral**: you replace them rather than repair them. Anything written inside a container's own file system is lost when it is removed, so data belongs in a database, storage account or mounted volume.
- Containers do not replace VMs. Keep a VM for software that needs a specific operating system configuration, a full desktop, or a kernel feature that containers cannot use.

### In practice
- Check that a container engine such as Docker is installed, then run a small web server as a test:

```bash
docker --version
docker run --detach --publish 8080:80 --name web-test nginx:1.27
curl http://localhost:8080
```

- List running containers and remove the test one:

```bash
docker ps
docker rm --force web-test
```

- Compare footprint: the size of the image against the size of a VM disk you created in Module 21:

```bash
docker images nginx
```

### Common mistakes
- Treating a container like a small VM: signing in to it, patching it by hand and keeping data inside it.
- Assuming a container is as strongly isolated as a VM.
- Trying to run a Linux image on a Windows-only container host, or the reverse.
- Moving every workload to containers when a VM is the simpler fit.
- Using the `latest` tag in production, so nobody knows which version is running.

### Key terms
- **Container**: an isolated process that shares the host kernel and carries its own app files and libraries.
- **Hypervisor**: the software that runs virtual machines.
- **Portability**: the ability to run the same workload unchanged in different places.
- **Ephemeral**: expected to be replaced, not repaired, so it keeps no data of its own.

## Lesson 2: Images and container registries

A container starts from an image. This lesson covers what an image is, where images are stored and how you get yours into the cloud.

### Key ideas
- An **image** is a read-only package that holds the app, its dependencies and the instructions to start it. A **container** is a running instance of an image. One image can start many containers.
- Images are built in **layers**. Each step of the build adds a layer, and layers shared between images are stored and downloaded once.
- A **Dockerfile** is the text file that describes the build: a base image, the files to copy and the command to run. The image format is an open standard (OCI), so images built with Docker run on Azure, AWS and Kubernetes alike.
- A **registry** stores images. **Docker Hub** is the public one. In Azure the private registry is **Azure Container Registry (ACR)**. In AWS it is **Amazon Elastic Container Registry (ECR)**.
- An image reference has the form `registry/repository:tag`, for example `acrshop.azurecr.io/shop-api:1.4.2`. The **tag** names a version. Use version tags and not only `latest`, so you can roll back.
- An ACR name must be globally unique, 5 to 50 characters, letters and numbers only. It comes in the Basic, Standard and Premium tiers, which differ in storage, throughput and features such as geo-replication. Check Microsoft Learn for the current limits.
- Cloud services should pull from a private registry using an identity, not a password. Give the service a managed identity (Module 14) and assign it the **AcrPull** role on the registry. Avoid the registry's shared admin account.
- Images are software you did not write line by line. Use base images from trusted publishers, keep them updated and scan them for known vulnerabilities (Microsoft Defender for Cloud and Amazon ECR both offer image scanning).

### In practice
- Create a registry (the name is an example and must be unique to you):

```bash
az group create --name rg-containers --location westeurope
az acr create --resource-group rg-containers --name acrshopdemo01 --sku Basic
```

- Build the image from a Dockerfile in the current folder, inside Azure, and push it in one step:

```bash
az acr build --registry acrshopdemo01 --image shop-api:1.0.0 .
```

- Or build locally, then tag and push:

```bash
az acr login --name acrshopdemo01
docker build --tag acrshopdemo01.azurecr.io/shop-api:1.0.0 .
docker push acrshopdemo01.azurecr.io/shop-api:1.0.0
```

- Confirm the image is in the registry:

```bash
az acr repository show-tags --name acrshopdemo01 --repository shop-api --output table
```

- The AWS equivalent is `aws ecr create-repository --repository-name shop-api`, then `docker push` to the repository URI that command returns.

### Common mistakes
- Copying passwords or keys into an image, where anyone who can pull it can read them.
- Using only the `latest` tag and losing track of what runs.
- Using the registry admin account in every service instead of a managed identity.
- Choosing a registry name that is already taken, or one with a hyphen.
- Never updating base images, so known vulnerabilities pile up.

### Key terms
- **Image**: a read-only package that a container starts from.
- **Dockerfile**: the file that describes how to build an image.
- **Registry**: a service that stores and serves images.
- **Tag**: the label for an image version, such as `1.0.0`.

## Lesson 3: Running a container: Container Instances and Container Apps

You have an image in a registry. The simplest way to run it needs no VM, no cluster and no operating system to manage. Azure has two services for this.

### Key ideas
- **Azure Container Instances (ACI)** runs one container, or a small group that shares a network, directly in Azure. There is no cluster to build. You pay for the vCPU and memory the container uses, billed per second while it runs.
- ACI suits quick jobs, test environments, build tasks and simple services. It has no built-in autoscale, no built-in HTTPS and no traffic splitting, so it is not a full platform for a busy service.
- **Azure Container Apps** is a managed platform for containerised apps and microservices. It runs on Kubernetes that Microsoft manages, and you never touch the cluster.
- Container Apps gives you **ingress** (a public HTTPS address with a certificate on a default `azurecontainerapps.io` domain), **revisions** (each deployment is a version, and you can split traffic between them) and **autoscale** with rules on HTTP requests, queue length or CPU. It can **scale to zero** replicas when idle, so an unused app costs close to nothing, though the first request after idle is slower.
- A Container Apps **environment** is the shared boundary for several apps: they share a network and a log workspace.
- Pass settings to a container with **environment variables**. Keep secrets in Key Vault (Module 61) or the platform's secret store, not in the image.
- Mount a storage volume for data that must survive a restart. The container's own disk does not.
- Send logs to Azure Monitor (Module 47) so you can see them after a container stops.
- AWS equivalents: **AWS Fargate** runs containers without managing servers (used with ECS or EKS), and **AWS App Runner** is close to Container Apps for web apps.

### In practice
- Run a public test container in ACI. The DNS label must be unique in the region:

```bash
az container create --resource-group rg-containers --name aci-hello \
  --image mcr.microsoft.com/azuredocs/aci-helloworld --ports 80 \
  --dns-name-label hello-demo-4821 --cpu 1 --memory 1.5
az container show --resource-group rg-containers --name aci-hello \
  --query ipAddress.fqdn --output tsv
az container logs --resource-group rg-containers --name aci-hello
```

- Create a Container Apps environment and an app with external HTTPS ingress, scaling between zero and three replicas. If the CLI asks to install the `containerapp` extension, accept:

```bash
az containerapp env create --resource-group rg-containers \
  --name cae-shop --location westeurope

az containerapp create --resource-group rg-containers --name ca-hello \
  --environment cae-shop --image mcr.microsoft.com/k8se/quickstart:latest \
  --target-port 80 --ingress external --min-replicas 0 --max-replicas 3
```

- Get the app's URL, then delete everything when you finish the test:

```bash
az containerapp show --resource-group rg-containers --name ca-hello \
  --query properties.configuration.ingress.fqdn --output tsv
az group delete --name rg-containers --yes --no-wait
```

### Common mistakes
- Using ACI for a production service that needs HTTPS and autoscale.
- Setting the minimum replicas to zero for an app that must answer instantly.
- Putting secrets in the image or in plain environment variables in a script.
- Storing data on the container's disk and losing it on restart.
- Leaving test containers running, and paying for them per second.

### Key terms
- **Azure Container Instances**: a service that runs containers without servers or a cluster.
- **Azure Container Apps**: a managed platform for containerised apps with ingress, revisions and autoscale.
- **Ingress**: the public or internal network entry point to an app.
- **Revision**: an immutable version of a container app.
- **Scale to zero**: running no replicas when there is no demand.

## Lesson 4: Kubernetes in one lesson

When you run many containers across many machines, something has to decide where each one runs and replace the ones that fail. That something is Kubernetes.

### Key ideas
- **Kubernetes** is an open-source system that runs and manages containers across a group of machines. You describe the state you want, such as "three copies of this image", and Kubernetes works to keep it true.
- A **cluster** has a **control plane** that makes decisions and **nodes** (VMs) that run the workloads.
- The smallest unit is a **pod**: one or more containers that share a network address. A **deployment** keeps a set number of identical pods running and handles rolling updates. A **service** gives a group of pods one stable address and load-balances across them. A **namespace** divides one cluster into logical areas.
- Everything is described in **manifests**, YAML files you apply with the `kubectl` command.
- **Azure Kubernetes Service (AKS)** runs the control plane for you. The control plane has a free tier with no uptime guarantee and paid tiers with a service-level agreement. You pay for the node VMs and the other resources the cluster uses, and you are responsible for the nodes: choosing sizes, **node pools**, and upgrading Kubernetes versions on a schedule.
- **Amazon EKS** is the AWS equivalent, with a per-cluster charge for the control plane plus the nodes. **Amazon ECS** is a simpler AWS-specific orchestrator. Both can run on Fargate so you manage no nodes.
- Kubernetes gives you self-healing, rolling updates, scaling and a huge ecosystem. It also gives you more to learn and run: networking, upgrades, access control and cost across nodes. Do not choose it for one small app.
- Azure RBAC and Kubernetes RBAC both apply. Give people only the access to the namespaces they need (Module 11).

### In practice
- Create a small AKS cluster and connect `kubectl` to it. Attach the registry so nodes can pull from it:

```bash
az aks create --resource-group rg-containers --name aks-shop \
  --node-count 2 --generate-ssh-keys --attach-acr acrshopdemo01
az aks get-credentials --resource-group rg-containers --name aks-shop
kubectl get nodes
```

- Deploy the image from Lesson 2, scale it and expose it with a public load balancer:

```bash
kubectl create deployment shop-api --image acrshopdemo01.azurecr.io/shop-api:1.0.0 --replicas 2
kubectl expose deployment shop-api --type LoadBalancer --port 80 --target-port 8080
kubectl get pods
kubectl get service shop-api
```

- Scale to four replicas, and see how Kubernetes replaces a pod you delete:

```bash
kubectl scale deployment shop-api --replicas 4
kubectl delete pod <pod-name>
kubectl get pods --watch
```

- The same deployment as a manifest, saved as `shop-api.yaml` and applied with `kubectl apply -f shop-api.yaml`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop-api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: shop-api
  template:
    metadata:
      labels:
        app: shop-api
    spec:
      containers:
        - name: shop-api
          image: acrshopdemo01.azurecr.io/shop-api:1.0.0
          ports:
            - containerPort: 8080
```

### Common mistakes
- Choosing Kubernetes for a single small app that Container Apps would run for less effort.
- Running a one-node cluster and calling it highly available.
- Never upgrading the cluster, until its Kubernetes version is out of support.
- Giving everyone the cluster administrator role.
- Leaving a cluster running overnight in a lab, when its nodes bill by the hour.

### Key terms
- **Kubernetes**: an open-source system for running containers across many machines.
- **Pod**: the smallest deployable unit, one or more containers sharing an address.
- **Deployment**: an object that keeps a set number of pods running.
- **Node pool**: a group of nodes of the same size in a cluster.
- **kubectl**: the command-line tool for working with a Kubernetes cluster.

## Lesson 5: Choosing a container service

With several options, the work is matching one to the job. Choose the simplest service that meets the requirements and move up only when you need to.

### Key ideas
- Ask five questions: how many containers? Does it need public HTTPS? Does it scale with traffic? Does the team already run Kubernetes? How much do you want to operate yourself?
- **ACI**: one-off containers, jobs, tests, and small internal tools. No autoscale or ingress to manage.
- **Container Apps**: web apps, APIs and microservices that need HTTPS, revisions and scaling, with no cluster to run. Usually the best default for a new containerised service in Azure.
- **AKS**: many services, custom networking, Kubernetes tooling, or a team that already uses it. Most control, most work.
- **App Service** can also run a single container as a web app (Module 27), which suits a team that already uses App Service.
- A **VM** stays the right choice for software that is not containerised or needs full control of the operating system.
- On AWS the mapping is: ACI to ECS or EKS on Fargate for tasks, Container Apps to App Runner, AKS to EKS.
- Compare cost with the real workload. A container service charges for the CPU and memory you reserve (ACI, Container Apps while running) or for the nodes you keep (AKS). An idle VM bills all day. A container app that scales to zero bills only for use. Use the pricing calculator (Module 8) with the app's actual size and hours, and never quote a figure from memory.
- Count what you give up: a VM gives a persistent disk, a chosen operating system and the ability to sign in. A container service gives you less control in return for less administration. Also count what you gain: patching of the host is the provider's job.
- Check support and compliance needs, regional availability and the effort to change the app, such as turning local files into storage-based data.

### In practice
- Write the decision down as a short comparison in your notes:

```text
Workload:       shop-api, 0.5 vCPU, 1 GB, about 4 hours of real traffic a day
Current:        1 VM (Standard_B2s), runs 24 hours, patched by us
Option A:       Container Apps, scale 0-3, HTTPS included, no OS patching
Option B:       ACI, 1 container, always on, no HTTPS or scaling
Chosen:         Option A
Gives up:       sign-in to the host, persistent local disk, cold start after idle
Cost:           estimated with the pricing calculator from vCPU-seconds and GiB-seconds
```

- Check a deployed container app is healthy before you switch traffic over:

```bash
az containerapp show --resource-group rg-containers --name ca-hello \
  --query "{state:properties.provisioningState,url:properties.configuration.ingress.fqdn}"
curl --head https://<fqdn-from-the-command-above>
```

### Common mistakes
- Picking AKS because it is popular, not because the job needs it.
- Comparing cost using a guess instead of the pricing calculator and the real usage pattern.
- Forgetting the cost of the registry, logs and the container environment when comparing with a VM.
- Moving an app that keeps local files without first moving that data to storage.
- Deleting the old VM before the container has been tested over HTTPS.

### Key terms
- **Orchestrator**: software that decides where containers run and keeps them healthy.
- **Cold start**: the delay when a container starts from zero replicas to answer a request.
- **Fargate**: AWS compute for containers that need no servers to manage.
- **Pricing calculator**: the provider's tool for estimating the cost of a design.

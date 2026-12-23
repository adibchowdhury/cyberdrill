# Module 24: Containers in the Cloud

A virtual machine carries a whole operating system just to run one small API. A container carries only the app and what it needs, starts in seconds and packs many more workloads onto the same hardware. This module explains how containers differ from VMs, how images and registries work, how to run a container in Azure without managing a server, what Kubernetes adds, and how to choose between the services, with the AWS equivalents named along the way.

## Lesson 1: Containers versus virtual machines

A developer at Contoso has written a small program, `shop-api`, that answers questions such as "what is in stock?" for the company's web shop. It runs perfectly on her laptop. When the operations team installs it on a server, it fails: the server has a different version of the language runtime, a library is missing and a setting points to the wrong folder. This "it works on my machine" problem is one of the main reasons containers exist. This lesson explains what a container is, how it differs from the virtual machine you already know, and when each is the better choice.

### How a virtual machine isolates a workload

Recall from Module 18 that a virtual machine runs a complete guest operating system on virtual hardware supplied by a **hypervisor**, the software that divides one physical host into several VMs. Each VM has its own operating system **kernel**, the core of the system that manages memory, processes and devices. Because each VM brings a full operating system, a Linux VM and a Windows VM can run side by side on one host, and the isolation is strong: a program inside one VM has no direct way to touch another.

The price is weight. A VM disk is usually tens of gigabytes, and the machine takes a minute or more to boot, because a whole operating system has to start before your program can. If `shop-api` is a few megabytes of code, most of what you pay to store, start and patch is the operating system around it.

### How a container isolates a workload

A **container** takes a different route. It is an isolated process, or a small group of processes, that runs on the host's own kernel. The operating system's features give the process its own view of the machine: its own file system, its own network address and its own list of processes, and limits on how much CPU and memory it may use. Inside the container, `shop-api` sees only the files, libraries and settings that were packaged with it, and nothing from the host.

There is no guest operating system to boot, so a container is small, often tens to hundreds of megabytes, and starts in seconds. A host can run many more containers than VMs, which lowers cost. The container brings its own copy of the language runtime and libraries, so the program behaves the same wherever it runs. That is the **portability** that solves the problem from the opening: the same container runs the same way on the developer's laptop, in Azure and in AWS.

Because containers share a kernel, a Linux container needs a Linux kernel and a Windows container needs a Windows kernel. You cannot run a Linux container directly on a Windows-only kernel. Desktop tools get around this by running a small Linux VM in the background.

### What you give up: isolation and persistence

Sharing a kernel means weaker isolation than a VM has. A flaw in the kernel can in principle affect every container on the host, so services that run code from untrusted customers add extra protection. Azure Container Instances, for example, states that it isolates each container group at the hypervisor level, so a container is as isolated as a VM would be. You will meet that service in Lesson 3.

A second difference is how you treat them. A container is **ephemeral**: you replace it rather than repair it. If a container misbehaves, you stop it and start a fresh one from the same image, and anything it wrote to its own file system is gone. So a container is the wrong place for data that matters. Keep data in a database, in a storage account or on a mounted volume that outlives the container. This is also why you should not sign in to a container to patch it. You build a new image with the fix and replace the running containers.

### Choosing between them

Containers do not make VMs obsolete. Containers suit small, self-contained services that you want to start quickly, scale up and down, and move between environments. Keep a VM for software that needs a specific operating system configuration, a full desktop, a kernel module or a driver that containers cannot use, or a vendor product that is only supported on a VM. Many companies use both: a VM for the legacy accounting package and containers for the new APIs.

When you describe the shop's `shop-api` to a manager, you can now explain the choice in one sentence: running it as a container costs less, starts faster and behaves the same on every machine, and the price is that you treat each copy as disposable and keep its data elsewhere.

### In practice

- Check that a container engine such as Docker is installed, then run a small web server as a test:

```bash
docker --version
docker run --detach --publish 8080:80 --name web-test nginx:1.27
curl http://localhost:8080
```

`--publish 8080:80` connects port 8080 on your computer to port 80 inside the container, and `nginx:1.27` names the image and its version.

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

### Key ideas
- A VM carries its own kernel and operating system; a container is an isolated process that shares the host kernel.
- Containers are small, start in seconds and run the same everywhere, which is their main gain.
- They isolate less strongly than VMs, and they are ephemeral, so data belongs outside them.
- A VM remains the right tool for software that needs a particular operating system setup.

### Key terms
- **Container**: an isolated process that shares the host kernel and carries its own app files and libraries.
- **Hypervisor**: the software that runs virtual machines.
- **Portability**: the ability to run the same workload unchanged in different places.
- **Ephemeral**: expected to be replaced, not repaired, so it keeps no data of its own.

## Lesson 2: Images and container registries

In Lesson 1 you ran `nginx:1.27` and a web server appeared. Where did it come from? Every container starts from an **image**, and your own programs need images too. This lesson follows `shop-api` from source code to a running container: what an image is, how it is built, where it is stored and how the cloud gets hold of it.

### Images and containers

An image is a read-only package that holds the program, the libraries and files it needs, and the instruction for how to start it. A container is a running instance of an image, in the same way that a running program is an instance of a file on disk. One image can start any number of containers, each isolated from the others, which is how you run three copies of `shop-api` for a busy day.

Images are built in **layers**. Each step in building the image adds a layer on top of the previous one, such as the base operating system files, then the language runtime, then your code. Layers are stored and downloaded once, and shared between images that have them in common. If you rebuild after changing only your code, only the top layer changes, so the rebuild and the upload are fast.

### Building an image with a Dockerfile

You describe the build in a text file called a **Dockerfile**. A short one for `shop-api` reads like a recipe: start from a base image that already contains the language runtime (`FROM`), copy your files into it (`COPY`), install the dependencies (`RUN`), and say which command starts the program (`CMD`). The build tool runs the steps in order and saves the result as an image.

The image format is an open standard from the Open Container Initiative (OCI). An image built with Docker therefore runs on Azure, on AWS and on Kubernetes without change, which supports the portability from Lesson 1.

### Registries and image names

Images need to be stored somewhere that the machines running them can reach. That is a **registry**. **Docker Hub** is the best-known public one. For your company's own images you use a private registry: **Azure Container Registry (ACR)** in Azure and **Amazon Elastic Container Registry (ECR)** in AWS. ACR is a managed service based on the Docker platform, and it stores both Docker and OCI images.

An image name has three parts, `registry/repository:tag`. In `acrshopdemo01.azurecr.io/shop-api:1.0.0`, the registry is `acrshopdemo01.azurecr.io`, the repository (a named collection of versions of one image) is `shop-api`, and the **tag**, `1.0.0`, names a version. Use version tags. The tag `latest` is only a label that moves to whatever was pushed last, so with it you cannot tell which version is running or return to the previous one if a release is bad.

An ACR name must be unique across Azure, five to 50 characters, with lowercase letters and numbers only. It comes in three tiers, Basic, Standard and Premium, which differ in storage and throughput, and Premium adds features such as geo-replication, which copies the registry to other regions. Check Microsoft Learn for the current limits of each tier.

### How the cloud gets the image

You can build the image on your own computer, tag it with the registry name and push it, or you can let Azure do the build with ACR Tasks. The command `az acr build` uploads your source folder to the registry, builds the image there and stores it, which saves you from installing a container engine.

Once the image is stored, the service that runs it must be allowed to pull it. Do not use the registry's shared administrator account, which is a single username and password that everyone ends up sharing. Give the service a managed identity (Module 14) and assign it the **AcrPull** role on the registry (Module 11). The identity can then pull images and nothing more, and there is no password to leak.

### Treat images as software you must maintain

An image contains software you did not write line by line: a base operating system layer and libraries. Those components have security flaws discovered over time. Choose base images from trusted publishers, rebuild regularly so you pick up fixes, and scan images for known vulnerabilities. Microsoft Defender for Cloud can scan images pushed to ACR, and ECR offers scanning in AWS. Never put passwords, keys or tokens into an image, because anyone who can pull the image can read every layer.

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

The trailing dot means "use this folder as the build context".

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
- Choosing a registry name that is already taken, or one with a hyphen or a capital letter.
- Never updating base images, so known vulnerabilities pile up.

### Key ideas
- An image is a read-only, layered package; a container is a running instance of it.
- A Dockerfile describes the build, and the OCI format makes images portable between clouds.
- A registry stores images; names are `registry/repository:tag`, and tags should be real versions.
- Pull with a managed identity and AcrPull, never shared passwords, and keep images updated and scanned.

### Key terms
- **Image**: a read-only package that a container starts from.
- **Dockerfile**: the file that describes how to build an image.
- **Registry**: a service that stores and serves images.
- **Tag**: the label for an image version, such as `1.0.0`.

## Lesson 3: Running a container: Container Instances and Container Apps

`shop-api:1.0.0` is in the registry. Now it must run somewhere that customers can reach. The traditional answer is to create a VM, install a container engine and manage the whole machine, but that brings back the work you wanted to avoid. Azure has two services that run a container without a server for you to look after: Azure Container Instances for simple, short-lived jobs, and Azure Container Apps for real applications. Choosing between them is mostly a question of how much the application needs from the platform.

### Azure Container Instances: the fastest way to run one container

**Azure Container Instances (ACI)** runs a container, or a small group of containers that share a network and a lifecycle, directly in Azure. There is no VM to create and no cluster to build. You give it an image, an amount of CPU and memory, and optionally a DNS name label, and a few seconds later the container is running with a public address if you asked for one. You pay for the vCPU and memory the container group uses, billed per second, so a test that runs for ten minutes costs ten minutes.

That simplicity is also its limit. A single ACI container group does not add copies when traffic rises, and ACI has no traffic splitting between versions. For HTTPS, Microsoft's own example adds a second container to the group that runs a web server such as Nginx configured with a certificate, and for a fixed public IP address it points to Application Gateway. (ACI also has a multi-instance feature called NGroups, still in preview at the time of writing, which keeps a set number of container groups running.) Each of these is extra work you would do yourself. It is a good fit for build tasks, short batch jobs, quick tests and small internal tools. It is not the platform for a busy public service.

### Azure Container Apps: a platform for applications

**Azure Container Apps** is a managed platform for containerised applications and microservices. Under the surface it runs on Kubernetes (Lesson 4), but Microsoft operates that, and you never see or manage the cluster. What you get is a set of features that a real application needs.

**Ingress** gives the app a public HTTPS address, with a certificate, on a default domain under `azurecontainerapps.io`, or an internal-only address for services that only other apps should call. Each time you deploy a change, Container Apps creates a new **revision**, an immutable version of the app, and you can send a share of the traffic to the new revision before moving everyone over, which is how you test a release on ten percent of users. **Autoscale** adds or removes replicas, which are running copies of the container, based on rules such as the number of HTTP requests, the length of a queue or CPU use. Most apps can **scale to zero**: with no demand there are no running replicas and almost no cost. The trade-off is a **cold start**, a short delay on the first request after idle while a replica starts. Scaling to zero needs a rule that can wake the app. If you turn ingress off and define no scale rule or minimum replica count, an app that has scaled to zero cannot start again, so set a minimum of one replica or add a rule.

A **Container Apps environment** is the boundary that groups several apps, which share a virtual network and a log workspace. Think of it as the neighbourhood where `shop-api`, the shop's checkout service and its image resizer all live and can talk to each other. Apps in the same environment can call each other by name over internal ingress, without a public address, which keeps internal services off the internet.

### Settings, secrets and data

Do not bake settings into the image. Pass them in as **environment variables**, so the same image can run with a test database in one place and the production database in another. Keep real secrets, such as a database password, in Azure Key Vault (Module 61) or the platform's secret store, never in the image or in a script you save. Remember that a container's own disk disappears when it is replaced. For data that must survive, mount a storage volume, such as an Azure Files share, or use a database. Send the container's logs to Azure Monitor (Module 47), because once a container is gone, its console output is gone with it unless you collected it.

### The AWS counterparts, cost and clean-up

On AWS, **Fargate** is the equivalent of running containers without managing servers: you use it with ECS or EKS and pay for the CPU and memory the tasks request. **Amazon ECS Express Mode** is the closest to Container Apps: from a container image and two IAM roles, ECS creates a service on Fargate with a load balancer and auto scaling. AWS App Runner did the same job, but AWS has closed it to new customers, so do not choose it for a new project.

Both services charge for what the containers use while running, and a test you forget costs money every second. Delete the resource group when you finish, which removes everything inside it at once. For a lab, this one command is the habit that keeps a small experiment from becoming a surprise on the monthly bill, provided the resource group holds only the test (Module 7).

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

The `show` command prints the address to open in a browser, and `logs` prints what the container wrote to its console.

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
- Using a single ACI container group for a production service that needs HTTPS and autoscale.
- Setting the minimum replicas to zero for an app that must answer instantly.
- Putting secrets in the image or in plain environment variables in a script.
- Storing data on the container's disk and losing it on restart.
- Leaving test containers running, and paying for them per second.

### Key ideas
- ACI runs a container group with no servers and per-second billing, and suits jobs, tests and small tools.
- Container Apps adds HTTPS ingress, revisions with traffic splitting, autoscale and scale to zero, and is a platform for real apps.
- Settings go in environment variables, secrets in a secret store, data in volumes or databases, and logs in Azure Monitor.
- AWS counterparts are Fargate and ECS Express Mode (App Runner is closed to new customers); delete test resources so billing stops.

### Key terms
- **Azure Container Instances**: a service that runs containers without servers or a cluster.
- **Azure Container Apps**: a managed platform for containerised apps with ingress, revisions and autoscale.
- **Ingress**: the public or internal network entry point to an app.
- **Revision**: an immutable version of a container app.
- **Scale to zero**: running no replicas when there is no demand.

## Lesson 4: Kubernetes in one lesson

The shop has grown. There are now forty small services, each in its own container, and they must run on a group of machines, find one another, be updated without downtime and be replaced when a machine dies. Doing that by hand, with a list of which container is on which server, is impossible. A program that does it for you is called an **orchestrator**, and the one almost everyone uses is **Kubernetes**. This lesson explains what Kubernetes does, its few core objects and the Azure service that runs it for you.

### The idea: describe the state you want

Kubernetes is an open-source system that runs containers across a group of machines. What makes it different from a script is that you do not tell it the steps. You describe the **desired state**, for example "run three copies of `shop-api:1.0.0`", and Kubernetes keeps working to make the real world match it. If a machine fails and takes a copy with it, Kubernetes notices that only two copies exist and starts a third elsewhere. This watching and correcting is called self-healing.

A **cluster** has two kinds of parts. The **control plane** is the set of components that make decisions: it stores the desired state, decides where each container should run and watches for differences. The **nodes** are the machines, usually VMs, that actually run your containers. You send instructions to the control plane with the command-line tool **kubectl**.

### The objects you must know

Kubernetes describes everything with objects, and a few cover most of what you need. A **pod** is the smallest unit: one or more containers that share a network address and run together. You rarely create pods directly. A **deployment** says how many identical pods should run and which image they use, and it handles **rolling updates**, which replace pods one at a time when you change the image so the app never stops. A **service** gives a group of pods one stable address and shares traffic between them, which matters because pods are replaced and their own addresses change. A **namespace** divides one cluster into logical areas, for example one per team.

These objects are written as **manifests**, YAML files, and applied with `kubectl apply -f`. The manifest in the examples below is the whole deployment for `shop-api` in a dozen lines. Because it is a text file, it can be stored in Git, reviewed and applied the same way every time.

### Azure Kubernetes Service

Running the control plane yourself is hard, so Azure offers **Azure Kubernetes Service (AKS)**, where Microsoft runs it. You still own the nodes. You choose their sizes, group them in **node pools** (nodes of the same size and settings), and you must upgrade the Kubernetes version regularly, because each version is supported for a limited time. You pay for the node VMs and the other resources the cluster uses, such as disks and load balancers.

AKS has pricing tiers for the cluster itself. The Free tier is for learning, development and tests, and has no financially backed uptime SLA. The Standard tier is for production and includes an uptime SLA: Microsoft lists 99.95% availability of the Kubernetes API server for clusters using availability zones and 99.9% without. The Premium tier adds long-term support for Kubernetes versions. Check the current AKS pricing page before quoting any of this, because the tiers and their prices change. For a lab, the Free tier is enough, but a production cluster without the SLA tier has no financially backed uptime promise at all.

The AWS equivalent is **Amazon EKS**, which charges a fee per cluster for the control plane plus the nodes. **Amazon ECS** is a simpler, AWS-specific orchestrator. Both can use Fargate so you manage no nodes.

### Is Kubernetes the right choice?

It gives you self-healing, rolling updates, scaling and a very large ecosystem of tools. It also brings a lot to learn and run: networking, upgrades, access control and the cost of keeping nodes running. For one small app, it is far more than you need, and Container Apps from Lesson 3 will do the job with less effort. Choose Kubernetes when you have many services, need its tooling, or your team already knows it.

Access control has two layers. Azure RBAC decides who can manage the cluster as an Azure resource, and Kubernetes has its own roles that decide what someone may do inside it. Give people access only to the namespaces they need (Module 11), and avoid handing out the cluster administrator role.

### In practice

- Create a small AKS cluster and connect `kubectl` to it. Attach the registry so nodes can pull from it:

```bash
az aks create --resource-group rg-containers --name aks-shop \
  --node-count 2 --generate-ssh-keys --attach-acr acrshopdemo01
az aks get-credentials --resource-group rg-containers --name aks-shop
kubectl get nodes
```

`get-credentials` writes the cluster's address and your sign-in into your local kubectl configuration, and `kubectl get nodes` should list two nodes with the status `Ready`.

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

### Key ideas
- Kubernetes keeps a stated desired state true across many machines and heals itself.
- A cluster is a control plane plus nodes; pods, deployments, services and namespaces are the core objects, written as YAML manifests.
- AKS runs the control plane; you own the nodes, upgrades and cost, and production clusters use the Standard tier for the SLA.
- Do not choose Kubernetes for one small app.

### Key terms
- **Kubernetes**: an open-source system for running containers across many machines.
- **Pod**: the smallest deployable unit, one or more containers sharing an address.
- **Deployment**: an object that keeps a set number of pods running.
- **Node pool**: a group of nodes of the same size in a cluster.
- **kubectl**: the command-line tool for working with a Kubernetes cluster.

## Lesson 5: Choosing a container service

The checkout team asks: "We have `shop-api` in a container. Where should it run?" Four answers are possible, and the right one depends on the job. The work here is to match a service to requirements and to explain the choice with evidence, not to pick the most impressive technology. A good rule is to choose the simplest service that meets the requirements, and to move up only when a requirement forces you to.

### The questions to ask first

Before you name a service, gather five facts. How many containers or services are there? Does it need a public HTTPS address? Does its load rise and fall, so it should scale? Does the team already run Kubernetes and know it? And how much of the platform do you want to operate yourself? The answers sort the options quickly, and writing them down first stops the discussion from turning into an argument about which technology is most popular. For `shop-api`, the answers are one service, public HTTPS needed, traffic for a few hours a day, no Kubernetes experience on the team and a wish to operate as little as possible.

### The options and when each fits

**Azure Container Instances** fits one-off containers: a nightly job, a test, a small internal tool. It is quick to start and billed per second, but a single container group does not autoscale and HTTPS needs extra work, so it is a poor base for a busy public service.

**Azure Container Apps** fits web apps, APIs and microservices that need HTTPS, revisions and scaling, and no cluster to run. For a new containerised service in Azure, it is usually the best default. `shop-api` has traffic for a few hours a day and needs HTTPS, so it fits here.

**AKS** fits many services, custom networking, Kubernetes tooling, or a team that already uses it. It gives the most control and demands the most work, from node sizing to upgrades.

**App Service** (Module 27) can run a single container as a web app, which suits a team that already deploys through App Service. A **VM** remains right for software that is not containerised or needs full control of the operating system.

On AWS the mapping is: ACI to ECS or EKS on Fargate for tasks, Container Apps to ECS Express Mode (App Runner for existing customers only), and AKS to EKS.

### Comparing cost honestly

Cost depends on how the service charges. ACI and Container Apps charge for the CPU and memory your containers use while they run, and a container app that scales to zero charges almost nothing when idle. AKS charges for the nodes you keep, whether busy or not, plus any cluster tier fee. A VM bills every hour it exists, busy or idle. So the same small workload can cost very different amounts depending on its usage pattern.

Never quote a price from memory. Use the pricing calculator (Module 8) with the real size of the workload and its real hours. Include the parts that are easy to forget when you compare with a VM: the registry, the log storage and the container environment itself.

### What you give up and what you gain

Moving from a VM to a container service trades control for less administration. A VM gives you a persistent disk, a chosen operating system and the ability to sign in and look around. A container service gives you less of that, and in return the provider patches the host, replaces failed machines and, for some services, scales for you. Write both sides down, because the person who signs off the change should know what stops being possible: signing in to the host, keeping files on a local disk, and an instant first response after the app has been idle.

Check other constraints early: regional availability, compliance requirements and the effort to change the application. An app that keeps files on its local disk must first move that data to storage, or it will lose it on the first restart.

### Proving the choice

Record the decision in a short comparison in the ticket, as in the example below, and test before you switch traffic. A container app that shows `Succeeded` and answers a request over HTTPS is ready. Keep the old VM until the new service has been tested properly, so you can go back. A sensible order is to deploy the container service next to the VM, send a small share of real or test traffic to it, watch the logs and the response times for a day, and only then change the address that customers use. If something is wrong, you change the address back and the VM is still there. After a few quiet days, stop the VM first, so you can start it again if needed, and delete it only once nobody has asked for it.

### In practice

- Write the decision down as a short comparison in your notes:

```text
Workload:       shop-api, 0.5 vCPU, 1 GB, about 4 hours of real traffic a day
Current:        1 VM (Standard_B2s), runs 24 hours, patched by us
Option A:       Container Apps, scale 0-3, HTTPS included, no OS patching
Option B:       ACI, 1 container, always on, HTTPS and scaling are extra work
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

The state should read `Succeeded`, and the `curl` response should start with `HTTP/2 200`.

### Common mistakes
- Picking AKS because it is popular, not because the job needs it.
- Comparing cost using a guess instead of the pricing calculator and the real usage pattern.
- Forgetting the cost of the registry, logs and the container environment when comparing with a VM.
- Moving an app that keeps local files without first moving that data to storage.
- Deleting the old VM before the container has been tested over HTTPS.

### Key ideas
- Ask how many services, whether HTTPS is needed, how load varies, what the team knows and how much to operate.
- ACI for jobs and tests, Container Apps as the default for apps and APIs, AKS for many services or Kubernetes needs, a VM when not containerised.
- Compare cost from real usage with the pricing calculator, and include registry and logs.
- State what you give up, test the new service, and keep the old one until it works.

### Key terms
- **Orchestrator**: software that decides where containers run and keeps them healthy.
- **Cold start**: the delay when a container starts from zero replicas to answer a request.
- **Fargate**: AWS compute for containers that need no servers to manage.
- **Pricing calculator**: the provider's tool for estimating the cost of a design.

# Module 25: App Services and Serverless

Running a web app on a VM means you also run the operating system: patching, runtime updates, scaling and certificates all land on you. Managed app services and serverless functions move more of that work to the provider, so you deploy code and the platform runs it. This module covers Azure App Service, deployment slots, Azure Functions and AWS Lambda, how triggers and pricing differ from VMs, and how to choose between VMs, containers and serverless.

## Lesson 1: Platform as a service for web apps

Platform as a service (PaaS) means the provider manages the servers, the operating system and the web runtime, and you manage the application and its settings. In Azure the main PaaS service for web apps is App Service.

### Key ideas
- In the shared responsibility model (Module 2), PaaS moves the line up. Compared with a VM, the provider now patches the operating system, the web server and the runtime. You still own your code, its configuration, identities and data.
- An **App Service plan** is the set of compute that runs your apps. It fixes the region, the operating system (Windows or Linux), the pricing tier, the VM size and the number of instances.
- An **App Service app** (a web app, API app or function app) runs on a plan. Several apps can share one plan and share its CPU and memory.
- You pay for the **plan**, by the second, whether it holds one app or ten, and whether it is busy or idle. The apps on it add no separate charge.
- The tier decides the features. Free and Shared are for testing and run on shared compute with daily CPU quotas. Basic, Standard, Premium and Isolated run on dedicated instances. Autoscale and deployment slots start at Standard. Check Microsoft's App Service pricing page for the current tiers and prices.
- Each app gets a name that is unique across Azure and a default address, `<app-name>.azurewebsites.net`, with HTTPS already working on it.
- You pick a runtime stack, such as .NET, Java, Node.js, Python or PHP, and the platform supplies it. You can also run a custom container on App Service (Module 24).
- AWS has the same idea in **AWS Elastic Beanstalk**: you upload code and it creates and manages the EC2 instances, load balancer and Auto Scaling group for you. Unlike App Service, you can still see and reach the resources it creates.

### In practice
- Create a resource group, a Linux plan and a web app with the Azure CLI. List the valid runtime names first, because they change over time:

```bash
az webapp list-runtimes --os-type linux
az group create --name rg-intranet --location westeurope
az appservice plan create --name plan-intranet --resource-group rg-intranet --sku S1 --is-linux
az webapp create --name contoso-intranet-001 --resource-group rg-intranet --plan plan-intranet --runtime "<runtime from the list>"
```

- Deploy a zip of your built site and open it:

```bash
az webapp deploy --resource-group rg-intranet --name contoso-intranet-001 --src-path site.zip --type zip
az webapp browse --resource-group rg-intranet --name contoso-intranet-001
```

- Force HTTPS and use PowerShell if you prefer it:

```powershell
az webapp update --resource-group rg-intranet --name contoso-intranet-001 --https-only true
Get-AzWebApp -ResourceGroupName rg-intranet -Name contoso-intranet-001 | Select-Object Name, State, DefaultHostName
```

- Tag the plan and app with an owner and cost centre (Module 7) so the plan's cost can be traced.

### Common mistakes
- Leaving a Standard or Premium plan running for an app nobody uses. The plan bills even when the app is idle.
- Putting a test app on a production plan, so a CPU spike in the test app slows production.
- Picking the Free tier for a real site: it has CPU quotas and no custom domain with HTTPS.
- Assuming "managed" means "no work": scaling, monitoring, access control and your own code's security are still yours.

### Key terms
- **PaaS:** a service where the provider runs the platform and you run the application.
- **App Service plan:** the compute, region, OS and tier that one or more apps run on, and the unit that is billed.
- **Runtime stack:** the language platform an app runs on, such as Node.js or .NET.
- **Elastic Beanstalk:** AWS's service that deploys and manages web app infrastructure from uploaded code.

## Lesson 2: Deployment slots and settings

Updating a live site by overwriting its files risks downtime and broken pages. Deployment slots let you deploy to a copy, test it, then swap it into production.

### Key ideas
- A **deployment slot** is a live copy of your app with its own hostname, such as `contoso-intranet-001-staging.azurewebsites.net`. The original is the **production** slot.
- Slots need the Standard tier or higher. They run on the same plan as the app, so they share its compute: heavy load testing in a slot slows production.
- A **swap** exchanges the two slots' routing. Azure first warms up the slot's instances, then redirects traffic, so users do not hit a cold app. A failed deployment is undone by swapping back.
- Settings are **app settings** (environment variables) and **connection strings**. By default they move with the code in a swap.
- A setting marked as a **slot setting** (sometimes called sticky) stays with its slot and does not swap. Use this for values that belong to the environment, such as the database connection string or the "this is staging" flag, so staging never writes to the production database after a swap.
- Keep secrets out of code. Store them in app settings, or better in Azure Key Vault referenced from the setting, and use a managed identity (Module 14) to read them.
- A **custom domain** needs a DNS record you control. A subdomain uses a CNAME to the app's default hostname, plus a TXT record named `asuid.<subdomain>` that proves you own it. A root domain uses an A record plus the TXT record.
- A free **App Service managed certificate** can secure a custom subdomain on Basic and higher tiers. Alternatively, import a certificate you bought or store one in Key Vault. A certificate is then **bound** to the hostname.
- Elastic Beanstalk achieves a similar result with **blue/green deployments**: you create a second environment and swap the environment URLs.

### In practice
- Create a staging slot, mark the database setting as sticky, and deploy to staging:

```bash
az webapp deployment slot create --resource-group rg-intranet --name contoso-intranet-001 --slot staging
az webapp config appsettings set --resource-group rg-intranet --name contoso-intranet-001 --slot staging --slot-settings DB_NAME=intranet-staging
az webapp deploy --resource-group rg-intranet --name contoso-intranet-001 --slot staging --src-path site.zip --type zip
```

- Test `https://contoso-intranet-001-staging.azurewebsites.net`, then swap it into production:

```bash
az webapp deployment slot swap --resource-group rg-intranet --name contoso-intranet-001 --slot staging --target-slot production
```

- Add a custom domain and a managed certificate after the DNS records exist:

```bash
az webapp config hostname add --resource-group rg-intranet --webapp-name contoso-intranet-001 --hostname intranet.contoso.example
az webapp config ssl create --resource-group rg-intranet --name contoso-intranet-001 --hostname intranet.contoso.example
```

- Bind the certificate with `az webapp config ssl bind`, using the thumbprint the previous command returns and `--ssl-type SNI`.

### Common mistakes
- Forgetting to mark environment-specific settings as slot settings, so a swap points production at the staging database.
- Testing only in staging and never checking production right after the swap.
- Trying to create a slot on a Basic plan, which does not support them.
- Adding the custom domain before the DNS records exist, so validation fails.
- Leaving old slots running, which uses plan capacity without adding value.

### Key terms
- **Deployment slot:** a separate live instance of an app, with its own hostname, that can be swapped with production.
- **Swap:** exchanging which slot receives production traffic.
- **Slot setting:** a setting that stays with its slot during a swap.
- **Managed certificate:** a free certificate that App Service issues and renews for a custom domain.

## Lesson 3: Serverless functions

Some code does one small job when something happens: resize an uploaded image, process a message, run a nightly clean-up. Serverless functions run that code without you sizing or keeping a server.

### Key ideas
- "Serverless" does not mean no servers. It means you do not manage them: the provider allocates compute when your code needs to run, scales it and bills for the use.
- **Azure Functions** runs small pieces of code, each a **function**, grouped in a **function app** that is deployed and scaled as one unit. Languages include C#, JavaScript, TypeScript, Python, Java and PowerShell.
- **AWS Lambda** is the AWS equivalent. You upload code or a container image, choose memory, and Lambda runs it on demand. A single run has a time limit of 15 minutes.
- A function is **stateless**: do not rely on memory or local files surviving between runs. Keep state in storage or a database.
- A function app needs a **storage account** for its own bookkeeping, so it appears in your resource list and your bill.
- Functions are for short, event-driven work. Long-running jobs, jobs that need a fixed hostname and port, and steady high-volume services are usually a better fit for containers or App Service.
- Scaling is automatic. When many events arrive, the platform runs many copies in parallel, up to plan limits you can set to protect a downstream database.
- A function that has been idle may take extra time on its next run while the platform starts it. This is a **cold start**. It matters for user-facing APIs and rarely for background jobs.
- A function should have a managed identity (Module 14) to reach storage and databases without secrets in its settings.

### In practice
- Create a function app on the Consumption-style plan with a storage account, using the CLI. The runtime and version values depend on your language:

```bash
az storage account create --name stfuncintranet001 --resource-group rg-intranet --sku Standard_LRS
az functionapp create --name func-intranet-001 --resource-group rg-intranet --storage-account stfuncintranet001 --consumption-plan-location westeurope --runtime node --functions-version 4
```

- A minimal HTTP-triggered function in Node.js (v4 programming model):

```javascript
const { app } = require('@azure/functions');

app.http('hello', {
  methods: ['GET'],
  authLevel: 'function',
  handler: async (request, context) => {
    const name = request.query.get('name') || 'world';
    return { body: `Hello, ${name}` };
  },
});
```

- For AWS, a Lambda function can be created from a zip with `aws lambda create-function` and tested with `aws lambda invoke`.
- Open **Monitor** or **Log stream** on the function app, run the function and read the log line for the invocation. Add Application Insights for production use.

### Common mistakes
- Storing data in a function's local disk or memory and expecting it on the next run.
- Using the Anonymous auth level on a function that should be protected.
- Putting a very long job into a function with a short time limit.
- Letting a function scale freely against a database that can only handle a few connections.
- Forgetting that every function app needs a storage account and that the account's access should be secured.

### Key terms
- **Serverless:** compute that is allocated on demand and billed by use, with no server for you to manage.
- **Function app:** an Azure resource that hosts one or more functions and scales them together.
- **Lambda:** AWS's serverless function service.
- **Cold start:** the extra delay when a platform starts a function that has been idle.

## Lesson 4: Triggers and pricing models

A function does nothing until something starts it. Understanding triggers, bindings and the way you are billed lets you design cheap, reliable event-driven work.

### Key ideas
- A **trigger** is the event that starts a function. Every Azure function has exactly one. Common triggers are HTTP request, timer, a message on a Storage queue or Service Bus queue, a new blob, an Event Grid or Event Hubs event, and a Cosmos DB change.
- A **binding** is a declared connection to data that the platform reads for you (an **input binding**) or writes for you (an **output binding**). A function can have several. Bindings replace connection code, such as writing a queue message with one line.
- The **timer trigger** uses an NCRONTAB expression with six fields: second, minute, hour, day, month and day of week. `0 0 2 * * *` runs at 02:00 every day, in UTC unless you set a time zone setting.
- In AWS, triggers are called **event sources**: API Gateway, S3, SQS, EventBridge and others invoke a Lambda function. Code in Lambda calls the AWS SDK for what Azure bindings do.
- Hosting plans change the cost and behavior of Azure Functions. The **Consumption** plan scales to zero and bills per execution and for the memory and time each execution uses. **Flex Consumption** is a newer pay-per-use plan with more control over scaling and networking. The **Premium** plan keeps pre-warmed instances to avoid cold starts and bills for the instances. A **Dedicated** plan runs functions on an App Service plan you already pay for.
- Lambda bills per request plus duration in GB-seconds, where memory is part of the price. More memory also gives more CPU, so a larger setting can finish faster and sometimes cost less.
- Both clouds include a monthly free grant of executions on pay-per-use plans. Read the current numbers on the pricing page rather than relying on a figure from a lesson.
- Pay-per-use is cheap for spiky or rare work and can cost more than a small VM for constant heavy load. Estimate with the pricing calculators and Module 8's approach.
- Retries are common: queue triggers re-run a failed message. Write functions to be **idempotent**, so running one twice has the same result as once.

### In practice
- A timer-triggered function that runs nightly, in the same Node.js model as before:

```javascript
app.timer('nightlyCleanup', {
  schedule: '0 0 2 * * *',
  handler: async (timer, context) => {
    context.log('Nightly clean-up started');
  },
});
```

- Check which plan a function app uses and then compare costs:

```bash
az functionapp show --resource-group rg-intranet --name func-intranet-001 --query "{kind:kind, state:state}"
```

- Compare for a job that runs 100,000 times a month for under a second each: estimate the pay-per-use cost in the Azure pricing calculator, then the cost of the smallest always-on App Service plan. Write down which is cheaper and at what volume the answer flips.
- Add an alert on failed executions in Azure Monitor so retries and poison messages do not go unnoticed.

### Common mistakes
- Assuming serverless is always cheaper. Steady heavy use can cost more than a fixed plan.
- Writing a function that is not idempotent, then seeing duplicate orders or emails after a retry.
- Reading the cron expression as five fields when Azure uses six.
- Choosing Consumption for an API that cannot tolerate cold starts.
- Using the pricing from a blog post. Plans and prices change; check the provider's page.

### Key terms
- **Trigger:** the event that starts a function.
- **Binding:** a declared input or output connection that the platform handles for a function.
- **NCRONTAB:** the six-field schedule format Azure Functions timers use.
- **Idempotent:** safe to run more than once with the same result.

## Lesson 5: Choosing between VMs, containers and serverless

You now have four ways to run code in the cloud. The skill is picking the smallest amount of management that still meets the requirement.

### Key ideas
- From most to least management by you: **VMs** (IaaS, Modules 18 to 23), **containers** (Module 24), **PaaS web apps** (App Service, Elastic Beanstalk) and **serverless functions**.
- Choose a **VM** when you need control of the operating system, installed software that does not fit a platform, a lift and shift of an existing server, or a special driver or kernel setting.
- Choose **containers** when you want portability, many small services, a consistent build from laptop to cloud, or you already use container tooling.
- Choose **App Service or Beanstalk** for standard web apps and APIs where you only want to deploy code and not patch servers.
- Choose **functions** for short event-driven tasks, spiky or low traffic, and glue between services.
- Each step up the ladder cuts the work you own, but also what you can change. A PaaS app cannot have a custom kernel module or an arbitrary background installer.
- Lock-in rises as you use provider-specific triggers and bindings. Containers and standard web frameworks move more easily between clouds.
- Questions to ask: What does the app need from the OS? How does its load vary? How long does a request run? Who will patch it? What does it cost at the expected volume? What does the team already know?
- It is normal to mix them: a site on App Service, a function that processes uploads, a VM for a legacy database.
- Document the decision with the reasons so the next admin understands it.

### In practice
- Make a short decision table for the intranet ticket, one row per option (VM, container, App Service, function), with columns for patching effort, scaling, cost at current traffic and what you give up.
- For the intranet: it is a standard web app, used in office hours, with a patching problem. App Service fits. A function would not suit it, and a container adds work the team does not need.
- Move the next candidate by checking runtime support: `az webapp list-runtimes` shows whether App Service supports the stack, and a missing runtime points to a container instead.
- Record the plan size, the slot arrangement, the domain and the certificate in the ticket as the handover note.
- Review cost after one month with Cost Management (Module 8) and resize the plan if it is much larger than the load.

### Common mistakes
- Choosing serverless because it is fashionable for a workload that runs constantly.
- Staying on VMs for a standard web app because "that is how we have always done it", and keeping the patching burden.
- Moving to PaaS without checking that the app runs without a local file system or admin access.
- Ignoring the exit cost of heavy use of provider-specific triggers.
- Making the decision without the application owner's input on runtime and load.

### Key terms
- **IaaS:** infrastructure as a service, such as VMs, where you manage the operating system.
- **Lift and shift:** moving an existing workload to the cloud with few changes.
- **Vendor lock-in:** the difficulty of moving away from a provider's specific services.
- **Decision record:** a short written note of what was chosen and why.

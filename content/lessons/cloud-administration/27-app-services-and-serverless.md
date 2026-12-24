# Module 27: App Services and Serverless

Running a web app on a VM means you also run the operating system: patching, runtime updates, scaling and certificates all land on you. Managed app services and serverless functions move more of that work to the provider, so you deploy code and the platform runs it. This module covers Azure App Service, deployment slots, Azure Functions and AWS Lambda, how triggers and pricing differ from VMs, and how to choose between VMs, containers and serverless.

## Lesson 1: Platform as a service for web apps

Picture the Contoso company intranet: a small web application that shows staff news, a phone directory and leave forms. Today it runs on a Windows Server VM that a colleague built three years ago. Every month someone has to patch that VM, update the web server and the language runtime, renew the certificate and wonder whether the machine can cope on the day payslips go out. Platform as a service (PaaS) is the part of the cloud that takes this routine work away. By the end of this lesson you should be able to explain what PaaS changes compared with a VM, describe what an App Service plan and an app are, work out what you are billed for, and create and deploy a simple web app.

### What moves to the provider

In Module 2 you saw the shared responsibility model: the provider looks after the layers at the bottom of the stack and you look after the layers at the top. With a VM (infrastructure as a service, IaaS), the dividing line sits just above the hypervisor, so you own the operating system and everything on it. With PaaS the line moves up. The provider now runs the servers, patches the operating system, runs the web server and keeps the language runtime current. You supply your code and its settings. You still own what the app does and who may use it: access control, secrets, data, and the security of your own code. "Managed" never means "nobody has to think about it"; it means the boring layers are not yours.

In Azure, the main PaaS service for web apps is **Azure App Service**. It hosts websites, web APIs and mobile back ends written in .NET, Java, Node.js, Python or PHP, and can also run a container you built (Module 24).

### Two objects: the plan and the app

App Service uses two objects, and confusing them is the commonest early mistake. The **App Service plan** is the compute. It decides the region, the operating system (Windows or Linux), the VM size, how many instances run, and the **pricing tier**. An **app** is your actual web application, and it always runs inside a plan. Think of the plan as a rented building and the apps as tenants: several apps can share one plan, and they share its CPU and memory. If the intranet and a small test site share one plan, a busy moment in the test site can slow the intranet.

The plan is also what you are billed for. In the dedicated tiers (Basic and above) you pay for each VM instance in the plan for as long as the plan exists, whether it holds one app or eight, and whether those apps are busy or idle. Microsoft's documentation says you are not charged extra for features such as custom domains, TLS/SSL certificates, deployment slots and backups, so adding a second app to an existing plan costs nothing more, provided the plan has the capacity. There are a few exceptions: an App Service domain or an App Service certificate bought through Azure is billed when you buy it and each year when it renews, and an IP-based TLS binding carries an hourly charge (the SNI bindings used in lesson 2 are free). The same fact has a sting: a plan left running for an app nobody uses keeps billing. In the Shared tier the billing is different again, because each app is charged for its CPU quota, and the Free tier is not charged at all.

### Tiers decide features

The tier you choose decides which features you get. **Free** and **Shared** run your app on a VM that other customers' apps also use. Each app receives a quota of CPU minutes, and the app cannot scale out. They suit experiments. **Basic**, **Standard** and the **Premium** families (Premium, PremiumV2, PremiumV3 and PremiumV4) run on VMs dedicated to your plan, and only the apps in your own plan share them. **Isolated** (IsolatedV2) goes further and runs dedicated VMs in a dedicated virtual network, which gives network isolation on top of compute isolation. Features also depend on tier: Azure Monitor autoscale needs Standard or higher, deployment slots start at Standard (Standard allows five), custom domains need a paid tier, and Basic is the first tier with virtual network integration (lesson 6). Which tiers you can choose also depends on the operating system and region. You can scale a plan up or down by changing its tier, so it is normal to start in a low tier and move up when you need a feature. Tier names and prices change, so check Microsoft's App Service pricing page before you decide.

### The app, its address and its runtime

When you create an app you give it a name that must be unique across all of Azure, because it becomes part of the default address `<app-name>.azurewebsites.net`. That address already has a working HTTPS certificate, so a new app is reachable securely at once. You also choose a **runtime stack**, the language platform the app runs on, such as a Node.js, .NET or Python version. The platform installs and updates it. If your application needs something the stacks do not offer, such as a special operating-system package, you can package it as a container image and run that on App Service instead.

### Deploying code

Once the app exists you deploy to it. The simplest way is a zip deployment: you build the site, zip the output and push it with one command. Larger teams connect the app to a source repository or a pipeline (Module 52) so that each merge deploys automatically. Either way the platform stores the files and starts the app on the runtime. After a deployment you should open the site and check that it responds, because a successful upload does not prove the app started correctly, and the logs on the app's page are where you look when it did not. Lesson 2 shows how to deploy without interrupting users.

### The AWS equivalent: Elastic Beanstalk

AWS expresses the same idea in **AWS Elastic Beanstalk**. You upload code and Beanstalk creates and manages the EC2 instances, the load balancer and the Auto Scaling group behind it. The difference is visibility: in Beanstalk you can see and reach the underlying resources, for example to log in to an instance or change the load balancer, while in App Service the VMs are hidden from you. That makes Beanstalk more flexible and also leaves you more to look after. Everything in this module about plans, slots and settings has a close counterpart there, and the ideas carry over even where the command names differ.

### In practice

Create a resource group, a Linux plan and a web app for the intranet. List the valid runtime names first, because they change over time:

```bash
az webapp list-runtimes --os-type linux
az group create --name rg-intranet --location westeurope
az appservice plan create --name plan-intranet --resource-group rg-intranet --sku S1 --is-linux
az webapp create --name contoso-intranet-001 --resource-group rg-intranet --plan plan-intranet --runtime "<runtime from the list>"
```

`--sku S1` picks the Standard tier, size 1. The `--is-linux` flag makes a Linux plan, and the web app inherits that. The runtime must be copied exactly from the list the first command prints. If creation fails with a name error, the app name is already taken somewhere in Azure, so change it.

Deploy a zip of your built site and open it in the browser:

```bash
az webapp deploy --resource-group rg-intranet --name contoso-intranet-001 --src-path site.zip --type zip
az webapp browse --resource-group rg-intranet --name contoso-intranet-001
```

Force HTTPS so that plain HTTP requests are redirected. The PowerShell line then shows the app's state and default host name:

```powershell
az webapp update --resource-group rg-intranet --name contoso-intranet-001 --https-only true
Get-AzWebApp -ResourceGroupName rg-intranet -Name contoso-intranet-001 | Select-Object Name, State, DefaultHostName
```

A healthy app reports `State` as `Running`. Finally, tag the plan and app with an owner and cost centre (Module 7) so the plan's cost can be traced to a team.

### Common mistakes

- Leaving a Standard or Premium plan running for an app nobody uses. The plan bills even when the app is idle.
- Putting a test app on a production plan, so a CPU spike in the test app slows production.
- Picking the Free tier for a real site: it has CPU quotas and cannot scale out.
- Assuming "managed" means "no work": scaling, monitoring, access control and your own code's security are still yours.

### Key ideas

- PaaS moves the provider's side of the shared responsibility line up: it patches the OS, web server and runtime, and you own the code, settings, identities and data.
- The App Service plan is the compute and the billing unit. Apps run inside a plan and share its resources.
- The tier decides features: slots and autoscale start at Standard, and Free and Shared are for testing.
- Every app gets a unique name, a default `azurewebsites.net` address with HTTPS, and a runtime stack the platform supplies.
- Elastic Beanstalk is the AWS counterpart, with its resources visible to you.

### Key terms

- **PaaS:** a service where the provider runs the platform and you run the application.
- **App Service plan:** the compute, region, OS and tier that one or more apps run on, and the unit that is billed.
- **Runtime stack:** the language platform an app runs on, such as Node.js or .NET.
- **Elastic Beanstalk:** AWS's service that deploys and manages web app infrastructure from uploaded code.

## Lesson 2: Deployment slots and settings

The intranet is live, and tomorrow there is a new version to release. If you overwrite the files on the running app, visitors may load a half-copied site, the app restarts cold and the first requests are slow, and if the new version is broken you have to scramble to put the old one back. Deployment slots solve this by letting you deploy to a second, private copy, test it, and then swap it into production in one step. This lesson explains slots, what moves in a swap and what does not, how to keep secrets out of code, and how to put a custom domain and certificate on the app.

### What a slot is

A **deployment slot** is a complete live copy of your app with its own host name, running on the same plan. The original is the **production** slot, and a slot named `staging` gets the address `contoso-intranet-001-staging.azurewebsites.net`. You deploy the new version to staging, open that address and check the site in private. Slots need the Standard tier or higher, and the number you may create depends on the tier: Standard supports five, and the limits for the other tiers are on Microsoft's App Service limits page. The site name can be at most 40 characters and the slot name at most 19, so a long app name limits what you can call a slot. A new slot starts empty, even if you copy its settings from another slot. Microsoft does not charge extra for slots, but a slot runs on the same VM instances as production, so heavy testing in staging uses CPU and memory that production needs.

### What happens during a swap

A **swap** exchanges which slot receives the production address. It is not a file copy. All the preparation happens on the source slot (staging), while the target (production) stays online. App Service first applies the target slot's slot-specific settings to every staging instance, which restarts them, and waits for each to finish restarting. If an instance fails to restart, the swap undoes its changes and stops. Next it warms the app up: it sends an HTTP request to the application's root address (`/`) on each instance and treats any HTTP response as success. Only when every instance is ready does it switch the routing rules. Visitors keep being served by the old version until that moment and then move to the new one with no cold start. Your previous production version now sits in the staging slot, and its instances are recycled as the last step, so a long-running job in the old version is abandoned. Write code that tolerates being stopped.

That last fact gives you the fastest rollback in cloud administration: if the new release misbehaves, swap again, and the old version returns within moments. Where an app needs more than a hit on `/` to warm up, you can set the app setting `WEBSITE_SWAP_WARMUP_PING_PATH` to another path, or use a **swap with preview**, which applies the settings, pauses so you can test the staging slot with production's settings, and then completes or cancels on your command. Swap with preview cannot be used while App Service authentication is enabled in one of the slots.

### Which settings move and which stay

A swap carries some configuration with the code and leaves other configuration behind. Language framework versions, the 32-bit or 64-bit choice, WebSockets, app settings, connection strings and mounted storage accounts move with the swap by default. Custom domain names, private certificates and TLS settings, protocol settings such as HTTPS only and the minimum TLS version, scale settings, IP restrictions, Always On, diagnostic log settings, CORS, managed identities and virtual network integration stay with the slot. Microsoft publishes the full lists on its "Set up staging environments" page, so check it before relying on a particular setting.

The first group is where the danger lies. **App settings** are named values the platform gives to your app as environment variables, such as the name of the database. If the staging slot's database name travels with the code into production, the live intranet suddenly reads and writes the test database. The fix is a **slot setting**, sometimes called a sticky setting: a setting you mark as belonging to the slot rather than the code. It stays where it is during a swap. Mark every value that belongs to the environment, such as database names, connection strings and a flag that says "this is staging", as slot settings.

### Keeping secrets out of code

Never put passwords or keys in the code you deploy, because code is copied, stored in repositories and shared. Put them in app settings, which the platform stores encrypted and presents to the app at run time. Better still, store the secret in Azure Key Vault and make the app setting a reference to it, and give the app a managed identity (Module 14) with permission to read the vault. Then the real secret never appears in the app's configuration at all, and rotating it needs no redeployment.

### Custom domains and certificates

The default `azurewebsites.net` name is fine for testing, but staff expect `intranet.contoso.example`. For that you add a custom domain, which needs a paid plan tier (not Free) and DNS records you control in a public DNS zone. For a subdomain you create a **CNAME** record that points the name to the app's default host name, and a **TXT** record named `asuid.<subdomain>` containing a domain verification ID. For a root domain such as `contoso.example`, use an **A** record to the app's IP address together with a TXT record named `asuid`. The portal's Add custom domain dialog shows the exact values. Microsoft says the TXT record is not strictly required but strongly recommended, because it stops another App Service app from claiming your name in a subdomain takeover. Create the records first and add the domain to the app afterwards, because App Service checks them at that moment. The address of the app can change, which is one reason a CNAME is preferred over an A record for subdomains.

HTTPS for a custom name needs a certificate. App Service can issue a free **managed certificate** and renew it automatically, available from the Basic tier upward, once the domain is mapped to the app. It has limits: no wildcard names, it cannot be exported, and for a subdomain the CNAME must point directly at `<app-name>.azurewebsites.net` (an intermediate CNAME blocks issuing and renewal). For a root domain, the app must be reachable from the internet and have no IP restrictions, because issuing and renewal need to reach it. You can also import a certificate you bought, upload your own `.pfx` file, or import one kept in Key Vault. The certificate is then **bound** to the host name so the platform presents it to visitors. A certificate imported from Key Vault is synchronised again within 24 hours of a renewal. Elastic Beanstalk has the same safe-release idea in **blue/green deployments**: clone or create a second environment, deploy the new version to it, test it, then use Swap environment URLs, which swaps the CNAME records of the two environments. Keep the old environment until DNS caches have expired, because resolvers do not always honour the record's time to live.

### In practice

Create a staging slot for the intranet, mark the database setting as sticky, and deploy the new build to staging:

```bash
az webapp deployment slot create --resource-group rg-intranet --name contoso-intranet-001 --slot staging
az webapp config appsettings set --resource-group rg-intranet --name contoso-intranet-001 --slot staging --settings DB_NAME=intranet-staging --slot-settings DB_NAME
az webapp deploy --resource-group rg-intranet --name contoso-intranet-001 --slot staging --src-path site.zip --type zip
```

The `--settings` option sets the value and `--slot-settings` names the setting to make sticky. Set the production value of `DB_NAME` on the production slot in the same way. Test `https://contoso-intranet-001-staging.azurewebsites.net`, then swap it into production:

```bash
az webapp deployment slot swap --resource-group rg-intranet --name contoso-intranet-001 --slot staging --target-slot production
```

The target should always be production, so that the preparation work happens on the staging side. Check the production address immediately after the swap. If anything is wrong, run the same command again to go back. To preview first, add `--action preview`, test, and then finish with `--action swap` or cancel with `--action reset`.

Add a custom domain and a managed certificate after the DNS records exist:

```bash
az webapp config hostname add --resource-group rg-intranet --webapp-name contoso-intranet-001 --hostname intranet.contoso.example
az webapp config ssl create --resource-group rg-intranet --name contoso-intranet-001 --hostname intranet.contoso.example
```

The portal's Custom domains page does the same in one dialog and can create the managed certificate for you.

Finish by binding the certificate with `az webapp config ssl bind`, passing the thumbprint the previous command returned and `--ssl-type SNI`. SNI lets many names share one address and is the normal choice.

### Common mistakes

- Forgetting to mark environment-specific settings as slot settings, so a swap points production at the staging database.
- Testing only in staging and never checking production right after the swap.
- Trying to create a slot on a Basic plan, which does not support them.
- Adding the custom domain before the DNS records exist, so validation fails.
- Leaving old slots running, which uses plan capacity without adding value.

### Key ideas

- A slot is a live copy of the app with its own address, on the same plan. Slots need Standard or higher.
- A swap warms up the staging instances first, then switches routing, so users see no downtime. Swapping again is the rollback.
- Code-related settings swap. Domain names, private certificates, protocol, scale and identity settings stay. Slot settings keep environment values in place.
- Keep secrets out of code: use app settings, preferably Key Vault references with a managed identity.
- A custom subdomain needs a CNAME and an `asuid` TXT record, then a certificate bound to the name.

### Key terms

- **Deployment slot:** a separate live instance of an app, with its own hostname, that can be swapped with production.
- **Swap:** exchanging which slot receives production traffic.
- **Slot setting:** a setting that stays with its slot during a swap.
- **Managed certificate:** a free certificate that App Service issues and renews for a custom domain.

## Lesson 3: Serverless functions

Not everything is a website. A lot of useful work is small and happens only when something else happens: a payslip PDF is uploaded and needs a thumbnail, a message arrives and must be recorded, a clean-up must run at 2 a.m. Putting each of these on its own always-on server would waste money for a program that runs for a few seconds a day. Serverless functions are built for this kind of work. By the end of this lesson you should be able to explain what serverless means, describe how Azure Functions and AWS Lambda are organised, state the rules a function must follow, and create and test a simple function.

### What serverless really means

"Serverless" does not mean there are no servers. It means you never choose, patch or watch one. You hand the platform a piece of code. When something needs the code to run, the platform finds compute, starts it, runs the code, and releases the compute when the code is done. You are billed for the work done, not for the time a machine sits waiting. In the shared responsibility model this is the furthest step up from a VM: you own only the code, its settings and the data it touches.

### How Azure Functions is organised

In Azure, one piece of code is a **function**. A function belongs to a **function app**, which is the unit that you create, deploy and scale: all the functions inside one function app run together in the same place and share its settings. The languages include C#, JavaScript, TypeScript, Python, Java and PowerShell.

A function app also needs a **storage account**. The platform uses it for its own bookkeeping, such as keeping track of which events it has handled and where the code is stored. That is why a new function app drags a storage account into your resource list and onto your bill, and why that account's access should be locked down like any other.

### The AWS equivalent: Lambda

**AWS Lambda** follows the same model. You upload code, as a zip file or a container image, choose how much memory it gets, and Lambda runs it on demand. A single invocation may run for at most 30 minutes (1,800 seconds) at the time of writing, and the memory setting runs from 128 MB to 10,240 MB. Check the Lambda quotas page, because limits like these change. You attach the function to an event source, which lesson 4 covers. Lambda bills by memory and time, and CPU power is allocated in proportion to memory, so the memory setting is also a cost and speed setting. If your team already works on AWS, almost everything in this lesson applies unchanged: the code is stateless, short and event-driven, and it scales by itself. Only the names of the settings differ.

### Rules a function must obey

Serverless asks you to write code with some discipline. A function is **stateless**: the platform may run your next invocation on a different machine, so memory and local files from the last run may be gone. Anything that must last, such as an order, a counter or an uploaded file, belongs in storage or a database. A function should be **short**: it is meant for quick, event-driven work, and each plan sets a limit on how long one run may last. In Azure Functions the default is 30 minutes on Flex Consumption, Premium and Dedicated plans (Dedicated needs Always On) and 5 minutes, with a 10 minute maximum, on the legacy Consumption plan. An HTTP-triggered function must also respond within 230 seconds whatever the plan, because the load balancer in front of it gives up then. A job that runs for hours, needs a fixed host name and open port, or serves steady heavy traffic is usually better placed in a container or on App Service.

Functions **scale automatically**. If a thousand messages arrive at once, the platform runs many copies in parallel. That is a strength and a hazard: a database that can handle fifty connections will fail if five hundred copies of your function connect at the same time. Both platforms let you cap the number of parallel copies to protect what sits behind them.

Finally, there is the **cold start**. When a function has been idle, the platform may have released its compute, and the next request has to wait while a new instance starts and loads your code. For a nightly job nobody notices a delay of a second or two, but a person waiting for a web page does. Lesson 6 shows the plan choices that reduce it.

### Giving a function access safely

A function usually needs to read from a queue or write to storage or a database. Do not paste keys into its settings. Give the function app a managed identity (Module 14) and grant that identity only the role it needs, such as Storage Blob Data Contributor on one container. The same rule applies on AWS: give the function an IAM role with a narrow policy. Doing this also makes the audit trail useful, because the logs name the function's own identity rather than a shared key that many programs use, so when something touches data you can say exactly which function did it.

### In practice

Create a function app for the intranet's back-office jobs. Microsoft now recommends the **Flex Consumption** plan for new serverless function apps and marks the older Consumption plan as legacy, so use it here. The runtime values depend on your language:

```bash
az storage account create --name stfuncintranet001 --resource-group rg-intranet --sku Standard_LRS
az functionapp create --name func-intranet-001 --resource-group rg-intranet --storage-account stfuncintranet001 --flexconsumption-location westeurope --runtime node --runtime-version 22
```

The first command makes the storage account that every function app needs. The second creates the function app on Flex Consumption in the stated region. Not every region supports Flex Consumption, so list them with `az functionapp list-flexconsumption-locations`, and pick a runtime version that Functions currently supports. Flex Consumption runs on Linux only. A minimal HTTP-triggered function in Node.js (the v4 programming model) looks like this:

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

`app.http` registers a function named `hello` that answers GET requests. `authLevel: 'function'` means callers must send a function key, so the endpoint is not open to everyone. The handler reads a `name` query value and returns a greeting. Call it with `?name=Ada` and you should receive `Hello, Ada`.

For AWS, a Lambda function can be created from a zip with `aws lambda create-function` and tested with `aws lambda invoke`. Whichever cloud you use, open the log stream or Monitor page of the function, run the function and find the log line for that invocation. Add Application Insights before a function goes into production, so you can see failures later.

### Common mistakes

- Storing data in a function's local disk or memory and expecting it on the next run.
- Using the Anonymous auth level on a function that should be protected.
- Putting a very long job into a function with a short time limit.
- Letting a function scale freely against a database that can only handle a few connections.
- Forgetting that every function app needs a storage account and that the account's access should be secured.

### Key ideas

- Serverless means the provider allocates and bills compute per use, and you never manage a server.
- Azure Functions groups functions into a function app, which also needs a storage account. AWS Lambda is the equivalent, with a maximum run time of 30 minutes per invocation at the time of writing.
- Functions must be stateless and short. Anything that has to last goes into storage or a database.
- Scaling is automatic, so cap parallelism to protect downstream systems.
- Cold starts add delay after idle periods. Managed identities keep secrets out of settings.

### Key terms

- **Serverless:** compute that is allocated on demand and billed by use, with no server for you to manage.
- **Function app:** an Azure resource that hosts one or more functions and scales them together.
- **Lambda:** AWS's serverless function service.
- **Cold start:** the extra delay when a platform starts a function that has been idle.

## Lesson 4: Triggers and pricing models

A function does nothing until something starts it, and what you pay depends on how often that happens. Understanding triggers, bindings and billing lets you design event-driven work that is reliable and cheap, and lets you recognise the cases where serverless would cost more than an ordinary server. By the end of this lesson you should be able to name the common triggers, read a timer schedule, explain what a binding saves you, compare pay-per-use with fixed-cost pricing, and write a function that survives being run twice.

### Triggers: what starts a function

A **trigger** is the event that starts a function. In Azure every function has exactly one trigger. The common ones are an HTTP request, a timer, a message arriving on a Storage queue or Service Bus queue, a new file (blob) in storage, an event from Event Grid or Event Hubs, and a change in a Cosmos DB container. Choose the trigger that matches how the work arrives. A web call needs HTTP. A nightly report needs a timer. Orders placed in a queue by the shop need a queue trigger, which also gives you a buffer: if the function is slow or failing, messages wait safely in the queue.

AWS calls these **event sources**. API Gateway, S3, SQS, EventBridge and others invoke a Lambda function when something happens.

### Timer schedules

A timer trigger needs a schedule written as an **NCRONTAB** expression. It is like a Linux cron expression with an extra field at the start for seconds: `{second} {minute} {hour} {day} {month} {day-of-week}`. The expression `0 0 2 * * *` means "at second 0 of minute 0 of hour 2, every day of every month", so 02:00 each day. A `*` means "every", `*/5` means "every fifth", `9-17` is a range and `1,15` a list. Microsoft's documentation says the five-field form is accepted too, with the seconds field simply left out, so the danger is not an error but a shifted meaning: copy a six-field expression into a tool that reads five fields, or the reverse, and every field moves one place. Count the fields every time. If the expression is invalid, the portal's function test shows a 404, and Application Insights logs the details if it is connected. Times are in UTC unless you set the `WEBSITE_TIME_ZONE` app setting, which Linux apps on Flex Consumption and Consumption do not currently support. When the app scales out to several instances, only one instance runs a timer-triggered function, so a scheduled job does not run twice.

### Bindings: connections you declare

Most functions read or write something other than their trigger. A **binding** is a declared connection to such a resource that the platform manages for you. An **input binding** reads data and hands it to your function. An **output binding** writes what your function returns. A function that processes an uploaded image can have the blob trigger as its input and an output binding that writes a message to a queue, without any code to open connections, authenticate or handle retries. Lambda has no bindings. Code there calls the AWS SDK for what bindings do for Azure.

### Hosting plans and what they cost

In Azure Functions the hosting plan decides how the function scales and how you are billed. Microsoft recommends **Flex Consumption** for new serverless apps. It scales to zero when idle, bills for the number of executions and the memory of the instances while they are actually running functions, and lets you keep a number of **always-ready instances** warm for a fixed extra charge to avoid cold starts. The older **Consumption** plan also bills per execution, time and memory, and Microsoft calls it legacy. The **Premium** plan keeps at least one warm instance running at all times and bills for the cores and memory of its instances, which makes the price predictable. A **Dedicated** plan runs functions on an App Service plan you already pay for, at normal App Service rates. Lesson 6 compares them on networking.

Lambda bills per request plus the duration of each run, measured in GB-seconds, which is memory multiplied by time. More memory also gives more CPU, so a bigger setting can finish sooner and sometimes costs less overall. Both clouds include a monthly free grant on their pay-per-use options. Read the current numbers on the provider's pricing page and never rely on a figure printed in a lesson or blog post.

### When pay-per-use wins and when it loses

Pay-per-use is cheapest for spiky or rare work. A job that runs a few thousand times a month costs almost nothing. At the other extreme, a function busy all day, every day, can cost more than a small always-on server, because you pay for each execution on top of the time. The honest method is the one from Module 8: estimate the monthly executions, their average duration and memory, put them into the pricing calculator, and compare with the fixed price of the smallest alternative. The answer can flip as volume grows, so write down the volume at which it does.

### Retries and idempotence

Event-driven systems retry. If a queue-triggered function throws an error or times out, the message returns to the queue and runs again. For an Azure Storage queue trigger the function runs up to five times for a message, including the first try, and then the message is moved to a queue named `<original-queue-name>-poison` for you to inspect. A timer trigger, by contrast, is not retried: after a failure it simply runs again at the next scheduled time. That means your function can be run twice for the same message. A function that charges a customer or sends an email on every run would then do it twice. The remedy is to make it **idempotent**: running it twice produces the same result as running it once. A common technique is to record the message's ID in a table first and skip it if it has been seen.

### In practice

A timer-triggered function that runs nightly, in the same Node.js model as before:

```javascript
app.timer('nightlyCleanup', {
  schedule: '0 0 2 * * *',
  handler: async (timer, context) => {
    context.log('Nightly clean-up started');
  },
});
```

The schedule is the six-field expression described above, and `context.log` writes a line to the function's log, which is how you confirm it ran. Check which plan a function app uses with:

```bash
az functionapp show --resource-group rg-intranet --name func-intranet-001 --query "{kind:kind, state:state}"
```

The output shows the app's kind and whether it is `Running`. Next, compare costs for a job that runs 100,000 times a month for under a second each. Estimate the pay-per-use cost in the Azure pricing calculator, then the cost of the smallest always-on App Service plan, and write down which is cheaper and at what volume the answer flips. Finally add an alert on failed executions in Azure Monitor, so retries and poison messages do not go unnoticed.

### Common mistakes

- Assuming serverless is always cheaper. Steady heavy use can cost more than a fixed plan.
- Writing a function that is not idempotent, then seeing duplicate orders or emails after a retry.
- Mixing up five-field cron and six-field NCRONTAB expressions, so every field shifts one place.
- Choosing a plan with scale-to-zero for an API that cannot tolerate cold starts.
- Using the pricing from a blog post. Plans and prices change, so check the provider's page.

### Key ideas

- A trigger starts a function: HTTP, timer, queue, blob, event or database change. AWS calls them event sources.
- Timer schedules are NCRONTAB expressions with the seconds field first, in UTC unless configured.
- Bindings declare reads and writes so you do not write connection code.
- Flex Consumption bills per execution and active memory, Premium bills for warm instances, Dedicated uses an App Service plan. Lambda bills per request and GB-second.
- Compare pay-per-use with a fixed plan by volume. Retries are normal, so functions must be idempotent.

### Key terms

- **Trigger:** the event that starts a function.
- **Binding:** a declared input or output connection that the platform handles for a function.
- **NCRONTAB:** the six-field schedule format Azure Functions timers use.
- **Idempotent:** safe to run more than once with the same result.

## Lesson 5: Choosing between VMs, containers and serverless

You now have four ways to run the Contoso intranet in the cloud, and the right one is not the newest or the most fashionable. It is the one that meets the requirements with the least management by you. This lesson gives you a way to compare the options, a set of questions to ask the application's owner, and a worked decision for the intranet. By the end you should be able to recommend a hosting model and explain the reasons in a way that the next administrator can follow.

### A ladder of management

Line the options up from most work to least. At the bottom are **virtual machines** (IaaS, Modules 18 to 23), where you manage the operating system and everything above it. Next come **containers** (Module 24), where you package the app and its dependencies once and run it anywhere a container platform exists. Above them is **PaaS for web apps**, such as App Service and Elastic Beanstalk, where you hand over code and the platform runs it. At the top are **serverless functions**, where you hand over a single function and the platform runs it only when it is needed.

Each step up removes work from your side: less patching, less capacity planning, less to monitor. Each step also removes freedom. A PaaS app cannot load a custom kernel module or run an installer with administrator rights, and a function cannot hold a connection open for hours. So the skill is to climb as high as the application allows, and no further.

### When each option fits

Choose a **VM** when you need control of the operating system, software that does not fit a platform (a licensed product with its own installer or a special driver), or a quick **lift and shift**, which means moving an existing server to the cloud with few changes. Choose **containers** when you want the same build to run on a laptop and in the cloud, when you run many small services, or when your team already uses container tools. Choose **App Service or Beanstalk** for standard web applications and APIs where the aim is to deploy code and stop patching servers. Choose **functions** for short event-driven tasks, spiky or low traffic, and glue between other services.

### Lock-in and exit cost

The higher you climb, the more you use provider-specific features: App Service slots, Azure Functions bindings, Lambda event sources. That is fine when the benefit is worth it, but it creates **vendor lock-in**, meaning that moving away later means rewriting parts of the application. Containers and ordinary web frameworks move between clouds more easily than provider-specific triggers. Lock-in is not a reason to avoid managed services, but it is a cost, and it should be written down next to the benefit.

### Questions to ask

A good decision starts with questions. What does the application need from the operating system? How does its load vary across a day, a month and a year? How long does one request or job run? Does it need a fixed address or a special port? Who will patch it, and how quickly must they respond to a security fix? What does each option cost at the expected volume? And what does the team already know how to operate? A technically perfect choice that nobody on the team can support at 2 a.m. is a poor choice. Whatever the answers, remember that you are choosing for the workload in front of you and not for the whole company. Mixing models is normal: a site on App Service, a function that processes uploads, a VM for a legacy database.

### The intranet decision

Apply this to the intranet. It is a standard web application written for a mainstream runtime, used mostly in office hours, and the reason for the project is the patching burden. Nothing in it needs the operating system. App Service fits well: staff reach it by a normal web address, you get slots for safe releases, and Microsoft patches the platform. A function would not suit it, because it is a full application with many pages and not a short event handler. A container would add a build and registry process the team does not need today. A VM would keep the burden you are trying to remove.

Record the decision with its reasons so the next administrator does not have to rediscover them. That note is a **decision record**: what was chosen, what the alternatives were, and why.

### In practice

Make a short decision table for the intranet ticket with one row per option (VM, container, App Service, function) and columns for patching effort, scaling, cost at current traffic and what you give up. Then check that the stack is supported before you commit:

```bash
az webapp list-runtimes --os-type linux
```

If the intranet's language and version appear in the output, App Service can host it directly. If they do not, that points to a container instead. Record the chosen plan size, the slot arrangement, the domain and the certificate in the ticket as the handover note. After one month, review the cost in Cost Management (Module 8) and resize the plan if it is much larger than the load needs.

### Common mistakes

- Choosing serverless because it is fashionable for a workload that runs constantly.
- Staying on VMs for a standard web app because "that is how we have always done it", and keeping the patching burden.
- Moving to PaaS without checking that the app runs without a local file system or admin access.
- Ignoring the exit cost of heavy use of provider-specific triggers.
- Making the decision without the application owner's input on runtime and load.

### Key ideas

- The options run from most to least management: VMs, containers, PaaS web apps, functions.
- Climb as high as the application allows. Each step removes work and also freedom.
- VMs suit OS control and lift and shift. Containers suit portability. App Service suits standard web apps. Functions suit short event-driven tasks.
- Provider-specific features raise lock-in, so weigh it against the benefit.
- Ask about OS needs, load, run time, patching and cost, and write the answer down in a decision record.

### Key terms

- **IaaS:** infrastructure as a service, such as VMs, where you manage the operating system.
- **Lift and shift:** moving an existing workload to the cloud with few changes.
- **Vendor lock-in:** the difficulty of moving away from a provider's specific services.
- **Decision record:** a short written note of what was chosen and why.

## Lesson 6: App Service networking and Functions hosting plans

By default a web app or function is reachable from the whole internet on a public name, and its outbound calls leave from shared platform addresses. The intranet needs the opposite: only the office should reach it, and it must talk to a database that lives in a private virtual network and has no public address. Two features cover this, and they are separate. The hosting plan you pick for a function decides which of them you get. By the end you should be able to tell inbound from outbound controls, choose the right feature for each need, and pick a Functions hosting plan from its networking and cold-start behavior.

### Inbound and outbound are separate problems

App Service is a shared service. Your app runs on worker machines in a network that Microsoft manages and many customers use, so that network cannot simply be joined to yours. Instead, App Service offers one set of features for traffic coming to the app and a different set for traffic going out from it. Microsoft's documentation is blunt about it: the features that handle requests to your app cannot solve problems when your app makes calls, and the other way round. Mixing the two up is the most common networking mistake with App Service.

### Controlling inbound traffic

The simplest inbound control is **access restrictions**: an ordered list of allow and deny rules, each with a priority number, based on IP ranges, service tags or virtual network subnets. They work like a network security group (Module 31) placed in front of the app. With no rules, everyone is allowed. As soon as you add a rule, an implicit "deny all" follows the list (you can change the unmatched action to Allow if you only want to block certain sources), so anything not listed is blocked, and the app answers it with an HTTP 403. That surprises people who add one rule for the office and then find that their monitoring service is cut off too. The management site used for deployment, called the SCM or Kudu site, has its own access restrictions, which you set separately.

For stronger isolation, use a **private endpoint**. It gives the app a private IP address inside your virtual network (Modules 37 and 33). Clients in that network, or those who reach it over VPN or ExpressRoute, connect to that private address, and you can turn off public access entirely. Access restrictions do not apply to traffic that arrives through a private endpoint. Name resolution must then point the app's name to the private address, which means a private DNS zone linked to the network.

### Controlling outbound traffic

**Regional virtual network integration** lets the app make outbound calls into your virtual network. You choose a subnet, the platform attaches the app's back end to it, and from then on calls to private addresses travel through your network. That is how the intranet can reach a database that exposes only a private endpoint. It does not make the app reachable from the network, and it does nothing to block internet visitors. The integration subnet is delegated to `Microsoft.Web/serverFarms`, which means only the App Service plan may use it. It must be an unused IPv4 subnet of /28 or larger, and it must be large enough for the plan's scale-out, because each instance takes an address and Azure reserves five addresses in every subnet. Microsoft recommends planning for double your maximum scale, and a /26 covers the maximum scale of a single plan. The subnet size cannot be changed after assignment. The virtual network must be in the same region as the app, and Free and Shared plans do not support the feature. There is no extra charge for it beyond the plan itself, and the subnet can carry a network security group and a route table that apply to the app's outbound traffic.

By default only traffic to private (RFC 1918) addresses goes through the integration, and calls to the internet leave the usual way. If you want everything to pass through your network, for example so that a firewall can inspect it, turn on the **route all** setting. For a private resource that is not connected to Azure at all, the platform also offers Hybrid Connections, which tunnel a single host and port out through a relay agent. They are not available on the Flex Consumption plan.

### Functions hosting plans and networking

For Azure Functions, networking depends on the hosting plan. Azure's own comparison gives the picture. The **Flex Consumption** plan scales to zero, supports private endpoints for inbound traffic and virtual network integration for outbound, and allows always-ready instances to cut cold starts. The **Premium** plan keeps pre-warmed instances so that apps run with no delay after being idle, and supports the same networking features. A **Dedicated** plan runs on an App Service plan you pay for continuously; for functions to stay loaded between calls, **Always On** must be switched on. The legacy **Consumption** plan scales to zero and has the cold start, but offers neither private endpoints nor virtual network integration. That last row decides many designs: a function that must call a private database cannot run on the plain Consumption plan.

AWS splits things the same way. A Lambda function can be attached to your VPC through subnets and security groups so that it reaches private resources, and **provisioned concurrency** keeps a number of instances initialised to avoid cold starts.

### Choosing a plan

Ask three questions. Does the function need to reach private resources or be reachable only privately? Is a cold start of a few seconds acceptable for this work? And is the load steady enough that a fixed monthly cost beats paying per run? For a function that must reach a private database and runs a few times a day, Flex Consumption fits. For one that must answer instantly all day, Premium or Dedicated fits better. Write the answers to the three questions into the ticket, because the plan can be changed later but the reasons are easy to forget.

### In practice

Restrict the intranet app to the office range. The priority number decides evaluation order, and lower numbers are evaluated first:

```bash
az webapp config access-restriction add --resource-group rg-intranet --name contoso-intranet-001 \
  --rule-name office --action Allow --ip-address 203.0.113.0/24 --priority 100
```

`203.0.113.0/24` is a documentation range standing in for the office's public addresses. After the rule exists, a visitor from any other address receives a `403` response. Test from outside the office to confirm it.

Turn on outbound integration with a subnet that is already delegated to `Microsoft.Web/serverFarms`:

```bash
az webapp vnet-integration add --resource-group rg-intranet --name contoso-intranet-001 \
  --vnet vnet-hub --subnet snet-appsvc
```

Then test from the app's console that the database name resolves to a private address. If it returns a public address, check that the private DNS zone is linked to the network (Module 37).

### Common mistakes

- Adding virtual network integration and expecting it to block internet users. Only access restrictions or a private endpoint control inbound traffic.
- Adding one allow rule and being surprised when everyone else, including the monitoring service, is blocked.
- Forgetting the SCM site, so the deployment pipeline is blocked or left open.
- Putting a function that must call a private database on the legacy Consumption plan.
- Making the integration subnet too small, which stops the plan from scaling out.

### Key ideas

- Inbound and outbound are different problems with different features.
- Access restrictions filter inbound traffic by priority-ordered rules. Once an allow rule exists, everything else is denied. A private endpoint gives the app a private address.
- Virtual network integration handles outbound calls into a delegated subnet. It does not protect the app from inbound traffic.
- Only private addresses go through the integration unless route all is on.
- Flex Consumption and Premium support private networking. The legacy Consumption plan does not. Premium and always-ready instances avoid cold starts.

### Key terms

- **Access restriction:** an App Service rule that allows or denies inbound traffic by source.
- **Virtual network integration:** a feature that lets an app make outbound calls into a virtual network.
- **Delegated subnet:** a subnet reserved for one service to manage.
- **Cold start:** the delay when a platform must start a new instance to handle a request.
- **Hosting plan:** the choice that sets how a function scales, what it costs and which features it has.

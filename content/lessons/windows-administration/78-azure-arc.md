# Module 78: Azure Arc

Most organisations do not live entirely in the cloud or entirely on premises. They have physical servers in a back room, virtual machines in a colocation facility and sometimes servers in another provider's cloud. Managing each location with different tools means different reports, different policies and different gaps. **Azure Arc** extends the Azure management plane to machines that run outside Azure, so you can see, monitor, govern and update them from one place. This module covers what Arc does, how to onboard servers, how to monitor them, how to apply policy, and how to manage updates.

## Lesson 1: What Azure Arc does

Picture the IT administrator at Fabrikam Ltd, a fictional firm. Fabrikam has two servers in a cupboard at head office, a file server called HQ-FS01 and an application server called HQ-APP01, and a growing set of cloud resources in Azure. To see whether the head office servers are patched, the administrator signs in to each server by hand, while the cloud resources show their state in a portal. Azure Arc closes that gap. By the end of this lesson you will be able to explain what Arc does and does not do, how it connects to a server, and what you can manage once a server is connected.

### The problem: two management worlds

Azure has a rich set of management features: organising resources, controlling who may change them, checking them against rules, collecting monitoring data and applying updates. For machines inside Azure these work through one place, the **Azure Resource Manager**, which keeps a record of every resource and the operations allowed on it. A server in a cupboard is not in that record, so none of those features can see it, and the administrator needs separate tools to do the same jobs.

### What Arc does and does not do

Arc does not move the server into Azure. The server keeps running where it is, on its own hardware and network. What Arc adds is a **representation** of that server inside Azure, a resource of type *Machine - Azure Arc* with its own resource ID, that sits in a resource group in a subscription like any other. Once the server is represented, Azure features can reach it. Microsoft's own wording is that you manage such a machine the same way you manage native Azure virtual machines. Arc is not meant for virtual machines that already run in Azure, because those are Azure resources already.

A machine like this is called an **Arc-enabled server**: a physical or virtual machine, Windows or Linux, outside Azure that has the **Azure Connected Machine agent** installed and connected.

### How the connection works

The agent is a small program on the server. It makes connections **outbound over HTTPS (port 443)** to Azure, so nothing has to reach into Fabrikam's network and no inbound firewall rule is needed, and it can use a proxy if the network requires one. It sends a heartbeat to Azure every five minutes. If the heartbeats stop, Azure marks the machine **Disconnected** within 15 to 30 minutes, and it goes back to **Connected** when they resume. If a machine stays disconnected for 45 days it may become **Expired**, and then it cannot be managed through Arc until an administrator disconnects and reconnects it. This is because the agent's identity has a credential that must be renewed regularly.

That identity is a **managed identity**, which Azure creates for the machine so that software on it can authenticate to Azure services without a stored password. The agent also installs **extensions**, small packages delivered from Azure that add features, such as the Azure Monitor Agent for collecting data or a script runner. This is why you can add monitoring to a machine without signing in to it.

### What you can then do

Because the server is now a resource, everything that applies to a resource applies to it. You can organise it with **tags** and resource groups. You can control who may manage it with **role-based access control (RBAC)**, which assigns Azure roles at a chosen scope. You can check its configuration with **Azure Policy**, collect data with **Azure Monitor**, assess its security with **Microsoft Defender for Cloud** and patch it with **Azure Update Manager**. The next four lessons take these in turn.

The region you choose when connecting has one effect: it decides where the machine's metadata, such as its operating system name, computer name and agent version, is stored. Choose the region closest to the server unless data residency rules say otherwise. Many of the services you turn on afterwards, such as monitoring, machine configuration and Defender plans, have their own prices, so read what each one costs before you enable it across the whole estate. A new Arc user is often best served by connecting two or three machines first and learning the portal on them. Arc also covers other things, such as Kubernetes clusters and data services, but this module covers servers.

### In practice

- A company with a file server and an application server in its head office can show both in the Azure portal next to its cloud resources, filter them by tag such as `site=HQ`, and see which ones are out of date.
- Start the decision with the question "what do I want to manage from Azure?" If the answer is "monitoring, policy and updates for a mixed estate", Arc fits. If the answer is "I want these servers to run in Azure", you need a migration instead.
- The Arc-enabled servers page is **Azure Arc > Machines** in the portal, which also shows each machine's connection status.

### Common mistakes

- Believing Arc moves workloads or storage to Azure. The machine stays where it is.
- Believing Arc replaces your on-premises tools. It adds a view and extra services, and you still run the server.
- Giving broad Azure roles to people who only need to read Arc resources.
- Forgetting that some Azure features that run on the server, such as monitoring, are separate paid services and are billed on their own.

### Key ideas

- Arc represents a machine that runs outside Azure as an Azure resource. It does not move it.
- The Connected Machine agent connects outbound over HTTPS and sends a heartbeat every five minutes.
- A managed identity lets the machine authenticate to Azure without a stored secret.
- Extensions add features, such as monitoring, through the agent.
- Tags, RBAC, Policy, Monitor, Defender for Cloud and Update Manager all work on an Arc-enabled server.

### Key terms

- **Azure Arc**: a service that projects machines outside Azure into Azure so they can be managed there.
- **Arc-enabled server**: a non-Azure server with the Connected Machine agent installed and connected.
- **Connected Machine agent**: the software on the server that talks to Azure Arc.
- **Extension**: an add-on that Azure installs on an Arc-enabled server through the agent.
- **Managed identity**: an identity that Azure creates for a resource so it can authenticate without a stored secret.

## Lesson 2: Onboard servers

Knowing what Arc can do, the next question is how a server joins it. Onboarding is the step that installs the Connected Machine agent and registers the machine in a resource group. It is simple for one server and needs care for fifty, mostly because of permissions and secrets. In this lesson you will prepare a subscription, connect Fabrikam's two servers, check the result and understand how to remove a server again.

### What has to be ready in Azure

Before anything is installed, the subscription needs three **resource providers** registered for Arc-enabled servers: `Microsoft.HybridCompute`, `Microsoft.GuestConfiguration` and `Microsoft.HybridConnectivity`. A resource provider is the Azure service that handles one kind of resource, and Azure refuses to create a resource of a kind whose provider is not registered in that subscription. Registering them needs a role such as Contributor, and is done once. (Microsoft's prerequisites also list `Microsoft.Compute` for Azure Update Manager, which lesson 5 uses, and `Microsoft.AzureArcData` if you Arc-enable SQL Server.) If you skip this step, onboarding fails with an error saying a resource provider is not registered, and the fix is to register it and run the script again, so it is faster to register them at the start. It is also worth deciding the resource group layout now. Fabrikam might use one group for head office servers and another for each branch, because policies, roles and tags can then be applied to a whole group at once.

You also need the right permissions. The account that onboards a server needs a role such as **Azure Connected Machine Onboarding**, plus access to the resource group the machine will join. Managing the machine afterwards commonly uses **Azure Connected Machine Resource Administrator**. Giving only these narrow roles, rather than Owner, limits what a mistake or a stolen credential can do.

### Onboarding one server

For a single server the portal does most of the work. Under **Azure Arc > Machines > Onboard/Create > Onboard existing machines** you choose the subscription, resource group and region, and the portal produces a script. You download the script and run it on the server as an administrator. The script installs the agent and connects it, and you sign in to Azure during the process. Choose the region closest to the server, because that is where its metadata will be stored. The script needs to run with administrator rights because it installs services on the machine. The agent runs as a background service, and it keeps running after the script has finished, which is why a server that is later rebuilt or cloned needs thought. A machine copied from an already-connected one carries the first machine's identity, and the two will keep fighting over it, which shows up as intermittent connection status or error 429 messages. Install the agent after cloning, not in the image.

### Onboarding many servers

For many servers nobody should sign in to Azure on each one. Instead you create a **service principal**, an identity for software or automation, give it only the onboarding role, and put its credentials into the script. The script then connects every server without human sign-in. The risk is the secret: anyone who has it can register machines in your subscription, so do not leave it in a script on a shared drive, give it a short life, and delete it once the rollout is finished. It is also sensible to run the script from a management server that you control rather than copying it to each machine.

### Checking the network first

The server must reach the Azure Arc endpoints over HTTPS, and the most common cause of a failed onboarding is a firewall or proxy that blocks them. The agent includes a test, `azcmagent check`, which tries each required endpoint and reports which ones it could not reach. Run it before you connect, so that a network problem is found as a network problem and not as a mysterious failure of the script. If the check fails for a proxy, give the agent the proxy address in its configuration. If it fails for a firewall, the network team needs the list of endpoints from Microsoft's networking requirements, and the usual request is to allow outbound HTTPS to those names, not to open anything inbound.

### After connecting, and disconnecting

Once connected, the machine appears in the portal with a name, a resource group, a location and any tags you supplied at onboarding. Tag at the time you connect, for example with the site and the owner, because grouping dozens of untagged servers afterwards is slow work. Disconnecting a server removes the Azure resource and leaves the machine running exactly as before. If a server is retired, disconnect it first, because otherwise its resource stays in Azure showing Disconnected and later Expired, and keeps appearing in reports as an unhealthy machine that does not exist. Fabrikam's routine for decommissioning a server should therefore include a disconnect step, next to removing it from backup and from the domain.

### In practice

Check the network, connect the server, and look at the result. `azcmagent check` tests the endpoints for a region, `azcmagent connect` registers the machine in a resource group, and `azcmagent show` reports the state:

```powershell
azcmagent check --location "westeurope"
azcmagent connect --resource-group "rg-arc-servers" --tenant-id "<tenant-id>" --location "westeurope" --subscription-id "<subscription-id>"
azcmagent show
```

`azcmagent show` reports the agent status, the resource name and the last heartbeat. A machine whose agent has not reported for a while is shown as **Disconnected** in the portal.

To remove a server from Arc:

```powershell
azcmagent disconnect
```

For the project in this module, HQ-FS01 and HQ-APP01 are onboarded into one resource group, tagged with the site and the owner, so the later monitoring and policy steps can target them as a group.

### Common mistakes

- Running the script without first testing outbound access, then blaming the script for a network block.
- Leaving a service principal secret in a script on a shared drive.
- Onboarding a server that is itself a virtual machine in Azure. Azure VMs are already Azure resources and do not use Arc.
- Not tagging servers at onboarding, which makes grouping them later much harder.

### Key ideas

- Register the three resource providers once per subscription.
- Give the onboarding account a narrow role, not Owner.
- A portal script suits one server; a service principal suits many.
- Test connectivity with `azcmagent check` before connecting.
- Tag at onboarding. Disconnecting removes the Azure resource but not the machine.

### Key terms

- **azcmagent**: the command-line tool of the Connected Machine agent.
- **Resource provider**: the Azure service that handles one kind of resource and must be registered in a subscription.
- **Service principal**: an identity for software or automation, used here for onboarding many servers.
- **Resource group**: an Azure container that holds related resources.

## Lesson 3: Monitoring

A server that nobody is watching fails quietly: the disk fills on Friday evening and the file share is down by Monday. Once Fabrikam's servers are in Azure, their performance data and logs can be gathered in one place and an alert can wake someone. This lesson explains the pieces that make that work, from the agent through the rule that decides what is collected to the alert that sends a message, and why the cost depends on what you choose to collect.

### The pieces of Azure Monitor for a server

Azure Monitor is the Azure service that collects and analyses telemetry. Four parts matter here. The **Azure Monitor Agent (AMA)** runs on the machine and collects the data. A **data collection rule (DCR)** tells it what to collect and where to send it. A **Log Analytics workspace** stores the result. And **alert rules** watch the data and notify someone.

The agent reaches an Arc-enabled server as an extension, delivered by Azure through the Connected Machine agent. You do not log on to HQ-FS01 to install it. Creating the data collection rule and associating it with the machine is enough, and Azure installs the agent extension if it is missing.

### Deciding what to collect

A data collection rule lists data sources and a destination. Typical sources for Windows are **performance counters**, which are numeric measurements such as processor time, available memory and free disk space, and **Windows event logs**, where the System and Application logs record warnings and errors. On Linux the equivalent of event logs is syslog. One rule can apply to many machines through an **association**, which is the link between a rule and a machine, so a rule for "all file servers" is written once.

Collection has a cost, because Log Analytics charges for the volume stored. A rule that gathers every counter every few seconds and every event produces a large bill and little extra insight. Collect what you will use, for example three or four counters and only Error and Warning events, and set a sensible retention period. The question to ask of every counter is what you would do if it changed. If free disk space falls, you add space or clean up, so collect it. If you would never act on a counter, do not pay to store it. You can always add more to the rule later, and the change reaches every associated machine.

### Querying the data

The destination is usually a Log Analytics workspace, which you query with the **Kusto Query Language (KQL)**. A KQL query reads like a pipeline: it names a table and then passes the rows through steps with the `|` character. The query in the practice section below starts with the `Perf` table of performance data, keeps rows for processor time, and averages them for each computer in 15-minute bins. Running it is also the quickest check that data is really arriving. A newly created rule can take up to about five minutes to start sending data, so an empty result straight after setup is normal, whereas an empty result an hour later means the association, the agent or the network needs checking. Remember too that who can read the data is a permissions question: a person who can see the workspace can query every machine's data in it, so give that access to people who need it.

**VM insights** provides ready-made views of CPU, memory, disk and network for Windows and Linux machines. When its dependency feature is turned on, it also maps processes and the connections between machines, which helps when you ask what depends on this server.

### Alerting that people act on

An **alert rule** runs a query or watches a metric and fires when its condition is true. Firing is not the same as telling someone. A rule sends its message through an **action group**, a list of notification and automation actions, which can email, text or call a person, or start an automation. A rule with no action group raises an alert that nobody sees.

Choose conditions that describe a real problem. For Fabrikam's file server, free space below 10 percent is such a condition, because it gives time to act before the share fills. A processor above 90 percent for one reading is not. An alert on any single spike in processor use will fire constantly. An alert on an average over 15 minutes, or on free disk space falling below a threshold, fires only when something lasts.

### In practice

- Create a Log Analytics workspace in the same subscription.
- Create a data collection rule that collects the performance counters you care about, such as `\Processor(_Total)\% Processor Time`, `\Memory\Available MBytes` and `\LogicalDisk(_Total)\% Free Space`, and the System and Application event logs at Error and Warning level.
- Associate the rule with the Arc-enabled servers. Azure installs the agent extension if it is missing.
- Check that data arrives, with a query like this one:

```kusto
Perf
| where ObjectName == "Processor" and CounterName == "% Processor Time"
| summarize avg(CounterValue) by Computer, bin(TimeGenerated, 15m)
```

- Add an alert for low free disk space and send it to an action group that reaches the on-call person.

### Common mistakes

- Collecting every counter and every event, and then being surprised by the cost.
- Creating the data collection rule but not associating it with the machines.
- Forgetting the action group, so an alert fires and nobody is told.
- Alerting on a single spike instead of on a condition that lasts, which produces noise.

### Key ideas

- The Azure Monitor Agent collects; the data collection rule decides what and where; the workspace stores; alert rules notify.
- The agent arrives as an extension, so nobody signs in to the server to install it.
- One rule can apply to many machines through associations.
- KQL queries pipe a table through steps; use one to prove data is flowing.
- Cost follows volume, so collect only what you will use.
- An alert needs an action group to reach a person.

### Key terms

- **Azure Monitor Agent (AMA)**: the agent that collects monitoring data from a machine.
- **Data collection rule (DCR)**: a rule that says what to collect and where to send it.
- **Association**: the link that applies a data collection rule to a machine.
- **Log Analytics workspace**: the store where collected logs and metrics are queried.
- **KQL (Kusto Query Language)**: the query language for Azure Monitor logs.
- **Action group**: a list of notification and automation actions that an alert triggers.

## Lesson 4: Policy and governance

Monitoring tells Fabrikam what is happening on its servers. It does not say whether the servers follow the company's rules: whether the firewall is on, whether old protocols are disabled, whether a required role is installed. That is the job of policy. This lesson explains how Azure Policy works, why checking settings inside a server needs a separate feature, how to roll out a rule safely, and how to read the results so that a finding is not mistaken for a fault.

### How Azure Policy works

An **Azure Policy definition** states a rule and an **effect**, which is what happens when a resource breaks the rule. The **Audit** effect reports a non-compliant resource and changes nothing. Other effects can deny a change or deploy a missing setting. Definitions are gathered into **initiatives**, which are groups of definitions assigned together, and an assignment applies at a **scope**: a management group, a subscription or a resource group. A policy applies to every resource inside its scope, and that includes Arc-enabled servers. This is what makes Arc useful for governance: a rule you wrote for cloud resources reaches the cupboard servers with no extra work.

### Checking inside the server

Azure Policy by itself sees a resource's properties in Azure, such as its tags and its location. It cannot see the registry or the installed roles of the operating system inside a server. Looking inside is the job of **Azure Machine Configuration**, also called guest configuration. It runs through an extension on the machine and compares the machine with a configuration. Microsoft describes three modes. **Audit** only reports the state of the machine. **Apply and Monitor** applies the configuration and then watches for changes. **Apply and Autocorrect** applies it and puts it back if it drifts. The built-in policies for Windows mostly audit. Each machine reports its result back to Azure on a regular cycle, and the extension needs the machine's managed identity to do so, so a disconnected or expired Arc machine stops reporting and shows as not started or stale. Treat a machine that has stopped reporting as a finding in its own right.

Microsoft provides built-in policies and initiatives for this, including ones that audit Windows machines against a **security baseline**, a published set of recommended settings. Start with the built-in ones before you write your own, because they are maintained for you and are tested on many machines.

### Rolling out a rule safely

The order of events matters. Start with Audit and read what it reports before you consider an effect that changes anything. A deny or a deploy effect built on a wrong rule can stop real work or change a server unexpectedly, whereas an audit costs nothing. Assign at a narrow scope first, such as the resource group that holds HQ-FS01 and HQ-APP01. A policy assigned to a whole subscription can produce hundreds of findings at once, and the real ones are lost among them.

Scoping works well with tags. One initiative can cover all servers while a stricter one applies only to servers tagged `tier=0`, the most sensitive tier. Evaluation is not instant: a new assignment can take a while to report, and you can start a scan from the CLI. A short example shows why the order matters. Suppose Fabrikam writes a rule that every server must have a certain service disabled, and assigns it with a deny effect to the whole subscription. The file server legitimately needs that service, and the next change the administrator makes to it is refused. Had the rule begun as an audit on one resource group, the finding for the file server would have appeared in the report first, and the rule could have been corrected before it blocked anyone.

### Reading the results

Compliance is shown on the **Policy > Compliance** page. A resource is *compliant* or *non-compliant*, and you will also see states such as *not started* (the evaluation has not begun yet), *exempt* (covered by a policy exemption) and *error*. You can open a non-compliant one to see which setting failed. A finding is not automatically a fault. A file server may have a setting off for a documented reason. The right responses are to fix the server, to change the baseline if the baseline is wrong for this role, or to record a documented exception. Recording the decision matters, because otherwise the same finding is investigated again next month.

**Microsoft Defender for Cloud** uses the same machine data to give a **secure score** and a list of recommendations for Arc-enabled servers once you turn on a Defender plan. It is a separate service with its own cost, so enable it deliberately.

### In practice

- In the portal go to **Policy > Authoring > Assignments > Assign initiative**. Pick the built-in baseline audit initiative, choose the resource group that holds HQ-FS01 and HQ-APP01 as scope, and keep the effect on **Audit**.
- Wait for the first evaluation. A new assignment can take a while to report, and you can start a scan on demand from the CLI. This command asks Azure to evaluate the resources in one resource group now:

```bash
az policy state trigger-scan --resource-group rg-arc-servers
```

- Open the non-compliant results, read which setting failed, and decide whether to fix the server, change the baseline or record an exception.

### Common mistakes

- Assigning a **deny** or **deploy** effect before you have looked at what the **audit** shows. A wrong rule can block work.
- Assigning a policy at too wide a scope and flooding yourself with findings.
- Treating *non-compliant* as *broken*. A finding may be a deliberate exception that you should document.
- Expecting results immediately after assignment.

### Key ideas

- A policy is a rule plus an effect; initiatives group rules; assignments apply at a scope.
- Policies reach Arc-enabled servers the same way they reach Azure resources.
- Machine Configuration checks settings inside the operating system and can audit, apply or autocorrect.
- Start with built-in baselines, Audit and a narrow scope.
- A non-compliant result needs a decision, not automatic panic.

### Key terms

- **Azure Policy**: the service that evaluates resources against rules.
- **Initiative**: a group of policy definitions assigned together.
- **Scope**: the management group, subscription or resource group a policy applies to.
- **Azure Machine Configuration**: the feature that audits settings inside a machine's operating system.
- **Compliance**: the result of checking a resource against its assigned policies.

## Lesson 5: Update management

Fabrikam's administrator knows the warnings by now: most attacks use weaknesses that have been fixed for months, and the fix is an update that nobody installed. Keeping a mixed estate patched is hard when each server has its own process. **Azure Update Manager** lets you see missing updates and install them on Azure VMs and Arc-enabled servers from one place. This lesson explains assessment, the two ways to deploy, how schedules and scoping work, and how to patch without taking the business down.

### Assessment and deployment

Update Manager works in two separate parts. **Assessment** finds out which updates a machine is missing. **Deployment** installs them. Keeping them apart is important, because you can learn the state of the whole estate without changing anything. **Periodic assessment** can be turned on for a machine so that it checks for missing updates every 24 hours and reports the result. Turn it on first. It installs nothing, and it gives you the picture you need to plan.

The **Update Manager overview** then shows machines by update status, the number of missing updates by classification, such as Critical and Security, and the history of recent runs. A "classification" is Microsoft's label for the kind of update.

### Two ways to deploy

A **one-time update** installs chosen updates on chosen machines now, which suits an urgent fix. A **maintenance configuration** is the routine method. It schedules recurring installs inside a **maintenance window**, and it holds the set of machines, the classifications to install, the start time and the reboot setting. You can include or exclude particular updates, and you choose whether the machine restarts when needed. The reboot setting deserves thought: `Never reboot` leaves updates waiting for a restart and the server still exposed (and Microsoft notes that Windows registry settings can still cause a restart even then), while rebooting in the middle of the working day interrupts people. A weekend window with `Reboot if required` is a common compromise. Microsoft releases its regular security updates on the second Tuesday of each month, often called Patch Tuesday, and Update Manager lets you line a schedule up with that cycle. A typical rhythm is to assess daily, install on the first weekend after Patch Tuesday for the pilot group and on the following weekend for production.

For Windows Server, the updates come from the update source the server already uses, such as Microsoft Update or an internal WSUS server. Update Manager decides what to install and when. It does not host the updates itself. It works through Azure's own resource model, so access to it is controlled with RBAC at the level of each machine, and it does not need a Log Analytics workspace or an Automation account to do its basic job. That keeps the first setup small: Fabrikam's administrator can turn on assessment for both servers in a few minutes, and read the first results the same day. Those results are the best argument for a schedule: a list of forty missing updates on a server that has run unpatched for months is easier to act on than any general warning.

### Choosing machines automatically

Naming servers one by one does not scale, and a new server gets forgotten. **Dynamic scoping** selects machines for a maintenance configuration by criteria such as subscription, resource group, location, operating system type and tags, rather than by name. The criteria are checked when the schedule runs, so the list of machines is the one that matches at that moment. If every Fabrikam server tagged `patch=weekend` is in the schedule, then a new server onboarded with that tag joins the schedule automatically, with no one needing to remember. This is another reason to tag at onboarding. It also makes mistakes visible: a server that shows in the Update Manager list as having no schedule is a server whose tag is missing or wrong, and finding it takes one filter instead of a search through every machine.

### Patching in stages

Updates sometimes break things. A sensible estate patches a **pilot group** first, waits a few days, and then patches production with a second configuration. Some servers need special care: a domain controller or a clustered server has its own proper order of patching, and treating it like a file server can cause an outage. After each run, read the history: which machines failed, why, and which still need a reboot.

Finally, make sure only one tool installs updates on a machine. If Update Manager and another patching tool both try to act on the same server, they can conflict and leave updates in a confusing state.

### In practice

- Turn on periodic assessment for HQ-FS01 and HQ-APP01, in **Update Manager > Machines > Update settings**.
- Create a maintenance configuration for the weekend, covering Critical and Security updates, with the reboot setting `Reboot if required`, and assign the two servers.
- Stagger groups. Patch a pilot group first, wait, then patch production with another configuration.
- After each run, read the history: failed machines, the reason, and any machine that still needs a reboot.

### Common mistakes

- Patching all servers in one window with no pilot group.
- Setting `Never reboot` and leaving updates half-installed.
- Assuming that assessment installs anything. It only reports.
- Forgetting that a domain controller or a clustered server needs its own, careful order of patching.
- Overlapping update tools, for example Update Manager and another tool that both try to install updates on the same machine.

### Key ideas

- Assessment reports missing updates; deployment installs them. Turn assessment on first.
- Periodic assessment runs about every 24 hours and changes nothing.
- A one-time update acts now; a maintenance configuration repeats in a window.
- Dynamic scoping picks machines by tags and locations, so new servers join automatically.
- Patch a pilot group first, and give special servers their own order.
- Updates come from the server's existing source, such as Microsoft Update or WSUS.

### Key terms

- **Azure Update Manager**: the Azure service that assesses and installs updates.
- **Periodic assessment**: a recurring check for missing updates that installs nothing.
- **Maintenance configuration**: a schedule and scope for installing updates.
- **Maintenance window**: the period when updates and reboots are allowed.
- **Dynamic scoping**: selecting machines for a schedule by tags and locations rather than by name.

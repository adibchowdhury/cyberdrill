# Module 78: Azure Arc

Most organisations do not live entirely in the cloud or entirely on premises. They have physical servers in a back room, virtual machines in a colocation facility and sometimes servers in another provider's cloud. Managing each location with different tools means different reports, different policies and different gaps. **Azure Arc** extends the Azure management plane to machines that run outside Azure, so you can see, monitor, govern and update them from one place. This module covers what Arc does, how to onboard servers, how to monitor them, how to apply policy, and how to manage updates.

## Lesson 1: What Azure Arc does

Azure Arc does not move your servers into Azure. The server keeps running where it is, on its own hardware, with its own network. What Arc adds is a representation of that server inside Azure, so Azure tools can reach it.

### Key ideas
- An **Arc-enabled server** is a physical or virtual machine, Windows or Linux, outside Azure that has the **Azure Connected Machine agent** installed and connected. In Azure it appears as a resource of type *Machine - Azure Arc* in a resource group and subscription, like any other resource.
- Because it is a resource, you can use the same Azure features on it: **tags** to organise it, **role-based access control (RBAC)** to decide who can manage it, **Azure Policy** to check its configuration, **Azure Monitor** to collect data, **Microsoft Defender for Cloud** to assess security and **Azure Update Manager** to patch it.
- The agent connects **outbound over HTTPS (port 443)**. Azure does not need to open a connection into your network, so there is no inbound firewall rule to create. The agent can use a proxy if your network requires one.
- The agent does the work of reporting health and inventory, and of installing **extensions**: small packages from Azure that add features, such as the Azure Monitor Agent or a script runner.
- The machine also gets a **managed identity** in Azure, which lets software on the server authenticate to Azure services without storing a password.
- Arc covers more than servers: it can also manage Kubernetes clusters and data services. This module focuses on servers.

### In practice
- A company with a file server and an application server in its head office can show both in the Azure portal next to its cloud resources, filter them by tag such as `site=HQ`, and see which ones are out of date.
- Start the decision with the question "what do I want to manage from Azure?" If the answer is "monitoring, policy and updates for a mixed estate", Arc fits. If the answer is "I want these servers to run in Azure", you need a migration instead.
- The Arc-enabled servers page is **Azure Arc > Machines** in the portal.

### Common mistakes
- Believing Arc moves workloads or storage to Azure. The machine stays where it is.
- Believing Arc replaces your on-premises tools. It adds a view and extra services, and you still run the server.
- Giving broad Azure roles to people who only need to read Arc resources.
- Forgetting that some Azure features that run on the server, such as monitoring, are separate paid services and are billed on their own.

### Key terms
- **Azure Arc**: a service that projects machines outside Azure into Azure so they can be managed there.
- **Arc-enabled server**: a non-Azure server with the Connected Machine agent installed and connected.
- **Connected Machine agent**: the software on the server that talks to Azure Arc.
- **Extension**: an add-on that Azure installs on an Arc-enabled server through the agent.
- **Managed identity**: an identity that Azure creates for a resource so it can authenticate without a stored secret.

## Lesson 2: Onboard servers

Onboarding means installing the Connected Machine agent and registering the server in a resource group. You can do it by hand for a few servers, or script it for many.

### Key ideas
- Before onboarding, the subscription needs the resource providers **Microsoft.HybridCompute**, **Microsoft.GuestConfiguration** and **Microsoft.HybridConnectivity** registered. Registering them needs a role such as Contributor.
- The person or account that onboards a server needs a role such as **Azure Connected Machine Onboarding**, plus access to the resource group. To manage the server afterwards, **Azure Connected Machine Resource Administrator** is the common role.
- For a **single server**, the portal generates a script under **Azure Arc > Machines > Add/Create > Add a machine**. You choose subscription, resource group and region, download the script, and run it on the server as an administrator.
- For **many servers**, create a **service principal** with only the onboarding role, and give the script its credentials. Treat that secret carefully: anyone who has it can register machines in your subscription.
- The server must reach the Azure Arc endpoints over HTTPS. The `azcmagent check` command tests this before you connect.
- Disconnecting a server removes the Azure resource but leaves the machine running.
- Each server gets a name in Azure, a **resource group**, a **location** (which only affects where its metadata is stored), and tags.

### In practice
Check the network, connect the server, and look at the result:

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

### Key terms
- **azcmagent**: the command-line tool of the Connected Machine agent.
- **Resource provider**: the Azure service that handles one kind of resource and must be registered in a subscription.
- **Service principal**: an identity for software or automation, used here for onboarding many servers.
- **Resource group**: an Azure container that holds related resources.

## Lesson 3: Monitoring

Once a server is in Azure, you can collect its performance data and logs in one place and alert on them. For Arc-enabled servers that is done with **Azure Monitor** and the **Azure Monitor Agent (AMA)**.

### Key ideas
- The **Azure Monitor Agent** is installed on an Arc-enabled server as an extension, so you do not log on to the machine to install it.
- What the agent collects is decided by a **data collection rule (DCR)**. A rule lists the data sources (performance counters, Windows event logs, syslog on Linux) and the destination. One rule can apply to many machines through an association.
- The usual destination is a **Log Analytics workspace**, where the data can be queried with the **Kusto Query Language (KQL)**.
- **VM insights** gives ready-made views of CPU, memory, disk and network for Windows and Linux machines, and maps the processes and connections between machines when its dependency feature is on.
- **Alert rules** run a query or watch a metric and send a message through an **action group**, which can email, text or call someone, or start an automation.
- Monitoring costs scale with the data volume. Collect what you will use, and set a sensible retention.

### In practice
- Create a Log Analytics workspace in the same subscription.
- Create a data collection rule that collects the performance counters you care about, such as `\Processor(_Total)\% Processor Time`, `\Memory\Available MBytes` and `\LogicalDisk(_Total)\% Free Space`, and the System and Application event logs at Error and Warning level.
- Associate the rule with the Arc-enabled servers. Azure installs the agent extension if it is missing.
- Check that data arrives, with a query like:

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

### Key terms
- **Azure Monitor Agent (AMA)**: the agent that collects monitoring data from a machine.
- **Data collection rule (DCR)**: a rule that says what to collect and where to send it.
- **Log Analytics workspace**: the store where collected logs and metrics are queried.
- **KQL (Kusto Query Language)**: the query language for Azure Monitor logs.
- **Action group**: a list of notification and automation actions that an alert triggers.

## Lesson 4: Policy and governance

Monitoring tells you what is happening. **Policy** checks whether a server follows the rules you set, and reports the ones that do not. Arc lets you use the same **Azure Policy** you use for cloud resources on your on-premises servers.

### Key ideas
- An **Azure Policy definition** states a rule and an effect. The **Audit** effect reports a resource that does not comply, but changes nothing. Other effects can deny a change or deploy a missing setting.
- Policies are grouped into **initiatives** and assigned at a scope: a management group, subscription or resource group. A policy applies to every Arc resource inside that scope.
- Checking settings **inside** the server, such as a password policy, a registry value or an installed role, uses **Azure Machine Configuration** (also called guest configuration). It runs through an extension on the machine and checks the machine against a configuration, then reports compliance back.
- Microsoft provides built-in policies and initiatives for this, including ones that audit Windows machines against a **security baseline**. Start with the built-in ones before writing your own.
- Compliance is shown on the **Policy > Compliance** page. A machine is *compliant*, *non-compliant* or *not started*, and you can see which setting failed.
- **Microsoft Defender for Cloud** builds on the same data to give a **secure score** and recommendations for Arc-enabled servers, when you turn on a Defender plan.
- Use **tags** and **resource groups** to scope policies sensibly. For example, one initiative for all servers and a stricter one for servers tagged `tier=0`.

### In practice
- In the portal go to **Policy > Authoring > Assignments > Assign initiative**. Pick the built-in baseline audit initiative, choose the resource group that holds HQ-FS01 and HQ-APP01 as scope, and keep the effect on **Audit**.
- Wait for the first evaluation. A new assignment can take a while to report, and you can start a scan on demand from the CLI:

```bash
az policy state trigger-scan --resource-group rg-arc-servers
```

- Open the non-compliant results, read which setting failed, and decide whether to fix the server, change the baseline or record an exception.

### Common mistakes
- Assigning a **deny** or **deploy** effect before you have looked at what the **audit** shows. A wrong rule can block work.
- Assigning a policy at too wide a scope and flooding yourself with findings.
- Treating *non-compliant* as *broken*. A finding may be a deliberate exception that you should document.
- Expecting results immediately after assignment.

### Key terms
- **Azure Policy**: the service that evaluates resources against rules.
- **Initiative**: a group of policy definitions assigned together.
- **Scope**: the management group, subscription or resource group a policy applies to.
- **Azure Machine Configuration**: the feature that audits settings inside a machine's operating system.
- **Compliance**: the result of checking a resource against its assigned policies.

## Lesson 5: Update management

Missing updates are among the most common reasons servers are compromised. **Azure Update Manager** lets you see missing updates and install them on Azure VMs and Arc-enabled servers from one place.

### Key ideas
- Update Manager works in two parts: **assessment** (what updates are missing) and **deployment** (installing them).
- **Periodic assessment** can be turned on for a machine so it checks for missing updates about every day and reports them. Turn it on first. It changes nothing on the server.
- **One-time update** installs chosen updates now. A **maintenance configuration** schedules recurring installs in a **maintenance window**, with a set of machines, update classifications (such as Critical and Security), a start time and a reboot setting.
- You can include or exclude specific updates, and choose whether the machine reboots when needed.
- For Windows Server, the updates come from the **update source** the server is already configured to use, such as Windows Update or an internal WSUS server. Update Manager does not host the updates.
- The **Update Manager overview** shows machines by update status, the number of missing updates by classification, and the history of recent runs.
- Use **dynamic scoping** in a maintenance configuration, with tags and locations, so that new servers join the schedule automatically.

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

### Key terms
- **Azure Update Manager**: the Azure service that assesses and installs updates.
- **Periodic assessment**: a recurring check for missing updates that installs nothing.
- **Maintenance configuration**: a schedule and scope for installing updates.
- **Maintenance window**: the period when updates and reboots are allowed.
- **Dynamic scoping**: selecting machines for a schedule by tags and locations rather than by name.

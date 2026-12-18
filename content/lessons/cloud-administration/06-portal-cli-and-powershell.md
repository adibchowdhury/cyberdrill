# Module 6: The Portal, the CLI and PowerShell

You can manage a cloud in three main ways: click through a web portal, type commands in a command-line tool, or run scripts. Each has a job. The portal is best for looking around and learning. Commands are best for anything you will do twice. This module teaches you to use all three in Azure and AWS, and to choose between them.

## Lesson 1: Working in the web portal

The **Azure portal** (`portal.azure.com`) is the web interface for Azure. The **AWS Management Console** is the AWS equivalent. A beginner meets the portal first, and an experienced administrator still uses it every day to inspect things.

### Key ideas
- Sign in with a work or school account that has access to a subscription. In AWS, sign in as an IAM user or through IAM Identity Center, never as the root user for daily work.
- The **search bar** at the top is the fastest way around. Type a service or resource name and jump straight to it.
- In Azure, **resource groups** list your groups, **All resources** lists every resource you can see, and **Subscriptions** shows the subscriptions you can use. A filter at the top of the portal chooses which subscriptions and directories are shown.
- Every Azure resource has an **Overview** page with its status and key settings, an **Activity log** of who did what and when, and **Access control (IAM)** for permissions.
- In AWS, the **Region selector** at the top right decides which Region you are looking at. Most services only show resources from the selected Region, so a missing resource is often just in another Region.
- A portal action is an API call. When you click Create, the portal sends the same request that a command or script would send.
- Lists in the portal can often be filtered and exported. The Azure **All resources** page has an **Export to CSV** button.

### In practice
- A colleague says "the web server has stopped". In the Azure portal you search for the VM, open its Overview page, read the status, then open the Activity log to see whether someone stopped it.
- In the AWS Console you open EC2, check that the Region selector shows the right Region, then open **Instances** to find the server and its state.
- You can pin the services you use most to your favourites so they are one click away.
- Use the portal to explore a service for the first time. The create forms show you every option and its default, which is a quick way to learn what a service can do.

### Common mistakes
- Looking in the wrong subscription, directory or Region and concluding that a resource does not exist.
- Making changes by clicking and not writing down what was changed. The Activity log helps, but a script is a better record.
- Using the root user or a shared administrator account for everyday work.
- Leaving the portal open on a production subscription while testing something else, then changing the wrong resource.

### Key terms
- **Azure portal**: the web interface for managing Azure.
- **AWS Management Console**: the web interface for managing AWS.
- **Activity log**: the record of management actions on Azure resources.
- **Region selector**: the AWS Console control that sets the Region you are viewing.
- **Overview page**: an Azure resource's summary page with status and key settings.

## Lesson 2: Azure CLI basics

The **Azure CLI** is a command-line tool that manages Azure. The command is `az`. It runs on Windows, Linux and macOS, and it is the tool most documentation uses for examples.

### Key ideas
- Commands follow a pattern: `az <group> <subgroup> <action> --options`. For example, `az vm list` lists virtual machines and `az group create` creates a resource group.
- `az login` opens a browser to sign in. On a machine without a browser, `az login --use-device-code` shows a code you enter on another device.
- You work inside one **subscription** at a time. `az account show` shows the current one, `az account list` shows all of them, and `az account set --subscription <name or id>` changes it.
- `--output` (or `-o`) changes how results look: `json` (the default), `table` for people, `tsv` for tab-separated text, `yaml`, and `none`.
- `--query` filters and reshapes the result using a query language called JMESPath. It lets you pick only the properties you need.
- Every command has built-in help. Add `--help` to any command, for example `az vm create --help`.
- `az configure --defaults group=rg-web location=westeurope` sets defaults so you do not repeat common options.

### In practice
- Sign in and check which subscription you are using:

```bash
az login
az account show --output table
az account list --output table
az account set --subscription "Contoso-Prod"
```

- List the resource groups, then every resource, as readable tables:

```bash
az group list --output table
az resource list --output table
```

- Show only a few properties of each resource with `--query`:

```bash
az resource list --query "[].{Name:name, Type:type, Location:location}" --output table
```

- List the VMs in one resource group:

```bash
az vm list --resource-group rg-web --output table
```

### Common mistakes
- Running a command against the wrong subscription because you never checked `az account show`.
- Reading JSON output by eye when `--output table` or `--query` would answer the question in one line.
- Copying commands from the internet without reading what they change. Run `--help` and read the command first.
- Forgetting quotes around a `--query` expression, so the shell changes its meaning.

### Key terms
- **Azure CLI (`az`)**: the cross-platform command-line tool for Azure.
- **Subscription context**: the subscription your commands currently apply to.
- **`--output`**: the option that sets the format of a command's result.
- **JMESPath**: the query language used by `--query` to filter JSON.

## Lesson 3: Azure PowerShell basics

**Azure PowerShell** is the **Az** module for PowerShell. It does the same job as the Azure CLI, in a different style. If you already know PowerShell from Windows administration, this is the natural tool for you.

### Key ideas
- Azure PowerShell commands are **cmdlets** named `Verb-AzNoun`, such as `Get-AzResourceGroup` or `New-AzVM`. Get shows things, New creates them, Set changes them and Remove deletes them.
- Cmdlets return **objects**, not text. You can pipe them to `Where-Object`, `Select-Object`, `Sort-Object` and `Export-Csv` without parsing any text.
- Install the module once with `Install-Module -Name Az -Repository PSGallery`. PowerShell 7.2 or later is the recommended version, and it runs on Windows, Linux and macOS.
- `Connect-AzAccount` signs you in. `Get-AzSubscription` lists subscriptions, and `Set-AzContext -Subscription <name>` picks one.
- `Get-Help <cmdlet>` shows help, and `Get-Command -Module Az.Compute` lists the commands in one part of the module.
- Use the Azure CLI or PowerShell, not both at once in the same script. They keep separate sign-ins, so signing in with one does not sign you in with the other.

### In practice
- Sign in and choose a subscription:

```powershell
Connect-AzAccount
Get-AzSubscription
Set-AzContext -Subscription "Contoso-Prod"
```

- List resource groups and then every resource:

```powershell
Get-AzResourceGroup | Select-Object ResourceGroupName, Location
Get-AzResource | Select-Object Name, ResourceType, Location, ResourceGroupName
```

- Save the inventory as a CSV file that opens in a spreadsheet:

```powershell
Get-AzResource |
  Select-Object Name, ResourceType, Location, ResourceGroupName |
  Export-Csv -Path .\inventory.csv -NoTypeInformation
```

- Find only the virtual machines in one group:

```powershell
Get-AzVM -ResourceGroupName rg-web | Select-Object Name, Location
```

### Common mistakes
- Piping to `Format-Table` and then to `Export-Csv`. Format cmdlets produce display objects, not data. Select the properties with `Select-Object` instead.
- Having an old Az module installed next to a new one and getting confusing errors. Update with `Update-Module -Name Az`.
- Assuming you are signed in because the Azure CLI is. Run `Connect-AzAccount` separately.
- Skipping `-WhatIf` on cmdlets that support it before running a change against production.

### Key terms
- **Az module**: the PowerShell module for managing Azure.
- **Cmdlet**: a PowerShell command, named Verb-Noun.
- **Object pipeline**: passing objects, not text, from one cmdlet to the next.
- **`Export-Csv`**: the cmdlet that writes objects to a CSV file.

## Lesson 4: The AWS Console and AWS CLI

AWS has the same three ways of working: the console, the **AWS CLI** (`aws`), and scripts. The ideas you learned for Azure carry over almost exactly, with different names.

### Key ideas
- The AWS CLI command pattern is `aws <service> <action> --options`, for example `aws ec2 describe-instances` or `aws s3 ls`.
- The CLI needs credentials and a default Region. `aws configure` asks for an access key and a Region and stores them in a **profile**. `aws configure sso` sets up sign-in through IAM Identity Center instead, which avoids long-lived keys.
- `aws sts get-caller-identity` tells you which account and identity your commands will use. It is the AWS equivalent of `az account show`.
- Most resources belong to a Region. Add `--region eu-west-1` to a command, or set a default in your profile, otherwise you may see an empty list.
- `--profile <name>` chooses a named profile, so one machine can work with several accounts.
- `--output` accepts `json`, `yaml`, `text` and `table`, and `--query` uses the same JMESPath language as the Azure CLI.
- Long-lived **access keys** are a security risk. Prefer IAM Identity Center or roles, never put keys in scripts or commit them to a repository, and delete keys you no longer need.
- There is no single "list everything" command in AWS. You list each service separately, or use tools such as **Tag Editor** and the Resource Groups Tagging API to find tagged resources across services.

### In practice
- Check who you are and which Region you are in:

```bash
aws sts get-caller-identity
aws configure get region
```

- List EC2 instances as a table:

```bash
aws ec2 describe-instances \
  --query "Reservations[].Instances[].{Id:InstanceId, Type:InstanceType, State:State.Name}" \
  --output table
```

- List S3 buckets, then the same EC2 query in another Region:

```bash
aws s3 ls
aws ec2 describe-instances --region eu-west-1 --output table
```

- Set up a named profile that signs in through IAM Identity Center:

```bash
aws configure sso
aws sts get-caller-identity --profile my-sso-profile
```

### Common mistakes
- Getting an empty list because the command is running against a different Region from the one that holds the resources.
- Saving access keys in a script or a shared folder.
- Running a command with the wrong profile and changing the wrong account.
- Expecting `aws resourcegroupstaggingapi get-resources` to list every resource. It returns resources that have, or once had, tags, so untagged ones may be missing.

### Key terms
- **AWS CLI (`aws`)**: the command-line tool for AWS.
- **Profile**: a named set of credentials and settings used by the AWS CLI.
- **IAM Identity Center**: the AWS service for signing in to many accounts with one identity.
- **Access key**: a long-lived credential for programmatic access, to be used sparingly.

## Lesson 5: Cloud Shell and choosing the right tool

You now have three ways of working in two clouds. This lesson adds a fourth, the browser-based shell, and gives you a rule for choosing between them all.

{{visual:one-api-three-tools}}

### Key ideas
- **Azure Cloud Shell** is a command line in your browser, opened from the portal's toolbar or at `shell.azure.com`. You can choose Bash or PowerShell.
- Cloud Shell is already signed in with your account, and it comes with `az`, Azure PowerShell and common tools installed and kept up to date. You install nothing.
- Cloud Shell sessions time out after 20 minutes without interactive activity. To keep your files between sessions it uses a file share in a storage account, which is a small cost you should know about.
- **AWS CloudShell** is the equivalent, opened from the AWS Console toolbar. It is already signed in as your console identity, and it includes the AWS CLI. It keeps a small amount of storage per Region, and you pay only for the resources you use through it.
- Cloud shells are good for quick jobs and for working from a machine where you cannot install tools. A local terminal is better for long scripts, your own editor and your own tool versions.
- **The portal** suits exploring, learning a new service and one-off checks. **The CLI and PowerShell** suit anything repeatable, anything you must document and anything that touches many resources. **Infrastructure as code** suits production, and you will learn it later in this path.
- A good habit: explore in the portal, then write down the equivalent command so the task can be repeated and reviewed.

### In practice
- A manager asks for a weekly list of resources with their locations. You find them in the portal once, then write the command that produces the list, so next Monday it takes seconds.
- You are on a borrowed laptop and need to check a VM. Open Cloud Shell in the browser, run `az vm list --output table`, and close the tab when you are done.
- Document a repeatable task for a colleague in a short text file: what the command does, the exact command, the subscription it runs against, and what the output means.
- Keep a short note of the tool, the account or subscription and the Region for every task, so anyone can rerun it.

### Common mistakes
- Doing a task by hand every week because "it only takes an hour" when a ten-line command would do it.
- Storing important work only in Cloud Shell storage, with no copy in a repository or shared folder.
- Treating the portal as the only way and being stuck when it is slow or unavailable.
- Writing a script nobody else can read because it has no explanation of what it does.

### Key terms
- **Cloud Shell / CloudShell**: a browser-based command line, already signed in, offered by Azure and AWS.
- **Repeatable task**: work that is done the same way each time, ideally with a script.
- **Infrastructure as code**: describing cloud resources in files that tools deploy.
- **Runbook note**: a short written record of how and why a task is done.


## Lesson 6: Querying everything with Azure Resource Graph

Browsing the portal one resource group at a time stops working when you manage dozens of subscriptions. **Azure Resource Graph** lets you ask one question across all of them at once, such as "which virtual machines have no owner tag?", and get an answer in seconds. It is read-only: it finds and counts resources, it never changes them.

### Key ideas
- Resource Graph keeps an index of your resources and their properties. You query the index with a language called **Kusto Query Language (KQL)**, the same family of language used in Azure Monitor logs.
- A query starts with a **table** name and passes the rows through a chain of steps separated by the pipe character `|`. The main table is `Resources`. Resource groups, subscriptions and management groups live in `ResourceContainers`.
- Common steps: `where` keeps matching rows, `project` chooses columns, `extend` adds a calculated column, `summarize count() by` groups and counts, `order by` sorts, and `limit` caps the rows returned.
- Each row has columns such as `name`, `type`, `location`, `resourceGroup`, `subscriptionId`, `tags` and `properties`. The `type` value is written in lower case, for example `microsoft.compute/virtualmachines`. You reach into a property or tag with a dot, for example `tags.owner` or `properties.hardwareProfile.vmSize`.
- `==` compares text and respects letter case. `=~` ignores case. Use `=~` when you are not sure how a value was typed.
- You see only what your account can read. A query returns resources from every subscription you have at least Reader access to, or from the subscriptions or management groups you name.
- Results are limited. The portal and the CLI return a limited number of rows by default, and a single query has an upper limit on rows, so for large answers you count with `summarize` rather than list everything.
- Run queries in the portal's **Resource Graph Explorer**, with `az graph query`, or with the PowerShell cmdlet `Search-AzGraph`. In Azure CLI, `az graph` comes from the `resource-graph` extension, which you add once with `az extension add --name resource-graph`. In PowerShell it comes from the `Az.ResourceGraph` module.
- Changes show up in the index shortly after they are made, not instantly. If you have just created a resource, give it a moment before concluding it is missing.

### In practice
List every virtual machine in all your subscriptions, with its size and location:

```kusto
Resources
| where type =~ 'microsoft.compute/virtualmachines'
| project name, resourceGroup, location, size = tostring(properties.hardwareProfile.vmSize)
| order by name asc
```

Count resources by type to see what a subscription is really made of:

```kusto
Resources
| summarize count() by type
| order by count_ desc
```

Find resources that break a tagging rule, such as no `owner` tag:

```kusto
Resources
| where isnull(tags.owner)
| project name, type, resourceGroup, subscriptionId
```

Run a query from the command line (note the single quotes around text inside the query):

```bash
az extension add --name resource-graph
az graph query -q "Resources | where type =~ 'microsoft.storage/storageaccounts' | project name, location" --output table
```

The same idea in PowerShell:

```powershell
Search-AzGraph -Query "Resources | summarize count() by location"
```

- Before a cost review, count resources by `location` to spot anything running in a Region you do not use.
- After a tagging policy is introduced, run the "no owner tag" query each week and send the list to the teams who need to fix it.
- Save useful queries in the portal, or in a file in your repository, so a teammate gets the same answer you did.

### Common mistakes
- Typing the `type` value with capital letters and using `==`, so the query returns nothing. Use lower case, or `=~`.
- Concluding that a resource does not exist when your account simply cannot read its subscription, or when it was created a moment ago and is not indexed yet.
- Forgetting that the CLI returns only a limited number of rows by default and treating a short list as the full answer. Use `summarize count()` to check the real total.
- Assuming Resource Graph can change things. It cannot. To fix what you find, use the portal, the CLI or infrastructure as code.
- Searching the tag name with the wrong spelling or case, such as `Owner` when the tag is `owner`, and getting a misleading list of "untagged" resources.

### Key terms
- **Azure Resource Graph**: an Azure service that queries resource information across many subscriptions at once.
- **Kusto Query Language (KQL)**: the query language used by Resource Graph and Azure Monitor logs.
- **Resource Graph Explorer**: the portal page for writing and running Resource Graph queries.
- **`Resources` table**: the Resource Graph table that holds most Azure resources.
- **Pipe (`|`)**: the character that passes the rows from one query step to the next.

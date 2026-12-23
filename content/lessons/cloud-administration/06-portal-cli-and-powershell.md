# Module 6: The Portal, the CLI and PowerShell

You can manage a cloud in three main ways: click through a web portal, type commands in a command-line tool, or run scripts. Each has a job. The portal is best for looking around and learning. Commands are best for anything you will do twice. This module teaches you to use all three in Azure and AWS, and to choose between them.

## Lesson 1: Working in the web portal

When you first meet a cloud, the portal is where you start. It is a website where you sign in, see everything your account can reach, and create, change or delete resources by clicking. Even administrators who script everything still open it daily, because nothing beats a picture of the whole estate when you are trying to understand a problem. This lesson explains how the Azure portal and the AWS Management Console are organised, how to find a resource quickly, and what the portal is really doing when you click. By the end you should be able to sign in, find a resource, check its state and find out who last changed it.

### What the portal is

The **Azure portal**, at `portal.azure.com`, is the web interface for Azure. The **AWS Management Console** is the equivalent for AWS. Both are ordinary web applications. They list your resources, show their settings and offer forms for creating more.

Signing in needs an identity that has been given access. In Azure that is a work or school account that has a role on a **subscription**, the container that holds your resources and the bill. In AWS you sign in as a user or through IAM Identity Center, a service that gives people one sign-in for many accounts. Never use the AWS **root user**, the original account owner, for daily work. It has complete access to every service and resource in the account, so a mistake or a theft with it is as bad as it gets. Keep it for the few tasks that need it.

### Finding your way around Azure

Picture a company, Contoso, that has two subscriptions, one for production and one for testing. A colleague says "the web server has stopped". You need to find it. At the top of the Azure portal is a **search bar**. Type `web` and it offers resources, services and documentation that match. This is the quickest way around, much faster than menus.

Once you are in the right area, a few pages are always worth knowing. **Subscriptions** shows the subscriptions you can use. **Resource groups** lists the groups, which are containers for related resources. **All resources** lists everything you can see across the subscriptions selected in the filter at the top of the portal. If a resource seems to be missing, check that filter first, because it may be hiding the subscription or directory the resource is in. A **directory** is the Microsoft Entra ID tenant that holds your users, and one person can belong to several.

Every resource has the same set of pages on its left side. **Overview** gives its status and key settings. The **Activity log** is a record of management actions on it, such as who stopped the VM and when. **Access control (IAM)** shows who has permission to do what. Because these pages repeat across resource types, once you can read one VM you can find your way around a database or a storage account.

### Finding your way around AWS

The AWS Console is organised by service. You search for a service such as EC2, which is AWS's virtual machine service, and then work inside it. The most important control is the **Region selector** at the top right. Most services only show resources in the Region currently selected, so a resource that "vanished" is very often just in another Region. Before you decide something is missing, check the selector. A few services, IAM among them, are global and show "Global" in place of a Region. The console also shows which account you are signed in to in the top-right menu. If your company has several AWS accounts, look at that name before you change anything, as you would check the subscription in Azure.

### What a click really does

Every portal action is an API call. An **API** is the interface through which programs ask the cloud to do things. When you click Create, the portal sends a request to the provider's management service, and the same request could be sent from a command or a script. This is why the portal and the command line show the same resources, and why changes made in one appear in the other. It is also why the Activity log can say who did something regardless of the tool they used.

Seeing this makes the portal's limits clear. A click leaves no written record of what you meant, and doing the same task for fifty resources means fifty rounds of clicking. That is where the command line takes over, which the next lessons cover.

### Getting data out of a list

Lists in the portal can often be filtered, sorted and exported. The **All resources** page in Azure has an **Export to CSV** button, which saves the current list as a file you can open in a spreadsheet. It is a quick way to hand a list to someone, though a weekly report is better produced with a command. Most portal lists also let you choose which columns to show, filter by subscription, location or tag, and group by one of those. Learn these controls, because they turn a list of hundreds of resources into the ten you actually care about. Note that an export is a snapshot. It is correct at the moment you click and is not updated afterwards.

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

### Key ideas

- The Azure portal and AWS Management Console are web interfaces to the same services the command line manages.
- Use the search bar in Azure. In AWS, check the Region selector first.
- Every Azure resource has Overview, Activity log and Access control (IAM) pages.
- A portal click is an API call, so the same action can be scripted.

### Key terms

- **Azure portal**: the web interface for managing Azure.
- **AWS Management Console**: the web interface for managing AWS.
- **API**: the interface through which programs ask a service to do things.
- **Activity log**: the record of management actions on Azure resources.
- **Region selector**: the AWS Console control that sets the Region you are viewing.
- **Overview page**: an Azure resource's summary page with status and key settings.

## Lesson 2: Azure CLI basics

Suppose a finance analyst asks you for a list of everything running in a subscription. In the portal you would open resource group after resource group and copy names into a spreadsheet. With a command-line tool you type one line and get the whole list, and you can run the same line next week. The **Azure CLI** is that tool. This lesson teaches how its commands are built, how to sign in and pick a subscription, and how to shape the output into something readable. By the end you should be able to produce a table of resources with the properties you choose.

### What the Azure CLI is

The Azure CLI is a program called `az` that manages Azure from a terminal. It runs on Windows, Linux and macOS, and most Azure documentation uses it for examples. It does not do anything the portal cannot. It just does it in typed commands, which can be saved, repeated, shared and reviewed. That is the reason to learn it even if you like the portal. A command in a ticket or a runbook tells the next person exactly what was done, which a series of clicks cannot.

### How a command is built

Commands have a regular shape: `az <group> <subgroup> <action> --options`. Read them left to right. `az vm list` means "in the virtual machine group, list". `az group create` means "in the resource group group, create one". Options follow, each starting with two dashes and often taking a value, such as `--resource-group rg-web`. Once you know the pattern you can guess many commands, and you never have to memorise them: add `--help` to any command, for example `az vm create --help`, and the tool lists its options with explanations.

### Signing in and choosing a subscription

Start with `az login`. It opens a browser window to sign in. On a machine without a browser, `az login --use-device-code` prints a short code that you enter on another device. Since version 2.61 the tool asks you to pick a subscription when you have several. Microsoft also requires multifactor authentication for user sign-ins to the CLI since September 2025, so a plain username and password sign-in no longer works for people, and scripts should use a service principal or managed identity instead.

Everything you do afterwards applies to one **subscription** at a time, the one the CLI calls current. This is the setting people forget, and the one that causes the worst surprises, because a command run against the wrong subscription is a command against the wrong company. `az account show` prints the current one. `az account list` shows all that you can use. `az account set --subscription "Contoso-Prod"` switches. Make `az account show` the first thing you run in any session.

### Shaping the output

By default the CLI prints **JSON**, a structured text format that is good for programs and tiring for people. The `--output` option (short form `-o`) changes it. `table` gives aligned columns for humans, `tsv` gives tab-separated values with no headings that you can paste into a spreadsheet or process in a script, `yaml` is another structured format, and `none` prints nothing, which is useful when you only care whether the command worked.

The `--query` option goes further. It filters and reshapes the result with a small language called **JMESPath**. This command keeps three properties of each resource and gives them readable column names:

```bash
az resource list --query "[].{Name:name, Type:type, Location:location}" --output table
```

Read the query piece by piece. `[]` means "for every item in the list". The curly braces build a new object with the columns you want, and each part is `ColumnName:propertyName`. Put the whole expression in quotes, otherwise your shell may treat the brackets and braces as its own syntax and change the meaning.

### A first session, step by step

Put the pieces together with a small example. After `az login`, you run `az account show` and see the subscription name and ID, and a `state` of `Enabled`. Now create a resource group for practice:

```bash
az group create --name rg-practice --location uksouth
```

The command sends a request, and the CLI prints the new group as JSON. The field `provisioningState` shows `Succeeded` when it worked. List it with `az group list --output table`, and remove it with `az group delete --name rg-practice --yes`, where `--yes` skips the confirmation question. Deleting a group deletes everything in it, so read the name twice.

When a command fails, read the message, because it is usually specific. An error such as `ResourceGroupNotFound` normally means the name is misspelled or you are in the wrong subscription, so run `az account show` before anything else. A message saying the subscription does not exist or you do not have access points to the same cause or to a missing role.

### Setting defaults

If you work in one resource group and region for a while, typing them every time is tedious. `az configure --defaults group=rg-web location=westeurope` stores defaults, so later commands that need a group or location use them unless told otherwise. Use this with care on a shared machine, because a default can send a command somewhere you did not intend. Defaults are stored in a configuration file in your user profile and are used by later commands that accept those options, so a forgotten default can be the reason a command works for you and fails for a colleague.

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

- To open the list in a spreadsheet, use `--output tsv` and save it with a redirect, for example `az resource list --query "[].[name,type,location]" --output tsv > inventory.tsv`. The `[name,type,location]` form returns plain rows of values, which suits tab-separated output.

### Common mistakes

- Running a command against the wrong subscription because you never checked `az account show`.
- Reading JSON output by eye when `--output table` or `--query` would answer the question in one line.
- Copying commands from the internet without reading what they change. Run `--help` and read the command first.
- Forgetting quotes around a `--query` expression, so the shell changes its meaning.

### Key ideas

- `az` commands follow `az <group> <subgroup> <action> --options`, and `--help` explains any of them.
- Sign in with `az login`, and always check the current subscription with `az account show`.
- `--output` sets the format, and `--query` with JMESPath picks and renames properties.
- `--output tsv` produces text that spreadsheets and scripts can use.

### Key terms

- **Azure CLI (`az`)**: the cross-platform command-line tool for Azure.
- **Subscription context**: the subscription your commands currently apply to.
- **`--output`**: the option that sets the format of a command's result.
- **JSON**: a structured text format that the CLI prints by default.
- **JMESPath**: the query language used by `--query` to filter JSON.

## Lesson 3: Azure PowerShell basics

Many administrators come to the cloud from Windows, where **PowerShell** is the standard automation tool. PowerShell is a shell and scripting language that works with **objects**, structured items with named properties, instead of lines of text. **Azure PowerShell** brings Azure into it, so what you already know from Windows administration carries over. This lesson explains how its commands are named, how to sign in, and how to turn a list of resources into a CSV file that opens in a spreadsheet. By the end you should be able to produce a resource inventory file with a short pipeline.

### The Az module and its commands

Azure PowerShell is a module named **Az**, a bundle of commands added to PowerShell. A PowerShell command is called a **cmdlet** and is named `Verb-Noun`. In the Az module the noun carries an `Az` prefix, so cmdlets look like `Get-AzResourceGroup` or `New-AzVM`. The verb tells you the effect: `Get` shows things, `New` creates them, `Set` changes them and `Remove` deletes them. Because the pattern is so regular, you can often guess a name you have never used.

You install the module once with:

```powershell
Install-Module -Name Az -Repository PSGallery
```

Microsoft recommends a supported version of PowerShell 7 or later, which runs on Windows, Linux and macOS. Azure Cloud Shell, covered in the next lesson, already has it installed.

### Signing in

`Connect-AzAccount` opens a sign-in. `Get-AzSubscription` lists the subscriptions you can use, and `Set-AzContext -Subscription "Contoso-Prod"` picks one. The context holds your account and subscription, the same idea as the CLI's current subscription, and it carries the same danger: check which one you are in before you change anything. `Get-AzContext` shows it.

A common surprise: the Azure CLI and Azure PowerShell keep their own sign-ins. Being signed in with `az login` does not sign you in to PowerShell, and the other way round. Pick one tool for a script and sign in with that one.

### Objects and the pipeline

Here PowerShell differs most from the CLI. A cmdlet does not return text. It returns objects, and the pipe character `|` hands those objects to the next cmdlet. Run this:

```powershell
Get-AzResource | Select-Object Name, ResourceType, Location, ResourceGroupName
```

`Get-AzResource` returns an object for each resource, with properties such as `Name` and `Location`. `Select-Object` keeps only the properties you name. Because the items are still objects, you can chain more steps without any text parsing: `Where-Object` filters rows, `Sort-Object` orders them, and `Export-Csv` writes them to a file. For example, to list only those in one location:

```powershell
Get-AzResource | Where-Object Location -eq "uksouth" | Sort-Object Name
```

### Exporting a CSV

This pipeline answers the finance analyst's request from earlier. It lists every resource, keeps four properties and writes them to a **CSV** file, a plain-text table with commas between values that spreadsheets open directly:

```powershell
Get-AzResource |
  Select-Object Name, ResourceType, Location, ResourceGroupName |
  Export-Csv -Path .\inventory.csv -NoTypeInformation
```

`-NoTypeInformation` stops Windows PowerShell 5.1 from adding a first line, starting with `#TYPE`, that describes the object type. PowerShell 6 and later leave that line out by default, so the option is harmless there.

One rule matters here. Do not put `Format-Table` before `Export-Csv`. The `Format-` cmdlets turn objects into display instructions for the screen, and the CSV then contains formatting data instead of your values. Use `Select-Object` to choose columns, and keep `Format-Table` for the very end of a pipeline you only want to read.

### Looking inside an object

Because everything is an object, you can ask what a result contains. Pipe it to `Get-Member`:

```powershell
Get-AzResource | Get-Member -MemberType Property
```

The output lists the property names, such as `Name`, `ResourceType` and `Tags`, and each property's type. This is how you find out what to give to `Select-Object` without guessing, and it replaces the trial and error that text-based tools need. To see every property of a single item, use `Get-AzResource -Name vm-web-1 | Format-List *`. Here `Format-List` is fine because you are reading on screen, not exporting.

### How it compares with the CLI

The two tools reach the same results by different routes, and a side-by-side view helps when you read other people's scripts. The main difference is in the last two rows. The CLI shapes its output with options on the command itself, while PowerShell passes real objects along a pipeline and shapes them with further cmdlets. Neither is better. If you can read both, you can use almost any Azure example you find, whichever tool its author preferred, and translate it into the tool you use:

| Task | Azure CLI | Azure PowerShell |
| --- | --- | --- |
| Sign in | `az login` | `Connect-AzAccount` |
| Show the current subscription | `az account show` | `Get-AzContext` |
| List resource groups | `az group list` | `Get-AzResourceGroup` |
| Choose columns | `--query` (JMESPath) | `Select-Object` |
| Output for people | `--output table` | `Format-Table` |

### Help and safe changes

Before you run a cmdlet you do not know, read about it. `Get-Help Get-AzVM` explains a cmdlet, and `Get-Help Get-AzVM -Examples` shows worked uses, and `Get-Command -Module Az.Compute` lists the commands in one part of the module. Cmdlets that change things often support `-WhatIf`, which shows what would happen without doing it. Use it before a change on production, and read what it reports before you run the command for real. For a cmdlet that supports it, `-Confirm` goes the other way and asks for a yes before it acts.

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

- Find only the virtual machines in one group:

```powershell
Get-AzVM -ResourceGroupName rg-web | Select-Object Name, Location
```

- Keep the CSV pipeline from this lesson in a file, so Monday's inventory is one command.

### Common mistakes

- Piping to `Format-Table` and then to `Export-Csv`. Format cmdlets produce display objects, not data. Select the properties with `Select-Object` instead.
- Having an old Az module installed next to a new one and getting confusing errors. Update with `Update-Module -Name Az`.
- Assuming you are signed in because the Azure CLI is. Run `Connect-AzAccount` separately.
- Skipping `-WhatIf` on cmdlets that support it before running a change against production.

### Key ideas

- Azure PowerShell cmdlets are named `Verb-AzNoun`, and the verbs are regular.
- Cmdlets return objects, so you can filter, sort and export without parsing text.
- `Select-Object` chooses properties, and `Export-Csv` writes a file a spreadsheet opens.
- The CLI and PowerShell have separate sign-ins.

### Key terms

- **Az module**: the PowerShell module for managing Azure.
- **Cmdlet**: a PowerShell command, named Verb-Noun.
- **Object pipeline**: passing objects, not text, from one cmdlet to the next.
- **CSV**: a text file of rows with values separated by commas.
- **`Export-Csv`**: the cmdlet that writes objects to a CSV file.

## Lesson 4: The AWS Console and AWS CLI

Much of the cloud work you meet will involve more than one provider, and AWS is the other one most employers use. The good news is that the ideas from Azure carry over almost exactly: a web console, a command-line tool and scripts, all talking to the same service interfaces. The names and some habits differ. This lesson teaches the AWS CLI, how it is signed in and told which Region to use, and where it differs from the Azure CLI. By the end you should be able to confirm which account you are working in and list resources in the right Region.

### Same ideas, different names

The AWS CLI is the `aws` command, and its pattern is `aws <service> <action> --options`. For example `aws s3 ls` lists S3 buckets, which are containers for stored files, and `aws ec2 describe-instances` describes EC2 virtual machines. Where Azure uses `list` and `show`, AWS tends to use `describe-` and `list-` in command names. Like `az`, the tool takes `--output`, which accepts `json`, `yaml`, `text` and `table`, and `--query`, which uses the same JMESPath language. What you learned about shaping output in Azure works here unchanged.

### Credentials and profiles

The CLI needs to know who you are and which Region to use. Running `aws configure` asks for an **access key**, a pair of values (an access key ID and a secret access key) that acts like a username and password for programs, and a default Region, and stores them in a **profile**, a named set of settings. A machine can hold several profiles, one per account, and `--profile <name>` picks one for a command.

Access keys are a risk because they last until someone deletes them, and anyone who finds one can act as you. Prefer signing in through IAM Identity Center. `aws configure sso` sets that up as a profile, and `aws sso login --profile <name>` signs in with a browser and gives short-lived credentials. Never put keys in a script or commit them to a repository, and delete keys you no longer use.

### Reading an AWS result

AWS output is often nested, and the shape surprises people. `aws ec2 describe-instances` does not return a flat list of servers. It returns a list called `Reservations`, and each reservation contains a list called `Instances`. That is why the query in this lesson says `Reservations[].Instances[].{...}`: the two `[]` walk down through both levels, and the curly braces then pick the fields to keep. If you are unsure of the shape, run the command once with `--output json` and read the structure before you write a query. The AWS CLI reference lists the output fields for each command.

### Who am I?

The most useful AWS command for a careful administrator is:

```bash
aws sts get-caller-identity
```

It prints the account number, the identity's unique ID and its ARN, a long name that identifies the user or role. It needs no special permission, so it works even when a policy denies you everything else. It plays the same role as `az account show`. Run it before changing anything, so you know which account the next command will touch. The account number tells you whether you are in the production account or the test one, and the ARN tells you whether you are acting as a person, a role or the root user. If the ARN ends in `:root`, stop and ask why.

### The Region trap

In AWS most resources belong to a Region, and a command only sees the Region it is told about, either from `--region`, from the profile, or from the `AWS_DEFAULT_REGION` environment variable. The result is the classic confusion: you run `aws ec2 describe-instances`, get an empty list, and conclude that nothing exists. The instances are in `eu-west-1` and your profile points at `us-east-1`. Check the setting with `aws configure get region`, and add `--region` to look elsewhere. Some services are global and ignore the Region. A good habit is to name the Region in every command you put in a script, so it does not depend on whoever runs it.

### Finding everything in AWS

Azure has `az resource list` for the whole subscription. AWS has no single "list everything" command, because each service has its own interface. You list service by service. To search across services and Regions, AWS provides tools such as **AWS Resource Explorer**, and the **Resource Groups Tagging API**, which finds resources that carry tags. Be careful with the second one. It reports resources that have, or once had, tags, and only for the Region you ask about, so untagged resources are absent. AWS says to use Resource Explorer with a `tag:none` query to find untagged ones. This makes the tagging API a poor way to prove that an account is empty.

### In practice

- Check who you are and which Region you are in:

```bash
aws sts get-caller-identity
aws configure get region
```

- List EC2 instances as a table. The backslashes continue the command on the next line, and the query picks nested properties:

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

- Set up a named profile that signs in through IAM Identity Center, then use it:

```bash
aws configure sso
aws sso login --profile my-sso-profile
aws sts get-caller-identity --profile my-sso-profile
```

### Common mistakes

- Getting an empty list because the command is running against a different Region from the one that holds the resources.
- Saving access keys in a script or a shared folder.
- Running a command with the wrong profile and changing the wrong account.
- Expecting `aws resourcegroupstaggingapi get-resources` to list every resource. It returns resources that have, or once had, tags, so untagged ones may be missing.

### Key ideas

- The AWS CLI follows `aws <service> <action>`, with `--output` and `--query` that work like Azure's.
- Credentials live in profiles. Prefer IAM Identity Center to long-lived access keys.
- `aws sts get-caller-identity` shows the account and identity, and should be your first command.
- Most resources are Regional, so an empty list often means the wrong Region.

### Key terms

- **AWS CLI (`aws`)**: the command-line tool for AWS.
- **Profile**: a named set of credentials and settings used by the AWS CLI.
- **IAM Identity Center**: the AWS service for signing in to many accounts with one identity.
- **Access key**: a long-lived credential for programmatic access, to be used sparingly.
- **ARN**: Amazon Resource Name, the long unique name of an AWS resource or identity.

## Lesson 5: Cloud Shell and choosing the right tool

You now have a portal and two command-line tools for Azure, and the same pair for AWS. Two questions remain. What do you do when you are on a computer where you cannot install anything, and how do you decide which tool to use for a given job? The first has a neat answer in the cloud shells, command lines that run in your browser. The second has a simple rule. By the end of this lesson you should be able to open a cloud shell, explain what it keeps between sessions, and choose between the tools with reasons.

### A command line in the browser

**Azure Cloud Shell** opens from the toolbar of the Azure portal, or at `shell.azure.com`. It gives you a terminal in your browser, and you choose Bash or PowerShell. It is already signed in with your account, and it comes with `az`, Azure PowerShell, Git, editors and other common tools, all kept up to date for you. You install and configure nothing, which is what makes it so useful on a borrowed laptop or a locked-down machine.

There are two things to know about it. First, it times out after 20 minutes without interactive activity, and a running session is not suitable for long jobs. Second, a terminal that resets would lose your files, so Cloud Shell keeps your home directory on a 5 GB file share in an Azure storage account. The shell itself is free, but that storage account is a real resource, and normal storage charges apply. Keep work you care about in a repository or shared folder as well, not only there.

The AWS equivalent is **AWS CloudShell**, opened from the AWS Console toolbar. It is already signed in as the identity you used for the console and has the AWS CLI installed. It keeps a small amount of persistent storage for each Region, and it works in the Region that the console is currently set to, so the Region trap from the last lesson applies here too.

### One API, three tools

Follow the diagram. It shows the portal, the CLI and PowerShell as three different front ends, all sending requests to the same management interface, which in Azure is called Azure Resource Manager. Every request is checked against the signed-in identity's permissions first, so a tool can never do more than the person using it is allowed to. This is why they agree with each other: a VM created in the portal is listed by the CLI, and a tag set by PowerShell shows up in the portal. The tools differ in how you work, not in what is possible.

{{visual:one-api-three-tools}}

### Choosing between the tools

A rule works well. Use the **portal** to explore, to learn a service for the first time and for one-off checks. Its create forms show every option and its default, which is a fast way to learn what a service can do. Use the **CLI or PowerShell** for anything you will repeat, anything you must document and anything that touches many resources, because a command can be saved, reviewed and run again. Use a cloud shell when you need the command line but not your own machine. And for production environments, you will later learn **infrastructure as code**, describing resources in files that a tool deploys, which makes whole environments reproducible.

Between the Azure CLI and PowerShell the choice is mostly personal, and a team benefits from agreeing on one for shared scripts, so that everyone can read and fix them. If you know PowerShell from Windows work and like working with objects, use it. If you prefer a tool that is the same on every platform and matches most documentation examples, use `az`. Both can do the job in this module.

### A good habit

Explore in the portal, then write down the equivalent command. The portal helps here too: many Azure pages offer a way to see the template or request behind an action, and the CLI's `--help` and the provider's reference show the exact options. Suppose a manager wants a list of resources with their locations every Monday. You find them once by clicking, to understand what is there. Then you write the command that produces the list, test it, and keep it with a short note: what it does, the exact command, which subscription it runs against and how to read the output. Next Monday the work takes seconds, and a colleague can do it without asking you.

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

### Key ideas

- Cloud Shell and CloudShell are browser-based command lines that are already signed in and need no installation.
- The portal, the CLI and PowerShell are three front ends to the same API.
- Portal for exploring, commands for anything repeatable, infrastructure as code for production.
- Explore first, then write down the command and a short note so the task can be repeated.

### Key terms

- **Cloud Shell / CloudShell**: a browser-based command line, already signed in, offered by Azure and AWS.
- **Repeatable task**: work that is done the same way each time, ideally with a script.
- **Infrastructure as code**: describing cloud resources in files that tools deploy.
- **Runbook note**: a short written record of how and why a task is done.

## Lesson 6: Querying everything with Azure Resource Graph

Browsing the portal one resource group at a time stops working once a company has dozens of subscriptions. A question such as "which virtual machines have no owner tag?" would mean opening every group in every subscription. **Azure Resource Graph** answers it in one query across all of them in seconds. It is read-only: it finds and counts resources, and never changes them. This lesson explains how its query language is built, shows the queries you will use most, and covers the limits that give wrong answers if you ignore them. By the end you should be able to write a query that lists, counts and filters resources across subscriptions.

### What Resource Graph does

Resource Graph keeps an index of your resources and their properties, and lets you search it with the **Kusto Query Language (KQL)**, the same family of language used for Azure Monitor logs. You see only what your account can read: a query covers every subscription in which you have at least Reader access, or only the subscriptions or management groups you name.

You can run queries in the portal's **Resource Graph Explorer**, with `az graph query` in the CLI, or with `Search-AzGraph` in PowerShell. The CLI command comes from an extension that you add once with `az extension add --name resource-graph`, and the PowerShell cmdlet from the `Az.ResourceGraph` module.

### How a query is built

A KQL query starts with the name of a **table** and then passes the rows through steps joined by the pipe character `|`, much like a PowerShell pipeline. The table you use most is `Resources`, which holds most Azure resources. Resource groups and subscriptions live in `ResourceContainers`. Each row has columns such as `name`, `type`, `location`, `resourceGroup`, `subscriptionId`, `tags` and `properties`. You reach inside a property or a tag with a dot, as in `tags.owner` or `properties.hardwareProfile.vmSize`.

The steps you will use most are these. `where` keeps rows that match a condition. `project` chooses which columns to show. `extend` adds a calculated column. `summarize count() by` groups rows and counts them. `order by` sorts, and `limit` caps the rows returned. Here is a first query, which lists every virtual machine in all your subscriptions with its size and location:

```kusto
Resources
| where type =~ 'microsoft.compute/virtualmachines'
| project name, resourceGroup, location, size = tostring(properties.hardwareProfile.vmSize)
| order by name asc
```

Read it from the top. Start with the `Resources` table, keep only rows whose type is virtual machines, show four columns, with the VM size pulled out of the properties and turned into text, and sort by name.

### Case matters in two places

The `type` value is stored in lower case, such as `microsoft.compute/virtualmachines`. The operator `==` compares text exactly and respects letter case, so writing a mixed-case type with `==` returns nothing and gives no error. The operator `=~` ignores case, and is the safe choice when you are not sure how a value was typed. Tag names deserve the same care: a tag called `owner` is not found by a query for `Owner`, and the result is a misleading list of "untagged" resources.

### Counting and finding gaps

Counting is where Resource Graph earns its keep. This query shows what a subscription is made of, by counting resources of each type, largest first:

```kusto
Resources
| summarize count() by type
| order by count_ desc
```

The `count_` column is the one that `count()` creates, and sorting on it puts the most common resource types at the top. A result like this is how you notice, for example, forty unattached disks that nobody remembers creating. The same pattern works for any column: count by `location` to see where resources sit, by `resourceGroup` to see which groups are largest, or by `subscriptionId` to compare subscriptions. To find resources that break a tagging rule, such as having no `owner` tag, filter for a missing value. `isnull` is true when the tag does not exist on the resource, so the query lists exactly those that need attention:

```kusto
Resources
| where isnull(tags.owner)
| project name, type, resourceGroup, subscriptionId
```

### Running a query from the command line

The same query can run in a terminal. Put the query in double quotes and use single quotes for text inside it, so the shell and the query do not fight over the same quote marks. On the first run the CLI may offer to install the extension for you. The `-q` option is short for `--graph-query`, and `--output table` works exactly as it does for other `az` commands, so the formatting lessons from earlier still apply.:

```bash
az extension add --name resource-graph
az graph query -q "Resources | where type =~ 'microsoft.storage/storageaccounts' | project name, location" --output table
```

In PowerShell the same job is done with one cmdlet, which returns objects you can pipe on as in the previous lesson:

```powershell
Search-AzGraph -Query "Resources | summarize count() by location"
```

### Limits that lead to wrong answers

Two limits catch beginners. First, results are capped. The CLI and PowerShell return only a limited number of rows by default, 100 in current versions, and one request has an upper limit of 1,000 rows. A short list is therefore not proof that you have found everything. When you need the true total, count with `summarize` rather than counting rows on screen. Second, the index trails reality. A resource you created a moment ago may not be in it yet, so give it a short time before you decide it is missing. And a resource in a subscription you cannot read will never appear.

### In practice

- Before a cost review, count resources by `location` to spot anything running in a Region you do not use.
- After a tagging policy is introduced, run the "no owner tag" query each week and send the list to the teams who need to fix it.
- Save useful queries in the portal, or in a file in your repository, so a teammate gets the same answer you did.
- To fix what a query finds, use the portal, the CLI or infrastructure as code. Resource Graph only reads.

### Common mistakes

- Typing the `type` value with capital letters and using `==`, so the query returns nothing. Use lower case, or `=~`.
- Concluding that a resource does not exist when your account simply cannot read its subscription, or when it was created a moment ago and is not indexed yet.
- Forgetting that the CLI returns only a limited number of rows by default and treating a short list as the full answer. Use `summarize count()` to check the real total.
- Assuming Resource Graph can change things. It cannot.
- Searching the tag name with the wrong spelling or case, such as `Owner` when the tag is `owner`.

### Key ideas

- Resource Graph queries an index of resources across all the subscriptions you can read, and never changes anything.
- A KQL query starts with a table, usually `Resources`, and passes rows through steps joined by `|`.
- Use `where`, `project`, `summarize count() by` and `order by` for most jobs.
- Use `=~` for case-insensitive comparison, and expect capped results and a short delay in the index.

### Key terms

- **Azure Resource Graph**: an Azure service that queries resource information across many subscriptions at once.
- **Kusto Query Language (KQL)**: the query language used by Resource Graph and Azure Monitor logs.
- **Resource Graph Explorer**: the portal page for writing and running Resource Graph queries.
- **`Resources` table**: the Resource Graph table that holds most Azure resources.
- **Pipe (`|`)**: the character that passes the rows from one query step to the next.

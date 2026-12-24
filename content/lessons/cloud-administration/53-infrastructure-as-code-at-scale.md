# Module 53: Infrastructure as Code at Scale

One Terraform or Bicep file is easy to manage. Fifty files, six engineers and three environments are not. This module covers the habits that keep infrastructure as code reliable as it grows: reusable modules, shared and protected state, drift detection, testing, and Bicep's tools for packaging and cleaning up deployments.

## Lesson 1: Reusable modules and Azure Verified Modules

Module 51 and module 52 showed you how to describe cloud resources in code, in Bicep and in Terraform. Those lessons used one file and one team. Real organisations repeat themselves: every project needs a storage account, a virtual network, a key vault. If each project pastes its own copy of the code, a rule change means hunting through every copy. This lesson teaches you how to package a pattern once as a module, how to pin the version you use, and how to start from Microsoft's published modules instead of writing everything yourself. By the end you should be able to call a module from Terraform and from Bicep and explain why the version matters.

### The problem with copying code

Take an example company, Northwind Traders. Its platform team has written a good storage account definition: encryption on, public access off, TLS 1.2 as the minimum. Ten application teams need storage accounts, so ten teams copy that code into their own repositories and change a name or two. Six months later the security team decides that every storage account must also be zone-redundant, which means the data is copied across separate data centres in one region. Someone now has to open ten repositories and edit ten files, and nobody can say for sure that all ten were done. Some teams will have changed their copy in ways that make the edit awkward. The code has drifted apart even though it started identical.

A **module** solves this. A module is a folder of infrastructure code that other code calls, like a function in a programming language. The caller supplies **inputs**, which Terraform calls input variables and Bicep calls parameters. The module creates its resources and hands back **outputs**, values the caller needs, such as the ID of the storage account it created. When the rule changes, the platform team edits the module once and the ten teams pick up the change when they next choose to upgrade.

### What a module looks like in Terraform and Bicep

In Terraform, any folder of `.tf` files is a module. Suppose Northwind's platform team keeps the storage pattern in `modules/storage`. Its `main.tf` declares the inputs, one resource with the safe settings fixed inside it, and one output:

```hcl
# modules/storage/main.tf
variable "name"                { type = string }
variable "resource_group_name" { type = string }
variable "location"            { type = string }
variable "replication_type" {
  type    = string
  default = "ZRS"
}

resource "azurerm_storage_account" "this" {
  name                          = var.name
  resource_group_name           = var.resource_group_name
  location                      = var.location
  account_tier                  = "Standard"
  account_replication_type      = var.replication_type
  public_network_access_enabled = false
  min_tls_version               = "TLS1_2"
}

output "id" {
  value = azurerm_storage_account.this.id
}
```

A project then calls it with a `module` block. The `source` says where the folder is, and every other line is an input:

```hcl
module "app_storage" {
  source              = "./modules/storage"
  name                = "stnwtappdata001"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
}

output "app_storage_id" {
  value = module.app_storage.id
}
```

Notice what the caller cannot do: it has no input for public network access, so it cannot turn it on by accident. Deciding which settings are inputs and which are fixed is the main design decision in a module. Fixed settings are guarantees; inputs are choices. After you add or change a `module` block, run `terraform init`, which downloads or links the module so that `plan` can read it.

Bicep works the same way. Any Bicep file can be a module, and another file deploys it with the `module` keyword, a name, a path and a `params` block. A module's outputs are read as `<symbolic name>.outputs.<output name>`. Bicep turns modules into nested deployments inside one ARM template, so a module can be given its own `scope` and, if it is called in a loop, deployed several times with different parameters.

### Versions and why you pin them

A module you wrote in the same repository changes only when you change it. A module that comes from a registry, a shared place where versions are published, changes when its author publishes a new version. If your code simply says "use the storage module", the result of a deployment depends on when you run it. A pull request reviewed on Monday could behave differently on Friday.

Module authors therefore number their releases using **semantic versioning**: three numbers, major.minor.patch, such as 0.18.0 or 2.3.1. A patch release fixes a bug, a minor release adds features, and a major release is allowed to break callers by renaming inputs or changing behaviour. Versions that start with 0 are a special case, because the author is saying the design is not settled and any release may contain a break.

You choose a version in the way each tool provides. In Bicep the version is the tag at the end of the module path, and it is exact. In Terraform a `version` argument takes a **constraint**. The operator `~>` means "this version or a newer one, but only in the last number you wrote". So `~> 2.3` allows 2.3, 2.4 and 2.9 but never 3.0, while `~> 0.2.1` allows 0.2.1 and 0.2.9 but never 0.3.0. For a module that has not reached 1.0, constrain to the minor version, because `~> 0.2` would also accept 0.9. For modules, only the constraint protects you. Terraform's lock file, `.terraform.lock.hcl`, records the exact versions of the providers, not of modules.

Upgrading then becomes a deliberate act: change the number in a pull request, run the plan, read what changes, and merge when you are satisfied.

### Azure Verified Modules

Writing a good storage module takes time, and the Azure storage service has dozens of options. Microsoft publishes ready-made modules called **Azure Verified Modules (AVM)**. They are written to one shared specification for both Bicep and Terraform, so they have similar inputs, similar outputs and similar support for common needs such as role assignments, locks, diagnostic settings and private endpoints.

AVM distinguishes **resource modules**, which deploy one main resource together with its closely related child resources (a storage account and its containers, for example), and **pattern modules**, which combine several resources into a recognised design. There are also utility modules that hold helper pieces. In Bicep, AVM modules come from the public Bicep registry, written with the `br/public` alias and a path beginning `avm/res/` for resource modules and `avm/ptn/` for pattern modules. In Terraform they come from the Terraform Registry, in the namespace `Azure`, with names that begin `avm-res-` or `avm-ptn-`.

Using one looks like the module you wrote yourself, with a registry path and a version in place of a folder:

```bicep
module storage 'br/public:avm/res/storage/storage-account:0.18.0' = {
  name: 'storage-deployment'
  params: {
    name: 'stnwtappdata001'
    location: resourceGroup().location
    skuName: 'Standard_ZRS'
    allowBlobPublicAccess: false
  }
}

output storageId string = storage.outputs.resourceId
```

The first line says "from the public registry, the storage account resource module, version 0.18.0". The `params` block holds the inputs, and the final line passes the module's `resourceId` output on. The version is an example; look up the current one in the registry before you use it. Run `az bicep restore` or simply deploy, and Bicep downloads the module into a local cache.

### When to write your own and when not to

Before using any module, read its documentation: the list of inputs, their defaults, and what the module creates. A default that suits one team may break another's rules. A module might create a public endpoint, or add a resource that costs money, and you will only find out if you looked.

Start with a published resource module. Write your own only for something your organisation repeats and that no published module covers, such as "Northwind's standard application landing zone". Keep it small, with few inputs, safe defaults and the outputs other code will need. A module with forty inputs is just the underlying resource with extra steps, and each layer of wrapping makes the code harder to read.

### In practice

Northwind's platform team publishes version 1.1.0 of its storage module after adding zone redundancy as the default. The ten teams do not change anything today. Each opens a pull request that moves its version constraint, runs a plan and reads the result. A typical plan line for an existing storage account shows `~ account_replication_type = "LRS" -> "ZRS"`, an in-place change, and the team checks that the number of changes matches what the module's release notes promised.

To see what a Terraform project is using, run `terraform init` and watch the output: it prints the module source and version it downloaded. In Bicep, `az bicep restore --file main.bicep` downloads every registry module the file references so a build can fail early if a path or tag is wrong.

If a module upgrade shows something you did not expect, such as a resource marked for replacement, stop and read the module's changelog. Do not apply and hope.

### Common mistakes

- Leaving a module on a floating version, or writing `~> 0.2` for a module that has not reached 1.0, and being surprised by a change.
- Writing one giant module with dozens of inputs that nobody understands.
- Copying a module's code into your repository and losing its upgrades.
- Never reading a module's defaults, then finding it created a public endpoint.

### Key ideas

- A module is reusable infrastructure code with inputs and outputs. You fix in the module what must always be true and expose only what callers may choose.
- Terraform calls it a `module` block and runs `terraform init` to fetch it. Bicep calls it a `module` and reads outputs from `.outputs`.
- Registry modules are versioned with semantic versioning, and you pin the version so changes arrive as a reviewed pull request.
- Azure Verified Modules are Microsoft's published resource and pattern modules for Bicep and Terraform. Read their defaults before use.
- Start with a published module and write your own only for a pattern your team repeats.

### Key terms

- **Module**: reusable infrastructure code with inputs and outputs.
- **Azure Verified Modules (AVM)**: Microsoft-backed Bicep and Terraform modules that follow one specification.
- **Resource module**: a module for one main resource and its related child resources.
- **Pattern module**: a module that combines several resources into a standard design.
- **Semantic versioning**: major.minor.patch numbers where a major change may break users.
- **Version constraint**: a Terraform rule such as `~> 0.2.1` that says which module versions are acceptable.

## Lesson 2: Remote state, locking and state repair

Module 52 explained that Terraform keeps a state file, a record of which real resources each block of your code created. On your own laptop that file is harmless. On a team it is the most delicate thing in the project, because every plan and apply depends on it being correct and current. This lesson explains where state should live, how locking stops two people corrupting it, how to protect it, and how to repair the link between code and reality when it breaks. You will be able to configure a remote backend, release a stuck lock safely, and rename or import resources without destroying them.

### Why local state fails a team

Imagine Northwind's networking code. Priya runs `terraform apply` on her laptop and creates a virtual network. Terraform writes `terraform.tfstate` next to her code, recording that the block `azurerm_virtual_network.main` is the real network `vnet-prod`. Her colleague Tom pulls the code from Git, which correctly does not include the state file, and runs `terraform plan`. Tom's copy has no state, so Terraform concludes that nothing exists and proposes to create a network with the same name. The apply fails or, worse, creates duplicates of things that do not conflict.

The fix is a **backend**: the place where Terraform stores state. A **remote backend** keeps one copy in shared storage that every engineer and every pipeline reads and writes. On Azure the usual choice is a blob container in a storage account, using the `azurerm` backend. On AWS it is an S3 bucket. The storage account is created beforehand, by hand or by a separate small configuration, because Terraform cannot store its state in something it has not yet created.

### Configuring the backend

The backend is declared in a `terraform` block:

```hcl
terraform {
  backend "azurerm" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "sttfstate001"
    container_name       = "tfstate"
    key                  = "network-prod.tfstate"
    use_azuread_auth     = true
  }
}
```

The first three lines say where to find the storage account and container. `key` is the name of the blob, the single file inside the container that holds this configuration's state, so different configurations use different keys. `use_azuread_auth = true` makes Terraform sign in to the storage with your Microsoft Entra ID identity (the one you used with `az login`, or a pipeline's identity) rather than with the account's access key. Microsoft Entra ID is the better choice because access follows Azure role assignments such as Storage Blob Data Contributor, can be audited by person, and avoids a shared key that grants everything.

After adding or changing the backend, run `terraform init`. If a local state file already exists, Terraform offers to copy it into the new backend, or you can ask for that directly with `terraform init -migrate-state`. From then on, plan and apply read state from the blob and write it back.

### Locking

Two applies running at once can each read the same state, make different changes and write back, so that one overwrites the other. **State locking** prevents it. Before any operation that might change state, Terraform takes a lock, and anyone else who tries meets an error until the first run finishes. The `azurerm` backend uses Azure Blob Storage's own locking. The S3 backend can lock with a small lock file stored next to the state when you set `use_lockfile = true`. Older S3 setups use a DynamoDB table instead, a method Terraform's documentation now marks as deprecated, so new configurations should use the lock file.

A blocked run prints something like this:

```text
Error: Error acquiring the state lock

Lock Info:
  ID:        3f2c1b7e-0d4a-4a5e-9d3b-2e8f0c1a7b55
  Operation: OperationTypeApply
  Who:       tom@build-agent-04
  Created:   2026-12-23 09:41:12 UTC
```

Read it before acting. Usually the right response is to wait, or to run commands with `-lock-timeout=5m` so Terraform waits for the lock instead of failing at once. Only when you are sure the run died, for example the pipeline agent was killed, do you release the lock with `terraform force-unlock <LOCK_ID>`, using the ID from the message. Forcing a lock open under a running apply is how state gets corrupted.

### Protecting the state

State is more sensitive than it looks. It records the attributes of every resource, and some of those are secrets, such as storage keys or database passwords, stored as plain text. Anyone who can read the state can read them. So the state storage account must be private, reachable only by the people and pipelines that deploy, and the state must never be committed to Git. This is also why `.terraform/` and `*.tfstate` belong in `.gitignore`.

Turn on **blob versioning** for the container. This is an Azure Storage feature that keeps previous versions of a blob when it is overwritten. If a bad apply or a mistake damages the state, you can restore the previous version. For S3, enable bucket versioning for the same reason; Terraform's documentation strongly recommends it.

Finally, split state. Keeping everything for every environment in one file makes each plan slow, makes every change risky, and means a mistake can touch everything. Give each environment, and within it each layer such as networking and applications, its own `key`. A small state has a small **blast radius**, the amount that can go wrong when something does.

### Repairing state

Sometimes code and state stop agreeing, and the fix is to change the state, not the cloud. There are four situations.

You renamed a resource in code, say from `azurerm_storage_account.old` to `azurerm_storage_account.new`. Terraform sees an old address that no longer exists and a new one that does, so it plans to destroy one storage account and create another. Tell it that this is a rename by adding a `moved` block in the code, which is reviewed and repeatable for everyone:

```hcl
moved {
  from = azurerm_storage_account.old
  to   = azurerm_storage_account.new
}
```

The older command `terraform state mv azurerm_storage_account.old azurerm_storage_account.new` does the same by editing the state directly, once, by you. Prefer `moved` on a team, because the command only changes the state that you happen to have run it against.

A resource exists in Azure but not in Terraform, because someone created it in the portal. An `import` block, available from Terraform 1.5, attaches it to a resource block you have written:

```hcl
import {
  to = azurerm_resource_group.legacy
  id = "/subscriptions/<SUBSCRIPTION_ID>/resourceGroups/rg-legacy"
}
```

Here `to` is the address of your resource block and `id` is the Azure resource ID. Run `terraform plan`. If your code describes the real resource exactly, the plan shows an import and no changes. If it differs, the plan shows what would change, and you adjust the code until the plan is clean before applying.

A resource should no longer be managed by this configuration, though it must keep running. `terraform state rm azurerm_storage_account.abandoned` removes it from state without touching Azure. Terraform's documentation also offers `removed` blocks as a code-based alternative to this command. Remember that the resource is now unmanaged: it still exists, still costs money, and no longer appears in any plan.

Last, `terraform state list` shows every address in the state and `terraform state show <address>` displays one resource's recorded attributes, which is the first thing to check when you suspect a mismatch.

### In practice

A pipeline run fails with the lock error above, and Tom is on holiday. You check the pipeline history, see that the run from 09:41 was cancelled, and confirm that no other run is active. Only then do you run `terraform force-unlock 3f2c1b7e-0d4a-4a5e-9d3b-2e8f0c1a7b55`. Terraform asks you to confirm.

A colleague renames a resource to follow a naming standard. The pull request plan says "1 to destroy, 1 to add" on a storage account holding data. You ask them to add a `moved` block, and the plan then shows no change.

### Common mistakes

- Running `force-unlock` while a colleague's apply is still running.
- Editing the state file by hand.
- Storing state in a place with open access, or using the storage account key when Entra ID works.
- Putting every environment in one huge state file.
- Using `state rm` and forgetting the resource is still running in the cloud, now unmanaged.

### Key ideas

- Local state fails for a team, so state goes in a shared remote backend: a blob container on Azure, an S3 bucket on AWS.
- Locking stops two runs changing state at once. Force-unlock only after you are sure no run is active.
- State holds secrets, so keep it private, use Entra ID, never commit it and turn on versioning.
- Separate states per environment and layer keep each plan small and limit the blast radius.
- `moved` records renames, `import` adopts existing resources, and `state rm` stops managing a resource without deleting it.

### Key terms

- **Backend**: where Terraform stores its state.
- **State lock**: a marker that stops two runs from changing state together.
- **Import**: attaching an existing cloud resource to the state.
- **`moved` block**: a code record that a resource was renamed or relocated.
- **Blob versioning**: keeping older versions of a file so changes can be rolled back.
- **Blast radius**: how much can be affected when a change goes wrong.

## Lesson 3: Drift detection and reviewing plans

The code in your repository says what the infrastructure should be. The cloud contains what it is. They start out equal, and then people change things: an engineer opens a firewall rule in the portal during an outage, a policy adds a tag, another tool resizes a disk. This difference is called **drift**, and it matters because your next deployment will either undo those changes or fail in confusing ways. This lesson teaches you to detect drift in Terraform and Bicep, to decide what to do about it, and to read a plan well enough that you catch a destructive change before approving it.

### How drift happens and why it hurts

Take Northwind's production network. The Terraform code defines a network security group, a set of firewall rules, that allows only port 443. During an incident a support engineer adds a rule in the portal allowing port 3389, remote desktop, from anywhere, to reach a server, and never removes it. The code does not mention that rule. Three things can now happen at the next `terraform apply`. Terraform may remove the rule, which breaks whatever the engineer was doing. It may ignore it, and the exposed port stays. Or the change may have touched something Terraform manages in a way that makes the apply fail.

Drift comes from portal edits, emergency fixes, scripts and other tools, and Azure Policy actions that modify resources. Not all of it is bad. The risk is not knowing. A team that detects drift quickly decides each case deliberately; a team that finds out during a release decides under pressure.

### How Terraform sees drift

When you run `terraform plan`, Terraform first **refreshes**: it asks the cloud for the current state of every resource it manages and compares that with the state file. Then it compares your code with the result and lists the changes needed to make reality match the code. Drift therefore appears in an ordinary plan as changes you did not write. In Northwind's case, the plan would show the extra security rule as something to destroy.

To look at drift alone, use a refresh-only plan:

```bash
terraform plan -refresh-only
```

This compares state with real resources and reports differences, and proposes nothing about your code. If the changes are acceptable, `terraform apply -refresh-only` updates the state file to match reality, again without changing any cloud resource. Be clear about what that does: it records the portal change as the new normal in the state, but the code still disagrees, so the next ordinary plan still shows the difference. To adopt a change properly, you then edit the code through a pull request.

That gives you two ways to resolve each drift. **Revert** it by running an ordinary apply so the code wins; use this when the change was a mistake or a forgotten emergency fix. **Adopt** it by updating the code, through review, so that it describes what now exists; use this when the change was right.

### Finding drift automatically

You do not want to find drift by accident. A scheduled pipeline can run a plan every night. Terraform can report the outcome in the **exit code**, the number every command returns to the shell or pipeline so that it can decide what to do next. With `-detailed-exitcode`, 0 means success with no changes, 1 means an error, and 2 means success with changes present:

```bash
terraform plan -refresh-only -detailed-exitcode
echo $?
```

The first line runs the check and the second prints the exit code of the last command. If the pipeline reads 2 on a night when no code was merged, someone changed something outside Terraform. Make that fail the step and notify the team. Without a schedule, drift reports pile up unnoticed until they are hundreds of lines long and nobody can tell what matters.

Bicep and ARM deployments have a built-in preview called **what-if**, which module 51 introduced. It compares a template and parameters with what exists in a resource group and lists what a deployment would create, modify or delete:

```bash
az deployment group what-if \
  --resource-group rg-app-prod \
  --template-file main.bicep \
  --parameters main.prod.bicepparam
```

Unlike Terraform, Bicep has no state file, so what-if compares directly with Azure. Run it on a schedule against production and anything it reports without a merged change is drift. Its output can include some noise, such as properties Azure fills in, so treat it as a guide to read, not an exact diff.

### Reading a plan

A plan is your main safety check, and a plan you did not read is not a check. Each line begins with a symbol. `+` means create, `-` destroy, `~` change in place, and `-/+` destroy and then re-create. Terraform also shows data sources it reads with `<=`. In-place changes are usually mild. Anything with `-` or `-/+` deserves a pause.

Next to a changed argument you may see the words **forces replacement**:

```text
  # azurerm_mssql_database.orders must be replaced
-/+ resource "azurerm_mssql_database" "orders" {
      ~ collation = "SQL_Latin1_General_CP1_CI_AS" -> "Latin1_General_100_CI_AS" # forces replacement
    }

Plan: 1 to add, 0 to change, 1 to destroy.
```

This says changing the collation, the database's text sorting rules, cannot be done in place. Terraform will delete the database and build a new empty one. For a database or a data disk that is data loss, so you stop and find a safer path rather than approving.

Review in a fixed order. First find every destroy or replacement. Then look at changes to identity, networking and security rules, because those carry risk even when small. Then skim the rest, and finally ask whether the totals match what the pull request claims. A pull request called "add a tag" that plans 14 changes needs an explanation.

### Applying exactly what was reviewed

If you run `terraform plan` to review, then `terraform apply` later, the second command plans again, and the world may have changed between the two. Save the plan instead:

```bash
terraform plan -out=tfplan
terraform show tfplan
terraform apply tfplan
```

The first command writes the plan to a file called `tfplan`. The second prints it so people can review it. The third applies exactly that plan and nothing else, and refuses if the state has moved on since. A saved plan can contain secret values in clear text, so store it as carefully as state and delete it afterwards.

### Controlling noise and protecting critical resources

Some differences are harmless, such as a tag that Azure Policy adds to every resource. They would appear in every plan and train people to ignore plans. Silence a specific one inside the resource with `lifecycle { ignore_changes = [tags] }`. Use it narrowly, because each ignored argument is one Terraform no longer manages. The opposite tool is `lifecycle { prevent_destroy = true }`, which makes Terraform refuse any plan that would destroy that resource, a cheap guard for databases and state storage.

### In practice

The nightly pipeline fails with exit code 2 at 02:00 and the report shows one change: the security rule for port 3389. You check the portal activity log, find the engineer, learn the incident ended last week, and revert by running the pipeline's normal apply. Next time, adopting would have meant a pull request adding the rule to the code with a reason.

### Common mistakes

- Approving a plan without reading the destroy lines.
- Re-running `plan` between approval and apply, so the applied plan differs from the reviewed one. Save the plan file instead.
- Ignoring nightly drift reports until they become hundreds of lines.
- Using `ignore_changes` so widely that Terraform no longer manages anything real.

### Key ideas

- Drift is the gap between code and the real cloud, caused by portal edits, emergency fixes, other tools and policy actions.
- Terraform shows drift during plan, or alone with `-refresh-only`. Bicep shows it through what-if.
- A nightly plan with `-detailed-exitcode` returns 2 when changes exist. A 2 with no merged code means drift.
- Resolve each drift deliberately: revert it by applying the code, or adopt it by changing the code through review.
- Read plans for destroy and forces-replacement first, and apply a saved plan so the reviewed plan is the applied one.

### Key terms

- **Drift**: a difference between real infrastructure and its code.
- **Refresh-only plan**: a plan that compares state with reality without proposing code changes.
- **What-if**: the Bicep and ARM preview of what a deployment would change.
- **Forces replacement**: a change that needs the resource to be deleted and created again.
- **Exit code**: the number a command returns so a script or pipeline can act on the result.

## Lesson 4: Testing infrastructure as code

Infrastructure code has bugs like any other code: a typo in a variable, a setting that quietly opens a database to the internet, a module upgrade that renames an input. The difference is the cost. A bug in a web page annoys users; a bug in infrastructure code can delete a database. Testing catches problems before they reach production, and because the checks run automatically, nobody has to remember them. This lesson sets out the layers of checks from cheapest to dearest, shows how to write a Terraform test, and explains when to use real deployments.

### Test in layers, cheapest first

No single test finds everything, and the slow ones cost money, so you stack checks. Each layer runs only if the cheaper one before it passed.

| Layer | Question it answers | Example tools | Cost |
| --- | --- | --- | --- |
| Formatting and syntax | Is the code well-formed? | `terraform fmt`, `terraform validate`, `bicep build` | Seconds, free |
| Linting | Does it contain known mistakes? | TFLint, `bicep lint` | Seconds, free |
| Security scanning | Does it set risky options? | Checkov, Trivy, PSRule for Azure | Seconds, free |
| Plan-level tests | Does the planned result meet our rules? | `terraform test` | Seconds to minutes |
| Real deployment | Does it work in the cloud? | Terratest, a test subscription | Minutes, costs money |

Continue with Northwind's storage module from lesson 1. The first three layers need no cloud account at all, which is why they run on every pull request. The reason for the order is cost and speed: a formatting error should fail in two seconds, not after a ten-minute deployment that was doomed from the start. Each layer also catches a different kind of mistake, so passing one tells you nothing about the next.

### Syntax, linting and security scanning

Start with the formatters and validators. `terraform fmt -check -recursive` reports files that are not in Terraform's standard layout, and fails if any are. `terraform validate` checks that the configuration is internally consistent: attribute names exist, types match, referenced variables are declared. It needs providers downloaded, so run `terraform init -backend=false` first, which prepares providers and modules while skipping the remote state, since a test run should not touch state. For Bicep, `bicep build main.bicep` compiles the file and fails on syntax errors, and `bicep lint main.bicep` applies a set of rules that flag problems such as unused parameters, unused variables or hard-coded environment URLs.

Validation means "this is legal code", not "this is safe". A storage account that allows public access passes `validate` perfectly. Linters go further. **Linting** is automatic checking of code for common mistakes. TFLint knows the details of the Azure provider and catches things `validate` cannot, such as a virtual machine size that does not exist.

Security scanners read the code for risky settings without deploying anything, which is called **static analysis**. Checkov and Trivy (which took over the older tfsec tool) scan Terraform for things like storage with public access, network rules open to the whole internet, or disks without encryption. PSRule for Azure checks Bicep and ARM templates against Azure's Well-Architected guidance. Each finding names a rule, so you can fix the code or record why the rule does not apply.

### Testing a plan with terraform test

Linters check patterns they already know. To check your own rules, such as "our storage module must never allow public network access", write a test. Terraform has a built-in framework, `terraform test`, available from Terraform 1.6. It looks for files ending `.tftest.hcl`, and each file holds one or more `run` blocks. A run executes a plan or an apply, then checks `assert` blocks, each with a condition that must be true and a message printed when it is not.

```hcl
# tests/storage.tftest.hcl
mock_provider "azurerm" {}

variables {
  name                = "stnwtapptest001"
  resource_group_name = "rg-test"
  location            = "westeurope"
}

run "storage_is_private" {
  command = plan

  assert {
    condition     = azurerm_storage_account.this.public_network_access_enabled == false
    error_message = "Storage must not allow public network access."
  }
}
```

Read it from the top. `mock_provider "azurerm" {}`, available from Terraform 1.7, replaces the real Azure provider with a fake one that returns made-up data, so the test needs no credentials, no subscription and no network. `variables` supplies the inputs for the module under test, assuming the test is run from the module's folder. The run block uses `command = plan`, so Terraform plans but creates nothing, and then the assert checks one attribute of the planned storage account. Run the tests with `terraform test`. A failing assertion fails the command, which fails the pipeline.

Notice that this test protects the guarantee from lesson 1. If someone edits the module and flips the setting, the test fails in the pull request, before anyone applies it. Write a test for each promise a module makes, and include at least one bad input, such as a name that is too long, to prove the module rejects what it should.

### Real deployments and policy checks

A mock proves your logic but not that Azure accepts it. Names can clash, a region can lack a size, a permission can be missing. **Integration tests** deploy real resources into a throwaway resource group or a separate test subscription, check that they work, and destroy them afterwards. Terratest, a library written in Go, is one common tool; a plain pipeline script that applies, runs `az` commands to check results and runs `terraform destroy` can do the same. These tests are slow and cost money, so run them when a pull request is merged or nightly instead of on every commit. Give the test subscription a budget alert, and make the destroy step run even when the checks fail, or abandoned resources will keep billing.

Organisations also write their rules as code. **Policy as code** tools such as Open Policy Agent with its Conftest command check a saved plan against company rules, for example "every resource must have an owner tag" or "no resource outside two approved regions". This is the same idea as a `terraform test` assertion, but the rules live in one shared place and apply to every project.

For Bicep, `az deployment group validate --resource-group rg-app-test --template-file main.bicep` sends the template to Azure's resource manager to check it without deploying. It catches errors that a local build cannot, such as a missing required property for that resource type, though it still cannot prove the deployment will succeed.

### Running the checks in the pipeline

All of these belong in the pull request pipeline, which module 55 covers in detail, so that a failing check blocks the merge. A basic job runs, in order:

```bash
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
tflint
checkov -d .
terraform test
```

The order is cheapest first, so a formatting mistake fails in seconds without waiting for the slower steps. `checkov -d .` scans the current directory. Each command returns a non-zero exit code on failure, which is how the pipeline knows to stop. Because the pipeline runs on every pull request, the rules are applied to everyone equally, including the person who is in a hurry, and a reviewer can trust a green result instead of re-checking the basics by eye.

### In practice

A teammate edits the storage module and sets `public_network_access_enabled = true` to make a quick test easier. They open a pull request, and the pipeline runs. `terraform fmt`, `validate` and TFLint pass. Checkov reports a finding for storage accounts that allow public network access, and the `storage_is_private` test fails with the message you wrote. The merge is blocked, the teammate reads the message, and puts the setting back. No human reviewer had to spot a one-line change.

### Common mistakes

- Treating `validate` as proof the code is safe. It only checks syntax.
- Running expensive integration tests on every commit instead of on merge or nightly.
- Leaving test resources behind and paying for them.
- Ignoring security scanner findings until the list is too long to fix.
- Testing only the happy path and never a bad input.

### Key ideas

- Stack checks from cheapest to most expensive: format and syntax, lint, security scan, plan-level tests, real deployment.
- `terraform validate` and `bicep build` check syntax only. Linters and scanners find known risky patterns.
- `terraform test` runs `.tftest.hcl` files; with `command = plan` and a mock provider it checks your rules without a cloud account.
- Integration tests deploy real resources into a test subscription and must always clean up.
- The checks run in the pull request pipeline so a failure blocks the merge.

### Key terms

- **Linting**: automatic checking of code for common mistakes and style problems.
- **Static analysis**: examining code without deploying it.
- **`terraform test`**: Terraform's built-in test framework.
- **Mock provider**: a fake provider that returns made-up data so a test needs no cloud.
- **Integration test**: a test that deploys real resources and checks them.
- **Policy as code**: company rules written as checks that run automatically.

## Lesson 5: Bicep deployment stacks and template specs

Module 51 taught you to deploy Bicep with `az deployment group create`. That command has two gaps that matter at scale. First, it only adds and updates. If you delete a resource from the Bicep file and deploy again, the resource stays in Azure. Second, a template that lives in a Git repository has no controlled way to reach the teams that need it. Azure fills these with **deployment stacks** and **template specs**. This lesson explains both, shows the commands, and tells you when to use a stack, a template spec or a registry module.

### The gap in plain deployments

Return to Northwind. The application team's Bicep file creates a storage account, an app service and a database. Months later they decide the database is no longer needed and delete its block from the file. They run `az deployment group create` again, and the deployment succeeds. The database is still there, running and billing, because a standard deployment only creates or updates what the template lists. It has no memory of what an earlier deployment created.

Terraform does not have this problem, because its state file records every resource it created and a plan shows the removal. CloudFormation, AWS's template service, does not have it either, since a stack there tracks its resources and deletes the removed ones on update. Bicep needs a feature that does the same job, and that is the deployment stack.

### What a deployment stack does

A **deployment stack** is an Azure resource that manages a group of resources as one unit. You give it a Bicep file, and it deploys the resources, as a normal deployment would, and remembers which resources it manages. When you update the stack with a changed file, it compares the new list with the remembered one. Resources that dropped out of the template are "unmanaged", and the stack decides what to do with them according to a setting.

You can create a stack at three scopes: a resource group, a subscription or a management group. The commands are `az stack group create`, `az stack sub create` and `az stack mg create`. There is no separate update command in the Azure CLI: running create again with the same name updates the stack. These commands need Azure CLI 2.61.0 or later.

```bash
az stack group create \
  --name stack-app-prod \
  --resource-group rg-app-prod \
  --template-file main.bicep \
  --parameters main.prod.bicepparam \
  --action-on-unmanage deleteResources \
  --deny-settings-mode denyDelete
```

`--name` names the stack, `--resource-group` says where it lives, and `--template-file` and `--parameters` are the same Bicep file and parameter file you would pass to a normal deployment. The last two options are the new part, and the next two sections explain them. The Azure CLI requires both options on every `az stack` create command, so there is no default to fall back on: you always choose what happens to removed resources and whether to protect the managed ones.

### Deciding what happens to removed resources

`--action-on-unmanage` says what the stack does with resources that are no longer in the template, whether you removed them or you delete the whole stack. It has three values:

| Value | Effect |
| --- | --- |
| `detachAll` | Leave the resources and resource groups in Azure, but stop managing them. |
| `deleteResources` | Delete the resources, but keep any resource groups. |
| `deleteAll` | Delete the resources and the resource groups. |

When Northwind's team removes the database block and updates the stack with `deleteResources`, the database is deleted by the same command, with no cleanup step to forget. With `detachAll` it would remain, as with a plain deployment, but the stack would stop managing it and it would be a leftover you can find. Because `deleteAll` removes resource groups together with everything inside them, use it only when the stack owns the whole group. Even then, anything in the group that the stack does not manage prevents the group from being deleted.

Before you update a stack, preview the result with the stack what-if feature, which reports which resources would be created, changed, detached or deleted. A deletion setting is only safe if you have seen what it will delete.

### Protecting managed resources with deny settings

Drift, which lesson 3 described, comes from people editing things outside the code. A stack can prevent much of it. `--deny-settings-mode` places a **deny assignment** on the managed resources, a rule that blocks certain operations whoever tries them. `none` blocks nothing. `denyDelete` blocks deletion. `denyWriteAndDelete` blocks both edits and deletion. The rule applies to everyone, even a subscription Owner, unless you exclude them. Excluded principals, up to five, are named with `--deny-settings-excluded-principals`, and the guidance is to exclude a Microsoft Entra group, such as the platform team or the pipeline's identity, so that membership can change without touching the stack.

Two limits are worth knowing. Deny settings cover the control plane, the Azure management operations such as creating or deleting a resource, but not the data plane, so they do not stop someone writing a blob into a storage account. They also apply to resources the template explicitly declares, not to resources Azure creates implicitly. Changing a stack with deny settings needs permissions beyond ordinary contributor access, which Azure provides as the built-in roles Azure Deployment Stack Contributor and Azure Deployment Stack Owner; only the Owner role manages the deny assignments themselves.

### Template specs

The second gap is distribution. Suppose the platform team's `main.bicep` for a standard application environment sits in a Git repository. To let ten teams deploy it, you either make the repository broadly readable or each team keeps its own copy, and copies diverge. A **template spec** is a versioned template stored in Azure as a resource, in a resource group. Because it is an Azure resource, Azure role-based access control decides who may read and deploy it: teams get the Template Spec Reader role and can deploy it without ever being able to read or edit your repository.

You publish a version with `az ts create`, which compiles the Bicep into an ARM template and stores it:

```bash
az ts create \
  --name storage-baseline \
  --version 1.0.0 \
  --resource-group rg-platform-specs \
  --location westeurope \
  --template-file main.bicep
```

Publishing does not deploy anything; it only stores a version. A team deploys by passing the version's resource ID in place of a file:

```bash
az deployment group create \
  --resource-group rg-app-prod \
  --template-spec "/subscriptions/<SUBSCRIPTION_ID>/resourceGroups/rg-platform-specs/providers/Microsoft.Resources/templateSpecs/storage-baseline/versions/1.0.0"
```

The version is part of the ID, so a team deploys a specific version, much like pinning a module. Versions are free text, and semantic versioning works well. Azure allows an existing version to be updated, but treat published versions as fixed and publish 1.0.1 instead, so that what one team deployed last month can be reproduced.

### Choosing between a registry module, a template spec and a stack

These tools answer different questions, so they combine instead of competing. A Bicep module from a registry, either AVM or your own private registry, is for reuse inside other Bicep files, and can only be deployed from another Bicep file. A template spec suits a complete, pre-approved deployment that people run directly, from the CLI, a pipeline or the portal, with their own parameters. A deployment stack is a way of deploying whichever template you have, and it adds tracking, cleanup and protection. A stack can even be created from a template spec.

On AWS the pieces map as follows: a CloudFormation stack already tracks and removes what it created, and a StackSet deploys one template to many accounts and regions. Terraform tracks the same things through state, which is why lesson 2 treats it so seriously.

### In practice

Start new stacks cautiously. Create the first one with `--action-on-unmanage detachAll` and `--deny-settings-mode none`, which behaves like a normal deployment but records what it owns. Look at what it manages with `az stack group list --resource-group rg-app-prod`. Once the team trusts the template and a what-if preview matches expectations, tighten to `deleteResources` and `denyDelete`.

To retire an environment, one command removes everything the stack manages:

```bash
az stack group delete --name stack-app-prod \
  --resource-group rg-app-prod \
  --action-on-unmanage deleteAll
```

Before running it, confirm that nothing else shares the resource group.

### Common mistakes

- Using `deleteAll` on a stack that shares a resource group with other things.
- Turning on `denyWriteAndDelete` without an emergency plan, then locking out the team during an incident. Exclude a break-glass group.
- Changing a published template spec version in place instead of publishing a new one.
- Assuming a normal `az deployment` removes resources dropped from the template. It does not.

### Key ideas

- A normal Bicep deployment only creates and updates. Resources removed from the template stay in Azure.
- A deployment stack remembers what it manages. `--action-on-unmanage` (`detachAll`, `deleteResources`, `deleteAll`) decides what happens to resources that leave the template.
- Deny settings (`denyDelete`, `denyWriteAndDelete`) block changes from outside the stack, even by Owners, unless an excluded principal is named. They cover the control plane only.
- A template spec stores a versioned template as an Azure resource, shared and controlled through RBAC.
- Registry modules suit reuse inside Bicep, template specs suit whole pre-approved deployments, and stacks add tracking and cleanup to either.

### Key terms

- **Deployment stack**: an Azure resource that manages a group of resources deployed from one template.
- **Action on unmanage**: the setting that says what happens to resources removed from the template.
- **Deny settings**: protection that blocks changes to stack-managed resources from outside the stack.
- **Template spec**: a versioned template stored in Azure for others to deploy.
- **StackSet**: a CloudFormation feature that deploys one template to many accounts and regions.

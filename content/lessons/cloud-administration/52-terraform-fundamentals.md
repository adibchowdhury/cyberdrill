# Module 52: Terraform Fundamentals

Terraform is a widely used infrastructure as code tool that works across Azure, AWS and many other platforms with one workflow. This module covers what Terraform does, providers, resources and variables, state, the plan, apply and destroy cycle, and modules.

## Lesson 1: What Terraform does

Building cloud resources by clicking through a portal works for one virtual network. It stops working when you need the same network in three environments, when a colleague asks how the production one was set up, or when something is deleted and has to be rebuilt exactly. **Infrastructure as code** solves this by writing the infrastructure down as files, so that it can be reviewed, stored, repeated and rebuilt. Terraform is one of the most widely used tools for the job. By the end of this lesson you will know what Terraform is, how its write, plan, apply workflow runs, why it keeps a state file, and how it differs from the cloud providers' own tools.

### Describing what you want

Terraform is **declarative**. You do not write the steps for creating a virtual network, such as "call this API, wait, then call that one". You write a description of the network you want to exist: its name, region and address range. Terraform works out what has to be done to make reality match the description. If the network already exists and matches, nothing happens. If one setting differs, only that setting changes.

The description is written in **HCL**, the HashiCorp Configuration Language, in files whose names end in `.tf`. A folder of `.tf` files that belong together is called a **configuration**. Terraform reads every `.tf` file in the folder as one configuration, so splitting the files by purpose is for human readers only. A common layout is `main.tf` for the resources, `variables.tf` for inputs, `outputs.tf` for values to show at the end, and `providers.tf` for provider and version settings.

### Write, plan, apply

The everyday workflow has three steps. First you **write** or edit the configuration. Second you run `terraform plan`, which compares your files with what exists and prints a **plan**: a list of what Terraform would create, change or delete. Nothing has changed yet, and you can read the plan the way you would review a colleague's code change. Third, if the plan is what you intended, you run `terraform apply`, which carries it out.

The plan step is Terraform's most important safety feature. Compare it with doing the same work by hand in a portal, where each click takes effect immediately and there is no preview. Because the plan comes first, a typo that would delete a database shows up as a line starting with a minus sign before anything is deleted. The next lessons spend time on how to read it.

### Why Terraform keeps state

To compare your files with reality, Terraform has to know which real resources came from which block of code. It cannot guess from names alone, because many resources have similar names and some have none. So Terraform keeps a **state** file, a record that links each resource in the code to a real object in the cloud, with its ID and settings at the time of the last run. Lesson 3 covers why the state matters and how to protect it. For now, remember that three things are compared in every plan: your code, the state and the live resources.

### One tool for several clouds

Each cloud has its own native tool: Bicep and ARM templates for Azure, CloudFormation for AWS. They are excellent at their own cloud and know about new features first, but they manage only that cloud. Terraform uses the same commands and file format for Azure, AWS, Google Cloud and many other services, including things that are not clouds, such as DNS providers or monitoring tools. A team that runs several of these learns one workflow.

Be careful about what this does and does not mean. Terraform is **cloud-neutral**, not cloud-portable. An Azure virtual network is written as `azurerm_virtual_network` and an AWS one as `aws_vpc`, and they have different arguments. Moving a workload to another cloud still means rewriting the resources. What you reuse is the skill and the workflow, not the code.

Terraform's licence changed in 2023, and a community fork called **OpenTofu** was created. The two use the same configuration language and the same workflow, so everything in this module applies to both. The OpenTofu command is `tofu` instead of `terraform`.

### Working like a software team

Because the infrastructure is now text, keep it in Git and review changes the way you review application code. A pull request that changes a firewall rule shows exactly which line changed, who proposed it and who approved it, which no portal can match. Many teams also run the plan automatically on each pull request so reviewers can see its effect before approving. The same history helps in an incident: if the network broke on Tuesday, the commit log shows what changed on Tuesday, and you can revert the file and apply again.

### In practice

You are asked to prepare a folder for a new test network. Create the files in a folder named `network`:

```text
network/
  main.tf         resources
  variables.tf    input variables
  outputs.tf      values to show after apply
  providers.tf    provider and version settings
```

Check the installed version, tidy the formatting and check the files for mistakes:

```bash
terraform version
terraform fmt
terraform validate
```

`terraform version` prints the Terraform version and any providers already downloaded, which tells you whether you are running what the team expects. `terraform fmt` rewrites the files into the standard layout so that diffs only show real changes. `terraform validate` checks syntax and internal consistency, such as a reference to a variable that does not exist, without contacting any cloud. Run these two before every commit.

### Common mistakes

- Thinking Terraform code runs unchanged on every cloud. It does not.
- Skipping `plan` and applying without reading what will happen.
- Using Terraform to change a resource that another tool or person also manages, so the two keep undoing each other.
- Keeping everything in one huge file, which is hard to review.

### Key ideas

- Terraform is declarative: you describe the end state in HCL and it works out the steps.
- The workflow is write, plan, apply, and the plan previews every change before it happens.
- State links the code to the real resources so Terraform can compare the two.
- Terraform is cloud-neutral in workflow, not in code. OpenTofu is a compatible fork.
- Keep the files in Git and review them like application code.

### Key terms

- **Infrastructure as code**: describing infrastructure in files that can be stored, reviewed and repeated.
- **HCL**: the configuration language Terraform uses.
- **Plan**: the preview of changes Terraform would make.
- **Apply**: carrying out the planned changes.
- **State**: Terraform's record of the resources it manages.
- **OpenTofu**: an open-source fork of Terraform with the same workflow.

## Lesson 2: Providers, resources and variables

Terraform's core knows nothing about Azure. It does not know what a virtual network is, or how to ask Azure to create one. All of that knowledge comes in separate plugins. This lesson follows a small configuration from the top: how Terraform learns to talk to Azure, how a resource is declared, how one resource refers to another, and how variables keep the values out of the code. By the end you will be able to read and write a configuration that creates a resource group, and explain every line of it.

### Providers teach Terraform a platform

A **provider** is a plugin that knows how to manage one platform. The `azurerm` provider manages Azure through Azure Resource Manager, `aws` manages AWS and `random` generates random values. Each provider adds its own resource types. You tell Terraform which providers you need in a `required_providers` block, with a **source** (who publishes it) and a **version constraint** (which versions are acceptable).

The version constraint matters more than it looks. Providers release often, and a new release can rename an argument or change a default. `version = "~> 4.0"` means "any 4.x release, but not 5.0". Without a constraint, a colleague running Terraform a month later could get a different provider and a different plan from the same code. A file called `.terraform.lock.hcl` also records the exact versions chosen, and you commit it to Git so the whole team uses the same ones.

`terraform init` is the command that reads the configuration and downloads the providers into a hidden `.terraform` folder. You run it first in any new folder, and again after you add a provider or a module.

### Authenticating without secrets in code

The provider also needs permission to act on your behalf. The simplest way to start is to run `az login` first, and the provider uses your Azure CLI session. Pipelines use a service principal or a managed identity with the right role assignments, as module 51 explained for deployments. The rule is the same either way: credentials come from the environment or an identity, never from values typed into `.tf` files that go to Git. A subscription ID is not a secret, but pass it as a variable so the same code can target different subscriptions. If a run fails with an authorisation error, the cause is almost always the identity rather than the code: check which account `az account show` reports and whether it holds a role such as Contributor on the target scope.

### Resources, and how they refer to each other

A **resource** block declares one object that Terraform manages:

`resource "azurerm_resource_group" "main" { ... }`

It has two labels. The first, `azurerm_resource_group`, is the **type**, which says what kind of thing it is and which provider handles it. The second, `main`, is a **local name** you choose, used only inside your code to refer to this block. Inside the braces are the arguments, such as `name` and `location`.

Resources usually depend on each other. A virtual network lives in a resource group, so it needs the group's name. You write that as a reference: `azurerm_resource_group.main.name`, which means the `name` of the resource of type `azurerm_resource_group` called `main`. A reference does two jobs. It reads the value, and it also tells Terraform that the network depends on the group, so Terraform builds the group first. You rarely have to state an order yourself, because the references define it, and independent resources are built in parallel.  If you ever need an order that no value implies, a `depends_on` argument states it explicitly, but a reference is better because it also documents why the dependency exists.

A **data source** is a read-only lookup. It lets your code use something that already exists without managing it, such as a resource group created by another team. It has the same shape as a resource but starts with the word `data`, and Terraform will never change or delete what it reads.

### Variables, outputs and locals

Hard-coding every value makes a configuration usable once. **Variables** are its inputs: a `variable` block names one, gives its type and optionally a default and a description. You set values on the command line, in a `.tfvars` file or through environment variables, so one configuration can build `test` and `prod`. **Outputs** are the opposite direction: values the configuration reports after it runs, such as the ID of the network you just built, which another configuration or a person may need. **Locals** are named values calculated inside the configuration, so you do not repeat an expression.

### In practice

You are asked to create the first building block for a test network. This configuration pins the provider, declares two variables and creates a resource group:

```hcl
terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }
}

provider "azurerm" {
  features {}
  subscription_id = var.subscription_id
}

variable "subscription_id" {
  type = string
}

variable "location" {
  type    = string
  default = "uksouth"
}

resource "azurerm_resource_group" "main" {
  name     = "rg-net-test"
  location = var.location
}
```

The `terraform` block sets the requirements. The `provider` block configures `azurerm`; recent versions require `subscription_id`, and an empty `features {}` block is required too. `subscription_id` has no default, so Terraform will ask for it unless you supply it through a `.tfvars` file or the environment variable `ARM_SUBSCRIPTION_ID`. Either route keeps the value out of the code, which is why the same files can safely be run against a test subscription and a production one. `location` has a default, so it is optional. The resource uses `var.location` to read it.

Sign in and download the provider:

```bash
az login
terraform init
```

`init` prints that it is installing `hashicorp/azurerm` at a chosen version, and ends with a success message. If it fails to find the provider, check the `source` spelling first.

### Common mistakes

- Forgetting `terraform init` after adding a provider or module, which produces a "provider not installed" error.
- Leaving the provider version unpinned.
- Hard-coding subscription IDs or secrets in `.tf` files that go to Git.
- Mixing up the type label and the local name in a reference.

### Key ideas

- A provider is the plugin that lets Terraform manage one platform, and `terraform init` downloads it.
- A resource has a type and a local name, and references between resources set the build order.
- A data source reads something that already exists and does not manage it.
- Variables take values in, outputs report values out, and locals hold calculated values.
- Pin provider versions, and take credentials from your sign-in or identity, never from the files.

### Key terms

- **Provider**: the plugin that manages a platform's resources.
- **Resource**: a block declaring one managed object.
- **Data source**: a read-only lookup of something that exists.
- **Variable**: an input to a configuration.
- **Output**: a value a configuration reports after it runs.
- **`terraform init`**: the command that prepares a working folder and downloads providers.

## Lesson 3: State and why it matters

Suppose you ran a configuration yesterday that created a resource group named `rg-net-test`, and today you run it again. Terraform must decide whether to create a group or leave the existing one alone. The code alone cannot answer that, and asking the cloud "is there something called rg-net-test?" is not safe, because it might be someone else's. The answer comes from state. By the end of this lesson you will know what state contains, why it can hold secrets, how teams share it safely, and what to do when reality drifts away from it.

### What the state file is

Terraform stores its **state** in a file, `terraform.tfstate` by default, in the folder where you run it. It maps each resource block in your code to a real object, keeping the object's ID and its attributes as Terraform last saw them. When you plan, Terraform compares three things: your code, the state, and the actual resources, which it reads through the provider. A resource in the code but not in the state will be created. A resource in the state but removed from the code will be destroyed. A resource in both, with different settings, will be changed.

This also explains the danger. If the state is deleted, Terraform forgets that it built anything. The next plan then wants to create everything again, and those creations fail or make duplicates. If the state is damaged or out of date, plans become wrong. So state is something to protect, not a temporary by-product.

### State holds secrets

State records every attribute of every resource, including ones the cloud generates, such as an administrator password you let Terraform create or a storage account key. These are stored as readable text. The consequence is that anyone who can read the state can read those secrets. State must never be committed to Git, emailed or kept in a widely readable folder, and the Git ignore file should list `terraform.tfstate`, its backups and the `.terraform/` folder.  Marking a variable or output as `sensitive` hides it in the console, but it does not remove it from the state, so the only real protection is controlling who can read the file.

### Remote state for teams

A state file on one laptop is fine for learning. A team needs one shared copy, because two people with two copies will each believe the other's resources do not exist. A **backend** is where state is stored, and a **remote backend** keeps it in shared storage. On Azure the usual choice is the `azurerm` backend, which stores state as a blob in a container of a storage account. On AWS it is the `s3` backend, with a bucket.

Sharing creates a second problem: two people running `apply` at the same moment could both write the state and corrupt it. **State locking** prevents that. When a run starts, it takes a lock, and anyone else who tries gets an error saying the state is locked, along with who holds it. The `azurerm` backend supports locking with Azure Blob Storage's own capabilities. The S3 backend's locking is opt-in: you set `use_lockfile = true`, which stores a lock file next to the state. Older S3 setups used a DynamoDB table for locks, which is now deprecated.

### Drift: when the real world changes

**Drift** is when a real resource no longer matches what the state and code say, because someone changed it in the portal or another tool did. Terraform notices at the next plan, since it reads the live resources. You then choose. If the manual change was a mistake, apply the configuration and Terraform puts it back. If the change was wanted, update the code to match, so the next plan shows no change. A plan that suddenly wants to change something you did not touch is usually drift, and finding out who changed it is worth the time before applying.

### Inspecting and adopting resources

You do not edit the state by hand. Terraform has commands for looking at it. `terraform state list` shows every resource it tracks, and `terraform state show <address>` shows the recorded attributes of one. To bring a resource that already exists under Terraform's control, you **import** it, which lesson 6 teaches. Hand-editing the file risks breaking the format, and Terraform's own commands keep it consistent.  If a resource was removed from the cloud by hand and you want Terraform to forget it, `terraform state rm` drops the record without touching anything real, while a plan simply recreates it if the code still describes it.

### In practice

You are asked to move a team's configuration onto shared state. Create a storage account and a private container named `tfstate` separately, then add the backend:

```hcl
terraform {
  backend "azurerm" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "sttfstateprod01"
    container_name       = "tfstate"
    key                  = "network.tfstate"
  }
}
```

`storage_account_name`, `container_name` and `key` are required. The `resource_group_name` line is there so the backend can look up the storage account key, a method HashiCorp does not recommend for new work. With Microsoft Entra ID authentication, as in lesson 6, you leave it out. The `key` is the blob name, so choosing a different key per configuration gives each its own state in the same container. Then see what is tracked:

```bash
terraform state list
terraform state show azurerm_resource_group.main
```

The first prints addresses such as `azurerm_resource_group.main`. The second prints the resource group's recorded attributes, including its ID and tags.

Finally, protect the account. Restrict access to the people and pipelines that deploy, turn on blob versioning so you can recover an earlier state, and keep the container private.

### Common mistakes

- Committing `terraform.tfstate` or `.terraform/` to Git.
- Sharing local state by email or chat.
- Storing state in a public or widely readable container.
- Deleting the state file, which makes Terraform forget what it built and try to create it again.

### Key ideas

- State maps the resources in your code to real objects, so Terraform can tell what to create, change or delete.
- State is plain text and can contain secrets, so protect it like a credential.
- Teams use a remote backend for shared state, and locking stops two runs from corrupting it.
- Drift is a real resource that differs from the code, and a plan reveals it.
- Inspect state with `terraform state` commands, not by editing the file.

### Key terms

- **State file**: Terraform's record of managed resources.
- **Backend**: where state is stored and how it is locked.
- **Remote state**: state kept in a shared store.
- **State locking**: preventing two simultaneous changes to one state.
- **Drift**: a real resource differing from the code or state.

## Lesson 4: Plan, apply and destroy

Most of the safety in Terraform comes from a habit rather than a feature: you read the plan before you apply it. A plan can look intimidating, with dozens of lines of symbols, but it follows simple rules. By the end of this lesson you will be able to read a plan, tell a harmless change from a dangerous one, run apply in a way that guarantees what was reviewed is what runs, and use destroy without regret.

### How to read a plan

`terraform plan` lists every resource it would touch, each marked with a symbol. A `+` means create. A `~` means change in place, and the changed arguments are shown with an arrow from the old value to the new one. A `-` means destroy. A `-/+` means **replace**: destroy the resource and create it again. The last line summarises the result, for example `Plan: 3 to add, 0 to change, 0 to destroy.`

Read that summary first. If you meant to add one subnet and it says three to destroy, stop. Then read the detail for anything that is a destroy or a replace. Terraform marks the argument that forced the replacement with the words `forces replacement`. Some arguments cannot be changed on an existing resource, so the only way to change them is to rebuild it. A replace is harmless for a stateless item, but on a database, a disk or a virtual machine it can mean downtime or lost data, so confirm it is intended.

Two more rules complete the habit. Only changes to resources you meant to touch belong in the plan. If it lists something you did not edit, find out why before applying, because it is often drift or a provider version change. And a plan is only valid for the moment it was made. If the code or the cloud changes afterward, plan again.

### Applying exactly what was reviewed

`terraform apply` makes a new plan, shows it, and waits for you to type `yes`. That last step is a real checkpoint, so read before typing. For anything shared or automated, there is a safer pattern: save the plan to a file with `terraform plan -out=tfplan`, then run `terraform apply tfplan`. Applying a saved plan runs exactly those actions, with no new prompt and no new calculation. In a pipeline, the plan from the pull request is reviewed, approved, and then that file is what runs, so a change that appeared in the meantime cannot sneak in.  This is also why a plan file goes stale: if the state changes after the plan was saved, Terraform refuses to apply it, and you must plan again.

Plan files can contain sensitive values, so treat them like state and do not leave them where others can read them.  Reading a plan well is a skill that only comes with practice, so for your first few weeks read every plan line by line, even when it is the fifth identical one of the day.

### Destroying, carefully

`terraform destroy` plans the removal of every resource the configuration manages and, after confirmation, deletes them. It is useful for disposable environments, such as a test network you rebuild every morning, because nothing is left to pay for. It is dangerous anywhere else, and the usual accident is running it in the wrong folder or against the wrong subscription. Before any destroy, check where you are: the subscription you are signed in to and the folder you are in.

Add safeguards for resources that matter. A `lifecycle { prevent_destroy = true }` setting makes Terraform refuse to plan their destruction, and a delete lock on the cloud side blocks deletion even from outside Terraform. Neither stops a determined administrator, but both stop mistakes.

### Where apply should run

For a personal test environment, applying from your laptop is fine. For shared environments, run apply from a pipeline: the plan is produced on the pull request, reviewers read it, and a merge triggers the apply of the approved plan, using a pipeline identity rather than someone's own account. That gives you a record of who approved each change and avoids the "it worked on my machine" differences between laptops.  The pipeline identity should have only the roles it needs on the target subscription, so a mistaken plan cannot reach further than that environment.

### In practice

You are asked to add a subnet to the test network. After editing the code, run the checks and produce a saved plan:

```bash
terraform init
terraform fmt -check
terraform validate
terraform plan -out=tfplan
terraform apply tfplan
```

`fmt -check` fails if files are not formatted, which suits a pipeline. `validate` catches mistakes without calling the cloud. `plan -out` saves the reviewed plan and `apply tfplan` runs that file. You should see a plan ending `Plan: 1 to add, 0 to change, 0 to destroy.` If the same plan says it will replace the virtual network, stop: something in your edit changed an argument that forces a rebuild.

When you finish with the test environment, check where you are, then destroy:

```bash
az account show --query name -o tsv
terraform destroy
```

The first command prints the name of the subscription you are using, so you can see it is the test subscription before you destroy anything. `terraform destroy` then shows what it will delete and asks for confirmation.

### Common mistakes

- Typing `yes` without reading the plan.
- Running `destroy` against the wrong subscription or folder.
- Applying a plan that is old, after the code or the cloud has changed.
- Ignoring a replace on a resource that holds data.

### Key ideas

- A plan marks creates with `+`, in-place changes with `~`, destroys with `-` and replacements with `-/+`.
- Read the summary line first, then every destroy and replace, and look for `forces replacement`.
- Apply a saved plan so exactly what was reviewed is what runs.
- Destroy suits disposable environments, and `prevent_destroy` and delete locks guard the rest.
- Shared environments should be applied from a pipeline after review.

### Key terms

- **Plan file**: a saved plan that `apply` can run exactly.
- **Replace**: destroying and recreating a resource because a change cannot be made in place.
- **`terraform destroy`**: deletes all managed resources.
- **`prevent_destroy`**: a setting that makes Terraform refuse to destroy a resource.
- **Confirmation prompt**: the question Terraform asks before it changes anything.

## Lesson 5: Modules

After a few projects you will notice the same group of resources appearing again: a virtual network with an app subnet and a data subnet, with the same naming and tags. Copying and pasting it works until someone fixes a mistake in one copy and forgets the others. A **module** lets you write the pattern once and call it wherever you need it. By the end of this lesson you will know what a module is, how to call one and pass values in and out, where modules come from and when it is worth writing one.

### Every configuration is a module

A module is simply a folder of Terraform files. The folder where you run `terraform plan` is already one, called the **root module**. A **child module** is another folder, or a published package, that the root module calls with a `module` block. You can think of it like a function in a programming language. The caller passes in values, the module creates resources using them, and it hands back some results.

A module has three parts. **Inputs** are its variables, and these are the only things the caller can set. **Outputs** are the values it returns, such as the ID of the network it built. The **resources** inside are an internal detail: the caller does not see them or refer to them directly. That boundary is the point. If you later change how the module builds the network, callers do not need to change as long as the inputs and outputs stay the same.

### Calling a module

A module call names a **source** and supplies the inputs. For a module in a local folder, the source is a path such as `./modules/vnet`. Inside the call, each argument matches a variable declared in the module. To use a result, you refer to `module.<name>.<output>`. After you add or change a module's source, run `terraform init` again, because Terraform has to load it.

Sources can also be a Git repository or the **Terraform Registry**, the public catalogue of providers and modules, and organisations often run private registries for their own. For anything that is not a local folder, pin a version. An unpinned module can change under you, and your plan will change without any edit to your own code.  A version constraint such as `version = "~> 5.1"` in the module block allows patch and minor updates within 5.x but refuses a jump to 6.0, which is where breaking changes belong.

### Writing a good module

A good module does one job, for example "a virtual network with its subnets". It has clear variable names with descriptions, and sensible and safe defaults, so that calling it with a few values produces something correct. A weak module is a thin wrapper that exposes every argument of the underlying resource through dozens of variables, because then it hides nothing and the caller might as well write the resource directly. The best test of a module is whether a colleague can use it by reading only its variables and outputs, without opening the resources inside.

Timing matters as well. Do not create a module for something you have only used once, since you do not yet know which parts vary.  A module written too early usually ends up with variables for the wrong things, and every later change to it has to be negotiated with every caller. Write plain resources first, and extract a module when you have repeated the pattern and can see what changes between uses.

Take care with secrets. Module inputs and outputs travel through plans and logs. If an output holds something sensitive, mark it `sensitive = true` so Terraform hides it in the console. It is still stored in state, so protect the state as lesson 3 described.

### Renaming without rebuilding

Terraform identifies a resource by its address in the code, for example `module.network.azurerm_virtual_network.this`. If you rename a module or a resource, Terraform sees an old address that has vanished and a new one that has appeared, and plans to destroy one and create the other. For a network or database that is a disaster. A `moved` block tells Terraform the object is the same, only its address changed, so it updates the state and does nothing to the real resource.  HashiCorp advises keeping `moved` blocks in a module that other people use, because anyone still on the old address would otherwise plan to destroy the object. For a configuration only your own team applies, you can remove the block once everyone has applied it.

### In practice

You are asked to build the test network from a shared module. The call supplies the inputs and exposes one output:

```hcl
module "network" {
  source        = "./modules/vnet"
  name          = "vnet-test"
  location      = var.location
  address_space = ["10.20.0.0/16"]
  subnets = {
    app  = "10.20.1.0/24"
    data = "10.20.2.0/24"
  }
}

output "vnet_id" {
  value = module.network.vnet_id
}
```

The module's own `variables.tf` declares `name`, `location`, `address_space` and `subnets`, and its `outputs.tf` declares `vnet_id`. Together those two files work like a function signature, and anyone who wants to use the module reads them first. Run `terraform init` so the module loads, then `terraform plan`. The plan lists resources such as `module.network.azurerm_virtual_network.this`, with the module name in front of each address. Check that the plan is the change you meant before applying.

If you later rename the module call from `network` to `core_network`, add a `moved` block so the existing network is kept:

```hcl
moved {
  from = module.network
  to   = module.core_network
}
```

### Common mistakes

- Using an unpinned remote module, so a new version changes your plan.
- Making modules with dozens of variables that just copy every provider argument.
- Renaming a module or resource without a `moved` block, which looks to Terraform like a destroy and create.
- Putting secrets in outputs that print in a pipeline log.

### Key ideas

- Every configuration is a module, and a child module is called with a `module` block.
- Callers see only a module's inputs and outputs, not its resources.
- Modules can come from a folder, Git or the Registry, and non-local ones should be version-pinned.
- Write plain resources first and extract a module once the pattern repeats.
- A `moved` block keeps a renamed resource from being rebuilt.

### Key terms

- **Root module**: the configuration you run Terraform in.
- **Child module**: a module called by another module.
- **Terraform Registry**: the public catalogue of providers and modules.
- **Output**: a value a module or configuration returns.
- **`moved` block**: a declaration that a resource was renamed, so it is not recreated.

## Lesson 6: Remote state, importing resources and the AzAPI provider

Real teams run into three situations that the basics do not cover. They need state that everyone can share safely. They have resources that were created by hand long before Terraform arrived, and want to manage them without rebuilding. And sometimes they need an Azure feature that the main provider does not support yet. This lesson deals with each in turn. By the end you will be able to set up a protected remote backend, import an existing resource and check it, and explain when the AzAPI provider is the right tool.

### Setting up remote state properly

Lesson 3 explained why teams use remote state. The practical details decide whether it is safe. On Azure the `azurerm` backend keeps the state as a blob in a storage account container. On AWS it is the `s3` backend, whose locking you switch on with `use_lockfile = true`.

First, create the storage outside the configuration that uses it. Terraform cannot store its state in a place that does not exist yet, so a small script, or a separate tiny configuration with its own local state, creates the resource group, storage account and container once. Second, protect the account. State can hold secrets, so restrict who can read the container. Turn on blob versioning so you can recover an earlier state after a mistake. And prefer Microsoft Entra ID authentication over storage account keys: the backend setting is `use_azuread_auth = true`, together with the `tenant_id` (it can also come from the `ARM_TENANT_ID` environment variable), and the identity needs a data-plane role on the container such as Storage Blob Data Contributor. HashiCorp's documentation lists access keys and SAS tokens as options it does not recommend for new work, and recommends Entra ID with OpenID Connect or a managed identity for pipelines.

Third, split state by environment and by area. One state for the whole company means one mistake can affect everything, and every plan is slow. Use separate keys such as `network/prod.tfstate` and `apps/prod.tfstate`. When one configuration needs a value from another, such as the network ID, it can read the other's outputs through the `terraform_remote_state` data source.

When you add a backend to an existing configuration, run `terraform init`. Terraform detects the change and offers to copy the current local state into the new backend. Say yes, then check with `terraform state list` that everything arrived.

### Importing what already exists

Suppose a resource group named `rg-legacy` was created in the portal two years ago. If you write a Terraform resource block for it and apply, Terraform will not know it exists and will try to create it, which fails because the name is taken. **Importing** tells Terraform that a block in your code corresponds to an existing object, and records the link in the state. To do it you need two things: the resource's full Azure ID and a matching `resource` block.

The modern way is an **`import` block**, with `to` naming the address in your code and `id` giving the real object's ID. Because it lives in code, the import goes through a pull request and appears in `terraform plan` as "will be imported", so reviewers see it before it happens. The older `terraform import` command still works, but it changes state immediately and leaves no trace in the code.

Writing the matching resource block by hand is tedious for a complex resource. Terraform can draft it: write only the `import` block and run `terraform plan -generate-config-out=generated.tf`. Terraform needs a new file name for the output, and refuses to write over an existing file. The plan marks the resource as "will be imported", with a summary such as `1 to import, 0 to add, 0 to change, 0 to destroy`, and prints a warning that configuration generation is still experimental. Treat the output as a rough draft. Read it, delete read-only values and settings equal to the defaults, and keep adjusting until the plan after the import shows **no changes**. That final test matters. If you import and apply while the code is incomplete, the next plan will try to "correct" the real resource to match your incomplete code, perhaps removing its tags or changing its settings. Only when the plan is empty is the resource properly under management, and then you may remove the `import` block.

### The AzAPI provider

The `azurerm` provider is written by hand, resource type by resource type, so a new Azure service or a new property can take weeks or months to appear. The **AzAPI provider** (`azure/azapi`) calls the Azure Resource Manager API directly. You give it the resource type and API version, such as `Microsoft.Resources/resourceGroups@2024-03-01`, and the properties as the API defines them, so anything Azure can do is available on the day it is released. It can also set a property on a resource that another Terraform resource created.

The cost is that you lose some of `azurerm`'s help: argument names follow the raw API instead of friendly Terraform names, and some validation and readable plans are lost. So the rule is to use `azurerm` where it supports what you need, and AzAPI only for the gaps. The AzAPI schema also changed between major versions, for example in how the `body` is written, so pin the provider version and read the documentation for the version you use.

### In practice

You are asked to bring the old `rg-legacy` group under Terraform. Write the import block and the resource block that describes it:

```hcl
import {
  to = azurerm_resource_group.legacy
  id = "/subscriptions/<sub-id>/resourceGroups/rg-legacy"
}

resource "azurerm_resource_group" "legacy" {
  name     = "rg-legacy"
  location = "uksouth"
}
```

Then run the plan and read it:

```bash
terraform plan
terraform apply
```

The plan says the group will be imported. If it also says it will change tags or other settings, update the code until the plan shows no changes, and only then apply. After the import is applied, remove the `import` block.

Point the configuration at shared state with the backend below. The names are examples:

```hcl
terraform {
  backend "azurerm" {
    storage_account_name = "sttfstateprod001"
    container_name       = "tfstate"
    key                  = "network/prod.tfstate"
    use_azuread_auth     = true
    tenant_id            = "<tenant-id>"
  }
}
```

Run `terraform init`, answer yes when it offers to copy local state, and confirm with `terraform state list`.

For a gap in `azurerm`, an AzAPI resource names the Resource Manager type and API version:

```hcl
resource "azapi_resource" "example" {
  type      = "Microsoft.Resources/resourceGroups@2024-03-01"
  name      = "rg-azapi-demo"
  parent_id = "/subscriptions/<sub-id>"
  location  = "uksouth"
}
```

A resource group is used here only because it is simple. A real use would be a newer service that `azurerm` does not yet support.

### Common mistakes

- Committing a `.tfstate` file or its backup to Git. Add them to `.gitignore`.
- Giving the whole team the storage account key instead of Entra ID access scoped to the state container.
- Using `-lock=false` to get past a lock error, instead of finding out who holds the lock.
- Importing a resource and applying without checking the plan, so Terraform "fixes" it to match incomplete code.
- Using AzAPI for resources `azurerm` already supports, and losing its validation and readable plans.

### Key ideas

- Create the backend storage outside the configuration, restrict it, turn on versioning and use Entra ID authentication.
- Split state by environment and area so one mistake has a small blast radius.
- An `import` block adopts an existing resource through code review, and the import is finished only when the plan shows no changes.
- `-generate-config-out` drafts the resource block, and you must clean it up.
- AzAPI reaches new Azure features directly, and `azurerm` stays the default.

### Key terms

- **Remote backend**: shared storage for the state file, such as an Azure blob container or an S3 bucket.
- **State locking**: stopping two runs from changing the same state at once.
- **`import` block**: code that tells Terraform to adopt an existing resource into state.
- **`terraform_remote_state`**: a data source that reads outputs from another configuration's state.
- **AzAPI provider**: a Terraform provider that calls Azure Resource Manager APIs directly.

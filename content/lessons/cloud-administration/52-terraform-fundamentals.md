# Module 52: Terraform Fundamentals

Terraform is a widely used infrastructure as code tool that works across Azure, AWS and many other platforms with one workflow. This module covers what Terraform does, providers, resources and variables, state, the plan, apply and destroy cycle, and modules.

## Lesson 1: What Terraform does

Terraform reads configuration files that describe the infrastructure you want, compares them with what exists, and makes the changes needed.

### Key ideas
- Terraform is **declarative**: you describe the end state in **HCL** (HashiCorp Configuration Language), files ending `.tf`.
- It is **cloud-neutral**. The same workflow builds Azure, AWS, Google Cloud and many other services. The resource names differ per provider, so the code is not portable between clouds.
- The core workflow is **write, plan, apply**. Terraform shows a **plan** of what it will change before it does anything.
- Terraform keeps **state**: a record of what it created, so it can compare the code with reality.
- Azure's native tools (Bicep) and AWS's (CloudFormation) only manage their own cloud. Terraform is popular when a team uses more than one cloud or wants one tool for everything.
- The Terraform license changed in 2023 and an open-source fork, OpenTofu, exists. The commands in this module are the same for both except for the executable name (`tofu`).
- Keep the files in Git and review changes as you would application code.

### In practice
- A configuration is a folder of `.tf` files. A minimal layout:

```text
network/
  main.tf         resources
  variables.tf    input variables
  outputs.tf      values to show after apply
  providers.tf    provider and version settings
```

- Check the installed version and format the files:

```bash
terraform version
terraform fmt
terraform validate
```

### Common mistakes
- Thinking Terraform code runs on every cloud unchanged. It does not.
- Skipping `plan` and applying blind.
- Using Terraform to change a resource that is also managed by another tool.
- Keeping everything in one huge file instead of splitting it into logical files.

### Key terms
- **HCL**: the configuration language Terraform uses.
- **Plan**: the preview of changes Terraform would make.
- **Apply**: carrying out the planned changes.
- **State**: Terraform's record of the resources it manages.
- **OpenTofu**: an open-source fork of Terraform with the same workflow.

## Lesson 2: Providers, resources and variables

Terraform does not know any cloud itself. Providers teach it how to talk to one.

### Key ideas
- A **provider** is a plugin for a platform, such as `azurerm` (Azure Resource Manager) or `aws`. `terraform init` downloads the providers your configuration needs.
- A **resource** block declares one object: `resource "azurerm_virtual_network" "main" { ... }`. The first label is the **type**, the second is a local name used for references.
- A **data source** reads something that already exists, such as an existing resource group, without managing it.
- **Variables** are inputs. **Outputs** are values the configuration reports. **Locals** are values calculated inside it.
- A reference such as `azurerm_resource_group.main.name` both reads a value and tells Terraform the order to build things in.
- Pin the provider version so a new release does not change behaviour under you.
- Authenticate through the Azure CLI, a service principal or a managed identity, never with credentials written in the files.

### In practice
- Provider and a resource group:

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

- Download the providers:

```bash
az login
terraform init
```

### Common mistakes
- Forgetting `terraform init` after adding a provider or module.
- Leaving the provider version unpinned.
- Hard-coding subscription IDs or secrets in `.tf` files that go to Git.
- Mixing up the type label and the local name in a reference.

### Key terms
- **Provider**: the plugin that manages a platform's resources.
- **Resource**: a block declaring one managed object.
- **Data source**: a read-only lookup of something that exists.
- **Variable**: an input to a configuration.
- **`terraform init`**: the command that prepares a working folder and downloads providers.

## Lesson 3: State and why it matters

State is how Terraform knows what it already built. Losing or damaging it causes real trouble.

### Key ideas
- Terraform stores **state** in a file, `terraform.tfstate`, which maps each resource in the code to a real object in the cloud.
- The plan compares three things: your code, the state and the real resources. Without state, Terraform could not tell what to create, change or delete.
- State can contain **secrets**, such as generated passwords. Treat it as sensitive and never commit it to Git.
- A local state file is fine for learning. For a team, use **remote state** in a shared store, such as an Azure Storage blob container or an AWS S3 bucket, so everyone sees the same state.
- **State locking** stops two people running `apply` at once and corrupting the state. The Azure Storage backend locks with blob leases. S3 supports lock files natively in current versions of Terraform.
- Changes made outside Terraform cause **drift**. A plan can show it, and you can accept it or revert it.
- Use commands like `terraform state list` to inspect, and `terraform import` to bring an existing resource under management. Avoid editing the state file by hand.

### In practice
- Remote state in Azure Storage:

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

- Show what is tracked:

```bash
terraform state list
terraform state show azurerm_resource_group.main
```

- Restrict the state storage account to the people and pipelines that deploy, turn on versioning and keep it private.

### Common mistakes
- Committing `terraform.tfstate` or `.terraform/` to Git.
- Sharing local state by email or chat.
- Storing state in a public or widely readable container.
- Deleting the state file, which makes Terraform forget what it built and try to create it again.

### Key terms
- **State file**: Terraform's record of managed resources.
- **Backend**: where state is stored and how it is locked.
- **Remote state**: state kept in a shared store.
- **State locking**: preventing two simultaneous changes to one state.
- **Drift**: a real resource differing from the code or state.

## Lesson 4: Plan, apply and destroy

The loop you will run every day is `plan`, read it, `apply`.

### Key ideas
- `terraform plan` shows what would happen: `+` create, `~` change in place, `-` destroy and `-/+` replace (destroy then create).
- A **replace** can mean downtime or data loss. Look for it on databases, disks and VMs, and read what forced it.
- `terraform apply` runs a plan, asks for confirmation and makes the changes. For automation, save the plan with `-out` and apply exactly that file, so what was reviewed is what runs.
- `terraform destroy` removes everything the configuration manages. It is useful for test environments and dangerous anywhere else.
- Only change resources the plan lists. If a plan wants to change something you did not touch, find out why before applying. It is often drift.
- Resources with `prevent_destroy` or a delete lock on the cloud side give you a second safeguard.
- Run `apply` from a pipeline for shared environments, with the plan reviewed in the pull request.

### In practice
- Plan, review and apply a saved plan:

```bash
terraform init
terraform fmt -check
terraform validate
terraform plan -out=tfplan
terraform apply tfplan
```

- Read the summary line at the end of a plan, such as `Plan: 3 to add, 0 to change, 0 to destroy.`
- Clean up a test environment, after checking which workspace and subscription you are in:

```bash
az account show --query name -o tsv
terraform destroy
```

### Common mistakes
- Typing `yes` without reading the plan.
- Running `destroy` against the wrong subscription or directory.
- Applying a plan that is old, after the code or the cloud has changed.
- Ignoring a replace on a resource that holds data.

### Key terms
- **Plan file**: a saved plan that `apply` can run exactly.
- **Replace**: destroying and recreating a resource because a change cannot be made in place.
- **`terraform destroy`**: deletes all managed resources.
- **`prevent_destroy`**: a setting that makes Terraform refuse to destroy a resource.
- **Confirmation prompt**: the question Terraform asks before it changes anything.

## Lesson 5: Modules

A module is a folder of Terraform code you call from other code, so you write the pattern once and reuse it.

### Key ideas
- Every configuration is already a module: the **root module**. A **child module** is another folder or a published package that the root module calls with a `module` block.
- A module has **inputs** (variables), **outputs** and resources. Callers see only the inputs and outputs, not the details.
- Modules come from a local path, a Git repository or the **Terraform Registry**. Pin a version for anything that is not local.
- Good modules do one job (a virtual network with its subnets), have clear variable names and descriptions, and set safe defaults.
- Do not build a module for one use. Start with plain resources and extract a module when you repeat the pattern.
- After adding or changing a module source, run `terraform init` again.
- Keep secrets out of module inputs and outputs, or mark outputs `sensitive = true` so they are hidden in the console.

### In practice
- Call a local module to create the network:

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

- A module's `variables.tf` and `outputs.tf` describe how to call it, like a function signature.
- Run `terraform plan` after changing a module and check the change is the one you meant.

### Common mistakes
- Using an unpinned remote module, so a new version changes your plan.
- Making modules with dozens of variables that just copy every provider argument.
- Forgetting that a renamed module or resource looks to Terraform like a destroy and create. Use `moved` blocks to avoid that.
- Putting secrets in outputs that print in a pipeline log.

### Key terms
- **Root module**: the configuration you run Terraform in.
- **Child module**: a module called by another module.
- **Terraform Registry**: the public catalog of providers and modules.
- **Output**: a value a module or configuration returns.
- **`moved` block**: a declaration that a resource was renamed, so it is not recreated.

## Lesson 6: Remote state, importing resources and the AzAPI provider

Real teams share state, adopt resources that already exist and sometimes need a feature the main provider does not have yet. This lesson covers all three.

### Key ideas
- **Local state** is a file on one laptop. It cannot be shared, is easy to lose and may contain secrets in plain text. For anything beyond a lab, use a **remote backend**.
- On Azure the usual backend is the `azurerm` backend, which stores the state file as a blob in a storage account container. On AWS it is the `s3` backend. Both support **state locking**, so two people cannot apply at the same moment. The `azurerm` backend locks with a blob lease.
- Create the backend storage **outside** the configuration that uses it, with a script or a small separate configuration. Terraform cannot store its state in a place it has not yet created.
- Protect the state account: restrict who can read it (state can hold secrets), turn on blob versioning so you can recover an earlier state, and prefer Microsoft Entra ID authentication over storage account keys.
- Use one state file per environment and per area (for example `network/prod` and `apps/prod`), so one mistake has a small blast radius. Configurations can read another state's outputs with the `terraform_remote_state` data source.
- **Importing** brings a resource that already exists into state so Terraform can manage it. You need the resource's full ID and a matching `resource` block in your code.
- From Terraform 1.5, an **`import` block** records the import in code, so it is reviewed in a pull request and shown in `terraform plan`. The older `terraform import` command still works but changes state immediately and leaves no trace in code.
- Terraform can draft the resource block for you with `terraform plan -generate-config-out=generated.tf`. Treat the result as a starting point: read it, remove read-only and default values, and make the plan show no changes before you apply.
- The **AzAPI provider** (`azure/azapi`) calls the Azure Resource Manager API directly. Use it for a brand-new service or property the `azurerm` provider does not support yet, and keep `azurerm` for everything else. It can also change a property on a resource that another Terraform resource created.

### In practice
- Configure the remote backend. The names here are examples:

```hcl
terraform {
  backend "azurerm" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "sttfstateprod001"
    container_name       = "tfstate"
    key                  = "network/prod.tfstate"
    use_azuread_auth     = true
  }
}
```

- Run `terraform init` and it offers to copy any existing local state to the new backend. Answer yes, then confirm with `terraform state list`.
- Import an existing resource group with an `import` block, then plan:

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

```bash
terraform plan
terraform apply
```

- If the plan wants to change tags or other settings, update the code until the plan shows no changes. Only then is the resource truly under management. After the import is applied, you can remove the `import` block.
- A resource through AzAPI, written against an Azure Resource Manager resource type and API version:

```hcl
resource "azapi_resource" "example" {
  type      = "Microsoft.Resources/resourceGroups@2024-03-01"
  name      = "rg-azapi-demo"
  parent_id = "/subscriptions/<sub-id>"
  location  = "uksouth"
}
```

- The AzAPI schema changed between its major versions (for example, how `body` is written), so pin the provider version and read the docs for that version.

### Common mistakes
- Committing a `.tfstate` file or its backup to Git. Add them to `.gitignore`.
- Giving the whole team the storage account key instead of Entra ID access scoped to the state container.
- Using `-lock=false` to get past a lock error, instead of finding out who holds the lock.
- Importing a resource and applying without checking the plan, so Terraform "fixes" it to match incomplete code.
- Using AzAPI for resources `azurerm` already supports, and losing its validation and readable plans.

### Key terms
- **Remote backend**: shared storage for the state file, such as an Azure blob container or an S3 bucket.
- **State locking**: stopping two runs from changing the same state at once.
- **`import` block**: code that tells Terraform to adopt an existing resource into state.
- **`terraform_remote_state`**: a data source that reads outputs from another configuration's state.
- **AzAPI provider**: a Terraform provider that calls Azure Resource Manager APIs directly.

# Module 46: Terraform Fundamentals

Bicep and CloudFormation (module 45) each work with one provider. Terraform is a tool from HashiCorp that uses one language and one workflow for Azure, AWS and many other services. Many developers and platform teams already use it, so a cloud administrator is often asked to read it, review it and run it. This module covers what Terraform does, how to describe resources, why state matters, the plan, apply and destroy cycle, and how to reuse code with modules.

## Lesson 1: What Terraform does

Terraform reads text files that describe the infrastructure you want, compares them with what exists, and makes the changes needed to match.

### Key ideas
- Terraform is **declarative** (module 45). You write the end result, such as "a virtual network with two subnets", and Terraform works out the steps.
- The files are written in **HCL** (HashiCorp Configuration Language) and end in `.tf`. All `.tf` files in one folder form one **configuration**.
- Terraform does not know any cloud by itself. It uses **providers**: plugins that talk to the Azure, AWS or another API on its behalf.
- The core loop has four commands: `terraform init` (download providers), `terraform plan` (show what would change), `terraform apply` (make the change) and `terraform destroy` (remove everything in the configuration).
- Compared with Bicep, a Terraform configuration is not tied to one cloud's tool. Compared with the portal, it is repeatable and can be reviewed in a pull request. One configuration can use several providers.
- Terraform is **idempotent** in the sense that matters: if the real infrastructure already matches the configuration, `apply` changes nothing.


### In practice
- Check the install and the folder layout:

```bash
terraform version
```

- A small configuration usually has three files: `main.tf` (resources), `variables.tf` (inputs) and `outputs.tf` (values to show). The names are a convention, and Terraform reads every `.tf` file in the folder.
- Run `terraform fmt` to format the files in the standard style and `terraform validate` to check the syntax before you plan.

```bash
terraform fmt
terraform init
terraform validate
```

- The `init` step creates a `.terraform` folder and a `.terraform.lock.hcl` file. Commit the lock file, which pins provider versions, and do not commit the `.terraform` folder.

### Common mistakes
- Running `apply` in a folder you did not read first. Terraform acts on every file in the folder.
- Committing the `.terraform` folder, which holds large provider binaries.
- Changing resources in the portal and then expecting Terraform to know. It sees the difference at the next plan and may undo your change.
- Treating Terraform as a script that runs once. It is meant to be run again and again against the same configuration.

### Key terms
- **Terraform**: a tool that builds infrastructure from configuration files.
- **HCL**: the language of Terraform files.
- **Configuration**: the `.tf` files in one folder.
- **Provider**: a plugin that connects Terraform to a service such as Azure or AWS.

## Lesson 2: Providers, resources and variables

A configuration names a provider, lists the resources to create and takes inputs through variables.

### Key ideas
- The `terraform` block says which providers and versions the configuration needs. The `provider` block configures one of them.
- A **resource** block has a type, a local name and arguments: `resource "azurerm_virtual_network" "main" { ... }`. The type comes from the provider (`azurerm` is the Azure Resource Manager provider, `aws` is the AWS provider).
- Refer to another resource by `type.name.attribute`, for example `azurerm_resource_group.main.name`. This creates a **dependency**: Terraform builds the resource group first.
- A **variable** is an input. Give it a `type`, a `description` and optionally a `default`. Set a value with a `.tfvars` file, a `-var` option or an environment variable named `TF_VAR_<name>`.
- An **output** shows a value after apply, such as an ID or an address.
- Mark a variable `sensitive = true` to hide it in the plan output. This hides the display only, and the value is still stored in the state (lesson 3).
- Authentication does not go in the files. For Azure, sign in with `az login` locally, or use a service principal or managed identity from a pipeline (module 11). For AWS, use a profile or role.
- Since version 4 of the `azurerm` provider, you must tell it which subscription to use, either with `subscription_id` or the `ARM_SUBSCRIPTION_ID` environment variable.

### In practice
- A virtual network with two subnets in Azure:

```hcl
terraform {
  required_version = ">= 1.5"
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
  type        = string
  description = "The Azure subscription to deploy into"
}

variable "location" {
  type    = string
  default = "uksouth"
}

resource "azurerm_resource_group" "net" {
  name     = "rg-net-test"
  location = var.location
}

resource "azurerm_virtual_network" "main" {
  name                = "vnet-test"
  location            = azurerm_resource_group.net.location
  resource_group_name = azurerm_resource_group.net.name
  address_space       = ["10.20.0.0/16"]
}

resource "azurerm_subnet" "web" {
  name                 = "snet-web"
  resource_group_name  = azurerm_resource_group.net.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = ["10.20.1.0/24"]
}

resource "azurerm_subnet" "data" {
  name                 = "snet-data"
  resource_group_name  = azurerm_resource_group.net.name
  virtual_network_name = azurerm_virtual_network.main.name
  address_prefixes     = ["10.20.2.0/24"]
}

output "vnet_id" {
  value = azurerm_virtual_network.main.id
}
```

- The AWS equivalent uses `aws_vpc` and `aws_subnet`:

```hcl
resource "aws_vpc" "main" {
  cidr_block = "10.20.0.0/16"
  tags       = { Name = "vpc-test" }
}

resource "aws_subnet" "web" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "10.20.1.0/24"
}
```

- Put values in a `terraform.tfvars` file, and keep real secrets out of it:

```hcl
subscription_id = "00000000-0000-0000-0000-000000000000"
location        = "uksouth"
```

### Common mistakes
- Writing passwords, keys or client secrets in `.tf` or `.tfvars` files that go into Git (module 48). Use environment variables, a key vault (module 52) or the pipeline's secret store.
- Leaving out the provider version, so a new major version changes behaviour without warning.
- Repeating the same string in many places instead of using a variable or a reference.
- Overlapping address ranges in the subnets (module 27).

### Key terms
- **Resource**: one object Terraform manages, such as a subnet.
- **Variable**: an input to a configuration.
- **Output**: a value Terraform prints after apply.
- **Dependency**: an order created when one resource refers to another.

## Lesson 3: State and why it matters

Terraform remembers what it created in a state file. Without it, Terraform cannot tell what belongs to it.

### Key ideas
- The **state** is a record that maps each resource in your configuration to a real object in the cloud, with its attributes. By default it is a local file named `terraform.tfstate`.
- At plan time, Terraform compares three things: the configuration, the state and the real resources (it refreshes the state from the provider). The difference becomes the plan.
- State can contain **sensitive values**, such as keys and passwords, in plain text. Treat the state file like a secret. Never commit it to Git.
- A local state file is fine for one person learning. A team needs a **remote backend**: shared storage that every person and pipeline uses. On Azure it is a blob container in a storage account (the `azurerm` backend). On AWS it is an S3 bucket (the `s3` backend).
- A remote backend gives you **locking**, so two applies cannot change the state at the same moment, plus encryption and versioning of the state file. Turn on blob versioning (module 38) so you can recover an older state.
- Create the storage for the state outside the configuration that uses it, because the state cannot be stored in something it has not yet created.
- Do not edit the state file by hand. Use the `terraform state` commands, and use `terraform import` (or an `import` block) to bring an existing resource under Terraform's control.
- Use a separate state for each environment, so a mistake in test cannot touch production.

### In practice
- Configure the remote backend in the `terraform` block:

```hcl
terraform {
  backend "azurerm" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "sttfstatecontoso01"
    container_name       = "tfstate"
    key                  = "network-test.tfstate"
    use_azuread_auth     = true
  }
}
```

- Run `terraform init` again after you add or change a backend. Terraform offers to move the existing local state to it.
- Grant the identity that runs Terraform the `Storage Blob Data Contributor` role on the container, which is why `use_azuread_auth` can replace storage keys.
- Look at what Terraform is tracking:

```bash
terraform state list
terraform state show azurerm_virtual_network.main
```

- If a person left a lock behind after a crash, `terraform force-unlock <lock id>` releases it. Make sure no other run is active first.

### Common mistakes
- Committing `terraform.tfstate` to Git. The `.gitignore` for a Terraform folder should list `*.tfstate*` and `.terraform/`.
- Giving everyone the storage account key instead of role-based access.
- Deleting the state file and then running apply. Terraform assumes nothing exists and tries to create everything again.
- Sharing one state file for unrelated systems, so every plan is slow and every mistake is large.

### Key terms
- **State**: Terraform's record of the real objects it manages.
- **Backend**: where the state is stored.
- **Locking**: stopping two runs from changing the state at the same time.
- **Import**: bringing an existing resource under Terraform's control.

## Lesson 4: Plan, apply and destroy

The plan is Terraform's most useful safety feature. You read it before you change anything.

### Key ideas
- `terraform plan` shows each action with a symbol: `+` create, `-` destroy, `~` update in place, and `-/+` replace (destroy then create). The last line summarises the count.
- Read the plan for **replacements** and **destroys**. Changing a name or a location often forces a replacement, which for a database or a disk means data loss.
- `terraform plan -out=tfplan` saves the plan to a file. `terraform apply tfplan` applies exactly that plan, which is what a pipeline with an approval step should do (module 48).
- `terraform apply` without a file makes a new plan and asks you to type `yes`. Only type it after you have read the plan.
- `terraform destroy` removes every resource in the state. Use it for temporary test environments, and be careful anywhere else. `terraform plan -destroy` shows what it would remove first.
- **Drift** is a difference between the real infrastructure and the state, caused by a manual change. The plan shows drift, and `apply` puts the resource back to match the configuration. Decide whether the manual change or the code is right.
- Some resources have a `lifecycle` block with `prevent_destroy = true`, which makes Terraform refuse to delete them. Use it on production data.
- Pass `-target` only for emergencies. It skips the normal dependency checks and leaves the state out of step with the configuration.

### In practice
- A normal safe cycle:

```bash
terraform fmt -check
terraform validate
terraform plan -out=tfplan
terraform apply tfplan
```

- A plan that creates the three network resources ends like this:

```text
Plan: 4 to add, 0 to change, 0 to destroy.

Changes to Outputs:
  + vnet_id = (known after apply)
```

- If a plan shows `1 to destroy` that you did not expect, stop and find out why before you apply. Run `terraform show tfplan` to read a saved plan again.
- Remove a test environment when the ticket is closed, to avoid paying for it:

```bash
terraform plan -destroy
terraform destroy
```

### Common mistakes
- Typing `yes` without reading the plan.
- Running `apply` with a plan that is old. If the code or the infrastructure changed since, make a new plan.
- Running `destroy` in the wrong folder, or against production state. Check the folder, workspace and subscription first (`az account show`).
- Ignoring drift and letting two people fix the same problem in two places.

### Key terms
- **Plan**: the list of changes Terraform would make.
- **Apply**: carrying out a plan.
- **Destroy**: removing all resources in the state.
- **Drift**: real infrastructure that no longer matches the state.

## Lesson 5: Modules

A module is a folder of Terraform files that you call from another configuration, so you do not repeat yourself.

### Key ideas
- Every configuration is already a module, called the **root module**. A **child module** is a folder you call with a `module` block.
- A module has **input variables**, resources and **outputs**. The caller passes values in and reads outputs, and cannot see the resources inside.
- Use a module when you build the same pattern more than once: a standard virtual network, a storage account with the company defaults, or a network for each environment.
- A module can come from a local path (`./modules/network`), from a Git URL or from the **Terraform Registry**, where HashiCorp and the community publish modules. Microsoft publishes Azure Verified Modules. Read the code of a public module before you use it, and pin its version.
- Run `terraform init` again after you add a module, so Terraform fetches it.
- Keep modules small and focused, with sensible defaults and clear variable descriptions. A module with 50 variables is hard to use.
- Do not put a `provider` block with credentials inside a child module. The caller configures providers.

### In practice
- A local module for the network, in `modules/network/`:

```hcl
# modules/network/variables.tf
variable "name" { type = string }
variable "location" { type = string }
variable "address_space" { type = list(string) }

# modules/network/main.tf
resource "azurerm_resource_group" "this" {
  name     = "rg-${var.name}"
  location = var.location
}

resource "azurerm_virtual_network" "this" {
  name                = "vnet-${var.name}"
  location            = azurerm_resource_group.this.location
  resource_group_name = azurerm_resource_group.this.name
  address_space       = var.address_space
}

# modules/network/outputs.tf
output "vnet_id" {
  value = azurerm_virtual_network.this.id
}
```

- Call it twice from the root module to create a test and a production network with the same shape:

```hcl
module "net_test" {
  source        = "./modules/network"
  name          = "test"
  location      = "uksouth"
  address_space = ["10.20.0.0/16"]
}

module "net_prod" {
  source        = "./modules/network"
  name          = "prod"
  location      = "uksouth"
  address_space = ["10.30.0.0/16"]
}

output "test_vnet_id" {
  value = module.net_test.vnet_id
}
```

- If you move a resource into a module, Terraform sees it as a destroy and a create. Use a `moved` block to tell it the resource is the same.

### Common mistakes
- Copying and pasting a configuration for each environment instead of calling a module.
- Using a registry module without a version, so an update changes your infrastructure.
- Making a module that wraps one resource and adds nothing.
- Using the same address space in two networks you may connect later (module 29).

### Key terms
- **Module**: a folder of Terraform files that can be reused.
- **Root module**: the configuration you run Terraform in.
- **Child module**: a module called by another.
- **Registry**: a public catalogue of providers and modules.

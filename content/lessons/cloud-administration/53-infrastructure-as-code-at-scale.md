# Module 53: Infrastructure as Code at Scale

One Terraform or Bicep file is easy to manage. Fifty files, six engineers and three environments are not. This module covers the habits that keep infrastructure as code reliable as it grows: reusable modules, shared and protected state, drift detection, testing, and Bicep's tools for packaging and cleaning up deployments.

## Lesson 1: Reusable modules and Azure Verified Modules

Copying the same storage account code into ten projects means ten places to fix when a rule changes. A module packages a pattern once so every project uses the same tested version.

### Key ideas
- A **module** is a folder of infrastructure code with inputs (variables or parameters) and outputs. Terraform calls it a `module`; Bicep also calls it a `module`.
- **Azure Verified Modules (AVM)** are Microsoft-backed modules for Bicep and Terraform that follow a shared specification. They are published in the public Bicep registry (`br/public:avm/...`) and the Terraform Registry (names that start with `avm-`).
- AVM has three kinds. **Resource modules** deploy one resource with sensible defaults, for example a storage account. **Pattern modules** combine several resources into a common design. **Utility modules** hold helper functions.
- Modules are **versioned** with semantic versioning (major.minor.patch). A major version change can break your code, so you choose when to upgrade.
- **Pin versions.** An unpinned module can change under you between a review and a deployment.
- A good module has few inputs, safe defaults (for example, public network access off), and outputs for the values other code needs, such as a resource ID.
- Modules are not free. Each layer of wrapping makes the code harder to read. Start with one resource module, and write your own only for patterns your team repeats.

### In practice
- Use an AVM resource module from Bicep. The version number here is an example: check the registry for the current one.

```bicep
module storage 'br/public:avm/res/storage/storage-account:0.14.3' = {
  name: 'storage-deployment'
  params: {
    name: 'stappdata001'
    location: resourceGroup().location
    skuName: 'Standard_ZRS'
    allowBlobPublicAccess: false
  }
}

output storageId string = storage.outputs.resourceId
```

- Use a module from Terraform, with the version constrained:

```hcl
module "storage" {
  source  = "Azure/avm-res-storage-storageaccount/azurerm"
  version = "~> 0.2"

  name                = "stappdata001"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
}
```

- In Terraform, `terraform init` downloads the module. In Bicep, `az bicep restore` or a deployment pulls it from the registry.
- Read the module's documentation for its inputs and defaults before using it. A default that suits one team may break another's rules.

### Common mistakes
- Leaving a module on a floating version and being surprised by a change.
- Writing one giant module with dozens of inputs that nobody understands.
- Copying a module's code into your repository and losing the upgrades.
- Never reading a module's defaults, then finding it created a public endpoint.

### Key terms
- **Module**: reusable infrastructure code with inputs and outputs.
- **Azure Verified Modules (AVM)**: Microsoft-backed Bicep and Terraform modules that follow one specification.
- **Resource module**: a module for a single resource type.
- **Pattern module**: a module that combines several resources into a standard design.
- **Semantic versioning**: major.minor.patch numbers where a major change may break users.

## Lesson 2: Remote state, locking and state repair

Terraform's state file is a record of what it manages. On a team, it must live somewhere shared, safe and locked.

### Key ideas
- By default state is a local file. That fails for a team: two people have two different copies. A **remote backend** stores state in a shared place.
- On Azure the usual backend is a **blob container** in a storage account. On AWS it is an **S3 bucket**.
- **Locking** stops two runs changing the same state at once. The `azurerm` backend locks with a blob lease. The S3 backend can lock with a lock file in the bucket (`use_lockfile`, in newer Terraform versions) or a DynamoDB table in older setups.
- State can contain **secrets** such as keys and passwords in plain text. Restrict who can read it, use Entra ID authentication instead of account keys, and never commit it to Git.
- Turn on **blob versioning** (or S3 versioning) for the state container. A bad change can then be rolled back to an earlier version of the file.
- Keep a **separate state per environment and per layer**, for example one for networking and one for applications. A small state is faster and has a smaller blast radius.
- **State repair** commands fix the link between code and reality without changing real resources.

### In practice
- Configure the backend. The storage account and container are created beforehand, outside this configuration:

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

- Look at what state holds:

```bash
terraform state list
terraform state show azurerm_virtual_network.main
```

- A crashed run can leave a lock. After you confirm nobody else is running, release it with the lock ID from the error message:

```bash
terraform force-unlock <LOCK_ID>
```

- Fix state without touching the real resource:

```bash
terraform state mv azurerm_storage_account.old azurerm_storage_account.new
terraform state rm azurerm_storage_account.abandoned
```

- Bring an existing resource under management with an `import` block (Terraform 1.5 and later) and then review the plan:

```hcl
import {
  to = azurerm_resource_group.legacy
  id = "/subscriptions/<SUBSCRIPTION_ID>/resourceGroups/rg-legacy"
}
```

- A `moved` block records a rename in code so Terraform does not destroy and recreate the resource.

### Common mistakes
- Running `force-unlock` while a colleague's apply is still running.
- Editing the state file by hand.
- Storing state in a place with open access, or using the storage account key when Entra ID works.
- Putting every environment in one huge state file.
- Using `state rm` and forgetting the resource is still running in the cloud, now unmanaged.

### Key terms
- **Backend**: where Terraform stores its state.
- **State lock**: a marker that stops two runs from changing state together.
- **Import**: attaching an existing cloud resource to the state.
- **`moved` block**: a code record that a resource was renamed or relocated.
- **Blob versioning**: keeping older versions of a file so changes can be rolled back.

## Lesson 3: Drift detection and reviewing plans

Drift is when real infrastructure no longer matches the code, usually because someone changed it in the portal. Left alone, it makes the next deployment surprising.

### Key ideas
- **Drift** comes from portal changes, emergency fixes, other tools, or Azure Policy actions that modify resources.
- Terraform finds drift by refreshing its view of reality and comparing it with the code during `plan`. Bicep finds it with the **what-if** operation.
- `terraform plan -refresh-only` shows only how real resources differ from state, with no changes to the code's intent.
- A scheduled pipeline can run `plan` every night. With `-detailed-exitcode`, Terraform exits with **0** for no changes, **1** for an error and **2** when changes exist. A 2 on a night with no merged code means drift.
- Decide each drift deliberately: **revert** it (apply the code), or **adopt** it (update the code to match, through a pull request).
- Reading a plan carefully is the main safety check. Symbols: `+` create, `-` destroy, `~` change in place, `-/+` destroy and re-create, `<=` read a data source.
- The words **forces replacement** next to a changed argument mean the resource will be deleted and rebuilt. For a database or a disk, that is data loss.

### In practice
- Save a plan, show it, and apply exactly that plan:

```bash
terraform plan -out=tfplan
terraform show tfplan
terraform apply tfplan
```

- Check for drift on a schedule, returning a failing step when something changed:

```bash
terraform plan -refresh-only -detailed-exitcode
echo $?
```

- The Bicep equivalent shows what a deployment would change in a resource group:

```bash
az deployment group what-if \
  --resource-group rg-app-prod \
  --template-file main.bicep \
  --parameters main.prod.bicepparam
```

- Review a plan in this order: any destroy or replacement first, then changes to identity, network or security rules, then the rest. Ask whether the number of changes matches what the pull request claims.
- Silence harmless noise, such as a tag added by Policy, with `lifecycle { ignore_changes = [tags] }`. Protect critical resources with `prevent_destroy = true`.

### Common mistakes
- Approving a plan without reading the destroy lines.
- Re-running `plan` between approval and apply, so the applied plan differs from the reviewed one. Save the plan file instead.
- Ignoring nightly drift reports until they become hundreds of lines.
- Using `ignore_changes` so widely that Terraform no longer manages anything real.

### Key terms
- **Drift**: a difference between real infrastructure and its code.
- **Refresh-only plan**: a plan that compares state with reality without proposing code changes.
- **What-if**: the Bicep and ARM preview of what a deployment would change.
- **Forces replacement**: a change that needs the resource to be deleted and created again.
- **Exit code**: the number a command returns so a script or pipeline can act on the result.

## Lesson 4: Testing infrastructure as code

Infrastructure code can have bugs like any other code. Tests catch them before a bad change reaches production.

### Key ideas
- Test in layers, cheapest first: **formatting and syntax**, **linting**, **security scanning**, **plan-level tests**, and **real deployments**.
- Syntax checks: `terraform fmt -check` and `terraform validate`. For Bicep, `bicep build` and `bicep lint`.
- **Linters** such as TFLint find provider-specific mistakes, for example an invalid VM size.
- **Security scanners** such as Checkov and Trivy (which absorbed tfsec) read the code for risky settings like public storage or open SSH rules. For Bicep, PSRule for Azure checks against Azure Well-Architected rules.
- **`terraform test`** (Terraform 1.6 and later) runs files ending in `.tftest.hcl`. A test can run `plan` or `apply` and assert on the result. Mock providers (1.7 and later) let a test run without a real cloud.
- **Integration tests** deploy real resources into a throwaway resource group or subscription, check them, and destroy them. Tools include Terratest (written in Go). They are slower and cost money.
- **Policy as code** tools, such as Open Policy Agent with Conftest, check a plan against company rules.
- Tests run in the pipeline on every pull request, so a failure blocks the merge.

### In practice
- A basic pull request check:

```bash
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
tflint
checkov -d .
```

- A `terraform test` file that checks a plan without deploying anything:

```hcl
# tests/storage.tftest.hcl
run "storage_is_private" {
  command = plan

  assert {
    condition     = module.storage.public_network_access_enabled == false
    error_message = "Storage must not allow public network access."
  }
}
```

```bash
terraform test
```

- For Bicep, validate against Azure without deploying:

```bash
bicep lint main.bicep
az deployment group validate \
  --resource-group rg-app-test \
  --template-file main.bicep
```

- Run real deployments in a separate **test subscription** with a budget alert, and destroy them at the end of the run.

### Common mistakes
- Treating `validate` as proof the code is safe. It only checks syntax.
- Running expensive integration tests on every commit instead of on merge or nightly.
- Leaving test resources behind and paying for them.
- Ignoring security scanner findings until the list is too long to fix.
- Testing only the happy path and never a bad input.

### Key terms
- **Linting**: automatic checking of code for common mistakes and style problems.
- **Static analysis**: examining code without deploying it.
- **`terraform test`**: Terraform's built-in test framework.
- **Integration test**: a test that deploys real resources and checks them.
- **Policy as code**: company rules written as checks that run automatically.

## Lesson 5: Bicep deployment stacks and template specs

Plain Bicep deployments have two gaps. Resources removed from the template are left behind in Azure, and a shared template has no managed home. Deployment stacks and template specs fill those gaps.

### Key ideas
- A **deployment stack** manages a set of resources as one unit. It remembers which resources it created, so removing one from the template can also remove it from Azure.
- The stack's **action on unmanage** decides what happens to resources no longer in the template: `detachAll` (leave them), `deleteResources` (delete resources, keep resource groups) or `deleteAll` (delete resources and resource groups).
- **Deny settings** protect stack-managed resources from changes outside the stack. `denyDelete` blocks deletion. `denyWriteAndDelete` blocks edits and deletion. Even an Owner is blocked, unless the stack excludes them. This is a defence against drift.
- Stacks can be created at resource group, subscription or management group scope.
- A **template spec** is a versioned Bicep or ARM template stored as an Azure resource. Teams deploy it by reference, and RBAC controls who can read and deploy it.
- Choose by need. A **registry module** (AVM or a private registry) is best when code is reused inside other Bicep files. A **template spec** suits a pre-approved, whole deployment that people run with their own parameters.
- AWS comparison: a CloudFormation **stack** already tracks and deletes what it created, and **StackSets** deploy one template to many accounts and regions. Terraform tracks the same through state.

### In practice
- Publish a version of a template spec:

```bash
az ts create \
  --name storage-baseline \
  --version 1.0.0 \
  --resource-group rg-platform-specs \
  --location westeurope \
  --template-file main.bicep
```

- Deploy it using its ID:

```bash
az deployment group create \
  --resource-group rg-app-prod \
  --template-spec "/subscriptions/<SUBSCRIPTION_ID>/resourceGroups/rg-platform-specs/providers/Microsoft.Resources/templateSpecs/storage-baseline/versions/1.0.0"
```

- Create a deployment stack that deletes removed resources and blocks outside deletion:

```bash
az stack group create \
  --name stack-app-prod \
  --resource-group rg-app-prod \
  --template-file main.bicep \
  --parameters main.prod.bicepparam \
  --action-on-unmanage deleteResources \
  --deny-settings-mode denyDelete
```

- Inspect and clean up:

```bash
az stack group list --resource-group rg-app-prod
az stack group delete --name stack-app-prod \
  --resource-group rg-app-prod \
  --action-on-unmanage deleteAll
```

- Start new stacks with `detachAll` and `none` while learning, then tighten the settings once the team trusts the template.

### Common mistakes
- Using `deleteAll` on a stack that shares a resource group with other things.
- Turning on `denyWriteAndDelete` without an emergency plan, then locking out the team during an incident.
- Overwriting a template spec version instead of publishing a new one.
- Assuming a normal `az deployment` removes resources dropped from the template. It does not.

### Key terms
- **Deployment stack**: an Azure resource that manages a group of resources deployed from one template.
- **Action on unmanage**: the setting that says what happens to resources removed from the template.
- **Deny settings**: protection that blocks changes to stack-managed resources from outside the stack.
- **Template spec**: a versioned template stored in Azure for others to deploy.
- **StackSet**: a CloudFormation feature that deploys one template to many accounts and regions.

# Module 51: Infrastructure as Code with Bicep, ARM and CloudFormation

Clicking through a portal works once. Rebuilding the same environment by hand ten times does not. Infrastructure as code (IaC) describes cloud resources in files you can review, store in Git and deploy the same way every time. This module covers why IaC matters, Bicep and ARM templates in Azure, parameters and variables, deploying with Bicep and AWS CloudFormation, and how to read a deployment error.

## Lesson 1: Why infrastructure as code

IaC means the template is the source of truth for what exists, not someone's memory of which buttons they pressed.

### Key ideas
- **Declarative** IaC describes the end state ("a storage account with these settings") and the platform works out how to get there. Bicep, ARM templates, CloudFormation and Terraform are all declarative.
- **Imperative** scripts list the steps to run (`az` or PowerShell commands). They are useful, but they do not say what should exist, and running one twice can fail or duplicate things.
- Benefits: **repeatable** environments, **reviewable** changes (a pull request shows exactly what will change), **versioned** history, faster recovery after a disaster and less **configuration drift**, where a live environment slowly differs from what was planned.
- Azure's native IaC is **ARM templates** (JSON) and **Bicep**, a cleaner language that compiles to ARM. AWS's native IaC is **CloudFormation** (YAML or JSON). Terraform works across both and is covered in the next module.
- Deployments are mostly **idempotent**: running the same template again leaves the environment in the same state instead of creating duplicates.
- Templates are code. Keep them in Git, review them and never put secrets in them.

### In practice
- Start by exporting or recreating one small environment, such as a resource group with a storage account, as a template. Do not try to convert everything at once.
- Keep one folder per environment or workload, with the template and a parameter file side by side.
- Use the portal to explore a service, then capture the result in a template so the portal is not the source of truth.

### Common mistakes
- Changing a resource in the portal after deploying it from a template. The next deployment may undo the change, or the two will quietly differ.
- Writing a huge template at once, so a failure is hard to find.
- Keeping templates only on one person's laptop.
- Putting passwords or keys in the template or the parameter file.

### Key terms
- **Infrastructure as code**: managing infrastructure through versioned files.
- **Declarative**: describing the desired end state.
- **Idempotent**: safe to run repeatedly with the same result.
- **Configuration drift**: live resources differing from their intended definition.
- **Template**: a file describing resources to deploy.

## Lesson 2: Bicep syntax

Bicep is a short, readable language for Azure resources. The Bicep tools turn it into an ARM template when you deploy.

### Key ideas
- A Bicep file is made of **resource** declarations, plus optional `param`, `var`, `output` and `module` items.
- A resource declaration has a **symbolic name** (used inside the file), a **type and API version** in quotes, and a **body** of properties: `resource stg 'Microsoft.Storage/storageAccounts@2023-05-01' = { ... }`.
- The **resource type** names the provider and kind. The **API version** fixes which version of the provider's schema you use.
- Other resources can be referenced by symbolic name, such as `stg.id`. Bicep works out the deployment order from these references, so you rarely write `dependsOn`.
- The same template can be written as an **ARM template** in JSON. It does the same job but is far longer, which is why Bicep is the better choice for new work.
- Bicep has a free VS Code extension that completes resource types and properties and shows errors as you type.

### In practice
- A small Bicep file for a storage account:

```bicep
param location string = resourceGroup().location
param storageName string

resource stg 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
  }
}

output storageId string = stg.id
```

- See the ARM JSON that Bicep produces, or convert an old template to Bicep:

```bash
az bicep build --file main.bicep
az bicep decompile --file template.json
```

### Common mistakes
- Guessing property names. Check the Microsoft Learn template reference for the resource type.
- Using an old API version that does not support a property you need.
- Naming a storage account with capital letters or hyphens. Names must be 3 to 24 lowercase letters and numbers, and unique across Azure.
- Treating decompiled output as finished. Clean up names and add parameters.

### Key terms
- **Bicep**: Azure's declarative language for deployments.
- **ARM template**: the JSON deployment format Azure Resource Manager runs.
- **Symbolic name**: the name used to refer to a resource inside the file.
- **Resource type**: the provider and kind of a resource, such as `Microsoft.Storage/storageAccounts`.
- **API version**: the schema version used for a resource type.

## Lesson 3: Parameters and variables

A template that only works with one fixed name is not reusable. Parameters let you deploy the same template to dev, test and production.

### Key ideas
- A **parameter** is a value you supply at deployment time: names, sizes, locations.
- Give a parameter a **type** (`string`, `int`, `bool`, `array`, `object`), and where it helps a **default value**.
- Decorators add rules: `@allowed([...])` limits values, `@minLength` and `@maxLength` check length, and `@description` documents the parameter.
- A **variable** is a value calculated inside the template, for example a name built from a prefix and the environment.
- **Secrets** such as an admin password use `@secure()` so the value is not logged. Better still, take the secret from Key Vault at deployment instead of passing it in the clear.
- A **parameter file** (`.bicepparam`) stores the values for one environment, so the template stays the same and only the file changes.
- AWS CloudFormation has the same idea: `Parameters` in the template and a parameters file or `--parameter-overrides` at deploy time.

### In practice
- Parameters, a variable and a decorator:

```bicep
@allowed(['dev', 'test', 'prod'])
param environment string

@description('Short app name, used in resource names')
@minLength(3)
@maxLength(10)
param appName string

@secure()
param adminPassword string

var storageName = take(toLower('st${appName}${environment}${uniqueString(resourceGroup().id)}'), 24)
```

- A parameter file for the test environment:

```bicep
using './main.bicep'

param environment = 'test'
param appName = 'erp'
param adminPassword = readEnvironmentVariable('ADMIN_PASSWORD')
```

- `uniqueString()` produces a 13-character repeatable hash, which helps with globally unique names. `take(..., 24)` trims the result to the storage account limit of 24 characters.

### Common mistakes
- Hard-coding names, so two deployments in one subscription collide.
- Making every value a parameter. Parameters you never change just add noise.
- Committing a parameter file with a real password in it.
- Building a name that is too long for the service and failing at deployment.

### Key terms
- **Parameter**: a value supplied when the template is deployed.
- **Variable**: a value calculated inside the template.
- **Decorator**: an annotation that adds rules or documentation to a parameter.
- **Parameter file**: a file holding the values for one deployment.
- **`@secure()`**: a decorator that keeps a value out of logs and deployment history.

## Lesson 4: Deploying a template: Bicep and CloudFormation

Deploying turns the template into real resources. Always check what will change before you apply it.

### Key ideas
- An Azure deployment targets a **scope**: a resource group, subscription, management group or tenant. A resource-group deployment is the common case.
- **Incremental** mode (the default) adds or updates the resources in the template and leaves others alone. **Complete** mode deletes resources in the group that are not in the template, so use it with care.
- `what-if` previews the changes (create, modify, delete, no change) without making them. Run it before every deployment to a shared environment.
- Each deployment is recorded in the resource group's deployment history, with its outputs and any errors.
- In AWS, a **CloudFormation stack** is the deployed instance of a template. Changing a stack makes a **change set**, a reviewable preview, before it is executed.
- If a stack create or update fails, CloudFormation **rolls back** by default, so you are left with the last good state instead of a half-built stack.
- Run deployments from a pipeline when you can, so every deployment is logged and uses the same credentials and checks.

### In practice
- Deploy and preview a Bicep file:

```bash
az group create --name rg-test --location uksouth

az deployment group what-if \
  --resource-group rg-test \
  --template-file main.bicep \
  --parameters main.bicepparam

az deployment group create \
  --name deploy-test-001 \
  --resource-group rg-test \
  --template-file main.bicep \
  --parameters main.bicepparam
```

- The same with Azure PowerShell:

```powershell
New-AzResourceGroupDeployment `
  -ResourceGroupName rg-test `
  -TemplateFile main.bicep `
  -TemplateParameterFile main.bicepparam
```

- Deploy a CloudFormation template as a stack:

```bash
aws cloudformation deploy \
  --template-file template.yaml \
  --stack-name erp-test \
  --parameter-overrides Environment=test AppName=erp
```

- Run the same deployment again. It should report no changes. If it does not, find out why.

### Common mistakes
- Deploying to production without `what-if` or a change set.
- Using complete mode in a resource group that holds other things, and deleting them.
- Deploying with an account that has more access than the job needs.
- Editing a CloudFormation-managed resource by hand, so the stack drifts from reality.

### Key terms
- **Scope**: the level a deployment targets, such as a resource group.
- **Incremental / complete mode**: whether a deployment leaves other resources alone or removes them.
- **`what-if`**: an Azure preview of what a deployment would change.
- **Stack**: a deployed CloudFormation template and its resources.
- **Change set**: a CloudFormation preview of the changes to a stack.

## Lesson 5: Reading a deployment error

Deployments fail. A calm, methodical read of the error is the skill that separates a junior from a stuck one.

### Key ideas
- Errors come in two stages. **Validation** or **preflight** errors appear before anything is created (a bad property, a missing parameter). **Deployment** errors appear while a resource is being created (a name already taken, a quota exceeded).
- Azure errors have a **code**, a **message** and often **details**. The top-level message is often only "deployment failed". The real cause is in the inner details or in the failed operation.
- Common causes: a name that is not valid or not unique, a region where the service or VM size is not available, a quota or capacity limit, a missing permission, a resource the template depends on that does not exist, and a wrong API version or property.
- Read the first error, not the last. Later errors are often side effects.
- In CloudFormation, the stack's **events** tab lists each resource and its status. Look for the first `CREATE_FAILED`, then read its **status reason**.
- A failed update that rolled back leaves you at the previous state. Fix the template and deploy again, rather than patching resources by hand.

### In practice
- List the failed operations of an Azure deployment:

```bash
az deployment group show \
  --resource-group rg-test --name deploy-test-001 \
  --query properties.error

az deployment operation group list \
  --resource-group rg-test --name deploy-test-001 \
  --query "[?properties.provisioningState=='Failed'].properties.statusMessage"
```

- Check the activity log for the same failure, and see who ran the deployment.
- Read a CloudFormation stack's failure:

```bash
aws cloudformation describe-stack-events \
  --stack-name erp-test \
  --query "StackEvents[?ResourceStatus=='CREATE_FAILED'].[LogicalResourceId,ResourceStatusReason]"
```

- Write down the cause and the fix in the ticket, then redeploy and confirm that a second run shows no changes.

### Common mistakes
- Retrying the same deployment again and again without reading the error.
- Fixing the live resource by hand and leaving the template wrong, so the next deployment fails the same way.
- Missing a quota error and searching the template for a typo.
- Deleting the whole resource group to start again when one value needed to change.

### Key terms
- **Preflight validation**: checks run before a deployment creates anything.
- **Error code**: the short identifier of a failure, such as `InvalidTemplate` or `StorageAccountAlreadyTaken`.
- **Rollback**: returning a stack to its last good state after a failure.
- **Quota**: a limit on how many of a resource you can create.
- **Stack events**: the log of what happened to each resource in a CloudFormation stack.

## Lesson 6: What-if, deployment scopes and template specs

A template that works in a test group still has to be deployed safely to shared environments, at the right level, and in a way other teams can reuse.

### Key ideas
- **What-if** compares the template with what exists and lists each change: **create**, **modify**, **delete**, **no change** and **ignore**. Read it like a code review. A `delete` you did not expect is a reason to stop.
- What-if is a best-effort preview. It can show noise, such as properties that Azure fills in itself, and it cannot always predict values that are only known at deployment. Use it as a guide, not a guarantee.
- Every deployment has a **scope**, and the command and the template must agree. A resource group deployment uses `az deployment group`. A subscription deployment uses `az deployment sub` and needs a `--location`, because the deployment record itself is stored in a region. Management group and tenant scopes have their own commands.
- In Bicep, the file declares its level with `targetScope = 'subscription'`. The default is `resourceGroup`. A subscription-level file can create resource groups and policy assignments, then call **modules** that deploy into those groups with `scope: resourceGroup(...)`.
- A **module** is a Bicep file that another file calls, so common pieces such as a storage account are written once.
- A **template spec** is a versioned template stored in Azure as a resource. Teams deploy from it without needing the source files. Access is controlled with Azure RBAC, so you can let people deploy an approved template without letting them edit it.
- A **Bicep registry** (an Azure Container Registry) holds modules for sharing in the same way. Template specs suit whole deployments, a registry suits reusable modules.
- **Deployment stacks** go one step further: they keep track of the resources a deployment created and can delete them when they are removed from the template, or deny changes made outside the stack.
- In AWS, the nearest tools are **change sets** for previews, **StackSets** for deploying one template to many accounts and Regions, and **Service Catalog** for approved products.

### In practice
- Preview a change and read the result before deploying:

```bash
az deployment group what-if \
  --resource-group rg-prod \
  --template-file main.bicep \
  --parameters main.prod.bicepparam
```

- Deploy at subscription scope. Note `sub` and `--location`:

```bash
az deployment sub create \
  --name deploy-landing-001 \
  --location uksouth \
  --template-file landing.bicep
```

- Declare the scope at the top of the Bicep file and call a module into a group:

```bicep
targetScope = 'subscription'

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-erp-test'
  location: 'uksouth'
}

module storage 'modules/storage.bicep' = {
  name: 'storage-deploy'
  scope: rg
  params: {
    storageName: 'sterptest001'
  }
}
```

- Publish a template spec version, then deploy from it:

```bash
az ts create \
  --name erp-environment --version 1.0 \
  --resource-group rg-templates --location uksouth \
  --template-file main.bicep

az deployment group create \
  --resource-group rg-erp-test \
  --template-spec "/subscriptions/<sub-id>/resourceGroups/rg-templates/providers/Microsoft.Resources/templateSpecs/erp-environment/versions/1.0"
```

- Preview a CloudFormation update with a change set instead of applying it straight away:

```bash
aws cloudformation create-change-set \
  --stack-name erp-test --change-set-name review-001 \
  --template-body file://template.yaml
aws cloudformation describe-change-set \
  --stack-name erp-test --change-set-name review-001
```

### Common mistakes
- Skipping what-if on production because the template "only changes one thing".
- Using `az deployment group` for a file whose `targetScope` is `subscription`, or leaving out `--location` at subscription scope.
- Running **complete** mode in a resource group that holds resources the template does not know about.
- Overwriting a template spec version that people already use. Publish a new version instead, so each deployment can say exactly which one it used.
- Granting wide rights on the resource group of template specs, so anyone can change the approved template.

### Key terms
- **What-if**: a preview of the changes a deployment would make.
- **Deployment scope**: the level a deployment targets: resource group, subscription, management group or tenant.
- **Module**: a Bicep file that other Bicep files call.
- **Template spec**: a versioned template stored in Azure for others to deploy.
- **Change set**: a CloudFormation preview of the changes to a stack.

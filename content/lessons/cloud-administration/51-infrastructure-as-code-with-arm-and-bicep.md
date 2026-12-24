# Module 51: Infrastructure as Code with Bicep, ARM and CloudFormation

Clicking through a portal works once. Rebuilding the same environment by hand ten times does not, and Jamal Okafor's request in the project is a typical one: can the test environment be deployed with one command instead of two hours of clicking? Infrastructure as code (IaC) is the answer. You describe cloud resources in files that can be reviewed, stored in Git and deployed the same way every time. This module covers why IaC matters, how Bicep and ARM templates describe Azure resources, how parameters and variables make a template reusable, how to deploy with Bicep and with AWS CloudFormation, how to read a deployment error, and how to preview and scope deployments safely.

## Lesson 1: Why infrastructure as code

Imagine a company that runs a test environment for its ERP system: a resource group, a virtual network, a storage account, a database and a web app. An administrator builds it in the portal over two hours, writing the settings in a notebook. Six months later someone has to build the same thing for another team, the administrator has left, and the notebook is missing half the settings. The new environment is slightly different, nobody can say how, and a bug that appears in one place never appears in the other. By the end of this lesson you should be able to explain what infrastructure as code is, why it solves these problems, and which tools belong to which cloud.

### The template is the source of truth

Infrastructure as code means that a file, not someone's memory, says what should exist. A **template** is a text file that lists the resources you want and their settings. A deployment tool reads the template and makes the cloud match it. Because the template is text, it can be handled like any other code: stored in **Git**, which keeps every version and who changed it, reviewed in a pull request before it is used, and run again whenever you need another copy.

That brings several practical benefits. An environment is **repeatable**: the tenth copy is the same as the first, because a program built it rather than a tired person. Changes are **reviewable**: a pull request shows exactly which line changed, so a colleague can notice that a storage account is about to become publicly readable before it happens. History is **versioned**: you can see what the environment looked like last March. Recovery from a disaster is faster, because you redeploy the template instead of reconstructing it. And you reduce **configuration drift**, which is what happens when a live environment slowly stops matching its plan because people changed things by hand.

### Declarative and imperative

There are two ways to automate. An **imperative** approach is a script that lists steps to run, such as a series of `az` or PowerShell commands: create the group, then create the storage account, then set this property. Scripts are useful, but a script only says what to do, not what the result should be. Running it twice may fail with "already exists", or create duplicates, and reading it does not tell you what the environment looks like when it finishes.

A **declarative** approach describes the end state: "a storage account with these settings exists in this resource group". The platform works out which steps are needed to get there, and what to do when part of it already exists. Bicep, ARM templates and CloudFormation are all declarative. So is Terraform, a tool that works across several clouds and is covered in the next module.

This is also why declarative deployments are described as mostly **idempotent**, which means that running the same template again leaves the environment in the same state instead of making a second copy. If the storage account already matches, nothing changes. You will use that property in the project, where a second run of the template should report no changes.

### The tools on each cloud

Azure's native format is the **ARM template**, a JSON file that Azure Resource Manager, the service that creates and manages Azure resources, reads. Writing JSON for a large environment is slow and hard to read, so Microsoft created **Bicep**, a shorter language that is converted to an ARM template when you deploy. New work should use Bicep, and the rest of this module teaches it, although you will meet ARM JSON in older projects and in what the portal exports. AWS's native format is **CloudFormation**, written in YAML or JSON, and the unit it deploys is a **stack**.

### Habits that make IaC work

A template is only the source of truth if people treat it that way. Keep templates in Git so there is one shared copy, and never only on one person's laptop. Review changes before they are deployed. Start small: take one resource group with one storage account, write that as a template, deploy it and confirm it works, then grow. Converting a whole environment at once produces a huge template where any failure is hard to find.

The most important habit is to stop changing deployed resources by hand. If an administrator edits a resource in the portal after a template created it, the template no longer describes reality. The next deployment may undo the manual fix and surprise everyone, or the two may quietly differ. Make changes in the template and redeploy. The portal remains valuable for exploring a service, but the result of that exploring should be captured in the template.

Secrets deserve special mention. A template is code that many people read, so it must never contain passwords or keys. Lesson 3 shows how to supply them safely.

### In practice

- Start by recreating one small environment, such as a resource group with a storage account, as a template. Do not try to convert everything at once.
- Keep one folder per workload, with the template and a parameter file side by side, so the files that belong together are found together.
- Use the portal to explore a service, then capture the result in a template so that the portal is not the source of truth.

### Common mistakes

- Changing a resource in the portal after deploying it from a template. The next deployment may undo the change, or the two will quietly differ.
- Writing a huge template at once, so a failure is hard to find.
- Keeping templates only on one person's laptop.
- Putting passwords or keys in the template or the parameter file.

### Key ideas

- Infrastructure as code keeps the definition of an environment in versioned files, which makes environments repeatable and changes reviewable.
- Declarative IaC states the desired end state, and imperative scripts list steps. Declarative deployments are mostly idempotent.
- Bicep and ARM templates are Azure's native formats, and CloudFormation is AWS's.
- Drift happens when live resources are changed by hand. Change the template instead.
- Keep templates in Git and keep secrets out of them.

### Key terms

- **Infrastructure as code**: managing infrastructure through versioned files.
- **Declarative**: describing the desired end state.
- **Idempotent**: safe to run repeatedly with the same result.
- **Configuration drift**: live resources differing from their intended definition.
- **Template**: a file describing resources to deploy.

## Lesson 2: Bicep syntax

The previous lesson said Bicep is the better way to write Azure templates. This lesson shows what a Bicep file looks like and how to read one, because most of your early work will be reading templates other people wrote and changing a line or two. By the end you should be able to take a small Bicep file apart, say what each part does, and know where to look for a property you do not remember.

### What a Bicep file contains

A Bicep file is a plain text file with the extension `.bicep`. It is built from a few kinds of item. A **resource** declaration says that a resource should exist. A `param` is a value the person deploying supplies. A `var` is a value calculated inside the file. An `output` returns a value after deployment, such as the ID of what was created. A `module` calls another Bicep file. The next lesson covers parameters and variables, so this lesson concentrates on resources.

### Anatomy of a resource declaration

Take the line `resource stg 'Microsoft.Storage/storageAccounts@2023-05-01' = { ... }`. It has four parts. The first word, `resource`, says what kind of item this is. `stg` is the **symbolic name**, which is the name you use to refer to this resource elsewhere in the same file. It is not the name the resource has in Azure. The quoted text is the **resource type and API version**. Then, after the equals sign, comes the body in braces, which holds the resource's properties.

The type, `Microsoft.Storage/storageAccounts`, has two parts: the **resource provider**, `Microsoft.Storage`, which is the Azure service that owns the resource, and the kind of resource inside it. The text after the `@` is the **API version**. Each Azure service publishes versions of its description of a resource, and the version you name decides which properties exist and how they behave. Choosing an old version can mean that a property you need is not available, so use a current one from the reference for that type. When you copy a resource from an example, check its API version as well as its properties, because examples are sometimes years old. The versions in this lesson's examples are valid, but newer ones exist for both the storage account and resource group types, so look up the latest in the reference before you start a real project.

### The body: name, location and properties

Most resources share a few top-level properties. `name` is the name the resource will have in Azure. `location` is the Azure region. Many resources also have a `sku`, the pricing tier or size, such as `Standard_LRS` for a storage account that keeps three copies in one datacentre, and a `kind`. The settings specific to the service go inside a `properties` object. In the example below, `minimumTlsVersion: 'TLS1_2'` makes the storage account refuse older, weaker encryption, and `allowBlobPublicAccess: false` stops anyone from making a container publicly readable.

Names can have rules. A storage account name must be 3 to 24 characters, using lowercase letters and numbers only, and it must be unique across all of Azure because it becomes part of a web address. That is why hard-coded storage names so often fail.

### Referencing other resources

Resources often need each other. A virtual machine needs a network interface, which needs a subnet. In Bicep you refer to another resource by its symbolic name and read its properties directly: `stg.id` is the resource ID of the storage account declared above. Bicep reads those references to work out the order of deployment, so the thing that is needed is created before the thing that needs it. You rarely write dependencies by hand, which was a common source of mistakes in JSON.

### Bicep and ARM JSON

Bicep is not a different system from ARM. When you deploy, the Bicep tooling converts the file to an ARM template and sends that to Azure Resource Manager. You can see the result with `az bicep build`, and you can go in the other direction with `az bicep decompile`, which turns an existing JSON template into Bicep. The decompiled file is a starting point, not a finished one: it often has awkward names and fixed values that should be parameters. Reading the generated JSON is also a good way to learn: put a short Bicep file next to its build output and you can see how each Bicep line maps to the JSON that Azure Resource Manager actually receives, which makes older ARM templates less intimidating when you meet them.

The free Bicep extension for Visual Studio Code is worth installing early. It suggests resource types and properties as you type, marks errors immediately and shows the documented values, which saves you from guessing.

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

The two parameters let the person deploying choose the name and, optionally, the location. The resource declares the account, and the output returns its ID when the deployment finishes.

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

### Key ideas

- A Bicep file is made of resource declarations, plus `param`, `var`, `output` and `module` items.
- A resource has a symbolic name, a type and API version, and a body of properties.
- Referencing `stg.id` tells Bicep the order to deploy in.
- Bicep converts to an ARM template when you deploy.
- The VS Code extension completes types and properties and shows errors as you type.

### Key terms

- **Bicep**: Azure's declarative language for deployments.
- **ARM template**: the JSON deployment format Azure Resource Manager runs.
- **Symbolic name**: the name used to refer to a resource inside the file.
- **Resource type**: the provider and kind of a resource, such as `Microsoft.Storage/storageAccounts`.
- **API version**: the schema version used for a resource type.

## Lesson 3: Parameters and variables

A template that works only with one fixed name is useful once. The test environment, the staging environment and production should come from the same template, with only a few values changed: the environment name, the size of a server, the region. Parameters make that possible, and variables keep the template tidy. By the end of this lesson you should be able to add parameters with sensible types and rules, build names with variables, handle a password safely and supply values from a parameter file.

### Parameters: values supplied at deployment

A **parameter** is a value that the person deploying gives to the template. You declare it with `param`, a name and a type, as in `param appName string`. The types you will use most are `string`, `int`, `bool`, `array` and `object`. A parameter can have a **default value**, which is used when nobody supplies one: `param location string = resourceGroup().location` uses the region of the resource group unless told otherwise. A parameter without a default must be supplied, and the deployment fails if it is not. That is a feature: it forces the person deploying to make a deliberate choice about values that have no safe default, such as the environment name.

Not everything should be a parameter. Make a value a parameter when it differs between deployments or between people, such as the environment, a size or a name. A value that never changes is clearer written into the template, and a template with fifty parameters is exhausting to use.

### Decorators: rules for parameters

A **decorator** is a line above a parameter that adds a rule or documentation. `@allowed(['dev', 'test', 'prod'])` limits the values to a list, so a typo such as `prodd` is rejected before anything is created. `@minLength(3)` and `@maxLength(10)` check the length of text. `@description('...')` explains the parameter, and the description appears in the portal and in tools, which helps the next person. Writing these rules turns mistakes into early, clear errors instead of confusing failures halfway through a deployment. A decorator is worth adding wherever a wrong value would only be discovered later. A name that is too long, for example, fails at the service with an obscure message, while `@maxLength(10)` rejects it at the start and says which parameter was wrong.

### Variables: calculated values

A **variable**, declared with `var`, is a value worked out inside the template. It is useful for building names from pieces so they follow a pattern. In the example below, the storage account name combines a prefix, the app name, the environment and a unique string. The function `toLower()` makes everything lowercase, as storage names require, and `uniqueString(resourceGroup().id)` produces a 13-character hash that is the same every time for the same resource group but differs between groups. That makes it ideal for names that must be unique across Azure. `take(..., 24)` then cuts the result to the 24-character limit.

### Secrets

Some parameters are sensitive, such as an administrator password. Mark them with `@secure()`, so Azure does not write the value to deployment logs or history. Even so, passing a password on the command line or storing it in a file is a risk. A better pattern is to keep secrets in **Azure Key Vault**, the service for storing secrets, and have the deployment read them from there. The point is that the password never appears in a file in Git. Consider what happens otherwise: a developer commits a parameter file containing the admin password, the repository is shared with a contractor, and the password is now in the history forever, even if the file is later deleted. Rotating a leaked password is far more work than reading it from a vault in the first place.

### Parameter files

A **parameter file** stores the values for one environment, so that the template stays identical and only the file changes. In Bicep the parameter file has the extension `.bicepparam`, starts with `using` to name the template it is for, and assigns each value with `param`. You deploy the same `main.bicep` with `test.bicepparam` for test and `prod.bicepparam` for production. The function `readEnvironmentVariable()` lets a parameter file read a value from an environment variable on the machine or pipeline, which keeps a password out of the file itself. A pipeline can set that variable from its own secret store just before it runs the deployment, so no person ever types or sees the value. For anything else that differs between environments, such as sizes, the parameter file is the right place, because it is meant to be committed and reviewed alongside the template.

AWS CloudFormation has the same idea. A template declares `Parameters`, and you supply values with a parameters file or with `--parameter-overrides` when deploying.

### In practice

- Parameters, a variable and decorators:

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

### Common mistakes

- Hard-coding names, so two deployments in one subscription collide.
- Making every value a parameter. Parameters you never change just add noise.
- Committing a parameter file with a real password in it.
- Building a name that is too long for the service and failing at deployment.

### Key ideas

- A parameter is a value supplied at deployment, with a type and optionally a default.
- Decorators such as `@allowed`, `@minLength` and `@description` add rules and documentation.
- A variable is calculated inside the template, which suits names built from parts.
- `@secure()` keeps a value out of logs, and Key Vault keeps the secret out of your files.
- A parameter file holds the values for one environment, so the template stays the same.

### Key terms

- **Parameter**: a value supplied when the template is deployed.
- **Variable**: a value calculated inside the template.
- **Decorator**: an annotation that adds rules or documentation to a parameter.
- **Parameter file**: a file holding the values for one deployment.
- **`@secure()`**: a decorator that keeps a value out of logs and deployment history.

## Lesson 4: Deploying a template: Bicep and CloudFormation

A template does nothing until it is deployed. Deploying turns the description into real resources, and because deployment can change or remove things that people use, the careful habit is to look at what will change before applying it. By the end of this lesson you should be able to deploy a Bicep file to a resource group, preview it first, understand the two deployment modes, and perform the equivalent task with CloudFormation.

### Where a deployment goes: scope

Every Azure deployment has a **scope**, the level at which it acts. The usual scope is a **resource group**, the container that holds related resources, and the command is `az deployment group create`. Deployments can also target a subscription, a management group or a tenant, which Lesson 6 covers. The scope you choose decides where the resources land and which command you use.

Before you deploy to a resource group, the group must exist. The first command in the example creates one. Azure Resource Manager then reads the template, checks it and creates resources in the order that their references require. Every deployment is recorded in the resource group's **deployment history**, along with its parameters, outputs and any errors, which is the first place to look later when something is wrong.

### Incremental and complete mode

A deployment has a **mode**. In the default **incremental** mode, Azure creates what is in the template, updates what differs, and leaves everything else in the group alone. In **complete** mode, Azure also deletes resources in the group that are not in the template. Microsoft's documentation says complete mode is no longer recommended, because it can delete resources that you did not intend to delete, and tells you to use other approaches, such as deployment stacks, when you need removal. Stay in incremental mode unless you have a specific reason and have checked exactly what is in the group.

### Preview before you apply

`az deployment group what-if` compares the template and its parameters with what is currently deployed and prints each change it would make, without changing anything. Run it before every deployment to a shared environment, and read it the way you would read a code review. Lesson 6 explains how to interpret the results. A surprising entry is a reason to stop and ask, not to continue. The preview costs seconds and changes nothing, whereas finding out after the fact that a deployment replaced a database setting is slow and sometimes impossible to undo. The same habit applies to every change: see the difference first, then decide.

### Deploying with CloudFormation

AWS does the same job with CloudFormation. You write a template in YAML or JSON, and the deployed instance of it is a **stack**. The command `aws cloudformation deploy` creates the stack if it does not exist, and otherwise updates it. Behind the scenes it builds a **change set**, a preview of what will change, and executes it. For production you can read the change set before it runs, which is the equivalent of `what-if`. Adding `--no-execute-changeset` to `deploy` creates the change set and stops, and `create-change-set` followed by `describe-change-set` does the same step by step.

If a stack creation or update fails, CloudFormation **rolls back** by default, returning to the last good state, so you are not left with a half-built stack. A failed rollback needs attention, but the usual outcome is that the environment is where it was before and you fix the template and try again.

### Deploying from a pipeline

Typing deployment commands by hand is fine for learning. For shared environments, run deployments from a **pipeline**, an automated process in a tool such as GitHub Actions or Azure Pipelines. Every deployment is then logged, uses the same credentials and checks, and follows the review of the pull request that changed the template. Give the pipeline's account only the access it needs, rather than the administrator rights a person would have. A pipeline that deploys to one resource group should be able to change that group and nothing else. Then a mistake in the template, or a stolen pipeline credential, can only damage what that account could already reach.

### Confirming the result

After a deployment, check the outputs and then run it again. A second run of the same template should report no changes, because idempotence means the environment already matches. If it reports changes, find out why: a property may be set differently by something else, or a value in the template may be calculated differently each time. Treat an unexpected change on the second run as a bug in the template, not as something to ignore, because the next real deployment will make the same unwanted change. A clean second run is the quickest test that your template describes the environment completely and honestly.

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

### Key ideas

- A deployment targets a scope, most often a resource group.
- Incremental mode, the default, leaves other resources alone. Complete mode can delete them and is no longer recommended.
- `what-if` in Azure and change sets in AWS preview changes before they are made.
- A CloudFormation stack is the deployed template, and failed changes roll back by default.
- A second run of a correct template reports no changes.

### Key terms

- **Scope**: the level a deployment targets, such as a resource group.
- **Incremental / complete mode**: whether a deployment leaves other resources alone or removes them.
- **`what-if`**: an Azure preview of what a deployment would change.
- **Stack**: a deployed CloudFormation template and its resources.
- **Change set**: a CloudFormation preview of the changes to a stack.

## Lesson 5: Reading a deployment error

Deployments fail, even for experienced engineers. A typo, a name that is taken, a region that lacks a service: each produces an error, and the skill that separates a stuck beginner from a competent administrator is reading it calmly and in the right order. By the end of this lesson you should know the two stages at which errors appear, the common causes, and how to find the real error in Azure and in CloudFormation.

### Two stages of failure

A deployment can fail at two points. First comes **validation**, sometimes called preflight validation, where Azure checks the template before creating anything. A property that does not exist, a missing parameter or a value outside an `@allowed` list is caught here. Nothing was created, so there is nothing to clean up. Second comes the **deployment** itself, where resources are created one after another. Errors here come from the real world: a name already in use, a quota that has been reached, a region without the VM size you asked for. Some resources may already exist when it fails, and which ones depends on what was deployed first.

Knowing the stage tells you where to look. A validation error is almost always in your template or parameters. A deployment error is as likely to be about the environment as about your code.

### How an Azure error is structured

An Azure error has a **code**, a **message** and often a list of **details**. The code is a short identifier such as `InvalidTemplate` or `StorageAccountAlreadyTaken`. The top-level message is frequently unhelpful, something like "At least one resource deployment operation failed". The real cause is in the details, and in the failed **operation**, which is the record of one resource's creation within the deployment. So the method is to find the operations whose state is `Failed` and read their status messages.

### The usual causes

A short list covers most failures. A **name** is invalid or not unique, which is typical for storage accounts. A **region** does not offer the service or the VM size. A **quota**, the limit on how many of a resource you can create, has been reached, often for virtual CPUs. A **permission** is missing, so the account running the deployment cannot create the resource. A **dependency** is missing, such as a subnet that does not exist. An **API version** or **property** is wrong. With practice you will recognise each from its message.

### Which error to read first

Read the first error, not the last. When one resource fails, the resources that depend on it fail too, and their errors say things like "parent resource not found". Those are side effects. Fix the first failure and the rest usually disappear. Searching the template for a typo in the last error wastes time. The order matters more than it seems: if a storage account failed for a taken name and the web app that uses it then failed because the account was missing, only the first of those errors describes a real problem. Sort the operations by time and begin with the earliest failure.

### Reading a CloudFormation failure

CloudFormation records progress in the stack's **events**. Each event shows a resource, a status and a reason. Look for the first `CREATE_FAILED` or `UPDATE_FAILED`, then read its status reason, which names the cause. If the failure caused a rollback, the stack returns to its previous state. As in Azure, the right move is to correct the template and deploy again, not to patch resources by hand, because a hand-patched resource no longer matches the template. Do not keep retrying either. If the stack is stuck in a failed rollback state, you need to read why before continuing, and AWS provides a way to continue an update rollback once the cause is fixed. If a stack was only partly created and cannot be recovered, delete it and create it again, which is cheap compared with guessing.

### Closing the loop

When the deployment works, write the cause and the fix in the ticket, so the next person who sees the same error finds the answer. Then run the deployment a second time and confirm that it reports no changes. This also helps a future reader: an entry such as "quota for standard D-series vCPUs reached in UK South, increased quota and redeployed" saves the next engineer an hour. Deleting the whole resource group to start again is rarely needed and loses resources that were created successfully, along with any data they hold.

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

The first command shows the top-level error, and the second lists the status messages of the operations that failed, which is where the specific cause appears.

- Check the activity log for the same failure, and see who ran the deployment.
- Read a CloudFormation stack's failure:

```bash
aws cloudformation describe-stack-events \
  --stack-name erp-test \
  --query "StackEvents[?ResourceStatus=='CREATE_FAILED'].[LogicalResourceId,ResourceStatusReason]"
```

### Common mistakes

- Retrying the same deployment again and again without reading the error.
- Fixing the live resource by hand and leaving the template wrong, so the next deployment fails the same way.
- Missing a quota error and searching the template for a typo.
- Deleting the whole resource group to start again when one value needed to change.

### Key ideas

- Validation errors appear before anything is created. Deployment errors appear while resources are being created.
- An Azure error has a code, a message and details, and the cause is usually in the failed operation.
- Common causes are names, regions, quotas, permissions, missing dependencies and wrong API versions.
- Read the first error. Later ones are often side effects.
- Fix the template, not the live resource, and redeploy.

### Key terms

- **Preflight validation**: checks run before a deployment creates anything.
- **Error code**: the short identifier of a failure, such as `InvalidTemplate` or `StorageAccountAlreadyTaken`.
- **Rollback**: returning a stack to its last good state after a failure.
- **Quota**: a limit on how many of a resource you can create.
- **Stack events**: the log of what happened to each resource in a CloudFormation stack.

## Lesson 6: What-if, deployment scopes and template specs

A template that works in a test group still has to be deployed safely to shared environments, at the right level, and in a way other teams can reuse. In a real company, one team writes an approved environment template and many other people deploy it. By the end of this lesson you should be able to read a what-if result, choose the right deployment scope, split a template into modules and share a template so that people can deploy it without editing it.

### Reading a what-if result

`what-if` compares the template with what exists and lists a change for each resource. The Bicep documentation names seven change types, and these are the five you will see most. (The other two are **NoEffect**, a read-only property that the service will ignore, and **Deploy**, which appears when the preview is set to show only resource IDs and cannot tell whether properties will change.) **Create** means the resource does not exist and will be made. **Modify** means it exists and some properties will change, and the output lists which. **NoChange** means the resource is already as described. **Ignore** means the resource exists but is not in the template, so it will not be touched. **Delete** appears only in complete mode with JSON templates, and means the resource would be removed.

Read it like a code review. A `Delete` or a `Modify` you did not expect is a reason to stop and find out why. What-if is a best-effort preview: it can show noise, such as properties Azure fills in itself, and it cannot always predict values that are known only at deployment. Treat it as a guide, not a guarantee.

### Deployment scopes

The scope decides where a deployment acts, and the command and the template must agree. A resource group deployment uses `az deployment group`. A subscription deployment uses `az deployment sub`, and it needs `--location`, because the record of the deployment itself is stored in a region even though the subscription is not in one. Management group and tenant deployments have their own commands.

In a Bicep file, the first line states the level with `targetScope = 'subscription'`. The default is `resourceGroup`. A subscription-level file can do things a resource group file cannot, such as creating resource groups and assigning policies. It can then deploy resources into the groups it created by calling modules with a `scope` set to that group.

### Modules: reuse inside Bicep

A **module** is a Bicep file that another Bicep file calls. If every project needs a storage account built to the company's rules, you write it once as `storage.bicep` and call it wherever it is needed, passing parameters. The caller's code stays short and everyone gets the same secure configuration. The `module` item gives the call a name, the path to the file, the scope and the parameter values. Because a module is called with parameters, the same file can serve many callers: one project asks for a geo-redundant account and another for the cheapest option, and both still follow the company's rules on encryption and public access, which are written once inside the module.

### Sharing templates: template specs and registries

Sometimes the people who deploy a template should not edit it, or may not have access to its source. A **template spec** is a template stored in Azure as a resource, with versions. People deploy from it by version without needing the files. Because it is a resource, Azure role-based access control applies: you can allow a team to deploy an approved template without letting them change it, by granting rights to use the spec and not to write it.

A **Bicep registry**, which is an Azure Container Registry, serves a related purpose for modules. Template specs suit whole deployments, and a registry suits reusable pieces that other Bicep files import. Publish a new version when something changes rather than overwriting one that people already use, so that each deployment can say exactly which version it came from.

### Deployment stacks and AWS equivalents

A **deployment stack** goes further than an ordinary deployment. It remembers which resources it manages, so that when you remove a resource from the template, the stack can delete it as well, and it can deny changes made outside the stack. That is the safer route to what complete mode tried to do. You choose what happens to resources that leave the template: they can be detached and left running, or deleted. Deployment stacks need Azure CLI 2.61.0 or later, or Azure PowerShell 12.0.0 or later, so check your version before relying on them. In AWS, the nearest tools are **change sets** for previews, **StackSets** for deploying one template to many accounts and Regions, and **Service Catalog** for approved products.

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
- Running complete mode in a resource group that holds resources the template does not know about.
- Overwriting a template spec version that people already use. Publish a new version instead.
- Granting wide rights on the resource group of template specs, so anyone can change the approved template.

### Key ideas

- What-if lists create, modify, no-change, ignore and delete changes. Read it like a code review, and treat it as a guide.
- The deployment scope decides the command: `group` for a resource group, `sub` for a subscription, and `sub` needs `--location`.
- A module is a Bicep file that other files call, so a standard piece is written once.
- A template spec is a versioned template that people can deploy without editing it. Access is controlled with Azure RBAC.
- Deployment stacks track what they created, and AWS offers change sets, StackSets and Service Catalog.

### Key terms

- **What-if**: a preview of the changes a deployment would make.
- **Deployment scope**: the level a deployment targets: resource group, subscription, management group or tenant.
- **Module**: a Bicep file that other Bicep files call.
- **Template spec**: a versioned template stored in Azure for others to deploy.
- **Change set**: a CloudFormation preview of the changes to a stack.

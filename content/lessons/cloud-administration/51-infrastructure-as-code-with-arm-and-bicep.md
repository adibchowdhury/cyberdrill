# Module 51: Infrastructure as Code with Bicep, ARM and CloudFormation

Clicking through a portal works once. Rebuilding the same environment by hand ten times does not. Infrastructure as code (IaC) describes cloud resources in files you can review, store in Git and deploy the same way every time. This module covers why IaC matters, Bicep and ARM templates in Azure, parameters and variables, deploying with Bicep and AWS CloudFormation, and how to read a deployment error.

## Lesson 1: Why infrastructure as code

Imagine you have just built a test environment for the finance team's ERP application: a resource group, a storage account with the right security settings, and tags for cost tracking. It took forty minutes in the portal. Next week the team asks for an identical copy for user testing, and in March they want a production version. This lesson explains why doing that by hand goes wrong, and how writing the environment down as code fixes it. By the end you should be able to explain what infrastructure as code is, the difference between declarative and imperative approaches, and what you gain from keeping templates in Git.

### The problem with building by hand

Every time you click through a portal, you make dozens of small choices: a region, a size, a setting you toggled and then forgot. Nothing records them. When you build the second copy, you rely on memory and on whatever notes you wrote, so the copy differs in small ways. Perhaps the test storage account allows public blob access and the new one does not. Nobody notices until something behaves differently in production than it did in test, and by then nobody can say what the difference is.

The same problem shows up when something breaks. If a resource group is deleted by mistake, rebuilding it means repeating all the clicking, under pressure, from memory. And if a colleague changes a setting in the portal, nothing tells you. Your environment slowly drifts away from what you believe it is. This slow divergence between what you planned and what actually exists is called **configuration drift**, and manual work is its main cause.

You already know that Azure resources sit in resource groups and carry tags (module 7). Those are exactly the details a template captures, so an environment can be rebuilt from a file instead of from memory.

### What infrastructure as code means

**Infrastructure as code** means you describe your cloud resources in text files and let a tool create them. The file is called a **template**. Because it is text, you get everything developers already use for code: you store it in Git, so every change has an author and a date; colleagues review changes in a pull request before they are applied; and you can go back to an earlier version if a change causes trouble. The template, not anyone's memory, becomes the source of truth for what should exist.

For the ERP environment, the template would say something like "a storage account named X in UK South, with TLS 1.2 as the minimum version and public blob access off". You do not write how to create it. You write what you want to end up with.

### Declarative and imperative approaches

That last point is the key distinction. A **declarative** template describes the **end state**. Azure Resource Manager (ARM), the service behind the portal and every Azure tool, reads it, compares it with what exists and works out the steps. Bicep, ARM templates, AWS CloudFormation and Terraform are declarative.

An **imperative** script lists steps: run this command, then that one. You could write the ERP environment as a PowerShell script of `New-AzStorageAccount` calls. That is a real and useful technique, and you will write such scripts. But a script says nothing about what should exist, only what to do. Run it twice and the second `create` may fail because the resource is already there, or worse, make a duplicate. You then have to write checks for "does it exist already?" yourself.

A declarative template avoids that. If you deploy the same template twice, Resource Manager sees the storage account already matches the file and leaves it alone. This property is called being **idempotent**: repeating the operation gives the same result as doing it once. It is what makes deploying safe to repeat, which matters when a pipeline runs the deployment every day.

### Where the tools fit

Azure has two native formats. **ARM templates** are JSON files that Resource Manager runs directly. JSON is precise, but ARM templates are long and hard to read, because every value is wrapped in bracketed expressions. **Bicep** is a newer language created for Azure that is far shorter and easier to read. When you deploy a Bicep file, the Bicep tools compile it to an ARM template first, so anything an ARM template can do, Bicep can do. Microsoft's documentation describes Bicep as a transparent abstraction over ARM templates. For new work, write Bicep.

On AWS, the native equivalent is **AWS CloudFormation**, whose templates are written in YAML or JSON. Terraform, covered in the next module, is a third-party tool that works across both clouds. All of them follow the same idea, so what you learn here transfers.

One more design point is worth knowing. Bicep and CloudFormation work in different ways under the hood. Bicep keeps no state file: Azure itself is the record of what exists, and each deployment compares your file with the live resources. CloudFormation keeps its own record in a **stack**, the set of resources it created from one template. You will meet stacks in lesson 4.

### In practice

Do not try to convert a whole estate at once. Pick one small environment, such as a resource group with one storage account, and capture it as a template. Keep one folder per workload in Git, with the template and its parameter file side by side (lesson 3).

The portal still has a place. Use it to explore a new service and see which settings exist, then record what you chose in the template, so the portal is where you learn and the file is where the truth lives. If a resource already exists, the portal can export it as a template, and that export is a starting point rather than a finished file, because it is usually noisy.

When a change is needed, edit the template, open a pull request, have it reviewed and deploy it. The review shows exactly which lines changed, which a portal click never does.

### Common mistakes

- Changing a resource in the portal after deploying it from a template. The next deployment may undo the change, or the two will quietly differ.
- Writing a huge template at once, so a failure is hard to find. Start small and grow.
- Keeping templates only on one person's laptop, which brings back the "only in someone's memory" problem.
- Putting passwords or keys in the template or the parameter file. Templates are stored in Git and read by many people.

### Key ideas

- IaC makes a text file, not memory, the source of truth for what exists.
- Declarative templates describe the end state; imperative scripts list steps and do not say what should exist.
- Deploying a declarative template twice should leave the environment unchanged (idempotent).
- Git history and pull requests give you reviewed, versioned infrastructure changes.
- ARM templates are Azure's JSON format; Bicep compiles to them; CloudFormation is AWS's equivalent; Terraform spans both.
- Drift happens when live resources change outside the template.

### Key terms

- **Infrastructure as code**: managing infrastructure through versioned files.
- **Declarative**: describing the desired end state.
- **Imperative**: describing the steps to run.
- **Idempotent**: safe to run repeatedly with the same result.
- **Configuration drift**: live resources differing from their intended definition.
- **Template**: a file describing resources to deploy.

## Lesson 2: Bicep syntax

Knowing why to use templates is not enough; you have to read and write one. Bicep is deliberately small, and a handful of ideas cover most files. This lesson builds the ERP test storage account step by step, so that by the end you can read a Bicep file line by line, explain each part, and spot the common mistakes.

### Anatomy of a resource declaration

The heart of a Bicep file is the **resource declaration**. Here is the smallest useful one:

```bicep
resource stg 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'sterptest001'
  location: 'uksouth'
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
}
```

Read it left to right. The word `resource` starts the declaration. `stg` is the **symbolic name**: a label that only exists inside this file, so other parts of the file can refer to this resource. It is not the name the resource gets in Azure. The quoted text is the **resource type** and **API version**, joined by `@`. After the equals sign comes the **body**, in curly braces, holding the properties.

The resource type has two parts. `Microsoft.Storage` is the **resource provider**, the Azure service that owns this kind of resource, and `storageAccounts` is the kind of resource it manages. Every resource you create in Azure has such a type.

The API version, `2023-05-01`, picks which version of the provider's interface you are writing against. Providers add properties over time, so a property that exists in a newer version may be rejected in an older one. Pinning the version also means your file keeps meaning the same thing next year.

### Inside the body

Inside the body, `name` is the Azure name of the resource and `location` is the region. Most resources have these two. `sku` and `kind` are specific to storage accounts: `Standard_LRS` means standard performance with locally redundant storage (redundancy is explained in the storage modules), and `StorageV2` is the general-purpose account kind.

Many settings sit under a nested object called `properties`. Bicep uses curly braces for objects and square brackets for arrays, and it does not need commas between properties, only new lines. Strings use single quotes. To put a value inside a string you write `${...}`, called string interpolation: `'st${appName}'` joins `st` and the value of `appName`.

### Parameters, variables and outputs

A file is rarely hard-coded. Bicep has three other building blocks. `param` declares a value supplied at deployment time. `var` declares a value calculated inside the file. `output` hands a value back when deployment finishes, such as a resource ID that a pipeline or another template needs. The next lesson covers parameters and variables in depth; here they appear in a full file:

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

`resourceGroup().location` is a function that returns the region of the resource group you deploy into, so the storage account lands in the same region unless you say otherwise. `stg.id` reads the ID of the resource declared above. That is how resources refer to one another.

Two further details help when you read other people's files. Comments start with `//` and run to the end of the line, or sit between `/*` and `*/`. And an `output` is evaluated after the deployment, so it can expose values that Azure only decides at creation time, such as a generated endpoint address or the ID of a new resource. A pipeline can then read that output and pass it to the next step, for example to deploy an application into the storage account that was just created.

### How Bicep orders resources

When one resource uses a value from another, such as `vnet.id` or `stg.name`, Bicep sees the reference and works out that the second must be created first. You normally write nothing to say so. Resource Manager then deploys resources that depend on nothing at the same time, and the dependent ones afterwards. In ARM JSON you had to write `dependsOn` lists by hand. If you ever need an order with no value shared between two resources, Bicep has a `dependsOn` property for that, but it is rare.

### Bicep and ARM JSON side by side

Everything above compiles to an ARM template. The same storage account in JSON has a `$schema` line, a `contentVersion`, and a `resources` array in which the type, API version and name are separate entries, and every function call is a string like `"[parameters('storageName')]"`. It means the same thing but is much longer. You will see ARM JSON because older projects and the portal's export produce it, so be able to recognise it, but write Bicep. Because the two are equivalent, you do not have to convert everything at once: an existing ARM template keeps working, and a Bicep file can call it, so a team can move across one file at a time.

### Tools that save time

Install the free Bicep extension for Visual Studio Code. It knows every Azure resource type, completes property names, shows allowed values and marks errors as you type, which is faster than reading documentation for every property. It also warns about mistakes that would otherwise only appear at deployment time, such as a value outside the allowed list, which saves a failed run and the wait that goes with it. For anything the editor does not know, the Microsoft Learn template reference lists every property of each resource type and API version.

### In practice

Two commands convert between formats. Both belong to the Azure CLI's `bicep` group:

```bash
az bicep build --file main.bicep
az bicep decompile --file template.json
```

`build` compiles `main.bicep` to `main.json`, which shows you exactly what Resource Manager will run. `decompile` goes the other way, turning an old ARM template into a Bicep file. Microsoft describes decompiling as a best-effort starting point, so expect to tidy the result: rename symbolic names, replace repeated literals with parameters and remove properties you do not need.

When a deployment complains about a property, open the reference page for that exact type and API version and compare it with your file.

### Common mistakes

- Guessing property names. Check the template reference or let the editor suggest them.
- Using an old API version that does not support a property you need.
- Naming a storage account with capital letters or hyphens. Names must be 3 to 24 characters of lowercase letters and numbers, and unique across all of Azure.
- Treating decompiled output as finished.
- Confusing the symbolic name (`stg`) with the Azure name (`name:`). Changing the first changes nothing in Azure.

### Key ideas

- A resource declaration has a symbolic name, a type with API version, and a body of properties.
- The type names the provider and the kind of resource; the API version fixes the schema.
- `param`, `var` and `output` make a file reusable and let it return values.
- Referring to another resource's properties creates the deployment order automatically.
- Bicep compiles to ARM JSON; use `az bicep build` to see it and `decompile` to convert old templates.

### Key terms

- **Bicep**: Azure's declarative language for deployments.
- **ARM template**: the JSON deployment format Azure Resource Manager runs.
- **Symbolic name**: the name used to refer to a resource inside the file.
- **Resource type**: the provider and kind of a resource, such as `Microsoft.Storage/storageAccounts`.
- **API version**: the schema version used for a resource type.

## Lesson 3: Parameters and variables

A template that only works with one fixed name is not reusable. The ERP team needs the same environment three times: dev, test and prod. If you copy and edit the file each time, you are back to drift, because the three copies change independently. This lesson shows how parameters and variables let one template serve all three, and how to keep secrets out of it.

### Parameters: values supplied at deployment

A **parameter** is a value you provide when you deploy. It has a name, a **type** and optionally a **default value**. The types are `string`, `int`, `bool`, `array` and `object`.

```bicep
param location string = resourceGroup().location
param appName string
```

`location` has a default, so you can leave it out and the resource group's region is used. `appName` has none, so deployment asks for it, and fails if you do not supply it. As a rule, give a default when a sensible one exists, and leave it off when each deployment must make a deliberate choice.

### Decorators add rules

A **decorator** is a line starting with `@` placed above a parameter. Decorators put rules and documentation next to the thing they apply to:

```bicep
@allowed(['dev', 'test', 'prod'])
param environment string

@description('Short app name, used in resource names')
@minLength(3)
@maxLength(10)
param appName string
```

`@allowed` rejects any value not in the list, so a typo like `tset` is caught before anything is created. `@minLength` and `@maxLength` check the length of strings. `@description` shows up in the portal and in the editor so the next person knows what to enter. Validation is cheap here, and it is far better than an obscure failure halfway through a deployment.

### Variables: values calculated in the file

A **variable** is computed from other values and cannot be supplied from outside. Use one when the same expression appears more than once or is complicated enough to deserve a name. The ERP storage name needs to include the app, the environment and something to make it unique, and must fit inside Azure's 24-character limit:

```bicep
var storageName = take(toLower('st${appName}${environment}${uniqueString(resourceGroup().id)}'), 24)
```

Reading from the inside out: `uniqueString(resourceGroup().id)` makes a repeatable 13-character hash from the resource group's ID. The same group always gives the same value, so redeploying finds the same account rather than creating another, but a different group gives a different one. The string interpolation joins `st`, the app name, the environment and the hash. `toLower` forces lowercase, and `take(..., 24)` keeps only the first 24 characters. For `erp` and `test`, that is `sterptest` plus the 13-character hash, 22 characters, which fits. Note the trap, though: `take` cuts from the end, so a long `appName` would cut into the hash and weaken uniqueness. That is one reason for the `@maxLength(10)` on `appName`.

### Parameter files: one template, many environments

You could type every value on the command line each time, but that is error-prone. A **parameter file** holds the values for one environment. Bicep's own format uses the `.bicepparam` extension:

```bicep
using './main.bicep'

param environment = 'test'
param appName = 'erp'
```

The `using` line links the parameter file to its template, so the deployment command can be given just the parameter file. You keep `main.dev.bicepparam`, `main.test.bicepparam` and `main.prod.bicepparam` next to `main.bicep`. The template is identical everywhere; only the small file differs. Parameter names in the file must match the template exactly, and the file may only contain parameters the template declares. A value given on the command line overrides the same one in the file.

Production often differs by more than a name: a bigger size or a more resilient storage SKU. Put those as parameters with sensible defaults, rather than writing a second template.

### Secrets

Passwords, keys and tokens need special care. Mark such a parameter `@secure()`:

```bicep
@secure()
param adminPassword string
```

A secure parameter's value is not written to the deployment history or logs. But Microsoft's documentation warns that a parameter file stores its values as plain text, so a real password must never be written in one. Instead, read it from Azure Key Vault at deployment time, using the `getSecret` function in the parameter file, or avoid passwords entirely by using managed identities. In a pipeline, `readEnvironmentVariable('NAME')` can read a value that the pipeline supplies, but check that the pipeline keeps the variable secret. For a beginner, the rule is simple: if you would not want it on a shared screen, it does not belong in a file in Git.

### The same idea in CloudFormation

CloudFormation has the same concept under a `Parameters:` section in the template, where each parameter has a `Type` and may have a `Default` and `AllowedValues`. You supply values at deploy time with `--parameter-overrides`, shown in the next lesson. Where Bicep builds names with `${}`, CloudFormation uses the `!Sub` function. The idea is identical, which means the habits you build here carry over: make the template general, put the environment-specific values outside it, validate them early, and keep secrets out of the files. On AWS, secrets are normally kept in a managed secret store such as AWS Secrets Manager and referenced from the template, not typed into it.

### In practice

A pipeline for the ERP app deploys the same `main.bicep` with `main.test.bicepparam` to `rg-erp-test` and `main.prod.bicepparam` to `rg-erp-prod`. When someone asks "what is different in prod?", you compare two small files rather than two environments. When a deployment fails on a name, you check the variable that builds it, not every resource.

### Common mistakes

- Hard-coding names, so two deployments in one subscription collide.
- Making every value a parameter. Parameters you never change just add noise.
- Committing a parameter file with a real password in it.
- Building a name that is too long for the service and failing at deployment.
- Forgetting that storage account names allow no hyphens or capitals.

### Key ideas

- Parameters make one template reusable; variables name calculated values.
- Decorators validate and document parameters, so errors appear before deployment.
- `uniqueString()` gives repeatable uniqueness; `take()` limits length.
- A `.bicepparam` file per environment keeps the template the same everywhere.
- Secrets use `@secure()` and Key Vault, never plain text in files.

### Key terms

- **Parameter**: a value supplied when the template is deployed.
- **Variable**: a value calculated inside the template.
- **Decorator**: an annotation that adds rules or documentation to a parameter.
- **Parameter file**: a file holding the values for one deployment.
- **`@secure()`**: a decorator that keeps a value out of logs and deployment history.

## Lesson 4: Deploying a template: Bicep and CloudFormation

Writing a template changes nothing in the cloud. Deploying it does. This lesson follows the ERP template from your laptop to a real resource group: what a deployment is, where it is aimed, what happens to things already there, and how to preview before you commit. Then it shows the AWS equivalent.

### What a deployment is

When you deploy, the tool sends the compiled template and your parameter values to Azure Resource Manager. Resource Manager checks the request, works out the order of resources from their dependencies, and creates or updates them, running independent resources in parallel. Each run is recorded as a **deployment** with a name, its parameters, its outputs and its result, shown in the resource group's **Deployments** page. That history is your audit trail and the first place to look when something fails.

A deployment is aimed at a **scope**: a resource group, a subscription, a management group or a tenant. Most are resource-group deployments, where the group must already exist. The commands differ per scope, which lesson 6 covers.

### Deploying to Azure

```bash
az group create --name rg-erp-test --location uksouth

az deployment group create \
  --name deploy-test-001 \
  --resource-group rg-erp-test \
  --parameters main.test.bicepparam
```

The first command creates the resource group; the group's location only says where its metadata is stored. The second runs the deployment. `--name` labels the deployment record, `--resource-group` is the target, and `--parameters` gives the `.bicepparam` file. Because that file's `using` line names the template, you do not pass `--template-file`. With a plain JSON parameters file, or inline values, you do pass `--template-file main.bicep`. If you do not give a deployment name, the tool makes one up from the file name, but a name you choose makes the history easier to read, and a pipeline can include the build number in it. Azure PowerShell offers the same through `New-AzResourceGroupDeployment` with `-ResourceGroupName`, `-TemplateFile` and `-TemplateParameterFile`.

### Incremental and complete mode

What if the resource group already holds something that is not in your template? The **deployment mode** decides. In **incremental** mode, the default, resources in the template are created or updated, and other resources in the group are left alone. In **complete** mode, resources in the group that are not in the template are deleted.

Microsoft now says complete mode is not recommended, because it can delete things you did not intend to, and points to **deployment stacks** for managing deletions instead. Subscription-level deployments do not support complete mode at all. Treat the default as your friend.

Even incremental mode has a subtlety. It is incremental per resource, not per property. If a resource is in your template, Resource Manager applies the template's full definition for it. Suppose a colleague added a `costCenter` tag in the portal and your template does not list it: redeploying can remove that tag, and omitted properties are typically reset to the provider's defaults. This is also why portal edits clash with templates (lesson 1).

### Previewing with what-if

Before changing anything shared, ask Resource Manager what it would do:

```bash
az deployment group what-if \
  --resource-group rg-erp-test \
  --parameters main.test.bicepparam
```

The output lists each resource with a symbol: `+` create, `~` modify, `-` delete, and so on. Nothing is changed, so it is safe to run as often as you like, and it needs the same permissions as a real deployment. Add `--confirm-with-what-if` to `az deployment group create` to see the preview and be asked to continue. In PowerShell, add `-Whatif` to the deployment command. Lesson 6 explains how to read it carefully.

### CloudFormation: stacks and change sets

AWS has a different model. A **stack** is the set of AWS resources CloudFormation creates and manages from one template, and you update the stack, not individual resources. Here is the ERP template in YAML, with one S3 bucket (AWS's object storage, the counterpart of blob storage):

```yaml
AWSTemplateFormatVersion: '2010-09-09'
Parameters:
  Environment:
    Type: String
    AllowedValues: [dev, test, prod]
  AppName:
    Type: String
Resources:
  DataBucket:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Sub '${AppName}-${Environment}-data-${AWS::AccountId}'
```

`Parameters` declare inputs, `Resources` list what to create, each with a logical name (`DataBucket`) and a `Type`. `!Sub` substitutes values into a string, and `AWS::AccountId` is a built-in value that makes the bucket name unique. Deploy it:

```bash
aws cloudformation deploy \
  --template-file template.yaml \
  --stack-name erp-test \
  --parameter-overrides Environment=test AppName=erp
```

`deploy` creates the stack if the name is new, or updates it if the stack exists. It does this by creating a **change set**, a list of the changes CloudFormation will make, and then running it. Add `--no-execute-changeset` to create the change set and stop, so you can review it first. If your template creates IAM resources, you must add `--capabilities CAPABILITY_IAM` (or `CAPABILITY_NAMED_IAM`) to confirm you know it affects permissions. A change set is not a guarantee of success; AWS says some failures only appear when it runs.

If a create or update fails, CloudFormation **rolls back** by default, returning the stack to its last good state instead of leaving it half-built.

### Running it again

Deploy the same template and parameters a second time. The result should be no changes. CloudFormation's `deploy` reports that there is nothing to update, and Azure's what-if shows no changes, apart from some harmless noise (lesson 6). If a second run reports changes, something in the template is not stable, such as a value that changes each time, and you should find out why. This check is worth making a habit after the first successful deployment of any new template, because it proves the template describes a stable state. A template that keeps wanting to change something will cause surprise changes in the middle of a busy week.

### In practice

Use a pipeline for shared environments, so each deployment is logged and uses the same service identity, not someone's personal account. Give that identity only the rights it needs, such as Contributor on `rg-erp-test` rather than on the subscription. Run what-if as a step before the deploy step, and require approval for production.

### Common mistakes

- Deploying to production without what-if or a change set.
- Using complete mode in a group that holds other things, and deleting them.
- Passing `--template-file` and a `.bicepparam` file that points at a different template.
- Deploying with an account that has more access than the job needs.
- Editing a CloudFormation-managed resource by hand, so the stack drifts from reality.

### Key ideas

- A deployment sends a template and parameters to Resource Manager, which orders and creates resources.
- Each deployment targets a scope; resource group is the usual one.
- Incremental mode (default) leaves unlisted resources alone; complete mode deletes them and is no longer recommended.
- What-if previews changes without making them.
- A CloudFormation stack is the deployed template; change sets preview updates; failures roll back by default.

### Key terms

- **Scope**: the level a deployment targets, such as a resource group.
- **Incremental / complete mode**: whether a deployment leaves other resources alone or removes them.
- **`what-if`**: an Azure preview of what a deployment would change.
- **Stack**: a deployed CloudFormation template and its resources.
- **Change set**: a CloudFormation preview of the changes to a stack.

## Lesson 5: Reading a deployment error

Deployments fail, and the error text is long and looks hostile. The ERP deployment fails at 4pm on a Friday: the portal says "Deployment failed. Click here for details" and a red banner. This lesson teaches a calm, repeatable way to find the real cause, whether it is in Azure or AWS, and to fix it in the template rather than by hand.

### Two stages of failure

A deployment can fail at two different moments, and knowing which tells you where to look. First comes **validation**, sometimes called **preflight**. Resource Manager checks the request before creating anything: is the syntax valid, are required parameters present, do you have permission, does the property exist? Failures here mean nothing was created, and the error usually points at the template or the parameters. You can run it on its own with `az deployment group validate`.

Second comes the **deployment itself**, where resources are created one by one. Here the failure comes from the service creating that one resource: the storage account name is already taken, the region has no capacity for that VM size, or a quota is reached. Some resources may already have been created when another one fails.

### The shape of an Azure error

An Azure error has a **code**, a **message** and often a list of **details**. The outer code is frequently just `DeploymentFailed`, which Microsoft's troubleshooting page calls a general error that does not give you what you need. The cause is in the inner details. Treat the top-level message as a headline, and read the nested error under it. The portal shows the nested error when you expand the failed operation, and the command line shows it in the `details` list. The code is also the best thing to search for, because the same few codes account for most failures, and Microsoft Learn has a page of common deployment errors that lists each code with its usual fix.

Typical inner codes, and what they mean:

| Code | Usual meaning |
| --- | --- |
| `StorageAccountAlreadyTaken` | Storage account names are unique across Azure; choose another |
| `AccountNameInvalid` | The name breaks the rules (length, capitals, characters) |
| `SkuNotAvailable` | That size or SKU is not offered in this region |
| `ResourceQuotaExceeded` or `OperationNotAllowed` | A subscription, group or regional limit would be exceeded |
| `AuthorizationFailed` | The identity deploying lacks rights, or a resource provider is not registered |
| `RequestDisallowedByPolicy` | An Azure Policy (module 7) forbids what the template asks for |
| `InvalidTemplate` | The template has a syntax or reference problem |

Two of these deserve extra explanation because they are not mistakes in the template. A **quota** is a limit Azure places on how many of something your subscription may have in a region, such as virtual CPU cores. A template can be perfect and still fail because the ERP test environment would push the subscription over its core limit. The fix is to choose a smaller size, use another region, or ask for a higher quota, and none of those is a typo hunt. In the same way, `SkuNotAvailable` often means the VM size exists but not in that region or zone, so the same template succeeds in another region.

Permissions and registration cause the third group of failures. Your identity needs rights to write the resources and to create deployments. A resource provider such as `Microsoft.Storage` must also be registered in the subscription before you can use it; most are registered automatically, but a new subscription or an unusual service may need it done first. `AuthorizationFailed` covers both cases, so check the role assignment before you suspect the file.

### Finding the real error

Start with the deployment record. In the portal, open the resource group, then **Deployments**, then the failed one, and expand the failed operation. From the command line:

```bash
az deployment group show \
  --resource-group rg-erp-test --name deploy-test-001 \
  --query properties.error

az deployment operation group list \
  --resource-group rg-erp-test --name deploy-test-001 \
  --query "[?properties.provisioningState=='Failed'].properties.statusMessage"
```

The first command prints the error object stored on the deployment. `--query` is a filter written in JMESPath: here it keeps only the `error` property. The second lists each operation (one per resource) and keeps those whose state is `Failed`, showing their status messages, which is where the specific cause usually is. The **Activity log** of the resource group records the same failure and who started the deployment, which helps when a pipeline did it.

Read the first error, not the last. When one resource fails, others that depend on it fail too, and their errors are side effects. Fix the first and the rest often disappear.

### Reading CloudFormation failures

CloudFormation records every step as a **stack event**, each with a resource, a status and a reason. In the console, open the stack's **Events** tab. From the CLI:

```bash
aws cloudformation describe-stack-events \
  --stack-name erp-test \
  --query "StackEvents[?ResourceStatus=='CREATE_FAILED'].[LogicalResourceId,ResourceStatusReason]"
```

This gets the events and keeps those that failed to create, printing the resource's logical name and the reason text. Events are returned newest first, so the earliest failure is the lowest in the list; find it, because later `ROLLBACK` events and cancelled resources are consequences. If an update fails, CloudFormation rolls back to the previous state and the stack shows `UPDATE_ROLLBACK_COMPLETE`. A stack that failed during its very first create stays in `ROLLBACK_COMPLETE` and cannot be updated: you delete it and create it again.

### The fix belongs in the template

Say the error is `StorageAccountAlreadyTaken` for `sterptest001`. The tempting move is to rename the account in the portal. But the template still says `sterptest001`, so the next deployment, by you or a pipeline, fails again. Fix the template, for example by building the name with `uniqueString` as in lesson 3, commit it and redeploy. Then run the deployment a second time to confirm it reports no changes. Write the cause and the fix in the ticket, because the same error will come back for someone else.

### In practice

A short routine works for almost every failure. Was it validation or deployment? Find the deepest error code. Match it to a cause: name, region or size, quota, permission, policy or dependency. Change the template or the request, not the live resource. Redeploy. If the cause is a quota or a permission, no template edit will help: request more quota or the right role, and say so in the ticket.

### Common mistakes

- Retrying the same deployment again and again without reading the error.
- Fixing the live resource by hand and leaving the template wrong.
- Missing a quota error and searching the template for a typo.
- Deleting the whole resource group to start again when one value needed to change.
- Reading the last error instead of the first.

### Key ideas

- Validation errors happen before anything is created; deployment errors happen during creation.
- The outer `DeploymentFailed` message is not the cause; read the inner details and failed operations.
- Common causes are names, regions or sizes, quotas, permissions, policy and dependencies.
- In CloudFormation, find the first `CREATE_FAILED` event and its status reason.
- Correct the template, then redeploy and check a second run changes nothing.

### Key terms

- **Preflight validation**: checks run before a deployment creates anything.
- **Error code**: the short identifier of a failure, such as `InvalidTemplate` or `StorageAccountAlreadyTaken`.
- **Rollback**: returning a stack to its last good state after a failure.
- **Quota**: a limit on how many of a resource you can create.
- **Stack events**: the log of what happened to each resource in a CloudFormation stack.

## Lesson 6: What-if, deployment scopes and template specs

A template that works in a test group still has to be deployed safely to shared environments, at the right level, and in a way other teams can reuse. The ERP team now wants the whole landing zone built by template: the resource groups themselves, then storage inside them. And the platform team wants other teams to deploy an approved version without editing it. This lesson covers reading what-if properly, choosing a scope, splitting a template into modules, and sharing it as a template spec.

### Reading what-if like a code review

What-if compares your template with what exists and lists a change for each resource. The main change types are **Create** (not there yet), **Modify** (exists, and properties will change), **NoChange** (exists, and nothing will change), **Ignore** (exists but is not in your template, so it is left alone) and **Delete**. Microsoft documents Delete as applying to complete-mode deployments, so you should rarely see it. Read the output as a reviewer: does every `Modify` match what you intended to change? A change you did not expect is a reason to stop and find out why.

What-if is a prediction, not a promise. It can show noise: properties that Azure sets itself may appear as deleted even though they will not change. It cannot evaluate values known only during deployment, such as `utcNow()`, `newGuid()` or anything that uses `listKeys()`, and it shows those expressions unevaluated. Modules that it cannot analyse are also skipped, and newer tools print a diagnostic when this happens. Microsoft's own page says an empty result is not proof that a deployment is safe. Use what-if as a strong guide, along with review and testing.

### Choosing the deployment scope

Every deployment has a **scope**, and the command and the file must agree. Resource-group deployments use `az deployment group`. Subscription deployments use `az deployment sub`, management group deployments `az deployment mg`, and tenant deployments `az deployment tenant`. The subscription command needs `--location`, because Azure stores the deployment record itself in a region. Reusing the same deployment name with a different location gives an `InvalidDeploymentLocation` error.

Inside a Bicep file, `targetScope` declares the level. The default is `resourceGroup`. A file that creates resource groups must run at subscription scope, because a resource group lives in a subscription:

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

```bash
az deployment sub create \
  --name deploy-landing-001 \
  --location uksouth \
  --template-file landing.bicep
```

The file creates the group, then calls a module with `scope: rg`, which tells Resource Manager to run the module's resources inside that group. A **module** is simply another Bicep file, here `modules/storage.bicep`, that a main file calls with `module`. It has its own parameters, takes values through `params`, and can return outputs. Modules let you write the storage account once and reuse it for every workload. Note that `sterptest001` is only an example; a real name must be globally unique.

### Sharing templates: template specs and registries

How do other teams use your approved ERP template? Emailing files, or pointing people at a repo, leads to copies that drift. A **template spec** is a versioned template stored in Azure as a resource, in a resource group. People deploy from it without needing the source file. Access uses ordinary Azure RBAC: with the Template Spec Reader role, a person can deploy it but not change it, and Microsoft documents that users need only read access to the spec to deploy its template.

```bash
az ts create \
  --name erp-environment --version 1.0 \
  --resource-group rg-templates --location uksouth \
  --template-file main.bicep

az deployment group create \
  --resource-group rg-erp-test \
  --template-spec "/subscriptions/<sub-id>/resourceGroups/rg-templates/providers/Microsoft.Resources/templateSpecs/erp-environment/versions/1.0"
```

`az ts create` compiles the Bicep file and stores it as version 1.0; publishing does not deploy anything. The second command deploys that version by its resource ID, which includes the version number. Create a new version for each change rather than overwriting a published one, so each deployment can say exactly which version it used. Microsoft allows updating an existing version for hotfixes, but you lose that traceability.

A **Bicep registry** is an alternative: modules are published to an Azure Container Registry and called from other Bicep files. Microsoft's guidance is that it is mostly preference: registry content can only be deployed from another Bicep file, while template specs can be deployed directly from the CLI, PowerShell or the portal.

### Managing the whole lifecycle with deployment stacks

A normal deployment creates resources but does not remember them. If you remove a storage account from the template, it stays in Azure. A **deployment stack** keeps track of the resources it deployed and can detach or delete them when they leave the template, and it can deny changes made outside the stack. Microsoft recommends stacks, not complete mode, for deleting removed resources. Preview those changes with what-if before use. For the ERP environment, a stack would mean that deleting the storage account's block from the file and redeploying could remove the account itself, which a plain deployment never does. That is powerful, so pair it with the deny settings and a review step, and read the what-if output before applying it.

### The AWS equivalents

On AWS, **change sets** play the role of what-if for one stack. **StackSets** deploy one template to many accounts and Regions at once. **Service Catalog** offers approved products that teams can launch, which is close to template specs. If the ERP firm ran on AWS, a change set would answer "what will this update do to the stack?", a StackSet would roll the same baseline out to every team account, and Service Catalog would let teams launch the approved ERP product without reading the template. The goals are the same as on Azure: preview before applying, deploy consistently at scale, and share approved designs without letting anyone edit them.

### In practice

Before a production update, run what-if with the production parameter file and read every line:

```bash
az deployment group what-if \
  --resource-group rg-erp-prod \
  --parameters main.prod.bicepparam
```

For a CloudFormation update, create and view a change set without applying it:

```bash
aws cloudformation create-change-set \
  --stack-name erp-test --change-set-name review-001 \
  --template-body file://template.yaml
aws cloudformation describe-change-set \
  --stack-name erp-test --change-set-name review-001
```

`create-change-set` records the proposed changes against the existing stack; `describe-change-set` lists them. Execute it with `aws cloudformation execute-change-set` once the review is done. If your template declares parameters without defaults, add `--parameters` to the first command, or it will fail.

### Common mistakes

- Skipping what-if on production because the template "only changes one thing".
- Using `az deployment group` for a file whose `targetScope` is `subscription`, or leaving out `--location` at subscription scope.
- Running **complete** mode in a resource group that holds resources the template does not know about.
- Overwriting a template spec version that people already use. Publish a new version instead.
- Granting wide rights on the resource group of template specs, so anyone can change the approved template.

### Key ideas

- Read what-if like a code review; it is a best-effort preview, not a guarantee.
- The scope of the file (`targetScope`) and the command (`group`, `sub`, `mg`, `tenant`) must match.
- Modules let a file call other Bicep files; `scope:` aims them at a resource group.
- Template specs share versioned templates through RBAC; registries share modules.
- Deployment stacks track what a deployment created and can remove it later.

### Key terms

- **What-if**: a preview of the changes a deployment would make.
- **Deployment scope**: the level a deployment targets: resource group, subscription, management group or tenant.
- **Module**: a Bicep file that other Bicep files call.
- **Template spec**: a versioned template stored in Azure for others to deploy.
- **Change set**: a CloudFormation preview of the changes to a stack.

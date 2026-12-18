# Module 7: Resource Organization and Tagging

A cloud account fills up quickly. A few weeks after the first project there are dozens of virtual machines, disks, networks and databases, and nobody remembers who made them or what they are for. This module teaches the habits that keep a subscription understandable: grouping resources, naming them consistently, tagging them with an owner, protecting the important ones with locks, and finding the ones that slipped through.

## Lesson 1: Resource groups and how to use them

A **resource group** is a container for Azure resources that belong together. Every Azure resource lives in exactly one resource group.

### Key ideas
- A resource group holds the resources for one workload, one environment, or one lifecycle. A good test is: "Would I delete these things together?" If so, they belong in one group.
- A resource group has a location, which is where Azure stores its metadata. The resources inside can be in other regions.
- Deleting a resource group deletes every resource inside it. This is useful for cleaning up a test and dangerous on a production group.
- Resource groups cannot be nested. A group cannot contain another group.
- You can apply access (Azure RBAC), Azure Policy and locks at the resource group scope, and they flow down to every resource inside.
- Many, but not all, resource types can be moved to another resource group or subscription after creation.
- AWS has no mandatory container. The account is the main boundary. **AWS Resource Groups** is a separate feature that collects resources by tag or by CloudFormation stack so you can view and act on them together.

### In practice
- A typical layout is one group per workload and environment, such as `rg-shop-prod` and `rg-shop-dev`, plus shared groups for things like networking or monitoring.
- Create a group and list the groups:

```bash
az group create --name rg-shop-dev --location westeurope
az group list --output table
```

- List what is inside a group, or move a resource to another group:

```bash
az resource list --resource-group rg-shop-dev --output table
az resource move --destination-group rg-shop-prod --ids <resource-id>
```

- Clean up a finished test environment in one command:

```bash
az group delete --name rg-shop-dev --yes
```

### Common mistakes
- Putting everything in one group, so nothing can be deleted or secured separately.
- Grouping by resource type (all VMs together) instead of by workload.
- Mixing resources with different lifecycles, so a cleanup deletes something still in use.
- Assuming the group's location is where every resource runs.

### Key terms
- **Resource group**: an Azure container for related resources.
- **Scope**: the level at which access, policy or a lock applies, such as a subscription or resource group.
- **Lifecycle**: the period from creating a resource to deleting it.
- **AWS Resource Groups**: an AWS feature that collects resources by tag or stack.

## Lesson 2: Naming conventions that scale

A **naming convention** is an agreed pattern for resource names. Good names tell you what a resource is, what it belongs to and where it runs, without opening it.

### Key ideas
- Azure's Cloud Adoption Framework suggests a pattern such as `<type>-<workload>-<environment>-<region>-<instance>`, for example `vm-shop-prod-weu-001`.
- A short prefix for the resource type makes lists easy to read. Common abbreviations include `rg` (resource group), `vm` (virtual machine), `vnet` (virtual network) and `kv` (key vault).
- Many names cannot be changed after creation. Renaming usually means recreating the resource, so choose the pattern first.
- Rules differ by resource type. A storage account name must be 3 to 24 characters, lowercase letters and numbers only, and unique across all of Azure, so it cannot use hyphens.
- Do not put secrets or personal data in names. Names show up in logs, bills and URLs.
- AWS names are often free text, and many resources get an ID such as `i-0abc...` instead. Use a `Name` tag, and add a pattern like `shop-prod-web-01`.

### In practice
- Write the convention on one page: the pattern, the allowed abbreviations, the allowed values for environment (`dev`, `test`, `prod`) and region codes.
- Check a name before you use it. Storage account names are the usual surprise:

```bash
az storage account check-name --name stshopprodweu001
```

- Apply the pattern when you create a resource, so nobody has to rename later:

```bash
az group create --name rg-shop-prod-weu-001 --location westeurope
```

### Common mistakes
- Names such as `test1`, `newvm` or `john-vm` that mean nothing in six months.
- Putting details that change, such as a team name or a size, into a name that cannot be changed.
- A pattern so long that it hits length limits on some resource types.
- Agreeing a convention but never writing it down, so every engineer invents their own.

### Key terms
- **Naming convention**: an agreed pattern for resource names.
- **Cloud Adoption Framework**: Microsoft's guidance for adopting Azure, including naming recommendations.
- **Abbreviation**: a short code for a resource type, such as `vm`.
- **Globally unique name**: a name that no one else in the whole service can already be using.

## Lesson 3: Tags for ownership and cost

A **tag** is a name and value pair you attach to a resource, such as `owner` = `web-team`. Tags are how you answer "who owns this?" and "who pays for this?".

### Key ideas
- Tags exist in both clouds. Azure and AWS each allow up to 50 user-defined tags per resource, with limits on key and value length.
- Azure tag names are not case sensitive for operations, but values are. AWS keys and values are both case sensitive, so `Owner` and `owner` are different tags there.
- A small required set works better than a long list. A common starting set is `owner`, `environment` and `cost-centre`.
- Tags on a resource group are **not** inherited by the resources inside it by default. Azure Policy can copy them down, using the built-in "Inherit a tag from the resource group if missing" policy.
- Cost tools can group spend by tag. In Azure, use Cost analysis and group by tag. In AWS, you must first activate a tag as a **cost allocation tag** in the Billing console, and it only affects costs from then on.
- Tag names starting with `aws:` are reserved by AWS and cannot be edited.
- Do not store secrets in tags. Many people and tools can read them.

### In practice
- Create a group with tags, then add tags to an existing resource without removing its others:

```bash
az group create --name rg-shop-prod-weu-001 --location westeurope \
  --tags owner=web-team environment=prod cost-centre=CC1042
az tag update --resource-id <resource-id> --operation Merge \
  --tags owner=web-team environment=prod
```

- The same in Azure PowerShell:

```powershell
Update-AzTag -ResourceId $id -Operation Merge -Tag @{ owner = 'web-team'; environment = 'prod' }
```

- Tag an AWS resource by its ARN:

```bash
aws resourcegroupstaggingapi tag-resources \
  --resource-arn-list arn:aws:ec2:eu-west-1:111122223333:instance/i-0123456789abcdef0 \
  --tags owner=web-team,environment=prod
```

### Common mistakes
- Inconsistent spelling, such as `Owner`, `owner` and `owned-by`, which makes reports unreliable.
- Replacing all of a resource's tags when you meant to add one. In Azure, use the `Merge` operation.
- Assuming a tag on the resource group tags everything inside it.
- Waiting until the bill arrives to start tagging.

### Key terms
- **Tag**: a name and value pair attached to a resource.
- **Cost allocation tag**: an AWS tag activated so it appears in billing reports.
- **Tag inheritance**: copying a tag from a group to its resources, which needs a policy in Azure.
- **Cost centre**: the part of a business that pays for a resource.

## Lesson 4: Resource locks

A **resource lock** stops a resource from being deleted or changed by accident, even by someone who has permission to do so.

{{visual:locks-and-tags}}

### Key ideas
- Azure has two lock levels. **CanNotDelete** lets people read and change a resource but not delete it (the portal calls this level **Delete**). **ReadOnly** lets people read it but not change or delete it.
- A lock set on a subscription or resource group is inherited by every resource inside it. If locks conflict, the most restrictive one applies.
- Locks apply to the management plane (operations through Azure Resource Manager), not to the data inside a resource. A lock on a storage account does not stop someone deleting a blob in it.
- ReadOnly can cause surprises, because some "read" actions are really POST calls. For example, a ReadOnly lock on a storage account blocks listing its keys.
- To create or remove a lock you need permission on `Microsoft.Authorization/locks/*`. The Owner and User Access Administrator roles have it.
- AWS has no general lock. Use the protection each service offers: EC2 termination protection, RDS deletion protection, S3 Object Lock, and CloudFormation stack policies. IAM permissions control who can turn them off.

### In practice
- Protect a production group from deletion:

```bash
az lock create --name lock-no-delete --lock-type CanNotDelete \
  --resource-group rg-shop-prod-weu-001
az lock list --resource-group rg-shop-prod-weu-001 --output table
```

- The same in Azure PowerShell:

```powershell
New-AzResourceLock -LockName lock-no-delete -LockLevel CanNotDelete `
  -ResourceGroupName rg-shop-prod-weu-001
```

- Turn on termination protection for an AWS EC2 instance:

```bash
aws ec2 modify-instance-attribute --instance-id i-0123456789abcdef0 \
  --disable-api-termination
```

### Common mistakes
- Using ReadOnly on a group where services need to write, then wondering why things fail.
- Thinking a lock is a security control. It prevents accidents, not a determined administrator, who can remove it.
- Forgetting a lock exists when a deletion fails, and not knowing where to look.
- Locking everything, including dev and test, which slows down normal work.

### Key terms
- **Resource lock**: a setting that blocks deleting or changing a resource.
- **CanNotDelete**: an Azure lock level that allows changes but blocks deletion.
- **ReadOnly**: an Azure lock level that blocks changes and deletion.
- **Management plane**: the operations that create, change and delete resources.
- **Termination protection**: the AWS EC2 setting that blocks termination through the API.

## Lesson 5: Finding and fixing untagged resources

Even with a standard, resources get created without tags. The job is to find them, fix them, and make it harder to repeat.

### Key ideas
- Start with a query, not a guess. Ask the cloud which resources lack a required tag.
- In Azure, `az resource list` with a `--query` filter finds them. For large estates, **Azure Resource Graph** searches across many subscriptions quickly.
- In AWS, the Resource Groups Tagging API and **Tag Editor** search by tag. They find resources that are tagged or have been tagged before, so a resource that never had a tag may not appear. **AWS Config** has a managed `required-tags` rule that reports non-compliant resources.
- Find the owner before you tag. Check the Activity log (Azure) or CloudTrail (AWS) to see who created the resource, and ask them.
- Prevention is better than cleanup. Azure Policy can **deny** creating a resource without a tag, or **modify** it to add one. AWS can enforce tags with service control policies and IAM conditions.
- Resources nobody claims should be reported, then stopped, and deleted only after an agreed wait.

### In practice
- List Azure resources with no `owner` tag:

```bash
az resource list --query "[?tags.owner==null].{Name:name, Group:resourceGroup, Type:type}" --output table
```

- The same query in Azure PowerShell:

```powershell
Get-AzResource | Where-Object { -not $_.Tags -or -not $_.Tags.ContainsKey('owner') } |
  Select-Object Name, ResourceGroupName, ResourceType
```

- Search all subscriptions with Azure Resource Graph (it needs the `resource-graph` extension):

```bash
az graph query -q "resources | where isnull(tags.owner) | project name, type, resourceGroup"
```

- Report AWS resources by a tag value:

```bash
aws resourcegroupstaggingapi get-resources --tag-filters Key=owner
```

### Common mistakes
- Tagging resources with a guessed owner instead of finding the real one.
- Deleting unowned resources straight away, then breaking something that mattered.
- Fixing the existing resources but not adding a policy, so the problem returns.
- Forgetting that a few resource types do not support tags.

### Key terms
- **Azure Resource Graph**: a service for querying resources across subscriptions.
- **Tag Editor**: an AWS tool for finding and tagging resources.
- **AWS Config**: an AWS service that checks resources against rules.
- **Azure Policy**: a service that audits or enforces rules, such as required tags.
- **Orphaned resource**: a resource with no known owner or purpose.

## Lesson 6: Enforcing tags with Policy

Asking people to add tags does not work for long. A policy engine checks every create and update request, so the rule applies to everyone, including scripts and pipelines.

### Key ideas
- **Azure Policy** evaluates resources against rules and applies an **effect**. For tags, the useful effects are `Audit` (report non-compliant resources), `Deny` (block the request), `Modify` (add or change tags automatically) and `Append`.
- Azure ships built-in definitions for common tag rules, such as requiring a tag on resources, requiring a tag on resource groups, and inheriting a tag from the resource group if the resource does not have it.
- **Inheriting** matters because resource group tags are not copied to the resources inside them by default. A `Modify` policy can copy the tag down.
- A `Modify` policy needs a **managed identity** with enough rights to change the tags, and existing resources are fixed through a **remediation task**. New policy assignments do not change what already exists on their own.
- Start with `Audit` to see how many resources would fail. Switching straight to `Deny` can break deployments and pipelines that nobody told about the new rule.
- Assign a policy at the scope that fits: a management group for the whole company, or a subscription or resource group for a smaller area. Policy assigned at a scope applies to everything below it.
- In AWS, **tag policies** in AWS Organizations standardize tag keys and allowed values across accounts. To block creation without a tag, combine **service control policies** or IAM policy conditions such as `aws:RequestTag` with the AWS Config `required-tags` rule for reporting. Tag policies alone report on and can enforce the format of tags that exist, they do not make a tag mandatory.

### In practice
- A company wants every resource to have an `owner` tag. The administrator assigns an audit policy to the subscription, reads the compliance results, fixes the largest gaps, then changes the assignment to deny new untagged resources.
- Find the built-in definition by name and assign it to a subscription, then check results:

```bash
POLICY=$(az policy definition list \
  --query "[?displayName=='Require a tag on resources'].name | [0]" --output tsv)

az policy assignment create \
  --name require-owner-tag \
  --display-name "Require owner tag" \
  --policy "$POLICY" \
  --params '{ "tagName": { "value": "owner" } }' \
  --scope "/subscriptions/<subscription-id>"

az policy state summarize --resource "/subscriptions/<subscription-id>"
```

- When a deployment is denied, the error names the policy that blocked it. Read the message, add the tag, and redeploy.
- In AWS, list the Config rules that report on tags:

```bash
aws configservice describe-config-rules --query "ConfigRules[?Source.SourceIdentifier=='REQUIRED_TAGS'].ConfigRuleName"
```

### Common mistakes
- Turning on `Deny` for tags with no warning, then breaking a pipeline at the worst moment.
- Assuming a policy assignment fixes existing resources. It reports them, and remediation is a separate step.
- Requiring tags but not allowing for resource types that do not support tags, which makes deployments fail or reports look wrong.
- Assigning a policy to a single resource group and believing the whole subscription is covered.

### Key terms
- **Azure Policy**: the Azure service that evaluates resources against rules and enforces them.
- **Effect**: what a policy does when a resource matches, such as audit, deny or modify.
- **Remediation task**: a job that applies a Modify policy to resources that already exist.
- **Tag policy**: an AWS Organizations policy that standardizes tag keys and values.
- **Service control policy (SCP)**: an AWS Organizations guardrail that limits what accounts can do.

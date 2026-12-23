# Fact check: Cloud Administration module 7 (Resource Organization and Tagging)

Date: 2026-12-23. Checked by cloud-sim with each page open.

## Pages opened

- Lesson 1 (resource groups, location, moving): Microsoft Learn, Azure Resource Manager overview; Manage resource groups with the Azure CLI (the group stores metadata, location is where metadata is stored); Move resources to a new resource group or subscription (resource ID changes, groups locked for up to four hours, read-only lock blocks a move); Azure CLI reference, `az resource move` (`--destination-group`, `--ids`) and `az group`; AWS Resource Groups user guide.
- Lesson 2 (naming): Microsoft Learn, Cloud Adoption Framework "Define your naming convention" and "Abbreviation recommendations for Azure resources" (pattern, `rg`, `vm`, `vnet`, `st`, `kv`, name permanence); Naming rules and restrictions for Azure resources (resource group 1-90 characters, storage account 3-24 lowercase letters and numbers, global scope); Azure CLI reference, `az storage account check-name`; Storage resource provider REST reference, Check Name Availability (`nameAvailable`, `reason`, `message`; reasons `AccountNameInvalid`, `AlreadyExists`).
- Lesson 3 (tags): Microsoft Learn, Tag resources, resource groups and subscriptions (50 tags, tag names case-insensitive and values case-sensitive, no inheritance); Azure CLI reference, `az tag update` (Merge, Replace, Delete); Az.Resources reference, `Update-AzTag`; Group and allocate costs using tag inheritance; Built-in Azure Policy definitions list ("Inherit a tag from the resource group if missing"); AWS Tagging best practices (50 user tags, `aws:` prefix reserved, keys and values case sensitive); AWS Billing, cost allocation tags and Backfill cost allocation tags; AWS CLI reference, `resourcegroupstaggingapi tag-resources`.
- Lesson 4 (locks): Microsoft Learn, Lock your resources to protect your infrastructure (CanNotDelete and ReadOnly, portal names Delete and Read-only, inheritance, most restrictive wins, control plane only, List Keys example, Owner and User Access Administrator); Azure CLI reference, `az lock create`; Az.Resources reference, `New-AzResourceLock`; AWS CLI reference, `ec2 modify-instance-attribute` (`--disable-api-termination`); Amazon RDS user guide, deleting a DB instance (deletion protection).
- Lesson 5 (finding untagged resources): Microsoft Learn, Azure Resource Graph quickstart for the CLI (`az extension add --name resource-graph`, `az graph query`); Azure CLI reference, `az graph` (`-q`); Activity log (90 days retention); Azure CLI reference, `az monitor activity-log list` (`--resource-id`, `--offset`, `caller`); AWS CLI reference, `resourcegroupstaggingapi get-resources` (tagged or previously tagged resources); AWS Config, `required-tags` (identifier REQUIRED_TAGS).
- Lesson 6 (policy): Microsoft Learn, Azure Policy Modify effect (managed identity, remediation task), Append effect (Modify recommended for tags), Remediate non-compliant resources, Azure Policy scope, Built-in definitions list ("Require a tag on resources" is Deny and does not apply to resource groups); AWS Organizations, tag policies (can enforce, untagged resources not evaluated).

## Corrections

- Lesson 1: "a move can briefly lock the resource" now says what the documentation says: during a move both resource groups are locked against creating, deleting and updating resources for up to four hours, while the moved resources keep running.
- Lesson 1: the claim that a group in an unavailable region means you "could still not manage resources" is softened to match the documentation, which says some operations might stay unavailable until recovery.
- Lesson 3: "[an AWS cost allocation tag] only applies to costs from then on ... you cannot recover earlier months" was wrong. AWS offers a backfill of up to the previous 12 months. The text now says so, and that activation can take up to 24 hours to show.
- Lesson 3: "A tag-management feature in Cost Management can also reapply tags" was vague. It now names the tag inheritance setting, says it copies tags onto usage records only, and that it is limited to some billing account types.
- Lesson 4: "stack policies" removed from the list of delete protections, because a CloudFormation stack policy guards updates to stack resources and termination protection is what blocks deleting a stack.
- Lesson 6: the tag policy sentence now says a tag policy can enforce its rules but does not evaluate untagged resources, which is why it does not make a tag mandatory.

## Confirmed

- Resource group name limit of 90 characters; storage account names 3-24 lowercase letters and numbers, globally unique; `az storage account check-name` result fields.
- Azure tag names are case-insensitive for operations and values case-sensitive; 50 tags per resource, group or subscription; tags are not inherited; `az tag update --operation Merge`, `Replace`, `Delete`; `Update-AzTag -Operation Merge`.
- AWS: 50 user-created tags, `aws:` prefix reserved and not editable, keys and values case sensitive, `tag-resources` and `get-resources` behaviour, `required-tags` rule, `--disable-api-termination`, RDS deletion protection.
- Locks: both levels, inheritance, most restrictive wins, control plane only, storage keys blocked by ReadOnly, Owner and User Access Administrator may create and delete locks, `az lock create`, `New-AzResourceLock`.
- Activity log keeps events 90 days; `az graph query -q`; the resource-graph extension command; Azure Policy effects and built-in definitions named in lesson 3 and 6; Modify needs a managed identity and a remediation task for existing resources.

## Also confirmed

- AWS S3 Object Lock (write-once-read-many for objects), CloudFormation stack termination protection, and the EC2 console showing the `Name` tag (the tag has no meaning to the EC2 service itself). Pages: Amazon S3 user guide, Object Lock; AWS CloudFormation user guide, Protect stacks from being deleted; Amazon EC2 user guide, Tag your resources.

## Could not confirm in official documentation

- The region code `weu` is the lesson's own example. The Cloud Adoption Framework does not define a region code list that I could find, so the lesson tells readers to write their own list.

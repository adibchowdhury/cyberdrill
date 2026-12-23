# Module 7: Resource Organization and Tagging

A cloud account fills up quickly. A few weeks after the first project there are dozens of virtual machines, disks, networks and databases, and nobody remembers who made them or what they are for. This module teaches the habits that keep a subscription understandable: grouping resources, naming them consistently, tagging them with an owner, protecting the important ones with locks, and finding the ones that slipped through. One example runs through all six lessons: a small company called Northwind Shop, which runs an online shop in Azure and is slowly losing track of what it has built.

## Lesson 1: Resource groups and how to use them

Northwind Shop's first Azure subscription is two months old. It holds a web server, a database, a few disks, a virtual network and a pile of test machines from a developer who has since moved teams. The finance manager asks a simple question: "Which of these can we delete?" Nobody can answer, because everything sits in one flat list. A resource group is Azure's first answer to that problem. By the end of this lesson you should be able to explain what a resource group is, decide which resources belong together, and create, inspect and clean up groups from the command line.

### What a resource group is

Every item you create in Azure, such as a virtual machine, a disk or a database, is called a **resource**. A **resource group** is a container that holds resources that belong together. Every resource lives in exactly one resource group, and you cannot create a resource without choosing one. Think of it as a folder, with one important difference from a folder on your laptop: a group is not only a place to look at things, it is also a unit you can manage. You can set permissions on it, apply rules to it, see the cost of it and delete all of it in a single action.

A resource group is created inside a **subscription**, which you met in the previous module as the billing and access boundary for your Azure resources. The subscription is the larger boundary, and groups divide it into smaller parts. Groups cannot be nested: a group cannot contain another group, so the structure is only ever subscription, then groups, then resources.

Each group has a **location**, which is the Azure region where Azure stores information about the group, such as the list of its resources and their settings. This surprises many beginners. The location of the group does not decide where its resources run. A group whose location is West Europe can hold a virtual machine in North Europe and a database in East US. If the group's region were unavailable, some management operations on its resources might not work until it recovered, so Microsoft advises keeping the group in the same region as its resources where you can. That makes the location a sensible choice, but it is not a placement decision.

### Deciding what goes in a group

The rule that works in practice is about lifecycle. The **lifecycle** of a resource is the time from creating it to deleting it. Put things in the same group when they are created, updated and deleted together. A useful test is to ask: "If this project ended tomorrow, would I delete these things at the same moment?" If yes, they belong in one group.

For Northwind Shop, the online shop has a web server, a database and the disks and network cards that belong to them. These live and die together, so they go in a group such as `rg-shop-prod`, where `rg` is the short code for resource group, `shop` is the workload and `prod` means production, the live system real customers use. The developers' test copy of the same shop goes in `rg-shop-dev`. The virtual network that both environments connect to, and which will outlive any one project, goes in a third group such as `rg-network-shared`, because it has a different lifecycle from the shop.

Two bad habits are common. The first is putting everything in one group, which leaves nothing that can be deleted or secured separately. The second is grouping by type, with a "virtual machines" group and a "databases" group. That feels tidy, but it scatters one application across several groups, so you can no longer see what one application costs, give its team access to just their part, or delete it in one step.

### Why groups are more than folders

The reason groups matter is that several management features work at the group level and flow down to everything inside. The place where a rule applies is called its **scope**, and a group is one scope. You can give a team permission at the group scope, so the shop's developers can manage `rg-shop-dev` but cannot touch `rg-shop-prod`. You can attach an Azure Policy, a rule that audits or restricts what can be created, to a group. You can apply a lock, which you meet in lesson 4. The cost reports covered in the next module can also be filtered by group, which turns "what does the shop cost?" into a one-click question if the shop is in its own group.

The other side of this is that deleting a group deletes every resource inside it, immediately and for good. That is exactly what you want when a test environment is finished, and exactly what you do not want on `rg-shop-prod`. The same convenience and the same danger come from one feature, which is why the lock in lesson 4 exists.

### Moving resources and the AWS equivalent

You are not stuck with your first choice. Many resource types can be moved to another group, or even another subscription, after creation. Not all can. While a move runs, both the source and the target group are locked against creating, deleting or updating resources in them, for up to four hours, although the resources being moved keep running. So check the supported-resources list for the type before you promise a move to anyone. Moving a resource changes its resource ID, the long path that uniquely identifies it, so scripts that have the old ID written into them will break.

Amazon Web Services (AWS) works differently. There is no mandatory container for every resource. The AWS account itself is the main boundary, and companies often use several accounts to separate environments. AWS does have a feature called **AWS Resource Groups**, but it is only a view: you define a group by a tag or a CloudFormation stack, and AWS shows you the matching resources so that you can act on them together. Resources do not live inside it. The idea of "things that belong together" is the same, but in AWS you create it with tags, which is why tags get two lessons in this module.

### In practice

- You are asked to set up the shop's environments. Create two groups, one per environment, and list them to confirm. The `--location` is where the group's metadata is kept:

```bash
az group create --name rg-shop-dev --location westeurope
az group create --name rg-shop-prod --location westeurope
az group list --output table
```

`az group create` makes the group, and `az group list --output table` prints every group in the current subscription as a readable table with its name, location and provisioning state. The state should read `Succeeded`.

- A manager asks what is in the dev group. List its resources:

```bash
az resource list --resource-group rg-shop-dev --output table
```

- A test database was built in the wrong group. Move it, using the resource ID you copied from the listing (the `--ids` option takes the full ID):

```bash
az resource move --destination-group rg-shop-prod --ids <resource-id>
```

- When the dev environment is finished, delete the group and everything in it. `--yes` skips the confirmation prompt, so read the group name twice before you press Enter:

```bash
az group delete --name rg-shop-dev --yes
```

### Common mistakes

- Putting everything in one group, so nothing can be deleted or secured separately.
- Grouping by resource type (all VMs together) instead of by workload.
- Mixing resources with different lifecycles, so a cleanup deletes something that is still in use.
- Assuming the group's location is where every resource inside it runs.
- Running `az group delete --yes` without checking which group the name refers to.

### Key ideas

- A resource group is a container for resources that share a lifecycle, and every resource is in exactly one.
- Groups sit inside a subscription and cannot be nested.
- Access, policy, locks and cost views can be applied at the group scope and apply to everything inside.
- The group's location stores its metadata only. Resources inside can be in other regions.
- Deleting a group deletes everything in it. Many, but not all, resource types can be moved afterwards.
- AWS has no mandatory container. AWS Resource Groups is a view built from tags or stacks.

### Key terms

- **Resource**: any item you create in Azure, such as a virtual machine or a disk.
- **Resource group**: an Azure container for related resources.
- **Scope**: the level at which access, policy or a lock applies, such as a subscription or a resource group.
- **Lifecycle**: the period from creating a resource to deleting it.
- **Production**: the live system that real users depend on.
- **AWS Resource Groups**: an AWS feature that collects resources by tag or stack.

## Lesson 2: Naming conventions that scale

Six weeks later the finance manager opens the Northwind Shop subscription and sees resources called `test1`, `newvm`, `john-vm`, `db` and `web-final2`. Which of them are in production? Which belongs to John? Is `web-final2` the final one or the second attempt? Names are the cheapest labelling system you have, and they are free to get right at the start and painful to fix later. This lesson teaches you how to design a naming convention, why Azure forces you to decide early, and how to check a name against the rules.

### What a naming convention does

A **naming convention** is an agreed pattern for resource names. A good name tells you, without opening the resource, what it is, what it belongs to and where it runs. Imagine reading a list of fifty names in an incident at two in the morning. If the name alone says "this is a production virtual machine for the shop in West Europe", you know in a second whether it is the one you were told to restart.

Microsoft's Cloud Adoption Framework, its published guidance for adopting Azure, suggests building names from parts in a fixed order. A common pattern is `<type>-<workload>-<environment>-<region>-<instance>`. Applied to Northwind Shop, the first production web server becomes `vm-shop-prod-weu-001`: a virtual machine (`vm`) for the shop workload, in production, in West Europe (`weu`), number 001. You can read it aloud and understand it.

### Choosing the parts

Each part of the pattern earns its place by answering a question people actually ask.

The **type prefix** is a short code for the kind of resource, so that a mixed list stays readable. The usual codes are `rg` for resource group, `vm` for virtual machine, `vnet` for virtual network, `st` for storage account and `kv` for key vault. The Cloud Adoption Framework publishes a full list of recommended abbreviations; copy it instead of inventing your own, because new colleagues and tutorials will already use it.

The **workload** is the application or service, such as `shop` or `payroll`. The **environment** separates production from the rest and should use a small fixed set of values such as `dev`, `test` and `prod`, because a free-text environment ends up spelled four ways. The **region** is shortened to a code such as `weu` for West Europe, again from a fixed list written down once. The **instance** number leaves room for more than one of the same thing, such as `001` and `002` for two web servers.

Keep it short. Different resource types have different length limits, and a pattern that fills a long name with every detail will fail on the types with the smallest limit. Leave out anything that can change, such as the name of the team that owns the workload today or the size of the machine, because Azure often cannot rename a resource after it is created. Changing the name means building a new resource and moving to it. That is the main reason to decide the pattern first.

### Rules that differ by resource type

Azure applies its own rules on top of your pattern, and they are not the same for every type. A resource group can be up to 90 characters and may include hyphens. A storage account name has to be 3 to 24 characters, lowercase letters and digits only, and unique across all of Azure, because the name becomes part of a public web address. That means `st-shop-prod-weu-001` is not allowed, since it contains hyphens and exceeds the limit, while something like `stshopprodweu001` is allowed if nobody else has taken it. Many conventions therefore have a documented exception for storage accounts.

Do not put secrets or personal data in a name. Names appear in logs, invoices, URLs and the output of commands that many people can run. A name such as `vm-passw0rd-is-summer` or `vm-jane-smith-laptop` leaks something to everyone who can see a list.

AWS is looser. Many AWS resources do not have a name at all, but an automatically generated identifier such as `i-0abc123...` for an instance. The friendly name you see in the console is usually a tag called `Name`. So in AWS the convention is applied through the `Name` tag, using a pattern like `shop-prod-web-01`, and you can change it later because it is only a tag.

### Writing it down and checking it

A convention that lives in one engineer's head is not a convention. Write it on one page: the pattern, the allowed abbreviations, the allowed values for environment and region codes, and any exceptions such as storage accounts. Put the page where new engineers will find it, and use it in reviews of deployment scripts. If you later introduce rules that enforce the pattern automatically, they will be written from this page.

You can ask Azure to check a name before you use it, which saves a failed deployment. This matters most for names that must be globally unique.

### In practice

- You are about to create the shop's storage account for product images. Check that the name is valid and free:

```bash
az storage account check-name --name stshopprodweu001
```

The result is a small block of JSON. If `nameAvailable` is `true`, you can use the name. If it is `false`, the `reason` field says whether the name is invalid or already taken, and the `message` explains the rule you broke.

- Create the production group with the convention applied from the first command, so nobody has to rename it later:

```bash
az group create --name rg-shop-prod-weu-001 --location westeurope
```

- To review what already exists against the convention, list the names and look for outliers:

```bash
az resource list --query "[].name" --output tsv
```

The `--query` option filters the JSON output with a JMESPath expression, and `--output tsv` prints plain text one per line, which is easy to read or to pass to other commands.

### Common mistakes

- Names such as `test1`, `newvm` or `john-vm` that mean nothing in six months.
- Putting details that change, such as a team name or a machine size, into a name that cannot be changed.
- A pattern so long that it breaks the length limit of some resource types.
- Copying the same pattern to storage accounts without noticing that they allow only lowercase letters and digits.
- Agreeing a convention but never writing it down, so every engineer invents their own.

### Key ideas

- A naming convention makes a resource's name tell you its type, workload, environment and region.
- A common pattern is `<type>-<workload>-<environment>-<region>-<instance>`, with abbreviations taken from the Cloud Adoption Framework.
- Most Azure resources cannot be renamed, so the pattern must be agreed before the first deployment.
- Length and character rules differ by type. Storage accounts are 3 to 24 lowercase letters and digits and globally unique.
- Never put secrets or personal data in names.
- In AWS, the friendly name is a `Name` tag, and resources also get generated IDs.

### Key terms

- **Naming convention**: an agreed pattern for resource names.
- **Cloud Adoption Framework**: Microsoft's guidance for adopting Azure, including naming recommendations.
- **Abbreviation**: a short code for a resource type, such as `vm`.
- **Globally unique name**: a name that no one else in the whole service can already be using.
- **Instance number**: the part of a name that tells apart several copies of the same thing.

## Lesson 3: Tags for ownership and cost

A good name tells you what a resource is. It cannot tell you who owns it, who pays for it or whether it can be deleted, because that information changes and is not part of the identity. When Northwind Shop's finance manager asks "which team should pay for `vm-shop-prod-weu-001`?", the answer has to live somewhere that can be edited and searched. That place is a tag. By the end of this lesson you will be able to define a small tag standard, apply tags in Azure and AWS without wiping others, and explain why tags on a group do not automatically reach the resources inside it.

### What a tag is

A **tag** is a label made of a name and a value, attached to a resource. The name is often called the key. For example, the tag `owner` with the value `web-team` says that the web team owns the resource. A resource can carry many tags, and you can search, filter and group by them. Both Azure and AWS allow up to 50 user-defined tags on a resource, with limits on how long each key and value can be.

Tags are free-form, which is both their strength and their weakness. Azure does not know what `owner` means. It stores the label and lets you search on it. So tags are only as useful as your consistency in using them.

### Choosing a small standard

The most common mistake is asking for too much. A list of twelve required tags will not be filled in properly, whereas three will. A common starting set is `owner` (a team or person who can say whether the resource is still needed), `environment` (dev, test or prod) and `cost-centre` (the part of the business that pays). For Northwind Shop, the production web server might carry `owner=web-team`, `environment=prod` and `cost-centre=CC1042`.

Write the set down next to the naming convention and fix the spelling and the allowed values. Capitalisation is a trap, and the two clouds differ. In Azure, tag names are not case sensitive for operations, but tag values are. In AWS, both keys and values are case sensitive, so `Owner` and `owner` are two different tags and a report that groups by one will silently miss the other. AWS also reserves any key starting with `aws:` for itself, and you cannot edit those. The safest rule is to pick lower case and use it everywhere.

Tags are visible to everyone who can read the resource, and they show up in reports and exports. Never put passwords, keys or personal details in them.

### Tags and cost

The tag most worth having is the one that connects spending to a team. Azure Cost analysis can group costs by tag, so with `cost-centre` applied you can show each cost centre's spend. AWS is slightly different: a tag does not appear in AWS cost reports until you activate it as a **cost allocation tag** in the Billing console, and activation can take up to 24 hours to show. AWS can apply an activation to earlier months through a backfill, but only for up to the previous 12 months and only for resources that carried the tag at the time, so tagging early is still the safer habit.

### Tags are not inherited

This catches nearly everyone once. If you tag a resource group `owner=web-team`, the resources inside do **not** receive the tag. Cost analysis grouped by `owner` would show the group's own cost as untagged resources. The tags on a group describe the group, not its contents.

To make tags flow down, you need something to copy them. Azure Policy has a built-in definition, "Inherit a tag from the resource group if missing", that adds the group's tag to resources that lack it. You will see how policy works in lesson 6. Separately, the tag inheritance setting in Microsoft Cost Management copies subscription and resource group tags onto the usage records used for cost reports. It is available only for some billing account types, and it fixes the cost view only: the resources themselves stay untagged. Until the policy is in place, tag the resources themselves.

### Adding tags without removing the old ones

The second trap is about how tags are written. Some commands replace the whole set of tags on a resource. If you meant to add one tag and your command replaces all of them, you delete the others. In Azure, the `az tag update` command with `--operation Merge` adds or updates the tags you specify and keeps the rest. The alternative operations are `Replace`, which overwrites everything, and `Delete`, which removes the tags you name. Check which operation your command uses before you run it on a hundred resources.

### In practice

- Create the production group with its tags in one command, then confirm. The backslash only continues the command on the next line:

```bash
az group create --name rg-shop-prod-weu-001 --location westeurope \
  --tags owner=web-team environment=prod cost-centre=CC1042
az group show --name rg-shop-prod-weu-001 --query tags
```

- Add two tags to an existing resource and keep any it already has. `<resource-id>` is the full ID of the resource from `az resource list`:

```bash
az tag update --resource-id <resource-id> --operation Merge \
  --tags owner=web-team environment=prod
```

- The same in Azure PowerShell. `Update-AzTag` takes the tags as a hashtable, and `-Operation Merge` has the same meaning as above:

```powershell
Update-AzTag -ResourceId $id -Operation Merge -Tag @{ owner = 'web-team'; environment = 'prod' }
```

- Tag an AWS resource by its Amazon Resource Name (ARN), the unique identifier every AWS resource has:

```bash
aws resourcegroupstaggingapi tag-resources \
  --resource-arn-list arn:aws:ec2:eu-west-1:111122223333:instance/i-0123456789abcdef0 \
  --tags owner=web-team,environment=prod
```

### Common mistakes

- Inconsistent spelling, such as `Owner`, `owner` and `owned-by`, which makes reports unreliable.
- Replacing all of a resource's tags when you meant to add one. In Azure, use the `Merge` operation.
- Assuming a tag on the resource group tags everything inside it.
- Waiting until the bill arrives to start tagging, then finding that AWS cost allocation tags do not apply to the past.
- Storing secrets or personal data in tags.

### Key ideas

- A tag is a name and value attached to a resource. Both clouds allow 50 user tags per resource.
- Keep the required set small: owner, environment and cost-centre are a good start.
- Azure tag names are not case sensitive but values are. AWS keys and values are both case sensitive.
- Tags on a resource group are not inherited by its resources. A policy can copy them down.
- AWS needs tags activated as cost allocation tags before they show in billing, and not for past costs.
- Use `Merge` when adding tags in Azure so existing tags stay.

### Key terms

- **Tag**: a name and value pair attached to a resource.
- **Cost allocation tag**: an AWS tag activated so it appears in billing reports.
- **Tag inheritance**: copying a tag from a group to its resources, which needs a policy in Azure.
- **Cost centre**: the part of a business that pays for a resource.
- **ARN (Amazon Resource Name)**: the unique identifier of an AWS resource.

## Lesson 4: Resource locks

Naming and tagging help people understand the subscription. They do nothing to stop a tired administrator from deleting the wrong thing. At Northwind Shop, an engineer with full permissions runs the clean-up command for the dev group, but the terminal is connected to the production subscription. A tag cannot prevent that. A resource lock can. This lesson explains what locks are, the two levels, how they are inherited, what they do not protect, and what AWS does instead.

### What a lock does

Normally, if you have permission to delete a resource, Azure lets you. Permissions answer "who may do this?" but they cannot answer "should anyone do this right now?". A **resource lock** adds a safety catch on top of permissions: while the lock exists, even someone who has permission to delete the resource is refused until the lock is removed. It is the cloud equivalent of the guard that you have to lift before pressing a dangerous button.

Locks can be placed on a subscription, a resource group or a single resource. A lock placed on a scope is inherited by everything beneath it. Lock `rg-shop-prod-weu-001` and every resource in it is protected, including ones created later. If several locks apply to the same resource, the most restrictive one wins.

### The two lock levels

Azure has two levels. **CanNotDelete** means authorised users can still read and modify the resource but cannot delete it. The portal calls this level **Delete**, which is a confusing name, because it blocks deleting rather than allowing it. **ReadOnly** means authorised users can read the resource but cannot change or delete it, which makes it behave as though everyone had only the Reader role.

Use CanNotDelete for most production protection. The live shop's database and web server need to be updated and restarted, so they must be writable, but the group should not vanish. ReadOnly is for things that must not change at all, such as a finished network setup. It needs care, because Azure's definition of "read" does not always match what you would expect. A ReadOnly lock on a storage account blocks listing its access keys, because that operation is sent in a way that Azure classes as a change. So a ReadOnly lock on a group that contains a storage account can stop an application that is simply trying to read.

### What locks do not protect

Locks work on the **management plane**, which is the set of operations that create, change and delete resources through Azure Resource Manager, the service behind the portal and the command line. They do not control the **data plane**, the operations on data inside a resource. A CanNotDelete lock on a storage account stops someone deleting the account, but it does not stop someone deleting a file in it. Likewise, a lock on a database server does not protect the rows in a database. Data protection is a separate job, covered by backups and by the access controls on the data itself.

Locks are also not a defence against a determined or malicious administrator. To create or remove a lock you need permission on `Microsoft.Authorization/locks/*`, which the Owner and User Access Administrator roles have. Anyone with that permission can remove the lock and then delete the resource. The lock protects against mistakes and prevents a deletion carried out in a hurry, because removing it is a second, deliberate step.

### Locks and troubleshooting

A lock can also be the answer to a puzzle. A deployment that worked yesterday now fails with a message that the scope is locked, or a delete command is refused although you are an Owner. When that happens, check for locks at the resource, its group and its subscription, because a lock higher up applies to everything below it. Do not get into the habit of removing locks to make an error disappear. Find out who added it and why.

Do not lock everything. A lock on every dev and test group slows normal work and teaches the team to remove locks without thinking, so reserve them for the resources whose accidental loss would hurt.

### What AWS does

AWS has no general-purpose lock. Instead, individual services have their own protection. For an EC2 instance, **termination protection** blocks termination through the API until it is switched off. Amazon RDS databases have **deletion protection**. Amazon S3 has Object Lock for the objects in a bucket, and AWS CloudFormation has termination protection for stacks. The principle is the same, a deliberate extra step before destruction, but you must remember to switch it on in each service. IAM permissions decide who is allowed to switch it off.

{{visual:locks-and-tags}}

The diagram shows a group with a lock and tags. Follow what happens when a delete request arrives for a resource inside it.

### In practice

- Protect the production group from deletion, then confirm the lock exists:

```bash
az lock create --name lock-no-delete --lock-type CanNotDelete \
  --resource-group rg-shop-prod-weu-001
az lock list --resource-group rg-shop-prod-weu-001 --output table
```

`az lock create` adds the lock with the chosen level, and `az lock list` shows which locks apply, with their level and the scope they were set on.

- The same in Azure PowerShell:

```powershell
New-AzResourceLock -LockName lock-no-delete -LockLevel CanNotDelete `
  -ResourceGroupName rg-shop-prod-weu-001
```

- A delete fails with a message that mentions a lock. Find where it comes from before you do anything else:

```bash
az lock list --resource-group rg-shop-prod-weu-001 --output table
```

If the lock is the one you expected, the refusal is the system working. Only after you agree with the owner that deletion is intended do you remove it.

- Turn on termination protection for an AWS EC2 instance. `--disable-api-termination` is the option that enables the protection:

```bash
aws ec2 modify-instance-attribute --instance-id i-0123456789abcdef0 \
  --disable-api-termination
```

### Common mistakes

- Using ReadOnly on a group where services need to write, then wondering why things fail.
- Thinking a lock is a security control. It prevents accidents, not a determined administrator, who can remove it.
- Forgetting a lock exists when a deletion fails, and not knowing where to look.
- Locking everything, including dev and test, which slows down normal work.
- Believing a lock protects the data inside a resource.

### Key ideas

- A lock blocks deleting or changing a resource even for people who have permission.
- CanNotDelete allows changes but not deletion. ReadOnly blocks changes and deletion.
- Locks are inherited by everything below the scope where they are set, and the most restrictive one applies.
- Locks cover the management plane, not the data inside a resource.
- Removing a lock needs `Microsoft.Authorization/locks/*` permission, so locks stop mistakes, not determined administrators.
- AWS uses per-service protections such as EC2 termination protection and RDS deletion protection.

### Key terms

- **Resource lock**: a setting that blocks deleting or changing a resource.
- **CanNotDelete**: an Azure lock level that allows changes but blocks deletion.
- **ReadOnly**: an Azure lock level that blocks changes and deletion.
- **Management plane**: the operations that create, change and delete resources.
- **Data plane**: the operations on the data inside a resource.
- **Termination protection**: the AWS EC2 setting that blocks termination through the API.

## Lesson 5: Finding and fixing untagged resources

Northwind Shop has a convention and a tag standard, but it was agreed after the first two months. Many resources already in the subscription have no owner tag, and people keep creating new ones in a hurry. Before anyone can enforce a rule, someone has to find what is missing, work out who owns it and fix it. This lesson shows you how to run that clean-up: query for the gaps, find the owner with evidence, apply tags safely, and deal with resources nobody claims.

### Start with a query

The first step is to measure the problem. Do not wander through the portal opening resources one by one. Ask the platform for every resource that lacks the required tag, and count them. In Azure, `az resource list` can filter its results with a `--query` expression. For a single subscription this is enough. For many subscriptions, use **Azure Resource Graph**, a service that queries resources across all the subscriptions you can read, quickly, using a language called Kusto Query Language (KQL). It is the right tool when "check everything" would otherwise mean looping over dozens of subscriptions.

AWS provides a similar search. The Resource Groups Tagging API and the **Tag Editor** in the console find resources by tag. Know one limit: they list resources that have, or have had, tags, so a resource that has never been tagged may not appear in them. For a reliable compliance report, **AWS Config** has a managed rule named `required-tags` that checks resources and reports the ones that lack the tags you require.

### Find the owner before you tag

A list of untagged resources tells you what is missing, not who owns it. Resist the temptation to tag them with your best guess. A wrong owner is worse than no owner, because people trust it.

Look for evidence. In Azure, the **Activity log** records who created a resource and when, as long as the event is within the retention period, which is 90 days by default. In AWS, **CloudTrail** records the identity that made each API call. Both show the person or service account that created the resource. Then ask that person or team directly. Often the answer is "that was a test, delete it", which is useful information in itself. If the creator has left, ask the owner of the resource group, the project or the cost centre named in the old requests.

### Fix it safely

When you know the owner, add the tags with the merge behaviour you learned in lesson 3, so that you do not wipe existing tags. For large numbers of resources, loop through the list and apply the same command, but test it on one resource first.

Handle unclaimed resources carefully. A virtual machine that nobody owns may still be running a job that someone depends on. A sensible sequence is: report the resource to the likely owners with a deadline, and if nobody claims it, stop it rather than delete it, because a stopped resource can be started again. Wait for an agreed period, and only then delete. Record the decision somewhere, so that an angry email next month can be answered. A stopped VM still costs for its disks, but it stops the larger compute cost.

A few resource types do not support tags at all, and some cannot be tagged in the way the others are. A report will always have a few exceptions. Document them instead of chasing them forever.

Keep a simple record while you work: the resource name, what you found, who confirmed the owner, and what you changed. At Northwind Shop this is a shared spreadsheet with one row per resource. It lets a second engineer pick up where you stopped, and it answers the finance manager's question about why a machine was switched off. It also shows you patterns. If most untagged resources come from one team's pipeline, the cheapest fix is one conversation and one corrected template, not a hundred manual edits.

### Make it harder to repeat

Cleaning up once is not enough. If nothing changes, the next hundred resources will be untagged too. The fix is prevention. In Azure, a policy can refuse to create a resource without a tag, or add a tag automatically. In AWS, service control policies and IAM conditions can require tags when a resource is created. Lesson 6 covers these. Until they are in place, repeat the query on a schedule, such as weekly, and send the results to the team that creates the most untagged resources.

### In practice

- You are asked how bad the problem is. List Azure resources with no `owner` tag, with the group and type:

```bash
az resource list --query "[?tags.owner==null].{Name:name, Group:resourceGroup, Type:type}" --output table
```

The expression keeps resources whose `owner` tag is missing and reshapes each one into three columns. Count the rows to get your starting number.

- The same check in Azure PowerShell:

```powershell
Get-AzResource | Where-Object { -not $_.Tags -or -not $_.Tags.ContainsKey('owner') } |
  Select-Object Name, ResourceGroupName, ResourceType
```

- Across all subscriptions, use Azure Resource Graph. The command is in an extension that you add once with `az extension add --name resource-graph`:

```bash
az graph query -q "resources | where isnull(tags.owner) | project name, type, resourceGroup"
```

- Find who created one resource. In the portal, open the resource's Activity log and look for the earliest event with the "Write" operation, or from the command line:

```bash
az monitor activity-log list --resource-id <resource-id> --offset 30d \
  --query "[].{Who:caller, When:eventTimestamp, What:operationName.value}" --output table
```

The `caller` column is the user or application that made the change.

- In AWS, list resources that have an `owner` tag key, so you can compare against what you expect:

```bash
aws resourcegroupstaggingapi get-resources --tag-filters Key=owner
```

### Common mistakes

- Tagging resources with a guessed owner instead of finding the real one.
- Deleting unowned resources straight away, then breaking something that mattered.
- Fixing the existing resources but not adding a policy, so the problem returns.
- Forgetting that a few resource types do not support tags.
- Relying on the AWS Tag Editor alone, which may not show resources that have never had a tag.

### Key ideas

- Measure first. Query for resources that lack the required tag and count them.
- Azure Resource Graph searches across subscriptions. AWS Config's `required-tags` rule reports non-compliant resources.
- Find the real owner from the Activity log or CloudTrail and by asking, never by guessing.
- For unclaimed resources: report, stop, wait for an agreed period, then delete.
- Cleaning up once is not enough. Prevent new untagged resources with policy.

### Key terms

- **Azure Resource Graph**: a service for querying resources across subscriptions.
- **Activity log**: the Azure record of who did what to which resource.
- **CloudTrail**: the AWS record of API calls and who made them.
- **Tag Editor**: an AWS tool for finding and tagging resources.
- **AWS Config**: an AWS service that checks resources against rules.
- **Orphaned resource**: a resource with no known owner or purpose.

## Lesson 6: Enforcing tags with Policy

Northwind Shop has now cleaned up its untagged resources, and a week later a developer creates a new virtual machine without any tags. Asking people to remember does not work for long. What works is a rule that every create and update request is checked against, which applies to scripts and pipelines as well as to people in the portal. In Azure this is Azure Policy. This lesson explains what a policy is made of, which effects apply to tags, how to roll one out without breaking deployments, and how AWS achieves the same result with several tools.

### What Azure Policy does

**Azure Policy** is a service that evaluates your resources against rules and reports or enforces the result. A rule is a **policy definition**: it says "if a resource looks like this, then do that". The "do that" part is the **effect**. A definition becomes active when you assign it to a scope, which can be a management group, a subscription or a resource group. An assignment applies to everything at or below that scope. Assigning one policy to the whole subscription covers every resource group in it, whereas assigning it to one group covers only that group, a gap people forget.

Microsoft supplies built-in definitions for the common tag rules, so you rarely write your own. Examples include requiring a tag on resources, requiring a tag on resource groups, and inheriting a tag from the resource group if the resource lacks it. You find them by name in the portal or with the command line.

### The effects that matter for tags

Four effects are used for tags. `Audit` lets the request through and records the resource as non-compliant, so that you can see how big the problem is. `Deny` rejects a create or update request that breaks the rule, and the person sees an error naming the policy. `Modify` changes the request to add or fix a tag automatically, for example copying `owner` from the resource group. `Append` adds a field to a request, and Microsoft recommends `Modify` for tags where it is available, because `Append` cannot change existing tags.

Choosing between them is a question of how much trouble you want to cause. `Audit` causes none, `Deny` stops work that breaks the rule, and `Modify` fixes things silently. A policy that uses `Modify` has to be allowed to change resources, so the assignment needs a **managed identity**, an identity Azure creates for the policy, with enough permission to write the tags.

### Existing resources and remediation

A new assignment does not rewrite what is already there. `Deny` and `Modify` act on create and update requests that come after the assignment. Resources that already exist are evaluated and shown as compliant or not, but they are not changed. To fix a `Modify` policy's existing resources, you start a **remediation task**, which applies the modification to resources that are already non-compliant. This explains a common puzzle: the policy is assigned, the compliance report shows 80 resources failing, and nobody has touched them.

### A safe roll-out

Policy changes behave differently from most changes because they affect other people's work. Switching on `Deny` for tags without notice can make every deployment pipeline in the company fail at once. So the safe order is the one Northwind Shop's administrator follows. First assign the policy with the `Audit` effect, and read the compliance results to see how many resources and which teams are affected. Second, fix the largest gaps with the clean-up from lesson 5, and tell teams what is coming. Third, change the effect to `Modify`, if you can supply the tag automatically, or to `Deny` if a person must choose the value. After that, a failed deployment tells the team exactly which tag is missing.

Think about the scope at each step. A management group covers every subscription below it and suits company-wide rules. A subscription or resource group covers less. Start narrow, test with a team that is ready, and widen it.

### The AWS equivalent

AWS reaches the same goals with several tools instead of one. **Tag policies** in AWS Organizations standardise tag keys and allowed values across accounts, for example insisting on `Owner` rather than `owner`, and can report non-compliance. A tag policy can also be set to enforce its rules on tagging requests, but it ignores resources that have no tag at all, so it does not, on its own, make a tag mandatory. To block the creation of a resource that has no tag, use a **service control policy (SCP)**, a guardrail in AWS Organizations that limits what accounts may do, or an IAM policy with a condition such as `aws:RequestTag`. For reporting on resources that already exist, use the AWS Config `required-tags` rule from the previous lesson.

### In practice

- The company wants every resource to carry an `owner` tag. The administrator looks up the built-in definition by its display name and assigns it to the subscription, then reads the summary:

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

The first command stores the definition's ID in a variable. `az policy assignment create` makes the rule active, and `--params` supplies the tag name it checks. Be careful: the built-in "Require a tag on resources" definition denies requests without the tag, so assigning it to a busy subscription blocks deployments at once. To audit first, assign it to a test resource group, or use a custom definition with the `Audit` effect. The last command shows how many resources comply.

- A developer's deployment fails. The error message names the policy assignment that blocked it and the missing tag. Add the tag to the template or command and deploy again. Do not remove the policy to get past the error.

- In AWS, list the Config rules that check for required tags:

```bash
aws configservice describe-config-rules --query "ConfigRules[?Source.SourceIdentifier=='REQUIRED_TAGS'].ConfigRuleName"
```

If the list is empty, nothing is reporting on missing tags in that account and region.

### Common mistakes

- Turning on `Deny` for tags with no warning, then breaking a pipeline at the worst moment.
- Assuming a policy assignment fixes existing resources. It reports them, and remediation is a separate step.
- Requiring tags but not allowing for resource types that do not support tags, which makes deployments fail or reports look wrong.
- Assigning a policy to a single resource group and believing the whole subscription is covered.
- Using `Modify` without giving the assignment's managed identity the permission to change tags.

### Key ideas

- Azure Policy checks create and update requests against rules, so the rule applies to everyone.
- A definition is the rule, the effect is the action, and an assignment applies it to a scope.
- For tags, `Audit` reports, `Deny` blocks, `Modify` adds or fixes tags and `Append` adds a field.
- `Modify` needs a managed identity, and existing resources are fixed by a remediation task.
- Roll out in order: audit, clean up, then deny or modify. Start at a narrow scope and widen it.
- In AWS, tag policies standardise tags, service control policies and IAM conditions block creation, and Config reports.

### Key terms

- **Azure Policy**: the Azure service that evaluates resources against rules and enforces them.
- **Policy definition**: the rule itself, with its condition and effect.
- **Policy assignment**: applying a definition to a scope.
- **Effect**: what a policy does when a resource matches, such as audit, deny or modify.
- **Managed identity**: an identity Azure manages for a service so that it can act without a password.
- **Remediation task**: a job that applies a Modify policy to resources that already exist.
- **Tag policy**: an AWS Organizations policy that standardizes tag keys and values.
- **Service control policy (SCP)**: an AWS Organizations guardrail that limits what accounts can do.

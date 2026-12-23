# Fact check: Cloud Administration module 1 (What Is Cloud Computing)

Date: 2026-12-23. Checked by cloud-sim with each page open.

## Pages opened

- Lesson 1 (NIST characteristics, shared responsibility, `az account list`, `aws sts get-caller-identity`): NIST SP 800-145, The NIST Definition of Cloud Computing (the five characteristics and their names); Azure CLI reference, `az account`; AWS CLI reference, `sts get-caller-identity`.
- Lesson 2 (IaaS, PaaS, SaaS; `az vm create`, `az appservice plan create`, `az webapp create`): Azure CLI reference pages for `az vm` (the `Ubuntu2204` image alias, `--admin-username`, `--generate-ssh-keys`), `az appservice plan` (`--sku B1`, `--is-linux`) and `az webapp` (`--runtime` format); App Service Node.js configuration page (supported versions, `az webapp list-runtimes --os linux`); AWS Elastic Beanstalk developer guide, welcome page.
- Lesson 3 (public, private, hybrid; VPN, ExpressRoute, Direct Connect; Azure Local, AWS Outposts): Microsoft Learn, What is Azure Local; AWS Outposts product page; Microsoft Learn, ExpressRoute introduction (private connection through a connectivity provider); AWS Direct Connect user guide, welcome page; Azure CLI reference, `az network vnet-gateway` (`list`).
- Lesson 4 (scaling, billing, `az vm resize`, `deallocate`): Microsoft Learn, States and billing status of Azure Virtual Machines (Stopped is billed, Deallocated is not, disks and networking continue to be charged); Microsoft Learn, Autoscale overview (rules on metrics such as CPU with minimum and maximum, scale out and in, vertical scaling may restart the VM); Azure CLI reference, `az vm` (`list-vm-resize-options`, `resize`, `deallocate`, `start`, `get-instance-view`).
- Lesson 5 (Azure and AWS compared; regions, accounts, resource groups; certifications): Microsoft Learn, Azure Resource Manager overview (resource groups hold resources with a shared life cycle, deleting a group deletes its resources); AWS Resource Groups user guide; AWS CLI reference, `ec2 describe-regions` (without `--all-regions` it lists the Regions enabled for the account); Azure CLI reference, `az account list-locations`; Microsoft Learn, Azure Fundamentals certification page (AZ-900); AWS Certified Cloud Practitioner page; Microsoft Learn, What is Microsoft Entra ID.

## Corrections

- Lesson 2, "In practice": `az webapp create ... --runtime "NODE:20-lts"` used the old runtime format and a version that is no longer current. The Azure CLI reference now describes `--runtime` as `Framework:Version` and the App Service documentation lists Node.js 24 as supported, so the example is `--runtime "NODE:24"`.
- Lesson 2, "In practice": the runtime list command is now `az webapp list-runtimes --os linux`, matching the Linux plan in the example, and one sentence explains the `Framework:Version` format.

## Confirmed

- NIST names five characteristics: on-demand self-service, broad network access, resource pooling, rapid elasticity, measured service.
- `az vm create` with `--image Ubuntu2204`, `--admin-username` and `--generate-ssh-keys`; `az appservice plan create` with `--sku B1` and `--is-linux`.
- A VM stopped from inside the guest operating system is in the Stopped (allocated) state and is still billed; Deallocated is not billed for compute; disks and networking still incur charges.
- Resizing and other vertical scaling can restart the VM; autoscale scales horizontally only.
- `aws ec2 describe-regions` default lists enabled Regions; `aws sts get-caller-identity` shows the calling identity.
- Azure Local and AWS Outposts exist as described (cloud services run in the customer's own site).
- Deleting a resource group deletes the resources in it.

## Could not confirm in official documentation

- The exact `displayStatus` strings "VM deallocated" and "VM stopped" returned by `az vm get-instance-view`: the states page shows the format (`"VM running"`) but does not list every string.
- That a dedicated link such as ExpressRoute or Direct Connect "takes weeks to arrange": lead times depend on the connectivity provider and are not stated on the pages above.
- That a VM's compute is charged "per second or per hour depending on the service and operating system": the Azure pricing page confirms per-second meters for some sizes, but not the rule for every operating system.
- AWS "Elastic Beanstalk and Amazon RDS" as the PaaS counterparts: Elastic Beanstalk page opened; the RDS page was not opened.
- That AWS "has the largest share of the market overall": a market claim, not a documentation fact.

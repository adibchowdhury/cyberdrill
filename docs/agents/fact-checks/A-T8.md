# Fact check: Cloud Administration module 8 (Cloud Pricing and Billing Basics)

Date: 2026-12-23. Checked by cloud-writer with each page open.

## Pages opened

- Lesson 1: Microsoft Learn, States and billing status for Azure VMs (Stopped is billed, Deallocated is not, disks and networking keep charging); AWS EC2 instance state changes (stopped instance not billed for usage, EBS volumes billed, per-second billing with a one-minute minimum); AWS VPC pricing (public IPv4 addresses charged at the same hourly rate in use or idle).
- Lesson 2: Microsoft Learn, About Azure Spot VMs (30 seconds' notice, no SLA, no discount figure given); AWS Spot Instance interruption notices (two-minute warning); AWS EC2 Spot page ("up to 90%"); Microsoft Learn, What are savings plans? (hourly commitment, one or three years, discount applies up to the commitment, overage at pay-as-you-go, reservations give deeper discounts, no cancellation or refund) and What are Azure Reservations? (one or three years, applied automatically to matching usage, Azure Advisor recommendations for VMs).
- Lesson 3: Microsoft Learn, Create free services with an Azure free account ($200 credit for 30 days, 12 months of limited services, B1S, B2pts v2 and B2ats v2 for up to 750 hours a month); Azure free services page (12 months, always-free services); AWS Free Tier page (Free plan: $100 credit plus up to $100 more, six months, account closes at the end unless upgraded to a Paid plan; more than 30 always-free services).
- Lesson 4: Microsoft Learn, Azure Retail Prices REST API (unauthenticated, endpoint, filter fields, 1,000 records a page with a next-page link, case-sensitive filter values, `Items`, `retailPrice`, `unitOfMeasure`, `meterName`, Spot meter names).
- Lesson 5: Microsoft Learn, Understand Cost Management data (8 to 24 hours, up to 72 hours for pay-as-you-go, tags apply only while on the resource) and Create and manage budgets (actual and forecast alerts, notify only, evaluated every 24 hours, up to five thresholds); Microsoft Learn, Start using Cost Analysis (group by service, resource group, resource, daily granularity, anomaly detection insights); AWS Billing, activating user-defined cost allocation tags (activation needed, up to 24 hours); AWS Cost Explorer pricing ($0.01 per API request).

## Corrections

- Lesson 2: "up to around 90 per cent below pay-as-you-go in both clouds" changed. Only AWS states up to 90 per cent; the Azure page gives no figure.
- Lesson 3: the free VM sentence now names the three sizes and 750 hours a month. The AWS paragraph now describes the Free plan (credits, six months, account closes), and the statement that a trial ending never deletes resources was softened, because the AWS Free plan closes the account.
- Lesson 4: added the 1,000-record page size and the case-sensitive filter values of the Retail Prices API.
- Lesson 5: cost data delay now says 8 to 24 hours, up to 72 hours for pay-as-you-go; budgets are evaluated about every 24 hours; AWS tag activation can take up to 24 hours; Azure tags must be on the resource itself.

## Confirmed

- A VM stopped from inside the guest OS stays billed in Azure, a deallocated one does not; disks and networking still charge.
- AWS stopped instances are not billed for instance usage while EBS volumes are; public IPv4 is billed idle or in use.
- Azure Spot eviction notice of 30 seconds; AWS two minutes.
- Azure free account: $200 for 30 days; budgets only notify.
- Cost Explorer API requests cost $0.01 each.

## Could not confirm in official documentation

- Azure VMs billed per second (the states page does not say).
- "Data in is free, data out is charged" and the free monthly outbound allowance.
- Azure Hybrid Benefit wording (Software Assurance or equivalent subscriptions).
- The definitions of actual and amortized cost, and AWS Cost Anomaly Detection.
- AWS Cost Explorer reservation and savings plan recommendations.
- The 730 hours figure, the pricing calculators, `az vm list --show-details`, `az vm deallocate`, `az group exists` and `aws ce get-cost-and-usage` options.
- Azure's rule that a deallocated VM keeps a static public IP charge (the page says networking continues to incur charges).

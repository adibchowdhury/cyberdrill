[technical-reviewer] verdict: CHANGES NEEDED
commit: 2666efc972c1067fca00cbb2b880d3aa3954cc19

Cloud Administration curriculum design. Structure is sound: same JSON shape as the Windows path, 8 phases, 61 modules numbered 1 to 61 with no gaps or duplicates, 5 lessons each, unique slugs, no empty fields, valid task-to-lesson references. The order (foundations, identity, compute, networking, storage, operations, security and cost, architecture) suits a beginner heading to junior cloud roles, and the projects are realistic tickets.

Findings:
1. lib/path/curricula/cloud-administration.json, certification coverage. The PR description maps phases 3 to 6 and 8 to AWS SAA-C03, but searching the JSON finds no mention of: messaging and decoupling (SQS, SNS, EventBridge, Azure Service Bus, Storage queues, Event Grid); NoSQL (DynamoDB, Cosmos DB; module 38 covers only Azure SQL and RDS); CloudFormation (module 44 covers Bicep/ARM, module 45 Terraform); CDN (CloudFront, Azure Front Door; only a lesson title in module 4 mentions content delivery, and module 30 does not cover it); Azure Container Apps (modules 24 and 25). These are core to SAA-C03 and to junior cloud roles. Either add them (for example one new module "Messaging, queues and event-driven design" in phase 3 or 5 appended without renumbering, plus NoSQL in module 38, CloudFormation in module 44, CDN in module 30, Container Apps in module 24 or 25), or narrow the certification claims.
2. PR description: "AWS SysOps" is outdated. AWS replaced the SysOps Administrator Associate with the CloudOps Engineer Associate (SOA-C03); please confirm on the AWS certification page and update the name. The JSON itself does not name SysOps, so this is a description fix unless lessons cite it.

3. cloud-administration.json, module slug `cloud-backup-and-recovery` also exists in Windows Administration. The writer playbook says module slugs must not clash with other paths; rename it (for example `cloud-backup-and-restore-services`). The build passes only because module keys include the path slug.

Minor, not blocking:
- Module 37: title says "Redundancy" but no lesson covers it (module 34 does). Retitle or add a lesson.
- Module 55: use "Spot" rather than "low-priority"; Azure low-priority VMs are retired.
- Module 8 comes after modules 5 and 6, which already use the CLI and SSH. Consider moving CLI essentials earlier.
- Project tasks reference lessons 1 to 4 only; lesson 5 is never used.
- Module 16 covers Entra Connect only; consider Cloud Sync.

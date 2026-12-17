[technical-reviewer] verdict: PASS
commit: 4ed0f0554892c017b95cc970ff83ba12fcc1731a

Only lib/path/curricula/cloud-administration.json changed (modules 1, 2, 3, 4, 5, 8 briefs). Slugs, titles, ticket IDs, lesson lists and status are unchanged; no renumbering. Checked: every previewed command (az group list, az resource list, az tag update --resource-id ... --operation Merge, az lock create --lock-type CanNotDelete, az vm list) is real Azure CLI and is taught in module 7 lessons 1, 3 and 4 and module 5 (content/lessons/cloud-administration/07-*.md, 05-*.md). Task lesson numbers point at real lessons in the same module, and the 'cloud-console' tool id already exists in the file. The briefs stay realistic tickets and now match what the simulator can check.
- Nit, not blocking: module 1 still has the task 'Explain pay-as-you-go to a non-technical reader' (lesson 5), which no requirement or deliverable mentions now.

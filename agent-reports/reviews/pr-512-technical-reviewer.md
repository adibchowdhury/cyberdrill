[technical-reviewer] verdict: PASS
commit: 4d845e8723b0ff77e060a0518ce6eb14a13fe8cb

Scope: only `lib/path/curricula/cloud-administration.json`, module 8 project "Estimate the Monthly Cost" (scenario, ticket, requirements, tasks, deliverable). Lesson list, numbering and status (`coming-soon`) are unchanged. I read the whole diff and module 7 and 8 lesson files.

Checked:
- `az resource list --resource-group <rg>` and `az tag update --resource-id <id> --operation Merge --tags ...` match the Azure CLI reference and the module 7 lessons (lesson 1 and lesson 3 teach them). The "preview of module 7" labels are honest about where they come from.
- `cost-centre` and `CC1042` match the spelling used in module 7 (lesson 3).
- The ticket fits the module: inventory, tag, estimate and name risks all rest on module 8 lessons 1-5 (calculators in lesson 4, bill reading and cost risks in lesson 5).
- JSON stays valid and keeps the shape of the other projects. Nothing is renumbered.

Non-blocking notes:
- Tags on a resource group do not flow to its resources or to Cost analysis unless tag inheritance is enabled in Cost Management. Whoever builds the simulator check should not claim "Finance can see its bill" beyond the tag being present.
- Tasks 1 and 2 point at module 8 lessons 1 and 3 by number, but those lessons do not teach the commands (the task titles say so). Fine for now.

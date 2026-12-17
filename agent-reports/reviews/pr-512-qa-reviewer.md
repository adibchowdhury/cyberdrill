[qa-reviewer] verdict: CHANGES NEEDED
commit: 4d845e8723b0ff77e060a0518ce6eb14a13fe8cb

- CI green, mergeable now (the earlier conflict is gone). Rules OK: title, branch, base main, description sections, only lib/path/curricula/cloud-administration.json.
- lib/path/curricula/cloud-administration.json (module 8 brief): the pull request rewrites the module 8 brief so it needs a simulator (az resource list, az tag update on rg-web, write cost-estimate.txt), but no simulator project exists for module 8, and open #496 turns module 8 into a scenario lab (REQ-3008, pricing-estimate decisions, no rg-web or cost-estimate.txt) and sets its status to available. If #496 merges, this brief is never shown; if this merges alone, module 8 stays Coming Soon with a brief for work nothing can check. Either way the two disagree. Fix: drop this change (module 8 is already covered by #496's lab), or agree one design with cloud-sim and update the pull request description.
- Content: tasks 1 and 2 link to module 8 lessons 1 and 3 but ask for az commands taught in module 7 (the titles say 'preview of module 7'). Module 8 lessons are about pricing (1 How pricing works, 3 Free tiers, 4 Calculators), so 'lesson' fields should not point learners there for az commands.
- Not checked: the cloud-writer request file; this is a JSON-only change with no UI.

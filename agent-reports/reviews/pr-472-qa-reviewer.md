[qa-reviewer] verdict: PASS
commit: 5e8ab4ee9b70ab6f1dc88ba4c4fae3d230f0c9b8

- CI green on this commit. Rules OK: only `lib/path/curricula/cloud-administration.json` (one status flip, coming-soon to available) and `lib/sims/scenario/projects/cloud-administration.ts` changed.
- Read the whole new scenario lab. Module and project slugs match the curriculum; ticket id INC-3005 is unique in the file; answers match their options (private ranges, SSH vs RDP, port 22, /32 rule, `ssh -i ... azureuser@203.0.113.25`, order os, addr, rule, port, login). Documentation addresses are used. No UI code touched, so no accessibility change.
- Merge conflict with main in `lib/sims/scenario/projects/cloud-administration.ts` (another lab was appended at the same spot). Author: rebase, keep both entries. A clean rebase keeps this verdict.
- Overlap: #512 rewrites the module 5 brief for the Azure CLI simulator, but the scenario lab is shown before the simulator, so this lab's ticket is what learners get. See my note on #512.

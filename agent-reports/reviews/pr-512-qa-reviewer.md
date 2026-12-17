[qa-reviewer] verdict: PASS
commit: aca4d9be5e64eb2dc05e35f35669d9a8c00e3319

- CI green on this commit. Rules OK: only lib/path/curricula/cloud-administration.json changed; JSON valid; no status, slug, title, ticket id or lesson changes.
- Read the full diff, lib/sims/cloud/data.ts and az.ts. The briefs for modules 1-5 and 8 ask only for what the simulator supports (az login/account/group list/resource list/vm list/tag update/lock create plus notes files). Nothing in lib, components or e2e depends on the old brief text (grep, plus green CI).
- Nits (not blocking): module 5 brief asks for the security group in rg-web, but nsg-prod is in rg-network (reword); several task lesson numbers were remapped out of order (module 2 all 4, module 3 1,4,5,4).
- Branch is behind main (3-dot diff is clean).

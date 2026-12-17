[qa-reviewer] verdict: PASS
commit: 859da4e0218b81c7c60d0ba985019ae158c4cb84

Network module 9 DNS simulation. CI succeeded on this commit; I ran `npm run test:sims` on the branch: pass. Rules fine: branch, title, base main, one task, description has all three sections and honest Unsure about.
- Read all of `lib/sims/network/dns.ts`, the engine, persistence, types, project and UI hunks. New lab id is wired into createMachine, prompt, runCommand and saved-state validation (bad saves are rejected, not crashed on). The three faults (dead forwarder, missing files01 A record, stale cached NXDOMAIN) are independent and each task check reads real state, not the typed command alone. Cache behaviour is realistic (clearing the cache before adding the record re-caches the failure, so it must be cleared again).
- 14 new tests cover a full run, mistakes, wrong fixes and reload. No regression to the earlier labs: their branches are untouched except for added `dns` cases.
- Not blocking: `forwardersWork` needs every forwarder to be reachable, while the simulated server answers if any one is. A learner who adds a good forwarder beside the dead one gets answers but not the task tick; the task text says to replace it, so this is acceptable.
- Both this PR and #494 edit shared lines in engine/types/persistence/network-lab; whichever merges second needs a rebase.

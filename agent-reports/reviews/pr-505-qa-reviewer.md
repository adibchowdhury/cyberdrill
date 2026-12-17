[qa-reviewer] verdict: PASS
commit: 1b5867289d37a3680743922be3ae26f8b626ed01

- CI green on this commit (not re-run locally). Rules OK: branch, title, base main, description sections, one task; only network-sim files plus the module 11 status. Mergeable (clean). Earlier head was rebased; I re-read the whole current diff rather than carrying the old review over.
- Read in full: nat.ts (rules, ACL matching, PAT with and without overload, port forwarding, inbound, Windows host and GW1 command parsing, show output), the engine.ts/persistence.ts/types.ts/projects index diffs, publish-an-internal-server-safely.ts, network-lab.tsx diff, and all 14 new tests in run-tests.ts. No false pass found: proof tasks (`inside:*`, `outside:https`, `outside:rdp-closed`) are recorded only while the right configuration is in place; whole-host static mapping fails 'only-https'; too-narrow wildcards and 'permit any' fail 'pat'. New behavior is covered by tests (completion, the common mistakes, early proof not counting, reload, invalid saved state).
- Accessibility: the change adds tabs and a text panel in existing labelled components; no new unlabelled controls.
- Nit: after a task's proof is recorded, later breaking the config does not clear it (the config-based tasks do go back to not done, so the ticket still cannot be submitted wrongly).
- Heads-up: #510 also edits engine.ts, types.ts and persistence.ts; whichever merges second needs a trivial rebase.

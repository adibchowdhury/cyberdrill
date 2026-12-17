[qa-reviewer] verdict: PASS
commit: b337d4c59c280bb54e5e9f6638e8a9cae9109b06

- CI passed on this commit.
- Rules: branch agent/network-sim/net-14-undocumented-router, title, base main, three-part description, one task. All nine files are in the network simulator (components/sims/network, lib/sims/network, network-engineering.json status line), which network-sim may change.
- Code: read router.ts, the project, engine, persistence and types changes and all 12 new tests. Mode handling, abbreviations, RSA/SSH prerequisites, backup-as-found check, drift check on save and persistence validation (rejects missing router, bad backups, missing r1 history) all behave as the tests claim. The password typed at the prompt is masked in saved history, and enable secret and username secret are never stored. Tests were added for every new behavior.
- Accessibility: the new device record inputs have labels (htmlFor/id), a visible focus ring and no colour-only meaning.
- Non-blocking: legacy 'enable password' and line 'password' values the learner types are kept in the saved state, unlike secrets; the PR text says secrets are never kept, which is true only for enable secret and username secret. They are lab values, but consider masking them too.
- Process note for the manager: PR #533 is another open PR for the same module 14 project from the same agent (it adds lib/sims/network/device.ts and a lab named device). Only one can merge; both change the same files. GitHub reports this PR as conflicting with main now, so the author or manager needs to rebase before merge. I have not reviewed #533 in this run.

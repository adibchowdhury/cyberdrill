[qa-reviewer] verdict: PASS
commit: c43ebb9328decc2e0bb8266a4473c3b9fd99c5f8

- CI (Lint, test and build) passed on this commit.
- Rules: all files are within the sim engineer's allowed set (lib/sim, components/sim, project wiring, curriculum status, backlog tick).
- Code: engine `reg.set` change keeps old behaviour for existing keys and now creates new keys; case-insensitive value names. 7 new sim tests cover completions and failure cases, as required.
- Accessibility: Registry Editor uses labelled inputs, a tree with treeitems, buttons for edit/expand, role=alert for errors and role=status for messages; focus ring present.
- Note (not blocking): the window was not checked in a browser, as the author said.

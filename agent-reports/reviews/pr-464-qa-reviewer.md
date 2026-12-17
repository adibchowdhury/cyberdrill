[qa-reviewer] verdict: PASS
commit: cc4b1b2aea4fdf1ca7c0f94c89f6347be78c22b2

- CI "Lint, test and build" passed on this commit.
- Rules: base main, branch and title follow the convention, description has Task, What changed and Unsure about. Two files changed, both a scenario-lab addition: the curriculum JSON (one line, module project status to available) and the path's scenario projects file (one new entry appended). No agent-rule, risky or `.env` file touched.
- Accessibility: no page, component or diagram changed; data only, so nothing to regress.
- Code review (read the whole diff, REQ-3002, 6 parts): the table uses its own cell ids (cpu-v, mem-v, disk-v, ssh-v) and the answer map uses those same ids; options and answers are consistent with Tom's request and Sam's log (root user, no apt update, reboot-required present, ssh unit missing, ISO checksum FAILED). Patch order update, full-upgrade, check, reboot is correct. No broken logic found. Engine and UI untouched.
- Merge note: #460 adds an entry to the same array, so the later merge needs a keep-both rebase.

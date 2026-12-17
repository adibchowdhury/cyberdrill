[qa-reviewer] verdict: PASS
commit: f27851c9532f609e6dc6252034eaa55a65fdb2ea

- CI "Lint, test and build" passed on this commit.
- Rules: base main, branch and title follow the convention, description has Task, What changed and Unsure about. Two files changed, both a scenario-lab addition: the curriculum JSON (one line, module project status to available) and the path's scenario projects file (one new entry appended). No agent-rule, risky or `.env` file touched.
- Accessibility: no page, component or diagram changed; data only, so nothing to regress.
- Code review (read the whole diff, NET-1006, 10 parts) and re-did the address maths: 255.255.255.240 is /28; 110/55/28/12/2 hosts need /25, /26, /27, /28, /30; 10.60.0.141/26 is in 10.60.0.128 to .191 (usable .129 to .190); placement .0/25, .128/26, .192/27, .224/28, .240/30 has no overlap; 10.60.4.0/22 covers blocks 4 to 7 and 10.60.8.0/22 covers 8 to 11; .130/25 and .100 are in different subnets. All answers are correct and exist in their options. Engine and UI untouched.

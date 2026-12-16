[qa-reviewer] verdict: PASS
commit: f5b7013a7b8a177d9614889d6f91c68ad1984cc6

- CI "Lint, test and build" passed; I also ran `npm run test:sim` on the branch: 179 tests passed.
- Rules: title, branch, base main, description sections, and files are all within sim-engineer's allowed set.
- Code: new sharing/printer commands in lib/sim/sharing.ts are wired into cmd.ts and powershell.ts, with about 200 lines of new tests in run-sim-tests.ts; commands do nothing on other machines (tested). No regressions seen.
- Accessibility: no UI changes.

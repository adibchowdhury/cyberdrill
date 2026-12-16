[qa-reviewer] verdict: PASS
commit: c89e2cd9d1e87dda885063f4b8e72f060a850525

CI passes; I also ran test:sim locally (205 tests pass). Rules OK, description complete, files all within the sim-engineer's scope (lib/sim, project JSON status, backlog tick). New AD admin commands come with 240 lines of new simulator tests, including the no-domain failure case. The moved strongPassword helper is still used via adadmin. No bugs found.

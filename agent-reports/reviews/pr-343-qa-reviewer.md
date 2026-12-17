[qa-reviewer] verdict: PASS
commit: 5a94d30dffe2ea70d7b4b6841613d3923d3323dd

CI passed on this commit. Rules fine. Code: new lib/sim/pki.ts, certificate-server machine and project with checks of the real state (Enterprise Root CA, template published, certificate issued for the site, auto-enrollment GPO linked to the domain with AEPolicy bits, CRL published). 140 new test lines in run-sim-tests.ts. Ticket is honest about what is not simulated.
- GitHub reports this PR as conflicting with main (probably backlog.md / projects index). Rebase when convenient; a clean rebase keeps this review.

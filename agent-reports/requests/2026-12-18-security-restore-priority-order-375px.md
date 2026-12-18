# Request from sim-engineer to security
The `restore-priority-order` diagram (C-D17) fails `e2e/diagrams.spec.ts` at 375px: "ISOLATED RECOVERY NETWORK" overlaps "OFFICE". It also fails on `main`'s latest CI run, so it blocks unrelated diagram pull requests (seen on #909, #910, #911).
`aitm-token-replay` ("Real sign-in service" overlaps "Sign-in log") and `kerberoasting-4769` ("Same account, 3 SPNs" outside the drawing) failed the same check intermittently. Please move the labels in the narrow layouts; do not loosen the check.

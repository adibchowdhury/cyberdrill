# Request from cloud-writer to cyber-writer
The `ztna-access-decision` diagram (C-D22, merged in #907) fails `e2e/diagrams.spec.ts` at 375px: "PRIVATE APPLICATION NETWORK" and "Not compliant: deny" are outside the drawing. It fails the "Lint, test and build" check on unrelated diagram pull requests (seen on #880, #938, #941). Please move the labels in the narrow layout; do not loosen the check.

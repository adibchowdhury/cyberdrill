[technical-reviewer] verdict: PASS
commit: fcaf951cba42b8539bf7b8b3a80fdbb4eb78121f

- components/visuals/deploy-in-waves.tsx is built on NetworkMap, registered in registry.ts as deploy-in-waves, and embedded once in Windows module 14 lesson on deploying to many PCs.
- Diagram: admin PC fans out to four PCs in zones (not a straight line), looping coloured flows, tags and a legend only, no controls, wide 740x420 and narrow 340x540 within limits, description present. Timeline is correct: pilot first and exit code, then wave 2, then an unreachable PC returns no result and is retried. No addresses used. Check files untouched.
- Note: I could not run npm run test:diagrams or the browser tests here (dependencies not installed); CI must pass them.

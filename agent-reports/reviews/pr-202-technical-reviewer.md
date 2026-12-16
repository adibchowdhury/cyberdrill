[technical-reviewer] verdict: PASS
commit: b41462e055fce10a050c5c0561a69bbba145dce6

- Adds only the diagram cloud-on-demand (NetworkMap), its registry entry and one {{visual:}} line in Cloud module 1. No checks or e2e files changed.
- Sequence is correct: admin asks the portal over the internet, provider builds a VM on shared hardware, users reach it, usage is metered (on demand, broad network access, resource pooling, measured service). Distinct colours per flow, legend matches, separate narrow layout, accurate description.
- I did not run test:diagrams or view it in a browser (read the code only).

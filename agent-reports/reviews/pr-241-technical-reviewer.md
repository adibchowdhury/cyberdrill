[technical-reviewer] verdict: PASS
commit: 74d6573c8f4005356089c2d3a0d89bb4744b2afa

Diagram review, Cybersecurity module 8, isolated-lab. Two lab VMs talk through a host-only virtual switch (192.168.56.x is the VirtualBox host-only default), the analyst VM captures a copy, and a packet aimed at the home router is stopped because the lab has no route out. Accurate; 2D layout. Registered once in components/visuals/registry.ts, embedded once in the lesson, built on NetworkMap, description matches the picture, check files (run-diagram-checks.ts, e2e/diagrams.spec.ts) not changed.

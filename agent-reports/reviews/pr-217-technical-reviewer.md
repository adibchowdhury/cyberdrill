[technical-reviewer] verdict: PASS
commit: 3e63d8c722f3b5355747aa60fc1a02c52a008708

Diagram review, Cloud module 5, address-and-port. Public 203.0.113.25 (documentation range) reaches the VM's private 10.0.1.4 on SSH port 22; RDP port 3389 is dropped by default deny. Ports correct. Non-blocking: the devices sit in a row, but the zones and tiers make it read as a real path; the firewall holding the public IP is a fair simplification. Registered once in components/visuals/registry.ts, embedded once in the lesson, built on NetworkMap, description matches the picture, check files (run-diagram-checks.ts, e2e/diagrams.spec.ts) not changed.

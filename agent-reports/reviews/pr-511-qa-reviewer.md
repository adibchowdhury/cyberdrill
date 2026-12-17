[qa-reviewer] verdict: PASS
commit: a42a5e7ec5bda5e45720bd35320e5e9330f4eeb4

- CI green on this commit. Rules OK: branch, title, base main, description sections, one task; only lib/sims/scenario/projects/network-engineering.ts and module 13 project.status changed.
- Read the full diff and lib/sims/scenario/types.ts. The new lab uses the existing part kinds (single, multi, order, table) correctly; lesson numbers 1 to 5 match the module 13 lessons. Answer keys are technically correct (missing intermediate certificate, fix by installing it; 993/587/22/445; SMB and RDP not internet-facing; VPN for remote admin) and the evidence supports them.
- No findings. Scenario labs have no new UI, so no accessibility change.

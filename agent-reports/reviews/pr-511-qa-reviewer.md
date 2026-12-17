[qa-reviewer] verdict: PASS
commit: e6172996efcf4092c8f62c8d5ac45dc0fa855ebf

- CI green on this commit. Rules OK: branch, title, base main, description sections, one task; only lib/sims/scenario/projects/network-engineering.ts and the module 13 `project.status`. Mergeable (clean).
- Read the full diff. The lab uses existing part kinds (single, multi, order, table) correctly; lesson numbers 1 to 5 exist for module 13. Answer keys are consistent with the evidence (chain shows only the leaf, error is unable to get local issuer certificate, dates and SAN valid, clock correct, so a missing intermediate; 993/587/22/445; SMB and RDP not exposed; VPN for remote admin). Documentation addresses only.
- Not checked: exact byte-level curl 8 / OpenSSL 3 wording (author flags this too); it is plausible and does not affect the answers.

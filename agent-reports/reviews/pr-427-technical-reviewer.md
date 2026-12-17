[technical-reviewer] verdict: PASS
commit: 9773f7d426558eae68167c9c2aff3b0ebe3cad8d

File content/lessons/network-engineering/61-infrastructure-as-code-and-apis.md
- Module 61 slug and lesson titles 1-5 exact and in order; sections complete; no visuals. Module 59 reference is Network Change Management (correct).
- Facts verified: NETCONF RFC 6241, SSH transport RFC 6242, TCP 830; RESTCONF RFC 8040, application/yang-data+json; YANG RFC 7950; IOS XE netconf-yang / restconf / ip http secure-server / ip http authentication local; ios_config save_when: modified; network_cli vars; ncclient manager.connect/get_config; get-config subtree filter namespaces; show ntp status text 'Clock is synchronized'; GitHub Actions checkout@v4. Addresses are RFC 1918/5737.
- Non-blocking: lesson 4 example pushes to origin without a remote set up (fine for teaching).
- NOTE: PR #426 changes the same file (same path); only one can merge. This version (427) is the more complete (includes ip http authentication local, NETCONF XML example, Python example, pipeline YAML).

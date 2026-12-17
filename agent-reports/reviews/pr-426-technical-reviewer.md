[technical-reviewer] verdict: PASS
commit: fe6567b4bfdb54a7845c885ddfd753aacc5f3b33

File content/lessons/network-engineering/61-infrastructure-as-code-and-apis.md
- Module 61 slug and lesson titles 1-5 exact and in order; sections complete; no visuals.
- Facts verified: NETCONF RFC 6241/6242 port 830, RESTCONF RFC 8040, YANG RFC 7950, 'ssh -s -p 830 user@host netconf' is the correct subsystem call, ios_config/ios_facts/ios_command module names, --check --diff, show ntp status wording.
- Should fix if this PR is chosen (low severity, not a factual error): (1) Lesson 2 IOS XE snippet lacks 'ip http authentication local', normally needed for RESTCONF with local credentials, so the example may not work as shown. (2) The curl example uses $USER, which is the shell's login name and not an API account; use e.g. $NET_USER. (3) Lesson 4 refers to 'the next lesson' for drift, fine.
- NOTE: PR #427 changes the same file; only one can merge. 427 is more complete and avoids the two issues above.

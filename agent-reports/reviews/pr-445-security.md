[security] verdict: PASS
commit: 33f25686dd587eeab44cd019a0b3f33f4f201dda

- Diff is one new lesson markdown file (linux/62 recovery lesson. Root-password recovery steps (rd.break, init=/bin/bash) come with the physical-access and authorisation caveat and the GRUB-password/LUKS hardening advice). No other files changed.
- Read the file with targeted scans for raw HTML, script/javascript: links, dangerouslySetInnerHTML, external URLs, committed keys/tokens/passwords, and risky advice (disabling security features, curl|sh, chmod 777, execution-policy bypass); examined each hit in context. Nothing found that needs changing.
- No code, auth, route handler, dependency or config changes in this PR.

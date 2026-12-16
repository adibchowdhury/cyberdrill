[technical-reviewer] verdict: PASS
commit: d664a74a2b9e08f2e3499c9b3df0945ce1a47ead

- File 29-ssh-keys-and-hardening.md; all 5 lessons present in order with exact titles; all sections present; no visuals.
- Checked against OpenSSH manuals (ssh-keygen, sshd_config, ssh_config): Ed25519/RSA 3072, DSA removed, StrictModes and permissions, first value wins with sshd_config.d, PermitRootLogin upstream default prohibit-password, KbdInteractiveAuthentication rename, sshd -t/-T, ProxyJump over agent forwarding, authorized_keys options, fail2ban jail.local, ignoreip, maxretry/findtime/bantime, EPEL on RHEL. All correct. The safe-procedure order (second session before closing first) is taught well.

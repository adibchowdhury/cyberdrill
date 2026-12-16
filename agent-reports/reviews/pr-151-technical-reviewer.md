[technical-reviewer] verdict: PASS
commit: 764ccfc57396b735a0c93149864b7c5a72e4a236

- Fit: 5 lessons, titles and order match Linux module 15; file name correct; all sections present; no visuals.
- Accuracy (systemd.unit, systemctl, systemd.service man pages): unit file search paths and precedence, start/enable/mask, is-enabled states, Type=simple/forking, Restart=on-failure, Wants/Requires vs After, network-online.target, systemd-analyze verify/blame/critical-chain, isolate rescue.target are correct. ssh vs sshd and httpd vs apache2 naming correct.
- Nits (not blocking): Lesson 5 'Boot once into rescue mode' for 'systemctl isolate rescue.target' should say 'switch to rescue mode now'. 'enable on a static unit fails' is really a warning that there is nothing to enable on current systemd.

[technical-reviewer] verdict: PASS
commit: ed8f4679a93cb24fa4dbc560a4ffd08ce7e81129

- Fit: 12-hardening-linux.md, 5 lessons match JSON, sections complete, no visuals; topics (users and sudo, SSH, permissions, firewall, CIS) match the module.
- Accuracy checked: chmod 640 and umask 027, setuid/world-writable find commands, usermod -L / -s nologin, chage -E 0, sshd_config.d and sshd -T / -t, service name ssh vs sshd, ufw default deny and rule order, nft ruleset and inet filter input chain, ss -tulpn, Lynis report file and warning/suggestion keys, oscap xccdf eval with the cis profile id and ssg-ubuntu2204-ds.xml path (lesson tells learners to confirm with oscap info).
- Note for the author, not blocking: the sudo content here is consistent with Module 12 of the Linux path.

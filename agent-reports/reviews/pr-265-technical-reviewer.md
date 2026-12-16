[technical-reviewer] verdict: PASS
commit: d850de8e47f546b4217ff3fa14a1926025faac61

Module 35 (Linux): file name, titles and sections match the JSON. Accurate: CIA triad, ssh vs sshd unit names on Ubuntu/RHEL, systemctl disable --now vs mask, ss -tulpn, find -perm -0002/-4000, sshd -t / sshd -T (lower-case keys), OpenSSH first-value-wins with sshd_config.d read alphabetically (so 10-hardening beats 50-cloud-init, which answers the Unsure-about item), ufw/firewalld, aa-status/getenforce, unattended-upgrades and dnf-automatic. Non-blocking suggestion: the drop-in sets 'AllowGroups sshusers' without creating the group or adding the learner's user; the lesson does warn to keep a second session open, but one line saying to create the group and add your account first would prevent a lock-out.

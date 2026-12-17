[technical-reviewer] verdict: CHANGES NEEDED
commit: 316f91497e5b3cbe94106ee32dc43251302ed064

File: content/lessons/linux-administration/65-capstone-build-and-operate-a-production-server.md
Curriculum fit and structure are fine (module 65, all five lesson titles exact, all sections present, no visuals). Fix one error:
1. Lesson 4 In practice, restic example: the repository is never initialised. `restic backup` against a new sftp repo fails ("unable to open config file ... Is there a repository"). Add `restic init` before `restic backup`, and note that the commands need to run as root (or with `sudo -E`) because RESTIC_PASSWORD_FILE is /root/.restic-pass. (High confidence.)
Verified OK: sshd_config.d drop-in with `sshd -t` and the `ssh` vs `sshd` service name, ufw order (SSH rule before enable), LVM and xfs steps, nginx -t, journald persistence directory, curl --fail, openssl s_client, systemd-analyze security, 3-2-1, certification summaries (Linux+, LPIC-1, RHCSA, LFCS, RHCE/Ansible). The hedge about checking current exam objectives is good.
Minor, non-blocking: mkfs.xfs needs xfsprogs on some Debian installs.

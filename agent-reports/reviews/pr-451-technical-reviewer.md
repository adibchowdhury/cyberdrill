[technical-reviewer] verdict: PASS
commit: 0acce7652ef69153db676feed03f7267c9840849

File: content/lessons/linux-administration/65-capstone-build-and-operate-a-production-server.md
Re-review. The only change since my last review is the fix I asked for: lesson 4 now runs the commands as root (or sudo -E) and has `restic init` before `restic backup`. Correct. The rest was verified in the earlier review (module 65 fit, five exact lesson titles, all sections, sshd/ufw/LVM/nginx/journald steps, certification summaries) and is unchanged (diff between the two commits is that one hunk). Sources: restic documentation (init before backup), earlier review notes.

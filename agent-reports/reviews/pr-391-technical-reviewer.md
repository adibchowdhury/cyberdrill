[technical-reviewer] verdict: PASS
commit: df12a0ec11049ce9e448a83f53c41570fb602e36

Linux module 56. Both earlier findings are FIXED:
1. Lesson 2 now uses `sudo systemctl restart postgresql` after changing `listen_addresses` and says a reload only suffices for `pg_hba.conf`; this no longer contradicts Common mistakes.
2. Lesson 4 backup examples now pipe into `sudo tee ... > /dev/null` and explain why, so root-owned /var/backups no longer causes "Permission denied".
File name, lesson titles/order (1-5), sections match; no visuals. Other facts re-checked: ports 5432/3306, peer auth, MariaDB bind-address, pg_hba first-match, scram-sha-256, grants, cron `\%`, --single-transaction, pg_stat_activity, shared_buffers needing restart. Correct.

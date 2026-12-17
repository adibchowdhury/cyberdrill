[technical-reviewer] verdict: PASS
commit: 2f3d5c69cb001ca8835c39c21271912712331378

File: content/lessons/linux-administration/63-backup-disaster-recovery-and-high-availability.md
- File name, module 63 header, 5 lesson titles/order match linux-administration.json; all sections present; no visuals.
- Accuracy (keepalived man page/docs, rsync man page, restic docs; high confidence): VRRP is IP protocol 112, MASTER/BACKUP, same virtual_router_id, vrrp_script fall/rise/interval syntax, 192.0.2.0/24 documentation address, rsync --link-dest + ln -sfn, restic init/backup/snapshots, pg_dump/gzip -t, createdb + psql restore, 3-2-1 rule, incremental definition.
- Optional nits (not blocking):
  - Lesson 3: `sha256sum -c /srv/data/CHECKSUMS.sha256` only works if the file's paths resolve from the current directory; show `cd /srv/data && sha256sum -c CHECKSUMS.sha256`.
  - Lesson 4: "the node lowers its priority" - without `weight` on the vrrp_script a failed check puts the instance in FAULT state (still fails over). Could mention `weight`.

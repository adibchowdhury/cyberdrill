[qa-reviewer] verdict: PASS
commit: 87c6ab288259bc8c47892975505e246bd507e20c

- CI green on this commit; mergeable with main.
- Read the whole diff: new `accounts.ts` (passwd/shadow/group database, useradd, usermod, userdel, groupadd, groupdel, gpasswd, passwd, chage, getent, groups, id, sudo helpers), the `commands.ts` wiring (`id` now reads /etc/passwd, `sudo` runs one command as root, `cat` refuses unreadable files), the `fs.ts` seed files, the project and its tests (11 new tests including mistakes that must not count and a reload).
- Checked: existing `id` output for the default user is preserved (same groups in the same order); /etc/shadow is root-only; locking prefixes `!`; `passwd -e` and `chage -d 0` both set lastchg 0 which the project checks; the bystander's account is checked so locking everyone fails the task.
- Nit (not blocking): `userdel` has the user name `student` hardcoded for the "used by process" refusal; use `state.user` if the default user can change.
- No UI or component code changed, so no accessibility change.

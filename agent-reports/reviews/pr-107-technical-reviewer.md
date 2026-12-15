[technical-reviewer] verdict: CHANGES NEEDED
commit: 43ae963521e9285623b897c8f53bfe765c3536ee

- content/lessons/linux-administration/11-special-permissions-umask-and-acls.md, Lesson 4 "In practice" (save and restore ACLs): `getfacl -R /srv/finance > finance-acl.txt` strips the leading '/' (getfacl prints "Removing leading '/' from absolute path names" and writes paths as srv/finance/...), so `setfacl --restore=finance-acl.txt` run from any directory other than / restores to the wrong relative path or fails (getfacl(1), setfacl(1) man pages). Fix: run both from / (`cd / && sudo getfacl -R srv/finance > ...`) or use `getfacl -R --absolute-names`, and say where the file is saved.
- Everything else (setuid/setgid/sticky, /tmp 1777, umask, ACL mask and #effective, tar --acls, rsync -A, find -perm, getcap) checked and correct; fit and structure pass.

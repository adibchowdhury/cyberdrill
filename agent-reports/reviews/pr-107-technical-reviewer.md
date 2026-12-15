[technical-reviewer] verdict: PASS
commit: e42f34cde7a603502ee697a9da81578aa9432729

- Re-review after fix. The ACL save/restore example now runs from `/` (`cd /`, `getfacl -R srv/finance`, `setfacl --restore=$HOME/finance-acl.txt`), which matches how getfacl strips the leading '/' (getfacl(1), setfacl(1) man pages). Previous finding resolved; fit and structure pass.

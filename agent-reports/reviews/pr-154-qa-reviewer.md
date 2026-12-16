[qa-reviewer] verdict: PASS
commit: 8f2ea4c42b72d234cca9bf9ad276634eb51238dd

CI passed on this commit. Rules followed; the description has Task, What changed and Unsure about, and only simulator files, the curriculum status flip and the backlog tick changed. Code review: the new lan.routed/names/dnsNames/sessions fields are optional and the pingHost/canReach paths fall back to the old behavior when they are absent, so existing machines (module 16) are unchanged. tracert, nslookup, netstat and New-NetRoute are wired into both cmd and PowerShell, with argument and error cases handled. 9 new tests in lib/sim/run-sim-tests.ts cover the start state, each command, full completion by three routes, common mistakes and no change on plain machines. No page or component changes, so no accessibility review needed.
Note (not blocking): ping past a dead gateway counts the unreachable replies as Received = 4, as the author flagged; real Windows does the same.

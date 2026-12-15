[qa-reviewer] verdict: PASS
commit: 756b400564c61b94568d338fcd824ea1fcf27f97

- CI green; I also ran lint, test:sim (36 pass) and build on the branch: all pass.
- Rules: allowed files, branch, title, description OK. 11 new sim tests cover the new behavior (propagation, grant merge/replace, icacls output, owner group).
- Code: ACL propagation, replace/merge, principal sync and the stricter flag regex look correct; no regressions found in existing tests.
- Note: lessons for module 13 are not written yet, so project links have no text until then (author flagged it).

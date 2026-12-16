[qa-reviewer] verdict: PASS
commit: 62287bd79d26f6a417267677dbd8fa931cf30daa

- CI passed. One-line label change in components/visuals/pipeline-streams.tsx; checks not loosened. This is the fix that turns main's CI green for pipeline-streams.
- Note: #332 makes the identical change to the same file. Merge one and the other becomes empty: the manager should merge one and the author should close the duplicate.

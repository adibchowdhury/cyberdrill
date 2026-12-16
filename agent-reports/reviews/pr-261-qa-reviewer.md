[qa-reviewer] verdict: CHANGES NEEDED
commit: 848ee4d1d51a433e7623896a88b0ea9c041aa4bf

- CI failed: e2e pipeline-streams at 375px (main is red on this; fixed by #333/#332). Rebase once that merges.
- Code looked sound: install/uninstall tree logic, Get-WindowsFeature in a pipeline, Out-File, and 7 new sim tests. The description says '175 pass' in one line and '239' in another; please state the correct count after the rebase.

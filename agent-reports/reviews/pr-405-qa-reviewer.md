[qa-reviewer] verdict: PASS
commit: c26859abb002db49b48a4bf3496a40751efabe83

- CI passed on this commit; rules, title, base, description and file scope are in order. Branch merges cleanly with main.
- Read: all of `lib/sim/deploy.ts` (wdsutil, WDS cmdlets, DISM mount/commit/package/driver, Sysprep, Start-VM) and the project checks in `image-twenty-new-laptops.ts`. State is cloned before changes, bad input gets an error and no state change, and the checks need a generalized capture with apps, the update committed, and the laptop deployed from that image. No bugs found. 11 new tests exist in `run-sim-tests.ts` (CI test:sim passes).
- No accessibility surface changed.

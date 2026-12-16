[qa-reviewer] verdict: PASS
commit: 579159ac386165d98f52872254c1f11a92ea5b22

CI passed on this commit. Rules: sim-engineer branch, title, base main, and only lib/sim/** plus the project wiring (status flip in the curriculum JSON) and the backlog tick. New sim behavior (pnputil, driverquery, Get-PnpDevice, Get-WindowsDriver, Win32_PnP* classes, network-down state) is gated on state.drivers so other machines are unchanged, and run-sim-tests.ts adds 7 tests covering the happy path, the common mistakes, and the no-driver-state case. No logic bugs found.

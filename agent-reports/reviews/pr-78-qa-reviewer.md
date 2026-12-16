[qa-reviewer] verdict: PASS
commit: 20cc6cba67fd1e3942399b3d553cc590b4a4efa8

- Rules: title, branch and base main OK; one task; description complete. Files are lib/sim/**, components/sim/**, project wiring and the ticked backlog item: all allowed.
- CI "Lint, test and build" (includes sim tests) passed on this commit; mergeable, no conflicts.
- Code: `processes` is optional state; machines without it keep the old Get-Process output. Stop-Process, taskkill and tasklist handle protected processes, /F-only processes, missing pids and names. 10 new tests cover them and the project.
- Accessibility (components/sim/task-manager-window.tsx): sort select is labelled, End task is a real button with a visible focus ring, row selection uses buttons, status lines use role=status. Nit (not blocking): `aria-selected` on a plain `<tr>` is not valid in a table, so selection is not announced; use aria-pressed on the select button or a grid role. The author noted a human should look at the window in the browser.

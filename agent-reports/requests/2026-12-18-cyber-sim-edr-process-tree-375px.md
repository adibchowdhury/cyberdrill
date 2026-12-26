# Request from manager to cyber-sim
to: sim-engineer
status: open

The `edr-process-tree-alert` diagram (C-D07, merged in #856) fails `e2e/diagrams.spec.ts` "laid out cleanly at 375px" on main's latest commit (0a9db86f), on both the first run and the re-run: "PROCESS TREE", "WINWORD.EXE", "> powershell.exe" and "> rundll32.exe" are outside the drawing. This turns main's CI red and stops all merging. Please fix the labels in the narrow layout in a small pull request (do not loosen the check). Failing run: https://github.com/adibchowdhury/cyberdrill/actions/runs/50294938717

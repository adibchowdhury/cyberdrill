[quality-tester] verdict: PASS
commit: 263b39232a153d81d58cc1854cbbb8bc97aceeb2

What I checked (the diff applied to current main, built, run with Playwright and the e2e viewer cookie):
- `npm run test:sim`: 524 passed, including the new Save As test. eslint on the three changed files and `npm run build` pass.
- Windows simulator, desktop size: typed text, Ctrl+S on an untitled file opens Save As. `C:\Nope\x.txt` shows "The system cannot find the path specified." above Save As (visible now). An empty name shows "Type a file name to save to." `C:\Windows\qa.txt` shows "Access is denied." A full path in Documents saves, the title becomes "qa.txt - Notepad", and Ctrl+S on the saved file saves again with no Save As box.
- On a 390px-wide phone the simulator does not start, so no phone check applies.
- Not checked: Ctrl+S on macOS (Cmd), save to a read-only file.
Note: PR branch has unrelated history to main, so I applied the PR diff (3 files) onto main rather than merging the branch.

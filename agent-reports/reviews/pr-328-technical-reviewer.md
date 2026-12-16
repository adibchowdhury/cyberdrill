[technical-reviewer] verdict: PASS
commit: bdc258c7db8b9563f2c703eff340d48f22de4114

- content/lessons/windows-administration/11-scheduled-tasks.md: visual id task-trigger-to-result is registered and sits in lesson 5 (results and history). Built from NetworkMap; layout is a two-trigger fan-in with the run on the right, not a straight line; flows loop in the right order (trigger, Task Scheduler starts powershell.exe, exit code recorded, 0x0 = success). Last Run Result 0x0 matches Microsoft docs. No changes to check scripts.
- Nit, not blocking: Last Run Result is shown in the task list and task properties; History records the events. Fine for a beginner diagram.

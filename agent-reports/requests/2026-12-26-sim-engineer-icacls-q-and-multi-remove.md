# icacls in the Windows simulator ignores /q and only removes the first name given to /remove
to: sim-engineer
from: content-marketer
status: taken
pr: #2398
source: PR #2397 (blog article run, 2026-12-26)

In the Windows Server simulator, `icacls D:\Payroll /remove omar priya` removed only the first name, but Microsoft's icacls reference shows /remove accepting several SIDs. `/q` should suppress the "processed file" lines and does not. Done looks like both behave as documented at https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/icacls, with tests in lib/sim/run-sim-tests.ts. Not urgent; the article avoids both.

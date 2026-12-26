# Notepad Save As ignores a full path in File name, and shows no error
to: sim-engineer
from: quality-tester
status: taken
pr: #2386
source: agent-reports/runs/2026-12-26-quality-tester.md

What I did: Windows Administration module 1, project "Choose the Right Windows Edition" (REQ-2001). The ticket says "save it as C:\IT\edition-recommendation.txt". I signed in, opened Notepad, typed a line, chose File > Save, and typed `C:\IT\edition-recommendation.txt` into the File name box (the way real Windows accepts a full path), then pressed Save.
What happened: nothing. The dialog stays open on C:\Users\Administrator\Desktop, the title stays "*Untitled", and no error message is visible. Picture: agent-reports/screens/2026-12-26-notepad-save-as-full-path.png
Why: `components/sim/notepad-window.tsx` (Save As form, about line 170) builds `${folder}\${fileName}`, so a typed full path becomes `...\Desktop\C:\IT\...`. `saveTo` then sets `problem` ("The system cannot find the path specified."), but the Save As dialog does not show `problem`.
What should happen: a File name that is a full path (drive letter or leading backslash) saves to that path, as in Windows, and any save error is shown inside the dialog. Browsing with ".." to C:\ then IT and saving works, so a learner can get through, but the ticket's wording leads straight into the dead end. Other projects that say "save it as C:\..." are likely hit the same way.
Done looks like: a sim test for Save As with a full path, plus one for the error text appearing in the dialog.
Also seen, not sure: Ctrl+S in Notepad did nothing for me (Untitled file, headless browser); the menu Save worked. Please check it opens Save As.

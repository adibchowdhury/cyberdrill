[qa-reviewer] verdict: PASS
commit: bf248aeeee9ac731ba9246527aca0e325fb302c1

Checked: CI passed on this commit. Rules: title, branch, base main, description sections present; one task (legal-counsel's request); only `components/sim/windows-server.tsx` changed (2 lines).
Code review: read the diff. The not-affiliated note is added in the header and the eyebrow now shows from 1500px instead of 1100px so the header does not crowd. No logic changed.
Accessibility: text is #b4bac6 on the dark header, which has enough contrast; it is plain text in the page order, no controls affected.
Not checked: how the header looks in a browser at 760 to 1500px (the author says it was not checked either). The note is hidden below 760px, so on narrow screens the disclaimer does not show; the author names this and the simulator is desktop-sized.

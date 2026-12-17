[technical-reviewer] verdict: PASS
commit: 08c4e18163bcf67f93bb730315d1b441525b169c

Re-review after the fix commit. File: content/lessons/windows-administration/46-windows-authentication.md (the only file changed).
Both items are fixed: lesson 1 now uses `setspn -F -X` with a note that -F searches the forest and plain -X only the current domain, and lesson 5 now labels 0xC0000234 and 0xC0000072 as event 4625 sub statuses and 0x17 as event 4771. I diffed against the last reviewed commit; only those three lines changed. Everything verified in the first review still stands.
Source: setspn documentation from my knowledge; Microsoft Learn was not reachable from this session.

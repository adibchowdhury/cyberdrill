[technical-reviewer] verdict: PASS
commit: c6bb8f302df24aca384e4e2bf0abbf0df3a57d74

- Re-review after the fix commit c6bb8f3. The earlier error in Lesson 2 Common mistakes is corrected: it now says plain grep with no file or pipe waits on stdin, and that grep -r with no path searches the current directory (GNU grep manual). That is the only change since 9705a55, and it fixes the finding.
- Name, title and 5 lesson titles match the JSON; earlier checks of the other commands still stand.

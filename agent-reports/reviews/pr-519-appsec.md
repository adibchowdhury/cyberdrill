[appsec] verdict: PASS
commit: ebbf2e3d4dfec85c5801e3dd91809f46dc5a606f

- Scenario lab data. Read the added scenario text with the answer lists and explanations filtered out of my view (ticket, evidence, all part prompts and explanations) plus the curriculum status change; I did not re-read each individual answer option line. Searched those lines for secrets, HTML and URLs and found none. Account IDs are labelled examples. Teaches root MFA, least privilege and a narrow trust policy.
- Checklist for this change: no secrets committed; no auth, session or access files touched; no new server functions or route handlers; no injection sinks; no personal data in URLs, logs or storage; no new dependencies.

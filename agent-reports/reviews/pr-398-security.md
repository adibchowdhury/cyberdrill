[security] verdict: PASS
commit: 752c9ce56364cc3205bedf96f35d52393b99583b

- No secrets, no raw HTML or dangerouslySetInnerHTML, no new dependencies, no changes to auth or access files.
- Simulator saves to localStorage under a key with the owner id (same pattern as other sims), saved JSON is validated by acceptSaved, no personal data. Links come from static curriculum data.

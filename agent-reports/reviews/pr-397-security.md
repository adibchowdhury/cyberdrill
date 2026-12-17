[security] verdict: PASS
commit: 119c97d91cc502cc53ca875155aab2a599df1a12

- No secrets, no raw HTML or dangerouslySetInnerHTML, no new dependencies, no changes to auth or access files.
- Same as sim persistence pattern: localStorage keyed by owner id, saved state validated on load. Links from static curriculum data.

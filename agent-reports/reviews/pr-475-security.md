[security] verdict: PASS
commit: eac5e729a5b28b1dd58b9cd58d77df9e08d1a982

- New simulator components. No raw HTML rendering; learner input stays in React text. localStorage only holds simulation state under the existing per-owner key, validated on load (acceptSaved) with try/catch. External link is lessonHref with rel=noreferrer. No secrets, no fetch, no new dependencies.

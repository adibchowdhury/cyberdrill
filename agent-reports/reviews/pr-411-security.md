[security] verdict: PASS
commit: fa80ad9d747bf6f183c8372f8035302f5976ebcf

- New simulator components. No raw HTML rendering; learner input stays in React text. localStorage only holds simulation state under the existing per-owner key, validated on load (acceptSaved) with try/catch. External link is lessonHref with rel=noreferrer. No secrets, no fetch, no new dependencies.

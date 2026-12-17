[security] verdict: PASS
commit: 5e8ab4ee9b70ab6f1dc88ba4c4fae3d230f0c9b8

- Checked every changed file for committed secrets, injection (raw HTML, scripts, dangerouslySetInnerHTML), untrusted links, private data in storage, new dependencies and dangerous lesson content: none found.
- Scenario-lab data only (static TS and one curriculum JSON line). Sample JSON in a task is inert text rendered by React; no secrets, links or HTML.

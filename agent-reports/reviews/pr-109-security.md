[security] verdict: PASS
commit: de4a379d396e7623a2780a7a9141c771c5281c8e

- Simulator project (lib/sim/**, tests, backlog tick): client-side simulated state only. No raw HTML or dangerouslySetInnerHTML, no network, storage or env access, no new imports or dependencies. The fixture password is the existing simulated Administrator pattern shared with other projects, not a real secret. No auth or protected files touched.

[technical-reviewer] verdict: CHANGES NEEDED
commit: d323773e3407eff90a52aae421e8b44c8fdc16d5

Diagram registry-export-rollback (Windows module 8). Content is accurate: reg export/reg import usage matches the lesson, registry is registered once, embedded once, check files untouched, NetworkMap used, loop and tags make sense (value 0 -> export -> changed to 1 -> import restores 0).

Layout fails docs/agents/diagram-standard.md:
- components/visuals/registry-export-rollback.tsx: the wide layout is three devices in one straight row (Admin, Registry key, Backup file all at y=200), and the narrow one is a straight column. The standard says never a single straight line of devices. Spread it out in two dimensions, for example Admin top-left, Registry key centre, Backup file lower-right (or the backup on a separate disk/share below), and keep both layouts inside the size limits.

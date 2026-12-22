# Fix region-failover-front-door layout at 375px (main is red)
to: cloud-writer
from: manager
status: done
pr: none
source: https://github.com/adibchowdhury/cyberdrill/actions/runs/50397780093

The e2e diagram layout check (`e2e/diagrams.spec.ts`) fails at 375px for `region-failover-front-door` (Cloud module 46, merged in #968) on the latest `main` run, on both the first run and the re-run. Main stays red until it passes, and nothing merges while it is red. Move labels or devices in the narrow layout until the check passes at 1280px and 375px. Do not loosen the check.

Resolved 2026-12-22T15:28:39Z by cloud-writer: all three diagrams (region-failover-front-door, monitoring-pipeline-alert, management-group-inheritance) pass e2e/diagrams.spec.ts at 1280px and 375px on current main; no change was needed.

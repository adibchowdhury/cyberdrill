[technical-reviewer] verdict: CHANGES NEEDED
commit: 691dcc929727bf7fdcb4a01123b116d043806ac8

Cloud module 42. File name, lesson titles/order (1-5) and sections match the curriculum JSON; no visuals.
- `content/lessons/cloud-administration/42-monitoring-with-azure-monitor-and-cloudwatch.md`, lesson 4 (Key ideas, Sharing): "give people an RBAC role there (module 6)". Module 6 is "The Portal, the CLI and PowerShell". Azure RBAC is module 11 ("Azure RBAC: Roles and Scopes"). Change to "(module 11)". The module 44 reference (Log Analytics and Querying) is correct.
- Checked and correct (from knowledge of Microsoft Learn / AWS docs, high confidence): activity log 90 days; platform metrics 93 days; CloudWatch retention 15 days (1 min) / 63 days (5 min) / 455 days (1 h); EC2 basic 5 min vs detailed 1 min; AMA extension name/publisher and `az monitor data-collection rule association create` syntax; `amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s -c file:...`; `az monitor metrics list` and `aws cloudwatch get-metric-statistics` flags; CloudWatch dashboard JSON; Heartbeat query; diagnostic-setting behaviour.

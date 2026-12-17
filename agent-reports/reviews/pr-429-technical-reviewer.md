[technical-reviewer] verdict: PASS
commit: 2bf0af0e2a912940b4eceedf586cd040466d4a7b

File content/lessons/cloud-administration/44-log-analytics-and-querying.md
- Name, module number and slug match curriculum JSON; all 5 lesson titles exact and in order; every lesson has intro, Key ideas, In practice, Common mistakes, Key terms. No visuals used.
- Facts checked (high confidence; Microsoft Learn Azure Monitor/KQL, AWS CloudWatch Logs Insights and CloudTrail docs): activity log 90 days; resource logs need a diagnostic setting; AzureActivity OperationNameValue casing; SigninLogs ResultType string "0" and Entra P1/P2 for export; Windows event IDs 1074/6008/41/4625; az table update --retention-time/--total-retention-time; Usage Quantity in MB so /1024 = GB; CloudWatch log groups never expire by default; lookup-events 90 days, per region.
- Optional nit (not blocking): az diagnostic-settings --workspace takes a name only when it can be resolved in the resource's group; an ID is safer for a cross-group workspace.

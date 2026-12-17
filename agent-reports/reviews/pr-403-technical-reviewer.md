[technical-reviewer] verdict: PASS
commit: aa37502df2aa19f511070c9d3f4f7684db938e9c

Cloud module 39. Titles, order and sections match the JSON. No visuals.
Checked: Azure SQL backup cadence (weekly full, 12/24 h differential, ~10 min log), PITR 1-35 days (7 default), LTR up to 10 years, RDS retention 1-35 (0 disables), RDS engine list, `az sql`/`az cosmosdb`/`aws rds`/`aws dynamodb` commands and flags (including `--manage-master-user-password`, `--enable-public-network false`), Cosmos DB five consistency levels, serverless/on-demand modes, RDS encryption fixed at creation. All correct.

[technical-reviewer] verdict: PASS
commit: d18a014ee6e7ae8676a7d81e3a85e818c8a9092e

- Cloud module 8 (5 lessons): titles match the JSON in order, sections present. paths.ts sets Cloud Administration to available after phase 1 (modules 1 to 8), consistent with the other paths. Checked: Azure VM shut down in the OS is still billed until deallocated, Azure Spot 30 s vs AWS Spot 2 min notice, up to 90% spot discounts, Hybrid Benefit, Azure savings plan for compute, AWS Savings Plans, Azure Retail Prices API URL and $filter fields, aws ce get-cost-and-usage syntax and Cost Explorer API fee, amortized vs actual cost. All correct.
- Non-blocking: Lesson 3 says resources usually keep running when a credit ends; on an Azure free account services are disabled until you upgrade, and the new AWS free plan closes the account. The sentence hedges ("some are disabled") so it is not wrong, but could be clearer.

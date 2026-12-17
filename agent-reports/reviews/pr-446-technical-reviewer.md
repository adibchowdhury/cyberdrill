[technical-reviewer] verdict: PASS
commit: 0132eb69bcbd822c3ea5b99e94def6f2f9699074

Re-review of Cloud module 48. The finding is fixed: every --parameters use now omits the @ prefix (validate, what-if, create, GitHub workflow, Azure Pipelines, prod step) and the lesson says the .bicepparam file starts with 'using main.bicep'. The suggestions were also taken (pull_request federated credential, first-commit note, 'Selected branches and tags'). Only these lines changed.

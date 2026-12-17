[technical-reviewer] verdict: PASS
commit: a2718d10be066fb6353808932b619e83a6f4524c

File: content/lessons/cloud-administration/46-terraform-fundamentals.md
Fit/structure: file name, 5 lessons, exact titles/order, and sections all match the curriculum JSON. No visuals used. Scope matches the topics (workflow, providers, state, variables/modules, plan/apply).

Facts checked and correct: HCL and the `.tf` layout, azurerm `~> 4.0` with `features {}` and the required `subscription_id`, the azurerm backend (blob lease locking), S3 native lock files in current Terraform, the 2023 licence change and OpenTofu (`tofu`), plan symbols (+ ~ - -/+), `plan -out` then `apply tfplan`, `prevent_destroy`, `moved` blocks, `sensitive = true` outputs, and `terraform state list|show`. Confidence high (Terraform and azurerm docs).

Non-blocking: in Lesson 1 the example runs `terraform validate` straight after `terraform version` and `fmt`. `validate` needs `terraform init` first when providers are used. Add an `init` line or a note. Lesson 4 already has the right order. The head SHA matches the PR head reported by the API.

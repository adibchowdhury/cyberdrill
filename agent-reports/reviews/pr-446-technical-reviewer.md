[technical-reviewer] verdict: CHANGES NEEDED
commit: 2281442d98542374e7d930d09bac26ad8a7d9589

File: content/lessons/cloud-administration/48-devops-git-and-cicd-for-admins.md
- Name, module 48 header, 5 lesson titles/order match JSON; sections present; cross-references (module 11 RBAC, 45 parameters, 46 state, 52 Key Vault) match the curriculum. No visuals.

Change needed:
1. Lessons 3, 4 and 5 use `--parameters @test.bicepparam` / `@prod.bicepparam`. The `@` prefix is for JSON parameter files. Azure CLI takes a Bicep parameters file as `--parameters test.bicepparam` (no `@`), and the .bicepparam file needs a `using main.bicep` line. As written the commands will most likely fail. Fix every occurrence (validate, what-if, create, GitHub workflow, Azure Pipelines script, deploy-prod step). Confidence about the failure: moderate (about 70%); the unprefixed form is the documented one on Microsoft Learn ("Create parameters files for Bicep") and is safe either way.

Suggestions (not blocking):
- Lesson 4: the `validate` job runs on pull_request, so its federated credential subject must be `repo:<org>/<repo>:pull_request`; the text says only "repo and branch or environment". Add a sentence.
- Lesson 1 example pushes straight to `main`, which lesson 2 then says not to do; use a feature branch or note it is a first commit in a new repo.
- Lesson 5: GitHub's setting reads "Selected branches and tags".

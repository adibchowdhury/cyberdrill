# Module 55: Git and CI/CD for Cloud Administrators

Templates and scripts (modules 51 to 54) are only as safe as the way they reach the cloud. If an administrator edits production in the portal, nobody can tell what changed or why. The fix is to keep everything in Git and let a pipeline do the deployment, with a person approving the risky steps. This module covers Git, branches and pull requests, what a pipeline is, GitHub Actions and Azure Pipelines, and approvals and secrets.

## Lesson 1: Version control with Git

Git records every change to a set of files, who made it and why. It is the base for everything else in this module.

### Key ideas
- A **repository** (repo) is a folder that Git tracks, with its full history. A **commit** is a saved snapshot with a message. Write the message so a colleague knows why the change was made.
- Git works on your own computer first. You **clone** a copy of a shared repo, commit locally, and **push** to share. You **pull** to get other people's changes.
- A **remote** is the shared copy on a service such as GitHub or Azure Repos. The usual remote name is `origin`.
- The **staging area** holds the changes you chose for the next commit. `git add` puts files there and `git commit` saves them.
- What belongs in the repo: templates, Terraform and Bicep files, scripts, pipeline files and documentation.
- What does not: passwords, keys, tokens, Terraform state files (module 52) and large binary files. A `.gitignore` file lists the patterns Git should skip.
- Git history is permanent. A secret that is committed has to be treated as leaked, even if you delete it in the next commit, so you revoke it and make a new one.
- Git is not a backup of production. It records what you meant to deploy.

### In practice
- Start a repository for the infrastructure code and make a first commit. Pushing straight to `main` is fine only for this first commit in a new, empty repository; from the next change on, use a branch (lesson 2):

```bash
git clone https://github.com/contoso/infra.git
cd infra
git status
git add main.bicep
git commit -m "Add storage account template for the test environment"
git push origin main
```

- Look at the history and what changed:

```bash
git log --oneline
git diff
git show HEAD
```

- Make a `.gitignore` for a cloud project:

```text
.terraform/
*.tfstate
*.tfstate.*
*.tfvars
.env
```

- Set your name and email once, so commits show who made them: `git config --global user.name` and `git config --global user.email`.

### Common mistakes
- Committing a secret or a state file. Prevent it with `.gitignore` and with secret scanning on the repo.
- Vague commit messages such as "fix" or "update".
- Putting many unrelated changes in one commit.
- Using `git push --force` on a shared branch, which can erase other people's work.

### Key terms
- **Repository**: a folder tracked by Git, with its history.
- **Commit**: a saved snapshot of changes with a message.
- **Remote**: the shared copy of a repository.
- **Clone, push, pull**: copy a repo, share your commits, and fetch the others' commits.

## Lesson 2: Branches and pull requests

Nobody should change production by editing the main branch directly. A branch and a pull request give every change a second pair of eyes.

### Key ideas
- A **branch** is an independent line of work. The default branch is usually `main`, and it should always be in a deployable state.
- To make a change, create a branch, commit on it, push it, and open a **pull request** (PR; Azure Repos calls it the same). The PR asks for the branch to be merged into `main`.
- A PR shows the **diff**: exactly which lines changed. Reviewers comment on it, and the conversation is kept as a record.
- **Branch protection** (a branch policy in Azure Repos) can require a PR, a number of approvals and passing checks before a merge. Turn it on for `main`.
- **Merge conflicts** happen when two branches change the same lines. Git marks the conflict in the file, and a person decides what to keep.
- Keep branches short-lived and small. A PR of 20 lines gets a real review. A PR of 2,000 lines gets a quick "looks fine".
- A good PR description says what changed, why and how it was tested, and links the ticket (for example CHG-3048).
- The PR trail answers the question "who changed production, and when?"

### In practice
- A change from start to finish:

```bash
git switch main
git pull
git switch -c change/add-nsg-rule-ticket-3048
# edit the files
git add network.bicep
git commit -m "Allow HTTPS from the load balancer subnet (CHG-3048)"
git push -u origin change/add-nsg-rule-ticket-3048
```

- Open the PR in GitHub or Azure Repos, ask a colleague to review, and merge once it is approved and the checks pass.
- With the GitHub CLI you can open it from the terminal:

```bash
gh pr create --title "Allow HTTPS from the load balancer subnet" --body "CHG-3048. Tested with what-if in the test group."
```

- After the merge, update your local copy: `git switch main` then `git pull`, and delete the old branch with `git branch -d`.

### Common mistakes
- Committing straight to `main` because the change is small.
- Approving a PR without reading the diff.
- Leaving a branch open for weeks, so it conflicts with everything.
- Resolving a conflict by choosing one side without asking the person who wrote the other.

### Key terms
- **Branch**: a separate line of work in a repo.
- **Pull request**: a request to merge a branch, with review.
- **Diff**: the lines that were added, changed or removed.
- **Branch protection**: rules that control what can merge into a branch.

## Lesson 3: What a pipeline is

A pipeline is a set of automatic steps that runs when something happens in the repository, such as a pull request or a merge.

### Key ideas
- **CI** (continuous integration) means every change is built and checked automatically. **CD** (continuous delivery or deployment) means a checked change is released to an environment by automation.
- A pipeline is defined in a file in the repo (often YAML), so the pipeline itself is reviewed and versioned like code.
- A pipeline has **triggers** (a push, a PR, a schedule or a manual start), **stages**, **jobs** and **steps**. A job runs on a **runner** or **agent**, a machine that carries out the steps.
- Typical checks for infrastructure code: format check, syntax validation (`bicep build`, `terraform validate`), a linter, a security scan and a **preview** of the changes (`az deployment group what-if`, `terraform plan`).
- Typical deployment: deploy to test, run a smoke test, then deploy to production after approval. The same code goes to each environment, with different parameters (module 51).
- A pipeline gives you a **log** of every run: who started it, which commit and what the result was.
- Once deployment goes through the pipeline, people stop having write access in production. Give people read access, and give the pipeline's identity the write access. This is what makes the audit trail true.
- Keep a **break-glass** process for emergencies, with its own approval and a record, and fix the code afterwards.

### In practice
- A pipeline for a Bicep repo runs three jobs in order. Validate runs on every PR. Deploy to test runs when the PR merges to `main`. Deploy to production waits for an approval.
- Each environment has a `.bicepparam` file whose first line is `using main.bicep`, naming the template it fills in. Pass it to the CLI without an `@` prefix (the `@` form is for JSON parameter files).
- The core commands in the validate job:

```bash
az bicep build --file main.bicep
az deployment group validate --resource-group rg-test --template-file main.bicep --parameters test.bicepparam
az deployment group what-if --resource-group rg-test --template-file main.bicep --parameters test.bicepparam
```

- Read the what-if output in the log. It lists each resource as create, modify or delete, so a reviewer can see a delete before it happens.
- A Terraform pipeline runs `terraform fmt -check`, `terraform validate` and `terraform plan -out=tfplan`, and the deploy job applies that same saved plan.

### Common mistakes
- Putting production deployment in a pipeline that anyone can run with no check.
- Skipping the preview step, so the first sign of a delete is the outage.
- Leaving people with permanent write access to production, so the pipeline is bypassed.
- Letting a pipeline fail for weeks and ignoring it.

### Key terms
- **Pipeline**: automatic steps run for a change.
- **CI / CD**: building and checking every change, and releasing it by automation.
- **Runner / agent**: the machine that runs the steps.
- **Stage and job**: groups of steps, run in order or in parallel.

## Lesson 4: GitHub Actions and Azure Pipelines

The two tools you will meet most are GitHub Actions and Azure Pipelines. They have different words but the same ideas.

### Key ideas
- **GitHub Actions** workflows are YAML files in `.github/workflows/`. Each has `on:` (the triggers), `jobs:` and `steps:`. A step runs a shell command (`run:`) or a reusable **action** (`uses:`).
- **Azure Pipelines** uses a YAML file, often `azure-pipelines.yml`, with `trigger:`, `stages:`, `jobs:` and `steps:`. It connects to Azure with a **service connection**.
- Both need an identity to sign in to Azure. The best option is **workload identity federation** (OpenID Connect, OIDC): the pipeline proves who it is with a short-lived token, so no secret is stored. Create an app registration or managed identity, add a **federated credential** that names your repo and the trigger it accepts (a branch, an environment, or `pull_request` for jobs that run on pull requests), and give it a role on the resource group (module 11).
- On AWS, a workflow signs in by assuming an IAM role through OIDC, with the `aws-actions/configure-aws-credentials` action.
- Pin actions and tasks to a version, because they run with your pipeline's access. Prefer actions from the provider, and read others before you use them.
- Give the pipeline's identity the least privilege it needs and scope it to the resource group, not the subscription.
- Use **environments** (called the same in both tools) such as `test` and `production`, so approvals and secrets are attached to the right target.

{{visual:iac-pipeline-drift}}

### In practice
- A GitHub Actions workflow that validates on a PR and deploys to test on a merge:

```yaml
name: infra
on:
  pull_request:
    paths: ["**.bicep", "**.bicepparam"]
  push:
    branches: [main]

permissions:
  id-token: write
  contents: read

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      - name: What-if
        run: |
          az deployment group what-if \
            --resource-group rg-test \
            --template-file main.bicep \
            --parameters test.bicepparam

  deploy-test:
    if: github.ref == 'refs/heads/main'
    needs: validate
    runs-on: ubuntu-latest
    environment: test
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      - name: Deploy
        run: |
          az deployment group create \
            --resource-group rg-test \
            --template-file main.bicep \
            --parameters test.bicepparam
```

- The same idea in Azure Pipelines:

```yaml
trigger:
  branches:
    include: [main]

pool:
  vmImage: ubuntu-latest

steps:
  - task: AzureCLI@2
    displayName: What-if
    inputs:
      azureSubscription: sc-contoso-test
      scriptType: bash
      scriptLocation: inlineScript
      inlineScript: |
        az deployment group what-if \
          --resource-group rg-test \
          --template-file main.bicep \
          --parameters test.bicepparam
```

- The `AZURE_CLIENT_ID`, tenant and subscription IDs are identifiers, not secrets, so they can be variables. There is no password anywhere.

### Common mistakes
- Using a stored client secret instead of federation, then forgetting that it expires.
- A federated credential that is too broad, such as allowing every branch to deploy to production.
- Using an action without a version, or from an unknown author.
- Deploying with `--mode Complete` without a preview, which deletes resources that are not in the template.

### Key terms
- **Workflow**: a GitHub Actions pipeline file.
- **Service connection**: how Azure Pipelines connects to Azure.
- **OIDC / workload identity federation**: signing in with a short-lived token instead of a stored secret.
- **Environment**: a named deployment target that can have approvals and secrets.

## Lesson 5: Approvals and secrets in pipelines

The last two controls are who must approve a deployment and where the secrets live. Get these right and the pipeline is safer than the portal.

### Key ideas
- An **approval** pauses a deployment until a named person or group agrees. In GitHub, add **required reviewers** to an environment. In Azure Pipelines, add an **approval check** to an environment.
- Put the approval before production and keep it separate from the person who wrote the change, so no one approves their own deployment. Both tools allow you to block self-approval.
- Other **checks** can run before a deployment starts: a deployment window, a branch rule (only `main` can deploy to production) and a passing test.
- Secrets that remain, such as an API key for a third-party service, belong in a secret store: **GitHub secrets**, an Azure Pipelines **variable group** linked to **Azure Key Vault** (module 61), or AWS Secrets Manager. Never put them in the YAML.
- The pipeline masks stored secrets in the log, but masking is not perfect. Never `echo` a secret, and do not pass one on a command line.
- Secrets in a PR from a fork are not available by default, which stops a stranger's PR from stealing them. Do not turn that off.
- **Rotate** secrets on a schedule and when someone leaves. With federation there is nothing to rotate, which is another reason to use it.
- Turn on **secret scanning** in the repo to catch a key that was pushed by mistake.

### In practice
- Add the approval to a GitHub environment:
  1. Open the repository and go to Settings, then Environments, then New environment, and name it `production`.
  2. Under Required reviewers, add the change approvers group, and tick Prevent self-review.
  3. Under Deployment branches, choose Selected branches and tags and add `main`.
- Use the environment in the production job so it waits:

```yaml
  deploy-prod:
    needs: deploy-test
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID_PROD }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID_PROD }}
      - run: az deployment group create --resource-group rg-prod --template-file main.bicep --parameters prod.bicepparam
```

- Run one change end to end for the ticket: create a branch, edit the template, open a PR, check the what-if result, get the PR approved, merge, watch the test deployment, approve production, and check the resource in the portal and the run log.
- Check the repository for secrets already pushed, and rotate any that you find.

### Common mistakes
- Letting the author of the change also approve the production deployment.
- Storing a secret in the YAML, in a variable that is not marked secret or in a comment.
- Using the same identity for test and production, so a mistake in test can reach production. Use separate identities with separate roles.
- Adding an approval so slow that people find ways around the pipeline.

### Key terms
- **Approval**: a person's sign-off before a deployment continues.
- **Environment check**: a rule that must pass before a deployment runs.
- **Secret store**: a protected place for credentials, such as GitHub secrets or Key Vault.
- **Rotation**: replacing a secret with a new one on a schedule.

## Lesson 6: OIDC federated login from GitHub Actions

Lesson 5 said the safest secret is one that does not exist. **OpenID Connect (OIDC) federation** is how a pipeline signs in to the cloud without a stored password or key.

### Key ideas
- With a stored secret, the pipeline holds a long-lived credential that can be copied, leaked or forgotten. With OIDC, each run asks GitHub for a short-lived **identity token**, and the cloud exchanges it for a short-lived access token. Nothing long-lived is stored in GitHub.
- The identity token is a signed statement of who is asking. Its **issuer** is `https://token.actions.githubusercontent.com`, and its **subject** (`sub`) names the repository and the context of the run, for example the branch, the environment or a pull request.
- In Microsoft Entra ID you create a **federated credential** on an app registration (or on a user-assigned managed identity). It says: trust tokens from this issuer, with this exact subject and this audience. The audience is `api://AzureADTokenExchange`.
- The subject formats to know are `repo:<owner>/<repo>:environment:<name>`, `repo:<owner>/<repo>:ref:refs/heads/<branch>` and `repo:<owner>/<repo>:pull_request`. A token only works if its subject matches a federated credential exactly, so a fork or another repository cannot borrow the identity.
- The identity is still an ordinary identity. Give it an Azure RBAC role at the smallest scope that works (module 11), such as Contributor on one resource group. Federation removes the secret; it does not remove the need for least privilege.
- Prefer the `environment` subject for production. It ties the sign-in to the environment you protected with required reviewers in lesson 5, so a run cannot get the production identity without passing the approval.
- The workflow must be allowed to request the token. Add `permissions: id-token: write` (and `contents: read` so checkout still works) to the job or workflow.
- The pipeline uses the `azure/login` action with the client ID, tenant ID and subscription ID. These are identifiers, not secrets, so they can be stored as repository or environment **variables**.
- AWS has the same idea. You register GitHub as an OIDC identity provider in IAM and create a role whose trust policy allows `sts:AssumeRoleWithWebIdentity` only when the `sub` claim matches your repository. The `aws-actions/configure-aws-credentials` action then assumes the role.
- Azure Pipelines offers the equivalent with a **workload identity federation** service connection, which also needs no secret.

### In practice
- Create the identity and its federated credential for the production environment. The names are examples:

```bash
APP_ID=$(az ad app create --display-name "gh-deploy-prod" --query appId -o tsv)
az ad sp create --id $APP_ID

az ad app federated-credential create --id $APP_ID --parameters '{
  "name": "gh-prod-environment",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:contoso/infra:environment:production",
  "audiences": ["api://AzureADTokenExchange"]
}'

az role assignment create \
  --assignee $APP_ID \
  --role Contributor \
  --scope /subscriptions/<sub-id>/resourceGroups/rg-prod
```

- Store the client ID, tenant ID and subscription ID as variables on the `production` environment in GitHub.
- Write the job so it can request a token and sign in:

```yaml
  deploy-prod:
    runs-on: ubuntu-latest
    environment: production
    permissions:
      id-token: write
      contents: read
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID_PROD }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID_PROD }}
      - run: az group show --name rg-prod
```

- Run the workflow and read the login step in the log. It should report a successful sign-in without any password. If it fails with a message about no matching federated identity record, compare the subject in the error with the subject on the federated credential, character by character.
- Create a second identity and federated credential for the test environment, with a role on the test resource group only.
- Delete any old client secret and any `AZURE_CREDENTIALS` secret that the pipeline used before, once the federated login works.

### Common mistakes
- Forgetting `permissions: id-token: write`, so the job cannot request a token and the login fails.
- A subject that does not match exactly. A job that uses an environment sends the `environment` subject, not the branch subject, so a credential written for the branch will not match.
- Using one broad identity, such as Owner on the subscription, for every pipeline. If the subject allows it, so does anyone who can run that workflow.
- Leaving the old client secret active after switching, so the secret still works and still needs protecting.

### Key terms
- **OpenID Connect (OIDC)**: a standard in which one system issues a signed token that proves an identity to another.
- **Federated credential**: a rule on an Entra identity that trusts tokens from an outside issuer with a given subject.
- **Subject claim**: the part of the token that says which repository and context is asking.
- **Workload identity federation**: signing a pipeline or workload in to the cloud with a trusted token instead of a stored secret.

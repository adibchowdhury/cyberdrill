# Module 56: Secure CI/CD Pipelines for Infrastructure

A pipeline that deploys infrastructure holds the keys to your cloud. If an attacker or a careless change controls the pipeline, they control everything it can deploy. This module covers how to sign in without stored secrets, put approvals in front of production, split planning from applying, defend against supply-chain attacks, and promote changes through environments.

## Lesson 1: Federated credentials from GitHub Actions to Entra

The old way to let a pipeline into Azure was a service principal with a client secret stored in the pipeline. Secrets leak and expire. Federation removes the secret.

### Key ideas
- **Workload identity federation** lets Entra ID trust tokens issued by another system, such as GitHub. The pipeline proves who it is with a short-lived token and receives an Azure access token. No password is stored anywhere.
- GitHub issues an **OIDC token** to each workflow run when the job has the `id-token: write` permission. The token's issuer is `https://token.actions.githubusercontent.com`.
- In Entra you add a **federated credential** to an app registration (or a user-assigned managed identity). It names the issuer, an **audience** (`api://AzureADTokenExchange`) and a **subject** that decides which workflows are allowed.
- The **subject** is the control. Examples: `repo:contoso/infra:ref:refs/heads/main` (the main branch), `repo:contoso/infra:pull_request` (pull requests), and `repo:contoso/infra:environment:prod` (a named GitHub environment).
- The identity then gets **Azure RBAC roles** at the smallest scope that works, for example Contributor on one resource group, not on the subscription.
- Use **separate identities** for planning (read-only) and applying (write).
- AWS does the same with an **IAM OIDC identity provider** and an IAM role whose trust policy allows `sts:AssumeRoleWithWebIdentity` for specific repositories.
- The client ID, tenant ID and subscription ID are identifiers, not secrets.

### In practice
- Create a federated credential for the production environment. Save this as `credential.json`:

```json
{
  "name": "github-prod",
  "issuer": "https://token.actions.githubusercontent.com",
  "subject": "repo:contoso/infra:environment:prod",
  "audiences": ["api://AzureADTokenExchange"]
}
```

```bash
az ad app federated-credential create \
  --id <APP_OBJECT_ID> \
  --parameters credential.json
```

- Give the app permission at a narrow scope:

```bash
az role assignment create \
  --assignee <APP_CLIENT_ID> \
  --role Contributor \
  --scope /subscriptions/<SUBSCRIPTION_ID>/resourceGroups/rg-app-prod
```

- Use it in a workflow:

```yaml
permissions:
  id-token: write
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: prod
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.AZURE_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
```

- If sign-in fails with an error about no matching federated identity record, the subject in Entra does not exactly match what the workflow sent. Subjects are case-sensitive and must match character for character.

### Common mistakes
- Keeping a client secret "just in case" after moving to federation.
- Using a broad subject, such as every branch, for a credential that can write to production.
- Granting Owner or Contributor at subscription scope because it is quicker.
- Forgetting `id-token: write`, so no OIDC token is issued.

### Key terms
- **Workload identity federation**: trusting another system's tokens in place of stored secrets.
- **OIDC token**: a signed, short-lived proof of identity issued to a workflow run.
- **Federated credential**: the Entra setting that says which issuer, audience and subject to trust.
- **Subject claim**: the part of the token that says which repository, branch or environment is signing in.
- **Audience**: who the token is meant for.

## Lesson 2: Environments, approvals and protected branches

Good access controls are wasted if anyone can push code straight to production. Approvals and branch rules put people between a change and the cloud.

### Key ideas
- A **protected branch** (GitHub branch protection or rulesets) enforces rules on `main`: changes arrive only by pull request, a set number of approvals, passing status checks, and no force-push or deletion.
- **CODEOWNERS** names who must review which files, for example the network team for `network/`.
- A GitHub **environment** such as `prod` can require **reviewers**, wait for a timer, and limit which branches may deploy to it. A job that targets the environment pauses until approved.
- **Environment variables and secrets** belong to one environment, so the production identity is only visible to production jobs.
- The OIDC subject can include the environment name (`environment:prod`). Entra then refuses production sign-in from any job that did not pass the approval gate. This links the two controls.
- Avoid **self-approval**: the person who wrote a change should not be the only one who approves its deployment. GitHub has a setting to prevent it.
- Azure DevOps has the same idea: branch policies, and **environments with approvals and checks**.
- Some of these features depend on your plan and repository type. Check what your plan includes.

### In practice
- A workflow job that waits for approval:

```yaml
jobs:
  apply-prod:
    runs-on: ubuntu-latest
    environment: prod    # pauses here until a reviewer approves
    steps:
      - run: echo "Approved. Applying to production."
```

- A sensible `main` branch rule set:
  - Require a pull request with at least one approval from someone other than the author.
  - Require the validate and plan checks to pass.
  - Dismiss stale approvals when new commits are pushed.
  - Block force pushes and deletion.
  - Include administrators, so the rule has no quiet bypass.
- Set `prod` to require two reviewers from the platform team, and allow deployment only from `main`.
- Use the audit log to see who approved which deployment.

### Common mistakes
- Protecting `main` but letting administrators bypass every rule.
- Creating an environment with no required reviewers, so it is only a label.
- Allowing the same single person to write, approve and deploy.
- Granting the production identity to the whole repository instead of the `prod` environment only.
- Slow approvals that teach people to approve without reading.

### Key terms
- **Branch protection**: rules that control how changes reach a branch.
- **CODEOWNERS**: a file naming the reviewers required for parts of a repository.
- **Environment**: a named deployment target with its own rules and secrets.
- **Required reviewer**: a person who must approve before a job runs.
- **Separation of duties**: splitting a sensitive process so no one person can do it all.

## Lesson 3: Plan on pull request and apply on merge

The safest common pattern shows everyone what will change before it happens, and then applies exactly what was reviewed.

### Key ideas
- On a **pull request**, the pipeline runs checks and a **plan** (or Bicep what-if) and shows the result to reviewers.
- On **merge to main**, the pipeline applies the change, usually after an environment approval.
- The two jobs use **different identities**. The plan identity is read-only (Reader on the subscription and read access to the state). Only the apply identity can write. A pull request from a branch therefore cannot change anything.
- Apply the **saved plan**, not a fresh one. If the world changed between review and merge, a new plan could do something nobody reviewed. Terraform refuses to apply a saved plan if the state has changed since it was made.
- Use a **concurrency group** so two applies to the same environment never run at the same time. Terraform's state lock is the last line of defence.
- Pull requests from **forks** do not receive secrets or OIDC access by default. Avoid the `pull_request_target` trigger for running untrusted code with secrets.
- Post the plan as a **pull request comment** or a job summary so reviewers read it where they are already looking.

### In practice
- A simplified workflow in two jobs:

```yaml
name: infra
on:
  pull_request:
    paths: ['infra/**']
  push:
    branches: [main]
    paths: ['infra/**']

permissions:
  id-token: write
  contents: read
  pull-requests: write

concurrency:
  group: infra-prod
  cancel-in-progress: false

jobs:
  plan:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.PLAN_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      - run: terraform -chdir=infra init
      - run: terraform -chdir=infra plan -out=tfplan -no-color

  apply:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: prod
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: ${{ vars.APPLY_CLIENT_ID }}
          tenant-id: ${{ vars.AZURE_TENANT_ID }}
          subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
      - run: terraform -chdir=infra init
      - run: terraform -chdir=infra apply -auto-approve
```

- This simplified apply job plans again on merge. A stricter design saves the plan from the pull request as an artifact and applies that exact file.
- The plan identity uses a federated credential with the `pull_request` subject. The apply identity uses `environment:prod`.

### Common mistakes
- Using one powerful identity for both pull requests and apply.
- Applying on every push to every branch.
- Reviewing the code but never the plan.
- Letting two pipelines apply the same state at once.
- Printing plan output that includes secret values into a public log.

### Key terms
- **Plan on pull request**: running a preview so reviewers see the change before merge.
- **Apply on merge**: deploying only after the change is approved and merged.
- **Saved plan**: a plan file that is applied exactly as reviewed.
- **Concurrency group**: a setting that makes runs wait for each other.
- **Least privilege**: giving an identity only the access it needs.

## Lesson 4: Pipeline supply-chain risks

A pipeline runs code written by other people: actions, scripts, modules and providers. Any of them can be a way in.

### Key ideas
- A **supply-chain attack** compromises something you depend on, so the attacker's code runs in your pipeline with your access.
- **Third-party actions** are code. Referencing `@v4` or `@main` follows a tag or branch that a maintainer, or an attacker who takes over the account, can move. Pin to a **full commit SHA** for actions you do not own. A real example: in March 2025 a widely used action was modified to print secrets from workflow logs, which affected repositories that referenced it by a movable tag.
- **Dependabot** or similar tools can propose SHA updates so pinning does not mean falling behind.
- **Script injection**: putting untrusted text, such as a pull request title, straight into a `run:` command lets the author run commands. Pass such values through an environment variable instead.
- Set the default `GITHUB_TOKEN` to **read-only** and grant more per job.
- **Self-hosted runners** keep state between jobs and sit inside your network. Do not use them on public repositories. Prefer ephemeral runners.
- **Terraform and Bicep** have their own supply chain: providers and modules. Commit the **dependency lock file** `.terraform.lock.hcl`, pin module versions and review upgrades.
- Treat the **state file** and pipeline logs as sensitive. Mask secrets, and never echo them.
- Keep an inventory so you can find every pipeline that used a compromised component.

### In practice
- Pin an action to a commit and note the version for humans:

```yaml
- uses: actions/checkout@<FULL_COMMIT_SHA>  # v4.x.y
```

- Avoid injection by passing the value as an environment variable:

```yaml
# Unsafe: the title becomes part of the shell script
- run: echo "${{ github.event.pull_request.title }}"

# Safer: the shell treats it as plain data
- run: echo "$PR_TITLE"
  env:
    PR_TITLE: ${{ github.event.pull_request.title }}
```

- Set minimal workflow permissions at the top of every workflow:

```yaml
permissions:
  contents: read
```

- Lock provider versions and commit the lock file:

```bash
terraform init -upgrade
git add .terraform.lock.hcl
```

- Review who can edit workflow files. Use CODEOWNERS so a change to `.github/workflows/` needs the platform team's approval.

### Common mistakes
- Trusting an action because it is popular.
- Granting `write-all` token permissions by default.
- Putting a pull request title, branch name or issue text straight into a script.
- Running untrusted pull requests on a persistent self-hosted runner.
- Ignoring Dependabot pull requests for months.

### Key terms
- **Supply-chain attack**: an attack through software or services you depend on.
- **Commit SHA pinning**: referencing a dependency by an unchangeable commit hash.
- **Script injection**: untrusted text being run as commands.
- **Ephemeral runner**: a runner created fresh for one job and then destroyed.
- **Lock file**: a record of exact dependency versions and checksums.

## Lesson 5: Promoting changes across dev, test and prod

Changes should earn their way to production. The same tested code moves forward through environments and only the settings change.

### Key ideas
- **Build once, promote the same change.** The code or module version tested in `dev` is the one that reaches `prod`. If you rebuild for each stage, you are not testing what you ship.
- Environments differ in **parameters**, not code: a `dev.tfvars` or `main.dev.bicepparam` file per environment holds names, sizes and counts.
- Give each environment its own **subscription or resource group, state file and identity**. A mistake in `dev` should not be able to touch `prod`.
- Promote in order: **dev** (automatic), **test** (automatic checks plus integration tests), **prod** (approval gate).
- Avoid a **branch per environment**. Branches drift apart and merges become risky. Use one branch and a set of deployment stages.
- Use the same **module versions** everywhere, and promote a new module version through the stages the same way.
- Make `prod` safer, not different: more approvals, stricter deny settings, and a what-if or plan review before apply.
- **Rollback** usually means reverting the change in Git and deploying again. For stateful resources, a revert may not undo data changes, so plan backups first.
- Run a **smoke test** after each stage, for example checking an endpoint responds, before moving on.

### In practice
- One template, three parameter files:

```text
infra/
  main.bicep
  parameters/
    dev.bicepparam
    test.bicepparam
    prod.bicepparam
```

- Parameters differ, the template does not:

```bicep
// prod.bicepparam
using '../main.bicep'

param environment = 'prod'
param vmSize = 'Standard_D4s_v5'
param instanceCount = 3
```

- Deploy the same template to each environment with its own parameters:

```bash
az deployment group create \
  --resource-group rg-app-dev \
  --template-file infra/main.bicep \
  --parameters infra/parameters/dev.bicepparam
```

- A pipeline with three stages (dev, test, prod) where `prod` uses a GitHub environment with required reviewers and its own federated identity.
- After a failed production apply, revert the commit, let the pipeline run again, and write down in the post-incident review why the earlier stages did not catch it.

### Common mistakes
- A `prod` configuration that has never been exercised in a lower environment.
- Testing a change in `dev`, then editing it before it reaches `prod`.
- Using one identity or one state file across all environments.
- Skipping `test` because "it is a small change".
- Making `dev` so different from `prod` that its results mean nothing.

### Key terms
- **Promotion**: moving the same tested change to the next environment.
- **Parameter file**: settings that differ per environment.
- **Deployment stage**: one step in a pipeline that targets one environment.
- **Smoke test**: a quick check that the deployment basically works.
- **Rollback**: returning to a previous known-good version.

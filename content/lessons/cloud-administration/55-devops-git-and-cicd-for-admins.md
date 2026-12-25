# Module 55: Git and CI/CD for Cloud Administrators

Templates and scripts (modules 51 to 54) are only as safe as the way they reach the cloud. If an administrator edits production in the portal, nobody can tell what changed or why. The fix is to keep everything in Git and let a pipeline do the deployment, with a person approving the risky steps. This module covers Git, branches and pull requests, what a pipeline is, GitHub Actions and Azure Pipelines, and approvals and secrets.

## Lesson 1: Version control with Git

Imagine the template that creates your company's production network is a single file on a shared drive. On Monday a colleague edits it, on Tuesday you edit your own copy, and on Wednesday the network behaves differently and nobody can say who changed what or why. Git is the tool that prevents this. It records every change to a set of files, who made it, when, and the reason they gave. This lesson teaches how Git stores that history, the handful of commands you use every day, and what must never go into it. By the end you can start a repository, save a change, share it and read back the history.

### The problem Git solves

Infrastructure is now written as files: Bicep or Terraform templates, scripts, pipeline definitions (modules 51 to 54). Files change, and several people change them. Copying the file to `main-final-v2-REAL.bicep` does not scale, and it does not tell you which lines differ between two versions or who made the difference.

Git is a **version control system**. It keeps a complete history of a folder, so you can see every earlier state of every file, compare any two states, and return to an old one. It also lets several people work on the same files at the same time and combine their work. Git is free, runs on your own computer, and is the standard tool for this job; GitHub and Azure Repos are services that host a shared copy.

### Repositories and commits

A **repository**, usually shortened to repo, is a folder that Git tracks together with its history. The history is stored in a hidden `.git` folder inside it. Delete that folder and you still have your files, but no history.

The unit of history is the **commit**: a saved snapshot of the tracked files at one moment, with a message, an author and a time. Each commit also points to the commit before it, so the history is a chain you can walk backwards. A commit is identified by a long hexadecimal ID such as `3f9c2ab`, and you can usually use just the first seven characters.

Saving a change takes two steps, and the middle step surprises beginners. You edit files in your **working folder**. You then choose which edits belong in the next commit by adding them to the **staging area** with `git add`. Finally `git commit` stores whatever is staged. The staging area exists so that one editing session can become several clean commits. If you changed a network template and, separately, fixed a typo in a README, you stage and commit them one after the other, each with its own message.

The message matters more than people expect. In six months, someone will run `git log` to understand why a firewall rule exists. "fix" tells them nothing. "Allow HTTPS from the load balancer subnet (CHG-3048)" tells them what changed, and the ticket number tells them where to read the reasoning.

### Working on your own computer, then sharing

Git is **distributed**: your computer holds the whole history, not a thin window onto a server. You can commit on a train with no network. Sharing is a separate step that you do on purpose.

The shared copy lives on a **remote**, a repository hosted on GitHub, Azure Repos or a similar service. By convention the remote you cloned from is named `origin`. Three commands connect your copy to the remote. `git clone` makes a full local copy of a remote repository, history included. `git push` sends your new commits to the remote. `git pull` fetches commits other people pushed and brings them into your copy.

Suppose you join the team that manages `contoso/infra`. You clone it once, edit `main.bicep`, stage and commit the change, and push. A colleague then runs `git pull` and has your commit, with your message and your name on it. That name comes from two settings you make once on each computer, `user.name` and `user.email`.

### What belongs in the repository, and what never does

Put in the repository everything someone needs to rebuild and understand the environment: templates, Terraform and Bicep files, scripts, pipeline files and documentation. The rule of thumb is that it should be text that humans write.

Keep out anything secret or generated. Passwords, access keys and tokens must not be committed. Terraform state files (module 52) can contain secret values in plain text, and they are the tool's working data, not something to edit by hand. Large binary files make the repository slow for everyone.

A file named `.gitignore` lists the patterns Git should never track, such as `*.tfstate` or `.env`. It prevents accidents, but it only works for files Git has not tracked yet.

The reason for the strictness is that Git history is permanent. If you commit an access key and delete it in the next commit, the key is still in the earlier commit, and anyone who cloned the repository has it. Treat a committed secret as leaked: revoke it at the provider, create a new one, and then clean up. Hosting services offer **secret scanning** that warns when a known key format is pushed, which is worth switching on.

One last point of scope. Git records what you meant to deploy, not what is running. If someone changes a resource in the portal, Git does not know. Git is therefore not a backup of production, and later lessons show how pipelines keep the two in step.

### Reading history

Writing history is only half the value. `git log --oneline` lists commits, one line each, newest first. `git diff` shows the changes you have not committed yet, line by line, with `-` for removed lines and `+` for added ones. `git show` displays one commit in full. When an outage starts at 14:10, the first useful question is "what changed at 14:00?", and these commands answer it in seconds. If the change turns out to be wrong, you can also see which commit introduced it, and a colleague can write a new commit that reverses it, leaving the full story in the history instead of hiding it.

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

### Key ideas

- Git keeps the complete history of a folder of files: every change, who made it and why.
- The working folder holds your edits, the staging area holds the edits chosen for the next commit, and a commit stores them with a message.
- Your computer has the whole history. You share it with `push` and receive other people's work with `pull`; `clone` makes the first copy.
- Commit messages should explain why a change was made, so a colleague can understand it months later.
- Templates, scripts, pipeline files and documentation belong in the repository. Secrets, state files and large binaries do not.
- History is permanent, so a committed secret has to be revoked and replaced.
- Git records what you intended to deploy, not what is actually running in the cloud.

### Key terms
- **Repository**: a folder tracked by Git, with its history.
- **Commit**: a saved snapshot of changes with a message.
- **Remote**: the shared copy of a repository.
- **Clone, push, pull**: copy a repo, share your commits, and fetch the others' commits.

## Lesson 2: Branches and pull requests

Lesson 1 gave every change a record. That record helps afterwards, but it does not stop a mistake from reaching production in the first place. Branches and pull requests do. They let you work on a change in isolation, then ask a colleague to read it before it becomes part of the shared, deployed code. By the end of this lesson you can describe how a change travels from your keyboard to `main`, what a reviewer should look at, and what to do when two people edit the same lines.

### Why nobody edits main directly

Every repository has a default branch, usually called `main`. For infrastructure code the rule is simple: `main` always describes what should be running in production, so it must always be in a state you would be willing to deploy. If you commit a half-finished edit directly to `main`, then for as long as it is broken, anything that deploys from `main` deploys the breakage.

A **branch** solves this. It is an independent line of commits that starts from some point in `main`. Commits you make on a branch do not affect `main`, and `main` can move on without disturbing your branch. Creating a branch is cheap in Git, so you create one for every change, however small.

### The life of a change

Follow one ticket. Change request CHG-3048 asks you to allow HTTPS from the load balancer subnet to the web servers. You start from an up-to-date `main`, create a branch with a name that mentions the ticket, edit the network template, commit, and push the branch to the remote. Nothing in production has changed.

Next you open a **pull request**, often shortened to PR. It is a request on the hosting service that says "please merge my branch into `main`". Azure Repos uses the same name. The page shows the **diff**, which is the exact lines added, changed or removed compared with `main`, together with your description. A colleague reads the diff, comments on specific lines, asks questions, and finally approves or asks for changes. If they ask for changes you commit to the same branch and the pull request updates itself.

When it is approved and the automatic checks pass (lesson 3), you merge. Your commits become part of `main`. Then you update your own copy and delete the finished branch.

Two things make this useful beyond the review itself. The discussion is kept with the change, so later you can read why a decision was taken. And the list of merged pull requests is a reliable answer to "who changed production, and when?", which auditors and incident reviews ask constantly.

### Branch protection makes the rule real

A convention that people can break by accident is weak. **Branch protection** turns it into a rule the service enforces. On GitHub it is called a branch protection rule or ruleset, and in Azure Repos it is a branch policy. For `main` you typically require a pull request before merging, at least one approval, and passing checks. You can also stop people from pushing directly or force-pushing. Administrators should be subject to the rule too, otherwise the one person with the most access is the one who skips review.

### Reviewing well and writing reviewable changes

Review quality depends mostly on size. A pull request that changes 20 lines gets read. One that changes 2,000 gets "looks fine", because nobody can hold it in their head. So keep a branch to one purpose and merge it within days, not weeks.

A good description says what changed, why, and how you tested it, and links the ticket. For infrastructure that usually means pasting the preview from a what-if or plan (lesson 3), because it shows the effect on real resources and not just on text. A reviewer should ask: does this do what the ticket says, is anything being deleted or opened to the internet, and is a secret hiding in the diff?

### Merge conflicts

Sometimes two branches change the same lines. Git cannot decide which version is right, so it stops and marks both versions in the file between `<<<<<<<`, `=======` and `>>>>>>>` lines. This is a **merge conflict**. It is not an error in the usual sense. You open the file, decide what the final text should be, remove the markers, and commit. When the choice is not obvious, ask the person who wrote the other side, because picking one version silently can undo their work. Short-lived branches mean fewer conflicts, which is another reason to keep them small.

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

### Key ideas

- `main` should always be deployable, so changes are made on a branch and never directly on `main`.
- A pull request asks to merge a branch, shows the diff, and keeps the review discussion with the change.
- Branch protection (a branch policy in Azure Repos) makes the pull request and approval requirements enforced rules.
- Small, short-lived branches get real reviews and fewer conflicts.
- A good description says what, why and how it was tested, and links the ticket, for example CHG-3048.
- A merge conflict means two branches changed the same lines; a person decides what the result should be.
- The merged pull requests are the record of who changed production and when.

### Key terms
- **Branch**: a separate line of work in a repo.
- **Pull request**: a request to merge a branch, with review.
- **Diff**: the lines that were added, changed or removed.
- **Branch protection**: rules that control what can merge into a branch.

## Lesson 3: What a pipeline is

A reviewed pull request is better than an unreviewed edit, but people still make mistakes when they deploy by hand: they run the wrong file, target the wrong subscription, or forget a step. A pipeline removes that variation. It is a set of automatic steps that runs when something happens in the repository, such as a pull request being opened or a merge to `main`. By the end of this lesson you can explain what CI and CD mean, name the parts of a pipeline, describe what a good infrastructure pipeline checks, and explain why a pipeline is also a security control.

### From manual steps to a pipeline

Think of how you would deploy a Bicep template by hand. You check the file is valid, preview what it will do, sign in to Azure, choose the resource group and run the deployment, then confirm it worked. A pipeline is that same checklist written down as a file in the repository, and executed by a machine each time.

The idea is usually summarised as CI/CD. **Continuous integration (CI)** means every change is built and checked automatically as soon as it is proposed, so problems show up on the pull request and not in production. **Continuous delivery or deployment (CD)** means a change that passed the checks is released to an environment by automation. Delivery usually stops for a person's approval before production, and deployment goes all the way automatically; most infrastructure teams stop for approval.

Because the pipeline is a file in the repo, usually YAML, it is reviewed through pull requests and versioned like everything else. Nobody can quietly change how production is deployed.

### The parts of a pipeline

Pipeline tools share a vocabulary. A **trigger** is the event that starts a run: a push, a pull request, a schedule, or a manual start. A **step** is one action, either a shell command or a reusable task. A **job** is a group of steps that run on the same machine. A **stage** groups jobs, and stages normally run in order, such as validate, deploy to test, deploy to production. The machine that carries out a job is a **runner** (GitHub's word) or an **agent** (Azure Pipelines' word). It may be hosted by the provider or one you run yourself.

Each run also produces a **log**: who or what started it, which commit it used, every command and its output, and the result. That log is part of your audit trail.

### What an infrastructure pipeline checks

The first checks are cheap. A format check confirms the files follow a standard layout. A syntax check, such as `bicep build` or `terraform validate`, catches errors without touching the cloud. A linter flags risky patterns, and a security scanner can flag things like a storage account that allows public access.

The most valuable check is the **preview**. `az deployment group what-if` shows what a Bicep or ARM deployment would create, change or delete without doing it, and `terraform plan` does the same for Terraform. A reviewer reads the preview in the log and can see "delete" next to a database before it happens, not after.

Deployment itself then follows a pattern. Deploy to a test environment, run a quick smoke test such as checking that the resource exists, then deploy to production after approval. The same template goes to each environment with different parameter values (module 51), so what you tested is what you release. For Terraform, the careful form is to save the plan from the validate stage and apply exactly that plan later, so nothing changes between what was reviewed and what is applied.

### Why the pipeline is a security control

The biggest benefit is not speed but control over who can change production. If the pipeline is the only way to deploy, then people no longer need write access to production resources. You give humans read access and give the pipeline's own identity the write access. Every change then arrives through a reviewed pull request and a logged run, so the history in Git and the logs really are a complete record. If people keep standing write access, they can bypass the pipeline in the portal, and the trail has holes.

Emergencies do happen: an outage at night cannot wait for a review cycle. Plan a **break-glass** process in advance. It is a separate, tightly controlled way to get write access, with its own approval and a record of its use, followed by fixing the code so Git matches reality again. Without one, people invent unofficial shortcuts.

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

### Key ideas

- A pipeline is the deployment checklist written as a file and run automatically by a machine.
- CI checks every change as it is proposed; CD releases a checked change to an environment by automation.
- A pipeline has triggers, stages, jobs and steps, and its jobs run on a runner or agent.
- Typical checks are format, syntax (`bicep build`, `terraform validate`), lint, security scan and a preview (`what-if`, `terraform plan`).
- Typical flow: deploy to test, smoke test, then deploy to production after approval, with the same code and different parameters.
- When only the pipeline can write to production, the Git history and run logs become a trustworthy audit trail.
- A break-glass process covers emergencies with approval and a record, and the code is fixed afterwards.

### Key terms
- **Pipeline**: automatic steps run for a change.
- **CI / CD**: building and checking every change, and releasing it by automation.
- **Runner / agent**: the machine that runs the steps.
- **Stage and job**: groups of steps, run in order or in parallel.

## Lesson 4: GitHub Actions and Azure Pipelines

Lesson 3 described a pipeline in general terms. In practice you will write one in a specific tool, and for Azure work the two you will meet most are GitHub Actions and Azure Pipelines. They use different words for the same ideas, so learning one makes the other easy. This lesson shows how each is laid out, how a pipeline proves its identity to Azure without a stored password, and the habits that keep a pipeline from becoming a security hole.

### GitHub Actions: workflows in the repository

In GitHub Actions a pipeline is called a **workflow**, and it is a YAML file in the `.github/workflows/` folder. Three keys do most of the work. `on:` lists the triggers, for example a pull request that changes `.bicep` files, or a push to `main`. `jobs:` defines the jobs, and each job names the runner it needs, such as `ubuntu-latest`. Inside a job, `steps:` lists what runs. A step either runs a shell command with `run:` or uses a reusable packaged **action** with `uses:`. For instance `actions/checkout` copies your repository onto the runner, and `azure/login` signs in to Azure.

Jobs run in parallel unless you order them with `needs:`. In the example under "In practice", `deploy-test` needs `validate`, so it only starts if the validation job succeeded.

### Azure Pipelines: the same idea, different words

Azure Pipelines is part of Azure DevOps. Its YAML file is often `azure-pipelines.yml`, with `trigger:`, `stages:`, `jobs:` and `steps:`. A step can be a script or a **task**, such as `AzureCLI@2`, which runs Azure CLI commands. Where GitHub talks about runners, Azure Pipelines has agents, chosen with `pool:`. Microsoft-hosted agents are fresh virtual machines for each run, which is convenient because nothing is left over from a previous job. The example under "In practice" asks for an `ubuntu-latest` image, which has the Azure CLI installed. To reach Azure it uses a **service connection**, a saved and permissioned link to a subscription.

### How a pipeline signs in to Azure

A pipeline runs without a person, so it needs an identity of its own. The old way was to create a service principal, generate a client secret (effectively a password) and store it as a secret in the pipeline. That works, but the secret is long-lived, it expires at an inconvenient moment, and if it leaks, whoever has it can act as the pipeline.

The better way is **workload identity federation**, using OpenID Connect (OIDC). Instead of holding a password, the pipeline asks its platform for a short-lived token that states who is asking, such as "this workflow in this repository, running for this environment". Azure has been told in advance to trust tokens like that, and exchanges the token for access. Nothing long-lived is stored. You set it up by creating an app registration or managed identity, adding a **federated credential** that names your repository and the kind of run it accepts, and giving that identity a role on the target resource group (module 11). Lesson 6 walks through it step by step.

AWS offers the same pattern: a workflow assumes an IAM role through OIDC, using the `aws-actions/configure-aws-credentials` action, so no access keys are stored.

Whichever method you use, give the identity only the access the pipeline needs, and scope it to the resource group it deploys to, not the whole subscription. A pipeline identity with Owner on the subscription turns a stolen pull request into a full compromise.

It also helps to give the identity a name that says what it is for, such as `gh-deploy-prod`, so that someone reading the role assignments in the portal a year later knows which pipeline it belongs to and can tell whether it is still needed.

The diagram shows how code moves from a commit through the pipeline to the cloud. Follow how the same definition is deployed and how a difference between the repository and the live environment shows up as drift.

{{visual:iac-pipeline-drift}}

### Environments and trusting what you run

Both tools have **environments**, named targets such as `test` and `production`. An environment is where you attach approvals (lesson 5), restrict which branches can deploy, and keep the secrets and variables that belong to that target. Using a separate environment for production means a rule you add there cannot be forgotten in a job.

Finally, remember that the actions and tasks a pipeline uses run with the pipeline's access. If an author changes an action maliciously, every pipeline that pulls its latest version runs the new code. Pin actions to a specific version, preferably a full commit hash for third-party ones, prefer actions from the platform provider, and read others before adopting them.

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
      - uses: actions/checkout@v7
      - uses: azure/login@v3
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
      - uses: actions/checkout@v7
      - uses: azure/login@v3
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

- The `AZURE_CLIENT_ID`, tenant and subscription IDs are identifiers, not secrets, so they can be variables. There is no password anywhere. The login action masks the client ID in logs by default, so it may show as asterisks.

### Common mistakes
- Using a stored client secret instead of federation, then forgetting that it expires.
- A federated credential that is too broad, such as allowing every branch to deploy to production.
- Using an action without a version, or from an unknown author.
- Deploying with `--mode Complete` without a preview, which deletes resources that are not in the template.

### Key ideas

- A GitHub Actions workflow is a YAML file in `.github/workflows/` with `on:`, `jobs:` and `steps:`; a step uses `run:` for commands or `uses:` for an action.
- Azure Pipelines uses `trigger:`, `stages:`, `jobs:` and `steps:`, runs on an agent from a `pool:`, and reaches Azure through a service connection.
- A pipeline needs its own identity. Workload identity federation (OIDC) uses short-lived tokens, so no secret is stored or rotated.
- A federated credential names the repository and the type of run it trusts, and the identity gets a role on the resource group (module 11).
- AWS workflows assume an IAM role through OIDC.
- Give the pipeline identity the least privilege, scoped to the resource group.
- Environments such as `test` and `production` hold approvals, branch limits, secrets and variables.
- Pin the actions and tasks you use, because they run with your pipeline's access.

### Key terms
- **Workflow**: a GitHub Actions pipeline file.
- **Service connection**: how Azure Pipelines connects to Azure.
- **OIDC / workload identity federation**: signing in with a short-lived token instead of a stored secret.
- **Environment**: a named deployment target that can have approvals and secrets.

## Lesson 5: Approvals and secrets in pipelines

A pipeline that deploys to production automatically is only as safe as the rules around it. Two controls matter most: who must say yes before a deployment goes ahead, and where the remaining secrets are kept. Get both right and a pipeline is safer than someone clicking in the portal. By the end of this lesson you can set up an approval for a production environment, explain why the author of a change should not approve it, and choose the right place for a secret.

### Approvals: a person says yes before production

An **approval** pauses a deployment at a defined point until a named person or group agrees. Consider the ticket from lesson 2. The change passed its checks and was deployed to test. The pipeline now reaches the production job and stops, showing a notification. A change approver looks at the what-if output and the test result, then approves or rejects. Only after approval does the job run.

In GitHub you attach this to an **environment** by adding **required reviewers**; you can list up to six people or teams, and one of them is enough. In Azure Pipelines you add an **approval check** to the environment. The approval belongs on the environment, not in the YAML of one job, because a rule attached to the environment applies to every job that targets it.

Two settings make the approval meaningful. The first is to stop self-approval. If the person who wrote the change can also approve its production deployment, the control is a formality. GitHub has a "Prevent self-review" option and Azure Pipelines approval checks have a setting that controls whether approvers may approve their own runs. The second is to limit which branches can deploy. A branch rule on the environment means only `main`, after a reviewed pull request, can reach production, so someone cannot push an unreviewed branch and approve it themselves.

Other checks run before a deployment too: a deployment window that blocks Friday evening releases, a wait timer, or a requirement that a test passed. Use them in proportion. An approval so slow or so frequent that people look for ways around the pipeline weakens security rather than adding to it.

### Where secrets live

Some secrets cannot be avoided, such as an API key for a third-party monitoring service. Where you put them decides whether they stay secret.

Never write a secret in the YAML file, a comment, or an ordinary variable. The file is in Git, and Git history is permanent (lesson 1). Instead use a secret store. GitHub has **secrets**, stored encrypted and available to workflows at run time, either on the repository or, better, on an environment. Azure Pipelines can link a **variable group** to Azure Key Vault (module 61), so the pipeline reads the value from the vault when it runs. AWS Secrets Manager plays the same role on AWS.

Environment secrets are particularly useful, because they are released to a job only after the environment's protection rules, such as required reviewers, have passed. A job that is waiting for approval cannot read the production key.

### Protecting secrets while the pipeline runs

Pipeline platforms mask known secret values in logs, replacing them with asterisks. Masking is a safety net, not a guarantee, because a transformed value, such as the same secret encoded or split up, is not recognised. So never print a secret with `echo`, and avoid passing one as a command-line argument, which can show up in process lists and logs. Pass it through an environment variable instead.

Another risk is a pull request from a fork, which is a copy of your repository owned by someone else. By default GitHub does not pass secrets, apart from the read-limited `GITHUB_TOKEN`, to workflows triggered from a fork, which stops a stranger from submitting a workflow that prints your keys. Leave that default in place.

### Rotating and scanning

Secrets that remain should be **rotated**, meaning replaced by a new value, on a schedule and whenever someone with access leaves. This is a strong argument for the federation from lesson 4: a pipeline with OIDC has no secret to rotate or leak. Turn on secret scanning in the repository as well. It detects known key formats if one is pushed by mistake, so you can revoke it quickly.

Finally, use separate identities for test and production, each with a role only on its own resource group. If one identity serves both, a mistake or compromise in test can reach production, and the approval on production no longer protects it.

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
      - uses: actions/checkout@v7
      - uses: azure/login@v3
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

### Key ideas

- An approval pauses a deployment until a named person or group agrees. In GitHub use required reviewers on an environment; in Azure Pipelines use an approval check.
- The author of a change should not approve its production deployment, so block self-approval.
- Restrict production deployments to the `main` branch, and add other checks such as a deployment window only where they are worth the delay.
- Secrets belong in a secret store (GitHub secrets, a variable group linked to Key Vault, AWS Secrets Manager), never in the YAML.
- Masking in logs is not perfect: do not print secrets or pass them on command lines.
- Secrets, except `GITHUB_TOKEN`, are not given to workflows from forks by default; keep it that way.
- Rotate remaining secrets, turn on secret scanning, and prefer federation so there is nothing to rotate.
- Use separate identities for test and production.

### Key terms
- **Approval**: a person's sign-off before a deployment continues.
- **Environment check**: a rule that must pass before a deployment runs.
- **Secret store**: a protected place for credentials, such as GitHub secrets or Key Vault.
- **Rotation**: replacing a secret with a new one on a schedule.

## Lesson 6: OIDC federated login from GitHub Actions

Lesson 5 said the safest secret is one that does not exist. OpenID Connect federation is how a GitHub Actions workflow signs in to Azure with no stored password or key. By the end of this lesson you can explain what happens when the workflow logs in, build the identity and its federated credential, write the workflow that uses it, and read the usual error when the subject does not match.

### The problem with a stored credential

Suppose your workflow signs in with a client secret stored in GitHub. That secret is a password for the pipeline's identity. It lasts for months, it can be copied by anyone who can read it, it is easy to forget in a former employee's notes, and when it expires the deployment fails at the worst time. Replacing it means touching every place it is stored.

Federation changes the question. Instead of "does the caller know the password?", Azure asks "did a system I trust vouch for this caller, right now?" The trusted system is GitHub, and what it provides is a short-lived signed token.

### What happens during a login

Follow the steps. When a job starts and asks for it, GitHub's token service issues an **identity token** to that job, a small signed document. Its **issuer** is `https://token.actions.githubusercontent.com`. Its **subject**, written `sub`, says exactly who is asking, for example `repo:contoso/infra:environment:production`: this repository, running a job that targets the `production` environment. The job's `azure/login` action sends the token to Microsoft Entra ID.

Entra checks the signature, then looks for a **federated credential** on the identity you named that matches the token's issuer, subject and audience. The audience is `api://AzureADTokenExchange`. If all three match, Entra returns an ordinary short-lived Azure access token, and the rest of the job uses it like any signed-in session. When the job ends the token is worthless. GitHub holds nothing long-lived.

The match on the subject is exact. That is the security property: a different repository, a fork, or a job for another environment sends a different subject, so it cannot borrow the identity.

### Choosing the subject

The subject depends on how the job runs. A job that targets an environment sends `repo:<owner>/<repo>:environment:<name>`. A job on a branch without an environment sends `repo:<owner>/<repo>:ref:refs/heads/<branch>`. A pull-request run sends `repo:<owner>/<repo>:pull_request`.

For production, prefer the `environment` subject. It connects the sign-in to the environment you protected in lesson 5 with required reviewers and a branch rule, so a run cannot obtain the production identity without passing the approval. Note that once a job names an environment, GitHub sends the environment subject, not the branch one, so a credential written for the branch will not match.

### The identity still needs least privilege

Federation removes the secret, but not the need to limit what the identity can do. After creating the app registration and its service principal, assign an Azure role at the smallest scope that works (module 11), such as Contributor on `rg-prod` only. If the identity has Owner on the subscription, then anyone who can run that workflow has it. Create a separate identity, with its own federated credential, for the test environment, scoped to the test resource group. Keeping the two apart means a mistake in a test run can never touch production.

### Writing the workflow

Two things must be present in the job. First, the permission `id-token: write`, which lets the job request an identity token; without it the login fails. Because setting `permissions` replaces the defaults, add `contents: read` too so that checkout still works. Second, the `azure/login` action with the client ID, tenant ID and subscription ID. These three values are identifiers, not secrets, so store them as variables on the environment instead of as secrets. There is no password in the workflow at all.

### When the login fails

The usual failure is an error saying that no matching federated identity record was found. It means Entra received a token but none of the federated credentials matched. The error text shows the subject that was sent. Compare it character by character with the subject on the credential: a wrong repository name, a branch where an environment was expected, or a different capitalisation is enough to fail. Check too that the credential is on the same identity whose client ID the workflow uses. A fix to the credential takes effect for the next run, with no change to the workflow.

### The same pattern elsewhere

AWS uses the same design. You register GitHub as an OIDC identity provider in IAM and create a role whose trust policy permits `sts:AssumeRoleWithWebIdentity` only when the `sub` claim matches your repository and environment. The `aws-actions/configure-aws-credentials` action then assumes the role. Azure Pipelines offers its own equivalent, a service connection that uses workload identity federation, again with no secret. The pieces are the same in every version: a trusted issuer, a subject that names the caller, an identity that trusts that subject, and a role that limits what the identity can do.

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
      - uses: actions/checkout@v7
      - uses: azure/login@v3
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

### Key ideas

- A stored client secret is long-lived, copyable and expires; OIDC federation stores nothing long-lived.
- GitHub issues each job a short-lived identity token with the issuer `https://token.actions.githubusercontent.com` and a subject naming the repository and context.
- Entra ID accepts the token only if a federated credential on the identity matches the issuer, subject and audience (`api://AzureADTokenExchange`) exactly.
- Common subjects are `repo:<owner>/<repo>:environment:<name>`, `repo:<owner>/<repo>:ref:refs/heads/<branch>` and `repo:<owner>/<repo>:pull_request`; prefer the environment subject for production.
- The identity still needs an Azure role at the smallest scope that works.
- The job needs `permissions: id-token: write`, and `contents: read` for checkout.
- The client ID, tenant ID and subscription ID are identifiers, so they can be variables.
- AWS (IAM role with `sts:AssumeRoleWithWebIdentity`) and Azure Pipelines (workload identity federation service connection) work the same way.

### Key terms
- **OpenID Connect (OIDC)**: a standard in which one system issues a signed token that proves an identity to another.
- **Federated credential**: a rule on an Entra identity that trusts tokens from an outside issuer with a given subject.
- **Subject claim**: the part of the token that says which repository and context is asking.
- **Workload identity federation**: signing a pipeline or workload in to the cloud with a trusted token instead of a stored secret.

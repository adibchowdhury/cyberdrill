# Module 54: Secrets, Dependencies and the Supply Chain

Modern software is mostly other people's code, held together by credentials. A leaked key lets anyone act as your application, and a poisoned library runs inside it with all its privileges. This module covers how **secrets** such as API keys and passwords leak and how to keep them out of code, how secrets managers and rotation limit the damage, how to find known-vulnerable **dependencies**, what a **software bill of materials** (SBOM) tells you, and how to protect the build pipelines and package sources that software passes through. Examples use invented applications and the documentation address ranges (192.0.2.0/24 and 198.51.100.0/24), and the defensive view only.

## Lesson 1: How secrets leak

An application is rarely alone. To do its work it signs in to a database, calls a payment service, uploads files to cloud storage and sends email, and each of those systems needs proof of who is asking. That proof is a **secret**: an API key, a password, a token or a private key. This lesson follows one invented team, the developers of the Harbour Books order service from modules 50 and 51, as a secret escapes. By the end you should be able to list the usual ways secrets leak, explain why deleting one is not enough, and describe the checks that catch a leak early.

### What a secret is and why it is dangerous

A secret is any credential that grants access without a person present to approve it. The Harbour Books order service holds, among others, a password for its database and a key for the cloud storage service where it keeps invoice PDFs. Whoever holds the storage key can read and change every invoice, and the storage service cannot tell the difference between the real application and someone who copied the key. The key is the identity.

That is what makes a secret different from most data. Stolen data is gone once, but a stolen secret is used again and again, from anywhere, until someone replaces it.

### The usual routes out

Most leaks are mistakes, not break-ins. A developer wants to get the order service talking to the storage service quickly, so they paste the key into the source code as a line such as `STORAGE_KEY = "..."`. A value written straight into code like this is **hard-coded**. The code is then committed, which means saved into the project's history, and pushed to the shared repository. From that moment the key lives wherever the code lives.

Other routes are as ordinary. A configuration file named `.env`, which many tools use to hold local settings, is committed by accident because nobody told the version control system to ignore it. Credentials are pasted into a chat message or a support ticket to "just get it working", and they sit there for years. A build job prints its settings into a log that dozens of people can read. The key ends up inside a **container image**, the packaged form in which many applications are shipped, or in the JavaScript sent to every browser, or in a screenshot on a wiki page.

### Why deleting it does not fix it

Suppose the developer notices the mistake an hour later, deletes the line and commits again. The key is still there. A version control system such as Git keeps every earlier version of every file, so the old commit, with the key in it, remains in the history. Every colleague who pulled the code has a copy. Any copy of the repository on a laptop, a build server or a fork carries it too, and so may build caches. The practical rule is simple: treat any secret that has reached a repository, even briefly, as compromised and replace it.

How quickly is it found? If the repository is public, automated tools scan new commits all the time, looking for the recognisable shapes of keys. Many providers give their keys a fixed prefix so that scanners, and the providers themselves, can spot them. An exposed cloud key can be used by a stranger within minutes of being pushed. A private repository is safer, but it still leaks through code copied to a personal account, through staff who have left, and through a compromised developer account.

{{visual:committed-key-scanned}}

Follow the diagram from the commit that contains the key. A scanning bot finds it, the key is used, and the owner's rotation of the key stops the next attempt. Everything before the rotation is damage the owner must look for in the logs.

### Finding secrets before an attacker does

**Secret scanning** is the automated search for secrets in code, in its history and in logs. It works in two ways: matching known formats, such as a provider's key prefix, and flagging strings that look random in a place where a password might sit. Tools include Gitleaks and TruffleHog, and GitHub offers built-in secret scanning. GitHub's **push protection** goes a step further by checking a push as it arrives and refusing it if it contains a recognised secret, so the key never reaches the repository.

The strongest approach layers these. First prevent: a **pre-commit hook**, a small script that runs on the developer's computer before each commit is saved, or push protection on the server, blocks the secret at source. Then detect: a scan in the build pipeline catches what a bypassed hook missed. Finally scan the whole history, not only the newest commit, because a secret committed last year is just as usable today.

### In practice

- Find secrets in a repository and its whole history. The `git` mode of Gitleaks scans the commit history of the folder you give it, `--redact` hides the secret values in the output so the report itself does not leak them, and `--verbose` shows each finding in full:

```bash
gitleaks git --redact --verbose .
```

Older guides use `gitleaks detect --source .` for the same job. That command was deprecated in version 8.19.0 but still works.

- Keep local configuration files out of version control, and commit a template with no real values so new developers know which settings to fill in:

```bash
echo ".env" >> .gitignore
cp .env .env.example   # then replace every value in .env.example with a placeholder
```

- Run a scan in the pipeline so a bypassed hook is still caught.

### Common mistakes

- Deleting the file in a new commit and calling the leak fixed.
- Rewriting history but never revoking the key. Revoke first, because the old value may already be copied.
- Pasting real secrets into tickets or chat to "just get it working".

### Key ideas

- A secret is a credential that lets its holder act as the owner, and a stolen one can be reused until it is replaced.
- Most leaks come from ordinary mistakes: hard-coded keys, committed `.env` files, chat and tickets, build logs, images and front-end code.
- Version control keeps history, so deleting a key later does not remove it; treat it as compromised.
- Exposed keys in public repositories are found by bots within minutes.
- Prevent with hooks and push protection, detect with scans in the pipeline, and scan history as well as the latest commit.

### Key terms

- **Secret**: a credential that grants access, such as a key, token or password.
- **Hard-coded credential**: a secret written directly in source code.
- **Secret scanning**: automated detection of secrets in code, history and logs.
- **Push protection**: blocking a push that contains a detected secret.

## Lesson 2: Secrets managers and rotation

Lesson 1 ended with a rule: a leaked secret must be replaced. Replacing one is easy for a single key and painful for fifty, spread across services nobody has a list of. This lesson shows how organisations make that replacement routine, and how they avoid holding many secrets at all. By the end you should be able to explain what a secrets manager does, what rotation is and why it is safe only when it is automatic, and what to do in what order when a key leaks.

### The fix is making the copy worthless

When a secret leaks, the instinct is to hunt down every copy. That cannot succeed, because copies are in places you cannot reach. The reliable fix is to make every copy useless by changing the secret itself. Think of a building where every door uses a key that was copied freely: the only real fix after a loss is to change the locks. Two ideas follow. Store secrets in one controlled place, so that changing one value changes it everywhere it is used. And make secrets change regularly, so that a copied value stops working on its own.

### What a secrets manager does

A **secrets manager** is a service that stores secrets encrypted, decides who and what may read each one, and records every read. Examples are HashiCorp Vault, AWS Secrets Manager, Azure Key Vault and Google Secret Manager. Instead of containing the storage key, the Harbour Books order service contains only the name of the secret. When it starts, it asks the manager for the value, proving its own identity, and the manager checks that this application is allowed to read this secret before handing it over. The value is never in the code, in the image or in the repository.

Access follows **least privilege**, a rule module 57 develops: the order service can read the order secrets and nothing else. If the invoice service is compromised, its identity cannot read the payment keys. The manager's access log also gives you a trail, so that after a suspected leak you can see who read which secret and when.

### Rotation

**Rotation** means replacing a secret with a new value, then retiring the old one. It should happen on a schedule, and immediately after any suspected exposure. The shorter the life of a secret, the shorter the time in which a copied value is useful, so a secret that changes every thirty days is worth much less to a thief than one nobody has changed in five years.

The catch is that rotation breaks things if done carelessly. The application holds the old value, the storage service now expects the new one, and the order service fails. The safe pattern is to overlap: create the new secret, deploy it so the application uses it, confirm everything works, and only then disable and delete the old one. A secrets manager can automate these steps, which is why teams that rotate by hand often stop.

**Dynamic secrets** take the idea further. Instead of one long-lived database password, the manager creates a new database user for each request, with a lifetime of perhaps an hour, and deletes it afterwards. A stolen credential then expires before it is worth much.

### Removing the secret altogether

The safest secret is one that does not exist. Cloud platforms let a workload carry an identity of its own: an attached **managed identity** on Azure, or a role on AWS. The service the workload talks to trusts that identity directly, so there is no key to store, leak or rotate. For pipelines, **OpenID Connect (OIDC) federation** lets a build job prove who it is to the cloud provider and receive short-lived access, so no cloud key needs to sit in the pipeline's settings. Wherever a platform offers one of these, prefer it to a stored key.

Encryption keys are a related but separate topic with their own rules, and module 60 covers them.

### What to do when one leaks

The order matters. First revoke or rotate the secret, so the exposure stops growing. Second, find out what the secret could reach and look in the logs for use by anyone other than your application: calls from unfamiliar addresses, unusual regions, or actions the application never performs. Third, remove the secret from the code and, where practical, from the history. Fourth, fix the cause, whether that was a missing hook, a shared channel or a key that should never have had that much access. Module 66 covers the wider incident response.

### In practice

- Rotate an exposed cloud access key without an outage: create the second key, deploy it, confirm the application works, then disable and delete the first.
- Check the provider's access logs for the exposure window.
- Example with the AWS CLI, using an invented user and a placeholder key id. The first command creates a second key for the user, the second marks the old key inactive, which stops it working while keeping it available for a short time in case something still needs it:

```bash
aws iam create-access-key --user-name svc-webapp
aws iam update-access-key --user-name svc-webapp --access-key-id AKIAEXAMPLEEXAMPLE --status Inactive
```

### Common mistakes

- Moving secrets into environment variables and assuming that is a secrets manager. Environment variables are visible to every process of that user and often appear in crash dumps and logs.
- One shared secret used by every application and every environment, so one leak exposes everything.
- Rotating the secret but not updating the application, which causes an outage and tempts people to switch rotation off.

### Key ideas

- A leak is fixed by making the copy worthless, not by hunting every copy.
- A secrets manager stores secrets encrypted, controls who may read them and logs every access.
- Rotate on a schedule and after any exposure, overlapping old and new so nothing breaks, and automate it.
- Dynamic secrets, managed identities and OIDC federation shorten or remove the stored secret.
- When a secret leaks: revoke, check the logs, clean the code, fix the cause.

### Key terms

- **Secrets manager**: a service that stores, controls and audits access to secrets.
- **Rotation**: replacing a secret with a new value.
- **Dynamic secret**: a short-lived credential generated on demand.
- **Managed identity**: a platform-provided identity that removes the need for a stored credential.

## Lesson 3: Dependencies and known-vulnerable libraries

Open the project folder of the Harbour Books order service and count the lines the team wrote, then count the lines in the libraries it uses. The libraries win by a wide margin. This lesson explains why that matters for security, how to find libraries with known flaws, and how to keep updates safe. By the end you should be able to explain direct and transitive dependencies, run a dependency audit and read its result sensibly.

### Other people's code runs with your privileges

A **dependency** is a library, a bundle of ready-made code, that your program uses. The order service uses one library to build web pages, another to talk to the database, another to format dates. Each of those libraries uses others in turn. A dependency that your code does not use directly but that arrives because another library needs it is a **transitive dependency**. A project with twenty direct dependencies can easily have hundreds of transitive ones. You can see them yourself: in a Node.js project, `npm ls` prints the whole tree, with each library indented under the one that needs it, and a vulnerable package two or three levels down is as exposed as one you chose yourself.

All of that code runs inside your application, with the same access to your data and your secrets as the code you wrote. So a flaw in any of it is a flaw in your application, and you are responsible for it even though you never read it.

### How known flaws are tracked

When someone finds a weakness in a library, it is usually given a **CVE** number, a public identifier that lets everyone refer to the same flaw (module 49). A well-known example is the Log4Shell flaw, CVE-2021-44228, in the Log4j logging library. Log4j was buried deep inside a huge number of products, so when the flaw was published, thousands of organisations had to work out at once whether any of their software contained it. The lesson was not that Log4j was unusually bad. It was that most organisations could not answer "where do we use this?".

### Scanning for them

**Software composition analysis (SCA)** answers that question. An SCA tool reads the list of libraries your project uses, compares it with databases of known vulnerabilities and reports which libraries are affected and which version fixes each one. Common tools include `npm audit` for Node.js, `pip-audit` for Python, OWASP Dependency-Check and Trivy, and update services such as Dependabot and Renovate that open a proposed fix automatically.

A **lockfile** is what makes the results meaningful. Files such as `package-lock.json`, `poetry.lock` and `go.sum` record the exact version, and often a fingerprint, of every dependency that was tested. A build that installs from the lockfile gets exactly those versions, so it is repeatable, and a new version published overnight cannot slip in unnoticed.

### Not every finding matters equally

A scan of a mature project often returns dozens of findings, and fixing all of them first is neither possible nor sensible. Use the same prioritisation as in module 49: is the vulnerable function actually reachable by your code, is the application exposed to the internet, is the flaw known to be exploited, and is a fixed version available? A flaw in a function your code never calls is real but urgent far less often than one in your login code. Vendors sometimes publish a **VEX** statement, short for Vulnerability Exploitability eXchange, saying that their product is not affected by a given CVE, which helps you set a finding aside with evidence.

When a transitive library is vulnerable, you usually cannot fix it directly. You update the direct dependency that pulls it in, or, if no fixed version exists, you may need to override the version or replace the direct dependency. Old libraries are a risk even when no CVE is listed. A library nobody maintains will not be fixed when the next flaw is found, so replacing it is worth planning.

### Updating safely

Fixing a vulnerable library means moving to a fixed version, and a new version can also break your program. Automated update tools open a pull request for each update, and the team's test suite decides whether it is safe to merge. The tests are what let you update quickly. A team with no tests either updates blindly or does not update, and both are risks. Patch releases, which change only the last number in a version such as 4.2.1 to 4.2.2, are usually small bug and security fixes and are the safest to take quickly. Major releases, such as 4.x to 5.0, may remove features your code relies on, so plan time to read the release notes and run the tests before merging. When a fix exists only in a new major version, put the upgrade in the team's plan with a date, instead of leaving the finding open without an owner.

### In practice

- Check a Node.js project and a Python project for known-vulnerable packages. `npm audit --omit=dev` leaves out packages used only for development, and `pip-audit -r requirements.txt` checks the packages named in a requirements file:

```bash
npm audit --omit=dev
pip-audit -r requirements.txt
```

- Install exactly what the lockfile says in CI rather than resolving versions again. `npm ci` fails if the lockfile and `package.json` disagree:

```bash
npm ci
```

- Turn on automated update pull requests, and require the test suite to pass before one is merged.

### Common mistakes

- Auditing only direct dependencies and missing the vulnerable one two levels down.
- Running `npm audit fix --force` blindly. It can install breaking major versions, so review the change and run tests.
- Ignoring a finding because it is "only a dev dependency" without checking whether the code ships in the build.

### Key ideas

- Most of an application's code is dependencies, and they run with the application's privileges.
- Transitive dependencies are the libraries your libraries use, and you are responsible for them.
- SCA tools match your libraries against known vulnerabilities, and a lockfile makes builds repeatable.
- Prioritise findings by reachability, exposure, known exploitation and availability of a fix.
- Automated updates are safe only when tests back them.

### Key terms

- **Transitive dependency**: a library pulled in by another library.
- **SCA**: software composition analysis, scanning dependencies for known vulnerabilities.
- **Lockfile**: a file recording the exact dependency versions to install.
- **VEX**: a statement of whether a product is affected by a given vulnerability.

## Lesson 4: Software bills of materials and supply chain risk

When the Log4Shell flaw was announced, the first question every company asked was "do we use it anywhere?" Companies with a list of what was inside their software answered in minutes. Companies without one searched for days. This lesson teaches that list, the **software bill of materials**, and the wider problem it helps with: attacks that arrive through the software you rely on. By the end you should be able to explain what an SBOM contains, how supply chain attacks work and which habits reduce your exposure.

### What an SBOM is

A **software bill of materials (SBOM)** is a list of the components inside a piece of software, with their names, versions, suppliers and how they relate to one another. It is like the ingredients list on food. You do not need one to eat the food, but when someone says an ingredient is unsafe, you need it to know whether your product contains it.

Two formats are in common use. **SPDX** is a standard from the Linux Foundation, and **CycloneDX** comes from OWASP. Both are machine-readable, so tools can search them, and both can describe the same software. The US National Telecommunications and Information Administration (NTIA) published a list of the minimum elements an SBOM should contain, such as supplier name, component name and version.

The main use of an SBOM is speed. If Harbour Books stores an SBOM for every release of every product, then when a new CVE appears, a search answers "which of our products contain this library, and which versions?" in minutes. Without them, someone opens each project by hand.

### How supply chain attacks work

The **supply chain** is everything software passes through before it runs for you: the authors of the libraries, the package registries that distribute them, the build systems that assemble them and the update channels that deliver them. A **supply chain attack** compromises one of these steps, so the victim receives malicious code from a source they trust. Two well-known cases show the variety. In 2020 attackers inserted malicious code into the build process of SolarWinds' Orion network-management product, so that a signed, genuine-looking update carried a backdoor to thousands of customers. In 2024 a backdoor was discovered in the `xz` compression library (CVE-2024-3094), added by an account that had earned the trust of the project's maintainer over a long period. It was caught before it reached most stable releases of Linux distributions.

Attacks on package registries are more common and less sophisticated. **Typosquatting** means publishing a malicious package with a name almost identical to a popular one, hoping a developer mistypes the name. **Dependency confusion** targets companies that have private packages with internal names: an attacker publishes a public package with the same name and a higher version number, and a badly configured package manager picks the public one. A **hijacked maintainer account**, taken over by a stolen password, lets an attacker publish a malicious update to a package that people already trust. The same result can come from a maintainer who is persuaded or pressured to add something.

### Reducing the exposure

You cannot inspect every line of every dependency, so the habits are about reducing trust and noticing change. Before adding a new dependency, ask whether you need it at all, how widely it is used, who maintains it and when it was last updated. A ten-line helper is often better written yourself than added as a dependency. Every dependency you add is another maintainer you trust, another set of updates to follow, and another place an attacker could aim at. Keep your internal package names reserved on the public registry, or configure the package manager so it takes internal names only from the internal source, which defeats dependency confusion. Pin versions and read the dependency changes in every pull request.

Updating is also a judgement. Updating each dependency the minute a new version appears gets security fixes sooner, but it also gets a malicious release sooner, before anyone has noticed it. A short delay of a few days for non-urgent updates gives the community time to catch problems, while urgent security fixes are still applied quickly.

**Provenance**, which lesson 6 covers, adds evidence about where a package was built. And the **SLSA** framework, short for Supply-chain Levels for Software Artifacts, gives a ladder of levels for how well a build process resists tampering.

### In practice

- Generate an SBOM for a project folder or container image and store it with the release. In these examples `syft` creates the SBOM in CycloneDX JSON format and `grype` reads it and lists the known vulnerabilities in the components:

```bash
syft dir:. -o cyclonedx-json > sbom.cdx.json
grype sbom:sbom.cdx.json
```

- Reserve internal package names on the public registry, or set the package manager to fetch internal names only from the internal source.
- Pin dependency versions and review the dependency changes in every pull request.

### Common mistakes

- Producing an SBOM once and never keeping it current or searchable.
- Trusting a package because it is popular. Popularity makes it a better target.
- Updating every dependency to the newest version the minute it appears. A short delay lets the community catch a malicious release.

### Key ideas

- An SBOM lists the components in software, in SPDX or CycloneDX format, so a new CVE can be matched to your products in minutes.
- A supply chain attack compromises code before you receive it, through a build process, a maintainer or a registry.
- Typosquatting, dependency confusion and hijacked accounts are the common package-level attacks.
- Vet new dependencies, reserve internal names and pin and review versions.
- Delay non-urgent updates briefly, and apply urgent security fixes fast.

### Key terms

- **SBOM**: a software bill of materials, a list of the components in software.
- **SPDX, CycloneDX**: the two common SBOM formats.
- **Typosquatting**: a malicious package with a name close to a real one.
- **Dependency confusion**: tricking a build into fetching a public package instead of an internal one.
- **Provenance**: verifiable evidence of how and where software was built.

## Lesson 5: Protecting build pipelines and package sources

Harbour Books builds its order service in an automated pipeline: a developer merges a change, a server builds the code, runs the tests and deploys the result. To do that last step, the pipeline holds credentials that can change the live service. An attacker who cannot break into the production servers directly may find the pipeline an easier way in. This lesson shows how to protect the pipeline and the sources it fetches from. By the end you should be able to explain the main controls, read a restrictive workflow and describe how signed artefacts are checked.

### The pipeline is a target

A **CI/CD pipeline**, introduced in module 51, builds, tests and deploys code automatically. Whoever can change the pipeline's instructions, or any step in it, can make it ship their own code and can read the secrets it holds. That makes the pipeline as sensitive as production itself, and it should be protected the same way: controlled access, review of changes and logging. Picture the Harbour Books pipeline holding a key that can replace the live order service. An attacker who persuades the pipeline to run one extra command now owns the service, with no need to break into any server, and the attack looks like an ordinary deployment in the logs.

### Protect the source and the accounts

The pipeline runs what the repository tells it to, so start there. If anyone could change the build instructions unobserved, every other control would be pointless. Require pull requests and review on the main branch, so one person cannot push code straight to the version that gets built. Require multi-factor authentication on every developer account, because a stolen password should not be enough to commit code. Where practical, require signed commits or verified identities, which show that a commit was made by the person it claims.

### Give the pipeline little power

Each job in the pipeline should have only the permissions it needs. A job that runs tests should not hold deployment credentials. Prefer short-lived OIDC tokens, as lesson 2 explained, to long-lived cloud keys stored in settings. Be especially careful with changes from outside the team. A pull request from an untrusted fork, a copy of the repository made by someone else, must never run with access to secrets, because its author controls the code that would read them.

Pipelines also use third-party building blocks, such as GitHub Actions or plugins. A mutable version label, such as `v4`, is a tag the author can move to different code later, so a trusted action today could be a malicious one next week. **Pinning** means referring to an exact, unchangeable version, for a GitHub Action a full commit identifier. Review these like any other dependency.

### Control where packages come from

Builds should not fetch packages from anywhere on the internet. Run a private registry or proxy as the one place builds fetch from, with an allow-list of upstream sources, and have it check each package against the hash recorded in the lockfile. A hash is a short fingerprint of the file's contents, so if a package is swapped for different code under the same version number, the fingerprint no longer matches and the build stops. This also supports the defence against dependency confusion from lesson 4, and gives you one place to remove a package that turns out to be malicious.

### Sign what you build, and check the signature

**Artifact signing** attaches a verifiable signature to a build output, such as a container image or a release file. A signature shows the artefact came from your pipeline and was not altered afterwards. Sigstore, an open-source project, provides `cosign` for signing container images and other artefacts. But the signature has value only if something checks it. The deployment step should refuse any artefact whose signature does not verify. Signing without checking gives no protection at all. A good deployment rule reads plainly: "deploy only images signed by the release workflow of our own repository". Everything else, including an image someone built by hand and pushed with good intentions, is refused until it goes through the pipeline.

### Run builds cleanly and watch them

Build in clean, short-lived runners, so one build cannot leave something behind for the next, such as a planted tool or a cached credential. Mask secrets in logs. Keep pipeline definitions in version control with the same review as code. And watch for misuse: alert on changes to pipeline files, new deployment credentials, unusual build durations and builds at odd hours, since each can be a sign that someone is using the pipeline for something it was not meant to do. A build that suddenly takes twice as long, for example, may be running an extra step, and a new deployment credential that nobody requested is worth an immediate question. Send these events to the same monitoring as your servers, so that the people watching for intruders can see the pipeline too.

### In practice

- A restrictive GitHub Actions workflow: the token is read-only by default, the action is pinned to a commit, and nothing prints secrets. The commit identifier below is an invented placeholder:

```yaml
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@0123456789abcdef0123456789abcdef01234567  # pinned to a commit SHA
      - run: npm ci
      - run: npm test
```

The `permissions` block limits what the job's token can do, the `uses` line fetches the checkout action at one exact commit, and `npm ci` installs exactly what the lockfile lists.

- Verify a signed container image before it is deployed. With a key pair, `cosign verify` checks the image's signature against the public key in `cosign.pub`:

```bash
cosign verify --key cosign.pub registry.example.internal/webapp:1.4.2
```

### Common mistakes

- Giving the pipeline an administrator-level cloud key "to make deployments easy".
- Letting any contributor edit the pipeline file in the same pull request that the pipeline will then run with secrets.
- Signing artifacts but never checking the signature at deploy time, which gives no protection.

### Key ideas

- The pipeline can change production and holds secrets, so protect it like production.
- Protect the source with review and multi-factor authentication, and give each job minimal, short-lived permissions.
- Never run untrusted fork code with secrets, and pin third-party actions to an exact commit.
- Fetch packages only from a controlled registry and check them against the lockfile hashes.
- Sign artefacts and verify the signature at deployment.

### Key terms

- **CI/CD pipeline**: automated build, test and deployment of software.
- **OIDC federation**: getting short-lived access from a trusted identity instead of storing a key.
- **Pinning**: fixing a dependency or action to an exact, immutable version or commit.
- **Artifact signing**: attaching a verifiable signature to a build output.

## Lesson 6: Build provenance and signing

Scanning a package for known flaws tells you nothing about where it came from. A file called `app-1.4.2.tar.gz` could have been built by the Harbour Books pipeline from reviewed code, or by someone's laptop from code nobody reviewed, and the filename is the same. This lesson teaches the evidence that tells the two apart. By the end you should be able to explain provenance, the SLSA levels and keyless signing, and say why verification matters more than signing.

### Provenance: how an artefact was made

**Provenance** is a statement about how an artefact was built: which source repository and commit it came from, which build system produced it, and when. For this to be worth trusting, it needs a **signature**, a piece of data created with a secret key that proves the statement was not altered after it was made and ties it to an identity. A signed provenance statement lets someone about to deploy `app-1.4.2.tar.gz` check "this was built from commit 9f2c on the main branch of the official repository by the official workflow".

Provenance and an SBOM answer different questions. The SBOM says what is inside the software. Provenance says how it was made. A careful organisation wants both.

### Attestations and in-toto

An **attestation** is a signed claim about an artefact, such as "this image was built from this commit" or "this image passed these tests". A common format for writing attestations is **in-toto**, and provenance is one kind of attestation. You will see these called attestations in tools such as GitHub's artefact attestations, which can produce and verify them for builds that run on GitHub. In practice, the build produces an attestation next to the file, the pair is stored together, and anyone who later downloads the file can ask whether a matching attestation exists and who signed it. The signature is what stops a stranger writing their own attestation that says the right things. Without it, the claim is only text.

### SLSA: levels of build trustworthiness

**SLSA**, short for Supply-chain Levels for Software Artifacts and pronounced "salsa", is a framework that describes how well a build process resists tampering. In its version 1.0, the Build track has three levels, each adding protection against a stronger attacker:

| Level | What it requires | What it protects against |
| --- | --- | --- |
| Build L1 | Provenance exists and shows how the package was built | Mistakes, and gives documentation |
| Build L2 | Signed provenance, produced by a hosted build platform | Tampering after the build |
| Build L3 | A hardened build platform, where one build cannot affect another | Tampering during the build |

Most teams can reach L2 by using a hosted build service that generates and signs provenance for them, which is a large step up from a build run on a developer's laptop. The levels are cumulative, so L2 includes L1, and a team does not need to start at the top. A useful way to climb is to ask, at each level, which attacker you are now protected against. At L1 the answer is nobody, but you can at least see how a package was built and notice a mistake. At L2 it is someone who changes the file after the build. At L3 it is someone who gets control of one build and tries to influence another.

### Keyless signing with Sigstore

Signing needs a private key, and a private key stored in a build variable that many people can read is exactly the kind of secret lesson 1 warned about. **Sigstore** solves this with **keyless signing**. Instead of a long-lived key, the build proves its identity to Sigstore through OpenID Connect, as lesson 2 described, and receives a short-lived certificate tied to that identity, for example "this workflow, in this repository, on this branch". The build signs with it and the key is thrown away within minutes. The signing event is recorded in **Rekor**, a public, append-only **transparency log**, so anyone can see that the signature was made and nobody can quietly remove it afterwards. There is no long-lived key to steal. A second benefit is that the certificate names an identity instead of a key, so a verifier can ask a clear question: was this signed by the release workflow of our repository? A key-based signature can only say that some holder of the key signed it, and that holder might have changed or left.

### Verification is the control that matters

A signature nobody checks protects nothing. The check must happen where it counts, which is at deployment: the deploy step, or in Kubernetes an admission controller, refuses any artefact that fails verification. And the check must be specific. "Any valid signature" is a weak policy, because an attacker can sign their own artefacts. The policy should name exactly which identity and which issuer you accept, such as the release workflow of the official repository.

One limit to remember: a signature proves origin, not safety. An artefact signed by your own pipeline can still contain a vulnerability, so keep scanning it as lesson 3 described.

### In practice

- Have your CI system generate provenance for release builds, and sign images and release files.
- Make the deployment step refuse artefacts that fail verification.
- Keep the policy narrow: accept only your organisation's repository and workflow, not any valid signature.

The first command checks a container image signed with keyless signing. `--certificate-identity` names the one workflow identity you accept and `--certificate-oidc-issuer` names who vouched for it. The second command verifies a GitHub artefact attestation for a downloaded file against the repository it should have come from. The names are placeholders:

```bash
# Verify a container image signed with keyless signing (placeholder names).
cosign verify registry.example.com/team/app:1.4.2 \
  --certificate-identity "https://github.com/example-org/app/.github/workflows/release.yml@refs/heads/main" \
  --certificate-oidc-issuer "https://token.actions.githubusercontent.com"

# Verify a GitHub artifact attestation for a downloaded file.
gh attestation verify ./app-1.4.2.tar.gz --repo example-org/app
```

### Common mistakes

- Signing artefacts but never verifying them.
- Accepting any signer instead of one named identity.
- Keeping a long-lived signing key in a build variable that many people can read.
- Treating a signature or an SBOM as proof that the software is free of flaws.

### Key ideas

- Provenance is a signed record of the source, builder and time of a build; it complements the SBOM.
- Attestations are signed claims about an artefact, often written in the in-toto format.
- SLSA Build levels 1 to 3 rise from having provenance, to signed provenance from a hosted platform, to a hardened platform.
- Keyless signing uses a short-lived certificate tied to the build's identity and a public transparency log, so no long-lived key exists.
- Verify at deployment against one named identity and issuer, and keep scanning, because signing proves origin, not safety.

### Key terms

- **Provenance**: a record of how, where and from what an artefact was built.
- **Attestation**: a signed statement about an artefact.
- **SLSA**: a framework of levels that rate build integrity.
- **Keyless signing**: signing with a short-lived certificate tied to an identity instead of a stored key.
- **Transparency log**: a public, append-only record of signing events.

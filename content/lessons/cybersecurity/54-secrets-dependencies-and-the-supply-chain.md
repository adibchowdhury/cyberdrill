# Module 54: Secrets, Dependencies and the Supply Chain

Modern software is mostly other people's code, held together by credentials. A leaked key lets anyone act as your application, and a poisoned library runs inside it with all its privileges. This module covers how **secrets** such as API keys and passwords leak and how to keep them out of code, how secrets managers and rotation limit the damage, how to find known-vulnerable **dependencies**, what a **software bill of materials** (SBOM) tells you, and how to protect the build pipelines and package sources that software passes through. Examples use invented applications and the documentation address ranges (192.0.2.0/24 and 198.51.100.0/24), and the defensive view only.

## Lesson 1: How secrets leak

A secret is only secret while few people can read it, and code travels further than anyone expects.

In the diagram, a leaked access key is used from an unknown address, each call lands in the audit log, and revoking the key stops the next attempt.

{{visual:leaked-key-audit-trail}}

### Key ideas
- A **secret** is a credential that grants access: an API key, database password, private key, access token or signing key. Anyone holding it can act as the owner.
- Most leaks are mistakes, not break-ins. Common routes are a key **hard-coded** in source and committed, a `.env` or configuration file committed by accident, credentials in a chat message, ticket or wiki page, and secrets printed in build logs.
- **Git history is permanent in practice.** Deleting a key in a later commit does not remove it from earlier commits, from every clone and fork, or from build caches. Treat any secret that reached a repository as compromised.
- Public repositories are scanned constantly by automated tools, so an exposed cloud key can be abused within minutes. Private repositories are safer but leak through copied code, ex-staff and compromised developer accounts.
- Other hiding places: container image layers, mobile app packages, front-end JavaScript sent to browsers, backups, and screenshots in documentation.
- **Secret scanning** finds secrets by known formats (for example the prefixes cloud providers use) and by high randomness. Tools include GitHub secret scanning with **push protection**, Gitleaks and TruffleHog. Scan history as well as the latest commit.
- Prevent first: block the secret before it is pushed, with a **pre-commit hook** or push protection, then scan again in CI as a second line.

### In practice
- Find secrets in a repository and its whole history. Redact the output before sharing it:

```bash
gitleaks detect --source . --redact --verbose
```

- Keep local configuration files out of version control, and commit a template with no real values:

```bash
echo ".env" >> .gitignore
cp .env .env.example   # then replace every value in .env.example with a placeholder
```

- Run a scan in the pipeline so a bypassed hook is still caught.

### Common mistakes
- Deleting the file in a new commit and calling the leak fixed.
- Rewriting history but never revoking the key. Revoke first, because the old value may already be copied.
- Pasting real secrets into tickets or chat to "just get it working".

### Key terms
- **Secret**: a credential that grants access, such as a key, token or password.
- **Hard-coded credential**: a secret written directly in source code.
- **Secret scanning**: automated detection of secrets in code, history and logs.
- **Push protection**: blocking a push that contains a detected secret.

## Lesson 2: Secrets managers and rotation

The fix for a leaked secret is rarely finding every copy. It is making the copy worthless.

### Key ideas
- A **secrets manager** stores secrets encrypted, controls who and what may read them, and records every access. Examples are HashiCorp Vault, AWS Secrets Manager, Azure Key Vault and Google Secret Manager.
- The application fetches its secret at run time using its own identity, so the value is not in the code or the image. Access follows **least privilege**: each application reads only its own secrets (module 57).
- **Rotation** replaces a secret with a new one on a schedule and immediately after any suspected exposure. Short-lived secrets limit how long a leaked value is useful.
- **Dynamic secrets** go further: the manager creates a unique, short-lived credential for each request, such as a database user that expires in an hour.
- Where possible, remove the secret altogether. A cloud workload can use an attached **managed identity** or role, and a pipeline can use **OpenID Connect (OIDC)** federation to get short-lived cloud access without a stored key.
- Encryption keys are handled differently from application secrets: see module 60 for key management.
- **Incident order for a leaked secret**: revoke or rotate it, find what it could reach and look in the logs for use by anyone else, remove it from code and history, then fix the cause (module 66 covers the wider response).

### In practice
- Rotate an exposed cloud access key without an outage: create the second key, deploy it, confirm the application works, then disable and delete the first.
- Check the provider's access logs for the exposure window. Look for calls from unfamiliar addresses, unusual regions and actions the application never performs.
- Example with the AWS CLI, using an invented user and a placeholder key id:

```bash
aws iam create-access-key --user-name svc-webapp
aws iam update-access-key --user-name svc-webapp --access-key-id AKIAEXAMPLEEXAMPLE --status Inactive
```

### Common mistakes
- Moving secrets into environment variables and assuming that is a secrets manager. Environment variables are visible to every process of that user and often appear in crash dumps and logs.
- One shared secret used by every application and every environment, so one leak exposes everything.
- Rotating the secret but not updating the application, which causes an outage and tempts people to switch rotation off.

### Key terms
- **Secrets manager**: a service that stores, controls and audits access to secrets.
- **Rotation**: replacing a secret with a new value.
- **Dynamic secret**: a short-lived credential generated on demand.
- **Managed identity**: a platform-provided identity that removes the need for a stored credential.

## Lesson 3: Dependencies and known-vulnerable libraries

Most of an application's code was written by someone else, and its flaws arrive with it.

### Key ideas
- A **dependency** is a library your code uses. A **transitive dependency** is one that your dependency uses in turn. A typical project has far more transitive than direct dependencies, and you are responsible for all of them.
- Known flaws in libraries are tracked as CVEs (module 49). The Log4Shell flaw (CVE-2021-44228) in the Log4j logging library showed how one library buried deep in many products became an emergency everywhere at once.
- **Software composition analysis (SCA)** compares the libraries you use with databases of known vulnerabilities, and reports which are affected and which version fixes them.
- Tools for this include `npm audit`, `pip-audit`, OWASP Dependency-Check, Trivy, and automated update services such as Dependabot and Renovate.
- A **lockfile** (`package-lock.json`, `poetry.lock`, `go.sum`) records the exact versions and hashes that were tested. Builds that use it are repeatable and a surprise new version cannot slip in.
- Not every finding matters equally. Use the prioritisation from module 49: is the vulnerable function actually reachable, is it exposed to the internet, and is a fix available? Vendors may also publish a **VEX** statement saying a product is not affected by a given CVE.
- Old, unmaintained libraries are a risk by themselves, even without a CVE, because nobody will fix the next flaw.

### In practice
- Check a Node.js project and a Python project for known-vulnerable packages:

```bash
npm audit --omit=dev
pip-audit -r requirements.txt
```

- Install exactly what the lockfile says in CI rather than resolving versions again:

```bash
npm ci
```

- Turn on automated update pull requests, and require the test suite to pass before one is merged.

### Common mistakes
- Auditing only direct dependencies and missing the vulnerable one two levels down.
- Running `npm audit fix --force` blindly. It can install breaking major versions, so review the change and run tests.
- Ignoring a finding because it is "only a dev dependency" without checking whether the code ships in the build.

### Key terms
- **Transitive dependency**: a library pulled in by another library.
- **SCA**: software composition analysis, scanning dependencies for known vulnerabilities.
- **Lockfile**: a file recording the exact dependency versions to install.
- **VEX**: a statement of whether a product is affected by a given vulnerability.

## Lesson 4: Software bills of materials and supply chain risk

You cannot patch what you do not know you are running.

### Key ideas
- A **software bill of materials (SBOM)** is a list of the components inside a piece of software, with their names, versions, suppliers and relationships, like an ingredients list.
- The two common formats are **SPDX** (a Linux Foundation standard) and **CycloneDX** (from OWASP). The US NTIA published the minimum elements an SBOM should contain.
- An SBOM's main use is speed. When a new CVE appears, searching stored SBOMs answers "which of our products contain this library?" in minutes instead of days.
- A **supply chain attack** compromises software before the victim receives it. Examples: the SolarWinds Orion update (2020), where attackers inserted malicious code into the vendor's build process, and the `xz` compression library backdoor (CVE-2024-3094), added by an account that had spent years earning maintainer trust, and caught before it reached most stable releases.
- Common package-level attacks: **typosquatting** (a malicious package named almost like a popular one), **dependency confusion** (a public package with the same name as an internal one, chosen by the package manager because its version number is higher), a **hijacked maintainer account**, and a malicious update to a trusted package.
- **Provenance** is proof of where and how an artifact was built. The **SLSA** framework (Supply-chain Levels for Software Artifacts) sets levels for build integrity and provenance.
- Vet new dependencies: how widely used and maintained is it, who publishes it, and does it really need to exist?

### In practice
- Generate an SBOM for a project or container image and store it with the release:

```bash
syft dir:. -o cyclonedx-json > sbom.cdx.json
grype sbom:sbom.cdx.json
```

- Keep internal package names reserved on the public registry, or configure the package manager to take internal names only from the internal source.
- Pin dependency versions and review the dependency changes in every pull request.

### Common mistakes
- Producing an SBOM once and never keeping it current or searchable.
- Trusting a package because it is popular. Popularity makes it a better target.
- Updating every dependency to the newest version the minute it appears. A short delay lets the community catch a malicious release.

### Key terms
- **SBOM**: a software bill of materials, a list of the components in software.
- **SPDX, CycloneDX**: the two common SBOM formats.
- **Typosquatting**: a malicious package with a name close to a real one.
- **Dependency confusion**: tricking a build into fetching a public package instead of an internal one.
- **Provenance**: verifiable evidence of how and where software was built.

## Lesson 5: Protecting build pipelines and package sources

A build pipeline holds the keys to production, so attackers treat it as a shortcut.

### Key ideas
- A **CI/CD pipeline** builds, tests and deploys code, and usually holds deployment credentials. Whoever can change the pipeline or a step in it can ship code, so protect it as a production system (module 51).
- **Protect the source**: require pull requests and review on the main branch, require signed commits or verified identities where practical, and use multi-factor authentication for every developer account.
- **Least-privilege pipeline credentials**: give each job only the permissions it needs, prefer short-lived OIDC tokens to stored cloud keys, and never let a pull request from an untrusted fork run with access to secrets.
- **Pin third-party actions and plugins** to a full commit SHA or an immutable version instead of a mutable tag, because a tag can be moved to malicious code later. Review them like any dependency.
- **Control package sources**: use a private registry or proxy as the only place builds fetch from, with an allow-list of upstream sources and hash checking against the lockfile.
- **Sign and verify** artifacts. Tools such as Sigstore (`cosign`) sign container images and releases so deployment can refuse anything that was not built by your pipeline.
- Build in clean, short-lived runners, keep build logs free of secrets (mask them) and keep pipeline definitions in version control with the same review as code.
- Detect misuse: alert on changes to pipeline files, new deployment credentials, unusual build times and builds outside normal hours.

### In practice
- A restrictive GitHub Actions workflow: read-only token by default, actions pinned to a commit, and no secrets in logs. The SHA below is an invented placeholder:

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

- Verify a signed container image before it is deployed:

```bash
cosign verify --key cosign.pub registry.example.internal/webapp:1.4.2
```

### Common mistakes
- Giving the pipeline an administrator-level cloud key "to make deployments easy".
- Letting any contributor edit the pipeline file in the same pull request that the pipeline will then run with secrets.
- Signing artifacts but never checking the signature at deploy time, which gives no protection.

### Key terms
- **CI/CD pipeline**: automated build, test and deployment of software.
- **OIDC federation**: getting short-lived access from a trusted identity instead of storing a key.
- **Pinning**: fixing a dependency or action to an exact, immutable version or commit.
- **Artifact signing**: attaching a verifiable signature to a build output.

## Lesson 6: Build provenance and signing

Scanning a package for known flaws is not enough if you cannot tell where it came from. Provenance and signing let you check who built an artefact, from which source and how.

### Key ideas
- **Provenance** is a signed statement about how an artefact was built: the source repository and commit, the build system, and when. A **signature** shows the artefact or statement was not altered after signing and ties it to an identity.
- An **SBOM** (software bill of materials) lists what is inside software. Provenance says how it was made. They answer different questions and are used together.
- **SLSA** (Supply-chain Levels for Software Artifacts, pronounced "salsa") is a framework with levels for build integrity. In version 1.0 the Build track has levels 1 to 3: provenance exists (L1), provenance is signed and produced by a hosted build platform (L2), and builds run on hardened infrastructure that stops one build from affecting another (L3).
- An **attestation** is a signed claim about an artefact. The **in-toto** format is a common way to write them, and SLSA provenance is one type.
- **Sigstore** is an open project for signing. Its `cosign` tool can sign container images. In **keyless signing**, a short-lived certificate is issued after the build proves its identity through OpenID Connect, and the signing event is recorded in a public transparency log (Rekor). This avoids storing a long-lived private key where it could be stolen.
- **Verification** is the control that matters. A signature nobody checks protects nothing. Verify at deployment time and state exactly which identity and issuer you accept.
- Signing proves origin, not safety. A signed artefact from your own pipeline can still contain a vulnerability, so keep scanning.

### In practice
- Have your CI system generate provenance for release builds, and sign images and release files.
- Make the deployment step (or an admission controller in Kubernetes) refuse artefacts that fail verification.
- Keep the policy narrow: accept only your organisation's repository and workflow, not any valid signature.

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

### Key terms
- **Provenance**: a record of how, where and from what an artefact was built.
- **Attestation**: a signed statement about an artefact.
- **SLSA**: a framework of levels that rate build integrity.
- **Keyless signing**: signing with a short-lived certificate tied to an identity instead of a stored key.
- **Transparency log**: a public, append-only record of signing events.

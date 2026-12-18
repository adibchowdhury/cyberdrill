# Module 51: Secure Software Development

Most vulnerabilities in applications are put there by ordinary mistakes made while building them, and they are far cheaper to remove before release than after. **Secure software development** builds security into every stage of how software is planned, written, tested and shipped, instead of checking it once at the end. This module covers the secure development lifecycle, security requirements and threat modelling with STRIDE, secure coding and code review, the main kinds of automated testing, and fitting those checks into a CI/CD pipeline. Examples use invented applications and the documentation address ranges (192.0.2.0/24 and 198.51.100.0/24), and the defensive view only.

## Lesson 1: The secure development lifecycle

Fixing a flaw in a design costs a conversation. Fixing it in production costs an incident.

### Key ideas
- A **secure development lifecycle** (SDL or secure SDLC) adds security activities to each stage of building software: requirements, design, coding, testing, release and maintenance.
- **Shift left** means moving security checks earlier, towards design and coding, where problems are cheapest to fix. It does not mean dropping later checks: production monitoring and testing stay.
- Well-known frameworks give a shared checklist. The NIST **Secure Software Development Framework** (SSDF, SP 800-218) groups practices into preparing the organisation, protecting the software, producing well-secured software and responding to vulnerabilities. OWASP **SAMM** and Microsoft's SDL are others.
- Security is a shared job. Developers write and fix code, security staff set standards and advise, and product owners decide what risk is acceptable.
- Each stage has a typical security activity: requirements (security requirements), design (threat modelling), coding (secure coding standards, code review), testing (SAST, DAST, dependency checks) and release (signing, configuration checks, an approved change).
- The process also covers **response**: how a reported vulnerability in released software is received, triaged, fixed and communicated (module 47).

### In practice
- Ask where a team's security work actually happens today. Often it is one scan a week before release, which is late.
- Write down which security activity belongs to which stage, who does it and what evidence it leaves.
- Treat a security bug like any other defect: record it in the same tracker, with an owner and a priority.

### Common mistakes
- Running a penetration test as the only security activity, just before launch, when changes are expensive.
- Making security the sole job of a separate team that developers never talk to.
- Writing a process that nobody can follow in a normal sprint.

### Key terms
- **Secure SDLC**: a development process with security activities at each stage.
- **Shift left**: doing security work earlier in the lifecycle.
- **SSDF**: the NIST Secure Software Development Framework (SP 800-218).
- **Defect**: a flaw in software; a security defect is a vulnerability.

## Lesson 2: Security requirements and threat modelling with STRIDE

You cannot test for a requirement nobody wrote down.

### Key ideas
- A **security requirement** states what the system must do to stay safe, in a way that can be checked: "All sessions expire after 15 minutes of inactivity" is testable, "the app must be secure" is not.
- Good sources of requirements are the data being handled (module 59), laws and standards that apply (module 79) and the **OWASP Application Security Verification Standard** (ASVS), a list of verifiable controls in levels of increasing rigour.
- **Threat modelling** is a structured way to ask what can go wrong before building. A common set of questions: what are we building, what can go wrong, what are we going to do about it, did we do a good enough job.
- Start with a simple **data flow diagram**: users, processes, data stores, and the arrows between them. Mark each **trust boundary**, a line where data crosses from one level of trust to another (internet to web server, web server to database).
- **STRIDE** is a checklist of six threat types to apply to each element and each arrow: **S**poofing (pretending to be someone else), **T**ampering (changing data), **R**epudiation (denying an action with no proof), **I**nformation disclosure (leaking data), **D**enial of service, and **E**levation of privilege (gaining rights not granted).
- Each STRIDE type is the opposite of a security property: spoofing against authentication, tampering against integrity, repudiation against non-repudiation or logging, disclosure against confidentiality, denial of service against availability, elevation against authorisation.
- Each threat gets a response: mitigate it, remove the feature, transfer the risk or accept it with an owner's sign-off (module 78).

### In practice
- Model a small feature on a whiteboard in 30 minutes rather than the whole system in a month.
- Example for a login form posting to a web server at 198.51.100.20: spoofing (stolen password) leads to a requirement for multi-factor authentication; repudiation (a user denies an action) leads to a requirement to log sign-ins and changes with user and time; information disclosure (error messages reveal valid usernames) leads to identical error text for wrong user or wrong password.
- Record threats and decisions as tickets, so they are tracked and revisited when the design changes.

### Common mistakes
- Modelling the code rather than the data and trust boundaries.
- Listing threats and then never turning them into requirements or tests.
- Doing it once at the start and never updating it as the design changes.

### Key terms
- **Threat model**: a structured analysis of what can go wrong with a design.
- **Trust boundary**: a point where data passes between different levels of trust.
- **STRIDE**: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.
- **ASVS**: the OWASP Application Security Verification Standard.

## Lesson 3: Secure coding practices and code review

Most of secure coding comes down to not trusting input and not leaking secrets.

### Key ideas
- **Validate input** on the server, by allowing only what is expected (type, length, range, format). Client-side checks only help users; an attacker skips them.
- **Encode output** for where it will be shown (HTML, URL, SQL, shell), and use **parameterised queries** rather than building SQL by joining strings (module 50).
- **Authenticate and authorise on the server for every request**, never rely on a hidden button or a client-supplied role.
- Use well-reviewed libraries for **cryptography**, password hashing and sessions. Never invent your own.
- Keep **secrets** (passwords, API keys, tokens) out of source code and out of logs. Load them from a secrets manager or the environment (module 54).
- **Fail safely**: on an error, deny access, show a generic message to the user, and write the detail to a log.
- Follow **least privilege** for the application's own accounts: a web app rarely needs administrator rights on its database.
- **Code review** is a second person reading a change before it merges. A short checklist helps: is input validated, is access checked, are secrets absent, are errors handled, is anything logged that should not be.
- Review is most effective on small changes and on risky areas: authentication, access control, payments, file handling and anything that parses untrusted data.

### In practice
- The difference between unsafe and safe database access, shown in Python:

```python
# Unsafe: user input becomes part of the SQL text
cur.execute(f"SELECT * FROM users WHERE name = '{name}'")

# Safer: the value is passed separately and never treated as SQL
cur.execute("SELECT * FROM users WHERE name = %s", (name,))
```

- Agree a team coding standard, such as the OWASP Secure Coding Practices checklist, and link it from the pull request template.
- Make security comments specific: say what is wrong, why it matters and how to fix it.

### Common mistakes
- Hard-coding a key "just for testing" and committing it, where it stays in history.
- Logging whole requests, including passwords, tokens or personal data.
- Reviewing only style and logic and skipping the security checks.

### Key terms
- **Input validation**: checking data against what is expected before using it.
- **Parameterised query**: a database query that keeps values separate from the SQL command.
- **Least privilege**: giving only the access needed.
- **Code review**: a peer reading a change before it is merged.

## Lesson 4: SAST, DAST and dependency scanning

Automated tools find the common problems quickly, and people find the rest.

### Key ideas
- **SAST** (static application security testing) reads source code or compiled code without running it, looking for risky patterns such as string-built SQL or hard-coded secrets. It works early and points to the exact line, but it can raise **false positives** and misses problems that only appear at run time.
- **DAST** (dynamic application security testing) tests a **running** application from the outside, sending requests and watching responses, such as missing security headers or error messages that reveal too much. It needs a running test environment and does not show the line of code at fault.
- **IAST** places an agent inside the running application during tests to combine both views, and is less common.
- **SCA** (software composition analysis), or dependency scanning, lists the third-party libraries an application uses and matches them to known vulnerabilities (module 54). Most of a modern application's code is other people's.
- **Secret scanning** looks for keys and tokens committed to a repository.
- No single tool is enough, because each sees different problems. Use several, and tune them so developers trust the results.
- Triage results the same way as other findings (module 49): confirm it is real, rank by impact and exposure, assign an owner and record the decision.
- Only run DAST against applications you own or are authorised to test, and in a test environment where possible.

### In practice
- Example commands for the defender's own project (tool names and options as in their current documentation):

```bash
# SAST: scan the source tree with Semgrep rules
semgrep scan --config auto .

# SCA: list known-vulnerable packages in a Node.js project
npm audit

# SCA for Python
pip-audit -r requirements.txt

# Secret scanning of a Git repository
gitleaks detect --source .
```

- Run SAST and dependency checks on every pull request. Run DAST against a staging copy on a schedule or before release.
- Keep a record of why a finding was marked as not an issue, so the same finding is not re-argued each time.

### Common mistakes
- Switching on every rule at once, burying developers in noise until they ignore all of it.
- Treating a clean scan as proof the application is secure.
- Scanning production with a DAST tool that sends many requests, causing slowdowns.

### Key terms
- **SAST**: testing source code without running it.
- **DAST**: testing a running application from outside.
- **SCA**: finding known-vulnerable third-party components.
- **False positive**: a finding that is not a real problem.

## Lesson 5: Fitting security into CI/CD

If a check is not automatic, it is eventually skipped.

### Key ideas
- A **CI/CD pipeline** (continuous integration and delivery) builds, tests and releases code automatically on every change. It is the natural place to run security checks, because every change passes through it.
- Common pipeline stages with security checks: on commit (secret scanning, linting), on pull request (SAST, dependency scan, unit tests including security tests), on build (container image scan, signing) and before release (DAST on staging, configuration checks).
- A **quality gate** blocks a merge or release when a rule fails, for example "no new high-severity findings and no known-exploited vulnerable dependency". Set gates so they stop real risk without blocking everything.
- Protect the pipeline itself (module 54): limit who can change it, keep pipeline secrets in a vault, require reviews for workflow changes and use short-lived credentials.
- Use **branch protection**: require a pull request, review by another person and passing checks before code reaches the main branch.
- Give developers fast feedback inside their tools: results in the pull request, not a report weeks later.
- Measure the programme: time to fix findings, number of findings per release and how many reach production.

### In practice
- A minimal example in GitHub Actions syntax that runs a dependency check and a secret scan on each pull request (the action versions shown are placeholders; pin the versions your team has approved):

```yaml
name: security-checks
on: pull_request
permissions:
  contents: read
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Dependency audit
        run: npm audit --audit-level=high
      - name: Secret scan
        run: |
          docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest detect --source /repo
```

- Start by reporting only, watch the results for a few weeks, then turn on blocking for the most serious findings.
- Create an agreed path for exceptions, with an owner, a reason and an end date.

### Common mistakes
- Giving the pipeline broad permissions, so a compromised workflow can change everything.
- Blocking on every medium finding from day one, so teams find ways around the gate.
- Letting scans run but nobody read or act on the output.

### Key terms
- **CI/CD**: automated building, testing and releasing of code.
- **Quality gate**: a rule that stops a change from moving forward when a check fails.
- **Branch protection**: repository rules that require review and passing checks before merging.
- **Pipeline**: the automated steps from commit to release.

## Lesson 6: Security champions programs and fixing findings at developer speed

Scanners find problems, but developers fix them. A security team that is outnumbered by developers has to work through them, not around them.

### Key ideas
- A **security champion** is a developer (or tester) who volunteers to be the first point of contact for security in their own team. They are not a full-time security engineer, and they do not become the person who fixes everything. They spread knowledge, raise questions early and connect the team to the security team.
- Typical champion tasks: join design reviews and ask the threat-modelling questions from lesson 2, help the team read scanner results, keep a short list of the team's top risks and bring recurring problems back to the security team.
- A programme needs **support**, or it fades. Give champions agreed time (for example a few hours a month), regular training, a place to ask questions, recognition from their managers and a say in which checks the pipeline runs.
- **Fix at developer speed** means findings arrive where developers already work, at the moment they can act: a comment on the pull request, an issue in the team's tracker, a failing check with a clear message. A PDF report weeks after release is too late and too easy to ignore.
- A good finding says what is wrong, where (file and line), why it matters, how to fix it and how to confirm the fix. Link to a short example of the safe pattern, not just a rule number.
- Cut **noise**. Developers learn to ignore tools that cry wolf. Tune rules, suppress known false positives with a recorded reason and reviewer, and start with the few rules that catch real, serious problems.
- Set **service levels** for fixes by severity and exposure (module 47), and agree them with engineering managers, so security work competes fairly with feature work instead of being added on top.
- Where the same mistake keeps appearing, fix the cause once: a shared library that handles input safely, a secure template for new services or a pipeline check that blocks the pattern. This scales better than fixing each instance.
- Measure **outcomes**, not activity: time to fix by severity, the number of repeat findings of the same type, how many serious flaws reach production and the share of teams with an active champion. Counting how many training sessions were held tells you little about risk.
- Keep reviews **blameless**. When a serious flaw ships, ask how the process allowed it and what check would have caught it, not who wrote it.

### In practice
- Start small: ask one developer in each team who is already interested in security to volunteer, and hold a monthly 30-minute meeting where champions share what they saw.
- Give each champion a one-page checklist for their team: threat-model new features, review dependencies, check secrets handling, read the latest scan results.
- Route findings into the existing tracker with a standard template:

```text
Title:    Unsanitised input reaches SQL query in orders/search.py:42
Severity: High (internet-facing service)
Fix:      Use a parameterised query (example: docs/secure-patterns/sql.md)
Verify:   Re-run the SAST job; the finding should close on the next pull request
Due:      14 days (per the agreed service level for High)
```

- Review the top five finding types each quarter and decide, for each, whether a library, a template or a pipeline rule would remove it for good.

### Common mistakes
- Naming a champion without time, training or support, so the role becomes unpaid extra work.
- Treating champions as the people who must fix every security issue for their team.
- Sending developers a long report with no file, line or fix guidance.
- Leaving noisy rules on, so real findings are lost among false ones.
- Measuring success by the number of findings opened rather than by risk removed.

### Key terms
- **Security champion**: a developer who acts as their team's link to security.
- **Shift left**: moving security checks earlier in the development process, where fixes are cheaper.
- **False positive**: a finding that reports a problem that does not exist.
- **Service level (for fixes)**: the agreed time within which a finding of a given severity must be fixed.
- **Paved road**: a secure, supported default (template, library or pipeline) that makes the safe way the easy way.

# Module 51: Secure Software Development

Most vulnerabilities in applications are put there by ordinary mistakes made while building them, and they are far cheaper to remove before release than after. **Secure software development** builds security into every stage of how software is planned, written, tested and shipped, instead of checking it once at the end. This module covers the secure development lifecycle, security requirements and threat modelling with STRIDE, secure coding and code review, the main kinds of automated testing, and fitting those checks into a CI/CD pipeline. Examples use invented applications and the documentation address ranges (192.0.2.0/24 and 198.51.100.0/24), and the defensive view only.

## Lesson 1: The secure development lifecycle

Module 50 showed how web applications break. This module asks the question a defender faces one step earlier: how do those weaknesses get into the code, and how does a team stop putting them there? You will follow one invented team, the developers of Harbour Books, the online bookshop from module 50, as they add a "return a book" feature to `portal.example.com`. By the end of this lesson you should be able to describe what a secure development lifecycle is, where security work belongs in it, and who does it.

### Why fixing late costs more

Suppose the Harbour Books team builds the return feature in three weeks and hands it to a penetration tester the day before launch. The tester finds that any signed-in customer can request a return for someone else's order simply by changing the order number in the address. The flaw is not a typo. The whole feature was designed on the assumption that the order number alone identifies who is asking, and the code, the database queries and the tests were all built on that assumption.

Now compare the cost at three moments. If someone had asked "who is allowed to request a return?" in the planning meeting, the fix would have cost one sentence in a requirements document. If it had been found during coding, a developer would have added an ownership check to a handful of functions. Found the day before launch, it means reworking code that other code now depends on, delaying the release and retesting everything. Found after launch, it also means an incident: logs to read, customers to notify and possibly a regulator to inform. The same flaw costs more the later it is found, because more work has been built on top of it.

### What a secure development lifecycle is

Software is not written in one step. It moves through stages: deciding what to build (**requirements**), deciding how (**design**), writing it (**coding**), checking it (**testing**), putting it into use (**release**) and looking after it afterwards (**maintenance**). The set of stages a team follows is its **software development lifecycle**. A **secure development lifecycle**, shortened to **secure SDLC** or SDL, adds a small number of security activities to each stage, so that security is built in as the software grows instead of being inspected once at the end.

The activities are modest at each stage. In requirements, the team writes down what the feature must do to stay safe. In design, it thinks through what could go wrong, a practice called threat modelling that lesson 2 teaches. In coding, developers follow agreed secure coding habits and a second person reviews each change (lesson 3). In testing, automated tools look for known kinds of flaw (lesson 4). At release, the team checks the configuration and confirms the build came from the approved process. The stages are not a strict one-way line, and teams that release small changes every few days run through them in a loop, but the idea is the same: every stage has a security question attached to it.

### Shift left

You will often hear the phrase **shift left**. Picture the stages in a row, with requirements on the left and release on the right. Shifting left means moving security checks towards the left-hand end, where flaws are cheapest to fix. The Harbour Books ownership flaw is the example: the check "can this customer see this order?" belongs in the requirement and the design, not only in the final test.

Shifting left does not mean dropping the later checks. A tester can still find what a design review missed, and monitoring in production can still catch what testing missed. The point is to add earlier checks so that fewer problems survive to the later ones.

### Frameworks that give a shared checklist

Few teams invent their process from nothing. Several published frameworks list what a mature secure process includes, and the main ones are worth knowing by name. The US National Institute of Standards and Technology (NIST) publishes the **Secure Software Development Framework**, usually called the **SSDF** and numbered SP 800-218. It groups practices into four sets: preparing the organisation (people, tools and rules are ready), protecting the software (the code and the build are guarded from tampering), producing well-secured software (the design, coding and testing practices above) and responding to vulnerabilities (what to do when a flaw is reported in released software). OWASP, the community behind many web security guides, publishes **SAMM**, a model that lets a team score how mature each security practice is and plan what to improve next. Microsoft publishes its own Security Development Lifecycle, which influenced much of the field. They differ in detail, but they all agree on the shape you have just seen.

### Who does what

Secure development is not one team's job. Developers write the code and fix the flaws. A security team sets standards, supplies tools and advises on risky designs. A product owner, the person who decides what the team builds and in what order, decides how much risk the business will accept for a feature, and agrees time for security work in the schedule. Problems arise when security is treated as a separate team's job that developers meet only at the end, because the people who can prevent flaws are the ones writing the code.

The process also continues after release. When a customer or researcher reports a weakness in the live portal, someone must receive the report, decide how serious it is, fix it, release the fix and say so. Module 47 covered how those reports are triaged, and the secure lifecycle simply treats it as the final loop of the same process.

### In practice

- Ask where a team's security work actually happens today. Often the honest answer is one scan a week before release, which is late.
- Write down which security activity belongs to which stage, who does it and what evidence it leaves. A table with four columns (stage, activity, owner, evidence) fits on one page.
- Treat a security bug like any other defect: record it in the same tracker as ordinary bugs, with an owner and a priority, so it competes for time openly.

### Common mistakes

- Running a penetration test as the only security activity, just before launch, when changes are most expensive.
- Making security the sole job of a separate team that developers never talk to.
- Writing a process so heavy that nobody can follow it in a normal two-week sprint, so it is quietly ignored.

### Key ideas

- A secure development lifecycle adds security activities to each stage of building software: requirements, design, coding, testing, release and maintenance.
- Flaws cost more the later they are found, because more work has been built on top of them.
- Shift left means adding earlier checks, not removing later ones.
- Frameworks such as the NIST SSDF (SP 800-218) and OWASP SAMM give teams a shared checklist.
- Developers, security staff and product owners each have a part, and the process includes responding to reported vulnerabilities.

### Key terms

- **Secure SDLC**: a development process with security activities at each stage.
- **Shift left**: doing security work earlier in the lifecycle.
- **SSDF**: the NIST Secure Software Development Framework (SP 800-218).
- **Defect**: a flaw in software; a security defect is a vulnerability.

## Lesson 2: Security requirements and threat modelling with STRIDE

The Harbour Books team now has a new feature to design. This lesson teaches the two early activities that stop flaws such as the order-number problem from lesson 1: writing security requirements, and threat modelling. By the end you should be able to write a requirement that can be tested, draw a simple data flow diagram of a feature, and use the STRIDE checklist to find threats in it.

### Requirements that can be checked

A **security requirement** is a statement of what the system must do to stay safe. The test of a good one is that someone can check it. "The portal must be secure" cannot be checked, so nobody can build it or test it. "A customer can view and return only their own orders" can be checked: sign in as customer A, try to open customer B's order and confirm it is refused. "Sessions expire after 15 minutes of inactivity" can be checked with a stopwatch.

Where do requirements come from? Three sources cover most of them. The data the feature handles: card details and addresses need stronger protection than a public book title, which links to data classification in module 59. The laws and standards that apply to the business, which module 79 covers. And published lists of controls. The best known is the **OWASP Application Security Verification Standard (ASVS)**, a catalogue of verifiable security requirements for web applications, arranged in three levels of increasing rigour. Level 1 is a baseline for every application, and levels 2 and 3 add more for applications that hold sensitive data or carry higher risk. A team can pick the level that suits the application, then copy the matching requirements instead of inventing them.

### Asking what can go wrong

Requirements written from a checklist cover the known problems. **Threat modelling** finds the ones specific to this design. It is a structured way of asking four questions before building: what are we working on, what can go wrong, what are we going to do about it, and did we do a good enough job? It does not need special software. A whiteboard and thirty minutes with a developer, a tester and someone from security will do.

Start with a **data flow diagram**, a simple picture of the feature. For the return feature it has four parts: the customer's browser, the web application, the database that stores orders and a mail service that sends the return label. Draw an arrow for each way data moves between them: the browser sends a return request to the web application, the application reads and writes the database, and the application asks the mail service to send an email. Then mark each **trust boundary**, a line where data crosses from one level of trust to another. The line between the internet and the web application is one: the application cannot trust anything that arrives from a browser. The line between the web application and the database is another. Trust boundaries are where most attacks happen, so they are where you look hardest.

### The STRIDE checklist

A blank page "what can go wrong?" is hard to answer, so threat modellers use a checklist. **STRIDE** is the best known, and each letter names a type of threat:

| Letter | Threat | What it means | Property it breaks |
| --- | --- | --- | --- |
| S | Spoofing | Pretending to be someone else | Authentication |
| T | Tampering | Changing data you should not | Integrity |
| R | Repudiation | Denying an action when nobody can prove otherwise | Accountability and logging |
| I | Information disclosure | Seeing data you should not | Confidentiality |
| D | Denial of service | Making the system unavailable | Availability |
| E | Elevation of privilege | Gaining rights you were not granted | Authorisation |

You walk through each element and each arrow on the diagram and ask whether each letter applies. Take the arrow where the browser sends the return request to the web application, at 198.51.100.20. Spoofing: could someone send the request while pretending to be another customer, perhaps with a stolen password? Tampering: could the order number in the request be changed? Repudiation: if a customer says "I never requested that return", can we prove otherwise? Information disclosure: do error messages reveal whether an email address has an account? Denial of service: could someone send thousands of requests and slow the portal for everyone? Elevation of privilege: could an ordinary customer reach the staff page that approves refunds?

### From threats to decisions

Each threat you find needs a decision. There are four. You can **mitigate** it by adding a control: spoofing leads to a requirement for multi-factor authentication, tampering with the order number leads to a requirement that every request checks the order belongs to the signed-in customer, and repudiation leads to a requirement to log each return with the user and the time. You can remove the feature that creates the threat. You can transfer the risk, for example by insurance or by using a payment provider that holds the card data. Or you can accept it, which should be a written decision signed by someone with the authority to accept that risk, as module 78 describes.

The result is a short list of new requirements and tests, recorded as tickets in the same tracker as other work. That is what makes the model useful: a list of threats that nobody turns into a requirement or a test has changed nothing.

### In practice

- Model a small feature on a whiteboard in 30 minutes rather than the whole system in a month. Small models get finished and kept up to date.
- Example for the login step posting to a web server at 198.51.100.20: spoofing (a stolen password) leads to a requirement for multi-factor authentication; repudiation leads to a requirement to log sign-ins and changes with user and time; information disclosure (error messages that reveal valid usernames) leads to identical error text for a wrong user or a wrong password.
- Record threats and decisions as tickets, so they are tracked and revisited when the design changes.

### Common mistakes

- Modelling the code rather than the data and trust boundaries, which drowns the session in detail.
- Listing threats and then never turning them into requirements or tests.
- Doing it once at the start and never updating it as the design changes.

### Key ideas

- A security requirement must be checkable, or nobody can build or test it.
- ASVS gives a ready catalogue of requirements at three levels of rigour.
- Threat modelling draws a data flow diagram, marks the trust boundaries and asks what can go wrong at each point.
- STRIDE is a six-part checklist: spoofing, tampering, repudiation, information disclosure, denial of service and elevation of privilege.
- Each threat gets a decision: mitigate, remove, transfer or accept with sign-off.

### Key terms

- **Threat model**: a structured analysis of what can go wrong with a design.
- **Trust boundary**: a point where data passes between different levels of trust.
- **STRIDE**: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.
- **ASVS**: the OWASP Application Security Verification Standard.

## Lesson 3: Secure coding practices and code review

With requirements and a threat model in hand, the Harbour Books developers start writing code. Most of the flaws that reach production are not exotic. They come from a short list of habits: trusting input, forgetting to check who is asking, leaking secrets and failing in an unsafe way. This lesson teaches the habits that prevent them, and the review that catches what slips through. By the end you should be able to explain each habit, recognise the unsafe version in code, and run a security-focused code review.

### Never trust what arrives

Everything that comes from outside the application is **input**: form fields, the address and its parameters, cookies, uploaded files and data from other systems. A developer must treat all of it as possibly hostile. Module 50 showed what happens when it is trusted: input that becomes part of a database command, or part of a page, lets an attacker run their own instructions.

The first defence is **input validation**: check each value against what is expected before using it. A return request has an order number, and the application knows it should be a whole number of up to eight digits. Anything else is rejected. The best approach is to list what is allowed, rather than trying to list every bad value, because attackers are more inventive than any list. Validation must happen on the **server**. Checks in the browser help honest users by catching typos, but an attacker does not use your page. They send requests directly, so the browser's checks are skipped.

The second defence is **output encoding**: when data is placed into a page, a command or a query, convert it so that it can only be read as data. A customer who types `<script>` into a return reason must see those characters displayed, not run. Modern web frameworks encode output automatically, as long as developers do not switch the protection off. For databases, the safe tool is the **parameterised query**, which sends the SQL command and the values separately so a value can never become part of the command:

```python
# Unsafe: user input becomes part of the SQL text
cur.execute(f"SELECT * FROM users WHERE name = '{name}'")

# Safer: the value is passed separately and never treated as SQL
cur.execute("SELECT * FROM users WHERE name = %s", (name,))
```

In the first line, a name containing a quote character and extra SQL changes what the database does. In the second, the database receives the command first and the value second, so the same text is just a name that matches nobody.

### Check who is asking, on the server, every time

The ownership flaw from lesson 1 comes from skipping this step. **Authentication** confirms who the user is, and **authorisation** decides what that user may do. Both must happen on the server, for every request. It is not enough to hide the "return" button for orders that belong to someone else, because an attacker can send the request without ever seeing the page. A role or user ID supplied by the browser must never be trusted either. The server should take the user's identity from its own session record and look up whether that user owns order 1042 before doing anything.

The same applies to the application's own access. The Harbour Books web application connects to its database with an account of its own. If that account is a database administrator, any flaw in the code gives an attacker administrator rights. **Least privilege** means giving the account only what it needs, such as reading and updating the orders table and nothing else.

### Keep secrets out of code, and use trusted building blocks

A **secret** is a password, API key or token that proves the application's identity to another system. Developers sometimes paste one into the source code "just for testing". It then travels everywhere the code goes, including the version history, where deleting it later does not remove it. Secrets belong in a secrets manager or the environment, loaded when the application starts, and never in logs either. Module 54 covers this in depth.

The same caution applies to cryptography. Writing your own way to store passwords or encrypt data almost always produces something weaker than the well-reviewed libraries that experts have tested for years. Use the standard library or framework functions for password hashing, random tokens and sessions, and do not design your own.

### Fail safely

Errors happen: the database is slow, a file is missing, an input is malformed. The question is what the application does next. **Failing safely** means it denies access rather than granting it, shows the user a short generic message, and writes the detail to a log that only staff can read. An error page that prints a stack trace and database table names hands an attacker a map. An error handler that, on any failure, lets the request continue as if the check had passed turns a small bug into an open door.

### Code review

**Code review** means a second person reads a change before it is merged into the main code. It catches mistakes the author cannot see, and spreads good habits across the team. A short security checklist keeps reviews consistent: is input validated, is access checked on the server, are secrets absent, are errors handled safely, and is anything logged that should not be, such as passwords or card numbers?

Review works best on small changes, because a reviewer reading 50 lines concentrates, and one reading 2,000 skims. Spend the most care on risky areas: authentication, access control, payments, file handling and anything that parses untrusted data. When a reviewer finds a problem, the comment should say what is wrong, why it matters and how to fix it, so the author learns instead of just obeying.

### In practice

- Agree a team coding standard, such as the OWASP Secure Coding Practices checklist, and link it from the pull request template so reviewers see it.
- Search the codebase for string-built queries: any place that joins text with user input before passing it to a database is worth reading closely.
- Make security comments specific. "Line 42 builds SQL from `order_id`; use a parameterised query as in `orders/get.py`" is useful. "Looks insecure" is not.

### Common mistakes

- Hard-coding a key "just for testing" and committing it, where it stays in the history.
- Logging whole requests, including passwords, tokens or personal data.
- Reviewing only style and logic and skipping the security checks.

### Key ideas

- Validate input on the server by allowing only what is expected; browser checks are for convenience.
- Encode output and use parameterised queries so data can never be read as commands.
- Authenticate and authorise on the server for every request, and give the application only the privileges it needs.
- Keep secrets out of code and logs, use reviewed libraries for cryptography, and fail safely.
- Code review with a security checklist catches what authors miss, especially on small changes to risky areas.

### Key terms

- **Input validation**: checking data against what is expected before using it.
- **Parameterised query**: a database query that keeps values separate from the SQL command.
- **Least privilege**: giving only the access needed.
- **Code review**: a peer reading a change before it is merged.

## Lesson 4: SAST, DAST and dependency scanning

Reviewers are careful but human, and a busy team ships many changes. Automated tools check every change the same way, at any hour, and find the common problems in seconds. This lesson explains the main kinds of tool, what each can and cannot see, and how to handle the results. By the end you should be able to choose the right tool for a given question and explain why one is never enough.

### Reading the source: SAST

**SAST**, static application security testing, reads source code, or the compiled form of it, without running the program. It looks for risky patterns, such as a query built by joining strings, a hard-coded password or a call to a weak encryption function, and reports the file and line. Because it needs only the code, it works as soon as a developer saves a change, and the developer is pointed straight at the problem.

Its weaknesses are as clear as its strengths. A tool reading code cannot know how the program behaves with real data, so it raises **false positives**, findings that are not real problems, and it misses problems that only appear when the running system is configured in a certain way. An example tool is Semgrep, which matches code against rules:

```bash
semgrep scan --config auto .
```

This scans the current folder (`.`) using a set of rules the tool fetches for your project from the Semgrep Registry, its online library of rules. The `--config` option names the rules to use, and `auto` lets the tool choose them. Because `auto` contacts the registry, Semgrep sends usage metrics by default; `--metrics=off` turns that off, which matters if your policy limits what leaves the network. A team that wants fixed, reviewed rules can instead point `--config` at rule files it keeps in its own repository.

### Testing the running application: DAST

**DAST**, dynamic application security testing, works from the outside. It sends requests to a running application, the way an attacker's browser would, and watches the responses. It can see what SAST cannot: a missing security header, a login page that allows unlimited guesses, a server that answers with a detailed error message. It cannot tell you which line of code is responsible, and it needs a running copy of the application to test.

Only run DAST against applications you own or are authorised to test, and ideally against a test copy rather than the live system, because a tool that sends thousands of requests can slow a production service or fill its database with junk.

A third kind, **IAST**, places a small agent inside the running application during testing, so it sees both the code and the traffic. It is less common and mostly found in commercial products.

### Checking the code you did not write: dependency scanning

Open the project folder of any modern application and you will find that most of the code running in it was written by other people. The team's web framework, its date handling and its image tools are all **dependencies**: libraries installed from public package registries. When one of them has a known vulnerability, every application using it inherits the problem, however careful its own developers are.

**SCA**, software composition analysis, also called dependency scanning, lists the libraries an application uses and compares them against databases of known vulnerabilities. Module 54 covers the supply-chain side in depth. Two simple examples:

```bash
npm audit
pip-audit -r requirements.txt
```

`npm audit` sends the project's list of dependencies to the package registry and reports known vulnerabilities, and its `--audit-level` option sets the lowest severity that makes the command fail, which is useful in an automated job. `pip-audit -r requirements.txt` does the same for Python, reading the packages named in a requirements file and checking them against the Python Packaging Advisory Database.

A related check is **secret scanning**, which looks through a repository, including its history, for keys and tokens that should not be there. Gitleaks is a common open-source tool for it:

```bash
gitleaks git .
```

The `git` command scans the commit history of the repository in the folder you give it (`.` is the current folder). Gitleaks also has a `dir` mode for plain folders. Older guides use `gitleaks detect --source .`; since version 8.19.0 that command is deprecated but still works, so you will meet both in real projects.

### One tool is never enough

Each approach sees a different slice. SAST sees code but not behaviour. DAST sees behaviour but not code. SCA sees other people's code but not yours. A clean result from any one is not proof of security, only proof that this tool found nothing. Teams use several, and tune them, because a tool that reports hundreds of unimportant findings teaches developers to ignore all of it. A practical way to think about it is to ask what each tool would have caught in the Harbour Books return feature: SAST would flag a string-built query, DAST would notice a missing header on the live test copy, and SCA would warn about an outdated library, but only the ownership check from lesson 3, reviewed by a person, stops one customer returning another's order.

### Handling the results

A finding is only a claim until someone checks it. Triage each one as module 49 taught: confirm it is real, rank it by impact and exposure, give it an owner and record the decision. If it turns out to be a false positive, write down why, so the same finding does not return and get re-argued at every scan. Most tools let you mark a finding as suppressed with a comment, and that comment is where the reason belongs, because the person who reads it next year will not remember the discussion. Also watch the age of open findings: a high-severity item that has sat untouched for months is a sign that the process, not the tool, is failing.

### In practice

- Run SAST and dependency checks on every pull request. Run DAST against a staging copy on a schedule or before release.
- Start with a small set of rules that catch serious problems, then widen as the team gets used to them.
- Keep a record of why a finding was marked as not an issue, with the name of the person who decided.

### Common mistakes

- Switching on every rule at once, burying developers in noise until they ignore all of it.
- Treating a clean scan as proof the application is secure.
- Scanning production with a DAST tool that sends many requests, causing slowdowns.

### Key ideas

- SAST reads code without running it, finds problems early and names the line, but raises false positives.
- DAST tests the running application from outside, sees configuration and behaviour, and needs a test environment and authorisation.
- SCA matches the libraries you use to known vulnerabilities, and secret scanning finds committed keys.
- Each tool sees a different part of the picture, so use several and tune them.
- Triage every finding, and record why a false positive was dismissed.

### Key terms

- **SAST**: testing source code without running it.
- **DAST**: testing a running application from outside.
- **SCA**: finding known-vulnerable third-party components.
- **False positive**: a finding that is not a real problem.

## Lesson 5: Fitting security into CI/CD

You now have habits, reviews and tools. The remaining problem is consistency: a check that depends on someone remembering to run it will eventually be skipped, usually in the week before a deadline. This lesson shows how the build and release pipeline makes the checks automatic. By the end you should be able to describe a pipeline, say where each check fits, and explain how to set rules that stop real risk without stopping all work.

### What a pipeline is

**Continuous integration** means developers merge their changes into a shared codebase often, and every merge triggers an automatic build and set of tests. **Continuous delivery** extends this so that a change which passes can be released with little manual work. Together they are called **CI/CD**, and the automated sequence of steps from a developer's change to a release is the **pipeline**. Every change passes through it, which is exactly why it is the best place for security checks: nothing reaches users without crossing it.

### Which check goes where

Put each check at the earliest point where it can run, so developers get an answer while they still remember the change. For the Harbour Books return feature, a sensible layout looks like this:

| Stage | Trigger | Security checks |
| --- | --- | --- |
| Commit | A developer pushes code | Secret scanning, linting for obvious mistakes |
| Pull request | A change is proposed for the main code | SAST, dependency scan, unit tests including security tests |
| Build | The application is packaged | Container image scan, signing the output |
| Release | A version is about to go live | DAST against a staging copy, configuration checks |

Fast checks run first and slow checks run later. A secret scan takes seconds and belongs on every push. A DAST run may take an hour and belongs before release, not on every commit. The reasoning is about feedback: a developer who waits an hour for an answer has moved on to other work, while one who sees a failed check within a minute fixes it while the change is still in mind. Secret scanning also matters at the earliest point for a second reason: once a key reaches the shared repository it must be treated as exposed and replaced, so catching it before the push saves a rotation.

### Quality gates

A **quality gate** is a rule that stops a change from moving forward when a check fails. For example: "the pull request cannot merge if the dependency scan finds a high-severity vulnerability that is known to be exploited". Gates turn advice into a requirement, but they have to be set carefully. A gate that blocks on every medium finding from the first day will be bypassed or switched off, because the team cannot ship. The usual approach is to start in **report-only mode**, watch the results for a few weeks to learn what is normal, and then block only on the findings that matter most. Agree a path for exceptions too, with an owner, a reason and an end date, so a justified exception does not become a permanent hole.

### Protecting the pipeline itself

The pipeline has the power to change what runs in production, and it holds secrets such as deployment keys. That makes it a target. If an attacker can change the pipeline's instructions, they can make it ship their code. So protect it like a production system: limit who can edit its configuration, require a review for workflow changes, store its secrets in a vault instead of in the files, and give it short-lived credentials with the least access needed. Module 54 returns to this under supply-chain attacks.

**Branch protection** is the repository setting that guards the main code. It can require that every change arrives as a pull request, that another person approves it and that the checks pass before the merge button works. Without it, a single compromised developer account can push straight to the code that goes live.

### An example workflow

Here is a minimal example for GitHub Actions, a pipeline service built into GitHub, that runs two checks on every pull request. The version numbers are examples (`actions/checkout` has newer major versions than `v4`, and `latest` image tags change without warning); pin the versions your team has approved:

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
          docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest git /repo
```

Read it from the top. `on: pull_request` makes it run whenever a pull request is opened or updated. The `permissions` block gives the job read-only access to the repository, so a compromised step cannot change the code, which is least privilege applied to the pipeline. The two steps then check out the code, fail the job if `npm audit` finds a vulnerability of high severity or above, and scan the repository for secrets. A failed job shows as a red cross on the pull request, and branch protection can make it block the merge.

### Fast feedback and measuring results

Developers act on results that appear inside the tools they already use: a comment on the pull request, a failing check with a clear message. A report that arrives weeks later gets ignored. To know whether the programme works, measure outcomes: how long findings take to fix, how many findings each release has and how many serious ones reach production. If the time to fix is falling and fewer serious flaws reach release, the pipeline is doing its job. If findings pile up unread, the gates are set wrongly or nobody owns the results, and the first thing to fix is who looks at them.

### In practice

- Start by reporting only, watch the results for a few weeks, then turn on blocking for the most serious findings.
- Create an agreed path for exceptions, with an owner, a reason and an end date.
- Review pipeline permissions each quarter: remove access that the checks no longer need.

### Common mistakes

- Giving the pipeline broad permissions, so a compromised workflow can change everything.
- Blocking on every medium finding from day one, so teams find ways around the gate.
- Letting scans run but nobody reads or acts on the output.

### Key ideas

- A CI/CD pipeline builds, tests and releases every change automatically, so it is the natural place for security checks.
- Run each check at the earliest point it can: quick ones on every push, slower ones before release.
- A quality gate blocks a change when a check fails; introduce it in report-only mode, then block on serious findings.
- Protect the pipeline with limited access, reviewed changes, vaulted secrets and short-lived credentials, and use branch protection on the main code.
- Give developers results where they work and measure outcomes, not activity.

### Key terms

- **CI/CD**: automated building, testing and releasing of code.
- **Quality gate**: a rule that stops a change from moving forward when a check fails.
- **Branch protection**: repository rules that require review and passing checks before merging.
- **Pipeline**: the automated steps from commit to release.

## Lesson 6: Security champions programs and fixing findings at developer speed

Scanners find problems, but developers fix them. A security team is usually outnumbered by developers many times over, so it has to work through them, not around them. This lesson covers the people side: how to spread security knowledge through teams, and how to get findings fixed quickly. By the end you should be able to explain what a security champion does, what makes a finding easy to fix and how to tell whether a programme is working.

### The problem of scale

Imagine Harbour Books has 40 developers in six teams and two security engineers. The security engineers cannot review every change or sit in every design meeting. If every security question must go through them, they become a bottleneck, and teams start working around them to keep moving. The answer is not more rules from the centre. It is security knowledge inside each team, so that the first person a developer asks is a colleague at the next desk, and the security engineers are left to handle the hardest questions and to set the standards the whole company shares.

### Security champions

A **security champion** is a developer, or tester, who volunteers to be their team's first point of contact for security. They are not a full-time security engineer, and they do not become the person who fixes everything. Their value is that they are already part of the team and understand its code. They join design reviews and ask the threat-modelling questions from lesson 2, help colleagues read scanner results, keep a short list of the team's top risks and bring recurring problems back to the security team.

A programme needs support, or it fades. Champions need agreed time, for example a few hours a month, regular training, a place to ask questions, recognition from their managers and a say in which checks the pipeline runs. A champion with no time and no backing is just unpaid extra work, and that person will stop.

### Fixing at developer speed

A finding that arrives in a PDF report weeks after release is easy to ignore. **Fixing at developer speed** means findings arrive where developers already work and at the moment they can act: a comment on the pull request, an issue in the team's tracker, a failing check with a clear message.

A finding is also easier to fix when it contains what the developer needs to act without a meeting. A good finding says what is wrong, where (file and line), why it matters, how to fix it and how to confirm the fix. Link to a short example of the safe pattern, not just a rule number. For example:

```text
Title:    Unsanitised input reaches SQL query in orders/search.py:42
Severity: High (internet-facing service)
Fix:      Use a parameterised query (example: docs/secure-patterns/sql.md)
Verify:   Re-run the SAST job; the finding should close on the next pull request
Due:      14 days (per the agreed service level for High)
```

The `Due` line comes from a **service level**, an agreed time within which a finding of a given severity must be fixed. Set them with engineering managers, based on severity and how exposed the system is (module 47), so security work competes fairly with feature work instead of being piled on top of it.

### Cutting the noise

Developers learn quickly which tools cry wolf. If a scanner reports two hundred findings and most are false positives, they stop reading the results, and the real problem hides among them. Tune the rules, suppress known false positives with a recorded reason and reviewer, and begin with the few rules that catch real, serious problems. A smaller list that everyone trusts does more than a long list nobody reads. When a developer sees that every finding in the pull request has been worth acting on, they begin to open the results voluntarily, and that habit is worth more than any single rule. Each time you add a rule, ask how many of its findings in the last month were real, and drop or rewrite it if the answer is few.

### Fixing causes, not instances

When the same mistake keeps appearing, fixing each instance is slow and endless. Fix the cause once. If five teams keep writing unsafe database queries, provide a shared library that handles queries safely. If new services keep launching with weak settings, publish a secure template to start from. If a dangerous pattern keeps being committed, add a pipeline check that blocks it. These are often called **paved roads**: secure, supported defaults that make the safe way the easy way, so developers choose them because they are quicker, not because they were told to.

### Measuring and keeping it blameless

Measure outcomes, not activity. Useful numbers are the time to fix by severity, how often the same type of finding repeats, how many serious flaws reach production and the share of teams with an active champion. The number of training sessions held tells you little about risk.

When a serious flaw does ship, keep the review **blameless**: ask how the process let it through and which check would have caught it, not who wrote it. People who fear blame hide mistakes, and hidden mistakes are the ones that become incidents.

### In practice

- Start small: ask one developer in each team who is already interested in security to volunteer, and hold a monthly 30-minute meeting where champions share what they saw.
- Give each champion a one-page checklist for their team: threat-model new features, review dependencies, check secrets handling, read the latest scan results.
- Review the top five finding types each quarter and decide, for each, whether a library, a template or a pipeline rule would remove it for good.

### Common mistakes

- Naming a champion without time, training or support, so the role becomes unpaid extra work.
- Treating champions as the people who must fix every security issue for their team.
- Sending developers a long report with no file, line or fix guidance.
- Leaving noisy rules on, so real findings are lost among false ones.
- Measuring success by the number of findings opened rather than by risk removed.

### Key ideas

- A security champion is a developer who links their team to the security team; the role needs time, training and support.
- Findings arrive where developers work, with the file, the reason, the fix and how to verify it.
- Agreed service levels let security work compete fairly with feature work.
- Cut noise so that developers trust the results.
- Fix recurring mistakes once with libraries, templates and pipeline checks, and keep reviews blameless.

### Key terms

- **Security champion**: a developer who acts as their team's link to security.
- **Shift left**: moving security checks earlier in the development process, where fixes are cheaper.
- **False positive**: a finding that reports a problem that does not exist.
- **Service level (for fixes)**: the agreed time within which a finding of a given severity must be fixed.
- **Paved road**: a secure, supported default (template, library or pipeline) that makes the safe way the easy way.

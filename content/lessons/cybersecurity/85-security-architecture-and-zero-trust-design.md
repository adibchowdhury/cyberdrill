# Module 85: Security Architecture and Zero Trust Design

Security architecture is the work of deciding how a system should be built so that it is hard to attack and easy to defend, before it is built. An architecture reviewer reads a design, finds where it can fail, and asks for the controls that fix it. This module covers design reviews, zero trust reference models, threat modelling a whole system, documenting control trade-offs, and common patterns for SaaS, identity and remote work. It builds on threat modelling basics from secure software development (module 51), network segmentation and zero trust (module 22) and risk assessment (module 78). Examples use invented organisations and systems.

## Lesson 1: Architecture reviews and design documents

Imagine a product team at a fictional company, Brightwell Legal, that wants to build a Customer Document Portal where clients upload and download contracts. The team is excited and the launch date is set. Nobody has asked yet whether a client can read another client's contract, how staff sign in, or what happens if the storage service goes down. A security architecture review is the step where someone asks those questions while the answers are still cheap to act on. By the end of this lesson you should be able to explain what a review checks, what a reviewer needs to be given, when reviews happen, and what a good outcome looks like.

### Why review a design before it is built

A flaw on a diagram costs a conversation to fix. The same flaw found after launch costs a code change, a test cycle, a deployment, and possibly a notification to customers if data was exposed. This is the whole case for design review: the later a weakness is found, the more has been built on top of it, and the harder it is to change.

A security architecture review is a structured examination of a proposed design. The reviewer is not testing code. They are reading how the pieces fit together and asking where an attacker, a mistake or a failure could do damage. They compare what they find with the organisation's security requirements, which are the written rules about things like how data must be encrypted, how people must authenticate and what must be logged. If the design meets the rules, it is approved. If not, the reviewer says exactly what must change.

### What the reviewer needs: the design document

A reviewer can only judge what they can see, so every review starts from a design document. A useful one is short but complete. It states the purpose of the system in a sentence or two, and includes a diagram of its components. It lists the data the system stores and handles, and how sensitive each kind is. It says who and what connects to the system, whether that is staff, customers or other systems. It says where the system runs, for example in a cloud provider's region or in the company's own data centre. And it names every third party involved, such as an email provider or a payment service.

The diagram matters most when it shows **trust boundaries**. A trust boundary is a line in the design where the level of trust changes: between the internet and your web server, between your application and its database, or between your network and a vendor's. Trouble tends to happen where data crosses such a line, so a diagram without boundaries hides exactly the places a reviewer most wants to look at.

For the Brightwell portal, the document might say: clients sign in from their browsers, a web application checks their identity, documents are kept in a cloud storage service, and an email provider sends download notifications. That gives the reviewer four components and at least three boundaries to examine.

### The questions every review asks

Reviews work best when they ask the same core questions every time, because consistency catches the gaps people forget. What data is stored, and how sensitive is it? Who can reach each component, and from where? How do users and services prove who they are? Is data protected in transit and at rest? What is logged, where do the logs go, and who looks at them? What happens when a component fails or is attacked?

Notice that most of these questions are about what the document does not say. A design that never mentions how staff sign in has not got a secure answer; it has no answer yet. A good reviewer therefore spends as much time on missing information as on the diagram. Feedback should be a specific requirement that someone can later test, such as "administrator sign-in to the portal must use multi-factor authentication", rather than "improve authentication".

Many organisations base their questions on a published framework so reviews stay consistent between reviewers. Common starting points are the NIST Cybersecurity Framework, the control families in NIST SP 800-53 and the OWASP Application Security Verification Standard (ASVS) for web applications. The framework supplies the list of things to check; your organisation's own policy sets how strict each one is.

### When to review and how much effort to spend

A review is not a single gate. A light conversation at the idea stage can steer a team away from a risky approach before anyone draws a diagram. A full review happens when the design is written down. A second look happens before launch if the design changed in between, because designs drift as people solve problems during development.

The effort should match the risk. A static marketing page with no accounts and no personal data needs a short checklist. A new service that handles payments or confidential contracts needs a full review with threat modelling, which the next lessons cover. Spending the same effort on everything either swamps the reviewers or leaves the risky systems under-examined.

### What a review produces

A review ends with a written record, not a nod in a meeting. The record lists the findings, the controls that are required, any risks the business has chosen to accept (each with a named owner), and a decision. The decision is normally one of three: approve, approve with conditions, or send back. Writing it down means that months later, when someone asks why the portal uses a certain design, the answer exists. It also gives the team a clear list of what they must finish before launch.

### In practice

A simple checklist kept in the review ticket makes gaps visible at a glance. Each line is a question from the list above, ticked when the document answers it:

```text
Design review: Customer Document Portal
[x] Data classified (customer contracts: confidential)
[x] Diagram shows all trust boundaries
[ ] Authentication method for staff users - NOT STATED
[x] Encryption in transit and at rest described
[ ] Logging destination and retention - NOT STATED
[x] Third parties listed (email provider, storage service)
Decision: send back until the two open items are answered
```

The two unticked lines are the useful part. They are not failures of the system, which does not exist yet; they are questions the team must answer in the document. Once the team adds a staff sign-in method and a log destination, the reviewer re-checks only those lines and can move the decision to approve.

### Common mistakes

- Reviewing only the diagram and never asking what is missing from it.
- Treating the review as a gate at the end, when the design is already fixed and costly to change.
- Giving vague feedback ("improve security") instead of a specific, testable requirement.

### Key ideas

- A security architecture review examines a proposed design for weaknesses and checks that it meets the organisation's security requirements.
- The input is a design document with the purpose, a diagram with trust boundaries, the data, the connections, the hosting and the third parties.
- Reviewers ask the same core questions each time and pay close attention to what the document leaves out.
- Review at the idea stage (light), at design (full) and before launch if the design changed.
- Match the effort to the risk.
- The outcome is a written record: findings, required controls, accepted risks with an owner, and a decision.

### Key terms

- **Architecture review**: a structured check of a design against security requirements.
- **Design document**: the written description of a system's purpose, parts, data and connections.
- **Trust boundary**: a line in a design where the level of trust changes.
- **Accepted risk**: a known gap the business chooses to live with, recorded with an owner.

## Lesson 2: Zero trust reference models applied

For a long time, networks were built like a castle. Staff sat inside the walls, the firewall guarded the gate, and anyone or anything inside was trusted by default. That worked when everyone used office computers and everything lived in one data centre. It fails now that staff work from home, applications run in the cloud and attackers routinely get past the gate with a stolen password or a phishing email. Once inside, the attacker meets a network that trusts them. This lesson explains zero trust, the design approach that replaces that assumption, and how to apply it to a real system using the standard reference models.

### What zero trust changes

Zero trust removes the idea that a user, device or network location is trustworthy just because of where it is. Being on the office network no longer proves anything. Instead, every request to reach a resource is checked, at the time it is made, using what is known about the user, the device and the situation.

The US standards body NIST describes this in Special Publication 800-207, the standard reference. Its abstract states the core ideas: trust is not granted based only on network location or ownership of the device, the user and the device are both authenticated and authorised before a session to a resource starts, and the defences protect individual resources rather than whole network segments. In day-to-day terms, three working principles come out of this. Verify explicitly: every request is checked using all the available signals. Use least privilege: grant access to the one resource needed, for the time needed. Assume breach: design as if an attacker is already inside, so that one stolen account cannot open everything.

Zero trust is an approach to design, not a product. Vendors sell tools that support it, but no tool delivers it, and a pitch about "buying zero trust" is a warning sign.

### The logic of a decision: who decides and who enforces

NIST's reference model separates two jobs. One part decides whether a request should be allowed. Another part carries out that decision at the point where the user meets the resource. The deciding part is often called the **policy decision point**, and the enforcing part is the **policy enforcement point**. In NIST's own description the decision point is made of a policy engine, which reaches the verdict, and a policy administrator, which tells the enforcement point to open or close the connection.

Follow one request to see how this works. A finance clerk opens the finance application. The request first reaches the enforcement point, which could be an access proxy or a cloud sign-in service. The enforcement point does not decide; it asks the decision point. The decision point gathers information: who the user is, whether the clerk used strong authentication, whether the laptop is managed and up to date, whether the sign-in looks unusual for this person, and what the policy says about this application. It returns allow, deny, or allow only after extra proof. The enforcement point applies the answer. Because this happens for each session, and can be repeated during one, a device that becomes unhealthy halfway through can be cut off.

Splitting the roles has a practical benefit: you write the policy once in the decision point and every enforcement point follows it, so access rules stay consistent across applications.

### Zero trust maturity: a map for progress

Nobody switches to zero trust in a weekend, so organisations need a way to describe where they are and what to do next. The US Cybersecurity and Infrastructure Security Agency (CISA) publishes the Zero Trust Maturity Model for this. It describes four stages for each area of work: traditional, initial, advanced and optimal. The areas are called pillars, and the model's pillars are identity, devices, networks, applications and workloads, and data, with visibility, automation and governance running across all of them.

Use the model as a checklist for conversation, not a score to chase. For each pillar you ask where you honestly are, which is usually "traditional" in several of them, and pick the next step. A team that has strong sign-in but no inventory of its devices knows its next job.

### Applying zero trust to a real design

Take the question that should drive every policy: for this resource, who is asking, from what device, in what state, for what purpose, and is that normal? Then grant access to that resource only, not to the network it sits on.

Start with the things that matter most and give the largest early gain. Identity comes first, because every request starts with a person or service. Strong authentication, ideally phishing-resistant methods, reduces the value of stolen passwords. Device checks come next: is the laptop managed, encrypted and patched? Conditional access ties these together, so access depends on the combination of user, device and context rather than on a single password.

Most organisations also have older applications that cannot do modern sign-in. You cannot replace them immediately, so migrate in stages. Put an access proxy in front of the legacy application so users reach it only through the decision point, and place the application in its own network segment so a compromise cannot spread. Then retire it later.

Underneath all of this sits an inventory. Policies refer to users, devices and applications, so you must know what exists. A policy that says "managed devices only" is meaningless if no one can tell which devices are managed.

### In practice

A conditional access rule written in plain terms is how an architect documents a zero trust decision. It names the resource, the conditions that must all be true, and what happens otherwise:

```text
Resource:   Finance application
Allow if:   user is in group Finance
            AND sign-in uses phishing-resistant MFA
            AND device is managed and compliant
            AND sign-in risk is low
Otherwise:  block, or require step-up authentication
Log:        every decision, allowed or denied
```

Read it as the decision point's logic. All four conditions must hold. If the clerk signs in from a personal tablet, the device condition fails and the clerk is blocked or asked for stronger proof. The last line matters too: logging every decision, including denials, gives the security team the data to notice when someone repeatedly tries and fails.

### Common mistakes

- Treating a VPN with MFA as complete zero trust. It still gives broad network access after login.
- Checking identity once at login and never again during a session.
- Skipping the inventory of users, devices and applications that every policy depends on.

### Key ideas

- Zero trust verifies every request, grants least privilege and assumes breach. NIST SP 800-207 is the standard reference.
- A decision point decides and an enforcement point applies the decision, using signals about user, device and context.
- CISA's Zero Trust Maturity Model describes pillars and four stages, from traditional to optimal, to plan progress.
- It is an approach, not a product.
- Start with identity and high-value data, then devices, using conditional access.
- Migrate in stages, using segmentation and an access proxy around legacy applications.

### Key terms

- **Zero trust**: a design approach that verifies every request and grants least privilege.
- **Policy decision point**: the component that decides whether access is allowed.
- **Policy enforcement point**: the component that applies the decision.
- **Conditional access**: access rules that depend on user, device and context.

## Lesson 3: Threat modelling a whole system with data-flow diagrams

A review asks whether a design meets the rules. Threat modelling asks a harder and more useful question: what can go wrong here? Doing it by gut feeling finds the threats you already thought of. Doing it in a structured way finds the ones you did not. This lesson shows how to draw a system as a data-flow diagram, how to walk through it with the STRIDE categories, and how to turn what you find into recorded decisions. Module 51 introduced threat modelling for code; here you apply it to a whole system, including the services and people around the code.

### Four questions that keep it simple

The Threat Modeling Manifesto reduces the activity to four questions. What are we working on? What can go wrong? What are we going to do about it? Did we do a good enough job? Every technique in this lesson serves one of them. The first is answered by the diagram, the second by STRIDE, the third by mitigations, and the fourth by checking that each threat has an owner and a status and that the model is revisited when the design changes.

### Drawing the data-flow diagram

A **data-flow diagram**, or DFD, shows how data moves through a system. It uses four kinds of element. **External entities** are the people and systems outside your control that interact with yours, such as a customer's browser or a payment provider. **Processes** are pieces of code that do work, such as the web application or an API. **Data stores** hold data at rest: databases, file storage, queues. **Data flows** are the arrows that show data moving between the others.

On top of these you draw trust boundaries, the lines where control or trust changes. Take a new SaaS feature, a document export tool at the fictional company Brightwell Legal. The browser (an external entity) sends requests across the internet to an API (a process). The API reads from a database (a data store) and writes export files to storage (another store). The browser to API arrow crosses the internet boundary. The API to database arrow crosses the boundary between the application tier and the data tier.

Use these boundaries to focus. Threats concentrate where data crosses them, because that is where one party's assumptions meet another's. Check every arrow that crosses a boundary first.

A common failure is drawing the diagram at such a high level that no boundary shows. If everything is one box labelled "the system", there is nothing to analyse. Break it down until each box has one clear job and each arrow carries one clear kind of data.

### STRIDE: asking what can go wrong

STRIDE is a memory aid created at Microsoft. Each letter is a category of threat, and each category violates a security property you want the system to keep. The table pairs them:

| Threat | What it means | Property violated |
| --- | --- | --- |
| Spoofing | Pretending to be another user or system | Authentication |
| Tampering | Changing data or code without permission | Integrity |
| Repudiation | Denying an action with no way to prove otherwise | Non-repudiation |
| Information disclosure | Exposing data to people who should not see it | Confidentiality |
| Denial of service | Making the system unavailable to legitimate users | Availability |
| Elevation of privilege | Gaining more access than allowed | Authorisation |

You apply STRIDE by taking each element and each crossing arrow in turn and asking which categories could happen there. Not every category fits every element. An external entity can mainly be spoofed, because you do not control it. A data store is mainly at risk of tampering and disclosure, and can suffer denial of service. A process can face all six, since it receives input, holds privileges and writes logs. Using these patterns saves time, because you skip combinations that make no sense.

### Turning a threat into a decision

Finding a threat is only half of the job. For each one, record the element it affects, the STRIDE category, what you will do about it (the **mitigation**), who owns the work and the current status. Then rank the threats by likelihood and impact so the team fixes the serious ones first. A threat can be mitigated by a control, eliminated by removing the feature, transferred, for example to a vendor, or accepted with a named owner.

Ranking does not need to be precise. High, medium and low for likelihood and for impact is enough to separate a threat that could expose every client's contracts from one that causes a minor annoyance. Precise numbers invented for the sake of looking scientific add little. Do the exercise as a conversation with the people who built the system, not alone. Developers know where the shortcuts are. The result is a living document. When the design changes, for example when a new third-party service is added, the diagram and the threats are updated, otherwise the model describes a system that no longer exists.

### In practice

Here are threats found on one flow, the browser calling the API across the internet boundary. Each line pairs a STRIDE category with a specific, checkable mitigation:

```text
Flow: Browser -> API (crosses the internet boundary)
S  Stolen session token used by another person  -> short token life, bound to device
T  Request body altered in transit              -> TLS everywhere, signed requests
R  User denies exporting customer data          -> audit log with user ID and time
I  Error message reveals database details       -> generic errors, detail in logs only
D  Flood of expensive search requests           -> rate limits, request size limits
E  Normal user calls an admin endpoint          -> server-side role check on every call
```

Notice that the mitigations are concrete enough to test. A reviewer can check that the admin endpoint rejects a normal user, which is far better than a line saying "improve authorisation". The one worth studying is E: the role check must happen on the server for every call, because anything enforced only in the browser can be bypassed by someone who sends requests directly.

### Common mistakes

- Drawing the diagram so abstractly that no trust boundary is visible.
- Listing threats but never assigning mitigations or owners.
- Modelling once and never updating the diagram when the design changes.

### Key ideas

- A data-flow diagram shows external entities, processes, data stores and data flows, with trust boundaries where control changes.
- Threats concentrate where data crosses a trust boundary, so check those arrows first.
- STRIDE gives six categories, each tied to a property: authentication, integrity, non-repudiation, confidentiality, availability and authorisation.
- Not every category applies to every element.
- The four-question frame keeps the work simple: what are we working on, what can go wrong, what will we do, did we do a good job?
- Record each threat with the element, the category, a mitigation, an owner and a status, and keep the model up to date.

### Key terms

- **Data-flow diagram**: a picture of how data moves between entities, processes and stores.
- **STRIDE**: six threat categories used to test each part of a design.
- **Trust boundary**: where data passes between zones with different levels of trust.
- **Mitigation**: a control that reduces a threat's likelihood or impact.

## Lesson 4: Choosing controls and documenting trade-offs

A threat model gives you a list of problems. The next job is choosing what to do about each one, and this is where architects earn their value. Every control costs something: money, performance, convenience or staff time. Add too few and the design is exposed. Add too many, or the wrong ones, and you spend a fortune, slow everyone down and still miss the real risk. This lesson explains the kinds of controls, how to choose between them, and how to write down the decision so that the people who come after you understand it.

### Kinds of controls and why layers matter

Controls are usually grouped by what they do. **Preventive** controls stop something happening: a firewall rule, a permission, multi-factor authentication. **Detective** controls notice that something happened: log monitoring, alerts, file integrity checks. **Corrective** controls help you recover: backups, the ability to rebuild a server from a template, an incident response plan. Some are **deterrent**, such as a warning banner that discourages misuse. And when the ideal control cannot be used, a **compensating control** gives similar protection another way.

No single control is reliable on its own, so good designs layer them. This is **defence in depth**. If a phishing email gets past the filter (preventive), the multi-factor requirement may still block the login (preventive again), an unusual-sign-in alert fires (detective), and tested backups limit the damage (corrective). One failure is not fatal because the next layer is waiting.

### Choosing by risk, not by fashion

The test for any control is the same: which specific threat does it reduce, and by how much? Trace every control back to a line in the threat model. If you cannot, ask why you are buying it. New tools are marketed hard, and teams sometimes adopt them because a competitor did, which raises cost while risk barely moves.

Before adding anything, look for the simplest control that works. Often that means removing something. If a feature needs a customer's date of birth but the business never uses it, do not collect it. Data you do not store cannot be stolen. A feature you do not ship cannot be attacked. Removal costs nothing to run and removes a whole class of threats at once.

When you do have several candidate controls, compare them on the same few measures: how well it reduces the threat, what it costs to buy and to run, how much it affects users, how much effort it takes to maintain, and how well it fits the existing systems. Putting these side by side for each option turns an argument about opinions into a comparison of facts.

Take the Brightwell portal again. To reduce the threat of stolen passwords, the team could add multi-factor authentication, which is cheap and effective but adds a step for clients, or build a full device-trust system, which is stronger but costs far more. Comparing them openly shows that multi-factor authentication is the sensible first step, with device checks reserved for staff. Secure defaults matter in this comparison. A control that depends on every user making the right choice each time will eventually fail, because someone will be tired or in a hurry. A default that is safe unless someone deliberately changes it is stronger.

### When a control cannot be met

Sometimes the preferred control is not possible. A legacy system cannot support multi-factor authentication, or a vendor product cannot encrypt a field. The honest answer is not to ignore the requirement. Record a compensating control, such as restricting that system to a small management network and watching its logins closely, and write an **exception**: a recorded, time-limited departure from the standard. A proper exception has an owner who accepts the risk and an expiry date, after which it must be fixed or formally renewed. Exceptions without dates tend to become permanent.

### Writing decisions down

Designs are explained badly by memory. A year later, no one remembers why the portal uses one identity provider and not another, and the next reviewer either repeats the argument or undoes a good choice. The fix is a short **architecture decision record**. It captures the context, the options considered, the decision, and the consequences, including the costs and the risks you accepted. It does not need to be long. A page is plenty, and even five lines is better than nothing.

A decision record also protects you. When a manager later asks why you did not choose the cheaper option, the record shows that it was considered and why it lost.

### In practice

A decision record for a common choice, whether to build a login system or buy one:

```text
Decision: Use a managed identity provider instead of building our own login
Context:  New SaaS feature needs staff and customer sign-in
Options:  A) Build in-house   B) Managed identity provider (OIDC)
Chosen:   B
Why:      Phishing-resistant MFA, breach monitoring and patching handled by vendor
Costs:    Per-user fee; dependency on vendor availability
Mitigation: Break-glass admin account stored offline; vendor SLA reviewed yearly
Review:   Revisit if per-user cost passes the agreed limit
```

OIDC is OpenID Connect, a standard way for an application to rely on an identity provider for sign-in. The useful lines are Costs and Mitigation. The record admits that depending on a vendor is a new risk, and says how it is reduced: an emergency account kept offline in case the vendor is unavailable, and a yearly review of the vendor's service commitments. A decision that lists only benefits is a sales pitch, not a record.

### Common mistakes

- Adding tools without tying them to a threat, so cost rises and risk barely changes.
- Accepting risk without a named owner or review date.
- Choosing a control so awkward that users work around it, which leaves you less safe.

### Key ideas

- Controls are preventive, detective or corrective, with deterrent and compensating controls as extras. Defence in depth layers them.
- Choose controls by the risk they reduce and link each to a threat.
- The simplest control that works is often removing a feature or a stored field.
- Compare options on effectiveness, cost, user impact, effort to run and fit.
- Where a control cannot be met, record a compensating control and a time-limited exception with an owner.
- Record decisions in architecture decision records, including costs and risks.
- Prefer secure defaults.

### Key terms

- **Defence in depth**: several layers of control so one failure is not enough.
- **Compensating control**: an alternative control used when the preferred one is not possible.
- **Architecture decision record**: a short note explaining a design choice and its trade-offs.
- **Exception**: a recorded, time-limited departure from a standard.

## Lesson 5: Security patterns for SaaS, identity and remote work

You do not need to invent a solution every time you review a design. Many problems recur: how to use a SaaS product safely, how to build sign-in, how to let people work from home. Over the years the industry has settled on approaches that work. A **security pattern** is a proven, reusable solution to a problem that keeps coming back. Knowing the common ones lets you spot a design that departs from them and ask why. This lesson walks through patterns for SaaS applications, identity, service identities and remote work, plus two general habits that apply everywhere.

### Using SaaS safely

When your company uses a software-as-a-service product, such as a customer relationship system, you cannot patch the vendor's servers or change how it is built. What you control is how your organisation uses it, and that is where most problems occur.

The pattern starts with sign-in. Connect the product to your identity provider with single sign-on (SSO), so staff use one account with multi-factor authentication and you can disable access from one place when someone leaves. Next, limit privilege: give each administrator role only the permissions it needs, and keep the number of full administrators small. Restrict API tokens, since a token is a password that is often never reviewed, and review which third-party apps have been connected to the product, because each one can read your data. Turn on audit logs and send them to your SIEM so unusual activity is visible.

Before you adopt the product, read the vendor's shared responsibility description, which says which duties are theirs and which are yours, and its independent assurance reports, such as a SOC 2 report or ISO/IEC 27001 certification. These do not prove the product is perfect, but they show that an outside party has examined the vendor's controls.

### Isolation when you build the SaaS

If your company builds the SaaS product, a different pattern is central. Many customers share one system, which is called being **multi-tenant**, and one customer must never see another's data. The rule is that the tenant check is enforced on the server for every query, not just hidden in the interface. A user who edits a web address to point at another tenant's record must be refused by the server. Test this deliberately, because it is one of the easiest mistakes to make and one of the most damaging.

### Identity as the control point

In modern designs identity is the main perimeter, so the pattern is to make the identity provider the central control point. Use SSO for applications. Require phishing-resistant multi-factor authentication, such as FIDO2 security keys, for administrators, since their accounts are the most valuable targets. Prefer short-lived tokens over long-lived ones, so a stolen token expires quickly. Grant privileged access just in time: an administrator asks for elevated rights when needed and loses them automatically after a short period, instead of holding them permanently.

Finally, plan for the identity provider failing. Keep a small number of emergency accounts, often called break-glass accounts, protected with strong credentials, stored securely and tested regularly, so that you are not locked out of your own systems during an outage.

### Service identities

Applications also need to sign in, to databases, storage and other services. The weak pattern is a password written in the code or a configuration file, which ends up in version control or a backup. The strong pattern gives each application its own identity with narrow permissions and uses managed identities or short-lived credentials issued at run time. Any remaining secrets live in a vault, a service built to store and control access to them, with logging of who read what.

### Remote work

For staff working from home, treat the home network as untrusted, because you cannot control it. The pattern combines managed, encrypted devices, a device compliance check at each sign-in, and access to specific applications through an access proxy or a zero trust network access (ZTNA) service. This is the practical form of the zero trust ideas from lesson 2. The alternative, a flat VPN into the office network, gives a compromised laptop a view of everything. With ZTNA the user reaches only the applications their role needs. Unmanaged devices, such as a contractor's own laptop, get browser-only access to selected applications.

### Two general habits: fail closed and limit egress

Two further patterns apply to almost every design. First, **secure by default and fail closed**: if the policy service cannot be reached, access is denied rather than allowed, and the emergency process (for example, the break-glass accounts) is decided in advance. Failing open is convenient until an attacker causes the failure on purpose.

Second, use segmentation and egress control. Put workloads into separate network segments and allow each only the outbound connections it needs. Control of outbound traffic limits what malware can do if it lands on a server, since it cannot freely reach the internet to download tools or send data out.

### In practice

A reviewer assessing a remote-work design can use the patterns as a table, with evidence for each line:

```text
Pattern                  Applied?   Evidence
SSO + MFA for all apps   Yes        Identity provider policy export
Device compliance check  Partial    Contractor laptops unmanaged -> browser-only access
App-level access (ZTNA)  Yes        No full-tunnel VPN for staff
Admin access via PAWs    No         Required before approval
Audit logs to SIEM       Yes        Sign-in and admin events confirmed
```

PAW means privileged access workstation, a hardened computer used only for administration. The point of the Evidence column is that "Yes" is a claim until something proves it. The Partial row shows an honest trade-off, since contractors are given a weaker route rather than none. The No row becomes a condition: the design is approved only after it is fixed.

### Common mistakes

- Trusting the vendor to secure everything, then never checking configuration or logs.
- Granting full-network VPN access to unmanaged devices.
- Leaving shared admin accounts or long-lived API keys in place because they are convenient.

### Key ideas

- A security pattern is a reusable solution to a common design problem.
- SaaS: SSO with MFA, least-privilege admin roles, restricted tokens, reviewed third-party apps, audit logs in the SIEM, and the vendor's assurance reports read.
- Multi-tenant systems enforce the tenant check on the server for every query.
- Identity: central provider, phishing-resistant MFA for admins, short-lived tokens, just-in-time privilege, tested emergency accounts.
- Applications get their own identities with narrow rights and keep secrets in a vault.
- Remote work uses managed devices, compliance checks and per-application access instead of a flat VPN.
- Fail closed, segment workloads and control outbound traffic.

### Key terms

- **Security pattern**: a reusable, proven solution to a common design problem.
- **SSO**: single sign-on, one central login for many applications.
- **ZTNA**: zero trust network access, per-application access without broad network reach.
- **Fail closed**: deny access when a control cannot make a decision.
- **Multi-tenant**: one system serving several customers who must stay separated.

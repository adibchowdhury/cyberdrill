# Module 85: Security Architecture and Zero Trust Design

Security architecture is the work of deciding how a system should be built so that it is hard to attack and easy to defend, before it is built. An architecture reviewer reads a design, finds where it can fail, and asks for the controls that fix it. This module covers design reviews, zero trust reference models, threat modelling a whole system, documenting control trade-offs, and common patterns for SaaS, identity and remote work. It builds on threat modelling basics from secure software development (module 51), network segmentation and zero trust (module 22) and risk assessment (module 78). Examples use invented organisations and systems.

## Lesson 1: Architecture reviews and design documents

A review is cheapest before anything is built. Fixing a flaw on a diagram costs a conversation; fixing it in production costs a project.

### Key ideas
- A **security architecture review** examines a proposed design for weaknesses and checks that it meets the organisation's security requirements.
- The input is a **design document**: the purpose of the system, a diagram of its components, the data it handles, who and what connects to it, where it runs and which third parties are involved.
- Reviewers ask the same core questions every time: what data is stored and how sensitive is it, who can reach each component, how do users and services prove who they are, what is logged, and what happens when a component fails.
- Review at the right moments: at the idea stage (light), at design (full), and again before launch if the design changed.
- Scale the effort to the risk. A static marketing page needs a checklist; a new payments service needs a full review.
- The outcome is a written record: findings, required controls, accepted risks with an owner, and a decision (approve, approve with conditions, or send back).
- Frameworks help you stay consistent. Examples are the NIST Cybersecurity Framework, NIST SP 800-53 control families and the OWASP Application Security Verification Standard (ASVS).

### In practice
A simple review checklist kept in the ticket:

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

### Common mistakes
- Reviewing only the diagram and never asking what is missing from it.
- Treating the review as a gate at the end, when the design is already fixed and costly to change.
- Giving vague feedback ("improve security") instead of a specific, testable requirement.

### Key terms
- **Architecture review**: a structured check of a design against security requirements.
- **Design document**: the written description of a system's purpose, parts, data and connections.
- **Trust boundary**: a line in a design where the level of trust changes.
- **Accepted risk**: a known gap the business chooses to live with, recorded with an owner.

## Lesson 2: Zero trust reference models applied

Traditional design trusted anything inside the network. Zero trust removes that assumption: no user, device or network location is trusted just because of where it is.

### Key ideas
- **Zero trust** means every request is verified explicitly, access is limited to what is needed (least privilege), and you design as if a breach has already happened. NIST SP 800-207 is the standard reference.
- NIST describes the logic as a **policy decision point** (which decides) and a **policy enforcement point** (which allows or blocks), fed by information about the user, the device and the context.
- CISA's Zero Trust Maturity Model organises the work into pillars: identity, devices, networks, applications and workloads, and data, with visibility, automation and governance running through all of them.
- Zero trust is an approach, not a product. No single tool delivers it, and "buying zero trust" is a warning sign.
- Applying it means asking, for each resource: who is asking, from what device, in what state, for what purpose, and is this normal? Then granting access to that resource only.
- Start with high-value data and identity. Strong authentication, device health checks and conditional access policies give the biggest early gains.
- Migrate in stages. Existing systems rarely fit cleanly, so use segmentation and an access proxy around legacy applications while they are replaced.

### In practice
A conditional access rule expressed in plain terms:

```text
Resource:   Finance application
Allow if:   user is in group Finance
            AND sign-in uses phishing-resistant MFA
            AND device is managed and compliant
            AND sign-in risk is low
Otherwise:  block, or require step-up authentication
Log:        every decision, allowed or denied
```

### Common mistakes
- Treating a VPN with MFA as complete zero trust. It still gives broad network access after login.
- Checking identity once at login and never again during a session.
- Skipping the inventory of users, devices and applications that every policy depends on.

### Key terms
- **Zero trust**: a design approach that verifies every request and grants least privilege.
- **Policy decision point**: the component that decides whether access is allowed.
- **Policy enforcement point**: the component that applies the decision.
- **Conditional access**: access rules that depend on user, device and context.

## Lesson 3: Threat modelling a whole system with data-flow diagrams

Threat modelling asks "what can go wrong?" in an organised way. A data-flow diagram gives you the structure to ask it everywhere.

### Key ideas
- A **data-flow diagram (DFD)** shows four things: **external entities** (users, other systems), **processes** (code that does work), **data stores** (databases, files, queues) and **data flows** (arrows between them), with **trust boundaries** drawn where control changes.
- Threats concentrate where data crosses a trust boundary, so check every arrow that crosses one.
- **STRIDE**, from Microsoft, gives six categories to test each element: Spoofing (pretending to be someone else), Tampering (changing data), Repudiation (denying an action), Information disclosure, Denial of service and Elevation of privilege.
- Each category maps to a property you want: authentication, integrity, non-repudiation (logging), confidentiality, availability and authorisation.
- Not every category applies to every element. External entities are mainly spoofed; data stores are tampered with and disclosed; processes face all six.
- The four-question frame from the Threat Modeling Manifesto keeps the work simple: what are we working on, what can go wrong, what are we going to do about it, did we do a good enough job?
- Record each threat with the element, the category, a mitigation and a status. Rank by likelihood and impact.

### In practice
Threats found on one flow of a SaaS feature (browser, API process, database):

```text
Flow: Browser -> API (crosses the internet boundary)
S  Stolen session token used by another person  -> short token life, bound to device
T  Request body altered in transit              -> TLS everywhere, signed requests
R  User denies exporting customer data          -> audit log with user ID and time
I  Error message reveals database details       -> generic errors, detail in logs only
D  Flood of expensive search requests           -> rate limits, request size limits
E  Normal user calls an admin endpoint          -> server-side role check on every call
```

### Common mistakes
- Drawing the diagram so abstractly that no trust boundary is visible.
- Listing threats but never assigning mitigations or owners.
- Modelling once and never updating the diagram when the design changes.

### Key terms
- **Data-flow diagram**: a picture of how data moves between entities, processes and stores.
- **STRIDE**: six threat categories used to test each part of a design.
- **Trust boundary**: where data passes between zones with different levels of trust.
- **Mitigation**: a control that reduces a threat's likelihood or impact.

## Lesson 4: Choosing controls and documenting trade-offs

Every control costs something: money, speed, usability or staff time. A good architect chooses controls deliberately and writes down why.

### Key ideas
- Controls come in layers: **preventive** (stop it), **detective** (see it), **corrective** (recover) and **deterrent** or **compensating** controls where the ideal one is not possible. **Defence in depth** uses several layers so one failure is not fatal.
- Choose controls by the **risk** they reduce, not by what is fashionable. Link every control to a specific threat from the model.
- Look for the **simplest control that works**. Removing a feature or a stored data field removes whole classes of threat for no ongoing cost.
- Weigh each option on effectiveness, cost, effect on users, effort to run, and how well it fits existing systems.
- Where a required control cannot be met, record a **compensating control** and an **exception** with an owner and an expiry date.
- Record decisions in short **architecture decision records**: the context, the options, the decision and the consequences. Future reviewers then understand why, not just what.
- Prefer secure defaults. A control that depends on users making the right choice each time will fail.

### In practice
A short decision record:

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

### Common mistakes
- Adding tools without tying them to a threat, so cost rises and risk barely changes.
- Accepting risk without a named owner or review date.
- Choosing a control so awkward that users work around it, which leaves you less safe.

### Key terms
- **Defence in depth**: several layers of control so one failure is not enough.
- **Compensating control**: an alternative control used when the preferred one is not possible.
- **Architecture decision record**: a short note explaining a design choice and its trade-offs.
- **Exception**: a recorded, time-limited departure from a standard.

## Lesson 5: Security patterns for SaaS, identity and remote work

A **security pattern** is a proven solution to a problem that keeps coming back. Using patterns means you reuse what works instead of inventing new designs.

### Key ideas
- **SaaS:** you cannot patch the vendor's servers, so you control what you can. Use single sign-on (SSO) with MFA, give each admin role only what it needs, restrict API tokens, review connected third-party apps, turn on audit logs and send them to your SIEM. Read the vendor's shared responsibility description and its independent assurance reports, such as SOC 2 or ISO/IEC 27001 certification.
- **Multi-tenant isolation:** if you build a SaaS product, a customer must never see another customer's data. Enforce the tenant check on the server for every query, not just in the interface, and test it.
- **Identity:** make the identity provider the central control point. Use SSO, phishing-resistant MFA (FIDO2) for admins, short-lived tokens, and just-in-time privileged access. Keep a small number of tested emergency accounts.
- **Service identity:** give applications their own identities with narrow permissions and no passwords in code. Use managed identities or short-lived credentials and keep secrets in a vault.
- **Remote work:** treat the home network as untrusted. Use managed, encrypted devices, device compliance checks, and access to specific applications through an access proxy or ZTNA service rather than a flat VPN into the office network.
- **Secure by default and fail closed:** if a policy service is unreachable, deny access rather than allow it, and decide ahead of time how emergencies are handled.
- **Segmentation and egress control:** put workloads in separate network segments and allow only the outbound connections they need.

### In practice
Review notes for a remote-work design:

```text
Pattern                  Applied?   Evidence
SSO + MFA for all apps   Yes        Identity provider policy export
Device compliance check  Partial    Contractor laptops unmanaged -> browser-only access
App-level access (ZTNA)  Yes        No full-tunnel VPN for staff
Admin access via PAWs    No         Required before approval
Audit logs to SIEM       Yes        Sign-in and admin events confirmed
```

### Common mistakes
- Trusting the vendor to secure everything, then never checking configuration or logs.
- Granting full-network VPN access to unmanaged devices.
- Leaving shared admin accounts or long-lived API keys in place because they are convenient.

### Key terms
- **Security pattern**: a reusable, proven solution to a common design problem.
- **SSO**: single sign-on, one central login for many applications.
- **ZTNA**: zero trust network access, per-application access without broad network reach.
- **Fail closed**: deny access when a control cannot make a decision.
- **Multi-tenant**: one system serving several customers who must stay separated.

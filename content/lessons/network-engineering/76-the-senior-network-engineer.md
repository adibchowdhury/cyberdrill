# Module 76: The Senior Network Engineer

A senior network engineer is trusted less for typing commands faster and more for making good decisions, explaining them and helping others do the same. This module covers design reviews, vendor evaluation, lifecycle planning, mentoring and the senior interview. Vendors, figures and names are invented examples, and company processes differ, so adapt the ideas to your organisation.

## Lesson 1: Writing design reviews and ADRs

A design that lives only in one person's head cannot be reviewed, challenged or inherited. Writing it down is a core senior skill.

### Key ideas
- **A design review explains a proposal.** It states the problem, the requirements, the proposed design, the alternatives and the risks, so others can challenge it before money is spent.
- **Start with requirements.** Capacity, availability, security, budget, timeline and who will run it. A design is only good against requirements.
- **Show alternatives.** Listing the options you rejected, and why, proves the choice was considered.
- **Name the risks and unknowns.** Say what you have not verified. Honest uncertainty builds trust.
- **An ADR records one decision.** An architecture decision record is a short document with a title, context, decision and consequences. It is kept with the project so later engineers know why.
- **Write for the reader.** Executives need the summary and cost. Engineers need the detail. Put the summary first.
- **Include diagrams and a rollout plan.** A clear diagram and a staged plan make the design real.

### In practice
A short ADR:

```text
ADR 014: Use two core switches in a stacked pair
Status: Proposed
Context: Headquarters needs no single point of failure at the core.
Decision: Deploy two core switches with multi-chassis link aggregation.
Consequences: Higher cost than one switch. Needs matched software
versions. Removes the single core failure point.
```

### Common mistakes
- Documenting only the winning design.
- Hiding risks to make the proposal look stronger.
- Writing for yourself and not the reader.
- Leaving decisions undocumented.

### Key terms
- **Design review**: a structured evaluation of a proposed design.
- **ADR**: an architecture decision record of a single decision and its reasons.
- **Requirement**: something the design must achieve.
- **Trade-off**: a choice that gains one benefit by giving up another.

## Lesson 2: Vendor evaluation and RFPs

Choosing equipment or a provider commits the organisation for years. A structured process produces a defensible choice.

### Key ideas
- **Start from requirements, not products.** List what you need before talking to vendors, so sales presentations do not set the agenda.
- **An RFP is a formal request for proposals.** It sends the same questions to several vendors so the answers can be compared fairly.
- **Score with weighted criteria.** Give each criterion, such as features, support, cost and roadmap, a weight that reflects what matters, then score each vendor.
- **Look at total cost of ownership.** Hardware is only part of it. Add licences, support, power, training and the effort of migration over the whole lifetime.
- **Test before you buy.** A proof of concept or lab trial checks real behaviour against the claims.
- **Check references and support quality.** Ask other customers about outages, response times and software quality.
- **Avoid lock-in you cannot afford.** Consider open standards, exit costs and the vendor's financial health.

### In practice
A simple scoring table, where weights add to 100:

```text
Criterion        Weight  Vendor A  Vendor B
Features           30       8         7
Support quality    25       7         9
Total cost         30       6         8
Roadmap            15       8         7
```

Multiply each score by its weight and add the results to get an overall score for each vendor. Use the number to start a discussion, not to end it.

### Common mistakes
- Choosing before listing requirements.
- Comparing purchase price and ignoring lifetime cost.
- Believing slides without a trial.
- Letting one personal preference override the scoring.

### Key terms
- **RFP**: a request for proposal sent to vendors.
- **TCO**: total cost of ownership over the lifetime of a product.
- **Proof of concept**: a small trial that tests a solution against real needs.
- **Vendor lock-in**: dependence on a vendor that makes switching costly.

## Lesson 3: Lifecycle, end-of-life and refresh planning

Every device ages. Planning replacement ahead avoids emergency purchases and unsupported equipment.

### Key ideas
- **Vendors publish lifecycle dates.** Typical milestones are end of sale, end of software maintenance and end of support. Each vendor names them differently, so read their notices.
- **Track what you own.** An accurate inventory with model, software version, location, purchase date and support end date makes planning possible.
- **Unsupported equipment is a risk.** It no longer gets security fixes, and replacement parts may be hard to find.
- **Plan a rolling refresh.** Replacing a fraction each year smooths cost and workload better than one huge project.
- **Budget early.** Capital requests take time, so start planning a year or more before the end-of-support date.
- **Plan the migration.** Include testing, a rollback plan, change windows and training.
- **Consider capacity, not only age.** Replace sooner if traffic growth means the device no longer fits.

### In practice
An inventory excerpt:

```text
Device     Model      Software  End of support  Action
CORE-1     example-A  17.3      next year       Plan refresh
ACC-SW-04  example-B  16.9      past            Replace now
```

Sort by end-of-support date and risk. The device already past support goes first, the core switch gets a funded plan, and everything else is scheduled over the coming years.

### Common mistakes
- Finding out about end of support after it passes.
- No inventory, so nobody knows what exists.
- Spending the whole budget in one year.
- Replacing hardware without planning migration.

### Key terms
- **End of sale**: the date a vendor stops selling a product.
- **End of support**: the date a vendor stops providing support and fixes.
- **Refresh cycle**: the planned schedule for replacing equipment.
- **Inventory**: a record of the devices and assets an organisation owns.

## Lesson 4: Mentoring and running a team's standards

Seniority multiplies other people. Standards and mentoring make the whole team better and keep the network consistent.

### Key ideas
- **Standards reduce surprises.** Naming conventions, configuration templates and approved designs make the network predictable and easier to automate and troubleshoot.
- **Explain the reason.** A standard that comes with its reason is followed and improved. A bare rule is worked around.
- **Make the right way easy.** Provide templates, checklists and examples so following the standard takes less effort.
- **Review kindly and specifically.** Say what is good, point out the issue and explain why. Review the work, not the person.
- **Teach by involving.** Let a junior engineer lead a small change while you watch, then discuss it afterwards.
- **Share knowledge in writing.** Runbooks and short documents mean the team does not depend on you.
- **Let people fail safely.** Lab environments and review before change let mistakes teach without causing outages.
- **Revisit standards.** Update them when technology or needs change.

### In practice
A change review comment: "Nice clean config. One suggestion: this VLAN name does not follow our naming standard, so searches will miss it. Our standard keeps names consistent so monitoring and scripts can find them. Can you rename it to match?" It is specific, kind and gives the reason.

### Common mistakes
- Enforcing rules with no explanation.
- Doing the work yourself because it is faster.
- Keeping knowledge in your head.
- Treating standards as permanent.

### Key terms
- **Standard**: an agreed way of doing something so results are consistent.
- **Runbook**: written steps for a routine or emergency task.
- **Mentoring**: helping someone grow through guidance and feedback.
- **Code review**: examining a colleague's work before it is accepted.

## Lesson 5: The senior interview: design whiteboards and deep troubleshooting

Senior interviews test how you think. Interviewers look for structure, trade-offs and calm, not memorised facts.

### Key ideas
- **Clarify before designing.** Ask about users, capacity, availability, budget and constraints. Stating your assumptions out loud shows judgement.
- **Think in layers.** Start with a simple overview, then add detail where asked, covering addressing, routing, security, redundancy and operations.
- **Explain trade-offs.** Say what each choice gains and costs. There is rarely one correct answer.
- **Talk while you think.** Interviewers cannot assess silent thinking. Narrate what you are considering.
- **For troubleshooting, use a method.** Define the problem, find the scope, check what changed, form a hypothesis, test it and change one thing at a time.
- **Admit what you do not know.** Say how you would find out. Bluffing is a worse signal than honesty.
- **Bring real stories.** Be ready to describe an outage you handled, a design you led and a mistake you learned from, including the result.
- **Ask good questions back.** Ask about the team, on-call load and how decisions are made.

### In practice
For "users at one site cannot reach an application", a clear answer starts: "First I would ask whether it affects all users or some, and whether anything changed recently. If it is the whole site, I would check the path hop by hop: local link, gateway, WAN, then the application's side. I would test with `ping` and `traceroute` from a user subnet and compare with a site that works." That shows scope, method and one-step-at-a-time testing.

### Common mistakes
- Jumping straight into a design without questions.
- Giving one answer with no trade-offs.
- Silent thinking or guessing at random.
- Having no real examples from your own experience.

### Key terms
- **Whiteboard design**: an interview exercise where you sketch and explain a design.
- **Trade-off**: a gain in one area that costs another.
- **Hypothesis**: a testable explanation of a fault.
- **Scope**: how much of the network or how many users are affected.

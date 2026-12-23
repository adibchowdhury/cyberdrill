# Module 76: The Senior Network Engineer

A senior network engineer is trusted less for typing commands faster and more for making good decisions, explaining them and helping others do the same. This module covers design reviews, vendor evaluation, lifecycle planning, mentoring and the senior interview. Vendors, figures and names are invented examples, and company processes differ, so adapt the ideas to your organisation.

## Lesson 1: Writing design reviews and ADRs

Imagine the head office needs a new core network, and the engineer who understands the requirements sketches a design on a whiteboard, builds it and moves on to something else. Two years later a new engineer asks why there are two core switches, why the uplinks run at 25 Gbps, and whether it would be safe to remove one. Nobody knows. The reasons went with the person. This lesson is about preventing that. By the end you should be able to write a design review that others can challenge, record a single decision in an ADR, and shape both for the people who will read them.

### What a design review is for

A **design review** is a written explanation of a proposed design, shared with the people who will pay for it, run it or depend on it, before anything is bought. Its purpose is not to display your cleverness. Its purpose is to let others find the problems you cannot see. Every designer has blind spots: a requirement they misunderstood, a failure mode they did not consider, a cost they underestimated. A review gives colleagues a chance to spot these while changing the design costs a paragraph and not a purchase order.

It also serves later readers. The people who inherit a network need the reasoning as much as the diagram, because a diagram shows what was built and never why.

### Start with the requirements

A design is only good or bad against something, and that something is the requirements. Begin the document by stating them plainly. How many users and devices must be served, and how fast will that grow? How much downtime is acceptable: a few minutes a month, or none during business hours? What must be protected from what? What is the budget, and when must it be working? Who will operate it, and what skills do they have? The last question is often forgotten. A design that needs expertise the team lacks is a worse design for that team, however elegant.

Write requirements so they can be tested. "The network must be reliable" cannot be checked. "No single device or cable failure may interrupt service to the head office" can.

### Show the alternatives you rejected

After the requirements, set out the proposed design, and then the other options you considered and why you did not choose them. This is the part beginners leave out because it feels like arguing against yourself. It is the part reviewers value most. A reader who sees that you weighed a single core switch, a pair and a full redundant fabric, with costs and risks for each, trusts that the choice was made and not just assumed. It also saves time: if a reviewer suggests an option you already examined, you can point to your reasoning.

Present trade-offs honestly. A **trade-off** is a choice that gains one benefit by giving up another: a second core switch removes a single point of failure and costs more money and more complexity. Every real design has them, and a document that claims none is hiding something.

### Name the risks and the unknowns

Close the design with what could go wrong and what you have not verified. Perhaps the two switches have never been tested together on the software version you plan to use, or the contractor's cabling quote has not arrived. Saying so is not weakness. It tells reviewers where to look, and it protects you, because a risk you named is a risk you managed, while one you hid becomes your fault. Pair each risk with what you will do about it: a test, a fallback, or a decision to accept it.

### Architecture decision records

A design review describes a whole proposal. An **architecture decision record**, or **ADR**, is much smaller: it records one decision. It has a short, standard shape that many teams use: a title, a status (proposed, accepted, or replaced by a later decision), the context that forced the choice, the decision itself, and its consequences, good and bad. It is stored alongside the project, often in the same Git repository as the configuration, in a folder of numbered files.

The power of ADRs is in the accumulation. Years later, an engineer who wonders why the core is built a certain way finds ADR 014 and reads the context at the time. If circumstances have changed, they write ADR 031 that replaces it, and the old record stays, marked as superseded. The history of reasoning is never lost.

### Writing for the reader

Different readers want different things. An executive who must approve the spending wants the problem, the recommendation, the cost and the main risk, in half a page. An engineer who must build it wants addressing, protocols, software versions and the rollout plan. Serve both by putting a short summary first and the detail after it, and by marking which parts are for whom. A clear diagram saves pages of text, and a staged rollout plan, saying what happens first, what is checked, and how it can be undone, turns the design from an idea into something people can approve.

### In practice

A short ADR:

```text
ADR 014: Use two core switches joined as one logical pair
Status: Proposed
Context: Headquarters needs no single point of failure at the core.
Decision: Deploy two core switches that act as one logical switch
(a stack or a multi-chassis link aggregation pair, depending on the model),
so every access switch can connect to both.
Consequences: Higher cost than one switch. Needs matched software
versions. Removes the single core failure point.
```

The title states the decision. The context says why a decision was needed at all. The consequences list the downsides along with the benefits, which is what makes an ADR useful instead of promotional. Notice what is missing: no long argument. If more is needed, the ADR links to the design review.

### Common mistakes

- Documenting only the winning design.
- Hiding risks to make the proposal look stronger.
- Writing for yourself and not the reader.
- Leaving decisions undocumented.

### Key ideas

- A design review lets others challenge a proposal while changes are cheap.
- Requirements come first, and they should be testable.
- Rejected alternatives and honest trade-offs show the choice was considered.
- Named risks and unknowns build trust and tell reviewers where to look.
- An ADR records one decision with title, status, context, decision and consequences, and is kept with the project.
- Put a summary first for executives and detail after it for engineers.

### Key terms

- **Design review**: a structured evaluation of a proposed design.
- **ADR**: an architecture decision record of a single decision and its reasons.
- **Requirement**: something the design must achieve.
- **Trade-off**: a choice that gains one benefit by giving up another.

## Lesson 2: Vendor evaluation and RFPs

Choosing equipment or a service provider commits an organisation for years: switches stay in racks for five to ten years, and a managed WAN contract may run for three. A rushed choice, or one made because a sales representative was persuasive, is expensive to undo. By the end of this lesson you should be able to run a structured evaluation, explain what an RFP is, build a weighted score, estimate total cost of ownership and recognise lock-in.

### Requirements before products

The most common error is to begin by looking at products. A vendor presentation sets the agenda: it shows what the product does well and leaves your needs to guess. Reverse it. Before talking to any vendor, write down what you need: the capacity, the features, the support hours, the integration with existing tools, the security requirements and the budget. These come from the design work in the previous lesson. With a written list you can ask each vendor the same questions and notice who evades them.

Separate **must have** from **nice to have**. A must-have is a requirement where a "no" ends the discussion, for example support for the routing protocol your network uses. Everything else is scored.

### What an RFP is

A **request for proposal**, or **RFP**, is a formal document that describes what you want to buy and asks vendors to propose how they would supply it. Its great advantage is fairness and comparability: every vendor receives the same questions and answers in the same structure, so you compare like with like instead of comparing different sales presentations. A related, lighter document, the request for information (RFI), asks what vendors offer before you have decided what to ask for. Many public-sector organisations are required to run formal procurement, so check your organisation's purchasing rules before approaching vendors.

A good RFP states the background and requirements, asks specific questions, requires pricing in a standard format, sets a deadline and explains how answers will be judged. Telling vendors the criteria in advance gives them the chance to answer what matters.

### Scoring with weighted criteria

To turn many answers into a decision, choose the **criteria** that matter, such as features, support quality, cost, and the vendor's roadmap, and give each a **weight** that reflects its importance to you. Weights add up to 100. Then score each vendor against each criterion, typically from 1 to 10, multiply each score by its weight and add the products. This yields a single number per vendor.

The number is useful, but it can mislead. It hides the reasons behind it, and small changes in weights can change the winner. Treat it as a tool for discussion. If two vendors score close together, the right move is to look at why, and perhaps to test both. Decide the weights before looking at the scores, since weights set after seeing the results are usually chosen to favour a preferred answer.

### Total cost of ownership

The purchase price is the first number you see and often not the largest. **Total cost of ownership**, or **TCO**, adds everything that you pay over the lifetime of the product. This includes licences, which for many products are renewed every year, support contracts, power and cooling, spare units, training for staff, and the effort of migrating from the old system. A switch that is 20 percent cheaper to buy but needs a licence per port each year, or extra staff training, can be the more expensive choice over five years. Compute TCO over a fixed period, such as five years, for every option, and show your assumptions so that others can adjust them.

### Test before you buy

Claims on slides are not evidence. A **proof of concept** (PoC) is a small, time-limited trial in which the vendor's product does a real piece of your work: perhaps a pair of switches in your lab running your routing configuration, or a SD-WAN appliance at one branch. Write down in advance what success means, so the trial has a clear result. Also ask for references and speak to other customers of similar size, asking about outages, how quickly support responded and whether software upgrades broke anything. Customers will tell you things the sales material never will.

### Lock-in and the vendor's future

**Vendor lock-in** means depending on one vendor so heavily that switching becomes too costly: proprietary features, special management tools, or contracts with large exit fees. Some lock-in is acceptable when the benefits are real, but make the decision knowingly. Ask what open standards the product supports, how you would export your configuration and data, and what leaving would cost.

A practical test is to imagine the vendor doubling its prices at renewal in three years: could you move, and how long would it take? If the honest answer is that you could not, that dependence has a price and belongs in the TCO. Also consider whether the vendor will still exist, and still support the product, for the years you need it.

### In practice

A simple scoring table, where weights add to 100:

```text
Criterion        Weight  Vendor A  Vendor B
Features           30       8         7
Support quality    25       7         9
Total cost         30       6         8
Roadmap            15       8         7
```

Multiply each score by its weight and add the results. Vendor A scores 8x30 + 7x25 + 6x30 + 8x15 = 240 + 175 + 180 + 120 = 715. Vendor B scores 7x30 + 9x25 + 8x30 + 7x15 = 210 + 225 + 240 + 105 = 780. Vendor B leads, mostly through better support and cost. Use the number to start a discussion, not to end it: ask whether the weight for features was right, and confirm B's support score with references.

### Common mistakes

- Choosing before listing requirements.
- Comparing purchase price and ignoring lifetime cost.
- Believing slides without a trial.
- Letting one personal preference override the scoring.

### Key ideas

- Write requirements first, with must-haves separated from nice-to-haves.
- An RFP sends the same questions to every vendor so answers can be compared fairly.
- Weighted scoring turns many answers into one number, which is for discussion and not a verdict.
- TCO includes licences, support, power, training and migration over the whole lifetime.
- A proof of concept and customer references test claims against reality.
- Check lock-in and the vendor's long-term health before committing.

### Key terms

- **RFP**: a request for proposal sent to vendors.
- **TCO**: total cost of ownership over the lifetime of a product.
- **Proof of concept**: a small trial that tests a solution against real needs.
- **Vendor lock-in**: dependence on a vendor that makes switching costly.

## Lesson 3: Lifecycle, end-of-life and refresh planning

A switch bought today will not be in service forever. Eventually the vendor stops selling it, then stops fixing its software, and then stops supporting it altogether. If nobody has been watching those dates, the first sign is an emergency: a core switch fails, there is no support contract and no spare, and a replacement is ordered in a panic at full price. By the end of this lesson you should be able to read a vendor's lifecycle notices, keep an inventory that supports planning, and build a refresh plan that spreads cost and work.

### The stages of a product's life

Every vendor publishes lifecycle notices, though each names the milestones differently, so read the vendor's own definitions. The common pattern has three stages. **End of sale** is the date the vendor stops selling the product, although existing owners are not affected yet. **End of software maintenance** is the date after which the vendor no longer issues bug fixes, and often security fixes. **End of support** is the date after which the vendor stops providing technical help and, usually, replacement parts under a contract. Between end of sale and end of support there is usually a period of years, which is your planning time. It exists so that customers can move gracefully.

### Why unsupported equipment is a risk

A device past its end of support still forwards packets. The danger is quieter. If a security flaw is found in its software, no fix will arrive, and an attacker only needs to find the flaw in a device that is exposed. If it fails, the vendor will not replace it and spare parts may be hard to find. Compliance rules and cyber insurance often require supported equipment. Running such devices is sometimes a conscious decision for a lab or an isolated segment, but it should be a recorded decision with the risk accepted by someone with authority, not a surprise.

### An inventory you can plan from

You cannot plan replacement of devices you do not know you have. An **inventory** is a record of every network device: its model, serial number, location, role, software version, purchase date, support contract and the vendor's lifecycle dates. The lifecycle dates need checking against vendor notices at least once or twice a year, because vendors publish new announcements. This is exactly the kind of fact that belongs in the source of truth described in module 74, where it can be queried and sorted.

With the inventory, the key question becomes answerable: what must be replaced in each of the next five years? Sort by end-of-support date, and then by the importance of the role, because a core switch and a spare-room access switch with the same date do not carry the same risk.

### A rolling refresh instead of one big project

If all the equipment was bought together, it all ages out together, and the temptation is to replace it all in one project. That means one enormous budget request, a risky mass migration and a large pile of work for the team in a single year. A **refresh cycle** spreads the cost and workload: replace a planned share, for example one fifth, every year, in an order driven by risk. The team gets steady practice, the budget is smoother, and a bad product choice is discovered after the first batch and not after all of it.

### Plan early, and plan the migration

Budgets are set months ahead, and equipment has lead times of weeks. To replace a device before its end-of-support date, you often need to ask for money more than a year before. Raise the plan with finance early and with figures from your inventory.

Replacement is also a project in its own right. Each device swap needs a design check, configuration conversion, a lab test, a change window, a rollback plan and a way of verifying afterwards, as the change management module taught. Schedule training too, if the new platform differs from the old one.

### Capacity as well as age

Age is not the only reason to replace. A device whose links are regularly full, whose CPU is high or whose port count is exhausted no longer fits, even if it is fully supported. Use your monitoring data to spot capacity problems early and fold them into the same plan, so that a replacement solves both issues once.

The two reasons often point to different answers. A device that is old but lightly used might be kept a little longer or moved to a quieter role, such as a lab or a small branch. A new but overloaded device might need more ports or faster uplinks long before its support ends. Plan for what the network will carry in three to five years, not only what it carries today, and state the growth assumption you used.

### In practice

An inventory excerpt:

```text
Device     Model      Software  End of support  Action
CORE-1     example-A  17.3      next year       Plan refresh
ACC-SW-04  example-B  16.9      past            Replace now
```

Sort by end-of-support date and risk. ACC-SW-04 is already past support, so it goes first, even though it is only an access switch, because it gets no more security fixes. CORE-1 has a year left but carries the whole site, so it needs a funded plan, a design and a migration window now, not in eleven months. Everything else is scheduled over the coming years, a few devices at a time.

### Common mistakes

- Finding out about end of support after it passes.
- No inventory, so nobody knows what exists.
- Spending the whole budget in one year.
- Replacing hardware without planning migration.

### Key ideas

- Vendors publish end of sale, end of software maintenance and end of support dates. Read each vendor's own definitions.
- Unsupported devices get no security fixes and may be hard to repair.
- An inventory with model, software, role and support dates makes planning possible.
- A rolling refresh spreads cost and risk.
- Ask for budget early, and plan the migration as a project.
- Replace for capacity as well as age.

### Key terms

- **End of sale**: the date a vendor stops selling a product.
- **End of support**: the date a vendor stops providing support and fixes.
- **Refresh cycle**: the planned schedule for replacing equipment.
- **Inventory**: a record of the devices and assets an organisation owns.

## Lesson 4: Mentoring and running a team's standards

Until now this path has taught you to do things well. At the senior level, the measure changes: how much better does the team work because you are there? One engineer, however good, can only touch so much of a network. Standards and mentoring are the ways one person's judgement reaches all of it. By the end of this lesson you should be able to create and maintain team standards, explain them so they are followed, review colleagues' work constructively and help less experienced engineers grow.

### Why standards matter

Consider a network where every engineer names VLANs and switches their own way: one calls the guest VLAN `GUEST`, another `guest-wifi`, a third `VLAN30`. Nothing is wrong with any single name. But a script that looks for `GUEST` misses the others, a monitoring rule needs three variants, and a new engineer cannot guess what anything is called. A **standard** is an agreed way of doing something, so that results are consistent. Naming conventions, configuration templates, approved designs, addressing plans and the list of required security settings are all standards.

The benefit is predictability. When every access switch is built the same way, troubleshooting is faster because you know what you will find, automation is possible because the input is regular, and mistakes stand out because they differ from the pattern.

### Give the reason, and make the right way easy

A standard that arrives as a bare rule is resented and worked around. The same standard with its reason is understood, followed and improved, because people can see what it protects. "Name VLANs in capitals with the purpose, because monitoring and scripts search for them" carries its own justification.

Compliance also depends on effort. If following the standard takes more work than ignoring it, people will ignore it. Make the right way the easy way by supplying the tools: configuration templates people can start from, a checklist for a new site, a worked example, a script that checks names. When the standard is built into the template, following it takes no thought at all.

### Reviewing work well

Review is where standards are taught in practice, and it is also where mentoring is most often done badly. A good review of a colleague's work is specific, kind and explains why. Say what is good about the work, which tells the person what to keep doing. Point to the particular issue, not to a general feeling that "this is messy". Give the reason, so the lesson transfers to the next piece of work. And review the work, never the person: "this VLAN name does not match the standard" is about the name.

A useful habit is to ask questions as well as make statements. "What happens to traffic if this link fails?" invites the author to find the problem themselves, and what people find themselves they remember.

### Teaching by involving people

People learn more from doing than from watching, and delegating is the quickest way to grow a junior engineer. Choose a small, low-risk change and let them lead it, with you present. They write the request, they prepare the commands, and you review the plan the way a colleague would. During the change you stay quiet unless they are about to cause harm, and afterwards you talk through what went well and what they would do differently. Doing the work yourself because it is faster teaches nothing and leaves you as the only person who can do it.

It follows that people need safe places to make mistakes. A lab or simulator, and a review step before production, let engineers learn from errors that would otherwise cause an outage. After a real incident, run the review as learning and not blame, as in the change management module.

### Writing knowledge down

If something is known only by you, the team is fragile: you cannot take holidays, and your departure removes the knowledge. A **runbook** is a written set of steps for a routine or emergency task, such as how to replace a failed access switch or what to check when a branch loses its WAN link. Short, accurate runbooks mean that anyone on call can act. Keep them close to the work, review them when they are used, and fix them when they turn out to be wrong.

### Standards need revisiting

Technology and needs change, so standards must too. A rule written for 1 Gbps access ports may not suit new equipment. Review standards regularly, invite people to propose changes, and retire rules that no longer serve a purpose.

A simple way to keep this honest is to give each standard an owner and a review date, and to record exceptions. When many people ask for the same exception, the standard is probably wrong for how the network is used now. Treat repeated exceptions as feedback and change the rule, so that the standards stay respected because they stay sensible. A standard nobody may question becomes a habit, and eventually an obstacle.

### In practice

A change review comment: "Nice clean config. One suggestion: this VLAN name does not follow our naming standard, so searches will miss it. Our standard keeps names consistent so monitoring and scripts can find them. Can you rename it to match?" It is specific, kind and gives the reason. It opens with something true and positive, names exactly one issue, explains what the standard protects, and ends with a request, not an order.

### Common mistakes

- Enforcing rules with no explanation.
- Doing the work yourself because it is faster.
- Keeping knowledge in your head.
- Treating standards as permanent.

### Key ideas

- Standards make the network predictable, easier to troubleshoot and possible to automate.
- A standard with its reason is followed and improved. A bare rule is worked around.
- Make the right way the easy way with templates, checklists and examples.
- Good review is specific, kind, explains why and judges the work, not the person.
- Let juniors lead small changes with you watching, then talk it through.
- Runbooks spread knowledge so the team does not depend on one person.
- Revisit standards as needs change.

### Key terms

- **Standard**: an agreed way of doing something so results are consistent.
- **Runbook**: written steps for a routine or emergency task.
- **Mentoring**: helping someone grow through guidance and feedback.
- **Code review**: examining a colleague's work before it is accepted.

## Lesson 5: The senior interview: design whiteboards and deep troubleshooting

In a junior interview you are often asked what something is. In a senior interview you are asked to design a network on a whiteboard, or to find a fault while the interviewer plays the network. The interviewer is not looking for a single correct answer. There usually is not one. They are watching how you think: whether you ask before you act, whether you can weigh options and whether you stay calm and methodical when you are stuck. By the end of this lesson you should be able to approach a design question and a troubleshooting question with a structure that shows these qualities.

### Clarify before you design

A design question might sound like "Design the network for a company with three offices and a data centre." A junior answer starts drawing. A senior answer starts asking. How many users are in each office? What applications matter most, and how sensitive are they to delay? What availability does the business need? Is there an existing network, a budget, a preferred vendor, a deadline? Questions show that you know a design depends on requirements, exactly as the first lesson of this module taught.

Where the interviewer will not answer, state your assumptions aloud: "I will assume about 200 users per office, one internet link per site and a requirement for the data centre to survive one switch failure." Assumptions on the board let the interviewer correct you early, and they show judgement.

### Design in layers

Begin with a simple overview: sites, connections between them, where the internet and the data centre fit. Only then add detail, and add it where the interviewer shows interest. A typical order is addressing and VLANs, routing between sites, security boundaries, redundancy and failure behaviour, and finally operations: monitoring, management and how it will be changed safely. Working from a simple picture towards detail keeps you from being lost in a corner of the design, and lets the interviewer steer.

### Say what each choice costs

When you choose something, say what it gains and what it costs. "I would use two internet links with different providers for resilience; that adds cost and needs routing policy to decide which to prefer." Naming the trade-off is the sign of a senior engineer. Offering one answer and defending it as the best is the sign of someone who has not met the alternatives. If the interviewer pushes back with a constraint, such as a smaller budget, adjust the design and explain what you gave up.

### Think out loud

An interviewer cannot assess thinking that they cannot hear. Narrate what you are considering, including options you reject: "I could use OSPF or BGP between sites; with this many sites OSPF is simpler, so I will start there." If you go quiet for two minutes, the interviewer learns nothing, and may assume you are stuck.

This matters most when you are stuck. Saying "I am not sure which of these two causes it is; the quickest way to tell them apart would be to look at the routing table on the gateway" turns a blank moment into evidence of method. Narrating also gives the interviewer the chance to nudge you: many will give a hint when they hear you heading the wrong way, and how you use the hint is part of what they judge.

### A method for troubleshooting questions

For a fault scenario, such as "users at one site cannot reach an application", use the same method you would at work and say it aloud. First define the problem: who is affected, since when, and what exactly fails. Establish the scope: one user, a group, a whole site, or everyone? Ask what changed recently. Form a hypothesis, one clear guess about the cause, and decide a test that would confirm or disprove it. Run the test, and change one thing at a time, so you know what made the difference. Work through the path in order, for example the user's link, the local gateway, the WAN, and then the application's side, narrowing the problem each step.

Interviewers often hide a twist. When a test result contradicts your hypothesis, say so calmly and revise it. Changing your mind in front of evidence is exactly what they want to see.

### Honesty and stories

When you do not know something, say that and say how you would find out: "I have not configured that platform, but I would check its documentation for the command to show neighbours and compare with another site." Bluffing is easily detected, and it makes everything else you said less believable.

Prepare real stories as well. Be ready to describe an outage you handled, a design you led and a mistake you learned from, each with what you did and what the result was. Use the simple shape of situation, action and result. A mistake described honestly, with what you changed afterwards, is a strength. Finally, have questions of your own about the team, the on-call load, how decisions are made and how the network is changed. These show that you are judging them too.

### In practice

For "users at one site cannot reach an application", a clear answer starts: "First I would ask whether it affects all users or some, and whether anything changed recently. If it is the whole site, I would check the path hop by hop: local link, gateway, WAN, then the application's side. I would test with `ping` and `traceroute` from a user subnet and compare with a site that works." `ping` checks whether a destination answers at all, and `traceroute` lists each router along the path, so you can see where packets stop. Comparing with a working site is a quick way to separate a problem with the path from a problem with the application itself. That answer shows scope, method and one-step-at-a-time testing.

### Common mistakes

- Jumping straight into a design without questions.
- Giving one answer with no trade-offs.
- Silent thinking or guessing at random.
- Having no real examples from your own experience.

### Key ideas

- Ask questions and state assumptions before designing.
- Build the design in layers, from a simple overview to detail.
- Say what each choice gains and costs.
- Think out loud so the interviewer can follow.
- Troubleshoot with a method: define, scope, what changed, hypothesis, test, change one thing at a time.
- Admit what you do not know and say how you would find out.
- Prepare true stories and questions of your own.

### Key terms

- **Whiteboard design**: an interview exercise where you sketch and explain a design.
- **Trade-off**: a gain in one area that costs another.
- **Hypothesis**: a testable explanation of a fault.
- **Scope**: how much of the network or how many users are affected.

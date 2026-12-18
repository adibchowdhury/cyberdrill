# Module 39: Cyber Threat Intelligence Analysis

Collecting reports is not the same as producing intelligence. **Analysis** is the step that turns raw reporting into a judgement a decision-maker can use: what is happening, how sure you are, and what to do about it. This module covers how to start from the reader's needs, structured methods that reduce bias, how to say how confident you are, how to track attacker groups over time, and how to write the result down.

## Lesson 1: Intelligence requirements and stakeholders

Analysis starts with a question that someone needs answered, not with a pile of reports.

### Key ideas
- An **intelligence requirement** is a question the organisation needs answered to make a decision. "Does the campaign described in this advisory affect our VPN appliances?" is a requirement. "Tell me about threats" is not.
- Requirements come from **stakeholders**: the people who will act on the answer. A security operations lead needs indicators and detections. An IT director needs patch priorities. An executive needs the business risk and a decision.
- A **priority intelligence requirement (PIR)** is a requirement the organisation has ranked as most important. Ranking matters because a small team cannot answer everything.
- Good requirements are specific, answerable with available sources and tied to a decision. Ask what the reader will do differently depending on the answer.
- Requirements change. A new software rollout, an acquisition or an incident in your sector should trigger a review of what you are asking.
- The **intelligence cycle** is a loop of direction, collection, processing, analysis, dissemination and feedback. Feedback from stakeholders tells you whether the product was useful.

### In practice
- Keep a short written list of standing requirements, each with an owner, a reader and a review date. For example: "Which groups target our sector, and with what methods? Reader: security manager. Review: quarterly."
- Before analysing a new report, write the question it relates to. If you cannot, the report may not matter to your organisation.
- Ask stakeholders one question at the end of each product: "What would you have wanted to know that this did not tell you?"

### Common mistakes
- Producing reports because feeds exist, rather than because someone asked.
- Writing for other analysts when the reader is a manager who needs a decision.
- Treating all requirements as equal and answering none of them well.

### Key terms
- **Intelligence requirement**: a specific question a stakeholder needs answered.
- **PIR**: priority intelligence requirement, a requirement ranked as most important.
- **Stakeholder**: a person who uses the intelligence to decide or act.
- **Intelligence cycle**: the loop of direction, collection, processing, analysis, dissemination and feedback.

## Lesson 2: Analytic techniques: ACH and the Diamond Model

People jump to the first explanation that fits. Structured techniques slow that down and make reasoning visible.

### Key ideas
- **Analysis of Competing Hypotheses (ACH)** lists several possible explanations and tests every piece of evidence against all of them. You then look for the hypothesis with the *least* evidence against it, not the most in favour.
- The point of ACH is to fight **confirmation bias**, the habit of noticing evidence that supports what you already believe. Evidence that fits every hypothesis does not help you choose between them.
- An ACH matrix has hypotheses across the top, evidence down the side, and each cell marked consistent, inconsistent or neutral. Record how reliable each piece of evidence is.
- The **Diamond Model of Intrusion Analysis** describes any intrusion event with four connected features: **adversary**, **capability**, **infrastructure** and **victim**. It also records time, phase, result and method.
- The model is useful for pivoting. A domain (infrastructure) used against one victim leads to other victims, and a malware family (capability) leads to other servers. Linked events build a picture of a campaign.
- Other helpful habits include writing down your assumptions, asking a colleague to argue the opposite view (a **red team** review of the analysis) and checking whether your sources are independent.

### In practice
- A small ACH for an alert that reports a new login from an unusual country:
  - H1: the employee is travelling. H2: the account is compromised. H3: a VPN or proxy shifted the location.
  - Evidence: no travel request (against H1), a successful multifactor prompt (against H2, weakly), the address belongs to a commercial VPN range (supports H3).
  - Mark each cell, then see which hypothesis has the fewest inconsistencies and what evidence you would collect next.
- Draw a Diamond for each incident in a spreadsheet or a diagramming tool. Put the same infrastructure value in two diamonds and you have a link between incidents.

### Common mistakes
- Listing only one hypothesis and then collecting evidence for it.
- Counting how many pieces of evidence support a view, rather than checking what contradicts it.
- Treating a Diamond as a conclusion. It organises facts; it does not attribute them to a named group.

### Key terms
- **ACH**: Analysis of Competing Hypotheses, a method to compare explanations against evidence.
- **Confirmation bias**: favouring evidence that matches what you already think.
- **Diamond Model**: a framework linking adversary, capability, infrastructure and victim.
- **Pivoting**: using one known feature to find related activity.

## Lesson 3: Confidence and estimative language

Intelligence is a judgement under uncertainty. Readers must be able to tell what you know from what you think.

### Key ideas
- Separate **facts** (observed, such as a file hash seen on a host), **assessments** (your judgement, such as "this is likely the same group") and **assumptions** (things you accept without proof). Label which is which.
- **Estimative language** uses agreed words for likelihood so readers do not guess. Many teams adopt a scale such as: almost no chance, very unlikely, unlikely, roughly even chance, likely, very likely, almost certain. Define the scale in the report or link to it.
- **Confidence** is separate from likelihood. It describes how good the evidence behind a judgement is. A typical scale is **low**, **moderate** and **high** confidence.
  - High: several independent, reliable sources agree and there are few gaps.
  - Moderate: credible sources, but limited detail or some gaps.
  - Low: thin, single-source, fragmentary or conflicting reporting.
- A judgement can be "likely" with low confidence. That means you think it probably happened, but you would not be surprised to be wrong.
- Rate **source reliability** and **information credibility** separately. A usually reliable source can pass on a rumour, and an unknown source can report something you can verify. Frameworks such as the Admiralty system use letters for sources and numbers for information.
- Avoid vague words like "may", "could" or "possibly" without a rating. Anything *could* happen, so those words tell the reader nothing.

### In practice
- Write the key judgement first, then the confidence and the reason: "We assess it is likely that the campaign targets our sector. Confidence: moderate. Two vendors report the same victim types, but neither names a victim we can verify."
- List what would change your judgement: "A confirmed victim in our industry would raise confidence to high."
- Update the confidence in later versions of a report as new evidence arrives, and say it changed.

### Common mistakes
- Stating a guess as a fact.
- Using high confidence because several reports agree when they all copy one original source.
- Hiding a low-confidence judgement inside confident wording.

### Key terms
- **Estimative language**: standard words that express how likely something is.
- **Confidence level**: how strong the evidence behind a judgement is.
- **Assumption**: something accepted as true without evidence, which should be stated.
- **Source reliability**: how well a source has performed in the past.

## Lesson 4: Tracking adversary clusters

Attacker groups are named by many vendors, and the names do not map neatly. Tracking is about behaviour, not labels.

### Key ideas
- A **cluster** is a set of related activity (infrastructure, tools, targets and methods) grouped because it appears connected. Clusters often begin as temporary labels and may later be merged, split or linked to a known group.
- Different vendors give the same actor different names, and sometimes use one name for several actors. Do not assume two names mean the same group unless a source explains the overlap. Use a public mapping, such as the MITRE ATT&CK group pages, to find aliases, and note where they are uncertain.
- **Attribution** has levels. You can say what happened, then who is behind the *activity cluster*, then which country or organisation is responsible. Each level needs stronger evidence, and the last is rarely needed for defence.
- Evidence that links activity includes reused infrastructure, shared tooling and code, similar targeting, working hours and the attacker's habits in a network. Each can be faked or shared, so use several kinds together.
- Tracking over time lets you notice change. Tools are replaced quickly, but **tactics, techniques and procedures (TTPs)** change slowly, which makes them the most useful basis for detection.
- Keep a **profile** per cluster: names and aliases, targets, TTPs mapped to ATT&CK, known tools, observed dates, confidence and sources.

### In practice
- When new reporting appears, ask: which existing cluster does this resemble and which features overlap? Record the overlap and the differences, rather than forcing a match.
- Store profiles somewhere shared and version-controlled (a wiki, a spreadsheet or a threat intelligence platform) and review them on a schedule.
- Use the profile to drive defence: check whether your detections cover the cluster's techniques, and share gaps with the detection engineers.

### Common mistakes
- Treating vendor names as equal and merging profiles without evidence.
- Naming a country on weak evidence, which can lead leaders to the wrong response.
- Tracking indicators only. Addresses and file hashes expire; behaviour lasts longer.

### Key terms
- **Cluster**: a group of related intrusion activity tracked together.
- **Attribution**: linking activity to an actor, with a stated level of confidence.
- **TTPs**: the tactics, techniques and procedures an adversary habitually uses.
- **Actor profile**: a maintained record of a cluster's behaviour and sources.

## Lesson 5: Writing strategic and tactical intelligence reports

A good analysis is wasted if the reader cannot use it in two minutes.

### Key ideas
- Write for one reader. A **strategic** report is for leaders: it describes risk to the business, trends and decisions. A **tactical** report is for defenders: it provides techniques, detections and indicators. Do not mix them in one document.
- Use the **bottom line up front** (BLUF) style. Put the key judgement and recommended action in the first lines. The reader should be able to stop after that paragraph and still act.
- A useful structure is: title and date, key judgement with confidence, why it matters to us, what we know (evidence), what we do not know, recommended actions with owners and a review date, and sources.
- Separate evidence from judgement. Say what was observed, then what you conclude from it, then how confident you are.
- Recommend specific, proportionate actions: patch this product, block these domains, add this detection, brief the help desk. Link each action to the finding that justifies it.
- Mark sharing limits with a handling label such as the **Traffic Light Protocol (TLP)**, which tells readers whether they may pass the report on. Respect the label on any report you receive.
- Keep indicators in a machine-readable list or attachment, and put the explanation in plain language in the report itself.

### In practice
- A short strategic brief might look like this:

```text
BLUF: A reported phishing campaign using fake document-signing pages is
likely to reach our staff in the next month. Confidence: moderate.
Action: enable link scanning for the signing domains; remind finance staff.

Why it matters: Finance approvers are the reported target group.
What we know: Two vendors report the same lures; one confirms victims in
our sector.
What we do not know: Whether our mail filter already blocks the pages.
Next review: two weeks.      Handling: TLP:AMBER
```

- Ask a colleague who did not work on the analysis to read the first paragraph and tell you what to do. If they cannot, rewrite it.
- Track whether recommendations were done. A report that changes nothing needs a better question or a better reader.

### Common mistakes
- Burying the conclusion on page three after a long history of the group.
- Filling a report with indicators and no explanation.
- Using unexplained jargon, acronyms or hedging in a report for executives.
- Ignoring handling labels and sharing a restricted report widely.

### Key terms
- **Strategic intelligence**: assessments for leaders about risk and decisions.
- **Tactical intelligence**: technical detail for defenders about techniques and detections.
- **BLUF**: bottom line up front, putting the conclusion first.
- **TLP**: the Traffic Light Protocol, a set of labels that control how a report may be shared.

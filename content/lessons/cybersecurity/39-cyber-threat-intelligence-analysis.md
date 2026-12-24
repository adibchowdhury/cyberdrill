# Module 39: Cyber Threat Intelligence Analysis

Collecting reports is not the same as producing intelligence. **Analysis** is the step that turns raw reporting into a judgement a decision-maker can use: what is happening, how sure you are, and what to do about it. This module covers how to start from the reader's needs, structured methods that reduce bias, how to say how confident you are, how to track attacker groups over time, and how to write the result down. The running example is a security analyst at a mid-sized company, Northwind Supplies, who has just seen a vendor advisory about a new phishing campaign and has to tell leadership whether it matters.

## Lesson 1: Intelligence requirements and stakeholders

On Monday morning three things arrive in the analyst's inbox: a vendor advisory about a phishing campaign, a news article about a ransomware group, and a feed of four thousand new malicious addresses. The tempting response is to read everything and summarise it. The result is a long document that nobody asked for and nobody uses. Intelligence work starts the other way round, with a question from someone who has a decision to make. This lesson explains how to find that question, who it belongs to and why it must be written down before any analysis begins.

### From information to intelligence

Raw reports are **information**: facts and claims about the world. **Intelligence** is information that has been evaluated and shaped to answer a particular question for a particular reader so that they can decide or act. The same advisory is information on its own. It becomes intelligence when it is placed next to what Northwind actually runs and says, for example, "this campaign targets document-signing services, which our finance team uses, so brief them and enable link scanning." Without the reader and the decision, there is nothing to evaluate the advisory against, and every report seems equally important. This is also why the same advisory can be vital to one company and irrelevant to the next: relevance is a property of the reader's situation, not of the report.

### Requirements: the questions that direct the work

An **intelligence requirement** is a specific question the organisation needs answered. "Does the campaign in this advisory affect the VPN appliances we run?" is a requirement. "Tell me about threats" is not, because no answer to it can ever be complete or wrong. A good requirement has three properties. It is specific enough that you would recognise an answer. It can be answered with sources you can reach. And it is tied to a decision: you can say what the reader will do differently depending on the answer. If the answer would change nothing, the question is not worth the analyst's day.

A small team cannot answer everything, so requirements are ranked. A **priority intelligence requirement (PIR)** is one the organisation has judged most important, usually because it protects its most valuable systems or its most likely losses. Northwind might have three standing PIRs: which groups target our sector and how, which vulnerabilities in our internet-facing products are being exploited, and whether any of our credentials appear in criminal markets.

### Stakeholders: who will act on the answer

Requirements come from **stakeholders**, the people who use the answer. Different stakeholders need different things from the same facts. A security operations lead needs indicators and detection ideas: what to search for tonight. An IT director needs a patch priority: what to fix first and how urgently. An executive needs the business risk and a decision, such as whether to accept a risk or spend money. Writing for the wrong person is the most common reason good analysis is ignored. Before you analyse, name the reader and ask what they will do with the answer.

### What a good requirement looks like in practice

Compare two versions of the same worry. The vague version is "Are we at risk from ransomware?" The sharper version is "Which ransomware groups have attacked companies of our size and sector in the last twelve months, which initial access methods did they use, and do we have controls for each?" The second can be answered from public reporting and your own control list, it names the reader's decision (which gaps to close first) and it can be reviewed in three months. If you cannot get from a vague worry to a question like this, ask the stakeholder what they would do with each possible answer. Their reply usually reveals the real requirement.

### The intelligence cycle

The work is usually described as a loop. **Direction** sets the requirements. **Collection** gathers raw material from sources such as advisories, reports, internal logs and sharing groups. **Processing** makes it usable: translating, de-duplicating, extracting indicators. **Analysis** is the step this module is about, where the material is evaluated and turned into a judgement. **Dissemination** delivers the product to the stakeholder in a form they can use. **Feedback** closes the loop: the stakeholder says whether it helped, and the requirements are adjusted. The loop matters because requirements go stale. A new software rollout, an acquisition or an incident at a competitor should each trigger a review of what you are asking.

### In practice

- Keep a short written list of standing requirements, each with an owner, a reader and a review date. For example: "Which groups target our sector, and with what methods? Reader: security manager. Review: quarterly."
- Before analysing a new report, write the question it relates to. For the advisory: "Does this phishing campaign target organisations like ours, and are our email defences likely to stop it?" If you cannot write a question, the report may not matter to your organisation.
- Ask stakeholders one question at the end of each product: "What would you have wanted to know that this did not tell you?" Their answers are the feedback step, and the best source of next quarter's requirements.

### Common mistakes

- Producing reports because feeds exist, rather than because someone asked.
- Writing for other analysts when the reader is a manager who needs a decision.
- Treating all requirements as equal and answering none of them well.
- Never reviewing requirements, so the team keeps answering questions nobody asks any more.

### Key ideas

- Information becomes intelligence when it is evaluated to answer a reader's question.
- A requirement is specific, answerable and tied to a decision; a PIR is one ranked most important.
- Stakeholders need different forms of the same facts: indicators, priorities or decisions.
- The intelligence cycle runs from direction through collection, processing, analysis and dissemination to feedback, then starts again.

### Key terms

- **Intelligence requirement**: a specific question a stakeholder needs answered.
- **PIR**: priority intelligence requirement, a requirement ranked as most important.
- **Stakeholder**: a person who uses the intelligence to decide or act.
- **Intelligence cycle**: the loop of direction, collection, processing, analysis, dissemination and feedback.

## Lesson 2: Analytic techniques: ACH and the Diamond Model

Suppose Northwind's identity system flags a sign-in to a finance manager's account from another country. The first explanation that comes to mind feels obvious: the account is compromised, or the manager is on holiday. Whichever you think of first tends to stick, and then you notice mostly the evidence that agrees with it. Every analyst does this, and it produces wrong conclusions with great confidence. Structured analytic techniques exist to slow that process down and put the reasoning on paper where others can check it. This lesson teaches two: Analysis of Competing Hypotheses, for choosing between explanations, and the Diamond Model, for organising what you know about an intrusion.

### Why unaided reasoning fails

The problem is **confirmation bias**: the habit of noticing, remembering and weighting evidence that supports what you already believe. If you start from "the account is compromised", every odd detail looks like confirmation, and details that suggest an innocent cause feel like distractions. Counting how many pieces of evidence support your view does not fix this, because evidence that fits several explanations equally well supports none of them in particular. What you need is a method that forces you to consider alternatives and to look for evidence that rules things out.

### Analysis of Competing Hypotheses

**Analysis of Competing Hypotheses (ACH)**, developed by the intelligence analyst Richards Heuer, works in a few steps. First, list every reasonable hypothesis, not just the leading one. Second, list the evidence and assumptions. Third, build a matrix with hypotheses across the top and evidence down the side, and for each cell mark whether the evidence is consistent, inconsistent or neutral for that hypothesis. Fourth, and this is the key move, look at the **inconsistencies**, not the matches. The hypothesis with the least evidence against it is the strongest, because evidence that fits everything cannot distinguish between them, and a single solid contradiction can sink an explanation. Finally, note which pieces of evidence matter most and what you would collect next to separate the remaining hypotheses.

For the foreign sign-in there are at least three hypotheses: H1, the manager is travelling; H2, the account is compromised; H3, the sign-in came through a commercial VPN that shifted the apparent location. The evidence: there is no travel request on file, which is inconsistent with H1; the sign-in passed a multifactor prompt, which is weakly inconsistent with H2 because an attacker would need the second factor; and the address belongs to a commercial VPN provider's range, which is consistent with H3 and neutral or mildly inconsistent with H1. The matrix does not give a verdict, but it shows what to do: ask the manager whether they use a VPN, and check whether the multifactor prompt came from their usual phone. It also records how reliable each piece of evidence is, so a weak clue does not outweigh a strong one.

### The Diamond Model

Where ACH compares explanations, the **Diamond Model of Intrusion Analysis** organises the facts of an attack. It says every intrusion event has four core features, drawn as the corners of a diamond: the **adversary** who acts, the **capability** they use, such as a malware family or an exploit, the **infrastructure** they operate, such as domains and servers, and the **victim**. It also records meta-features for each event, including time, the phase of the attack, the result and the method.

The model earns its place in **pivoting**: starting from one known corner to find related events. A malicious domain (infrastructure) seen in an attack on Northwind can be searched for in other organisations' reports, which may reveal other victims. A malware family (capability) can lead to other servers that distribute it. Each linked event adds to a picture of a campaign, which is a set of related events over time. A diamond is a way to hold the facts, though, not a conclusion. Filling in the adversary corner with a group name is an assessment that needs its own evidence, which lesson 4 discusses.

### Other habits that help

Write down your assumptions so they can be challenged. Ask a colleague to argue the opposite view; a deliberate challenge of this kind is often called red team analysis. Check whether your sources are independent: two reports that both repeat one original claim are one source, not two. These habits cost minutes and catch most of the serious mistakes. They matter most when the stakes are high and the pressure to name an answer is strong, for example when an executive asks "was it them?" in the middle of an incident, because that is when a quick, unexamined answer is most tempting and most costly.

### In practice

- Build a small ACH for the foreign sign-in:
  - H1: the employee is travelling. H2: the account is compromised. H3: a VPN or proxy shifted the location.
  - Evidence: no travel request (against H1), a successful multifactor prompt (against H2, weakly), the address belongs to a commercial VPN range (supports H3).
  - Mark each cell, see which hypothesis has the fewest inconsistencies, and write down what evidence you would collect next.
- Draw a Diamond for each incident in a spreadsheet or diagramming tool. If the same infrastructure value appears in two diamonds, you have a link between the incidents.
- When you present the result, show the matrix. A reader can disagree with a cell, which is much better than disagreeing with a conclusion they cannot see into.

### Common mistakes

- Listing only one hypothesis and then collecting evidence for it.
- Counting how many pieces of evidence support a view, rather than checking what contradicts it.
- Treating a Diamond as a conclusion. It organises facts; it does not attribute them to a named group.
- Counting several reports as independent when they trace back to one source.

### Key ideas

- Confirmation bias makes the first explanation stick; structured methods push back.
- ACH compares several hypotheses against the evidence and prefers the one with the least evidence against it.
- Evidence that fits every hypothesis does not help you choose.
- The Diamond Model links adversary, capability, infrastructure and victim, and supports pivoting between events.
- Write down assumptions, invite challenge and check source independence.

### Key terms

- **ACH**: Analysis of Competing Hypotheses, a method to compare explanations against evidence.
- **Confirmation bias**: favouring evidence that matches what you already think.
- **Diamond Model**: a framework linking adversary, capability, infrastructure and victim.
- **Pivoting**: using one known feature to find related activity.

## Lesson 3: Confidence and estimative language

An analyst writes "the campaign may target our sector". The security manager reads that and cannot tell whether it means a one-in-twenty chance or a near certainty, and does not know whether it rests on three confirmed victims or a single forum post. Anything may happen, so a sentence like that tells the reader nothing and still looks like intelligence. Intelligence is judgement under uncertainty, and the reader needs to see two things clearly: how likely you think something is, and how good your evidence is. This lesson gives you the vocabulary to say both.

### Facts, assessments and assumptions

Start by sorting what you write into three kinds. A **fact** is something observed: this file hash was found on that host at that time. An **assessment** is your judgement based on facts, such as "this is probably the same group". An **assumption** is something you accept without proof in order to reason at all, such as "the vendor's report describes the same campaign we saw". All three belong in an analysis, but readers must be able to tell them apart, because only facts are certain, assessments can be wrong and assumptions are where an error can hide unnoticed. Mark each one, and list the assumptions so someone can challenge them.

### Words for likelihood

People use words like "likely" and "probably" to mean very different numbers. Studies of such words have found that readers' interpretations of a single term can vary widely. The remedy is to agree on a scale of **estimative language** and use the words only as defined. A typical scale runs: almost no chance, very unlikely, unlikely, roughly even chance, likely, very likely, almost certain. This is the first of the sets of terms in the United States Intelligence Community Directive 203, which attaches a range to each word, such as 55 to 80 percent for "likely". That directive also asks analysts not to mix confidence and likelihood in one sentence, so write "We assess it is likely that finance staff will receive it. Confidence: moderate." as two statements. Government intelligence bodies publish their own, with probability ranges attached to each word, for example in the UK's Probability Yardstick. Whichever scale you choose, define it in the report or link to it, and use "may", "could" and "possibly" sparingly, because they claim nothing.

### Confidence is a separate judgement

Likelihood says how probable you think something is. **Confidence** says how much you trust the basis for that judgement, which means the quality, quantity and agreement of the evidence. A usual scale has three levels. **High confidence**: several independent and reliable sources agree and there are few gaps. **Moderate confidence**: the sources are credible but the detail is limited or there are some gaps. **Low confidence**: the reporting is thin, comes from one source, is fragmentary or conflicts.

Because the two are separate, a judgement can be "likely" with low confidence. That tells the reader you think the event probably happened, but the evidence is weak enough that you would not be surprised to be wrong. That is far more honest, and more useful, than a flat "likely". It also tells the stakeholder what to do: act on a likely, high-confidence judgement, but for a likely, low-confidence one perhaps take a cheap precaution and wait for more evidence.

### Rating sources and information

How good a source is and how good a particular piece of information is are two different questions, and mixing them causes mistakes. A source that has been right many times can pass on a rumour, and a source you have never heard of can report something you can verify yourself. The Admiralty system, used by many intelligence services and by some threat intelligence teams, rates them separately: a letter for the source's reliability (from A, reliable, to F, cannot be judged) and a number for the credibility of the information (from 1, confirmed by other sources, to 6, cannot be judged). A report rated "B2" is from a usually reliable source and probably true.

Beware of false agreement. If five vendor blogs all say the same thing, but all of them quote one original report, you have one source repeated five times. Check where each claim began before you let agreement raise your confidence.

### Changing your mind in the open

Judgements should change when evidence changes, and the report should say so. State what would raise or lower your confidence: "A confirmed victim in our industry would raise confidence to high." Then, when new evidence arrives, update the report, mark the version and say what changed and why. Readers trust analysts who correct themselves visibly much more than those who quietly rewrite history. A short change note at the top of a revised report, saying what was added and which judgement moved, costs nothing and keeps the people who acted on the first version informed.

### In practice

- Write the key judgement first, then the confidence and the reason: "We assess it is likely that the campaign targets our sector. Confidence: moderate. Two vendors report the same victim types, but neither names a victim we can verify."
- List what would change your judgement, so the reader knows what to watch for.
- Check the origin of each source in a chain of reports. If they share one root, count them as one.
- Keep the scale of words and the definition of confidence in a short template that everyone on the team uses, so reports are consistent.

### Common mistakes

- Stating a guess as a fact.
- Using high confidence because several reports agree when they all copy one original source.
- Hiding a low-confidence judgement inside confident wording.
- Using "may" or "could" without a rating.

### Key ideas

- Separate facts, assessments and assumptions, and label them.
- Use a defined scale of estimative words so likelihood means the same to every reader.
- Confidence describes the evidence behind a judgement, and is separate from likelihood.
- Rate source reliability and information credibility separately, and check for shared origins.
- State what would change your mind, and update visibly.

### Key terms

- **Estimative language**: standard words that express how likely something is.
- **Confidence level**: how strong the evidence behind a judgement is.
- **Assumption**: something accepted as true without evidence, which should be stated.
- **Source reliability**: how well a source has performed in the past.

## Lesson 4: Tracking adversary clusters

Northwind's advisory names the group behind the campaign "Silver Falcon". A second vendor calls the same activity "Cobalt Reed", and a third says "Cobalt Reed" is actually two groups. Which is right? Attacker groups are named by every vendor and government separately, and the names do not map cleanly onto each other. A threat analyst who treats names as facts will merge groups that are different or miss that two reports describe the same one. This lesson explains how to track attackers by behaviour, how to describe how sure you are of a link, and how to turn that tracking into defence.

### Clusters instead of groups

The practical unit of tracking is the **cluster**: a set of related activity, including infrastructure, tools, targets and methods, grouped because it appears connected. Clusters usually start as a temporary label for "this campaign we saw". With more evidence a cluster may be merged with another, split in two or linked to a long-tracked group. Starting with a cluster is honest about what you know: you can see that five intrusions share a malware family and a hosting provider, and you do not yet claim to know who is behind them.

Naming adds to the confusion. Different organisations give the same actor different names, and sometimes use one name for several. Do not assume that two names mean the same group unless a source explains the overlap. The MITRE ATT&CK knowledge base keeps group pages with listed associated groups (formerly called aliases), which is a useful public starting point; read them as one source's view and note where the mapping is uncertain.

### Levels of attribution

**Attribution** means linking activity to an actor, and it comes in levels that need progressively more evidence. The first level is what happened: the tools used and the systems affected. The second is who is behind the cluster of activity, as in "the same operators ran these three intrusions". The third is which country, organisation or criminal enterprise stands behind it. Each step up requires stronger evidence, and the last is rarely needed for defence. To block the attack you need to know how it works, not whose flag it carries. Naming a country on weak evidence can also push leaders towards the wrong response.

### What links activity together

Analysts use several kinds of evidence to connect events: reused infrastructure such as the same domains or hosting accounts, shared tooling or code, similar targeting, the times of day activity happens, and the attacker's habits inside a network, such as which commands they run first. Every one of these can be shared or faked. Tools are sold and leaked, infrastructure is rented, and a careful actor can imitate another's working hours. For this reason, a link is stronger when several different kinds of evidence point the same way, and weaker when it rests on one.

### Why behaviour lasts longer than indicators

Indicators such as addresses and file hashes expire quickly: an attacker can change a domain in minutes or recompile a program. The **tactics, techniques and procedures (TTPs)** an operator habitually uses change much more slowly, because they reflect training, objectives and the way a team works. A group that always gains access through a particular kind of phishing mail, then uses the same remote administration tool, then collects documents into one folder before copying them out, will often do the same next month with entirely new infrastructure. This is why TTPs, mapped to ATT&CK techniques, are the most useful basis for detection, and why tracking only indicators leaves you chasing yesterday.

### An example of weighing a link

Suppose the "Silver Falcon" advisory and Northwind's own "Cobalt Reed" cluster share a phishing lure theme and the same remote administration tool. Both are popular: lure themes are copied freely and the tool is sold commercially. They use different hosting providers, and the targeted sectors differ. Two weak overlaps and two differences do not justify merging the profiles. A reasonable note is "possible overlap, low confidence", with a list of what would raise it: a shared domain, the same unusual configuration of the tool, or a report from a source that has seen both. Writing it this way keeps the door open without committing to an error.

### Keeping a profile

Write what you know in a **profile** for each cluster. It holds names and aliases, targets and sectors, TTPs mapped to ATT&CK, known tools, observed dates, your confidence and the sources. A profile is a living document. Each time new reporting arrives, ask which existing cluster it resembles and which features overlap, record the overlaps and the differences, and resist forcing a match. Use it to drive defence: check whether your detections cover the cluster's techniques and pass gaps to the detection engineers.

### In practice

- When the "Silver Falcon" advisory arrives, make a short comparison with your "Cobalt Reed" cluster: same delivery method? same remote tool? same sectors? Record each overlap and each difference, and a confidence for the link.
- Store profiles somewhere shared and version-controlled (a wiki, a spreadsheet or a threat intelligence platform) and review them on a schedule.
- Look up the ATT&CK group page for each alias, note what it lists and compare it against your own observations.
- Map the cluster's techniques against your detections and list the uncovered ones.

### Common mistakes

- Treating vendor names as equal and merging profiles without evidence.
- Naming a country on weak evidence, which can lead leaders to the wrong response.
- Tracking indicators only. Addresses and file hashes expire; behaviour lasts longer.
- Letting a profile go stale, so it describes the group as it was two years ago.

### Key ideas

- Track clusters of related activity first, and link them to named groups only with evidence.
- Names differ between vendors; check overlaps instead of assuming them.
- Attribution has levels, and defence rarely needs the highest one.
- Link activity with several kinds of evidence, because each can be shared or faked.
- TTPs change slowly and make the best basis for detection; keep a profile for each cluster.

### Key terms

- **Cluster**: a group of related intrusion activity tracked together.
- **Attribution**: linking activity to an actor, with a stated level of confidence.
- **TTPs**: the tactics, techniques and procedures an adversary habitually uses.
- **Actor profile**: a maintained record of a cluster's behaviour and sources.

## Lesson 5: Writing strategic and tactical intelligence reports

After all the analysis, one thing remains: the reader. The finance director has two minutes between meetings. The detection engineer wants exact techniques and indicators. If the analysis is correct but the report buries it on page four, or mixes both readers' needs into one long document, it changes nothing. This lesson explains how to choose the reader, how to structure a report so the conclusion comes first, how to separate evidence from judgement and how to share it responsibly.

### Choose one reader

Write each report for one kind of reader. A **strategic** report is for leaders. It describes risk to the business, trends over time and the decisions that follow, in plain language with no technical detail beyond what a decision needs. A **tactical** report is for defenders. It gives techniques, detection logic and indicators in enough detail for someone to act on tonight. When one document tries to serve both, executives stop reading at the first hash value and engineers miss the detail they need. Write two products from the same analysis if you must, and link them.

### Bottom line up front

Use the **bottom line up front (BLUF)** style: put the key judgement and the recommended action in the first lines. The test is that a reader could stop after that paragraph and still act correctly. Everything after is support for those who want to check your work. A useful structure is: title and date; key judgement with confidence; why it matters to us; what we know, which is the evidence; what we do not know; recommended actions with owners and a review date; and sources.

The section on what you do not know is easy to skip and valuable. It tells the reader where the judgement is weakest, which is exactly what they need in order to decide how much to trust it and what to ask next.

### Evidence, then judgement

Keep observation and conclusion apart. Say what was observed ("two vendors report the same lure"), then what you conclude from it ("we assess it is likely that finance staff will receive it"), then how confident you are and why, using the language from lesson 3. When evidence and judgement are mixed, readers cannot tell what to challenge, and a mistaken assumption looks like a fact. A simple layout helps: a heading or label for observed facts, another for your assessment, and a short note on the assumptions between them. A reader who disagrees can then point to the exact line they would change.

### Recommend something specific

A report that ends with "be vigilant" has failed. Recommend specific, proportionate actions: patch this product, block these domains, add this detection, brief the help desk. Tie each action to the finding that justifies it, and give each an owner and a date, so the reader can see that the advice follows from the analysis and who is responsible. Proportionate means the size of the response matches the confidence and the risk: a low-confidence judgement may justify a cheap precaution, not an emergency.

### Handling labels and indicators

Reports often contain information that sources have shared in confidence. The **Traffic Light Protocol (TLP)** is a set of labels that tells readers how far a report may be shared. Under the current version, TLP:RED is for the individual recipients only, TLP:AMBER for the recipient's organisation and its clients on a need-to-know basis (AMBER+STRICT narrows that to the organisation alone), TLP:GREEN for peers and partners in the wider community but not through public channels, and TLP:CLEAR for unrestricted sharing. Always respect the label on a report you receive, and label your own. Put indicators in a machine-readable list or attachment so tools can ingest them, and keep the explanation in plain language in the report itself.

### Check it works

Reports also need a second look at the wording. Replace acronyms the reader has not met, remove history that does not support the decision, and check that each recommended action matches a finding above it. Read the first paragraph aloud as if you were the reader.

Ask a colleague who did not work on the analysis to read the first paragraph and say what they would do. If they cannot say, rewrite it. After the report goes out, track whether the recommendations were carried out. A report that changes nothing needs a better question, a better reader or a clearer ask. This feedback goes back to the start of the intelligence cycle and shapes next quarter's requirements.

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

- A tactical companion for the detection team lists the techniques and the domains, and says which detections already cover them.
- Ask a colleague to read the first paragraph and tell you what to do next.
- Record whether each recommended action was done, and by whom.

### Common mistakes

- Burying the conclusion on page three after a long history of the group.
- Filling a report with indicators and no explanation.
- Using unexplained jargon, acronyms or hedging in a report for executives.
- Ignoring handling labels and sharing a restricted report widely.

### Key ideas

- Write for one reader: strategic for leaders, tactical for defenders.
- Put the key judgement, confidence and action first, then the support.
- State what you do not know, and keep evidence apart from judgement.
- Recommend specific, proportionate actions with owners and dates.
- Respect and apply TLP labels, and track whether the report changed anything.

### Key terms

- **Strategic intelligence**: assessments for leaders about risk and decisions.
- **Tactical intelligence**: technical detail for defenders about techniques and detections.
- **BLUF**: bottom line up front, putting the conclusion first.
- **TLP**: the Traffic Light Protocol, a set of labels that control how a report may be shared.

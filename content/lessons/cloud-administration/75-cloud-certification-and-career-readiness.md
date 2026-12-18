# Module 75: Cloud Certification and Career Readiness

You have now covered the whole path, from what the cloud is to designing, securing and running it. This last module is about turning that knowledge into a job. It covers which certifications exist and what they prove, how to read an exam skills outline, how to practise by doing, how cloud administrator interviews usually go, and how to build a portfolio that shows your work. Exam codes, objectives and prices change, so always check the provider's current certification page before you book anything.

## Lesson 1: Cloud certifications and what they prove

A **certification** is an exam, set by a provider or a standards body, showing you know a defined set of skills. It does not replace experience, but it helps a hiring manager sort applicants and gives you a structured study plan.

### Key ideas
- Providers usually offer levels: **fundamentals** (what the cloud is and the main services), **associate** (doing the job of an administrator, developer or architect) and **professional or expert** (designing complex solutions).
- Common starting points: **AZ-900** (Microsoft Azure Fundamentals), **AZ-104** (Azure Administrator Associate) and **SAA-C03** (AWS Certified Solutions Architect Associate). AWS also has Cloud Practitioner as its fundamentals exam and an operations-focused associate exam for administrators, and Google Cloud has a Cloud Digital Leader and an Associate Cloud Engineer exam.
- AZ-104 is the closest match to a cloud administrator role: identity, governance, storage, compute, virtual networking and monitoring.
- Fundamentals exams are a good first step but rarely enough on their own for an administrator job.
- Most certifications **expire** and need renewal. Microsoft role-based certifications are renewed through a free online assessment, and AWS certifications are renewed by taking the exam again. Check the current rules.
- A certification shows you studied. Practical ability is shown by labs and projects.

### In practice
- Pick one provider first, usually the one your target employers use. If you come from Windows, Azure is a natural fit.
- Read the certification page for the exam: the skills measured, the length, the languages, the cost in your country and the retake rules.
- Look at ten job advertisements for the role you want, and note which certifications and tools appear most often.
- Plan a path: fundamentals, then the associate administrator exam, then a specialism such as security or networking.

### Common mistakes
- Collecting fundamentals badges and stopping there.
- Memorising answers from practice dumps. This is against exam rules and fails you in interviews.
- Choosing an exam because it is popular rather than because it matches the job.
- Forgetting the renewal date.

### Key terms
- **Certification**: a credential earned by passing a recognised exam.
- **Fundamentals**: entry-level exams on cloud concepts.
- **Associate**: mid-level, role-based exams.
- **Renewal**: keeping a certification current.

## Lesson 2: Reading an exam skills outline

Every provider publishes a **skills outline** (also called an exam guide or study guide) listing what the exam measures and roughly how much each area is worth. It is the best study plan you can get, and it is free.

### Key ideas
- The outline is split into **domains** with a percentage range for each. A domain worth 25 to 30 percent deserves roughly that share of your time.
- Each domain lists tasks written as verbs: *configure*, *manage*, *implement*, *monitor*. These tell you the depth expected. "Describe" means knowing the idea. "Configure" means you must be able to do it.
- Outlines are updated, sometimes several times a year. Use the version that matches the date you will sit the exam.
- The outline links to **official learning paths** and documentation. Those are the primary source for the exam content.
- Map each task to this path. For example, "manage Azure identities and governance" maps to the identity, role-based access control and policy modules, and "implement and manage storage" maps to the storage modules.

### In practice
- Copy the outline into a table and rate yourself on each line: *can do*, *partly* or *no*.

| Task | Where I learned it | Confidence | Lab done |
|---|---|---|---|
| Create and assign a custom role | Module 16 | Partly | No |
| Configure a storage account | Storage modules | Can do | Yes |
| Configure a network security group | Networking modules | Partly | No |

- Spend most time on the *no* and *partly* lines, weighted by domain size.
- Use the free sandbox or practice assessment the provider offers, if there is one, to find weak areas. Treat results as a guide, not a prediction.
- Book the exam only when you are consistently strong on the outline, and give yourself a date to aim for.

### Common mistakes
- Studying what is interesting instead of what is weighted.
- Using an old outline after the exam has changed.
- Reading about a task without ever doing it.
- Ignoring the verbs and learning only definitions.

### Key terms
- **Skills outline**: the official list of what an exam measures.
- **Domain**: a major topic area with a percentage weighting.
- **Weighting**: the share of the exam a domain is worth.

## Lesson 3: Hands-on practice and labs

Employers hire people who can fix things. Hands-on practice builds the memory that reading cannot, and it is what you will talk about in an interview.

### Key ideas
- Most providers offer a **free tier**, a free account with limited usage, or trial credit. Terms change, so read the current offer. Some also offer free sandboxes inside their learning content.
- Cost control matters. A forgotten virtual machine or public IP address can run up a bill. Set a **budget alert** (module 65) before you build anything.
- Use infrastructure as code so you can build and destroy a lab in minutes, and so your work is repeatable.
- Practise **troubleshooting** as well as building. Break something on purpose, such as a firewall rule, then find and fix it using logs and metrics.
- Keep lab work separate from anything real. Use a dedicated subscription or account, with strong multifactor authentication on the sign-in.

### In practice
- Create a budget and an alert first. For example, in Azure:

```bash
az consumption budget create --budget-name lab-budget \
  --amount 20 --category cost --time-grain monthly \
  --start-date 2027-01-01 --end-date 2027-12-31
```

- Run a repeatable set of labs: create a resource group and network, deploy a VM, store and share a file securely, assign a least-privilege role, send logs to a workspace, set an alert, and take and restore a backup.
- Delete when finished and check nothing remains:

```bash
az group delete --name rg-lab --yes --no-wait
az group list --output table
```

- Write a short note after each lab: what you built, what went wrong and how you fixed it.

### Common mistakes
- Leaving resources running after the lab.
- Skipping the budget alert.
- Following a tutorial step by step and never trying it without the guide.
- Using a real work account for experiments.

### Key terms
- **Free tier**: limited free usage offered to new accounts.
- **Budget alert**: a notification when spending reaches a set amount.
- **Lab**: a practice exercise in a real or simulated environment.
- **Teardown**: deleting lab resources when finished.

## Lesson 4: Cloud administrator interviews

Interviews for junior cloud administrator roles usually mix questions on concepts, scenarios and behaviour. They want to see how you think, not that you know every service.

### Key ideas
- **Concept questions** test the basics: the shared responsibility model, the difference between a Region and an Availability Zone, how a network security group works, what least privilege means.
- **Scenario questions** give a problem: "a VM cannot reach the internet", "a user cannot open a storage container", "the bill doubled". Show a method: clarify, check the likely causes in order, and say what you would look at.
- **Behavioural questions** ask about a past situation. Use a simple shape: the situation, what you did, the result and what you learned.
- Some employers add a short **practical test** or a take-home task in a portal or terminal.
- It is fine to say you do not know a specific detail, as long as you explain how you would find out.
- Ask questions too: how the team handles on-call, change approval, and how they manage environments.

### In practice
- Practise a troubleshooting answer out loud, such as the VM that cannot reach the internet:
  1. Check the VM is running and has a network interface and an IP address.
  2. Check the network security group rules for outbound traffic.
  3. Check the route table and whether a firewall or gateway is in the path.
  4. Check DNS resolution.
  5. Test from inside the VM and read the logs.
- Prepare two or three short stories from labs, study or past work, using the situation, action, result shape.
- Review your own projects so you can explain every choice.
- Be honest about what you have done in a lab and what you have done in production.

### Common mistakes
- Naming a service without saying what problem it solves.
- Jumping to a fix without asking questions or checking basics.
- Claiming production experience you do not have.
- Having no questions for the interviewer.

### Key terms
- **Scenario question**: an interview question describing a problem to solve.
- **Behavioural question**: a question about how you acted in a past situation.
- **Troubleshooting method**: a repeatable order of checks, from simple to complex.

## Lesson 5: Building your portfolio

A **portfolio** is a small set of public examples of your work. For a beginner with no job history in the cloud, it is the strongest evidence you can offer.

### Key ideas
- Quality matters more than quantity. Three well-explained projects beat ten empty ones.
- Good projects match the job: a secure network and VM deployment, infrastructure as code for a small web app, a monitoring and alerting setup, a backup and restore test, or a cost report with savings.
- Each project should have a **README** explaining the problem, the design (a diagram helps), how to deploy it, how you tested it, what it costs and what you would improve.
- Use **Git** and keep the history clean. Public repositories are visible to employers.
- **Never publish secrets.** Do not commit keys, passwords, connection strings or real subscription IDs. Use a secrets scanner and a `.gitignore`.
- Your CV and professional profile should list skills, certifications, tools and links, in plain words.
- Career paths grow from here: cloud support, cloud administrator, systems or DevOps engineer, cloud security and cloud architect.

### In practice
- Structure each project repository like this:

```text
project-name/
  README.md
  diagram.png
  main.bicep
  parameters.example.json
  .gitignore
```

- Use example parameter files and keep real values out of the repository. Check before each push:

```bash
git status
git diff --staged
```

- Write the README for a stranger, then ask someone else to follow it.
- Keep a short CV with your certifications, tools, and the three project links at the top.
- Keep learning after you are hired. Pick a specialism, such as security, networking or automation, and the matching next exam.

### Common mistakes
- Publishing credentials or personal data in a repository.
- Pushing code with no explanation of what it does.
- Copying a tutorial and presenting it as original work.
- Letting the portfolio go stale.

### Key terms
- **Portfolio**: a collection of examples showing your skills.
- **README**: a document explaining a project.
- **Secrets scanning**: automatically checking code for keys and passwords.
- **Specialism**: a focus area, such as security or networking, chosen after the basics.

## Lesson 6: System-design interviews for cloud architects

Administrator interviews ask what you would check. Architect interviews ask what you would **build**, and why. A system-design interview gives you an open problem, such as "design a highly available web application", and judges how you think, not whether you recite one correct answer. You can prepare for it with a repeatable method.

### Key ideas
- The interviewer wants to see **structured thinking**. A common flow is: clarify requirements, estimate scale, sketch a high-level design, go deeper on one or two parts, then discuss failures, security and cost.
- **Ask questions first.** How many users? What availability is expected? Does the data have to stay in one country? What is the budget? What recovery time and data loss are acceptable? The answers shape the design, and asking shows judgment.
- State your **assumptions** out loud, with rough numbers. They do not need to be exact. They show you know that traffic and data size drive the choices.
- Start simple, then grow it. A basic design might be: users, a DNS service, a load balancer, a set of web servers across availability zones, a managed database with a replica, and object storage for static files. Add caching, a queue or a content delivery network only when a requirement calls for it.
- Every choice is a **trade-off**. Managed services cost more but cut operations work. More zones or regions improve reliability but raise cost and complexity. Say what you gain and what you give up.
- Cover the **pillars** without being asked: how it survives a zone failure, how users and services authenticate, where data is encrypted, how you monitor and deploy it, and what it costs.
- Naming a real service helps, but be honest about what you have used. "I would use a managed database such as Azure SQL Database or Amazon RDS, and I have run the Azure one" is better than a confident guess.

### In practice
- Practice with a few classic prompts: a highly available web application, a file-sharing service, a disaster recovery plan for a database, a landing zone for a company with three teams.
- Use the same skeleton every time and say it aloud:
  1. Requirements and constraints.
  2. Assumptions and rough scale.
  3. High-level diagram.
  4. Deep dive on the riskiest part.
  5. Failure modes, security and cost.
  6. What you would change as the company grows.
- Draw as you talk. Boxes and arrows for users, network entry, compute, data and monitoring are enough.
- Rehearse the failure question: "What happens if a zone goes down? If the database fails? If a bad deployment ships?" Have an answer for each.
- Record yourself or practise with a friend, then review whether you asked questions before drawing.

### Common mistakes
- Jumping straight to a diagram without asking about requirements.
- Naming many services without saying why each is there.
- Designing for huge scale when the stated need is small.
- Ignoring security, monitoring and cost until the interviewer prompts you.
- Defending one answer instead of discussing alternatives when challenged.

### Key terms
- **System-design interview**: an interview where you design a solution to an open-ended problem.
- **Requirements**: what the system must do and the targets it must meet, such as availability and recovery time.
- **Assumption**: a stated estimate you design around and can change when corrected.
- **Trade-off**: a choice that improves one quality at the cost of another.
- **Failure mode**: a specific way the system can break, with the planned response.

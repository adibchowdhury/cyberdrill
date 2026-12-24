# Module 75: Cloud Certification and Career Readiness

You have now covered the whole path, from what the cloud is to designing, securing and running it. This last module is about turning that knowledge into a job. It covers which certifications exist and what they prove, how to read an exam skills outline, how to practise by doing, how cloud administrator interviews usually go, and how to build a portfolio that shows your work. Exam codes, objectives and prices change, so always check the provider's current certification page before you book anything.

## Lesson 1: Cloud certifications and what they prove

You have finished a long path, and the next question is how to get someone to hire you. A hiring manager reading thirty applications has no time to find out what each person knows, so they look for signals. A certification is one of the cheapest signals to earn, and also one of the easiest to misuse. By the end of this lesson you will be able to explain what a certification does and does not prove, name the levels and the common starting exams, choose the one that matches your target job, and plan a sensible sequence.

### What a certification is

A **certification** is an exam, set by a cloud provider or a standards body, that tests a defined list of skills. If you pass, you receive a credential with your name on it that an employer can check. Most cloud exams are taken at a test centre or online with a person watching you through a camera, which is called being **proctored**. The questions are a mix of multiple choice and, on some exams, interactive tasks.

It helps to be clear about what the credential proves. It proves you studied a defined body of knowledge and could apply it under exam conditions. It does not prove that you can run a production environment at three in the morning. Employers know this, which is why they combine certifications with questions about what you have actually built. Think of a certification as the door a recruiter uses to shortlist you, and your practical work as what gets you through the interview.

### The levels

Providers arrange their exams in levels, and the names are similar everywhere. **Fundamentals** (AWS calls it Foundational) exams cover what the cloud is and what the main services do. They need no experience and suit someone starting out or working beside the cloud team, such as in sales or project management. **Associate** exams are role-based: they test whether you can do a job, such as administering an environment, building a solution or developing an application. **Professional**, **expert** and **specialty** exams are for people with experience, covering complex designs or a narrow area such as security.

For this path the key point is that the associate level is where administrator jobs sit. A fundamentals badge alone rarely satisfies an administrator job advertisement, though it is a perfectly good first step.

### The common starting points

On Microsoft Azure the usual sequence is **AZ-900**, Azure Fundamentals, then **AZ-104**, Microsoft Certified: Azure Administrator Associate. AZ-104 is the closest match to the job this path trains you for. Microsoft lists what it assesses as managing Azure identities and governance, implementing and managing storage, deploying and managing compute resources, implementing and managing virtual networking, and monitoring and maintaining Azure resources. Each of those is a block of modules you have already studied. The exam lasts 100 minutes, is proctored and may include interactive components.

On AWS the foundational exam is **AWS Certified Cloud Practitioner**. At associate level AWS offers several, including **Solutions Architect - Associate** (exam code SAA-C03), which is the most widely recognised, and **CloudOps Engineer - Associate**, which is the operations-focused one closest to an administrator role. Older material calls the operations exam "SysOps Administrator"; AWS renamed it to CloudOps Engineer - Associate (exam code SOA-C03) and says existing holders keep their certification. Google Cloud offers **Cloud Digital Leader** as its fundamentals-style exam and, at associate level, its cloud engineer certification for hands-on administrators. Google's certification page now lists that one simply as **Cloud Engineer**, and older material calls it Associate Cloud Engineer.

| Provider | Fundamentals | Administrator-style associate |
| --- | --- | --- |
| Microsoft Azure | AZ-900 | AZ-104 |
| AWS | Cloud Practitioner | CloudOps Engineer - Associate |
| Google Cloud | Cloud Digital Leader | Cloud Engineer (Associate Cloud Engineer in older material) |

### Certifications expire

Cloud technology changes quickly, so certifications do not last for ever. Microsoft role-based certifications such as AZ-104 show a renewal frequency of 12 months. Before it lapses you renew by passing a free online assessment on Microsoft Learn, rather than sitting the whole exam again. AWS certifications are valid for a fixed period, which AWS's page for the CloudOps Engineer - Associate exam gives as three years, and you keep them current by recertifying. Read the current renewal rules when you book, and put the date in your calendar. A lapsed certification looks worse on a CV than one never earned.

### Choosing one provider first

Resist the urge to study all three clouds at once. Pick the provider your target employers use, and go deep. Look at ten job advertisements for the role you want in your area and count which certifications and tools appear. If you come from Windows and Active Directory, Azure is a natural fit because the identity and tooling already feel familiar. Once you hold one associate certification, a second provider is much quicker to learn, as the previous module showed.

### In practice

You want a junior cloud administrator job in a city where most advertisements mention Azure. You open the AZ-104 page and note the skills measured, the length, the languages and the price in your country. You also read the retake rule: after a failed attempt you wait 24 hours before the first retake, and longer for later ones. Then you plan: AZ-900 in the first month as a warm-up, AZ-104 two or three months later, and afterwards a specialism, such as security or networking. You write the dates down so the plan is something you will follow.

### Common mistakes

- Collecting fundamentals badges and stopping there.
- Memorising answers from practice dumps. This is against exam rules and fails you in interviews.
- Choosing an exam because it is popular rather than because it matches the job.
- Forgetting the renewal date.

### Key ideas

- A certification proves you studied a defined set of skills; labs and projects prove you can do the work.
- The levels run from fundamentals to associate to professional, and administrator jobs sit at associate level.
- AZ-104 matches this path most closely; the AWS and Google Cloud equivalents are CloudOps Engineer - Associate and the Google Cloud Engineer associate certification.
- Certifications expire, so note the renewal rules and dates.
- Choose one provider first, based on the jobs you want.

### Key terms

- **Certification**: a credential earned by passing a recognised exam.
- **Proctored**: taken with an invigilator, in person or watching online.
- **Fundamentals**: entry-level exams on cloud concepts.
- **Associate**: mid-level, role-based exams.
- **Renewal**: keeping a certification current.

## Lesson 2: Reading an exam skills outline

Imagine two learners preparing for the same exam. One reads whatever is interesting and watches random videos. The other opens the official list of what the exam measures and plans every week from it. The second learner wastes far less time. That list is the skills outline, and by the end of this lesson you will be able to read one, work out how deeply you must know each topic, turn it into a study plan, and decide when you are ready to book.

### What the outline is

Every provider publishes a **skills outline**, also called an exam guide or study guide, for each exam. It lists the areas the exam measures and roughly how much each is worth. For AZ-104, for example, the study guide is linked from the certification page, and the certification page names the areas assessed. The outline is free, written by the people who write the exam, and more accurate than any third-party summary. Treat it as your syllabus. Because the exam is written from it, every question can be traced back to a line in the outline, and a topic that is missing from the outline will not be tested.

### Domains and weighting

The outline splits the exam into **domains**, which are the major topic areas, and gives each a percentage range, called its **weighting**. A domain worth 25 to 30 percent of the exam should receive roughly a quarter of your study time, and a domain worth 10 percent should not take half of it. People often do the opposite, spending weeks on the topic they find fun and an afternoon on the one that carries more marks.

Percentages are ranges, not promises. The exact number of questions from each domain varies between exam sittings. Use them to set priorities, not to bet on which topics will appear.

### The verbs set the depth

Beneath each domain is a list of tasks, and each begins with a verb. The verb tells you how deeply you must know the topic. *Describe* or *identify* means you need to understand the idea and recognise it. *Configure*, *implement* or *deploy* means you must be able to do it, including the settings that matter and the order of the steps. *Manage*, *monitor* or *troubleshoot* means you must also cope when something goes wrong.

So "configure a network security group" is a different demand from "describe what a network security group is". A learner who has only read a definition will recognise the first, and still fail a question that asks which rule to change so that a web server becomes reachable. Reading a task without doing it is the main reason well-read candidates fail. Make a habit of turning each verb into an action: if the outline says configure, open a portal and configure it.

### Always use the current version

Outlines are updated, sometimes several times a year, as services change. A study guide from last year may list tasks that have been removed and miss new ones. The outline usually shows a date or a version, and the certification page shows when it was last updated. Before you start and again a few weeks before the exam, check that you are looking at the version that applies to the date you will sit it. The outline also links to official learning paths and documentation. Those pages are the primary source for the exam content, and they are written to match it.

### Turning the outline into a plan

Map each task in the outline to something you have already learned. For AZ-104, "manage Azure identities and governance" maps to the modules on Microsoft Entra ID, role-based access control and Azure Policy, and "implement and manage storage" maps to the storage modules. For each task, rate yourself honestly as *can do*, *partly* or *no*, and note whether you have done it in a lab, not only read about it.

| Task | Where I learned it | Confidence | Lab done |
| --- | --- | --- | --- |
| Create and assign a custom role | Module 11 | Partly | No |
| Configure a storage account | Storage modules | Can do | Yes |
| Configure a network security group | Networking modules | Partly | No |

Spend most of your time on the *no* and *partly* rows, weighted by how large their domain is. A partly-known task in a 30 percent domain should be ahead of a fully unknown one in a 5 percent domain.

### Measuring readiness

Providers offer ways to test yourself. Microsoft offers a practice assessment and an exam sandbox that shows the interface and question types before the real day. Use these to find weak areas, not to predict your result, because a practice score depends on how many times you have seen the questions. After each attempt, read the explanation for every answer you got wrong, and then go and do that task in a lab. Book the exam when you are consistently strong across the outline, not when you feel nervous or when the discount code is about to expire.

### In practice

You copy the AZ-104 outline into a spreadsheet, one row per task, and fill in the table above. You see that you rate yourself *no* on three virtual networking tasks, which belong to one of the larger domains. You spend two weeks building a virtual network, a peering and a network security group in a lab subscription, then re-rate yourself. After a month, almost every row says *can do* with a lab beside it, and you book the exam for the following week.

### Common mistakes

- Studying what is interesting instead of what is weighted.
- Using an old outline after the exam has changed.
- Reading about a task without ever doing it.
- Ignoring the verbs and learning only definitions.

### Key ideas

- The skills outline is the official list of what an exam measures, and it is free.
- Domains carry weightings; share your time accordingly.
- The verb in each task tells you the depth: describe, configure or troubleshoot.
- Check the outline's date and use the version for your exam date.
- Rate yourself task by task, with labs, and book when you are consistently strong.

### Key terms

- **Skills outline**: the official list of what an exam measures.
- **Domain**: a major topic area with a percentage weighting.
- **Weighting**: the share of the exam a domain is worth.
- **Practice assessment**: a provider's sample test used to find weak areas.

## Lesson 3: Hands-on practice and labs

Employers hire people who can fix things, and you cannot learn to fix things by reading. A learner who has deployed a virtual machine, broken its network and repaired it will answer an interview question in a minute that would otherwise take a vague five. By the end of this lesson you will be able to set up a safe, cheap practice environment, protect yourself from surprise bills, run a repeatable set of labs, and tear everything down afterwards.

### Where to practise

Most providers give new customers a way to try the platform without paying for everything. This may be a **free tier**, which is a limited amount of free usage each month, a free trial credit that expires, or free sandboxes inside their learning content that are created for you and removed automatically. The offers, the limits and how long they last change often, so read the current terms on the provider's own website before you sign up.

Keep practice separate from anything real. Use a dedicated subscription or account that belongs to you, not your employer's, and protect the sign-in with multifactor authentication. A lab account holds a payment method and can create expensive resources, so an attacker who takes it over can run up a large bill quickly.

### Control the cost before you build

The most common beginner accident is not a mistake in a configuration. It is forgetting something. A virtual machine left running, a public IP address nobody deleted, or a managed database that has no free allowance can quietly cost money every day. So the first lab is not a virtual machine. It is a budget.

A **budget** records the amount you are willing to spend in a period. In Azure it belongs to Cost Management, and you can attach **alerts** that email you when spending reaches a percentage of it. The command below creates a monthly cost budget of 20 units of your billing currency. The `az consumption` command group is in preview, so check the current reference before relying on it, and note that the start date must be the first day of a month:

```bash
az consumption budget create --budget-name lab-budget \
  --amount 20 --category cost --time-grain monthly \
  --start-date 2027-01-01 --end-date 2027-12-31
```

The command creates only the budget. It does not by itself email you. Add the alert thresholds in the Cost Management page of the portal, or pass notifications when you create the budget with the resource group version of the command. Then confirm you can see the budget with `az consumption budget list`. AWS has a similar feature called AWS Budgets, and Google Cloud has budgets and alerts in its billing section.

### Build and destroy with code

Clicking through a portal teaches you where the buttons are, but it is slow to repeat and easy to forget. Use infrastructure as code, with a Bicep or Terraform file, so you can build a whole lab in minutes and delete it in seconds. This also gives you something you can show an employer, because the file records exactly what you built. Teardown becomes a single command instead of a hunt through the portal for leftovers. Rebuilding from code also means a lab that goes wrong costs you minutes, so you can experiment more freely and try the same exercise again with a variation.

### A repeatable set of labs

Rather than doing random tutorials, work through a set that matches the jobs you will do. Create a resource group and a virtual network with two subnets. Deploy a virtual machine into one of them and connect to it. Store a file in a storage account and share it securely with a time-limited link. Assign a least-privilege role to a test user and confirm it can do only what it should. Send logs to a Log Analytics workspace and run a query. Create an alert on a metric. Take a backup of the VM, delete a file and restore it. Each of these is a task that appears in the AZ-104 outline and in junior job descriptions.

### Practise breaking things

Building is only half the skill. Administrators spend much of their time diagnosing problems, so practise that too. Break something on purpose and find it using the evidence. Add a network security group rule that blocks port 443 and see how the failure looks from the client. Remove a role assignment and read the error message. Stop a service and watch the alert fire. Then repair it using logs and metrics, not by deleting everything and starting again. This is exactly what scenario questions in interviews ask about.

### Tear down and check

When a lab ends, delete it, then check that nothing remains. In Azure, deleting a resource group removes everything inside it:

```bash
az group delete --name rg-lab --yes --no-wait
az group list --output table
```

`az group delete` removes the group named `rg-lab` and all its resources, `--yes` skips the confirmation prompt and `--no-wait` returns at once while deletion continues. Run the list command a few minutes later, and the group should be gone. Always check the name before you run a delete command, because it cannot be undone. Also look in the portal's cost view the next day. A resource created outside the group, such as a storage account made by a wizard in another group, will show up there with a charge.

### In practice

After each lab, write a short note: what you built, what went wrong and how you fixed it. Three lines are enough. A folder of such notes, with the Bicep files beside them, becomes the raw material for your portfolio and for your interview stories. If a lab failed and you fixed it, that is better material than a lab that worked first time.

### Common mistakes

- Leaving resources running after the lab.
- Skipping the budget alert.
- Following a tutorial step by step and never trying it without the guide.
- Using a real work account for experiments.

### Key ideas

- Use a free tier, trial credit or sandbox, in an account separate from any real work.
- Create a budget and alerts before you build anything.
- Use infrastructure as code so labs can be rebuilt and deleted quickly.
- Practise troubleshooting by breaking things on purpose and fixing them with logs.
- Delete everything at the end and check that nothing is left.

### Key terms

- **Free tier**: limited free usage offered to new accounts.
- **Budget alert**: a notification when spending reaches a set amount.
- **Lab**: a practice exercise in a real or simulated environment.
- **Teardown**: deleting lab resources when finished.

## Lesson 4: Cloud administrator interviews

You have the knowledge and some labs, and you are invited to an interview. Many learners dread it because they imagine being asked an obscure question they cannot answer. In practice, junior cloud administrator interviews are more predictable than that, and you can prepare for them. By the end of this lesson you will know the three kinds of question you will be asked, how to answer each with a clear method, and how to be honest about what you do not yet know.

### What the interviewer wants to learn

An interviewer for a junior role knows you cannot have seen everything. They want to find out whether you understand the basics, whether you think in an orderly way when something is broken, and whether you would be pleasant and reliable to work beside. So how you think matters more than whether you remember every service name. Many interviews have three parts: questions on concepts, scenarios to solve, and questions about your past behaviour. Some add a short practical test. Preparing for each kind separately works better than trying to memorise answers, because the interviewer will vary the wording and the details.

### Concept questions

Concept questions check the foundations. "What is the shared responsibility model?" "What is the difference between a Region and an Availability Zone?" "How does a network security group work?" "What does least privilege mean?" A good answer is short and has three parts: a plain definition, a reason it matters, and a small example. For instance: "Least privilege means giving a person or service only the access it needs for its job. It limits the damage if an account is stolen or someone makes a mistake. For example, a helpdesk user who resets passwords gets a role for that, not Owner on the subscription."

Notice that the example comes from your own experience of the path. Interviewers remember concrete examples much more than textbook definitions. Practise five or six of these aloud, such as the shared responsibility model, Regions and zones, role-based access control, encryption at rest and what a budget does, and time yourself. A good answer takes about thirty seconds, and the interviewer can always ask for more detail.

### Scenario questions

A scenario question describes a problem: "A virtual machine cannot reach the internet." "A user cannot open a storage container." "The bill doubled this month." The interviewer is not looking for one correct fix. They are watching your method.

A good method has four steps. First, clarify: ask what changed, since when, and for whom. Second, form the likely causes and check them from the simplest to the most complex. Third, say what evidence you would look at for each, such as a log, a metric or a portal page. Fourth, say how you would fix it and confirm the fix. You can say all of this out loud even when you are unsure of the exact answer, and that is what they want to hear. For the bill that doubled, you would ask which month and which service, open cost analysis grouped by service and resource group, look for a new or resized resource, and check who created it in the activity log. Each step is a reasonable thing to do without knowing the answer in advance.

### Behavioural questions

Behavioural questions begin "Tell me about a time when..." They ask for a real past situation, to see how you act. Use a simple shape: the **situation** (what was happening), the **action** you took, the **result**, and what you **learned**. Keep each story to about two minutes, and make sure the action part is about what you did, using "I" rather than "we", so the interviewer can see your own contribution. Choose stories from labs, study, volunteering or earlier jobs, even non-technical ones. A story about fixing a failed lab deployment, or helping a colleague with a printer, is fine if you tell it clearly and honestly. Do not invent drama. If the result was only partly good, say so and say what you would do differently, because interviewers value learning more than perfect outcomes.

### Practical tests and honest answers

Some employers give a short practical task in a portal or terminal, or a take-home exercise. Read the task carefully, explain what you are doing while you do it, and leave the resources cleaned up. If you do not know a detail, say so, and then say how you would find out: "I do not remember the exact command, but I would check the documentation for the storage CLI and test it in a sandbox first." That answer shows maturity. Guessing confidently and being wrong does the opposite.

Also prepare questions of your own. Ask how the team handles on-call, how changes are approved, how environments are separated, and what you would learn in your first three months.

### In practice

Practise a troubleshooting answer out loud, using the virtual machine that cannot reach the internet. A strong answer is a sequence:

1. Check that the VM is running and has a network interface and an IP address.
2. Check the network security group rules for outbound traffic.
3. Check the route table and whether a firewall or gateway sits in the path.
4. Check DNS resolution.
5. Test from inside the VM and read the logs.

You explain why you start with the simplest check: most faults are a stopped VM, a missing rule or a wrong address, not something exotic. Prepare two or three short stories in the situation, action, result shape, and review your own lab projects so that you can explain every choice you made. Be honest about what you did in a lab and what you did in production.

### Common mistakes

- Naming a service without saying what problem it solves.
- Jumping to a fix without asking questions or checking basics.
- Claiming production experience you do not have.
- Having no questions for the interviewer.

### Key ideas

- Expect concept, scenario and behavioural questions, and sometimes a practical test.
- Answer concept questions with a definition, a reason and an example.
- For scenarios, clarify, check causes from simple to complex, name the evidence and confirm the fix.
- Use situation, action, result and learning for behavioural stories.
- Saying you would find something out is better than guessing.

### Key terms

- **Scenario question**: an interview question describing a problem to solve.
- **Behavioural question**: a question about how you acted in a past situation.
- **Troubleshooting method**: a repeatable order of checks, from simple to complex.
- **Practical test**: a short hands-on task done during or after an interview.

## Lesson 5: Building your portfolio

A hiring manager reads your CV and sees the word "Azure". So have a hundred other applicants. What would make them stop at yours is something they can open and read: a real project, explained clearly. A portfolio is how a beginner with no cloud job history shows what they can do. By the end of this lesson you will know what to put in one, how to structure each project, how to keep it safe from leaking secrets, and where your career can go next.

### What a portfolio is

A **portfolio** is a small collection of public examples of your work. For a cloud administrator it usually lives on a code hosting site such as GitHub, with a short profile page that links to each project. It is not a gallery of screenshots. Each item is something a stranger can read, understand and, ideally, deploy themselves.

Quality matters far more than quantity. Three well-explained projects beat ten repositories that contain only a file and no description. A reader who finds an empty or half-finished repository will assume the rest of your work looks the same.

### Choosing projects that match the job

Pick projects that resemble real junior tasks. Good examples are a secure network with a virtual machine deployed by code, a small web application with its infrastructure written in Bicep or Terraform, a monitoring and alerting setup that sends an email when a service fails, a backup and restore test with notes on what you recovered, and a cost report that finds waste and shows the saving. Each of these links to a module you have done, so you already know the content. The skill is in presenting it. Choose a topic you can explain in a conversation. If an interviewer asks why you picked a particular virtual machine size or storage redundancy, you want the answer to be a reason, not "the tutorial used it".

### The README is the project

The **README** is the first file a visitor sees, and for most visitors it is the project. Write it for a stranger. A good README answers these questions in order: what problem does this solve, what is the design (a diagram helps a great deal), how do I deploy it, how did you test that it works, what does it cost to run, and what would you improve next. The last two are especially valuable. They show that you think about money and that you know your work is not finished. A short section called "Limitations" listing what is missing, such as no private endpoints or no automated tests, is a sign of an engineer, not a weakness.

Write the README as if the reader has an hour and has never met you. Then ask a friend to follow it and see where they get stuck.

### Never publish secrets

A public repository is visible to everyone, including attackers who scan new commits for passwords. Never commit keys, passwords, tokens, connection strings or real subscription and tenant IDs. A secret that has been pushed must be treated as stolen even if you delete it a minute later, because the history keeps it. Use example files, such as `parameters.example.json`, with fake values. List the real files in `.gitignore` so Git ignores them, and run a **secrets scanner**, a tool that checks code for things that look like keys, before you push.

### Keep the history and the profile clean

Use **Git** properly: small commits with clear messages, not one commit called "stuff". A recruiter who looks at your history sees how you work. Your CV and professional profile should list your skills, certifications, tools and the links to your three best projects, in plain words. Avoid listing every service you have clicked on once.

Be honest about what is yours. If a project began from a tutorial, say so, and describe what you changed or extended. Copying a tutorial and presenting it as original work is easy to spot in an interview, where you will be asked why you made each choice.

### Where careers go from here

A first job in cloud support or as a cloud administrator is a starting point. From there people commonly move towards systems or DevOps engineering, cloud security, networking or architecture. Pick a specialism after a year or so of real work, and match your next certification to it. Security roles lead towards exams on security operations and identity, networking roles towards network engineering exams, and DevOps roles towards automation and container exams. Talk to colleagues in those roles before you choose, because what the work is like day to day matters as much as the job title. Keep your portfolio current as you learn, because a portfolio that stops in the year you graduated looks stale.

### In practice

Structure each project repository in the same simple way:

```text
project-name/
  README.md
  diagram.png
  main.bicep
  parameters.example.json
  .gitignore
```

Here `main.bicep` holds the infrastructure, `parameters.example.json` shows which values the deployer must supply, using fake ones, and `.gitignore` keeps real parameter files out. Before each push, check what you are about to publish:

```bash
git status
git diff --staged
```

`git status` lists changed and new files, so you can spot a file that should not be there. `git diff --staged` shows the exact lines that will go into the next commit. Read them for anything that looks like a key. Then put your three best project links at the top of a short CV.

### Common mistakes

- Publishing credentials or personal data in a repository.
- Pushing code with no explanation of what it does.
- Copying a tutorial and presenting it as original work.
- Letting the portfolio go stale.

### Key ideas

- A portfolio is a few public, well-explained projects that match real junior tasks.
- The README states the problem, design, deployment, testing, cost and next steps.
- Never publish secrets; use example files, `.gitignore` and a secrets scanner.
- Clean Git history and an honest, plain CV make the work easy to trust.
- Plan a specialism and keep learning after you are hired.

### Key terms

- **Portfolio**: a collection of examples showing your skills.
- **README**: a document explaining a project.
- **Secrets scanning**: automatically checking code for keys and passwords.
- **Specialism**: a focus area, such as security or networking, chosen after the basics.

## Lesson 6: System-design interviews for cloud architects

An administrator interview asks what you would check. An architect interview asks what you would build, and why. The interviewer gives you an open problem, such as "design a highly available web application", and then watches how you think. There is no single correct drawing. By the end of this lesson you will have a repeatable method for the whole conversation: ask questions first, state assumptions, draw a simple design, go deep on the riskiest part, and talk honestly about failures and trade-offs.

### What the interview tests

A **system-design interview** is an open-ended conversation, usually 45 minutes to an hour, around a whiteboard or shared drawing tool. It is common for architect and senior engineer roles, and it is a useful skill even for administrators who want to move up. The interviewer is not checking that you can name a lot of services. They are looking for **structured thinking**: do you find out what is needed before designing, do you reason about trade-offs, and can you explain your choices clearly to someone else?

### Start with questions, not boxes

The most common mistake is to start drawing at once. Begin by asking what the system must do and how well. How many users are there, and how fast might that grow? What availability is expected: can it be down for an hour a month, or must it almost never stop? Must data stay in one country? What is the budget? How much data loss and how long an outage can the business accept? Those last two are the recovery point and recovery time targets you met earlier in the path.

The answers decide the design. A website for a local sports club and a payment system for a bank are both "web applications", and they should not look alike. Asking the questions also shows judgement, which is what the interviewer is hunting for.

### State assumptions with rough numbers

Interviewers will often say "you decide". Do so, but say your assumptions aloud, with rough figures: "I will assume 10,000 users a day, mostly in Europe, with a peak at lunchtime, and that we can accept a few minutes of downtime a year." The numbers need not be exact. They show that you know traffic and data volume drive the choices, and they give you something to adjust if the interviewer corrects you. If the interviewer replies that the real figure is a million users, you can say which parts of your design change, such as a bigger database tier and a caching layer, and which stay the same.

### Start simple, then grow the design

Draw the simplest design that meets the requirements, and then improve it. A basic highly available web application might have users, a DNS service, a load balancer, several web servers spread across Availability Zones, a managed database with a replica in another zone, and object storage for static files. That is already a good answer.

Add caching, a message queue or a content delivery network only when a requirement calls for it. For example, if users are spread worldwide and pages load slowly, a content delivery network helps. If the interviewer says traffic is small, adding it is wasted cost and complexity, and saying so shows maturity.

### Every choice is a trade-off

Say what each decision gains and what it costs. A managed database costs more than running your own on a virtual machine but removes patching, backups and failover work. Spreading across more zones or Regions improves reliability, but raises cost and complexity. A second cloud provider might reduce dependence on one vendor but doubles the skills and tooling needed, as module 73 explained. A **trade-off** is a choice that improves one quality at the cost of another, and naming it proves you understand the choice.

Be honest about the services you name. "I would use a managed database such as Azure SQL Database or Amazon RDS, and I have run the Azure one in a lab" is much better than a confident claim you cannot support.

### Cover the pillars without being asked

After the high-level design, go deeper into the riskiest part, and cover the topics you know matter. How does the system survive a zone failure? How do users and services authenticate, and which permissions do they get? Where is data encrypted? How is it monitored, and who is alerted? How is a new version deployed and rolled back? What does it roughly cost per month? These are the pillars of the Well-Architected frameworks from earlier in the path, and raising them yourself shows that you design for operations, not only for the diagram.

### Failure modes

Finish by discussing **failure modes**: specific ways the system can break, with the planned response. What happens if a zone goes down? If the database fails? If a bad deployment ships? If a certificate expires? For each, say how you would detect it and what happens next. Having an answer for each is more convincing than any diagram. Also say what you would not protect against and why. A design that survives a zone failure but not a whole-Region outage is fine if the requirements allowed a day of downtime in that rare case, and being clear about that boundary shows you understand cost against risk. Mention how you would test the plan, because an untested recovery plan is only an assumption.

### In practice

Practise with a few classic prompts: a highly available web application, a file-sharing service, a disaster recovery plan for a database, a landing zone for a company with three teams. Use the same skeleton each time and say it aloud:

1. Requirements and constraints.
2. Assumptions and rough scale.
3. High-level diagram.
4. Deep dive on the riskiest part.
5. Failure modes, security and cost.
6. What you would change as the company grows.

Draw as you talk. Boxes and arrows for users, network entry, compute, data and monitoring are enough. Record yourself or practise with a friend, and review whether you asked questions before drawing and whether you named a trade-off for every major choice.

### Common mistakes

- Jumping straight to a diagram without asking about requirements.
- Naming many services without saying why each is there.
- Designing for huge scale when the stated need is small.
- Ignoring security, monitoring and cost until the interviewer prompts you.
- Defending one answer instead of discussing alternatives when challenged.

### Key ideas

- The interview tests structured thinking, not a single correct design.
- Ask about users, availability, data location, budget and recovery targets first.
- State assumptions with rough numbers, then start simple and add components only when required.
- Name the trade-off in each choice and be honest about your experience.
- Cover resilience, security, monitoring, deployment and cost, and finish with failure modes.

### Key terms

- **System-design interview**: an interview where you design a solution to an open-ended problem.
- **Requirements**: what the system must do and the targets it must meet, such as availability and recovery time.
- **Assumption**: a stated estimate you design around and can change when corrected.
- **Trade-off**: a choice that improves one quality at the cost of another.
- **Failure mode**: a specific way the system can break, with the planned response.

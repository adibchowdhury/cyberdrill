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
];

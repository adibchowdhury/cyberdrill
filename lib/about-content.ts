/** Everything the About page says. The founder section is the owner's own text: change it only when they ask. */

export const aboutHero = {
  title: ["Practice the job", "before you get it."],
  description:
    "Courses teach you the ideas. Employers ask what you have done with them. HackLynx is here to close that gap in IT and cybersecurity.",
  primary: { label: "Explore learning paths", href: "/path" },
  secondary: { label: "Meet the founder", href: "#founder" },
} as const;

export const gap = {
  title: ["The book gives you the answer.", "The job gives you the problem."],
  description:
    "Reading is how you start. But at work, nobody tells you which chapter the problem came from. So HackLynx teaches the topic first, then hands you a ticket.",
  note: "Example tickets. The people and companies in them are made up.",
};

export type GapTopic = {
  id: string;
  label: string;
  book: { chapter: string; text: string[]; remember: string };
  ticket: { id: string; title: string; from: string; request: string };
  evidence: { title: string; lines: { text: string; kind?: "command" | "quiet" }[] };
  questions: string;
};

export const gapTopics: GapTopic[] = [
  {
    id: "permissions",
    label: "File permissions",
    book: {
      chapter: "Groups and permissions",
      text: [
        "Give permissions to groups, not to people. Then put each person in the groups their job needs.",
        "When someone belongs to several groups, the access those groups allow adds up.",
      ],
      remember: "Access follows the group.",
    },
    ticket: {
      id: "REQ-3184",
      title: "Can't open the budget folder",
      from: "Maria Lopez, Finance",
      request: "I moved to Finance on Monday. Everyone else on my team can open the budget folder, but I get “Access is denied”.",
    },
    evidence: {
      title: "Windows PowerShell",
      lines: [
        { text: "PS C:\\> (Get-ADPrincipalGroupMembership maria.lopez).Name", kind: "command" },
        { text: "Domain Users" },
        { text: "Interns" },
      ],
    },
    questions: "What is missing, and who has to approve it? And once you fix it, why might it still fail until Maria signs in again?",
  },
  {
    id: "dns",
    label: "DNS",
    book: {
      chapter: "How names become addresses",
      text: [
        "People use names. Computers connect to IP addresses. DNS is the service that turns one into the other.",
        "A computer asks its DNS server for a name, and the server answers with the address in its records.",
      ],
      remember: "Name in, address out.",
    },
    ticket: {
      id: "INC-2719",
      title: "The intranet is down in Denver",
      from: "Sam Okafor, Denver office",
      request: "Nobody here can open the intranet this morning. I called the Dallas office and it works fine for them.",
    },
    evidence: {
      title: "Command Prompt",
      lines: [
        { text: "C:\\>nslookup intranet.contoso.com 10.20.0.10", kind: "command" },
        { text: "Name:    intranet.contoso.com" },
        { text: "Address:  10.0.10.44" },
        { text: "C:\\>nslookup intranet.contoso.com 10.0.0.10", kind: "command" },
        { text: "Name:    intranet.contoso.com" },
        { text: "Address:  10.0.10.60" },
      ],
    },
    questions: "Two DNS servers give two different answers. Which one is right, and why is the other out of date?",
  },
  {
    id: "lockout",
    label: "Account lockouts",
    book: {
      chapter: "Reading the Security log",
      text: [
        "Too many wrong passwords in a row lock an account, which slows down anyone trying to guess their way in.",
        "With auditing on, Windows records each lockout in the Security log as event ID 4740.",
      ],
      remember: "4740 means locked out.",
    },
    ticket: {
      id: "INC-2806",
      title: "Account keeps locking",
      from: "Help desk",
      request: "James Carter has been locked out four times since 8:00 AM. He says he has not typed his password wrong once.",
    },
    evidence: {
      title: "Event Viewer",
      lines: [
        { text: "Event 4740, Security", kind: "quiet" },
        { text: "A user account was locked out." },
        { text: "Account Name:          james.carter" },
        { text: "Caller Computer Name:  OLD-LAPTOP-17" },
      ],
    },
    questions: "Is someone attacking his account, or is an old laptop still trying his last password? How would you prove it?",
  },
];

export type Certification = {
  name: string;
  /** The official badge image from the owner's Credly account, in public/about/. Until it is there, the name is shown. */
  badge: string | null;
};

export const founder = {
  title: "Meet the founder",
  /** A photo in public/about/, or null until the owner sends one. */
  photo: null as string | null,
  name: "Adib C.",
  role: "Founder & Cybersecurity Professional",
  bio: [
    "I'm Adib, a cybersecurity professional and the founder of HackLynx.",
    "I have nearly half a decade of experience across multiple areas of technology, including software development, systems administration, networking, automation engineering, and cybersecurity. Throughout my career, I've worked in large corporate environments, gaining firsthand experience with the technologies, challenges, and responsibilities that IT professionals encounter every day.",
    "Alongside my professional experience, I hold a bachelor's degree in Information Systems and a master's degree in Cybersecurity and Information Assurance.",
    "My journey through education, certifications, and professional experience has given me a unique perspective on the challenges of breaking into the technology industry. It's also what inspired me to build HackLynx.",
  ],
  certifications: [
    { name: "Security+", badge: null },
    { name: "CySA+", badge: null },
    { name: "PenTest+", badge: null },
  ] as Certification[],
};

export const expect = {
  title: "What to expect",
  items: [
    {
      title: "Five paths to choose from",
      text: "Windows, Linux, networking, cybersecurity and cloud. Each one runs from the basics to advanced work.",
    },
    {
      title: "Safe places to make mistakes",
      text: "The servers, networks and companies are simulated and run in your browser. If you break something, nobody loses their data.",
    },
    {
      title: "No promises we can't keep",
      text: "HackLynx is not a certification program, and it does not replace a degree or an industry certification. It builds practical skills, but it cannot guarantee an interview or a job.",
    },
    {
      title: "A person reads your email",
      text: "If something is wrong, confusing or missing, tell us.",
      link: { label: "Contact HackLynx", href: "/contact" },
    },
  ],
  free: {
    title: "Free right now",
    text: "Every path, lesson and project is open with a free account during early access.",
  },
};

export const aboutCta = { title: "Pick a path and start.", action: { label: "Explore learning paths", href: "/path" } } as const;

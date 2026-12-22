export const hero = {
  description: "Master IT and cybersecurity through interactive lessons, hands-on simulations, and real-world projects.",
  subheading:
    "Master IT and cybersecurity through interactive lessons, hands-on simulations, and real-world projects. Build the technical skills employers expect and prove your competence with a portfolio of practical work.",
  primary: "Start Learning",
  secondary: "Explore Learning Paths",
} as const;

export const features = [
  {
    id: "learn",
    label: "01 Learn",
    title: "Understand how it really works.",
    description:
      "Short, focused lessons explain the concepts behind Windows administration, networking and security, with the commands and examples you'll actually use on the job.",
    points: [
      "Bite-sized lessons organized into learning paths",
      "Real commands and examples in every lesson",
      "Common mistakes, so you avoid them at work",
    ],
    action: { label: "Browse the learning path", href: "/path" },
  },
  {
    id: "practice",
    label: "02 Practice",
    title: "Test yourself before it counts.",
    description:
      "Try what you learned on a simulated Windows Server: type real PowerShell and cmd commands and see exactly what they change. Quizzes and practice exams are coming soon.",
    points: [
      "Hands-on practice in a simulated Windows Server",
      "Interactive diagrams you can step through in lessons",
      "Quizzes and timed practice exams (coming soon)",
    ],
    action: null,
  },
  {
    id: "projects",
    label: "03 Projects",
    title: "Prove it with real-world projects.",
    description:
      "Complete realistic IT tickets on simulated Windows servers, from setting up a new server to fixing what's broken. Every project becomes experience you can talk about in interviews and add to your resume.",
    points: [
      "Realistic tickets with requirements, not step-by-step instructions",
      "Automatic checks confirm your work",
      "A project summary you can share and add to your resume (coming soon)",
    ],
    action: { label: "View projects", href: "/path#projects" },
  },
] as const;

export const journey = {
  eyebrow: "BUILT FOR YOUR JOURNEY",
  title: "Wherever you're starting, there's a path forward.",
  cards: [
    { title: "Students & Graduates", text: "Turn classroom knowledge into practical experience." },
    { title: "Career Changers", text: "Discover cybersecurity roles and build a technical foundation." },
    { title: "IT & Security Professionals", text: "Strengthen hands-on skills and prepare for your next role." },
  ],
} as const;

export const pricing = {
  eyebrow: "SIMPLE PRICING",
  title: "Start free. Go Pro for every path.",
  description: "Phase 1 of every learning path is free with an account. One simple plan unlocks everything else.",
  free: {
    plan: "Free",
    price: "$0",
    description: "With a free account",
    items: ["Phase 1 of every learning path", "Lessons, diagrams and IT-ticket projects", "Windows Server simulations in phase 1"],
  },
  pro: {
    plan: "HackLynx Pro",
    price: "$9.99/month",
    yearly: "or $99/year (save 17%)",
    description: "Every path, every module",
    items: ["Every module of all five paths, as each is published", "Every Windows Server simulation", "The Interview Academy", "Cancel anytime"],
    note: "Plus tax where it applies. Cancel anytime.",
  },
  action: "See pricing",
} as const;

/** Shown on the homepage instead of the plans while HackLynx is free (EVERYTHING_FREE in lib/access-rules.ts). */
export const freeForNow = {
  eyebrow: "FREE DURING EARLY ACCESS",
  title: "Everything is free right now.",
  description: "Every learning path, lesson, simulation and project, and the Interview Academy, is free with a free account while we polish the content.",
  action: "Create a free account",
} as const;

export const faq = [
  {
    question: "Do I need cybersecurity experience?",
    answer:
      "Some foundational IT or cybersecurity knowledge is helpful for technical training. Our public career exploration tools are designed for anyone considering the field.",
  },
  {
    question: "Is HackLynx a certification program?",
    answer:
      "No. HackLynx focuses on practical job skills and documented experience. It does not replace accredited degrees or industry certifications.",
  },
  {
    question: "Will HackLynx help me get a job?",
    answer:
      "HackLynx is designed to strengthen practical skills and career confidence, but does not guarantee interviews, employment, or specific outcomes.",
  },
  {
    question: "Do I need my own computer?",
    answer:
      "Some planned home lab projects will require a computer capable of running virtual machines or security tools. Requirements will be provided for each project.",
  },
] as const;

export const finalCta = {
  title: "Ready to build your cybersecurity future?",
  description: "Find your career path and take the first step toward developing practical skills.",
  action: "Get Started",
} as const;

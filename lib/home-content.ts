export const hero = {
  badge: "Learn by doing, not just studying",
  title: "Your cybersecurity career starts with real skills.",
  description:
    "Discover the right cybersecurity career, identify your skill gaps, and build hands-on experience with realistic training designed around actual job responsibilities.",
  primary: "Explore Careers",
  secondary: "How It Works",
  indicators: ["Career-focused", "Practical projects", "Free career tools"],
} as const;

export const challenge = {
  eyebrow: "THE CHALLENGE",
  title: "Knowing cybersecurity isn't the same as doing cybersecurity.",
  description:
    "You can study concepts, earn certifications, and understand security frameworks — yet still feel unprepared when an employer asks you to solve a real technical problem.",
  cards: [
    { title: "Theory", text: "You understand the concepts." },
    { title: "Practice", text: "But need more real experience." },
    { title: "Career", text: "You want to be job-ready." },
  ],
  statement: "CyberDrill is designed to help bridge that gap.",
} as const;

export const explore = {
  eyebrow: "EXPLORE YOUR FUTURE",
  title: "Not sure which cybersecurity career is right for you?",
  description: "Start by discovering your interests or exploring the job market. No account required.",
  tools: [
    {
      title: "Career Match",
      description: "Find cybersecurity roles that fit your interests, personality, strengths, and preferred work style.",
      badge: "Free assessment",
      action: "Find My Career",
      href: "/careers/match",
    },
    {
      title: "Career Insights",
      description: "Explore cybersecurity salaries, hiring demand, trending technical skills, and career opportunities.",
      badge: "Free research tool",
      action: "Explore Insights",
      href: "/careers/insights",
    },
  ],
  preview: "Preview page. Not available yet.",
} as const;

export const howItWorks = {
  eyebrow: "HOW CYBERDRILL WORKS",
  title: "One clear path. Four connected steps.",
  description: "From choosing a cybersecurity career to demonstrating what you've learned.",
  steps: [
    {
      title: "Choose Your Target Job",
      description: "Select a cybersecurity role based on your interests and career goals.",
    },
    {
      title: "Identify Your Skill Gaps",
      description: "Take a practical assessment to understand your current technical strengths and weaknesses.",
    },
    {
      title: "Train for the Job",
      description: "Work through focused lessons, realistic workplace scenarios, and guided home lab projects.",
    },
    {
      title: "Demonstrate Your Skills",
      description: "Complete independent challenges and document your practical competencies in a portfolio.",
    },
  ],
  note: "Steps 2 to 4 are in development.",
  action: "Learn How It Works",
} as const;

export const pathways = {
  eyebrow: "CAREER PATHWAYS",
  title: "Train for the job you actually want.",
  description: "Explore role-specific pathways built around practical responsibilities.",
  featured: {
    title: "Vulnerability Management Analyst",
    badge: "First planned pathway",
    description: "Learn to discover, analyze, prioritize, and manage security vulnerabilities across enterprise systems.",
    skills: ["Nessus", "Risk Analysis", "Remediation", "Reporting"],
    action: "Explore This Pathway",
    href: "/careers/vulnerability-management-analyst",
  },
  upcoming: ["SOC Analyst", "Cloud Security", "IAM Analyst"],
  action: "Browse All Careers",
} as const;

export const learning = {
  eyebrow: "LEARNING EXPERIENCE",
  title: "Practice the work, not just the questions.",
  description: "Develop the skills you'll need when working with actual systems and security problems.",
  cards: [
    { title: "Workplace Simulations", text: "Investigate realistic technical issues." },
    { title: "Home Lab Projects", text: "Build and configure your own environments." },
    { title: "Practical Assessments", text: "Test your ability to solve problems." },
    { title: "Skill Portfolio", text: "Document the work you've completed." },
  ],
  note: "These are CyberDrill's planned learning experiences and are not yet available.",
} as const;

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
  title: "Start exploring for free.",
  description: "Accessible career tools today, with affordable training plans as the platform grows.",
  free: {
    plan: "Free",
    price: "$0",
    description: "Career exploration tools",
    items: ["Career Match", "Career Insights", "Career catalog"],
  },
  pro: {
    plan: "Pro concept",
    priceLabel: "Proposed price",
    price: "$2.99/month",
    description: "Hands-on training",
    items: ["Job pathways", "Home labs", "Skill assessments"],
    disclaimer: "Pricing and training features are proposed, not currently available.",
  },
  action: "View Pricing",
} as const;

export const faq = [
  {
    question: "Do I need cybersecurity experience?",
    answer:
      "Some foundational IT or cybersecurity knowledge is helpful for technical training. Our public career exploration tools are designed for anyone considering the field.",
  },
  {
    question: "Is CyberDrill a certification program?",
    answer:
      "No. CyberDrill focuses on practical job skills and documented experience. It does not replace accredited degrees or industry certifications.",
  },
  {
    question: "Will CyberDrill help me get a job?",
    answer:
      "CyberDrill is designed to strengthen practical skills and career confidence, but does not guarantee interviews, employment, or specific outcomes.",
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

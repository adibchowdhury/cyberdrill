/** Everything the About page says. What it says about the founder comes from the owner: add a fact only when they supply it. */

export const aboutHero = {
  title: ["Learn IT", "by doing the work."],
  description:
    "HackLynx is a training platform for IT and cybersecurity. Learn the fundamentals, practice on simulated systems, solve realistic tickets and get ready to talk about your work in an interview.",
  primary: { label: "Start training", href: "/path" },
  secondary: { label: "Meet the founder", href: "#founder" },
} as const;

export const mission = {
  title: "Our mission",
  statement: "HackLynx exists to turn what you study into work you can talk about in an interview.",
  text: "Many people can list what they have studied. It is harder to describe a problem you have solved. Hands-on projects give you that answer: what was wrong, what you did, and how you knew it was fixed.",
  steps: {
    work: {
      title: "You do the work",
      ticket: "The company website is down",
      tasks: ["Find the cause", "Fix it", "Prove the site is back"],
    },
    resume: {
      title: "It earns a line on your resume",
      line: "Restored a failed web server in a simulated environment: traced the fault in the logs, corrected it and verified the service.",
    },
    interview: {
      title: "It answers the interview question",
      question: "Tell me about a time you fixed something that was down.",
      answer: "In a lab project, a company's website went down. I found the fault in the logs, fixed it, and tested the site before I closed the ticket.",
    },
  },
  note: "Always say that it was a simulated project. It shows an employer how you think and what you can do, but nobody can promise you an interview or a job.",
};

export const founder = {
  title: "Meet the founder",
  photo: "/about/founder.webp",
  name: "Adib C.",
  role: "Founder & Cybersecurity Professional",
  intro: "I'm Adib, a cybersecurity professional and the founder of HackLynx.",
  bio: [
    "I have nearly half a decade of experience across multiple areas of technology, including software development, systems administration, networking, automation engineering, and cybersecurity. Throughout my career, I've worked in large corporate environments, gaining firsthand experience with the technologies, challenges, and responsibilities that IT professionals encounter every day.",
    "Alongside my professional experience, I hold a bachelor's degree in Information Systems and a master's degree in Cybersecurity and Information Assurance, as well as the CompTIA Security+, CySA+, and PenTest+ certifications.",
  ],
  education: [
    { degree: "Master's degree", field: "Cybersecurity and Information Assurance" },
    { degree: "Bachelor's degree", field: "Information Systems" },
  ],
  experience: {
    length: "Nearly half a decade",
    place: "Including large corporate environments",
    fields: ["Cybersecurity", "Systems administration", "Networking", "Automation engineering", "Software development"],
  },
};

export const why = {
  title: "Why I built HackLynx",
  statement: "Studying IT and doing the job are two different skills.",
  headings: ["When you study", "On the job"],
  pairs: [
    ["The question tells you the topic.", "The ticket says “it's not working”."],
    ["There is one right answer.", "There are several fixes, and each one has a cost."],
    ["You remember the command.", "You decide whether it is safe to run."],
    ["You finish when you answer.", "You finish when you have proved it works."],
  ],
  text: "My journey through education, certifications, and professional experience has given me a unique perspective on the challenges of breaking into the technology industry. It's also what inspired me to build HackLynx.",
};

export const approach = {
  title: "Our approach",
  steps: [
    { title: "Fundamentals", text: "Lessons explain how things work and why, from the basics up, so you understand what you are doing before you touch a system." },
    { title: "Simulations", text: "Practice on simulated servers, networks and tools in your browser. There is nothing to install, and mistakes cost nothing." },
    { title: "Hands-on projects", text: "Take a realistic ticket and work it through. You decide how to solve it, and your work is checked as you go." },
    { title: "Interview preparation", text: "The Interview Academy covers each stage, from the first call to the offer. Simulated interviews are coming soon." },
  ],
};

export const behind = {
  title: "Behind the training",
  statement: "Every scenario is designed to feel like a request that could land on your desk.",
  ticket: {
    id: "REQ-2041",
    title: "Set up our first server",
    request: "Our new server has Windows Server installed and is plugged into the network. Please finish setting it up so we can use it as our file server.",
    from: "Dana Whitfield, Office Manager",
    requirements: ["Named HQ-FS01, with a fixed address", "Ready to share files", "IT can manage it remotely"],
    tasks: [
      { text: "Rename the server", done: true },
      { text: "Configure the network", done: true },
      { text: "Install the File Server role", done: false },
    ],
    link: "Review lesson",
  },
  rules: [
    { title: "A person asks for help", text: "The request comes from someone with a problem, in the words they would use. Working out what they need is part of the job." },
    { title: "It gives you the goal, not the steps", text: "You get requirements, just as you would at work. How you meet them is up to you." },
    { title: "Your work is what gets checked", text: "A task is only done when the result is right. If it is not, you can try again as often as you like." },
    { title: "It builds on what you just learned", text: "Each project belongs to a module, so the lessons before it teach what you need." },
  ],
};

export const start = {
  title: "Start training",
  free: "Every path, lesson and project is free right now with a free account.",
  text: "Pick a path and open your first lesson.",
  primary: { label: "Choose your path", href: "/path" },
  secondary: { label: "See the projects", href: "/projects" },
  note: "HackLynx is not a certification program and does not replace a degree or an industry certification.",
  contact: { label: "Contact us", href: "/contact" },
} as const;

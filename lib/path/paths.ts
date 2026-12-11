export type PathIllustration = "windows" | "network" | "linux" | "cybersecurity" | "cloud";

export type PathProject = {
  phaseNumber: number;
  phaseTitle: string;
  phaseSlug: string;
  moduleNumber: number;
  moduleTitle: string;
  moduleSlug: string;
  slug: string;
  title: string;
  scenario: string;
  lessonCount: number;
  status: "available" | "coming-soon";
  href: string | null;
};

export type Path = {
  slug: string;
  title: string;
  description: string;
  illustration: PathIllustration;
  color: string;
  topics: string[];
  status: "available" | "coming-soon";
  projects?: PathProject[];
};

export const learningPaths: Path[] = [
  {
    slug: "windows-administration",
    title: "Windows Administration",
    description: "Master Windows systems and enterprise infrastructure.",
    illustration: "windows",
    color: "#60a5fa",
    topics: ["Active Directory", "PowerShell", "Group Policy", "Windows Server"],
    status: "available",
  },
  {
    slug: "linux-administration",
    title: "Linux Administration",
    description: "Master Linux systems, servers and automation.",
    illustration: "linux",
    color: "#f59e0b",
    topics: ["Command line", "Services", "Storage", "Automation"],
    status: "coming-soon",
  },
  {
    slug: "network-engineering",
    title: "Network Engineering",
    description: "Build, manage and troubleshoot enterprise networks.",
    illustration: "network",
    color: "#14b8a6",
    topics: ["Subnetting", "Routing", "Switching", "Firewalls"],
    status: "available",
  },
  {
    slug: "cybersecurity",
    title: "Cybersecurity",
    description: "Defend systems, investigate threats and secure infrastructure.",
    illustration: "cybersecurity",
    color: "#c084fc",
    topics: ["Threat detection", "Investigation", "Hardening"],
    status: "coming-soon",
  },
  {
    slug: "cloud-administration",
    title: "Cloud Administration",
    description: "Run infrastructure in the cloud: identity, servers, networking and cost.",
    illustration: "cloud",
    color: "#38bdf8",
    topics: ["Identity", "Servers", "Networking", "Cost"],
    status: "coming-soon",
  },
];
